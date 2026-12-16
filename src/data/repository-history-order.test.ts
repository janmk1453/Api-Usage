import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { repository, resetHistoryEngine } from './repository';
import { state } from '../store/index';
import { defaultSettings } from '../types/settings';
import { clearHistoryCold, flushSaveHot } from '../store/persistence';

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

describe('历史记录写入顺序', () => {
  beforeEach(async () => {
    await resetHistoryEngine();
    await dropV2HistoryDb();
    await seedEngine();
  });

  afterEach(() => {
    flushSaveHot();
  });

  it('Agent Run 的旧时间戳不会顶到列表第一条', async () => {
    const now = Date.now();
    await repository.addEntriesBatch([realEntry(now - 2000), realEntry(now - 4000)]);
    // Agent Run 的 timestamp 取 run 的 createdAt，可能远早于当前时间
    await repository.addAgentRunEntry({
      agentRunId: 'run-old-order',
      hit: 4000,
      miss: 500,
      comp: 120,
      total: 4620,
      model: 'deepseek-flash',
      timestamp: now - 40 * 86400000,
    } as any);

    const rows = await repository.getAllHistoryLite();
    expect(rows.map((row: any) => Number(row.timestamp))).toEqual([now - 2000, now - 4000, now - 40 * 86400000]);
    // 历史页首屏先读 state.history 镜像，镜像也必须是最新在最前
    expect(state.history[0].timestamp).toBe(now - 2000);
    expect(await repository.getHistoryCount()).toBe(3);
  });

  it('旧记录不会挤掉镜像里的最新记录', async () => {
    const now = Date.now();
    const list = Array.from({ length: 200 }, (_, i) => realEntry(now - i * 1000));
    await repository.addEntriesBatch(list);
    await repository.addAgentRunEntry({
      agentRunId: 'run-old-mirror',
      hit: 4000,
      miss: 500,
      comp: 120,
      total: 4620,
      model: 'deepseek-flash',
      timestamp: now - 40 * 86400000,
    } as any);

    expect(state.history.length).toBe(200);
    expect(state.history[0].timestamp).toBe(now);
    // 第 200 条（最旧的那条）仍应留在镜像里，没有被旧 Agent 记录挤出去
    expect(state.history[199].timestamp).toBe(now - 199 * 1000);
  });

  it('重新加载后顺序与写入后一致', async () => {
    const now = Date.now();
    await repository.addEntriesBatch([realEntry(now - 2000), realEntry(now - 4000)]);
    await repository.addAgentRunEntry({
      agentRunId: 'run-old-reload',
      hit: 4000,
      miss: 500,
      comp: 120,
      total: 4620,
      model: 'deepseek-flash',
      timestamp: now - 40 * 86400000,
    } as any);
    const before = (await repository.getAllHistoryLite()).map((row: any) => Number(row.timestamp));
    await repository.hydrate();
    const after = (await repository.getAllHistoryLite()).map((row: any) => Number(row.timestamp));
    expect(after).toEqual(before);
  });

  it('v2 同步轻量快照与异步全量同序同内容，改返回副本不影响仓库', async () => {
    const now = Date.now();
    await repository.addEntriesBatch([realEntry(now - 2000), realEntry(now - 4000), realEntry(now - 3000)]);
    const snapshot = repository.peekAllHistoryLite();
    expect(snapshot).not.toBeNull();
    expect(snapshot!.map((row: any) => Number(row.timestamp))).toEqual([now - 2000, now - 3000, now - 4000]);
    expect(snapshot!.map((row: any) => row.timestamp)).toEqual((await repository.getAllHistoryLite()).map((row: any) => row.timestamp));
    snapshot!.length = 0;
    expect(await repository.getHistoryCount()).toBe(3);
    expect(repository.peekAllHistoryLite()!.length).toBe(3);
  });
});
