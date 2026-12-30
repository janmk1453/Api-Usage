import { afterEach, describe, expect, it, vi } from 'vitest';
import { repository } from '../data/repository';
import { backfillTapRecord, tapOriginOf } from './tap-backfill';

function tap(over: Record<string, any> = {}): any {
  return {
    v: 3,
    id: 'tap:1',
    at: 1_000_000,
    endedAt: 1_038_427,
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

afterEach(() => { vi.restoreAllMocks(); });

describe('探针精确用量回填的入库映射', () => {
  it('把完整 usage 映射成 repository.addEntry 参数，usageSource 标 upstream', () => {
    const spy = vi.spyOn(repository, 'addEntry').mockReturnValue({ id: 'h1' } as any);
    const now = 2_000_000;
    const result = backfillTapRecord(tap(), now);
    expect(result).toEqual({ id: 'h1' });
    expect(spy).toHaveBeenCalledTimes(1);
    const args: any[] = spy.mock.calls[0] as any[];
    expect(args[0]).toEqual({
      prompt_tokens: 25399,
      completion_tokens: 5865,
      total_tokens: 31264,
      prompt_cache_hit_tokens: 20480,
      prompt_cache_miss_tokens: 4919,
    });
    expect(args[1]).toBe('deepseek-flash');
    expect(args[2]).toEqual([]);
    // 起点按探针实测耗时倒推，时长与真实请求一致
    expect(args[3]).toBe(now - 38427);
    expect(args[4]).toBeUndefined();
    expect(args[5]).toBeUndefined();
    expect(args[6]).toBe(0);
    expect(args[7]).toBe(0);
    expect(args[8]).toBeNull();
    expect(args[9]).toBeNull();
    expect(args[10]).toBe('tap-backfill:tap:1');
    expect(args[11]).toBe(true);
    expect(args[12]).toMatchObject({
      usageSource: 'upstream',
      requestOrigin: { kind: 'tavern', id: 'tavern', label: '酒馆主界面' },
    });
  });

  it('缓存命中超出输入时收敛到输入以内，miss 按 prompt - hit 计', () => {
    const spy = vi.spyOn(repository, 'addEntry').mockReturnValue({ id: 'h2' } as any);
    backfillTapRecord(tap({ usage: { prompt: 100, completion: 10, total: 110, hit: 150, miss: 0 } }), 2_000_000);
    const usage = (spy.mock.calls[0] as any[])[0];
    expect(usage.prompt_cache_hit_tokens).toBe(100);
    expect(usage.prompt_cache_miss_tokens).toBe(0);
  });

  it('不符合回填资格时不调用入库', () => {
    const spy = vi.spyOn(repository, 'addEntry');
    expect(backfillTapRecord(tap({ v: 2 }), 2_000_000)).toBeNull();
    expect(backfillTapRecord(tap({ usage: null }), 2_000_000)).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('探针来源 → 历史请求来源', () => {
  it('扩展 / 脚本 / 未识别分别映射', () => {
    expect(tapOriginOf(tap({ actorKind: 'plugin', actorLabel: 'Foo', stackTop: 'at x (foo.js:1:2)' }))).toEqual({
      kind: 'extension', id: 'at x (foo.js:1:2)', label: 'Foo',
    });
    expect(tapOriginOf(tap({ actorKind: 'script', actorLabel: '', actorId: 'src' }))).toEqual({
      kind: 'script', id: 'src', label: 'iframe 脚本',
    });
    expect(tapOriginOf(tap({ actorKind: 'unknown' }))).toBeNull();
  });
});
