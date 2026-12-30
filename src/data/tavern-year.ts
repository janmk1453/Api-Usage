/**
 * 酒馆年度数据：一次读取本机酒馆（SillyTavern / TauriTavern）聊天记录，聚合出年度报告要用的全量维度
 * —— 消息 / 字数 / 重选 / 内心戏 / 角色与群聊 / 表情 / 热词 / 首末句 / 最长句。
 *
 * 约束：
 * - 只读本机已有聊天记录，不新增采集、不落盘、不上传；
 * - 只统计目标年份（固定 2026 年度）的消息：消息自带时间按时间判断，缺时间时用会话名年份兜底；
 * - 时间节律等 API 维度仍由 data/annual-report.ts 从用量记录算，这里只补充「聊天本身」的维度；
 * - 任何一步失败都返回空结果，界面显示空状态，不抛异常。
 */
import { annualReportYear } from './annual-report';
import {
  WORD_TOP_N,
  isCharacterMessage,
  isUserMessage,
  listCharacterChats,
  listCharacters,
  listGroupChats,
  messageTextOf,
  messageTimestampOf,
  readChatMessages,
  sortWordCounts,
  tokenizeText,
  tavernIo,
  type AnnualWordCount,
  type TavernChatRef,
} from './tavern-words';

export interface TavernQuote {
  /** 去掉 HTML 标签并截断后的短句（HTML 里要再转义） */
  text: string;
  chars: number;
  ts: number | null;
  /** 角色名（角色回复才有） */
  name?: string;
}

export interface TavernCharacterStat {
  name: string;
  /** 角色回复条数 */
  messages: number;
  /** 角色回复正文字数（不含 HTML 标签与空白） */
  chars: number;
  /** 内心戏（extra.reasoning）字数 */
  reasoningChars: number;
  /** 被重选 / 重新生成掉的次数（swipe 列表长度 − 1） */
  swipes: number;
  /** 有回复的天数 */
  days: number;
  /** 有回复的会话数 */
  sessions: number;
}

export interface TavernGroupStat {
  name: string;
  messages: number;
  members: number;
}

export interface AnnualEmojiCount {
  emoji: string;
  count: number;
}

export interface AnnualTavernData {
  year: number;
  /** 有当年消息的会话数 */
  chats: number;
  /** 当年出现过的角色数 */
  characterCount: number;
  /** 当年全部消息（用户 + 角色） */
  messages: number;
  userMessages: number;
  aiMessages: number;
  /** 用户发送消息的字数（不含 HTML 标签与空白） */
  userChars: number;
  /** 角色回复的字数（不含 HTML 标签与空白） */
  aiChars: number;
  /** 内心戏总字数 */
  reasoningChars: number;
  /** 重选总次数 = 每条角色回复（swipe 列表长度 − 1）求和 */
  swipes: number;
  /** 被重选过的角色回复条数 */
  swipedMessages: number;
  topCharacters: TavernCharacterStat[];
  /** 被重选最多（swipes > 0）的角色，按重选次数降序 */
  swipeCharacters: TavernCharacterStat[];
  groups: TavernGroupStat[];
  groupCount: number;
  groupMessages: number;
  emojis: AnnualEmojiCount[];
  words: AnnualWordCount[];
  totalWords: number;
  longestUser: TavernQuote | null;
  longestAi: TavernQuote | null;
  firstUser: TavernQuote | null;
  lastUser: TavernQuote | null;
  topSwipe: (TavernQuote & { swipes: number }) | null;
}

export type TavernYearOutcome =
  | { ok: true; data: AnnualTavernData }
  | {
      ok: false;
      reason: 'no-tavern' | 'no-chats' | 'no-messages' | 'failed';
      diag?: { characters: number; chats: number; messages: number };
    };

