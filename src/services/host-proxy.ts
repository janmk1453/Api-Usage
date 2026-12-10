/**
 * TauriTavern ≥ 2.5.0 的 `/proxy/<URL>` 同源反代（免 CORS 代理）。
 *
 * 事实基线（已对 TauriTavern v2.5.1 源码逐文件核实）：
 * - 路由在 `src/tauri/main/routes/cors-proxy-routes.js`：`router.all('/proxy/*', handler, { body: 'none' })`，
 *   目标 = `decodeURIComponent(wildcard) + url.search`，所以整段 `encodeURIComponent` 才安全（裸 URL 自带 query 会串味）。
 * - 宿主用「页面请求的 method / 请求头 / 正文字节」去请求目标，只剔除自己的 `X-CSRF-Token`；
 *   状态码、响应头、正文原样回传，正文边到达边读。请求由 Rust reqwest 发出，浏览器侧完全同源。
 * - 每个目标来源（scheme+host+port）首次使用弹一次宿主原生授权框，确认后持久化到
 *   `<app_root>/security/user-endpoint-grants.json`；取消时 Rust 返回 `CommandError::Cancelled`，
 *   因该变体不在宿主的 KINDS 表里，页面看到的是 HTTP 500 + 纯文本消息。
 * - 只接受 http/https、禁 userinfo、丢 fragment、重定向最多 5 跳且必须同源、只有 30s 连接超时没有总超时。
 *
 * 判定口径：**必须看 `/version` 的 `tauriVersion`**，不能用 `abiVersion`（2.4.0 一直用到 2.5.x 都是 2），
 * 也不能靠「试一次 /proxy 看是否 404」——上游 SillyTavern 打开 `enableCorsProxy` 时同样有 `/proxy`。
 * 探测失败时调用方回退直连，行为与没有本能力时完全一致。
 */
import { isTauriTavern } from './agent-usage/tt-agent-api';

const PROXY_PATH = '/proxy';
const MIN_TAURI_TAVERN_VERSION = '2.5.0';
/** 宿主启动早期 `/version` 可能还没就绪，别让同步卡在这里 */
const VERSION_PROBE_TIMEOUT_MS = 8000;
/** 探测异常（超时 / 未就绪）允许下次重试，但最多这么多次，避免每次同步都白跑一趟 */
const MAX_PROBE_ATTEMPTS = 3;

/** 已确定的前缀（`''` = 直连）；`null` 表示还没探测出结论 */
let resolved: string | null = null;
let probing: Promise<string> | null = null;
let attempts = 0;

/** `a >= b` 的极简版本比较：只认开头的数字段，预发布后缀一律忽略。 */
export function versionAtLeast(a: string, b: string): boolean {
  const parts = (raw: string) => {
    const out: number[] = [];
    const segments = String(raw || '').trim().replace(/^v/i, '').split(/[.+-]/);
    for (const seg of segments) {
      const value = parseInt(seg, 10);
      // 遇到预发布后缀（beta / rc / 空段）就截断：前缀数字相同即视为同一版本线
      if (!Number.isFinite(value)) break;
      out.push(value);
    }
    return out;
  };
  const pa = parts(a);
  const pb = parts(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x > y;
  }
  return true;
}

/** 读宿主 `/version` 的 `tauriVersion`（TauriTavern 自身版本；上游 ST 没有该字段）。 */
async function readTauriTavernVersion(): Promise<string> {
  const g: any = globalThis as any;
  const ctx: any = g?.SillyTavern?.getContext?.();
  const headers = typeof ctx?.getRequestHeaders === 'function' ? ctx.getRequestHeaders() : undefined;
  let timer: any = null;
  let controller: any = null;
  try {
    controller = typeof AbortController === 'function' ? new AbortController() : null;
    if (controller) {
      timer = setTimeout(() => { try { controller.abort(); } catch {} }, VERSION_PROBE_TIMEOUT_MS);
    }
    const res: any = await fetch('/version', {
      headers,
      credentials: 'same-origin',
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res?.ok) return '';
    const text = await res.text();
    try {
      const data: any = JSON.parse(text);
      return typeof data?.tauriVersion === 'string' ? data.tauriVersion.trim() : '';
    } catch {
      return '';
    }
  } catch {
    return '';
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * 探测一次 TauriTavern 的内置代理前缀，返回 `'/proxy'` 或 `''`。
 * 并发调用共享同一次探测；结论一旦确定（非 TT / 版本不够 / 可用）就不再重复探测。
 */
export function ensureHostProxy(): Promise<string> {
  if (resolved !== null) return Promise.resolve(resolved);
  if (probing) return probing;
  if (attempts >= MAX_PROBE_ATTEMPTS) return Promise.resolve('');
  attempts += 1;
  const task = (async (): Promise<string> => {
    try {
      if (!isTauriTavern()) {
        resolved = '';
        return '';
      }
      const version = await readTauriTavernVersion();
      // 读不到版本：不落定，留给下一次重试（宿主可能还在启动）
      if (!version) return '';
      if (!versionAtLeast(version, MIN_TAURI_TAVERN_VERSION)) {
        resolved = '';
        return '';
      }
      resolved = PROXY_PATH;
      return PROXY_PATH;
    } catch {
      return '';
    }
  })();
  probing = task;
  void task.then(() => { if (probing === task) probing = null; });
  return task;
}

/** 同步读已探测到的前缀；未探测或不可用时返回 `''`。 */
export function hostProxyPrefix(): string {
  return resolved || '';
}

/**
 * 把目标 URL 包成代理形式。
 * - 前缀含 `?`（用户自建的 `http://host/proxy?url=` 形态）：直接追加编码后的目标；
 * - 否则按 `/proxy` + `/<encodeURIComponent(目标)>` 拼接，与 TauriTavern 的 `/proxy/*` 路由一致。
 */
export function wrapWithProxy(proxy: string, target: string): string {
  const prefix = String(proxy || '').trim();
  if (!prefix) return target;
  if (prefix.indexOf('?') !== -1) return prefix + encodeURIComponent(target);
  return prefix.replace(/\/+$/, '') + '/' + encodeURIComponent(target);
}
