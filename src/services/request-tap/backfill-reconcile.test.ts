/**
 * 探针对账里的精确用量回填：
 * 现有采集没记下、但探针拿到完整 usage 的请求，优先补记历史并标记 settled/backfill；
 * 账本未就绪、旧版本记录、已回填过的记录都不能重复写或提前判 orphan。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const records: any[] = [];
const patches: Array<{ id: string; patch: any }> = [];
const histories: any[] = [];

vi.mock('./store', () => ({
  listTapRecords: () => records.slice(),
  patchTapRecord: (id: string, patch: any) => { patches.push({ id, patch }); },
  updateTapRecords: () => 0,
  clearTapRecords: () => {},
}));
vi.mock('./capture', () => ({
  installTapCapture: () => {},
  uninstallTapCapture: () => {},
  tapDebugRecord: () => {},
}));
vi.mock('../../data/events', () => ({ DataEvents: {}, on: () => () => {} }));
vi.mock('../../store/persistence', () => ({ getAllHistory: async () => histories.slice() }));

const AT = 1_000_000;
function tap(over: Record<string, any> = {}): any {
  return {
    v: 3,
    id: 'tap:1',
    at: AT,
    endedAt: AT + 38427,
    url: '/api/backends/chat-completions/generate',
    endpoint: 'chat',
    actorKind: 'tavern',
    actorId: 'main',
    actorLabel: '酒馆主窗',
    stackTop: '',
    model: 'deepseek-flash',
    requestType: 'swipe',
    stream: true,
    messageCount: 4,
    promptChars: 12000,
    structured: false,
    purposeKey: 'k',
    purposeLabel: '长上下文请求',
    promptHint: '',
    usage: { prompt: 25399, completion: 5865, total: 31264, hit: 20480, miss: 4919 },
    usageMissing: false,
    durationMs: 38427,
    ttftMs: 800,
    bodyDone: true,
    status: 200,
    error: '',
    state: 'pending',
    settledBy: null,
    settledAt: null,
    ...over,
  };
}

async function load() {
  vi.resetModules();
  const index = await import('./index');
  return index;
}

beforeEach(() => {
  records.length = 0;
  patches.length = 0;
  histories.length = 0;
});

describe('探针精确用量回填与对账', () => {
  it('账本就绪且未命中时调用回填，并把探针标为 settled/backfill', async () => {
    const index = await load();
    await index.hydrateLedgerFromHistory();
    const calls: any[] = [];
    index.setTapBackfillHandler((rec: any) => { calls.push(rec); return { ok: true }; });
    records.push(tap());
    index.reconcilePending(AT + 38427 + index.RECONCILE_DELAY_MS + 1000);
    expect(calls).toHaveLength(1);
    expect(calls[0].id).toBe('tap:1');
    expect(patches).toHaveLength(1);
    expect(patches[0].patch).toMatchObject({ state: 'settled', settledBy: 'backfill' });
  });

  it('账本未就绪时先保留 pending，不提前判 orphan，也不调用回填', async () => {
    const index = await load();
    const calls: any[] = [];
    index.setTapBackfillHandler((rec: any) => { calls.push(rec); return { ok: true }; });
    records.push(tap());
    const now = AT + 38427 + index.RECONCILE_DELAY_MS + 1000;
    index.reconcilePending(now);
    expect(calls).toHaveLength(0);
    expect(patches).toHaveLength(0);
    await index.hydrateLedgerFromHistory();
    index.reconcilePending(now);
    expect(patches[0].patch).toMatchObject({ state: 'settled', settledBy: 'backfill' });
  });

  it('旧版本探针、过短请求与回填失败仍走原有 orphan 归因', async () => {
    const index = await load();
    await index.hydrateLedgerFromHistory();
    let called = 0;
    index.setTapBackfillHandler((rec: any) => {
      called += 1;
      if (rec.id === 'tap:fail') throw new Error('boom');
      return {};
    });
    records.push(tap({ id: 'tap:old', v: 2 }));
    records.push(tap({ id: 'tap:short', durationMs: 30, usage: null }));
    records.push(tap({ id: 'tap:fail' }));
    index.reconcilePending(AT + 38427 + index.RECONCILE_DELAY_MS + 1000);
    expect(called).toBe(1);
    const byId = new Map(patches.map((p) => [p.id, p.patch]));
    expect(byId.get('tap:old')).toMatchObject({ state: 'orphan' });
    expect(byId.get('tap:old').settledBy).toBe(null);
    expect(byId.get('tap:short')).toMatchObject({ state: 'orphan', settledBy: 'too-short' });
    expect(byId.get('tap:fail')).toMatchObject({ state: 'orphan' });
  });

  it('历史账本里已有同一回填键时不重复写，只认账并标 settled', async () => {
    histories.push({ timestamp: AT, requestId: 'tap-backfill:tap:1', model: 'deepseek-flash', prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 });
    const index = await load();
    await index.hydrateLedgerFromHistory();
    let called = 0;
    index.setTapBackfillHandler(() => { called += 1; return {}; });
    records.push(tap());
    index.reconcilePending(AT + 38427 + index.RECONCILE_DELAY_MS + 1000);
    expect(called).toBe(0);
    expect(patches[0].patch).toMatchObject({ state: 'settled', settledBy: 'backfill' });
  });
});