/** 最多扫描的会话数（避免聊天很多时读太久） */
const MAX_CHATS = 600;
/** 单条消息最多取前 N 个字符参与分词 */
const MAX_MESSAGE_CHARS = 4000;
/** 最多统计的消息条数 */
const MAX_MESSAGES = 200_000;
/** 并发读取会话数 */
const CONCURRENCY = 4;
/** 榜单保留数量 */
const CHARACTER_TOP_N = 5;
const GROUP_TOP_N = 3;
const EMOJI_TOP_N = 12;
/** 引用短句最大长度 */
const QUOTE_MAX = 110;

/* ---------------------------------- 文本处理 ---------------------------------- */

/** 去掉 HTML 标签与解码常见实体后按字计（去掉空白） */
export function plainChars(text: string): number {
  return Array.from(plainText(text).replace(/\s+/g, '')).length;
}

function plainText(text: string): string {
  return String(text || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

/** 取一段短句用于引用展示：去标签、压空白、过长时只留开头 QUOTE_MAX 字 */
export function quoteSnippet(text: string, max: number = QUOTE_MAX): string {
  const plain = plainText(text).replace(/\s+/g, ' ').trim();
  if (plain.length <= max) return plain;
  return plain.slice(0, max).trimEnd() + '…';
}

/** 一条消息的内心戏文本（extra.reasoning / extra.thinking） */
function reasoningTextOf(msg: any): string {
  const raw = msg?.extra?.reasoning ?? msg?.extra?.thinking ?? msg?.reasoning;
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) {
    return raw.map((p: any) => (typeof p === 'string' ? p : typeof p?.text === 'string' ? p.text : '')).join(' ');
  }
  return '';
}

/** 一条角色回复被重选的次数（swipe 列表长度 − 1） */
export function swipeCountOf(msg: any): number {
  return Array.isArray(msg?.swipes) ? Math.max(0, msg.swipes.length - 1) : 0;
}

const EMOJI_RE = /\p{Extended_Pictographic}/gu;

/** 抽出文本里的表情（一个表情算一个，组合表情会拆成多个码位，够用） */
export function extractEmojis(text: string): string[] {
  const found = plainText(text).match(EMOJI_RE);
  return found ? found.slice() : [];
}

/* ---------------------------------- 年度聚合 ---------------------------------- */

export interface TavernAggregator {
  /** 把一份聊天记录（消息数组）累加进统计；不是数组时忽略 */
  tallyChat(data: unknown, ref: TavernChatRef): void;
  /** 累计到的当年消息总数（用户 + 角色） */
  readonly messages: number;
  /** 累计到的当年用户消息数 */
  readonly userMessages: number;
  /** 产出有当年消息的会话数 */
  readonly chats: number;
  /** 生成年度聚合结果 */
  finish(): AnnualTavernData;
}

interface CharAgg {
  name: string;
  messages: number;
  chars: number;
  reasoningChars: number;
  swipes: number;
  days: Set<string>;
  sessions: Set<string>;
}

function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 年度聚合器（纯内存累加，便于单测；读取与并发由 loadTavernYear 负责） */
export function createTavernAggregator(year: number): TavernAggregator {
  const charAggs = new Map<string, CharAgg>();
  const groupAggs = new Map<string, { name: string; messages: number; members: number }>();
  const touchedCharacters = new Set<string>();
  const wordCounts = new Map<string, number>();
  const emojiCounts = new Map<string, number>();

  let chats = 0;
  let messages = 0;
  let userMessages = 0;
  let aiMessages = 0;
  let userChars = 0;
  let aiChars = 0;
  let reasoningChars = 0;
  let swipes = 0;
  let swipedMessages = 0;
  let groupMessages = 0;
  let groupCount = 0;
  let totalWords = 0;
  let longestUser: TavernQuote | null = null;
  let longestAi: TavernQuote | null = null;
  let firstUser: TavernQuote | null = null;
  let lastUser: TavernQuote | null = null;
  let topSwipe: (TavernQuote & { swipes: number }) | null = null;

  const tallyChat = (data: unknown, ref: TavernChatRef) => {
    if (!Array.isArray(data)) return;
    let inYear = 0;
    for (const item of data) {
      if (!item || typeof item !== 'object') continue;
      const msg: any = item;
      const text = messageTextOf(msg).trim();
      if (!text) continue;
      const ts = messageTimestampOf(msg);
      const msgYear = ts !== null ? new Date(ts).getFullYear() : ref.fallbackYear;
      if (msgYear !== year) continue;
      if (messages >= MAX_MESSAGES) return;
      inYear++;
      messages++;
      if (ref.kind === 'character') touchedCharacters.add(ref.name);

      if (isUserMessage(msg)) {
        userMessages++;
        const chars = plainChars(text);
        userChars += chars;
        const limited = text.length > MAX_MESSAGE_CHARS ? text.slice(0, MAX_MESSAGE_CHARS) : text;
        for (const token of tokenizeText(limited)) {
          wordCounts.set(token, (wordCounts.get(token) || 0) + 1);
          totalWords++;
        }
        for (const emoji of extractEmojis(limited)) emojiCounts.set(emoji, (emojiCounts.get(emoji) || 0) + 1);
        const quote: TavernQuote = { text: quoteSnippet(text), chars, ts };
        if (!longestUser || chars > longestUser.chars) longestUser = quote;
        if (ts !== null) {
          if (!firstUser || ts < (firstUser.ts ?? Infinity)) firstUser = quote;
          if (!lastUser || ts > (lastUser.ts ?? -Infinity)) lastUser = quote;
        }
        continue;
      }
      if (!isCharacterMessage(msg)) continue;

      aiMessages++;
      const chars = plainChars(text);
      aiChars += chars;
      const reasonChars = Array.from(reasoningTextOf(msg).replace(/\s+/g, '')).length;
      reasoningChars += reasonChars;
      const sw = swipeCountOf(msg);
      swipes += sw;
      if (sw > 0) swipedMessages++;

      const who = typeof msg.name === 'string' && msg.name.trim() ? msg.name.trim() : '';
      const quote: TavernQuote = { text: quoteSnippet(text), chars, ts, name: ref.kind === 'character' ? ref.name : who || '角色' };
      if (!longestAi || chars > longestAi.chars) longestAi = quote;
      if (sw > 0 && (!topSwipe || sw > topSwipe.swipes)) topSwipe = { ...quote, swipes: sw };

      if (ref.kind === 'group') {
        groupMessages++;
        const key = ref.id || ref.name;
        let g = groupAggs.get(key);
        if (!g) { g = { name: ref.name, messages: 0, members: ref.groupMembers || 0 }; groupAggs.set(key, g); groupCount++; }
        g.messages++;
        continue;
      }
      let agg = charAggs.get(ref.name);
      if (!agg) {
        agg = { name: ref.name, messages: 0, chars: 0, reasoningChars: 0, swipes: 0, days: new Set<string>(), sessions: new Set<string>() };
        charAggs.set(ref.name, agg);
      }
      agg.messages++;
      agg.chars += chars;
      agg.reasoningChars += reasonChars;
      agg.swipes += sw;
      if (ts !== null) agg.days.add(dayKey(ts));
      agg.sessions.add(ref.file || ref.avatar || '');
    }
    if (inYear > 0) chats++;
  };

  const finish = (): AnnualTavernData => {
    const allCharacters: TavernCharacterStat[] = Array.from(charAggs.values()).map((a) => ({
      name: a.name,
      messages: a.messages,
      chars: a.chars,
      reasoningChars: a.reasoningChars,
      swipes: a.swipes,
      days: a.days.size,
      sessions: a.sessions.size,
    }));
    const topCharacters: TavernCharacterStat[] = allCharacters
      .slice()
      .sort((a, b) => b.chars - a.chars || b.messages - a.messages || a.name.localeCompare(b.name, 'zh-CN'))
      .slice(0, CHARACTER_TOP_N);
    const swipeCharacters: TavernCharacterStat[] = allCharacters
      .filter((c) => c.swipes > 0)
      .sort((a, b) => b.swipes - a.swipes || b.messages - a.messages || a.name.localeCompare(b.name, 'zh-CN'))
      .slice(0, CHARACTER_TOP_N);
    const groups: TavernGroupStat[] = Array.from(groupAggs.values())
      .map((g) => ({ name: g.name, messages: g.messages, members: g.members }))
      .sort((a, b) => b.messages - a.messages || a.name.localeCompare(b.name, 'zh-CN'))
      .slice(0, GROUP_TOP_N);
    const emojis: AnnualEmojiCount[] = Array.from(emojiCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, EMOJI_TOP_N)
      .map(([emoji, count]) => ({ emoji, count }));
    return {
      year,
      chats,
      characterCount: touchedCharacters.size,
      messages,
      userMessages,
      aiMessages,
      userChars,
      aiChars,
      reasoningChars,
      swipes,
      swipedMessages,
      topCharacters,
      swipeCharacters,
      groups,
      groupCount,
      groupMessages,
      emojis,
      words: sortWordCounts(wordCounts).slice(0, WORD_TOP_N),
      totalWords,
      longestUser,
      longestAi,
      firstUser,
      lastUser,
      topSwipe,
    };
  };

  return {
    tallyChat,
    get messages() { return messages; },
    get userMessages() { return userMessages; },
    get chats() { return chats; },
    finish,
  };
}

/**
 * 读取本机酒馆聊天记录，聚合出目标年份的年度数据。
 * 永不抛异常：无角色 / 无聊天 / 无当年消息都返回 ok:false。
 */
export async function loadTavernYear(year: number = annualReportYear()): Promise<TavernYearOutcome> {
  tavernIo.failures = 0;
  try {
    const characters = await listCharacters();
    const groups = await listGroupChats();
    const refs: TavernChatRef[] = [];
    const seen = new Set<string>();
    const addRef = (ref: TavernChatRef) => {
      const key = ref.kind === 'group' ? 'g:' + ref.id : 'c:' + ref.avatar + ':' + ref.file;
      if (seen.has(key)) return;
      seen.add(key);
      if (ref.fallbackYear !== null && ref.fallbackYear !== year) return;
      refs.push(ref);
    };
    for (const character of characters) {
      if (refs.length >= MAX_CHATS) break;
      const chats = await listCharacterChats(character);
      for (const ref of chats) {
        if (refs.length >= MAX_CHATS) break;
        addRef(ref);
      }
    }
    for (const ref of groups) {
      if (refs.length >= MAX_CHATS) break;
      addRef(ref);
    }
    if (!characters.length && !groups.length) {
      return { ok: false, reason: tavernIo.failures > 0 ? 'failed' : 'no-tavern', diag: { characters: 0, chats: 0, messages: 0 } };
    }
    if (!refs.length) {
      return { ok: false, reason: tavernIo.failures > 0 ? 'failed' : 'no-chats', diag: { characters: characters.length, chats: 0, messages: 0 } };
    }

    const agg = createTavernAggregator(year);
    let scanned = 0;
    let cursor = 0;
    const worker = async () => {
      for (;;) {
        const index = cursor++;
        if (index >= refs.length) return;
        const ref = refs[index];
        scanned++;
        try {
          agg.tallyChat(await readChatMessages(ref), ref);
        } catch {
          tavernIo.failures++;
          // 单个会话读取失败不影响整体统计
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, refs.length) }, () => worker()));

    const diag = { characters: characters.length, chats: scanned, messages: agg.userMessages };
    if (agg.messages === 0) return { ok: false, reason: 'no-messages', diag };
    return { ok: true, data: agg.finish() };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
