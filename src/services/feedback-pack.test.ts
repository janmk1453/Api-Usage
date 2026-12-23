import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { state } from '../store';
import { clearTapRecords, upsertTapRecord } from './request-tap/store';
import { clearConsoleRing, noteConsole } from './console-ring';
import { APP_BUILD_TAG, APP_VERSION, BUILD_NO } from '../constants/version';
import type { TapRecord } from './request-tap/types';
import { clearRecentTurns, noteRecentTurns } from './request-log';
import {
  FEEDBACK_BODY_LIMIT,
  FEEDBACK_NOTE_LIMIT,
  FEEDBACK_SCHEMA,
  FEEDBACK_TARGET_LIMIT,
  FEEDBACK_REQUEST_ID_LIMIT,
  FEEDBACK_TAP_STACK_LIMIT,
  FEEDBACK_TAP_URL_LIMIT,
  buildFeedbackPack,
  consoleDigest,
  conversationDigest,
  envDigest,
  extensionDigest,
  historyDigest,
  isFeedbackProblem,
  settingsDigest,
  tapDigest,
  tapRowDigest,
  tapSummary,
} from './feedback-pack';

function makeTap(id: string, overrides: Partial<TapRecord> = {}): TapRecord {
  return Object.assign(
    {
      id,
      at: 1794700000000,
      endedAt: 1794700001200,
      url: 'https://api.example.com/v1/chat/completions',
      endpoint: 'chat',
      actorKind: 'plugin',
      actorId: 'scripts/extensions/third-party/mvu',
      actorLabel: 'mvu',
      stackTop: 'capture.ts:120',
      attribution: 'A',
      model: 'deepseek-flash',
      requestType: 'normal',
      stream: true,
      transport: 'fetch',
      messageCount: 12,
      promptChars: 2048,
      structured: false,
      purposeKey: 'fp1',
      purposeLabel: '摘要 / 记忆',
      promptHint: '请总结以下内容',
      usage: { prompt: 100, completion: 20, total: 120, hit: 0, miss: 100 },
      usageMissing: false,
      durationMs: 1200,
      ttftMs: 400,
      status: 200,
      error: null,
      state: 'orphan',
      settledBy: null,
      settledAt: null,
    } as TapRecord,
    overrides
  );
}

