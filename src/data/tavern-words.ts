/**
 * 年度词频：读取本机酒馆（SillyTavern / TauriTavern）聊天记录里「用户发送的消息」，
 * 在内存中分词、过滤停用词并统计词频，供年度报告「年度热词」页展示。
 *
 * 约束：
 * - 只读本机已有聊天记录，不新增采集、不落盘、不上传；
 * - 只统计目标年份（固定 2026 年度）内用户发送的消息；
 * - ST 与 TT 共用同一组本地接口：POST /api/characters/chats、/api/chats/get，
 *   群聊尝试 /api/groups/all、/api/chats/group/get，失败静默降级；
 * - 任何一步失败都返回空结果，界面显示空状态，不抛异常。
 */
import { annualReportYear } from './annual-report';

export interface AnnualWordCount {
  word: string;
  count: number;
}

export interface AnnualWordsData {
  year: number;
  chats: number;
  messages: number;
  chars: number;
  totalWords: number;
  top: AnnualWordCount[];
}

export type AnnualWordsOutcome =
  | { ok: true; data: AnnualWordsData }
  | { ok: false; reason: 'no-messages' | 'failed' };

/** 词云 / 榜单取前 N 个词 */
export const WORD_TOP_N = 24;
/** 最多扫描的会话数（避免聊天很多时读太久） */
const MAX_CHATS = 600;
/** 单条消息最多取前 N 个字符参与分词 */
const MAX_MESSAGE_CHARS = 4000;
/** 最多统计的消息条数 */
const MAX_MESSAGES = 200_000;
/** 并发读取会话数 */
const CONCURRENCY = 4;

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

/** 中文 / 英文高频虚词：只过滤没有信息量的词，保留「喜欢 / 世界 / 故事」这类内容词 */
const STOPWORDS = new Set<string>([
  // 中文代词 / 连词 / 副词 / 助词
  '我们', '你们', '他们', '她们', '它们', '自己', '大家', '别人',
  '这个', '那个', '这些', '那些', '这里', '那里', '这样', '那样', '这么', '那么',
  '什么', '怎么', '怎样', '为什么', '哪里', '哪个', '哪位', '谁',
  '一个', '一些', '一点', '一下', '一起', '一样', '一直', '一般', '一边', '一面', '一切',
  '已经', '正在', '还是', '就是', '只是', '但是', '可是', '不过', '然后', '因为', '所以',
  '如果', '虽然', '而且', '并且', '或者', '以及', '关于', '对于', '由于', '为了', '通过',
  '根据', '按照', '作为', '成为', '觉得', '认为', '知道', '感觉', '看到', '听到', '想到',
  '告诉', '起来', '出来', '过来', '下去', '上去', '进来', '回来', '开始', '继续', '需要',
  '应该', '可能', '可以', '能够', '不能', '不会', '没有', '不是', '不要', '不用', '没事',
  '有点', '有些', '真的', '好像', '似乎', '其实', '当然', '确实', '现在', '时候',
  '今天', '明天', '昨天', '刚才', '以后', '以前', '之前', '之后', '后来', '最近',
  '好的', '好吧', '嗯嗯', '哦哦', '哈哈', '哈哈哈', '哈哈哈哈', '呵呵', '嘿嘿', '嘻嘻',
  '呜呜', '啊啊', '呃呃', '额额', '那个', '这个', '是的', '对的', '行吧', '算了',
  '一下', '一直', '一点', '一样', '一起', '一边', '一面', '一会', '一会儿',
  // 英文常见停用词
  'the', 'and', 'you', 'to', 'of', 'in', 'is', 'it', 'that', 'for', 'on', 'with', 'as',
  'are', 'be', 'this', 'was', 'at', 'by', 'from', 'or', 'an', 'but', 'not', 'have', 'has',
  'had', 'do', 'does', 'did', 'will', 'would', 'can', 'could', 'should', 'just', 'so',
  'if', 'then', 'than', 'too', 'very', 'me', 'my', 'we', 'our', 'your', 'he', 'she',
  'they', 'them', 'his', 'her', 'its', 'their', 'what', 'which', 'who', 'when', 'where',
  'how', 'why', 'all', 'any', 'some', 'no', 'yes', 'one', 'two', 'about', 'into', 'over',
  'after', 'before', 'again', 'more', 'most', 'other', 'such', 'only', 'own', 'same',
  'up', 'down', 'out', 'off', 'am', 'pm', 'ok', 'okay', 'well', 'now', 'here', 'there',
  "don't", "can't", "won't", "i'm", "it's", "that's", "you're", "we're", "they're",
  "isn't", "aren't", "didn't", "doesn't", "i'll", "you'll", "we'll", "i've", "you've",
]);

