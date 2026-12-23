import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const TARGET = '/api/backends/chat-completions/generate';

let uninstall: (() => void) | null = null;

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
});

afterEach(() => {
  try { uninstall?.(); } catch {}
  uninstall = null;
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('探针记录传输方式', () => {
  it('fetch 探针记录 transport=fetch', async () => {
    vi.setSystemTime(1_790_000_000_000);
    const win: any = {
      location: { href: 'http://host/' },
      fetch: async () => ({ status: 200 }),
    };
    win.parent = win;
    vi.stubGlobal('window', win);
    const capture = await import('./capture');
    const store = await import('./store');
    capture.installTapCapture();
    uninstall = capture.uninstallTapCapture;
    await win.fetch(TARGET, {
      method: 'POST',
      body: JSON.stringify({ model: 'deepseek-flash', stream: false, type: 'normal', messages: [{ role: 'user', content: 'hi' }] }),
    });
    const rows = store.listTapRecords();
    expect(rows).toHaveLength(1);
    expect(rows[0].transport).toBe('fetch');
  });

  it('XMLHttpRequest 探针记录 transport=xhr，且响应/用量照常入账', async () => {
    vi.setSystemTime(1_790_000_000_000);
    class FakeXHR {
      status = 200;
      responseText = '{"usage":{"prompt_tokens":5,"completion_tokens":2,"total_tokens":7}}';
      response: any = null;
      responseType = '';
      listeners = new Map<string, Array<(...args: any[]) => void>>();
      method = '';
      url = '';
      sent: any = null;
      open(method: string, url: string) { this.method = method; this.url = url; }
      send(body?: any) { this.sent = body; }
      addEventListener(type: string, fn: (...args: any[]) => void) {
        const list = this.listeners.get(type) || [];
        list.push(fn);
        this.listeners.set(type, list);
      }
      removeEventListener(type: string, fn: (...args: any[]) => void) {
        const list = this.listeners.get(type) || [];
        const at = list.indexOf(fn);
        if (at >= 0) list.splice(at, 1);
      }
      emit(type: string, ev?: any) {
        for (const fn of [...(this.listeners.get(type) || [])]) fn(ev);
      }
    }
    const win: any = {
      location: { href: 'http://host/' },
      fetch: async () => ({ status: 204 }),
      XMLHttpRequest: FakeXHR,
    };
    win.parent = win;
    vi.stubGlobal('window', win);
    const capture = await import('./capture');
    const store = await import('./store');
    capture.installTapCapture();
    uninstall = capture.uninstallTapCapture;
    const xhr = new FakeXHR();
    xhr.open('POST', TARGET);
    xhr.send(JSON.stringify({ model: 'deepseek-flash', stream: false, type: 'normal', messages: [{ role: 'user', content: 'hi' }] }));
    // 探针只在响应收尾时写入记录，加载完成前不应出现占位。
    expect(store.listTapRecords()).toHaveLength(0);
    xhr.emit('loadend');
    expect(store.listTapRecords()).toHaveLength(1);
    expect(store.listTapRecords()[0].transport).toBe('xhr');
    expect(store.listTapRecords()[0].stream).toBe(false);
    await Promise.resolve();
    await Promise.resolve();
    const saved = store.listTapRecords()[0];
    expect(saved.usage).toMatchObject({ prompt: 5, completion: 2, total: 7 });
    expect(saved.usageMissing).toBe(false);
  });
});
