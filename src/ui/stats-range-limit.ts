import { localDay } from '../utils/date';

/**
 * 统计页时间维度的记录数上限（单一来源）。
 *
 * 「全部」一次要把整份历史塞进 17 项 Y × 5 维度的图表与汇总表，记录一多就会在主线程上
 * 长时间占住；自定义范围同理。预设范围（今天 / 昨天 / 近 7 天 / 近 30 天 / 本月 / 上月）
 * 天然有界，不设限制。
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

/** 「全部」是否被禁用：总数超过上限（等于上限仍允许） */
export function allRangeBlocked(total: number): boolean {
  return Number(total) > STATS_RANGE_ALL_LIMIT;
}

/** 自定义范围是否被拒绝：范围内条数超过上限 */
export function customRangeBlocked(count: number): boolean {
  return Number(count) > STATS_RANGE_CUSTOM_LIMIT;
}