describe('反馈诊断包', () => {
  beforeEach(() => {
    state.history = [];
    clearTapRecords();
    clearConsoleRing();
  });

  afterEach(() => {
    clearTapRecords();
    clearConsoleRing();
    delete (globalThis as any).SillyTavern;
    vi.restoreAllMocks();
  });

  it('历史摘要按时间倒序取最近 N 条，且不含消息正文', () => {
    state.history = Array.from({ length: 14 }, (_, index) => ({
      timestamp: 1000 + index,
      model: 'm' + index,
      prompt_tokens: index,
      completion_tokens: 1,
      total_tokens: index + 1,
      cache_hit_tokens: 0,
      cost: 0.01,
      sourceType: 'chat',
      endpointLabel: 'DeepSeek 官方',
      credentialLabel: 'k',
      chatId: 'c' + index,
      messages: [{ role: 'user', content: '不该被上传的聊天正文' }],
    })) as any;
    const digest = historyDigest();
    expect(digest.length).toBe(10);
    expect(digest[0].timestamp).toBe(1013);
    expect(digest[9].timestamp).toBe(1004);
    expect(JSON.stringify(digest)).not.toContain('不该被上传的聊天正文');
    expect(digest[0].model).toBe('m13');
  });

  it('历史摘要带请求来源和请求 ID，日志里能核对角标与详情', () => {
    const longRequestId = 'req:' + 'r'.repeat(FEEDBACK_REQUEST_ID_LIMIT + 30);
    state.history = [
      {
        timestamp: 9000,
        model: 'hy4-flash',
        requestId: longRequestId,
        requestOrigin: {
          kind: 'extension',
          id: '    at go (http://h/scripts/extensions/third-party/ST-BaiBai-Image/dist/index.js:3:21)',
          label: 'ST-BaiBai-Image',
        },
      },
      { timestamp: 8000, model: 'hy4-flash' },
    ] as any;
    const digest = historyDigest();
    expect(digest[0].requestOrigin).toEqual({
      kind: 'extension',
      id: '    at go (http://h/scripts/extensions/third-party/ST-BaiBai-Image/dist/index.js:3:21)',
      label: 'ST-BaiBai-Image',
    });
    // 旧记录没有来源字段，必须如实为 null，不能编一个默认值
    expect(digest[1].requestOrigin).toBe(null);
    expect(digest[0].requestId).toHaveLength(FEEDBACK_REQUEST_ID_LIMIT);
    expect(digest[0].requestId).toBe(longRequestId.slice(0, FEEDBACK_REQUEST_ID_LIMIT));
    expect(digest[1].requestId).toBe(null);
  });

  it('探针摘要与对账计数', () => {
    upsertTapRecord(makeTap('tap:1', { state: 'orphan', at: 1000 }));
    upsertTapRecord(makeTap('tap:2', { state: 'settled', settledBy: 'tokens', at: 2000 }));
    upsertTapRecord(makeTap('tap:3', { state: 'pending', at: 3000 }));
    const digest = tapDigest();
    expect(digest.length).toBe(3);
    expect(digest[0].at).toBe(3000);
    expect(digest[0].usage).toEqual({ prompt: 100, completion: 20, total: 120, hit: 0, miss: 100 });
    expect(digest[0].transport).toBe('fetch');
    const summary = tapSummary();
    expect(summary.total).toBe(3);
    expect(summary.orphan).toBe(1);
    expect(summary.settled).toBe(1);
    expect(summary.pending).toBe(1);
  });

  it('控制台摘要脱敏且有条数上限', () => {
    noteConsole('error', ['Authorization: Bearer sk-live-abcdefghijkl'], 1000);
    noteConsole('warn', ['普通警告'], 2000);
    const digest = consoleDigest();
    expect(digest.length).toBe(2);
    expect(String(digest[0].text)).not.toContain('sk-live-abcdefghijkl');
    expect(digest[1].level).toBe('warn');
    expect(consoleDigest(1).length).toBe(1);
  });

  it('环境与会话摘要只取名字类信息', () => {
    (globalThis as any).SillyTavern = {
      getContext: () => ({
        chatId: 'chat-1',
        name2: '时停',
        version: { pkgVersion: '1.19.0' },
        extensionSettings: { api_usage_stat: {}, 'third-party/foo': {} },
      }),
    };
    const conversation = conversationDigest();
    expect(conversation.chatId).toBe('chat-1');
    expect(conversation.character).toBe('时停');
    expect(conversation.stVersion).toBe('1.19.0');
    expect(conversation.extensionKeys).toEqual(['api_usage_stat', 'third-party/foo']);

    const env = envDigest();
    expect(typeof env.timeZone).toBe('string');
    expect(typeof env.mobile).toBe('boolean');
  });

  it('会话信息缺失时不抛错', () => {
    const conversation = conversationDigest();
    expect(conversation.chatId).toBe('');
    expect(conversation.extensionKeys).toEqual([]);
  });

  it('扩展清单支持字符串数组与对象数组，失败时返回空', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ['ext-a', { name: 'ext-b', version: '1.0.0' }] }));
    (globalThis as any).fetch = fetchMock;
    const rows = await extensionDigest(500);
    expect(rows.length).toBe(2);
    expect(rows[0]).toEqual({ name: 'ext-a', version: '', type: '' });
    expect(rows[1]).toMatchObject({ name: 'ext-b', version: '1.0.0' });

    (globalThis as any).fetch = vi.fn(async () => {
      throw new Error('offline');
    });
    expect(await extensionDigest(200)).toEqual([]);
  });

  it('组装诊断包：脱敏、结构齐全、问题类型兜底', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: false, json: async () => [] }));
    state.history = [{ timestamp: 5, model: 'deepseek-flash', total_tokens: 9 }] as any;
    upsertTapRecord(makeTap('tap:9'));

    (globalThis as any).__APP_VERSION__ = '3.2.1';
    const pack = await buildFeedbackPack({
      problem: 'not-recorded',
      note: 'x'.repeat(FEEDBACK_NOTE_LIMIT + 20),
      appVersion: '3.2.1',
      now: 1794719000000,
      record: {
        at: 1794718999000,
        method: 'POST',
        url: 'https://api.example.com/v1/chat?token=secret123',
        requestHeaders: [['authorization', 'Bearer abcdefgh'], ['content-type', 'application/json']],
        requestBody: '{"model":"deepseek-flash","api_key":"sk-live-1"}',
        requestBodyTruncated: false,
        response: { status: 200, statusText: 'OK', headers: [['set-cookie', 'a=1']], durationMs: 900 },
      } as any,
    });

    expect(pack.kind).toBe('aus_request_log');
    expect(pack.schema).toBe(FEEDBACK_SCHEMA);
    expect(pack.appVersion).toBe('3.2.1');
    expect(pack.uploadedAt).toBe(1794719000000);
    expect(pack.report.problem).toBe('not-recorded');
    expect(pack.report.note.length).toBe(FEEDBACK_NOTE_LIMIT);
    const record = pack.record as any;
    expect(record.url).not.toContain('secret123');
    expect(record.requestHeaders[0][1]).toBe('***');
    expect(record.requestBody).not.toContain('sk-live-1');
    expect(record.response.status).toBe(200);

    const diagnostics = pack.diagnostics as any;
    expect(diagnostics.history.length).toBe(1);
    expect(diagnostics.tap.length).toBe(1);
    expect(diagnostics.tapSummary.total).toBe(1);
    expect(Array.isArray(diagnostics.console)).toBe(true);
    expect(diagnostics.settings.appVersion).toBe(APP_VERSION);
    // 构建号是区分「同一版本号的不同构建」的唯一线索，必须随包上传
    expect(diagnostics.settings.buildNo).toBe(BUILD_NO);
    expect(diagnostics.settings.buildTag).toBe(APP_BUILD_TAG);
    expect(diagnostics.conversation).toBeTruthy();
    expect(Array.isArray(diagnostics.extensions)).toBe(true);
    expect(JSON.stringify(pack)).not.toContain('Bearer abcdefgh');
  });

  it('没有问题类型时归 other，没有日志时 record 为空', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: false }));
    const pack = await buildFeedbackPack({ problem: 'weird' as any, now: 1 });
    expect(pack.report.problem).toBe('other');
    expect(pack.record).toBe(null);
    expect(isFeedbackProblem('wrong-data')).toBe(true);
    expect(isFeedbackProblem('nope')).toBe(false);
  });

  it('历史提示「上传反馈日志」：每条异常都被逐条点名（scope=all）', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: false }));
    state.history = [
      { timestamp: 3000, model: 'm-c', total_tokens: 30, requestId: 'r-c' },
      { timestamp: 2000, model: 'm-b', total_tokens: 20, requestId: 'r-b' },
      { timestamp: 1000, model: 'm-a', total_tokens: 10, requestId: 'r-a' },
    ] as any;
    const pack = await buildFeedbackPack({
      problem: 'wrong-data',
      now: 4000,
      targets: [
        { kind: 'zero-usage', at: 2000, historyTimestamp: 2000, model: 'm-b', reason: 'zero' },
        { kind: 'rate-anomaly', at: 3000, historyTimestamp: 3000, model: 'm-c', reason: 'rate-high' },
        { kind: 'missing-usage', at: 99999, model: 'm-a', signature: 'tap:k1' },
      ],
    });
    expect(pack.report.scope).toBe('all');
    expect(pack.report.target).toBe(null);
    expect(pack.report.targetTotal).toBe(3);
    expect(pack.report.targets).toHaveLength(3);
    const evidence = (pack.diagnostics as any).evidence;
    expect(evidence.scope).toBe('all');
    expect(evidence.targetTotal).toBe(3);
    expect(evidence.items).toHaveLength(3);
    // 每条目标都有它自己的历史证据，不是只给第一条
    expect(evidence.items[0].history.target.timestamp).toBe(2000);
    expect(evidence.items[1].history.target.timestamp).toBe(3000);
    // 指向的时间与历史都对不上时不硬塞一条别的记录
    expect(evidence.items[2].history.target).toBe(null);
    // 顶层字段仍指向第一条，旧解析器照旧
    expect(evidence.signal.kind).toBe('zero-usage');
    expect(evidence.history.target.timestamp).toBe(2000);
  });

  it('单目标仍写 scope=single 与 report.target，弹窗与旧解析都不变', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: false }));
    state.history = [{ timestamp: 5000, model: 'm-a', total_tokens: 10 }] as any;
    const pack = await buildFeedbackPack({
      problem: 'not-recorded',
      now: 6000,
      target: { kind: 'zero-usage', at: 5000, historyTimestamp: 5000, model: 'm-a' },
    });
    expect(pack.report.scope).toBe('single');
    expect(pack.report.targets).toHaveLength(1);
    expect(pack.report.target?.model).toBe('m-a');
    expect(pack.report.targetTotal).toBe(1);
  });

  it('逐条点名有条数上限，超出的只计数不丢总数', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: false }));
    const many = Array.from({ length: FEEDBACK_TARGET_LIMIT + 4 }, (_, i) => ({
      kind: 'zero-usage',
      at: 1000 + i,
      model: 'm' + i,
    }));
    const pack = await buildFeedbackPack({ problem: 'wrong-data', now: 9000, targets: many });
    expect(pack.report.scope).toBe('all');
    expect(pack.report.targets).toHaveLength(FEEDBACK_TARGET_LIMIT);
    expect(pack.report.targetTotal).toBe(FEEDBACK_TARGET_LIMIT + 4);
    expect((pack.diagnostics as any).evidence.items).toHaveLength(FEEDBACK_TARGET_LIMIT);
  });

  it('请求日志不是目标那一轮时明确标 matched=false，不当成现场', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: false, json: async () => [] }));
    const recAt = 5_000_000;
    const record = {
      at: recAt,
      method: 'POST',
      url: 'https://api.example.com/v1/chat/completions',
      requestHeaders: [],
      requestBody: '{"model":"m"}',
      requestBodyTruncated: false,
      response: { status: 200, statusText: 'OK', headers: [], durationMs: 900 },
    } as any;

    const far = await buildFeedbackPack({
      problem: 'not-recorded',
      now: recAt,
      record,
      targets: [{ kind: 'missing-usage', at: 1000, model: 'm' }],
    });
    const farItem = (far.diagnostics as any).evidence.items[0];
    expect(farItem.request.logAt).toBe(null);
    expect(farItem.request.matched).toBe(false);

    const near = await buildFeedbackPack({
      problem: 'not-recorded',
      now: recAt,
      record,
      targets: [{ kind: 'missing-usage', at: recAt - 30_000, model: 'm' }],
    });
    const nearItem = (near.diagnostics as any).evidence.items[0];
    expect(nearItem.request.logAt).toBe(recAt);
    expect(nearItem.request.matched).toBe(true);
  });

  it('探针清单与簇行都带定位字段，不再只剩 id', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: false, json: async () => [] }));
    upsertTapRecord(makeTap('tap:7', { purposeKey: 'fp1', promptChars: 2048, model: '[A]gemini-3.8-flash' }));
    const pack = await buildFeedbackPack({
      problem: 'not-recorded',
      now: 1794700000000,
      target: { kind: 'missing-usage', at: 1794700000000, tapId: 'tap:7', signature: 'tap:fp1|mvu' },
    });
    const d = pack.diagnostics as any;
    expect(d.tap[0]).toMatchObject({
      id: 'tap:7',
      purposeKey: 'fp1',
      promptChars: 2048,
      model: '[A]gemini-3.8-flash',
      url: 'https://api.example.com/v1/chat/completions',
      stackTop: 'capture.ts:120',
      attribution: 'A',
      stream: true,
      transport: 'fetch',
      status: 200,
      durationMs: 1200,
      messageCount: 12,
    });
    const tapEv = d.evidence.items[0].tap;
    expect(tapEv.target).toMatchObject({ id: 'tap:7', model: '[A]gemini-3.8-flash', endpoint: 'chat', transport: 'fetch' });
    expect(tapEv.cluster[0]).toMatchObject({ id: 'tap:7', model: '[A]gemini-3.8-flash', state: 'orphan', transport: 'fetch' });
  });

  it('探针摘要保留传输方式和定位字段，超长截断，旧记录如实标 unknown', () => {
    const longUrl = 'https://h/' + 'u'.repeat(FEEDBACK_TAP_URL_LIMIT + 50);
    const longStack = '    at go (' + 's'.repeat(FEEDBACK_TAP_STACK_LIMIT + 50);
    upsertTapRecord(makeTap('tap:8', { transport: 'xhr', url: longUrl, stackTop: longStack, attribution: 'B', stream: false }));
    const row = tapDigest()[0];
    expect(row).toMatchObject({ transport: 'xhr', attribution: 'B', stream: false });
    expect(row.url).toBe(longUrl.slice(0, FEEDBACK_TAP_URL_LIMIT));
    expect(row.stackTop).toBe(longStack.slice(0, FEEDBACK_TAP_STACK_LIMIT));
    // 旧记录没有 transport / 异常枚举不能猜：unknown；缺失 stream 不伪造成 false。
    expect(tapRowDigest({ id: 'tap:legacy', url: '/api/x', stackTop: 'at x' })).toMatchObject({
      transport: 'unknown', attribution: '', stream: null, url: '/api/x', stackTop: 'at x',
    });
    expect(tapRowDigest({ id: 'bad', transport: 'curl', attribution: 'D', stream: 'true' })).toMatchObject({
      transport: 'unknown', attribution: '', stream: null,
    });
  });

  it('整轮请求体超限时截断并标记，避免把包撑过接收端上限', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: false, json: async () => [] }));
    const pack = await buildFeedbackPack({
      problem: 'other',
      now: 100,
      record: {
        at: 100,
        method: 'POST',
        url: 'https://api.example.com/v1/chat/completions',
        requestHeaders: [],
        requestBody: 'x'.repeat(FEEDBACK_BODY_LIMIT + 5000),
        requestBodyTruncated: false,
        response: { status: 200, headers: [] },
      } as any,
    });
    const record = pack.record as any;
    expect(record.requestBody.length).toBe(FEEDBACK_BODY_LIMIT);
    expect(record.requestBodyTruncated).toBe(true);
  });

  it('最近几轮带 kind，纯提示词不会被当成对白', async () => {
    (globalThis as any).fetch = vi.fn(async () => ({ ok: false, json: async () => [] }));
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
      removeItem: (k: string) => { store.delete(k); },
    };
    clearRecentTurns();
    noteRecentTurns([
      { role: 'user', content: '问' },
      { role: 'assistant', content: '答' },
      { role: 'user', content: '人称准则' },
    ]);
    const pack = await buildFeedbackPack({ problem: 'other', now: 100 });
    const rows = (pack.diagnostics as any).evidence.recentTurns;
    expect(rows.map((r: any) => r.kind)).toEqual(['dialogue', 'dialogue']);
    expect(rows[0].text).toBe('问');
    clearRecentTurns();
    delete (globalThis as any).localStorage;
  });

  it('设置摘要给出定位问题的关键项', () => {
    const digest = settingsDigest();
    expect(typeof digest.appVersion).toBe('string');
    expect(typeof digest.historyCount).toBe('number');
    expect(typeof digest.walletCount).toBe('number');
  });
});
