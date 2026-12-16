/**
 * 请求对比（纯逻辑）：把两条历史记录的请求体拆成「参数」与「消息段」，
 * 产出新增 / 删除 / 改动 / 相同四类结果，并标出缓存命中断点。
 *
 * 只用现成数据、不读存储、不碰 DOM：
 *  - 归档请求体（detail-store 里的 body）最完整；
 *  - 热区 fullRequest 只剩少量参数与 messages_length（见 repository#sanitizeFullRequest）；
 *  - 更旧的记录只有 entry.messages 摘要（最近 10 条、每条最多 600 字）。
 * 因此调用方必须把「数据来源」原样展示，不能让用户误以为摘要也是全量。
 */

export type DiffOp = 'same' | 'added' | 'removed';
export type SegmentStatus = 'same' | 'added' | 'removed' | 'changed';

export interface DiffLine {
  op: DiffOp;
  text: string;
}

export interface CompareMessage {
  role: string;
  text: string;
}

export interface RequestPayload {
  params: { key: string; value: unknown }[];
  messages: CompareMessage[];
  /** 请求体声明的消息条数；摘要截断时可能大于 messages.length */
  messageCount: number;
  /** body = 归档请求体；summary = 热区摘要（参数不全、消息可能被裁） */
  source: 'body' | 'summary';
  /** 正文被裁剪过（最近 10 条、每条 600 字），对比结果可能不完整 */
  clipped: boolean;
}

export interface ParamDiff {
  key: string;
  before?: unknown;
  after?: unknown;
  status: SegmentStatus;
}

export interface MessageSegment {
  id: string;
  role: string;
  status: SegmentStatus;
  /** 段摘要：正文里第一行有内容的文字 */
  lead: string;
  before: CompareMessage | null;
  after: CompareMessage | null;
  /** 仅 changed 段有：逐行差异 */
  lines: DiffLine[];
  addedLines: number;
  removedLines: number;
  beforeChars: number;
  afterChars: number;
}

export interface CompareCounts {
  added: number;
  removed: number;
  changed: number;
  same: number;
}

export interface CacheBreak {
  /** 从头开始连续相同的消息条数 */
  sameMessages: number;
  /** 这些相同消息的正文长度合计（字符） */
  sameChars: number;
  /** 发散消息在「当前请求」里的序号（从 1 起）；从头到尾一致时等于消息条数 */
  divergeAt: number;
  divergeRole: string;
}

export interface RequestComparison {
  params: ParamDiff[];
  segments: MessageSegment[];
  counts: CompareCounts;
  cache: CacheBreak;
  beforeSource: RequestPayload['source'];
  afterSource: RequestPayload['source'];
  beforeClipped: boolean;
  afterClipped: boolean;
  beforeCount: number;
  afterCount: number;
}

/** 参数表里不当作参数展示的字段（消息本体；条数单列成 messages_length 由调用方决定） */
const MESSAGE_KEYS = new Set(['messages']);

/** LCS 单元格预算：超过就退化成顺序对齐，宁可粗一点也不能卡住主线程 */
const MAX_LCS_CELLS = 400_000;
/** 行级 LCS 的额外上限：单条消息动辄上百行，超过就整段删 / 加 */
const MAX_LINE_CELLS = 200_000;

type Step<T> =
  | { op: 'same'; before: T; after: T }
  | { op: 'removed'; before: T }
  | { op: 'added'; after: T };

/** 最长公共子序列对齐：相同项保留，其余按「先删后加」输出；超预算返回 null */
function alignByLcs<T>(
  before: readonly T[],
  after: readonly T[],
  sameOf: (a: T, b: T) => boolean,
  maxCells: number,
): Step<T>[] | null {
  const n = before.length;
  const m = after.length;
  if (n === 0) return after.map((item) => ({ op: 'added' as const, after: item }));
  if (m === 0) return before.map((item) => ({ op: 'removed' as const, before: item }));
  if (n * m > maxCells) return null;

  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i -= 1) {
    const row = i * width;
    const next = row + width;
    for (let j = m - 1; j >= 0; j -= 1) {
      table[row + j] = sameOf(before[i], after[j])
        ? table[next + j + 1] + 1
        : Math.max(table[next + j], table[row + j + 1]);
    }
  }

  const steps: Step<T>[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (sameOf(before[i], after[j]) && table[i * width + j] === table[(i + 1) * width + j + 1] + 1) {
      steps.push({ op: 'same', before: before[i], after: after[j] });
      i += 1;
      j += 1;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      steps.push({ op: 'removed', before: before[i] });
      i += 1;
    } else {
      steps.push({ op: 'added', after: after[j] });
      j += 1;
    }
  }
  while (i < n) { steps.push({ op: 'removed', before: before[i] }); i += 1; }
  while (j < m) { steps.push({ op: 'added', after: after[j] }); j += 1; }
  return steps;
}

