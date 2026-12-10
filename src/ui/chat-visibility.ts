/**
 * 对话显隐偏好（纯展示偏好，localStorage）。
 *
 * 定位与 `filter-prefs.ts` / `chart-prefs.ts` 一致：不进 `settings`、不参与导出与
 * WebDAV 同步，也不影响任何统计口径——隐藏只是让该对话不出现在某个展示位置，
 * 热力图、统计页、历史页、趋势预测、能耗评分等全部照旧按全量历史计算。
 *
 * 两个互相独立的隐藏集合：
 * - `hidden`：概览「按对话统计」表格里不列出；
 * - `hiddenPickers`：统计页/历史页/趋势预测页的「对话」下拉胶囊里不列出。
 *   胶囊只是少一个可选项，数据统计口径不变（已选中的对话仍按全量计算）。
 *
 * 存储形态：`{ hidden: string[], hiddenPickers: string[] }`，元素是「对话键」而不是
 * chatId 原值：无 chatId 的记录（旧数据/未分组）统一用 `NULL_CHAT_KEY`，与
 * `data/computed.ts#computeChatStats` 内部的聚合键保持一致，这样没有 chatId 的
 * 那一行也能被单独隐藏。旧版只有 `{ hidden }` 的数据照常读取，缺的集合视为空。
 *
 * 默认可关闭：轮数 ≤ `DEFAULT_HIDDEN_MAX_ROUNDS` 的对话（试聊、废聊）在两个位置都
 * 默认隐藏，不写任何偏好就能让列表干净。默认值只压「没有人为选择」的情况——
 * 显式隐藏 > 显式显示（`shown` / `shownPickers`）> 轮数默认值，用户单独打开一次就
 * 记一条显式显示，此后一直显示；点「全部显示」则一次性把默认会藏的对话全部记为显示。
 *
 * 读写全部包 try/catch：宿主禁用存储或隐私模式下静默退化为内存态
 * （本次会话有效，刷新后回到全部显示），不影响功能可用性。
 */
export const CHAT_VISIBILITY_KEY = 'aus_chat_visibility_v1';

/** 无 chatId 的记录（旧数据/未分组）在所有统计里共用的聚合键 */
export const NULL_CHAT_KEY = '__null__';

/**
 * 轮数 ≤ 该值的对话默认视为隐藏（只压默认值，可单独打开）。
 * 轮数口径与「按对话统计」的 count 一致：该对话的用量记录条数，不是聊天消息条数。
 */
export const DEFAULT_HIDDEN_MAX_ROUNDS = 5;

/** 隐藏生效的位置：按对话统计表格 / 各页「对话」下拉胶囊 */
export type ChatVisibilityTarget = 'table' | 'picker';

export type ChatVisibilityPrefs = {
  /** 被隐藏的对话键列表（见 chatVisibilityKey）：不出现在「按对话统计」表 */
  hidden: string[];
  /** 被隐藏的对话键列表：不出现在各页「对话」下拉胶囊 */
  hiddenPickers: string[];
  /** 显式显示：压制「轮数 ≤ DEFAULT_HIDDEN_MAX_ROUNDS 默认隐藏」，只对默认会隐藏的对话有意义 */
  shown: string[];
  /** 同上，用于各页「对话」下拉胶囊 */
  shownPickers: string[];
};

/** chatId → 存储键：空值统一落到 NULL_CHAT_KEY */
export function chatVisibilityKey(chatId: string | null | undefined): string {
  return chatId ? String(chatId) : NULL_CHAT_KEY;
}

/** 校验并去重：只保留非空字符串，非法输入一律丢弃 */
export function normalizeHiddenKeys(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !item) continue;
    if (!out.includes(item)) out.push(item);
  }
  return out;
}

