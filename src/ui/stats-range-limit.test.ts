import { describe, expect, it } from 'vitest';
import {
  STATS_RANGE_ALL_LIMIT,
  STATS_RANGE_CUSTOM_LIMIT,
  buildStatsRangeDatasets,
  countEntriesInDayRange,
  customRangeBlocked,
  latestEntriesForAllRange,
} from './stats-range-limit';

/** 本地时区的某一天某个时刻，避免用 UTC 字符串导致跨时区失败 */
function at(year: number, month: number, day: number, hour = 12, minute = 0): number {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

describe('countEntriesInDayRange', () => {
  it('按本地日闭区间计数，边界当天的记录都算在内', () => {
    const entries = [
      { timestamp: at(2026, 3, 1, 0, 0) },
      { timestamp: at(2026, 3, 1, 23, 59) },
      { timestamp: at(2026, 3, 2, 12, 0) },
      { timestamp: at(2026, 3, 3, 23, 59) },
      { timestamp: at(2026, 3, 4, 0, 0) },
    ];
    expect(countEntriesInDayRange(entries, '2026-03-01', '2026-03-03')).toBe(4);
    expect(countEntriesInDayRange(entries, '2026-03-02', '2026-03-02')).toBe(1);
    expect(countEntriesInDayRange(entries, '2026-03-05', '2026-03-09')).toBe(0);
  });

  it('开始或结束为空时按单边开区间处理', () => {
    const entries = [{ timestamp: at(2026, 3, 1) }, { timestamp: at(2026, 3, 10) }];
    expect(countEntriesInDayRange(entries, '', '2026-03-05')).toBe(1);
    expect(countEntriesInDayRange(entries, '2026-03-05', '')).toBe(1);
    expect(countEntriesInDayRange(entries, '', '')).toBe(2);
  });

  it('跳过空条目与非法时间戳，不抛错', () => {
    const entries: any[] = [
      null,
      undefined,
      { timestamp: 0 },
      { timestamp: 'abc' },
      { timestamp: at(1970, 1, 1, 8, 0) },
    ];
    // 0 与非法值落到 1970-01-01（本地），只在覆盖该日时计入
    expect(countEntriesInDayRange(entries, '1970-01-01', '1970-01-01')).toBe(3);
    expect(countEntriesInDayRange(entries, '2026-01-01', '2026-12-31')).toBe(0);
  });
});

describe('统计页时间范围上限', () => {
  it('「全部」最多展示最近 1000 条，不修改原历史', () => {
    expect(STATS_RANGE_ALL_LIMIT).toBe(1000);
    const newestFirst = Array.from({ length: 1005 }, (_, i) => ({ id: `r${i}`, timestamp: 1005 - i }));
    const limited = latestEntriesForAllRange(newestFirst);
    expect(limited).toHaveLength(1000);
    expect(limited[0]).toBe(newestFirst[0]);
    expect(limited[999]).toBe(newestFirst[999]);
    expect(limited).not.toContain(newestFirst[1000]);
    expect(newestFirst).toHaveLength(1005);
  });

  it('「全部」对乱序或并列时间戳同样取最新记录，并忽略空条目', () => {
    const input: any[] = [
      null,
      { id: 'old', timestamp: '1' },
      { id: 'new-a', timestamp: 9 },
      { id: 'middle', timestamp: 5 },
      { id: 'new-b', timestamp: 9 },
    ];
    expect(latestEntriesForAllRange(input, 2).map((entry) => entry.id)).toEqual(['new-a', 'new-b']);
    expect(input.map((entry) => entry?.id)).toEqual([undefined, 'old', 'new-a', 'middle', 'new-b']);
    expect(latestEntriesForAllRange([], 10)).toEqual([]);
    expect(latestEntriesForAllRange(input, 0)).toEqual([]);
  });

  it('「全部」不超过 1000 条时保留原顺序与全部记录', () => {
    const entries = [{ id: 'a', timestamp: 1 }, { id: 'b', timestamp: 3 }, { id: 'c', timestamp: 2 }];
    expect(latestEntriesForAllRange(entries)).toEqual(entries);
    expect(latestEntriesForAllRange(entries)).not.toBe(entries);
  });

  it('自定义范围以 3000 条为界，等于上限仍可应用', () => {
    expect(STATS_RANGE_CUSTOM_LIMIT).toBe(3000);
    expect(customRangeBlocked(3000)).toBe(false);
    expect(customRangeBlocked(3001)).toBe(true);
  });

  it('「全部」仅图表取最近 1000 条，顶部汇总、四小块与模型汇总表保留筛选后的全量', () => {
    const entries = Array.from({ length: 1005 }, (_, i) => ({ id: `r${i}`, timestamp: 1005 - i, model: i === 500 ? 'skip' : 'keep' }));
    const { summary, chart } = buildStatsRangeDatasets(entries, true, (rows) => rows.filter((entry) => entry.model === 'keep'));
    expect(summary).toHaveLength(1004);
    expect(summary[summary.length - 1].id).toBe('r1004');
    expect(chart).toHaveLength(999);
    expect(chart[0].id).toBe('r0');
    expect(chart[chart.length - 1].id).toBe('r999');
    expect(chart.some((entry) => entry.id === 'r500' || entry.id === 'r1004')).toBe(false);
    expect(entries).toHaveLength(1005);
  });

  it('其他范围不截断，汇总与图表共用同一份筛选结果', () => {
    const entries = Array.from({ length: 1005 }, (_, i) => ({ id: `r${i}`, timestamp: 1005 - i }));
    const filter = (rows: any[]) => rows.slice(0, 1005);
    const { summary, chart } = buildStatsRangeDatasets(entries, false, filter);
    expect(summary).toHaveLength(1005);
    expect(chart).toBe(summary);
  });
});
