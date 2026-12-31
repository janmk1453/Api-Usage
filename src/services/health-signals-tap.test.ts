import { describe, expect, it } from 'vitest';
import { buildHealthReport, scanTapHealth, MISSING_SIGNAL_TTL_MS } from './health-signals';

/** 造一条「看起来就是正常对话」的孤儿探针记录 */
function tap(over: Record<string, any> = {}): any {
  return {
    id: 'tap:' + Math.random().toString(16).slice(2),
    at: 1000,
    endedAt: 1500,
    url: '/api/backends/chat-completions/generate',
    endpoint: 'chat',
    actorKind: 'tavern',
    actorId: 'main',
    actorLabel: '酒馆主窗',
    stackTop: '',
    attribution: 'tavern',
    model: 'deepseek-v4',
    requestType: 'normal',
    stream: true,
    messageCount: 12,
    promptChars: 900,
    structured: true,
    purposeKey: 'k1',
    purposeLabel: '结构化输出',
    promptHint: '',
    usage: { prompt: 100, completion: 50, total: 150 },
    usageMissing: false,
    durationMs: 1200,
    ttftMs: 200,
    status: 200,
    error: '',
    state: 'orphan',
    settledBy: '',
    settledAt: 0,
    ...over,
  };
}

describe('scanTapHealth 提示文案', () => {
  it('偶发一条孤儿探针不提示', () => {
    expect(scanTapHealth([tap()])).toHaveLength(0);
  });

  it('同簇累计到两次才提示，文案带上用途与发起方', () => {
    const out = scanTapHealth([tap(), tap({ at: 2000 })]);
    expect(out).toHaveLength(1);
    expect(out[0].kind).toBe('missing-usage');
    expect(out[0].detail).toContain('2 次');
    expect(out[0].detail).toContain('结构化输出');
    expect(out[0].detail).toContain('酒馆主窗');
    expect(out[0].detail).toContain('12 条消息');
    expect(out[0].detail).toContain('疑似正常对话');
    expect(out[0].reason).toBe('missing');
  });

  it('quiet 单列为后台静默请求未入账，仍是真实用量 warn，不重复「静默请求」', () => {
    const base = 1_790_000_000_000;
    const out = scanTapHealth([
      tap({ id: 'tap:q1', at: base, requestType: 'quiet', purposeLabel: '静默请求', messageCount: 7 }),
      tap({ id: 'tap:q2', at: base + 60_000, requestType: 'quiet', purposeLabel: '静默请求', messageCount: 7 }),
      tap({ id: 'tap:q3', at: base + 120_000, requestType: 'quiet', purposeLabel: '静默请求', messageCount: 7 }),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].kind).toBe('missing-usage');
    expect(out[0].severity).toBe('warn');
    expect(out[0].reason).toBe('quiet-missing');
    expect(out[0].detail).toContain('3 次后台静默请求未入账');
    expect(out[0].detail).not.toContain('疑似正常对话');
    expect(out[0].detail).toContain('酒馆主窗');
    expect(out[0].detail).toContain('7 条消息');
    // 正文已说明是后台静默请求，后缀不再重复同一词。
    expect(out[0].detail.match(/静默请求/g)).toHaveLength(1);
  });

  it('按 30 分钟滑窗统计两个 quiet 簇：取最新簇的真实 3 条与最后一条锚点', () => {
    const base = 1_790_000_000_000;
    const old = [0, 250_000, 280_000].map((ms, i) => tap({
      id: 'tap:old' + i, at: base + ms, requestType: 'quiet', purposeLabel: '静默请求', messageCount: 7, model: 'deepseek-flash',
    }));
    const fresh = [3_581_000, 4_417_000, 4_735_000].map((ms, i) => tap({
      id: 'tap:fresh' + i, at: base + ms, requestType: 'quiet', purposeLabel: '静默请求', messageCount: 7, model: 'deepseek-flash',
    }));
    const out = scanTapHealth([...fresh, ...old]);
    expect(out).toHaveLength(1);
    expect(out[0].detail).toContain('3 次后台静默请求未入账');
    expect(out[0].at).toBe(base + 4_735_000);
    expect(out[0].tapId).toBe('tap:fresh2');
  });

  it('同组后续请求到达后，锚点与次数都移到最新窗口', () => {
    const base = 1_790_000_000_000;
    const out = scanTapHealth([0, 1_000, 2_000, 40 * 60_000].map((ms, i) => tap({
      id: 'tap:n' + i, at: base + ms, messageCount: 12,
    })));
    expect(out).toHaveLength(1);
    expect(out[0].detail).toContain('3 次疑似正常对话');
    expect(out[0].at).toBe(base + 2_000);
    expect(out[0].tapId).toBe('tap:n2');
  });

  it('只有几毫秒的假探针不算「没记进历史」', () => {
    const short = { durationMs: 4, settledBy: 'too-short' };
    expect(scanTapHealth([tap(short), tap({ ...short, at: 2000 })])).toHaveLength(0);
  });

  it('提示里的模型名去掉 [A] / [D] 之类前缀', () => {
    const out = scanTapHealth([
      tap({ model: '[A]gemini-3.8-flash' }),
      tap({ at: 2000, model: '[A]gemini-3.8-flash' }),
    ]);
    expect(out[0].model).toBe('gemini-3.8-flash');
  });

  it('不同发起方的同用途聚簇文案互不相同，用户能分辨', () => {
    const out = scanTapHealth([
      tap(),
      tap({ at: 2000 }),
      tap({ at: 3000, actorKind: 'plugin', actorLabel: 'some-extension', purposeKey: 'k2' }),
      tap({ at: 4000, actorKind: 'plugin', actorLabel: 'some-extension', purposeKey: 'k2' }),
    ]);
    expect(out).toHaveLength(2);
    expect(out[0].detail).not.toBe(out[1].detail);
    expect(out.map((s) => s.detail).join(' ')).toContain('some-extension');
    expect(new Set(out.map((s) => s.signature)).size).toBe(2);
  });

  it('旧版本遗留、已重判为 legacy 的探针不再提示', () => {
    const legacy = { durationMs: 1200, settledBy: 'legacy' };
    expect(scanTapHealth([tap(legacy), tap({ ...legacy, at: 2000 })])).toHaveLength(0);
  });

  it('旧探针聚簇按发生时间老化，不长期挂面板', () => {
    const base = 1_790_000_000_000;
    const taps = [tap({ at: base }), tap({ at: base + 300_000 })];
    const fresh = buildHealthReport({ taps, stages: [], consoleEntries: [], history: [], now: base + 3_600_000 });
    expect(fresh.counts['missing-usage']).toBe(1);
    // 信号锚点是簇里最新一条（base + 300_000）
    const stale = buildHealthReport({ taps, stages: [], consoleEntries: [], history: [], now: base + 300_000 + MISSING_SIGNAL_TTL_MS + 1 });
    expect(stale.counts['missing-usage']).toBe(0);
  });
});