/** 校验整份偏好：缺字段、脏字段一律回落为空数组（兼容旧版只有 hidden 的数据） */
export function normalizePrefs(value: unknown): ChatVisibilityPrefs {
  const raw = (value ?? {}) as any;
  return {
    hidden: normalizeHiddenKeys(raw.hidden),
    hiddenPickers: normalizeHiddenKeys(raw.hiddenPickers),
    shown: normalizeHiddenKeys(raw.shown),
    shownPickers: normalizeHiddenKeys(raw.shownPickers),
  };
}

function storage(): Storage | null {
  try {
    const store = (globalThis as any).localStorage;
    if (!store || typeof store.getItem !== 'function' || typeof store.setItem !== 'function') return null;
    // 探针：隐私模式/宿主禁用存储时 getItem 会直接抛错，这里先试读一次，
    // 抛错就整体退回内存态，避免「写失败但读也不报错」导致开关看似无效。
    store.getItem(CHAT_VISIBILITY_KEY);
    return store as Storage;
  } catch {
    return null;
  }
}

/** 内存态兜底（localStorage 不可用时本次会话仍可切换） */
let memoryPrefs: ChatVisibilityPrefs | null = null;

/** 读取整份偏好（每次返回新对象，调用方可安全修改） */
export function readPrefs(): ChatVisibilityPrefs {
  const store = storage();
  if (!store) return normalizePrefs(memoryPrefs ?? {});
  try {
    const raw = store.getItem(CHAT_VISIBILITY_KEY);
    if (!raw) return { hidden: [], hiddenPickers: [], shown: [], shownPickers: [] };
    return normalizePrefs(JSON.parse(raw));
  } catch {
    return { hidden: [], hiddenPickers: [], shown: [], shownPickers: [] };
  }
}

function writePrefs(prefs: ChatVisibilityPrefs): void {
  const clean = normalizePrefs(prefs);
  memoryPrefs = clean;
  const store = storage();
  if (!store) return;
  try {
    store.setItem(CHAT_VISIBILITY_KEY, JSON.stringify(clean satisfies ChatVisibilityPrefs));
  } catch {}
}

function listOf(prefs: ChatVisibilityPrefs, target: ChatVisibilityTarget): string[] {
  return target === 'picker' ? prefs.hiddenPickers : prefs.hidden;
}

function shownListOf(prefs: ChatVisibilityPrefs, target: ChatVisibilityTarget): string[] {
  return target === 'picker' ? prefs.shownPickers : prefs.shown;
}

/** 把一对集合写回指定位置（内部用，写完由调用方统一 writePrefs） */
function applyPair(
  prefs: ChatVisibilityPrefs,
  target: ChatVisibilityTarget,
  hidden: string[],
  shown: string[],
): void {
  if (target === 'picker') {
    prefs.hiddenPickers = normalizeHiddenKeys(hidden);
    prefs.shownPickers = normalizeHiddenKeys(shown);
  } else {
    prefs.hidden = normalizeHiddenKeys(hidden);
    prefs.shown = normalizeHiddenKeys(shown);
  }
}

/**
 * 是否属于「轮数默认隐藏」：1 ~ DEFAULT_HIDDEN_MAX_ROUNDS 轮。
 * 0 / 负数 / 非数字（拿不到轮数）一律不算，避免误吞数据不全的行。
 */
export function isDefaultHiddenByRounds(rounds: number | null | undefined): boolean {
  const n = Number(rounds);
  if (!Number.isFinite(n) || n <= 0) return false;
  return n <= DEFAULT_HIDDEN_MAX_ROUNDS;
}

/** 读取某个展示位置的隐藏键列表（只读副本） */
export function readHiddenFor(target: ChatVisibilityTarget): string[] {
  return listOf(readPrefs(), target).slice();
}

/** 「按对话统计」表格的隐藏键列表 */
export function readHiddenKeys(): string[] {
  return readHiddenFor('table');
}

/** 「对话」下拉胶囊的隐藏键列表 */
export function readHiddenPickerKeys(): string[] {
  return readHiddenFor('picker');
}

