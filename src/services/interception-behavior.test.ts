/**
 * 两条真机路径的行为测试（不是源码字符串断言）：
 * 1. 采集失聪后 GENERATION_ENDED 没有任何 fetch 现场，只用聊天纯文本兜底，必须真的落一条估算记录；
 * 2. 第三方用 defineProperty 覆盖 window.fetch 绕过赋值陷阱后，守卫要能发现并重挂，诊断字段要如实。
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { repository } from '../data/repository';
import { clearTurnLedgerForTest, installInterception, uninstallInterception } from './interception';

const ET = {
  GENERATION_ENDED: 'generation_ended',
  GENERATION_STOPPED: 'generation_stopped',
  MESSAGE_RECEIVED: 'message_received',
  GENERATION_STARTED: 'generation_started',
  MESSAGE_SENT: 'message_sent',
};

function setupWorld(chatText: string) {
  clearTurnLedgerForTest();
  const handlers = new Map<string, Function[]>();
  const es = {
    on(ev: string, fn: Function) {
      const list = handlers.get(ev) || [];
      list.push(fn);
      handlers.set(ev, list);
    },
    off(ev: string, fn: Function) {
      const list = handlers.get(ev) || [];
      const i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    },
    emit(ev: string, ...args: any[]) {
      for (const fn of [...(handlers.get(ev) || [])]) fn(...args);
    },
  };
  const doc = { querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} };
  const win: any = { parent: null, fetch: async () => ({}), document: doc };
  win.parent = win;
  vi.stubGlobal('window', win);
  vi.stubGlobal('SillyTavern', {
    getContext: () => ({
      eventSource: es,
      event_types: ET,
      chat: [
        { is_user: true, mes: '你好' },
        { is_user: false, mes: chatText, model: 'deepseek-v4-pro', gen_finished: Date.now() },
      ],
    }),
  });
  return { es, win };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0));
}

function diagnostics(): any {
  return (globalThis as any).__ausCapture.diagnostics();
}

afterEach(() => {
  try { uninstallInterception(); } catch {}
  try { clearTurnLedgerForTest(); } catch {}
  try { delete (globalThis as any).__ausCapture; } catch {}
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('无主轮次兜底：聊天纯文本直接估算，不再被 JSON/SSE 解析器吃成空串', () => {
  it('采集失聪、账本为空时，1600 字纯文本正文会落成一条 estimated 记录', async () => {
    const text = '纯文本正文。'.repeat(200);
    const addSpy = vi.spyOn(repository, 'addEntry').mockImplementation(() => undefined as any);
    const { es } = setupWorld(text);
    expect(installInterception()).toBe(true);
    es.emit(ET.GENERATION_ENDED);
    await flush();
    expect(addSpy).toHaveBeenCalledTimes(1);
    const [usage, model, messages, startedAt, fullRequest, rawResponse, ttft, thinkTime, finishReason, connection, requestId, streamed, meta] = addSpy.mock.calls[0];
    expect(model).toBe('deepseek-v4-pro');
    expect(rawResponse).toBe(text);
    expect(usage.__aus_estimated).toBe(true);
    expect(usage.completion_tokens).toBeGreaterThan(0);
    expect(usage.total_tokens).toBe(usage.prompt_tokens + usage.completion_tokens);
    expect(meta).toBeTruthy();
    const m = meta as any;
    expect(m.usageSource).toBe('estimated');
    expect(m.outputChars).toBe(text.length);
    expect(m.interruptReason).toContain('turn-unmatched');
    // 无主轮次不能冒用别的请求现场
    expect(startedAt).toBeNull();
    expect(requestId).toBeNull();
    expect(messages).toEqual([]);
  });

  it('同一轮生成连发两次结束事件只补记一次', async () => {
    const text = '同一段正文不会重复记账。';
    const addSpy = vi.spyOn(repository, 'addEntry').mockImplementation(() => undefined as any);
    const { es } = setupWorld(text);
    expect(installInterception()).toBe(true);
    es.emit(ET.GENERATION_ENDED);
    await flush();
    es.emit(ET.GENERATION_ENDED);
    await flush();
    expect(addSpy).toHaveBeenCalledTimes(1);
  });
});

describe('fetch 赋值陷阱：被第三方 defineProperty 覆盖后仍能发现并恢复', () => {
  it('覆盖绕过 setter 后诊断如实报 trap=false + other 包装特征，守卫一轮即重挂', async () => {
    const { es, win } = setupWorld('正文');
    expect(installInterception()).toBe(true);

    let d = diagnostics();
    expect(d.trap).toBe(true);
    expect(d.trapLosses).toBe(0);
    expect(d.fetchTop.kind).toBe('capture');
    expect(d.fetchTop.descriptor).toBe('accessor:get/set:ours');
    expect(d.fetchTop.hasChain).toBe(true);

    const foreign = function worldbookWrapper() { return Promise.resolve({}); };
    Object.defineProperty(win, 'fetch', { value: foreign, writable: true, configurable: true, enumerable: true });
    d = diagnostics();
    expect(d.trap).toBe(false);
    expect(d.fetchTop.kind).toBe('other');
    expect(d.fetchTop.name).toBe('worldbookWrapper');
    expect(d.fetchTop.descriptor).toBe('data:w');
    expect(d.fetchTop.source).toContain('worldbookWrapper');
    expect(d.fetchTop.hasChain).toBe(false);
    expect(d.lastForeignTop?.name).toBe('worldbookWrapper');
    expect(d.lastForeignTop?.descriptor).toBe('data:w');

    // 下一次请求前自愈（与定时守卫走同一入口）必须识别陷阱失效并重挂
    es.emit(ET.MESSAGE_SENT);
    d = diagnostics();
    expect(d.trap).toBe(true);
    expect(d.trapLosses).toBeGreaterThanOrEqual(1);
    expect(d.fetchTop.kind).toBe('capture');
    expect(d.fetchTop.descriptor).toBe('accessor:get/set:ours');
    expect(d.fetchTop.hasChain).toBe(true);
    expect(d.fetchTop.source.length).toBeGreaterThan(0);
    // 已恢复成采集层在顶层，但报告仍保留刚才外部包装的特征，能直接对照脚本
    expect(d.lastForeignTop?.name).toBe('worldbookWrapper');
    expect(d.lastForeignTop?.source).toContain('worldbookWrapper');
  });

  it('普通赋值仍被陷阱同步接住，并采样上一代采集层被替换前活了多久', async () => {
    const { es, win } = setupWorld('正文');
    expect(installInterception()).toBe(true);
    let d = diagnostics();
    const lossesBefore = d.trapLosses;
    expect(d.fetchTop.kind).toBe('capture');

    win.fetch = function normalAssignWrapper() { return Promise.resolve({}); };
    d = diagnostics();
    expect(d.trap).toBe(true);
    // 普通赋值走的是我们的 setter，陷阱没丢，不应记成一次失效
    expect(d.trapLosses).toBe(lossesBefore);
    expect(d.fetchTop.kind).toBe('capture');
    expect(typeof d.fetchTop.captureSurvivedMs).toBe('number');
    expect(d.lastForeignTop?.name).toBe('normalAssignWrapper');

    // 等一会儿再用 defineProperty 绕过 setter：下一代从安装到被替换的存活时长应大于 0
    await new Promise((r) => setTimeout(r, 15));
    Object.defineProperty(win, 'fetch', { value: function laterWrapper() { return Promise.resolve({}); }, writable: true, configurable: true });
    // 这里不靠 800ms 定时器，直接走请求前自愈入口，测试确定且快
    es.emit(ET.MESSAGE_SENT);
    d = diagnostics();
    expect(d.fetchTop.kind).toBe('capture');
    expect(d.trap).toBe(true);
    expect(d.trapLosses).toBe(lossesBefore + 1);
    expect(d.fetchTop.captureSurvivedMs).toBeGreaterThan(0);
    expect(d.lastForeignTop?.name).toBe('laterWrapper');
  });
});

describe('fetch 链分叉：退役层不再按角色一刀切直通', () => {
  function jsonResponse(payload: any): any {
    const text = JSON.stringify(payload);
    return {
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Headers(),
      clone() { return { body: null, text: async () => text }; },
    };
  }
  const apiUrl = 'http://127.0.0.1:3512/api/backends/chat-completions/generate';
  const init = { method: 'POST', body: JSON.stringify({ model: 'deepseek-v4-pro', messages: [{ role: 'user', content: '你好' }] }) };
  const payload = { model: 'deepseek-v4-pro', usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 } };

  it('宿主包装包住旧代后再重包，一次请求只记一条；被分叉的旧代直接调用时仍能记账', async () => {
    const { es, win } = setupWorld('正文');
    const rawFetch = vi.fn(async () => jsonResponse(payload));
    win.fetch = rawFetch;
    const addSpy = vi.spyOn(repository, 'addEntry').mockImplementation(() => undefined as any);
    expect(installInterception()).toBe(true);
    const gen1 = win.fetch;
    expect((gen1 as any).__ausCaptureLayer).toBe(true);

    // 宿主像 TauriTavern 那样把自己的 patchedFetch 装到外层，并缓存了当时的采集层（gen1）
    const hostWrapper: any = function hostWrapper(...args: any[]) { return gen1.apply(win, args); };
    Object.defineProperty(win, 'fetch', { value: hostWrapper, writable: true, configurable: true, enumerable: true });
    // 下一次请求前自愈：顶层是宿主包装，采集重新包成 gen2（gen1 退役但仍在宿主包装里）
    es.emit(ET.MESSAGE_SENT);
    expect((win.fetch as any).__ausCaptureLayer).toBe(true);
    expect(win.fetch).not.toBe(gen1);

    await win.fetch(apiUrl, init);
    await flush();
    expect(addSpy).toHaveBeenCalledTimes(1);

    // 另一条分叉：别处缓存的 gen1 被直接调用，此时在岗的 gen2 根本不在调用路径上。
    // 旧实现按「不是在岗代」直接透传 → 这条请求整段漏记；现在由调用栈深度判重，gen1 必须记账。
    await gen1(apiUrl, init);
    await flush();
    expect(addSpy).toHaveBeenCalledTimes(2);
  });
});
