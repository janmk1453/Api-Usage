import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getHistoryForStats, invalidateStatsCache } from './stats-view';
import { repository } from '../data/repository';
import { emit, DataEvents } from '../data/events';
import { state } from '../store/index';
import { defaultSettings } from '../types/settings';

const rec = (n: number): any => ({ id: 'r' + n, timestamp: n, model: 'deepseek-flash', total_tokens: n, completion_tokens: n, cache_hit_tokens: 0, cache_miss_tokens: n });

describe('统计页历史快照缓存', () => {
  beforeEach(() => { invalidateStatsCache(); state.settings = defaultSettings(); state.history = []; });
  afterEach(() => { vi.restoreAllMocks(); invalidateStatsCache(); state.history = []; });

  it('切回统计页复用全量数组，不重读仓库也不重建全量键集', async () => {
    const a = rec(1), b = rec(2), c = rec(3);
    state.history = [b, a];
    const load = vi.spyOn(repository, 'getAllHistoryLite').mockResolvedValue([c, b, a]);
    const first = await getHistoryForStats();
    expect(load).toHaveBeenCalledTimes(1);
    expect(first.map((x: any) => x.timestamp)).toEqual([3, 2, 1]);
    // 未收到通知的新热记录仍要合入（旧行为），但全量已经覆盖的 200 条热镜像不再反复计算全量键。
    const d = rec(4);
    state.history = [d, b, a];
    const second = await getHistoryForStats();
    expect(load).toHaveBeenCalledTimes(1);
    expect(second.map((x: any) => x.timestamp)).toEqual([4, 3, 2, 1]);
    expect(await getHistoryForStats()).toBe(second);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('历史新增或更新事件会使缓存失效，下次读取仓库最新数据', async () => {
    const a = rec(1), b = rec(2);
    state.history = [a];
    const load = vi.spyOn(repository, 'getAllHistoryLite').mockResolvedValueOnce([a]).mockResolvedValueOnce([b, a]).mockResolvedValueOnce([rec(3), b, a]);
    expect(await getHistoryForStats()).toEqual([a]);
    emit(DataEvents.HISTORY_ADDED, b);
    expect((await getHistoryForStats()).map((x: any) => x.timestamp)).toEqual([2, 1]);
    expect(load).toHaveBeenCalledTimes(2);
    emit(DataEvents.UPDATED);
    expect((await getHistoryForStats()).map((x: any) => x.timestamp)).toEqual([3, 2, 1]);
    expect(load).toHaveBeenCalledTimes(3);
  });
});