/** 该对话在该位置是否被隐藏（入参是存储键） */
export function isHiddenFor(
  target: ChatVisibilityTarget,
  key: string,
  rounds: number = Number.POSITIVE_INFINITY,
): boolean {
  const prefs = readPrefs();
  if (listOf(prefs, target).includes(key)) return true;
  if (shownListOf(prefs, target).includes(key)) return false;
  return isDefaultHiddenByRounds(rounds);
}

/** 设置某个对话键在某位置的显隐 */
export function setHiddenFor(
  target: ChatVisibilityTarget,
  key: string,
  hidden: boolean,
  rounds: number = Number.POSITIVE_INFINITY,
): void {
  if (!key) return;
  const prefs = readPrefs();
  const hiddenList = listOf(prefs, target).slice();
  const shownList = shownListOf(prefs, target).slice();
  let changed = false;
  if (hidden) {
    if (!hiddenList.includes(key)) { hiddenList.push(key); changed = true; }
    const at = shownList.indexOf(key);
    if (at >= 0) { shownList.splice(at, 1); changed = true; }
  } else {
    const at = hiddenList.indexOf(key);
    if (at >= 0) { hiddenList.splice(at, 1); changed = true; }
    // 默认会隐藏的对话：取消隐藏必须记一条「显式显示」，否则下一帧又被默认值藏回去
    if (isDefaultHiddenByRounds(rounds) && !shownList.includes(key)) { shownList.push(key); changed = true; }
  }
  if (!changed) return;
  applyPair(prefs, target, hiddenList, shownList);
  writePrefs(prefs);
}

/** 一次写入多个键的显隐（「全部隐藏 / 全部显示」用，避免逐条读写存储） */
export function setAllHiddenFor(target: ChatVisibilityTarget, keys: readonly string[], hidden: boolean): void {
  const clean = normalizeHiddenKeys(keys);
  const prefs = readPrefs();
  const current = listOf(prefs, target).slice();
  const shown = shownListOf(prefs, target).slice();
  if (hidden) {
    const merged = current.slice();
    for (const key of clean) if (!merged.includes(key)) merged.push(key);
    // 显式隐藏优先，之前记的「显式显示」对这批键已经没有意义，顺手清掉避免以后误显示
    const keep = shown.filter((key) => !clean.includes(key));
    applyPair(prefs, target, merged, keep);
  } else {
    const drop = new Set(clean);
    applyPair(prefs, target, current.filter((key) => !drop.has(key)), shown);
  }
  writePrefs(prefs);
}

/** 清空某个展示位置的隐藏项（全部恢复显示） */
export function clearHiddenFor(target: ChatVisibilityTarget): void {
  const prefs = readPrefs();
  applyPair(prefs, target, [], shownListOf(prefs, target));
  writePrefs(prefs);
}

/**
 * 「全部显示」：清掉显式隐藏，并把轮数 ≤ DEFAULT_HIDDEN_MAX_ROUNDS（本来默认会藏）
 * 的对话逐条记为显式显示。传全量行，保证点一次就真的全部出现。
 */
export function revealAllFor(
  target: ChatVisibilityTarget,
  rows: readonly { key: string; rounds?: number | null }[],
): void {
  const prefs = readPrefs();
  const shown: string[] = [];
  for (const row of rows) {
    if (!row || !row.key) continue;
    if (isDefaultHiddenByRounds(row.rounds)) shown.push(row.key);
  }
  applyPair(prefs, target, [], shown);
  writePrefs(prefs);
}

/** 该展示位置的隐藏条目数 */
export function hiddenCountFor(target: ChatVisibilityTarget): number {
  return readHiddenFor(target).length;
}

/** 该对话是否从「按对话统计」表里隐藏 */
export function isHiddenKey(key: string): boolean {
  return isHiddenFor('table', key);
}

