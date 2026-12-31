/**
 * 酒馆聊天记录读取与中文分词：供年度报告读取本机酒馆（SillyTavern / TauriTavern）聊天记录。
 *
 * 约束：
 * - 只读本机已有聊天记录，不新增采集、不落盘、不上传；
 * - ST 与 TT 共用同一组本地接口：POST /api/characters/all、/api/characters/chats、/api/chats/get，
 *   群聊尝试 /api/groups/all、/api/chats/group/get，失败静默降级；
 * - 读取失败只计数（tavernIo.failures），由调用方决定显示「没数据」还是「读不到」，这里不抛异常；
 * - 词频统计只保留两个及以上字符的词，不做停用词过滤。
 */
import { ZH_COMMON_WORDS } from './zh-words';

export interface AnnualWordCount {
  word: string;
  count: number;
}

export interface TavernCharacter {
  avatar: string;
  name: string;
}

export interface TavernChatRef {
  kind: 'character' | 'group';
  /** 角色卡展示名（角色聊天取角色卡名，群聊取群名） */
  name: string;
  avatar?: string;
  file?: string;
  id?: string;
  /** 群聊成员数（只能在群列表里拿到） */
  groupMembers?: number;
  /** 会话名末尾时间戳里的年份；解析失败为 null */
  fallbackYear: number | null;
}

/** 词云 / 榜单取前 N 个词 */
export const WORD_TOP_N = 24;

/** 本次加载中接口失败次数：用来区分「酒馆里没有数据」与「接口读不到」 */
export const tavernIo = { failures: 0 };

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

/* ---------------------------------- 分词 ---------------------------------- */

