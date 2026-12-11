import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ensureHistoryId, makeHistoryId, migrateLegacyToV2 } from './history-migration';
import * as store from './history-store';

function entry(timestamp: number, tokens: number, extra: any = {}): any {
  return {
    timestamp,
    model: 'deepseek-flash',
    total_tokens: tokens,
    prompt_tokens: tokens,
    cache_hit_tokens: 0,
    cache_miss_tokens: tokens,
    completion_tokens: 0,
    cost: 1,
    ...extra,
  };
}

async function dropDb(): Promise<void> {
  await store.closeHistoryDB();
  await new Promise<void>((resolve) => {
    const req = (globalThis as any).indexedDB.deleteDatabase(store.HISTORY_DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

describe('旧版历史迁移到 v2', () => {
  beforeEach(async () => { await dropDb(); });
  afterEach(async () => { await dropDb(); });

  it('合并热区与冷库，按指纹去重并保持时间倒序', async () => {
    const hot = [entry(1000, 10), entry(3000, 30)];
    const cold = [entry(3000, 30), entry(2000, 20), entry(4000, 40)];
    const result = await migrateLegacyToV2(hot, cold);

    expect(result.sourceCount).toBe(5);
    expect(result.duplicated).toBe(1);
    expect(result.entries).toHaveLength(4);
    expect(result.entries.map((row) => row.timestamp)).toEqual([4000, 3000, 2000, 1000]);
    expect(await store.countRecords()).toBe(4);
    expect(await store.getAllStatsRows()).toHaveLength(4);
    const meta = await store.getMeta();
    expect(meta?.schemaVersion).toBe(2);
    expect(meta?.recordCount).toBe(4);
    expect(meta?.sourceCount).toBe(5);
    // 旧数据只读：迁移不能给原对象补 id，否则旧版热区会被改写
    expect(hot[0].id).toBeUndefined();
    expect(cold[0].id).toBeUndefined();
  });

  it('重复迁移幂等，id 与条数保持一致', async () => {
    const hot = [entry(1000, 10), entry(2000, 20)];
    const first = await migrateLegacyToV2(hot, []);
    const second = await migrateLegacyToV2(hot, []);
    expect(second.entries.map((row) => row.id)).toEqual(first.entries.map((row) => row.id));
    expect(await store.countRecords()).toBe(2);
  });

  it('过滤掉非对象与时间戳非法的脏条目', async () => {
    const dirty: any[] = [null, 'x', { timestamp: NaN }, { timestamp: 'abc' }, entry(1000, 10)];
    const result = await migrateLegacyToV2(dirty, []);
    expect(result.sourceCount).toBe(1);
    expect(result.entries).toHaveLength(1);
    expect(await store.countRecords()).toBe(1);
  });

  it('稳定 id：Agent Run / requestId 优先，冲突追加序号', () => {
    expect(makeHistoryId(entry(1000, 10, { agentRunId: 'run-1', requestId: 'req-1' }))).toBe('a_run-1');
    expect(makeHistoryId(entry(1000, 10, { requestId: 'req-1' }))).toBe('r_req-1');
    const used = new Set<string>();
    const first = ensureHistoryId(entry(1000, 10, { requestId: 'same' }), used);
    const second = ensureHistoryId(entry(1001, 11, { requestId: 'same' }), used);
    expect(first).toBe('r_same');
    expect(second).toBe('r_same_2');
  });
});
