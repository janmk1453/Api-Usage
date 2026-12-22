/**
 * 正式采集的 XMLHttpRequest 传输适配器。
 *
 * 只负责传输层：包装 open/send、记录请求发出时刻、监听收尾事件、安全读取响应文本。
 * 请求账本、usage 解析与入库仍由 interception.ts 统一处理，避免和探针的账本混在一起。
 *
 * 为什么不能像 fetch 那样“每次看见顶层不是自己就重包”：
 * 探针也包装 XMLHttpRequest 原型，且它只在顶层不是自己时重包。若两边都这样，
 * 每次扫描都会把对方包一层。因此这里用链指针判断“这一代是否还在链上”：
 * 还在就复用在岗代；只有链被宿主整体换掉时才重新安装。
 */

export type XhrCaptureStartInput = {
  window: any;
  xhr: any;
  url: string;
  method: string;
  /** send() 收到的原始请求体，不做修改 */
  body: any;
  startTime: number;
};

export type XhrCaptureResult = {
  status: number;
  statusText: string;
  responseHeaders: string;
  responseType: string;
  /** text / json / arraybuffer 的安全文本投影；blob、stream 等不同步消费宿主响应 */
  responseText: string;
  durationMs: number;
  /** 首个 progress 事件距 send 的毫秒数；没有触发过则为 0 */
  ttftMs: number;
  /** 传输层错误（网络错误 / 超时 / 中止 / send 抛错）；HTTP 非 2xx 仍为 null */
  error: string | null;
};

export interface XhrCaptureHandle {
  /** 传输层收尾，只会调用一次 */
  finish(result: XhrCaptureResult): void;
}

export interface XhrCaptureHooks {
  matches(url: string): boolean;
  start(input: XhrCaptureStartInput): XhrCaptureHandle | null | undefined;
}

const INNER_OPEN_KEY = '__ausXhrInnerOpen';
const INNER_SEND_KEY = '__ausXhrInnerSend';

type MethodState = {
  open: any;
  send: any;
  rawOpen: any;
  rawSend: any;
};

/**
 * 从 XHR 读响应文本：responseType 非 text 时读 responseText 会抛 InvalidStateError。
 * 只读不写，任何异常都吞掉，绝不能影响宿主自己的响应处理。
 */
export function readXhrResponseText(xhr: any): string {
  try {
    const rt = String(xhr?.responseType ?? '');
    if (!rt || rt === 'text') {
      const text = xhr?.responseText;
      return typeof text === 'string' ? text : '';
    }
    if (rt === 'json') {
      const value = xhr?.response;
      if (typeof value === 'string') return value;
      if (value != null) {
        try { return JSON.stringify(value); } catch { return ''; }
      }
      return '';
    }
    if (rt === 'arraybuffer') {
      const value = xhr?.response;
      if (typeof value === 'string') return value;
      try {
        if (Object.prototype.toString.call(value) === '[object ArrayBuffer]' || ArrayBuffer.isView(value)) {
          return new TextDecoder('utf-8').decode(value as any);
        }
      } catch { return ''; }
    }
    return '';
  } catch {
    return '';
  }
}

function methodInChain(top: any, active: any, key: string): boolean {
  let fn: any = top;
  for (let i = 0; i < 32; i += 1) {
    if (fn === active) return true;
    if (typeof fn !== 'function') return false;
    fn = (fn as any)[key];
  }
  return false;
}

