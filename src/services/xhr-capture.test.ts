import { afterEach, describe, expect, it, vi } from 'vitest';
import { createXhrCapture, readXhrResponseText, type XhrCaptureResult, type XhrCaptureStartInput } from './xhr-capture';

const TARGET = '/api/backends/chat-completions/generate';

class FakeXhr {
  listeners = new Map<string, Array<(ev?: any) => void>>();
  openCalls: Array<[string, string]> = [];
  sendCalls: any[] = [];
  status = 200;
  statusText = 'OK';
  responseType = '';
  responseText = '{"usage":{"prompt_tokens":3,"completion_tokens":2,"total_tokens":5}}';
  response: any = null;
  throwOnSend = false;
  failOnAddType: string | null = null;
  open(method: string, url: string) { this.openCalls.push([method, url]); }
  send(body?: any) {
    this.sendCalls.push(body);
    if (this.throwOnSend) throw new Error('bad send');
  }
  addEventListener(type: string, fn: (ev?: any) => void) {
    if (this.failOnAddType === type) throw new Error('addEventListener failed');
    const list = this.listeners.get(type) || [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  removeEventListener(type: string, fn: (ev?: any) => void) {
    const list = this.listeners.get(type) || [];
    const at = list.indexOf(fn);
    if (at >= 0) list.splice(at, 1);
  }
  emit(type: string, ev?: any) {
    for (const fn of [...(this.listeners.get(type) || [])]) fn(ev);
  }
  getAllResponseHeaders() { return 'content-type: application/json\r\nx-request-id: abc\r\n'; }
}

function makeWindow() {
  const XHR = class extends FakeXhr {};
  return { win: { XMLHttpRequest: XHR } as any, XHR };
}

function setup() {
  const starts: XhrCaptureStartInput[] = [];
  const finished: XhrCaptureResult[] = [];
  const capture = createXhrCapture({
    matches: (url) => url.includes(TARGET),
    start: (input) => {
      starts.push(input);
      return { finish: (result) => finished.push(result) };
    },
  });
  const { win, XHR } = makeWindow();
  return { capture, win, XHR, starts, finished };
}

afterEach(() => { vi.useRealTimers(); });

describe('XHR 传输采集适配器', () => {
  it('命中生成端点：记录 open/send 参数与首字节，loadend 只收尾一次', () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    const { capture, win, XHR, starts, finished } = setup();
    expect(capture.ensure(win)).toBe(true);
    const xhr = new XHR();
    xhr.open('post', TARGET + '?provider=x');
    xhr.send('{"model":"deepseek-flash","stream":false}');
    expect(starts).toHaveLength(1);
    expect(starts[0]).toMatchObject({
      window: win, xhr, url: TARGET + '?provider=x', method: 'POST',
      body: '{"model":"deepseek-flash","stream":false}', startTime: 1_000_000,
    });
    vi.advanceTimersByTime(250);
    xhr.emit('progress');
    vi.advanceTimersByTime(750);
    xhr.emit('loadend');
    xhr.emit('loadend');
    xhr.emit('error');
    expect(finished).toHaveLength(1);
    expect(finished[0]).toMatchObject({
      status: 200, statusText: 'OK', responseType: '',
      responseText: xhr.responseText, durationMs: 1000, ttftMs: 250, error: null,
    });
    expect(finished[0].responseHeaders).toContain('x-request-id: abc');
    expect(xhr.sendCalls).toEqual(['{"model":"deepseek-flash","stream":false}']);
    expect(xhr.listeners.get('loadend')).toEqual([]);
    expect(xhr.listeners.get('error')).toEqual([]);
    expect(capture.diagnostics()).toMatchObject({ installed: true, windows: 1, generations: 1, failures: 0 });
  });

  it('按 responseType 安全读取响应文本，不碰会抛错的 responseText', () => {
    expect(readXhrResponseText({ responseType: '', responseText: 'plain' })).toBe('plain');
    expect(readXhrResponseText({ responseType: 'text', responseText: 'text' })).toBe('text');
    expect(readXhrResponseText({ responseType: 'json', response: { usage: { prompt_tokens: 3 } } }))
      .toBe('{"usage":{"prompt_tokens":3}}');
    const bytes = new TextEncoder().encode('{"ok":true}');
    expect(readXhrResponseText({ responseType: 'arraybuffer', response: bytes.buffer })).toBe('{"ok":true}');
    expect(readXhrResponseText({
      responseType: 'blob',
      get responseText(): string { throw new Error('InvalidStateError'); },
    })).toBe('');
  });

  it.each([
    ['error', 'XHR network error'],
    ['timeout', 'XHR timeout'],
    ['abort', 'XHR aborted'],
  ])('%s 先到也收尾一次，后续 loadend 不再回调', (event, error) => {
    vi.useFakeTimers();
    const { capture, win, XHR, starts, finished } = setup();
    capture.ensure(win);
    const xhr = new XHR();
    xhr.open('POST', TARGET);
    xhr.send('{}');
    expect(starts).toHaveLength(1);
    xhr.emit(event);
    xhr.emit('loadend');
    xhr.emit('error');
    expect(finished).toHaveLength(1);
    expect(finished[0].error).toBe(error);
  });

  it('send 自身抛错：错误照常抛给宿主，同时收尾并记录错误', () => {
    vi.useFakeTimers();
    const { capture, win, XHR, starts, finished } = setup();
    capture.ensure(win);
    const xhr = new XHR();
    xhr.open('POST', TARGET);
    xhr.throwOnSend = true;
    expect(() => xhr.send('{}')).toThrow('bad send');
    expect(xhr.sendCalls).toEqual(['{}']);
    expect(starts).toHaveLength(1);
    expect(finished).toHaveLength(1);
    expect(finished[0].error).toBe('XHR send failed: bad send');
    xhr.emit('loadend');
    expect(finished).toHaveLength(1);
  });

  it('部分监听安装失败：宿主发送照常，已挂监听被清理且之后不再收尾', () => {
    const { capture, win, XHR, starts, finished } = setup();
    capture.ensure(win);
    const xhr = new XHR();
    xhr.open('POST', TARGET);
    xhr.failOnAddType = 'error';
    expect(() => xhr.send('{}')).not.toThrow();
    expect(starts).toHaveLength(1);
    expect(xhr.sendCalls).toEqual(['{}']);
    xhr.emit('loadend');
    expect(finished).toHaveLength(0);
    expect(xhr.listeners.get('progress')).toEqual([]);
    expect(xhr.listeners.get('loadend')).toEqual([]);
    expect(capture.diagnostics().failures).toBe(1);
  });

  it('不匹配的 URL 与抛错的采集钩子都不影响宿主发送', () => {
    const { capture, win, XHR, starts } = setup();
    capture.ensure(win);
    const other = new XHR();
    other.open('POST', '/api/other');
    other.send('payload');
    expect(starts).toHaveLength(0);
    expect(other.sendCalls).toEqual(['payload']);

    const broken = createXhrCapture({ matches: () => true, start: () => { throw new Error('hook boom'); } });
    const second = makeWindow();
    expect(broken.ensure(second.win)).toBe(true);
    const xhr = new second.XHR();
    expect(() => { xhr.open('POST', TARGET); xhr.send('{}'); }).not.toThrow();
    expect(xhr.sendCalls).toEqual(['{}']);
    expect(broken.diagnostics().failures).toBe(1);
  });

  it('重复 ensure 不重包；卸载还原并作废旧代，重装后旧包装直通、新包装工作', () => {
    const { capture, win, XHR, starts } = setup();
    const nativeOpen = XHR.prototype.open;
    const nativeSend = XHR.prototype.send;
    capture.ensure(win);
    const firstOpen = XHR.prototype.open;
    const firstSend = XHR.prototype.send;
    expect(capture.ensure(win)).toBe(true);
    expect(XHR.prototype.open).toBe(firstOpen);
    expect(capture.diagnostics().generations).toBe(1);

    capture.uninstall();
    expect(XHR.prototype.open).toBe(nativeOpen);
    expect(XHR.prototype.send).toBe(nativeSend);
    expect(capture.diagnostics().installed).toBe(false);
    const afterUninstall = new XHR();
    afterUninstall.open('POST', TARGET);
    afterUninstall.send('{}');
    expect(starts).toHaveLength(0);
    expect(afterUninstall.sendCalls).toEqual(['{}']);

    expect(capture.ensure(win)).toBe(true);
    const secondOpen = XHR.prototype.open;
    const secondSend = XHR.prototype.send;
    const oldLayer = new XHR();
    firstOpen.call(oldLayer, 'POST', TARGET);
    firstSend.call(oldLayer, '{}');
    expect(starts).toHaveLength(0);
    expect(oldLayer.sendCalls).toEqual(['{}']);
    const newLayer = new XHR();
    secondOpen.call(newLayer, 'POST', TARGET);
    secondSend.call(newLayer, '{}');
    expect(starts).toHaveLength(1);
  });

  it('外层是按链指针接上来的包装时复用当前代，不重复安装', () => {
    const { capture, win, XHR, starts } = setup();
    capture.ensure(win);
    const innerOpen = XHR.prototype.open;
    const innerSend = XHR.prototype.send;
    const outerOpen: any = function (this: any) { return innerOpen.apply(this, arguments as any); };
    const outerSend: any = function (this: any) { return innerSend.apply(this, arguments as any); };
    outerOpen.__ausXhrInnerOpen = innerOpen;
    outerSend.__ausXhrInnerSend = innerSend;
    XHR.prototype.open = outerOpen;
    XHR.prototype.send = outerSend;
    expect(capture.ensure(win)).toBe(true);
    expect(capture.diagnostics().generations).toBe(1);
    expect(XHR.prototype.open).toBe(outerOpen);
    const xhr = new XHR();
    xhr.open('POST', TARGET);
    xhr.send('{}');
    expect(starts).toHaveLength(1);
  });

  it('外层是不带链指针的宿主包装时补一层，但同一请求仍只记一次', () => {
    const { capture, win, XHR, starts } = setup();
    capture.ensure(win);
    const innerOpen = XHR.prototype.open;
    const innerSend = XHR.prototype.send;
    const foreignOpen: any = function (this: any) { return innerOpen.apply(this, arguments as any); };
    const foreignSend: any = function (this: any) { return innerSend.apply(this, arguments as any); };
    XHR.prototype.open = foreignOpen;
    XHR.prototype.send = foreignSend;
    expect(capture.ensure(win)).toBe(true);
    expect(capture.diagnostics().generations).toBe(2);
    expect(XHR.prototype.open).not.toBe(foreignOpen);
    const xhr = new XHR();
    xhr.open('POST', TARGET);
    xhr.send('{}');
    expect(starts).toHaveLength(1);
    expect(xhr.sendCalls).toEqual(['{}']);
  });

  it('主窗与同源 iframe 的包装各自独立，卸载时都还原', () => {
    const { capture, starts } = setup();
    const a = makeWindow();
    const b = makeWindow();
    const aOpen = a.XHR.prototype.open;
    const aSend = a.XHR.prototype.send;
    const bOpen = b.XHR.prototype.open;
    const bSend = b.XHR.prototype.send;
    capture.ensure(a.win);
    capture.ensure(b.win);
    expect(capture.diagnostics()).toMatchObject({ installed: true, windows: 2, generations: 2 });
    expect(a.XHR.prototype.open).not.toBe(aOpen);
    expect(b.XHR.prototype.open).not.toBe(bOpen);
    const xa = new a.XHR();
    xa.open('POST', TARGET); xa.send('a');
    const xb = new b.XHR();
    xb.open('POST', TARGET); xb.send('b');
    expect(starts.map((s) => s.body)).toEqual(['a', 'b']);
    capture.uninstall();
    expect(a.XHR.prototype.open).toBe(aOpen);
    expect(a.XHR.prototype.send).toBe(aSend);
    expect(b.XHR.prototype.open).toBe(bOpen);
    expect(b.XHR.prototype.send).toBe(bSend);
    expect(capture.diagnostics().installed).toBe(false);
  });
});
