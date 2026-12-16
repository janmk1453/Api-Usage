/**
 * 历史库基准（手动运行，默认跳过，不参与 CI）
 *
 * PowerShell：$env:AUS_BENCH='1'; $env:AUS_BENCH_N='50000'; npx vitest run src/data/history-store.perf.test.ts
 *
 * 说明：fake-indexeddb 是纯 JS 实现，绝对耗时高于真实浏览器；
 * 这里主要用于回归「写入/分页/删除是否随条数线性劣化」，真实设备验收仍需在酒馆里跑。
 */
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import * as store from './history-store';
import { filterStatsRows, sortStatsRows, toStatsRow } from './history-stats';

const env: any = (globalThis as any).process?.env || {};
const enabled = env.AUS_BENCH === '1';
const TOTAL = Math.max(1000, Number(env.AUS_BENCH_N) || 50000);

function makeEntry(index: number): any {
  const timestamp = 1_700_000_000_000 + index;
  const hit = index % 97;
  const miss = 100 + (index % 53);
  const completion = 20 + (index % 31);
  const prompt = hit + miss;
  return {
    id: `h_${timestamp}_${index}`,
    timestamp,
    model: `model-${index % 4}`,
    requestId: `req-${index}`,
    chatId: `chat-${index % 200}`,
    chatName: `对话 ${index % 200}`,
    endpointId: `endpoint-${index % 12}`,
    endpointLabel: `接入 ${index % 12}`,
    credentialId: `credential-${index % 30}`,
    credentialLabel: `密钥 ${index % 30}`,
    walletId: `wallet-${index % 8}`,
    prompt_tokens: prompt,
    cache_hit_tokens: hit,
    cache_miss_tokens: miss,
    completion_tokens: completion,
    total_tokens: prompt + completion,
    input_cost: miss * 0.001,
    output_cost: completion * 0.002,
    cost: miss * 0.001 + completion * 0.002,
    cache_hit_rate: (hit / prompt) * 100,
    priceType: 'standard',
    pricingSource: 'model',
    duration: 1000 + (index % 500),
    ttft: 200 + (index % 100),
    tokenRate: 30 + (index % 20),
    streamed: true,
    finishReason: 'stop',
    isTruncated: false,
    sourceType: 'custom',
    origin: 'chat',
    requestOrigin: { kind: 'tavern', id: 'chat', label: '对话' },
    raw_usage: { prompt_tokens: prompt, completion_tokens: completion, total_tokens: prompt + completion },
    messages: index % 5 === 0 ? [{ role: 'user', content: 'x'.repeat(80) }] : [],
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

describe.skipIf(!enabled)('历史库基准', () => {
  it(`写入 / 分页 / 删除 ${TOTAL} 条`, async () => {
    await dropDb();
    const entries = Array.from({ length: TOTAL }, (_, index) => makeEntry(index));
    const rows = entries.map(toStatsRow);

    const writeStart = performance.now();
    for (let offset = 0; offset < TOTAL; offset += store.HISTORY_BATCH_SIZE) {
      const chunk = entries.slice(offset, offset + store.HISTORY_BATCH_SIZE);
      const rowChunk = rows.slice(offset, offset + store.HISTORY_BATCH_SIZE);
      await store.putEntries(chunk, rowChunk);
    }
    const writeMs = performance.now() - writeStart;

    const readStart = performance.now();
    const stats = await store.getAllStatsRows();
    const readMs = performance.now() - readStart;

    const filterStart = performance.now();
    const filtered = filterStatsRows(stats, { model: 'model-3', keyword: '对话 7' });
    const sorted = sortStatsRows(filtered, 'timestamp', true);
    const page = sorted.slice(0, 30);
    const queryMs = performance.now() - filterStart;

    const recentStart = performance.now();
    const recent = await store.getRecentRecords(200);
    const recentMs = performance.now() - recentStart;

    // fake-indexeddb 的逐条 delete 会随库规模退化，默认只删 500 条做回归；
    // 真实浏览器删除性能请用 AUS_BENCH_DELETE 调整并在酒馆里实测。
    const deleteCount = Math.min(Number(env.AUS_BENCH_DELETE) || 500, stats.length);
    const doomed = stats.slice(0, deleteCount).map((row) => row.id);
    const deleteStart = performance.now();
    await store.deleteByIds(doomed);
    const deleteMs = performance.now() - deleteStart;
    const remain = await store.countRecords();

    console.log(`[bench] 条数=${TOTAL} 写入=${writeMs.toFixed(0)}ms 全量读=${readMs.toFixed(0)}ms ` +
      `筛选+排序+分页=${queryMs.toFixed(0)}ms 最近200=${recentMs.toFixed(0)}ms 删${doomed.length}=${deleteMs.toFixed(0)}ms`);
    expect(stats).toHaveLength(TOTAL);
    expect(page).toHaveLength(Math.min(30, sorted.length));
    expect(recent).toHaveLength(200);
    expect(remain).toBe(TOTAL - doomed.length);
  }, 600_000);
});