/** content 可能是字符串，也可能是 [{type:'text'}, {type:'image_url'}] 这类分段数组 */
export function messageTextOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (content === null || content === undefined) return '';
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (!part || typeof part !== 'object') return String(part ?? '');
        const item = part as Record<string, unknown>;
        if (typeof item.text === 'string') return item.text;
        if (typeof item.content === 'string') return item.content;
        if (typeof item.type === 'string') {
          if (item.type === 'image_url' || item.type === 'image') return '[图片]';
          return '[' + item.type + ']';
        }
        return safeStringify(item);
      })
      .filter(Boolean)
      .join('\n');
  }
  if (typeof content === 'object') return safeStringify(content);
  return String(content);
}

function safeStringify(value: unknown): string {
  try { return JSON.stringify(value); } catch { return String(value); }
}

function toCompareMessage(message: any): CompareMessage {
  const role = typeof message?.role === 'string' ? message.role : '';
  return { role, text: messageTextOf(message?.content) };
}

function paramsOf(payload: Record<string, unknown>): { key: string; value: unknown }[] {
  const params: { key: string; value: unknown }[] = [];
  for (const key of Object.keys(payload)) {
    if (MESSAGE_KEYS.has(key)) continue;
    params.push({ key, value: payload[key] });
  }
  return params;
}

/** 解析一段请求体 JSON（归档原文 / fullRequest 都走这里）；不是对象就返回 null */
export function parseRequestPayload(text: string | null | undefined): RequestPayload | null {
  const raw = typeof text === 'string' ? text.trim() : '';
  if (!raw) return null;
  let parsed: any = null;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const list = Array.isArray(parsed.messages) ? parsed.messages : [];
  const count = list.length;
  return {
    params: paramsOf(parsed),
    messages: list.map(toCompareMessage),
    messageCount: count,
    source: 'body',
    clipped: false,
  };
}

/**
 * 从一条历史记录取出可用于对比的请求数据：归档请求体 > 热区 fullRequest > messages 摘要。
 * body 是调用方已经读到的归档原文（没有就传 null / undefined）。
 */
export function payloadFromEntry(entry: any, body?: string | null): RequestPayload | null {
  const fromBody = parseRequestPayload(body);
  if (fromBody) return fromBody;

  const full = entry?.fullRequest;
  if (full && typeof full === 'object' && !Array.isArray(full)) {
    const params: { key: string; value: unknown }[] = [];
    for (const key of Object.keys(full)) {
      if (MESSAGE_KEYS.has(key)) continue;
      params.push({ key, value: (full as any)[key] });
    }
    const list = Array.isArray(full.messages) ? full.messages : [];
    const declared = Number(full.messages_length ?? full.messages);
    const count = Number.isFinite(declared) && declared > 0 ? Math.max(declared, list.length) : list.length;
    return {
      params,
      messages: list.map(toCompareMessage),
      messageCount: count,
      source: 'summary',
      clipped: true,
    };
  }

  const messages = Array.isArray(entry?.messages) ? entry.messages : [];
  if (messages.length) {
    return {
      params: [],
      messages: messages.map(toCompareMessage),
      messageCount: messages.length,
      source: 'summary',
      clipped: true,
    };
  }
  return null;
}

