import { describe, expect, it } from 'vitest';
import { isBackfillableTap } from './backfill';

function tap(over: Record<string, any> = {}): any {
  return {
    v: 3,
    id: 'tap:1',
    at: 1_000_000,
    endedAt: 1_038_427,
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
    usage: { prompt: 25399, completion: 5865, total: 31264, hit: 20480, miss: 4919 },
    usageMissing: false,
    durationMs: 38427,
    ttftMs: 800,
    status: 200,
    error: '',
    state: 'pending',
    settledBy: null,
    settledAt: null,
    ...over,
  };
}

describe('探针精确用量回填的资格判定', () => {
  it('新版、chat、2xx、完整 usage、非过短的 pending 探针可回填', () => {
    expect(isBackfillableTap(tap())).toBe(true);
  });

  it('旧版本记录不回填（避免一次性补旧账）', () => {
    expect(isBackfillableTap(tap({ v: 2 }))).toBe(false);
    expect(isBackfillableTap(tap({ v: undefined }))).toBe(false);
  });

  it('只处理 pending、chat 端点且无错误', () => {
    expect(isBackfillableTap(tap({ state: 'orphan' }))).toBe(false);
    expect(isBackfillableTap(tap({ state: 'settled' }))).toBe(false);
    expect(isBackfillableTap(tap({ endpoint: 'text' }))).toBe(false);
    expect(isBackfillableTap(tap({ endpoint: 'other' }))).toBe(false);
    expect(isBackfillableTap(tap({ error: 'network error' }))).toBe(false);
    expect(isBackfillableTap(tap({ status: 500 }))).toBe(false);
    expect(isBackfillableTap(tap({ status: null }))).toBe(false);
  });

  it('过短、缺 usage 或全 0 用量不补账', () => {
    expect(isBackfillableTap(tap({ durationMs: 120 }))).toBe(false);
    expect(isBackfillableTap(tap({ usageMissing: true }))).toBe(false);
    expect(isBackfillableTap(tap({ usage: null }))).toBe(false);
    expect(isBackfillableTap(tap({ usage: { prompt: 0, completion: 0, total: 0, hit: 0, miss: 0 } }))).toBe(false);
    expect(isBackfillableTap(tap({ model: '' }))).toBe(false);
  });
});