/** 设置某个对话键在「按对话统计」表里的显隐；hidden=true 表示隐藏 */
export function setHiddenKey(key: string, hidden: boolean): void {
  setHiddenFor('table', key, hidden);
}

/** 「按对话统计」表全部恢复显示 */
export function clearHiddenKeys(): void {
  clearHiddenFor('table');
}

/** 「按对话统计」表的隐藏条目数 */
export function hiddenKeyCount(): number {
  return hiddenCountFor('table');
}

/** 读出某位置的两份集合（一次渲染只读一次存储） */
function visibilitySets(target: ChatVisibilityTarget): { hidden: Set<string>; shown: Set<string> } {
  const prefs = readPrefs();
  return { hidden: new Set(listOf(prefs, target)), shown: new Set(shownListOf(prefs, target)) };
}

/** 行 → 对话键（默认取 ChatSummaryRow.chatId） */
const defaultRowKey = (row: any): string => chatVisibilityKey(row?.chatId ?? null);
/** 行 → 轮数（按对话统计与下拉可选对话都用 count：该对话的用量记录条数） */
const defaultRowRounds = (row: any): number => Number(row?.count ?? row?.rounds ?? 0) || 0;

/**
 * 过滤出应当展示的行（纯函数，按入参顺序、不改变排序与原型）。
 * 判定顺序：显式隐藏 > 显式显示（压默认）> 轮数 ≤ DEFAULT_HIDDEN_MAX_ROUNDS 默认隐藏。
 * 轮数涨过阈值且用户没手动关过时自动恢复——默认值从不写进 hidden 集合。
 */
export function filterByVisibility<T extends object>(
  target: ChatVisibilityTarget,
  rows: readonly T[],
  keyOf: (row: T) => string = defaultRowKey,
  roundsOf: (row: T) => number = defaultRowRounds,
): T[] {
  const { hidden, shown } = visibilitySets(target);
  return rows.filter((row) => {
    const key = keyOf(row);
    if (hidden.has(key)) return false;
    if (shown.has(key)) return true;
    return !isDefaultHiddenByRounds(roundsOf(row));
  });
}

/** 该位置「看不见」的行数（显式隐藏 + 被默认规则藏起来的），用于徽标与底注 */
export function countHiddenFor<T extends object>(
  target: ChatVisibilityTarget,
  rows: readonly T[],
  keyOf: (row: T) => string = defaultRowKey,
  roundsOf: (row: T) => number = defaultRowRounds,
): number {
  const { hidden, shown } = visibilitySets(target);
  let count = 0;
  for (const row of rows) {
    const key = keyOf(row);
    if (hidden.has(key)) { count++; continue; }
    if (shown.has(key)) continue;
    if (isDefaultHiddenByRounds(roundsOf(row))) count++;
  }
  return count;
}

/**
 * 过滤出应当出现在「按对话统计」表中的行（纯函数，按入参顺序、不改变排序）。
 * 传 keyOf 便于测试与复用；默认按 ChatSummaryRow.chatId 取键、按 count 取轮数。
 */
export function filterVisibleRows<T extends object>(
  rows: readonly T[],
  keyOf: (row: T) => string = defaultRowKey,
  roundsOf: (row: T) => number = defaultRowRounds,
): T[] {
  return filterByVisibility('table', rows, keyOf, roundsOf);
}

/**
 * 过滤出应当出现在「对话」下拉胶囊里的选项（纯函数，按入参顺序）。
 * 默认按选项的 chatId 取键、按 count 取轮数；历史页选项自带 `id`（已是对话键），传 keyOf 取它。
 */
export function filterPickerRows<T extends object>(
  rows: readonly T[],
  keyOf: (row: T) => string = defaultRowKey,
  roundsOf: (row: T) => number = defaultRowRounds,
): T[] {
  return filterByVisibility('picker', rows, keyOf, roundsOf);
}