function stripNoise(text: string): string {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/<[^>]{0,200}>/g, ' ')
    .replace(/[*_~>#|\[\]()]+/g, ' ');
}

/**
 * 规范化单个 token：小写并去掉首尾引号 / 连字符。
 * 只保留两个及以上字符的词（单字不要），不做停用词过滤——「继续」「我们」「好的」
 * 这类真实高频词都保留，只丢弃纯数字、纯符号与单字。
 */
export function acceptToken(raw: string): string | null {
  const w = String(raw || '').trim().toLowerCase().replace(/^['"-]+|['"-]+$/g, '');
  if (!w) return null;
  if (Array.from(w).length < 2) return null;
  if (/^\d+(?:[.,]\d+)*$/.test(w)) return null;
  if (!/[a-z\u3400-\u9fff]/i.test(w)) return null;
  return w;
}

let zhWordSet: Set<string> | null = null;
let zhMaxLen = 2;

function zhDict(): Set<string> {
  if (!zhWordSet) {
    zhWordSet = new Set(ZH_COMMON_WORDS);
    for (const w of ZH_COMMON_WORDS) if (w.length > zhMaxLen) zhMaxLen = w.length;
  }
  return zhWordSet;
}

/** 中文最长匹配（FMM）：优先切成词表里的多字词，词表外才退回单字 */
function segmentCjk(run: string, dict: Set<string>): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < run.length) {
    let matched = '';
    for (let len = Math.min(zhMaxLen, run.length - i); len >= 2; len--) {
      const w = run.slice(i, i + len);
      if (dict.has(w)) { matched = w; break; }
    }
    if (matched) {
      out.push(matched);
      i += matched.length;
    } else {
      out.push(run[i]);
      i++;
    }
  }
  return out;
}

/**
 * 把一段文本切成规范化 token 数组（只保留两个及以上字符的词，丢弃单字、纯数字与纯符号）。
 * 中文用内置常用词表做最长匹配，英文按词切分；不依赖运行环境的 Intl.Segmenter，
 * 避免部分 WebView 把中文逐字切开导致「继续」变成「继」「续」。
 */
export function tokenizeText(text: string): string[] {
  const cleaned = stripNoise(text);
  if (!cleaned.trim()) return [];
  const dict = zhDict();
  const out: string[] = [];
  const re = /[A-Za-z][A-Za-z'’-]*|[\u3400-\u9fff]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned))) {
    const chunk = m[0];
    if (/^[A-Za-z]/.test(chunk)) {
      const w = acceptToken(chunk);
      if (w) out.push(w);
    } else {
      for (const w of segmentCjk(chunk, dict)) {
        const t = acceptToken(w);
        if (t) out.push(t);
      }
    }
  }
  return out;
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

/** 取一条酒馆消息的正文（mes 优先，其次 content 字符串 / 数组） */
export function messageTextOf(msg: any): string {
  if (typeof msg?.mes === 'string') return msg.mes;
  if (typeof msg?.content === 'string') return msg.content;
  if (Array.isArray(msg?.content)) {
    return msg.content.map((p: any) => (typeof p === 'string' ? p : typeof p?.text === 'string' ? p.text : '')).join(' ');
  }
  return '';
}

/** 消息的发送时间（秒 / 毫秒 / ISO / 旧式英文日期都能解析） */
export function messageTimestampOf(msg: any): number | null {
  if (!msg || typeof msg !== 'object') return null;
  return parseMessageDate(msg.send_date ?? msg.sendDate ?? msg.timestamp ?? msg.created_at ?? msg.createdAt ?? msg.extra?.send_date);
}

/** 是否酒馆里「用户发送」的消息（非系统、非隐藏） */
/**
 * 剧情 / 记忆类扩展注入到 user 楼层的标记键（与酒馆里常见插件一致）：
 * 数据库扩展改写用户楼层会打 `_plot_processed`，规划模式打 `_qrf_*` / `TavernDB_ACU_*`，
 * 记忆类扩展带 `isGaigai*` / `isYuzuki*` / `yzm*`。命中任一个都不是用户亲手打的字。
 */
const PLUGIN_MESSAGE_KEY_RE = /^(?:_?qrf_|TavernDB_ACU_|yzm|_yzm|isGaigai|isYuzuki|gaigai)/i;
const PLUGIN_MESSAGE_EXACT_KEYS = new Set(['_plot_processed', 'character_profile', 'isPhoneMessage', 'isMusicMessage', 'isVirtualPhoneApiCall']);

function hasPluginMarker(obj: any): boolean {
  if (!obj || typeof obj !== 'object') return false;
  for (const key of Object.keys(obj)) {
    if (!PLUGIN_MESSAGE_EXACT_KEYS.has(key) && !PLUGIN_MESSAGE_KEY_RE.test(key)) continue;
    const value = obj[key];
    if (value !== undefined && value !== null && value !== false && value !== '') return true;
  }
  return false;
}

/**
 * 是否酒馆里「用户亲手发送」的消息：除了排除系统 / 隐藏消息，还要排除扩展注入到 user 楼层的消息。
 * 判定参考独立年度报告项目踩过的坑：`extra.isSmallSys` 是手打消息的正面依据（输入框发送路径写 false），
 * 旁白类 `extra.type`、各种插件标记都不能算作用户内容——否则热词、字数、最长发言会被注入文本污染。
 * 老聊天 / 导入存档可能整条没有 extra，这种情况按「没发现注入标记」放行，避免把历史统计打成 0。
 */
export function isUserMessage(msg: any): boolean {
  if (!msg || typeof msg !== 'object') return false;
  const isUser = msg.is_user === true || msg.isUser === true || msg.role === 'user';
  if (!isUser) return false;
  const extra = (msg.extra && typeof msg.extra === 'object') ? msg.extra : null;
  if (msg.is_system === true || msg.isSystem === true || extra?.is_system === true) return false;
  if (msg.hidden === true || msg.is_hidden === true || extra?.hidden === true) return false;
  if (extra?.isSmallSys === true || msg.isSmallSys === true) return false;
  if (extra?.type) return false;
  if (hasPluginMarker(msg) || hasPluginMarker(extra)) return false;
  return true;
}

/** 是否角色回复（非用户、非系统、非隐藏） */
export function isCharacterMessage(msg: any): boolean {
  if (!msg || typeof msg !== 'object') return false;
  if (msg.is_user === true || msg.isUser === true || msg.role === 'user') return false;
  if (msg.is_system === true || msg.isSystem === true || msg.extra?.is_system === true) return false;
  if (msg.hidden === true || msg.is_hidden === true || msg.extra?.hidden === true) return false;
  return true;
}

/** 从一份聊天记录（消息数组）里取出用户发送的消息及其年份 */
export function extractUserMessages(chatData: unknown): ExtractedUserMessage[] {
  if (!Array.isArray(chatData)) return [];
  const out: ExtractedUserMessage[] = [];
  for (const item of chatData) {
    if (!isUserMessage(item)) continue;
    const text = messageTextOf(item).trim();
    if (!text) continue;
    const ts = messageTimestampOf(item);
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

/** 统计一组文本的词频，返回总词数与按词频倒序的 Top N */
export function countWordFrequency(texts: string[], topN: number = WORD_TOP_N): { totalWords: number; top: AnnualWordCount[] } {
  const counts = new Map<string, number>();
  let totalWords = 0;
  for (const text of texts) {
    for (const token of tokenizeText(text)) {
      counts.set(token, (counts.get(token) || 0) + 1);
      totalWords++;
    }
  }
  const top = sortWordCounts(counts).slice(0, Math.max(1, topN));
  return { totalWords, top };
}

/** 把词频 Map 排成按次数倒序的数组（次数相同按字典序） */
export function sortWordCounts(counts: Map<string, number>): AnnualWordCount[] {
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'))
    .map(([word, count]) => ({ word, count }));
}

/* ---------------------------------- 本机酒馆接口 ---------------------------------- */

/**
 * 扩展可能跑在 iframe 里（宿主页面才是酒馆本体），按父窗 → 顶层 → 当前窗口的顺序
 * 找宿主窗口；跨域访问会抛错，逐个忽略。
 */
function hostWindows(): any[] {
  const out: any[] = [];
  const add = (w: any) => {
    try {
      if (w && out.indexOf(w) === -1) out.push(w);
    } catch {}
  };
  try { add((window as any).parent); } catch {}
  try { add((window as any).top); } catch {}
  try { add(window); } catch {}
  try { add(globalThis); } catch {}
  return out;
}

export function getStContext(): any {
  for (const w of hostWindows()) {
    try {
      const st: any = w.SillyTavern;
      if (typeof st?.getContext === 'function') {
        const ctx = st.getContext();
        if (ctx) return ctx;
      }
    } catch {}
  }
  return null;
}

/** 优先用宿主窗口的 fetch（相对 /api/... 会解析到酒馆源），拿不到才回退当前窗口 */
function hostFetch(): typeof fetch {
  for (const w of hostWindows()) {
    try {
      if (typeof w.fetch === 'function') return w.fetch.bind(w);
    } catch {}
  }
  return fetch.bind(globalThis as any);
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
  const res = await hostFetch()(path, {
    method: 'POST',
    headers: requestHeaders(),
    body: JSON.stringify(body ?? {}),
    credentials: 'same-origin',
  });
  if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : 'error'));
  return res.json();
}

/** 角色卡列表：优先酒馆上下文，其次 /api/characters/all；名字缺失时用头像文件名兜底 */
export async function listCharacters(): Promise<TavernCharacter[]> {
  const ctx = getStContext();
  const out: TavernCharacter[] = [];
  const seen = new Set<string>();
  const push = (c: any) => {
    const raw = [c?.avatar, c?.avatar_url, c?.avatarUrl].find((v) => typeof v === 'string' && v.trim());
    const avatar = typeof raw === 'string' ? raw.trim() : '';
    if (!avatar || seen.has(avatar)) return;
    seen.add(avatar);
    const rawName = [c?.name, c?.data?.name, c?.char_name].find((v) => typeof v === 'string' && v.trim());
    out.push({ avatar, name: typeof rawName === 'string' ? rawName.trim() : '' });
  };
  if (Array.isArray(ctx?.characters)) ctx.characters.forEach(push);
  if (!out.length) {
    try {
      const all = await postApi('/api/characters/all', {});
      if (Array.isArray(all)) all.forEach(push);
    } catch {
      tavernIo.failures++;
    }
  }
  return out;
}

export async function listCharacterChats(character: TavernCharacter): Promise<TavernChatRef[]> {
  let data: any = null;
  try {
    data = await postApi('/api/characters/chats', { avatar_url: character.avatar, simple: true });
  } catch {
    tavernIo.failures++;
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: TavernChatRef[] = [];
  for (const item of data) {
    const rawName = typeof item?.file_name === 'string'
      ? item.file_name
      : typeof item?.file_id === 'string' ? item.file_id + '.jsonl' : '';
    if (!rawName) continue;
    const file = rawName.replace(/\.jsonl$/i, '');
    if (!file) continue;
    const fallbackYear = chatYearFromFileName(file);
    out.push({
      kind: 'character',
      name: character.name || character.avatar.replace(/\.[^.]+$/, ''),
      avatar: character.avatar,
      file,
      fallbackYear,
    });
  }
  return out;
}

export async function listGroupChats(): Promise<TavernChatRef[]> {
  const ctx = getStContext();
  const out: TavernChatRef[] = [];
  const seen = new Set<string>();
  const pushGroups = (groups: any) => {
    if (!Array.isArray(groups)) return;
    for (const g of groups) {
      if (!Array.isArray(g?.chats)) continue;
      const name = typeof g?.name === 'string' && g.name.trim() ? g.name.trim() : '群聊';
      const members = Array.isArray(g?.members) ? g.members.length : 0;
      for (const id of g.chats) {
        const chatId = String(id ?? '').replace(/\.jsonl$/i, '').trim();
        if (!chatId || seen.has(chatId)) continue;
        seen.add(chatId);
        out.push({ kind: 'group', name, id: chatId, groupMembers: members, fallbackYear: chatYearFromFileName(chatId) });
      }
    }
  };
  pushGroups(ctx?.groups);
  if (!out.length) {
    try {
      const all = await postApi('/api/groups/all', {});
      pushGroups(all);
    } catch {
      tavernIo.failures++;
    }
  }
  return out;
}

/**
 * 读一份聊天记录。
 * ST 与 TT 对 file_name / id 是否带 `.jsonl` 的接受度不一样（一边自己补后缀、一边原样找文件），
 * 所以两种写法各试一次：任意一次拿到非空数组就算成功，都失败才计一次 IO 失败。
 */
export async function readChatMessages(ref: TavernChatRef): Promise<unknown> {
  const raw = String(ref.kind === 'group' ? ref.id : ref.file || '').trim();
  if (!raw) return [];
  const base = raw.replace(/\.jsonl$/i, '');
  const candidates = base === raw ? [raw, base + '.jsonl'] : [base, base + '.jsonl'];
  let failed = 0;
  for (const candidate of candidates) {
    try {
      const data = ref.kind === 'group'
        ? await postApi('/api/chats/group/get', { id: candidate })
        : await postApi('/api/chats/get', { avatar_url: ref.avatar, file_name: candidate });
      if (Array.isArray(data) && data.length) return data;
      if (Array.isArray(data)) return data;
    } catch {
      failed++;
    }
  }
  if (failed >= candidates.length) tavernIo.failures++;
  return [];
}