export function createXhrCapture(hooks: XhrCaptureHooks) {
  let states = new WeakMap<any, MethodState>();
  const urls = new WeakMap<object, { url: string; method: string }>();
  /** 当前正在采集的 XHR 实例。外层先占坑，内层旧代看到后直通，防止一次请求被多层分别记账。 */
  const handles = new WeakMap<object, XhrCaptureHandle>();
  let epoch = 0;
  let generations = 0;
  let activeWindows = 0;
  let failures = 0;
  let restoreHooked = new WeakSet<object>();
  const restores: Array<() => void> = [];

  function ensure(win: any): boolean {
    let XP: any;
    try { XP = win?.XMLHttpRequest?.prototype; } catch { failures += 1; return false; }
    if (!XP || typeof XP.open !== 'function' || typeof XP.send !== 'function') return false;
    const prevState = states.get(win);
    if (prevState
      && methodInChain(XP.open, prevState.open, INNER_OPEN_KEY)
      && methodInChain(XP.send, prevState.send, INNER_SEND_KEY)) {
      return true;
    }

    const prevOpen: any = XP.open;
    const prevSend: any = XP.send;
    const captureEpoch = epoch;
    const patchedOpen: any = function(this: any) {
      // 卸载后残留代只直通：还原过程与卸载后来得及触发的旧请求都不能继续记账
      if (captureEpoch !== epoch) return prevOpen.apply(this, arguments as any);
      try {
        urls.set(this, {
          url: String((arguments as any)[1] ?? ''),
          method: String((arguments as any)[0] ?? 'GET').toUpperCase(),
        });
      } catch {}
      return prevOpen.apply(this, arguments as any);
    };
    const patchedSend: any = function(this: any, body?: any) {
      if (captureEpoch !== epoch) return prevSend.apply(this, arguments as any);
      const xhr: any = this;
      let handle: XhrCaptureHandle | null = null;
      let finishWithError: ((message: string) => void) | null = null;
      if (!handles.has(xhr)) {
        try {
          const meta = urls.get(xhr);
          const url = meta?.url || '';
          if (hooks.matches(url)) {
            const startTime = Date.now();
            handle = hooks.start({
              window: win,
              xhr,
              url,
              method: meta?.method || 'GET',
              body,
              startTime,
            }) || null;
            if (handle) {
              const activeHandle = handle;
              handles.set(xhr, activeHandle);
              let done = false;
              let firstByteAt = 0;
              const cleanup = () => {
                try { xhr.removeEventListener?.('progress', onProgress); } catch {}
                try { xhr.removeEventListener?.('loadend', onLoadEnd); } catch {}
                try { xhr.removeEventListener?.('error', onError); } catch {}
                try { xhr.removeEventListener?.('timeout', onTimeout); } catch {}
                try { xhr.removeEventListener?.('abort', onAbort); } catch {}
              };
              const finish = (failure?: string) => {
                if (done) return;
                done = true;
                cleanup();
                if (handles.get(xhr) === activeHandle) handles.delete(xhr);
                // 卸载后换代作废：旧请求不再回调正式采集
                if (captureEpoch !== epoch) return;
                let status = 0;
                let statusText = '';
                let responseHeaders = '';
                let responseType = '';
                try { status = Number(xhr.status) || 0; } catch {}
                try { statusText = String(xhr.statusText ?? ''); } catch {}
                try { responseHeaders = typeof xhr.getAllResponseHeaders === 'function' ? String(xhr.getAllResponseHeaders() || '') : ''; } catch {}
                try { responseType = String(xhr.responseType ?? ''); } catch {}
                try {
                  activeHandle.finish({
                    status,
                    statusText,
                    responseHeaders,
                    responseType,
                    responseText: readXhrResponseText(xhr),
                    durationMs: Math.max(0, Date.now() - startTime),
                    ttftMs: firstByteAt > 0 ? Math.max(0, firstByteAt - startTime) : 0,
                    error: failure || null,
                  });
                } catch { failures += 1; }
              };
              const onProgress = () => { if (!firstByteAt) firstByteAt = Date.now(); };
              const onLoadEnd = () => finish();
              const onError = () => finish('XHR network error');
              const onTimeout = () => finish('XHR timeout');
              const onAbort = () => finish('XHR aborted');
              finishWithError = (message: string) => finish('XHR send failed: ' + message);
              try {
                xhr.addEventListener('progress', onProgress);
                xhr.addEventListener('loadend', onLoadEnd);
                xhr.addEventListener('error', onError);
                xhr.addEventListener('timeout', onTimeout);
                xhr.addEventListener('abort', onAbort);
              } catch {
                // 没有事件 API 的异形 XHR：放弃本次采集，不干扰宿主发送。
                // 可能已经挂上部分监听：先标结束并摘掉，避免残留回调继续收尾。
                failures += 1;
                done = true;
                cleanup();
                if (handles.get(xhr) === activeHandle) handles.delete(xhr);
                handle = null;
                finishWithError = null;
              }
            }
          }
        } catch {
          failures += 1;
          if (handle) {
            try { if (handles.get(xhr) === handle) handles.delete(xhr); } catch {}
          }
          handle = null;
          finishWithError = null;
        }
      }
      if (!handle) return prevSend.apply(this, arguments as any);
      try {
        return prevSend.apply(this, arguments as any);
      } catch (err: any) {
        try { finishWithError?.(String(err?.message || err || 'send failed').slice(0, 200)); } catch {}
        throw err;
      }
    };
    try {
      (patchedOpen as any)[INNER_OPEN_KEY] = prevOpen;
      (patchedSend as any)[INNER_SEND_KEY] = prevSend;
    } catch {}
    try {
      XP.open = patchedOpen;
      XP.send = patchedSend;
    } catch {
      failures += 1;
      try { if (XP.open === patchedOpen) XP.open = prevOpen; } catch {}
      return false;
    }
    states.set(win, { open: patchedOpen, send: patchedSend, rawOpen: prevOpen, rawSend: prevSend });
    if (!prevState) activeWindows += 1;
    generations += 1;
    if (!restoreHooked.has(win)) {
      restoreHooked.add(win);
      restores.push(() => {
        const cur = states.get(win);
        states.delete(win);
        if (!cur) return;
        try {
          const P = win?.XMLHttpRequest?.prototype;
          // 只还原“顶层仍是我们这一代”的方法；上层还有别的包装时不能把它一起剥掉
          if (P?.open === cur.open) P.open = cur.rawOpen;
          if (P?.send === cur.send) P.send = cur.rawSend;
        } catch {}
      });
    }
    return true;
  }

  function uninstall(): void {
    epoch += 1;
    for (const restore of restores.splice(0)) { try { restore(); } catch {} }
    restoreHooked = new WeakSet<object>();
    states = new WeakMap<any, MethodState>();
    activeWindows = 0;
  }

  function diagnostics() {
    return { installed: activeWindows > 0, windows: activeWindows, generations, failures };
  }

  return { ensure, uninstall, diagnostics };
}