/** 两条消息是不是「同一段被改过」：同角色 + 共享足够多的行或首尾 */
export function messagesRelated(before: CompareMessage, after: CompareMessage): boolean {
  if (before.role !== after.role) return false;
  if (before.text === after.text) return true;
  const a = before.text;
  const b = after.text;
  if (!a || !b) return false;
  const known = new Set(b.split('\n'));
  let kept = 0;
  for (const line of a.split('\n')) if (known.has(line)) kept += line.length;
  if (kept * 2 >= Math.min(a.length, b.length)) return true;

  const shortest = Math.min(a.length, b.length);
  let head = 0;
  while (head < shortest && a.charCodeAt(head) === b.charCodeAt(head)) head += 1;
  let tail = 0;
  while (tail < shortest - head && a.charCodeAt(a.length - 1 - tail) === b.charCodeAt(b.length - 1 - tail)) tail += 1;
  return (head + tail) * 2 >= Math.min(a.length, b.length);
}

function firstContentLine(text: string, limit = 140): string {
  const lines = String(text || '').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed) return trimmed.length > limit ? trimmed.slice(0, limit) + '…' : trimmed;
  }
  return '';
}

/** 逐行差异：先剥掉公共首尾，剩下的再做 LCS；超预算就整段删 / 加 */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before === '' ? [] : before.split('\n');
  const b = after === '' ? [] : after.split('\n');
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head
    && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail += 1;

  const midA = a.slice(head, a.length - tail);
  const midB = b.slice(head, b.length - tail);
  const aligned = alignByLcs(midA, midB, (x, y) => x === y, MAX_LINE_CELLS);
  const steps: DiffLine[] = [];
  for (const line of a.slice(0, head)) steps.push({ op: 'same', text: line });
  if (aligned) {
    for (const step of aligned) {
      if (step.op === 'same') steps.push({ op: 'same', text: step.after });
      else if (step.op === 'removed') steps.push({ op: 'removed', text: step.before });
      else steps.push({ op: 'added', text: step.after });
    }
  } else {
    for (const line of midA) steps.push({ op: 'removed', text: line });
    for (const line of midB) steps.push({ op: 'added', text: line });
  }
  for (const line of a.slice(a.length - tail)) steps.push({ op: 'same', text: line });
  return steps;
}

function countLines(lines: DiffLine[], op: DiffOp): number {
  let total = 0;
  for (const line of lines) if (line.op === op) total += 1;
  return total;
}

function sameValue(before: unknown, after: unknown): boolean {
  if (before === after) return true;
  return safeStringify(before) === safeStringify(after);
}

/** 参数差异：当前请求有的一律列出，基准独有且已消失的追加在后面 */
export function compareParams(
  before: { key: string; value: unknown }[],
  after: { key: string; value: unknown }[],
): ParamDiff[] {
  const was = new Map(before.map((item) => [item.key, item.value]));
  const now = new Set(after.map((item) => item.key));
  const diffs: ParamDiff[] = after.map(({ key, value }) => {
    if (!was.has(key)) return { key, after: value, status: 'added' };
    const old = was.get(key);
    return sameValue(old, value)
      ? { key, before: old, after: value, status: 'same' }
      : { key, before: old, after: value, status: 'changed' };
  });
  for (const { key, value } of before) {
    if (!now.has(key)) diffs.push({ key, before: value, status: 'removed' });
  }
  return diffs;
}

function segmentOf(
  status: SegmentStatus,
  before: CompareMessage | null,
  after: CompareMessage | null,
  index: number,
  lines: DiffLine[] = [],
): MessageSegment {
  const latest = after ?? before;
  return {
    id: 'seg-' + index + '-' + status,
    role: latest?.role || '',
    status,
    lead: firstContentLine(lines.length ? changedLead(lines) : latest?.text || ''),
    before,
    after,
    lines,
    addedLines: countLines(lines, 'added'),
    removedLines: countLines(lines, 'removed'),
    beforeChars: before?.text.length ?? 0,
    afterChars: after?.text.length ?? 0,
  };
}

/** 改动段的摘要取第一处新增行的文字，没有新增就取第一条删除行 */
function changedLead(lines: DiffLine[]): string {
  for (let start = 0; start < lines.length; start += 1) {
    if (lines[start].op === 'same') continue;
    let end = start;
    while (end < lines.length && lines[end].op !== 'same') end += 1;
    for (const line of lines.slice(start, end)) {
      if (line.op === 'added' && line.text.trim()) return line.text;
    }
    for (const line of lines.slice(start, end)) {
      if (line.op === 'removed' && line.text.trim()) return line.text;
    }
    start = end;
  }
  return lines.find((line) => line.op !== 'same')?.text || '';
}