/* ---------------------------------- 分词 ---------------------------------- */

function stripNoise(text: string): string {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/<[^>]{0,200}>/g, ' ')
    .replace(/[*_~>#|\[\]()]+/g, ' ');
}

/** 过滤单个 token：小写、去数字 / 单字 / 停用词 */
export function acceptToken(raw: string): string | null {
  const w = String(raw || '').trim().toLowerCase().replace(/^['"-]+|['"-]+$/g, '');
  if (!w || w.length < 2) return null;
  if (/^\d+(?:[.,]\d+)*$/.test(w)) return null;
  if (!/[a-z\u3400-\u9fff]/i.test(w)) return null;
  if (STOPWORDS.has(w)) return null;
  return w;
}

let segmenter: any = null;
try {
  const Seg = (Intl as any).Segmenter;
  if (typeof Seg === 'function') segmenter = new Seg('zh-CN', { granularity: 'word' });
} catch {
  segmenter = null;
}

/** 无 Intl.Segmenter 时的降级：英文按词、中文按相邻二字切分 */
function fallbackTokens(cleaned: string): string[] {
  const out: string[] = [];
  const re = /[A-Za-z][A-Za-z'-]+|[\u3400-\u9fff]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned))) {
    const chunk = m[0];
    if (/^[A-Za-z]/.test(chunk)) {
      const w = acceptToken(chunk);
      if (w) out.push(w);
    } else {
      for (let i = 0; i < chunk.length - 1; i++) {
        const w = acceptToken(chunk.slice(i, i + 2));
        if (w) out.push(w);
      }
    }
  }
  return out;
}

/** 把一段用户文本切成规范化 token 数组（已过滤停用词 / 数字 / 单字） */
export function tokenizeText(text: string): string[] {
  const cleaned = stripNoise(text);
  if (!cleaned.trim()) return [];
  const out: string[] = [];
  if (segmenter && typeof segmenter.segment === 'function') {
    try {
      for (const part of segmenter.segment(cleaned)) {
        if (!part || !part.isWordLike) continue;
        const w = acceptToken(String(part.segment || ''));
        if (w) out.push(w);
      }
      return out;
    } catch {
      // 落到降级切分
    }
  }
  return fallbackTokens(cleaned);
}

/* ---------------------------------- 聊天消息解析 ---------------------------------- */

export interface ExtractedUserMessage {
  text: string;
  timestamp: number | null;
  year: number | null;
}

/** 解析酒馆消息时间：数字（秒 / 毫秒）、ISO、SillyTavern 旧式「December 19, 2026 3:45pm」 */
export function parseMessageDate(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw < 1e11 ? raw * 1000 : raw;
  }
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s) return null;
  if (/^\d{10,13}$/.test(s)) {
    const n = Number(s);
    return n > 0 ? (n < 1e11 ? n * 1000 : n) : null;
  }
  const direct = Date.parse(s);
  if (Number.isFinite(direct)) return direct;
  const m = /^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(s);
  if (m) {
    const month = MONTHS[m[1].slice(0, 3).toLowerCase()];
    if (month) {
      let hour = Number(m[4]) % 12;
      if (/pm/i.test(m[7] || '')) hour += 12;
      const d = new Date(Number(m[3]), month - 1, Number(m[2]), hour, Number(m[5]), Number(m[6] || 0));
      if (!Number.isNaN(d.getTime())) return d.getTime();
    }
  }
  return null;
}

function messageTextOf(msg: any): string {
  if (typeof msg?.mes === 'string') return msg.mes;
  if (typeof msg?.content === 'string') return msg.content;
  if (Array.isArray(msg?.content)) {
    return msg.content.map((p: any) => (typeof p === 'string' ? p : typeof p?.text === 'string' ? p.text : '')).join(' ');
  }
  return '';
}

/** 从一份聊天记录（消息数组）里取出用户发送的消息及其年份 */
export function extractUserMessages(chatData: unknown): ExtractedUserMessage[] {
  if (!Array.isArray(chatData)) return [];
  const out: ExtractedUserMessage[] = [];
  for (const item of chatData) {
    if (!item || typeof item !== 'object') continue;
    const msg: any = item;
    const isUser = msg.is_user === true || msg.isUser === true || msg.role === 'user';
    if (!isUser) continue;
    if (msg.is_system === true || msg.isSystem === true || msg.extra?.is_system === true) continue;
    if (msg.hidden === true || msg.is_hidden === true || msg.extra?.hidden === true) continue;
    const text = messageTextOf(msg).trim();
    if (!text) continue;
    const rawDate = msg.send_date ?? msg.sendDate ?? msg.timestamp ?? msg.created_at ?? msg.createdAt ?? msg.extra?.send_date;
    const ts = parseMessageDate(rawDate);
    out.push({ text, timestamp: ts, year: ts === null ? null : new Date(ts).getFullYear() });
  }
  return out;
}

/** 从默认会话名「角色 - 2026-12-19@15h45m37s539ms」末尾提取年份；解析失败返回 null */
export function chatYearFromFileName(fileName: string): number | null {
  const name = String(fileName || '').replace(/\.jsonl$/i, '').replace(/\s*\(\d+\)\s*$/, '');
  const m = /\s+-\s+(\d{4})-\d{2}-\d{2}@\d{1,2}h\d{1,2}m\d{1,2}s(?:\d{1,3}ms)?$/.exec(name);
  if (!m) return null;
  const year = Number(m[1]);
  return Number.isFinite(year) && year > 1900 && year < 3000 ? year : null;
}

/** 选出目标年份的用户文本；没有消息时间时用会话名里的年份兜底，两边都没有则不计入 */
export function selectYearMessages(messages: ExtractedUserMessage[], year: number, fallbackYear: number | null = null): string[] {
  const out: string[] = [];
  for (const m of messages) {
    if (m.year !== null ? m.year === year : fallbackYear === year) out.push(m.text);
  }
  return out;
}

/** 统计一组用户文本的词频，返回总词数与按词频倒序的 Top N */
export function countWordFrequency(texts: string[], topN: number = WORD_TOP_N): { totalWords: number; top: AnnualWordCount[] } {
  const counts = new Map<string, number>();
  let totalWords = 0;
  for (const text of texts) {
    for (const token of tokenizeText(text)) {
      counts.set(token, (counts.get(token) || 0) + 1);
      totalWords++;
    }
  }
  const top = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'))
    .slice(0, Math.max(1, topN))
    .map(([word, count]) => ({ word, count }));
  return { totalWords, top };
}

/* ---------------------------------- 本机酒馆接口 ---------------------------------- */

function getStContext(): any {
  try {
    const st: any = (globalThis as any).SillyTavern;
    return typeof st?.getContext === 'function' ? st.getContext() : null;
  } catch {
    return null;
  }
}

function requestHeaders(): Record<string, string> {
  const ctx = getStContext();
  let headers: Record<string, string> = {};
  try {
    if (typeof ctx?.getRequestHeaders === 'function') headers = ctx.getRequestHeaders() || {};
  } catch {
    headers = {};
  }
  if (!headers || typeof headers !== 'object') headers = {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (typeof v === 'string') out[k] = v;
  }
  if (!Object.keys(out).some((k) => k.toLowerCase() === 'content-type')) out['Content-Type'] = 'application/json';
  return out;
}

async function postApi(path: string, body: unknown): Promise<any> {
  const res = await fetch(path, {
    method: 'POST',
    headers: requestHeaders(),
    body: JSON.stringify(body ?? {}),
    credentials: 'same-origin',
  });
  if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : 'error'));
  return res.json();
}

