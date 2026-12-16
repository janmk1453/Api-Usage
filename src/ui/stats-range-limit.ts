import { localDay } from '../utils/date';

/**
 * 统计页时间维度的记录数上限（单一来源）。
 *
 * 「全部」始终可选：历史超过上限时只取最近 STATS_RANGE_ALL_LIMIT 条去画图表与汇总表，
 * 避免把整份历史一次性塞进 17 项 Y × 5 维度。自定义范围超过上限仍拒绝应用并提示；
 * 预设范围（今天 / 昨天 / 近 7 天 / 近 30 天 / 本月 / 上月）天然有界，不设限制。
 */
export const STATS_RANGE_ALL_LIMIT = 1000;
export const STATS_RANGE_CUSTOM_LIMIT = 3000;

/** 与 filterStatsHistory 同口径：按本地日比较闭区间 [start, end] */
export function countEntriesInDayRange(entries: any[], start: string, end: string): number {
  const from = start || '';
  const to = end || '';
  let count = 0;
  for (const entry of entries || []) {
    if (!entry) continue;
    const day = localDay(Number(entry.timestamp) || 0);
    if (from && day < from) continue;
    if (to && day > to) continue;
    count += 1;
  }
  return count;
}

/**
 * 「全部」实际参与统计的数据集：按 timestamp 取最近 limit 条（默认 1000）。
 * 输入通常已经由仓库按时间倒序维护，先做一次 O(n) 有序检查，避免每次排序；
 * 乱序输入也保证选中真正最近的记录，且不修改调用方数组。
 */
export function latestEntriesForAllRange(entries: any[], limit = STATS_RANGE_ALL_LIMIT): any[] {
  const max = Math.max(0, Math.floor(Number(limit) || 0));
  if (!max) return [];
  const list: any[] = [];
  let ordered = true;
  let previous: number | null = null;
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!entry) continue;
    const timestamp = Number(entry.timestamp) || 0;
    if (previous !== null && timestamp > previous) ordered = false;
    previous = timestamp;
    list.push(entry);
  }
  if (list.length <= max) return list;
  if (ordered) return list.slice(0, max);
  list.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
  return list.slice(0, max);
}

/** 自定义范围是否被拒绝：范围内条数超过上限 */
export function customRangeBlocked(count: number): boolean {
  return Number(count) > STATS_RANGE_CUSTOM_LIMIT;
}