/**
 * 消息段对齐：整段相同直接保留；同一角色且内容相关的一删一加合并为「改动」，
 * 其余按新增 / 删除列出。顺序沿用「先列出被删掉的，再按当前顺序列出改动与新增」。
 */
export function alignMessages(before: CompareMessage[], after: CompareMessage[]): MessageSegment[] {
  const sameOf = (a: CompareMessage, b: CompareMessage): boolean => a.role === b.role && a.text === b.text;
  let steps = alignByLcs(before, after, sameOf, MAX_LCS_CELLS);
  if (!steps) {
    steps = [];
    const shared = Math.min(before.length, after.length);
    for (let i = 0; i < shared; i += 1) {
      if (sameOf(before[i], after[i])) steps.push({ op: 'same', before: before[i], after: after[i] });
      else if (before[i].role === after[i].role) steps.push({ op: 'removed', before: before[i] }, { op: 'added', after: after[i] });
      else steps.push({ op: 'removed', before: before[i] }, { op: 'added', after: after[i] });
    }
    for (let i = shared; i < before.length; i += 1) steps.push({ op: 'removed', before: before[i] });
    for (let i = shared; i < after.length; i += 1) steps.push({ op: 'added', after: after[i] });
  }

  const segments: MessageSegment[] = [];
  let removed: CompareMessage[] = [];
  let added: CompareMessage[] = [];
  const flush = (): void => {
    if (!removed.length && !added.length) return;
    // 一轮配对只做一次：added index -> removed index，避免相似段的二次查找配错对象
    const pairs = new Map<number, number>();
    const usedRemoved = new Set<number>();
    added.forEach((message, index) => {
      const at = removed.findIndex((candidate, i) => !usedRemoved.has(i) && messagesRelated(candidate, message));
      if (at < 0) return;
      usedRemoved.add(at);
      pairs.set(index, at);
    });
    removed.forEach((message, index) => {
      if (!usedRemoved.has(index)) segments.push(segmentOf('removed', message, null, segments.length));
    });
    added.forEach((message, index) => {
      const at = pairs.get(index);
      if (at === undefined) {
        segments.push(segmentOf('added', null, message, segments.length));
        return;
      }
      const paired = removed[at];
      const lines = diffLines(paired.text, message.text);
      segments.push(segmentOf('changed', paired, message, segments.length, lines));
    });
    removed = [];
    added = [];
  };

  for (const step of steps) {
    if (step.op === 'same') {
      flush();
      segments.push(segmentOf('same', step.before, step.after, segments.length));
    } else if (step.op === 'removed') {
      removed.push(step.before);
    } else {
      added.push(step.after);
    }
  }
  flush();
  return segments;
}

/** 缓存断点：从头开始连续相同的消息条数与字符数，以及第一条不一致的消息 */
export function cacheBreakOf(segments: MessageSegment[]): CacheBreak {
  let sameMessages = 0;
  let sameChars = 0;
  for (const segment of segments) {
    if (segment.status !== 'same') break;
    sameMessages += 1;
    sameChars += segment.afterChars;
  }
  const diverge = segments[sameMessages];
  return {
    sameMessages,
    sameChars,
    divergeAt: sameMessages + (diverge ? 1 : 0),
    divergeRole: diverge?.role || '',
  };
}

export function compareRequests(before: RequestPayload, after: RequestPayload): RequestComparison {
  const segments = alignMessages(before.messages, after.messages);
  const counts: CompareCounts = { added: 0, removed: 0, changed: 0, same: 0 };
  for (const segment of segments) counts[segment.status] += 1;
  return {
    params: compareParams(before.params, after.params),
    segments,
    counts,
    cache: cacheBreakOf(segments),
    beforeSource: before.source,
    afterSource: after.source,
    beforeClipped: before.clipped,
    afterClipped: after.clipped,
    beforeCount: before.messageCount,
    afterCount: after.messageCount,
  };
}