async function listCharacterAvatars(): Promise<string[]> {
  const ctx = getStContext();
  const out: string[] = [];
  const push = (c: any) => {
    const avatar = typeof c?.avatar === 'string' ? c.avatar.trim() : '';
    if (avatar) out.push(avatar);
  };
  if (Array.isArray(ctx?.characters)) ctx.characters.forEach(push);
  if (!out.length) {
    try {
      const all = await postApi('/api/characters/all', {});
      if (Array.isArray(all)) all.forEach(push);
    } catch {}
  }
  return Array.from(new Set(out));
}

interface ChatRef {
  kind: 'character' | 'group';
  avatar?: string;
  file?: string;
  id?: string;
  fallbackYear: number | null;
}

async function listCharacterChats(avatar: string): Promise<ChatRef[]> {
  let data: any = null;
  try {
    data = await postApi('/api/characters/chats', { avatar_url: avatar, simple: true });
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: ChatRef[] = [];
  for (const item of data) {
    const rawName = typeof item?.file_name === 'string'
      ? item.file_name
      : typeof item?.file_id === 'string' ? item.file_id + '.jsonl' : '';
    if (!rawName) continue;
    const file = rawName.replace(/\.jsonl$/i, '');
    if (!file) continue;
    out.push({ kind: 'character', avatar, file, fallbackYear: chatYearFromFileName(file) });
  }
  return out;
}

async function listGroupChats(): Promise<ChatRef[]> {
  const ctx = getStContext();
  const out: ChatRef[] = [];
  const pushGroups = (groups: any) => {
    if (!Array.isArray(groups)) return;
    for (const g of groups) {
      if (!Array.isArray(g?.chats)) continue;
      for (const id of g.chats) {
        const chatId = String(id ?? '').replace(/\.jsonl$/i, '').trim();
        if (chatId) out.push({ kind: 'group', id: chatId, fallbackYear: chatYearFromFileName(chatId) });
      }
    }
  };
  pushGroups(ctx?.groups);
  if (!out.length) {
    try {
      const all = await postApi('/api/groups/all', {});
      pushGroups(all);
    } catch {}
  }
  return out;
}

async function readChatMessages(ref: ChatRef): Promise<unknown> {
  if (ref.kind === 'group') return postApi('/api/chats/group/get', { id: ref.id });
  return postApi('/api/chats/get', { avatar_url: ref.avatar, file_name: ref.file });
}

/**
 * 读取本机酒馆聊天记录，统计目标年份用户消息的词频。
 * 永不抛异常：无角色 / 无聊天 / 无用户消息都返回 ok:false。
 */
export async function loadAnnualWords(year: number = annualReportYear()): Promise<AnnualWordsOutcome> {
  try {
    const avatars = await listCharacterAvatars();
    const groups = await listGroupChats();
    const refs: ChatRef[] = [];
    const seen = new Set<string>();
    const addRef = (ref: ChatRef) => {
      const key = ref.kind === 'group' ? 'g:' + ref.id : 'c:' + ref.avatar + ':' + ref.file;
      if (seen.has(key)) return;
      seen.add(key);
      if (ref.fallbackYear !== null && ref.fallbackYear !== year) return;
      refs.push(ref);
    };
    for (const avatar of avatars) {
      if (refs.length >= MAX_CHATS) break;
      const chats = await listCharacterChats(avatar);
      for (const ref of chats) {
        if (refs.length >= MAX_CHATS) break;
        addRef(ref);
      }
    }
    for (const ref of groups) {
      if (refs.length >= MAX_CHATS) break;
      addRef(ref);
    }
    if (!refs.length) return { ok: false, reason: 'no-messages' };

    const counts = new Map<string, number>();
    let totalWords = 0;
    let messages = 0;
    let chars = 0;
    let scanned = 0;
    let cursor = 0;

    const worker = async () => {
      for (;;) {
        const index = cursor++;
        if (index >= refs.length) return;
        const ref = refs[index];
        scanned++;
        try {
          const data = await readChatMessages(ref);
          const userMessages = extractUserMessages(data);
          const texts = selectYearMessages(userMessages, year, ref.fallbackYear);
          for (const text of texts) {
            if (messages >= MAX_MESSAGES) return;
            const limited = text.length > MAX_MESSAGE_CHARS ? text.slice(0, MAX_MESSAGE_CHARS) : text;
            messages++;
            chars += limited.length;
            for (const token of tokenizeText(limited)) {
              counts.set(token, (counts.get(token) || 0) + 1);
              totalWords++;
            }
          }
        } catch {
          // 单个会话读取失败不影响整体统计
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, refs.length) }, () => worker()));
    if (totalWords === 0 || messages === 0) return { ok: false, reason: 'no-messages' };

    const top = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'))
      .slice(0, WORD_TOP_N)
      .map(([word, count]) => ({ word, count }));
    return {
      ok: true,
      data: { year, chats: scanned, messages, chars, totalWords, top },
    };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
