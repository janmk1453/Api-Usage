import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { repository, resetHistoryEngine } from '../data/repository';
import { state } from '../store/index';
import { defaultSettings } from '../types/settings';
import { clearHistoryCold, flushSaveHot } from '../store/persistence';
import { generateDebugBatch } from './debug';

/** v2 库是模块级单例，用例之间必须把库和引擎状态一起清掉，否则会互相污染 */
async function dropV2HistoryDb(): Promise<void> {
  await new Promise<void>((resolve) => {
    const req = (globalThis as any).indexedDB?.deleteDatabase?.('api_usage_stat_db_v2');
    if (!req) { resolve(); return; }
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

function realEntry(timestamp: number): any {
  return {
    timestamp,
    model: 'deepseek-flash',
    total_tokens: 10,
    prompt_tokens: 10,
    cache_hit_tokens: 0,
    cache_miss_tokens: 10,
    completion_tokens: 0,
    input_cost: 0.001,
    output_cost: 0,
    cost: 0.001,
  };
}

async function seedEngine(): Promise<void> {
  const context = { extensionSettings: {}, saveSettingsDebounced: vi.fn() };
  (globalThis as any).SillyTavern = { getContext: () => context };
  state.history = [];
  state.total_tokens = 0;
  state.total_cost = 0;
  state.input_tokens = 0;
  state.output_tokens = 0;
  state.cache_hit_tokens = 0;
  state.cache_miss_tokens = 0;
  state.input_cost = 0;
  state.output_cost = 0;
  state.rounds = 0;
  state.settings = defaultSettings();
  state.wallets = [];
  state.walletIgnored = [];
  await clearHistoryCold();
  await repository.hydrate();
}

function setDebugInput(count: number): void {
  const s = state.settings as any;
  s.debugDateStart = '2026-01-01';
  s.debugDateEnd = '2026-01-10';
  s.debugBatchCount = count;
  s.debugModel = 'deepseek-flash';
  s.debugHit = 1000;
  s.debugMiss = 500;
  s.debugOutput = 200;
}

describe('调试模式模拟数据', () => {
  beforeEach(async () => {
    await resetHistoryEngine();
    await dropV2HistoryDb();
    await seedEngine();
    vi.stubGlobal('alert', vi.fn());
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    flushSaveHot();
    await resetHistoryEngine();
    await dropV2HistoryDb();
    await clearHistoryCold();
    delete (globalThis as any).SillyTavern;
  });

  it('生成的模拟数据写进 v2 全量投影，而不是只留在 200 条镜像里', async () => {
    setDebugInput(300);
    const written = await generateDebugBatch();

    expect(written).toBe(300);
    const rows = await repository.getAllHistoryLite();
    expect(rows).toHaveLength(300);
    expect(rows.every((row: any) => row._debug === true)).toBe(true);
    // 镜像只保留最近 200 条，但全量投影与聚合必须看到全部 300 条
    expect(state.history.length).toBe(200);
    expect((state.history[0] as any)._debug).toBe(true);
    expect(state.total_tokens).toBeGreaterThan(0);
    expect(await repository.getHistoryCount()).toBe(300);
  });

  it('清除调试数据只删 _debug 记录，不会碰其余历史', async () => {
    await repository.addEntriesBatch([realEntry(Date.now() + 86400000)]);
    setDebugInput(5);
    await generateDebugBatch();
    expect(await repository.getHistoryCount()).toBe(6);

    const removed = await repository.deleteEntriesWhere((entry: any) => entry?._debug === true);

    expect(removed).toBe(5);
    const rows = await repository.getAllHistoryLite();
    expect(rows).toHaveLength(1);
    expect((rows[0] as any)._debug).toBeUndefined();
    expect(rows[0].total_tokens).toBe(10);
    expect(state.history).toHaveLength(1);
    expect(state.total_tokens).toBe(10);
  });

  it('批量写入会补 id，并保持按时间倒序', async () => {
    await repository.addEntriesBatch([realEntry(3000), realEntry(1000), realEntry(2000)]);

    const rows = await repository.getAllHistoryLite();
    expect(rows.map((row: any) => row.timestamp)).toEqual([3000, 2000, 1000]);
    expect(rows.every((row: any) => typeof row.id === 'string' && row.id.length > 0)).toBe(true);
    expect(new Set(rows.map((row: any) => row.id)).size).toBe(3);
  });
});
