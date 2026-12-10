/**
 * 统计页图表「单图全屏」。
 *
 * 交互：每张图表卡片标题行右侧有一枚放全屏按钮（chart-picker.ts 统一生成），点它把**同一个卡片节点**
 * 搬进铺满面板的层里；再点一次 / Esc / 关面板 / 切页 / 安卓返回都会退出。
 *
 * 为什么搬原卡片而不是复制一份图表：
 *  - 卡片标题行里就是 Y/X 胶囊，搬走整张卡 => 全屏里 Y/X / 展示方式 / 占比口径照常能点；
 *  - 图表容器 id 不变，stats-view / extra-charts / model-trends 里那套 getElementById 完全不用改；
 *  - 复制会撞 id（全站按 id 取容器），直接排除。
 *
 * 三个必须守住的坑：
 *  ① 全屏层挂在 #aus-panel 直属子级，且用 position:absolute 贴住面板：#aus-panel-body 上有
 *     container-type: inline-size，CSS containment 会把 fixed 后代变成「相对它定位」；而面板自身就是
 *     position:fixed、高度由 syncViewportHeight() 贴到可视视口，absolute + inset:0 正好等于「整块可见区域」，
 *     不会像 fixed 那样跑到移动端浏览器工具栏后面。
 *  ② 全屏内布局自己写 @media，不复用 @container ausbody：手机横过来宽度 > 760 会命中面板的桌面分支
 *     （侧栏 / 底栏规则全乱），全屏层必须与面板断点解耦。
 *  ③ 手机竖握时由本模块把层转 90° 强制横屏（transform 写在样式表里）：iOS Safari 与不少 WebView
 *     根本没有横屏锁、原生全屏也会被拒，等系统能力等于「点了没反应」。原生全屏只在不需要旋转的形态
 *     （桌面 / 已经横握）请求，且一律 try/catch；两者的尺寸模型互斥，绝不能叠加——否则全屏元素的
 *     100% 尺寸会和互换后的宽高打架。
 */
import { icon } from './icons';
import { mobileDeviceHint } from '../utils/device';

/** 全屏层 id（样式、测试与接线共用这一份） */
export const CHART_FS_LAYER_ID = 'aus-chart-fs';
/** 搬进全屏层时给卡片加的类名（负责铺满 / 纵向 flex / 图表容器自动撑高） */
export const CHART_FS_CARD_CLASS = 'is-chart-fs';
/** 按钮上的目标标记：值就是图表容器 id（如 aus-chart-token） */
export const CHART_FS_BUTTON_ATTR = 'data-chart-full';
/** 原位占位块标记：退出时靠它把卡片放回原处 */
export const CHART_FS_PLACEHOLDER_ATTR = 'data-chart-fs-placeholder';
/** 强制横屏标记：样式表据此把层转 90°（宽高由 applyOrientation 写 inline） */
export const CHART_FS_ROTATE_CLASS = 'is-landscape';

/** 重画一张图：由各图模块注册（不在这里 import 页面模块，避免循环依赖） */
export type ChartFullscreenPainter = (chartId: string) => void | Promise<void>;

const painters = new Map<string, ChartFullscreenPainter>();

type ActiveFullscreen = {
  chartId: string;
  card: HTMLElement;
  holder: HTMLElement;
  main: HTMLElement | null;
  scrollTop: number;
  doc: Document;
  layer: HTMLElement;
};

let installed = false;
let active: ActiveFullscreen | null = null;
let observer: ResizeObserver | null = null;
let repaintTimer: ReturnType<typeof setTimeout> | null = null;
let lastSize = { w: 0, h: 0 };

function getDoc(): Document {
  try {
    const parentDoc = (globalThis as any)?.window?.parent?.document;
    if (parentDoc) return parentDoc as Document;
  } catch {}
  return document;
}

/** 从按钮取目标图表 id（属性缺失 / 空串返回 ''）——纯逻辑，可直接单测 */
export function chartFullscreenTargetId(btn: { getAttribute?: (name: string) => string | null } | null | undefined): string {
  try { return String(btn?.getAttribute?.(CHART_FS_BUTTON_ATTR) || '').trim(); } catch { return ''; }
}

/** 注册某张图的重画函数（幂等覆盖；扩展卸载时由 disposeChartFullscreen 清空） */
export function registerChartFullscreenPainter(chartId: string, painter: ChartFullscreenPainter): void {
  const id = String(chartId || '');
  if (!id || typeof painter !== 'function') return;
  painters.set(id, painter);
}

export function isChartFullscreen(): boolean { return active !== null; }

export function currentFullscreenChart(): string | null { return active ? active.chartId : null; }

function ensureLayer(doc: Document): HTMLElement {
  let layer = doc.getElementById(CHART_FS_LAYER_ID) as HTMLElement | null;
  if (layer) return layer;
  layer = doc.createElement('div');
  layer.id = CHART_FS_LAYER_ID;
  layer.setAttribute('data-chart-fs-layer', '1');
  layer.setAttribute('aria-label', '图表全屏');
  layer.style.display = 'none';
  const panel = doc.getElementById('aus-panel');
  const host = (panel ?? doc.body) as HTMLElement | null;
  host?.appendChild(layer);
  return layer;
}

/** 按钮的图标与文案：全屏中是「退出全屏 + 收拢图标」，平时是「全屏展示 + 展开图标」 */
function paintExpandButton(card: HTMLElement, full: boolean): void {
  const btn = card.querySelector(`[${CHART_FS_BUTTON_ATTR}]`) as HTMLElement | null;
  if (!btn) return;
  const label = full ? '退出全屏' : '全屏展示';
  try { btn.innerHTML = icon(full ? 'minimize' : 'maximize', 14); } catch {}
  btn.setAttribute('title', label);
  btn.setAttribute('aria-label', label);
  btn.setAttribute('data-chart-full-state', full ? 'open' : 'closed');
}

function repaint(chartId: string): void {
  const painter = painters.get(chartId);
  if (!painter) return;
  try {
    const ret = painter(chartId) as any;
    if (ret && typeof ret.catch === 'function') ret.catch(() => {});
  } catch {}
}

/** 尺寸变化后重画：轴标签密度 / 柱宽 / 轴占位都是按宽度写死的参数，只 resize() 不会重算 */
function scheduleRepaint(): void {
  if (repaintTimer != null) clearTimeout(repaintTimer);
  repaintTimer = setTimeout(() => {
    repaintTimer = null;
    if (!active) return;
    repaint(active.chartId);
  }, 220);
}

function stopObserveSize(): void {
  try { observer?.disconnect(); } catch {}
  observer = null;
  if (repaintTimer != null) { clearTimeout(repaintTimer); repaintTimer = null; }
}

function observeSize(layer: HTMLElement, card: HTMLElement): void {
  stopObserveSize();
  lastSize = { w: card.clientWidth || 0, h: card.clientHeight || 0 };
  const RO = (globalThis as any)?.ResizeObserver;
  if (typeof RO !== 'function') return;
  try {
    const ro: ResizeObserver = new RO(() => {
      if (!active) return;
      const w = active.card.clientWidth || 0;
      const h = active.card.clientHeight || 0;
      // 旋转 / 工具栏显隐会让尺寸变化几十像素，重画成本不低，抖动小于 4px 一律忽略
      if (Math.abs(w - lastSize.w) < 4 && Math.abs(h - lastSize.h) < 4) return;
      lastSize = { w, h };
      scheduleRepaint();
    });
    observer = ro;
    ro.observe(layer);
  } catch { observer = null; }
}

/** 面板的可见尺寸（手机竖握时就是竖屏视口；桌面端是主内容区） */
function panelSize(doc: Document): { w: number; h: number } {
  const panel = doc.getElementById('aus-panel') as HTMLElement | null;
  const w = Math.max(0, Math.round(Number(panel?.clientWidth) || 0));
  const h = Math.max(0, Math.round(Number(panel?.clientHeight) || 0));
  return { w, h };
}

/**
 * 只有「移动端 + 竖握」才需要把层转 90°：桌面窗口再窄也有横向空间，已经横握的手机更不用转
 * （转了反而侧躺）。拿不到面板尺寸（面板没建好 / 测试替身）一律当作不需要，绝不瞎转。
 */
function shouldForceLandscape(doc: Document): boolean {
  try {
    if (!mobileDeviceHint()) return false;
    const { w, h } = panelSize(doc);
    return w > 0 && h > 0 && h > w;
  } catch { return false; }
}

/**
 * 应用 / 撤销「强制横屏」：宽高互换写 inline（转 90° 后层的宽来自视口高度，横向空间直接翻倍），
 * transform 在样式表里（`#aus-panel #aus-chart-fs.is-landscape`）。方向一变就让尺寸缓存失效，
 * 下一次 ResizeObserver 必定重画。
 */
function applyOrientation(): void {
  const a = active;
  if (!a) return;
  const { w, h } = panelSize(a.doc);
  const rotate = shouldForceLandscape(a.doc);
  const was = a.layer.classList.contains(CHART_FS_ROTATE_CLASS);
  if (rotate) {
    a.layer.classList.add(CHART_FS_ROTATE_CLASS);
    a.layer.style.width = h + 'px';
    a.layer.style.height = w + 'px';
  } else {
    a.layer.classList.remove(CHART_FS_ROTATE_CLASS);
    a.layer.style.width = '';
    a.layer.style.height = '';
  }
  if (was !== rotate) lastSize = { w: 0, h: 0 };
}

function onViewportChange(): void {
  if (!active) return;
  // 手机横过来 / 竖回去都会走到这里：先按新方向决定还转不转，再重画（柱宽与轴密度都变了）
  applyOrientation();
  scheduleRepaint();
}

function onKeyDown(ev: any): void {
  if (!active) return;
  if (String(ev?.key || '') !== 'Escape') return;
  // 全屏里 Esc 只负责退出全屏：拦在捕获阶段，别让宿主也去关别的东西
  try { ev.preventDefault(); } catch {}
  try { ev.stopPropagation(); } catch {}
  exitChartFullscreen();
}

function onFullscreenChange(): void {
  const a = active;
  if (!a) return;
  const doc: any = a.doc;
  const el = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
  const layer = doc.getElementById(CHART_FS_LAYER_ID) as HTMLElement | null;
  // 真的进了原生全屏：尺寸交给 UA，样式表 :fullscreen 兜底；旋转形态根本不会走这条路
  if (el && el === layer) return;
  // 浏览器把全屏收掉了（Esc / 系统手势）：同步退出，别留一个半全屏的层
  exitChartFullscreen({ nativeExit: true });
}

function requestNativeFullscreen(layer: HTMLElement): void {
  const el: any = layer;
  const fn = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen || el.mozRequestFullScreen || el.msRequestFullscreen;
  if (typeof fn !== 'function') return;
  try {
    const ret = fn.call(el, { navigationUI: 'hide' });
    // 被拒绝（iOS Safari / WebView 未实现 / 非用户手势）时只是不进原生全屏，面板内铺满照常可用
    if (ret && typeof ret.catch === 'function') ret.catch(() => {});
  } catch {}
}

function exitNativeFullscreen(doc: Document): void {
  const d: any = doc;
  const el = d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
  if (!el) return;
  const fn = d.exitFullscreen || d.webkitExitFullscreen || d.webkitCancelFullScreen || d.mozCancelFullScreen || d.msExitFullscreen;
  try {
    const ret = typeof fn === 'function' ? fn.call(d) : null;
    if (ret && typeof ret.catch === 'function') ret.catch(() => {});
  } catch {}
}

function onDelegateClick(ev: any): void {
  const target = ev?.target as HTMLElement | null;
  const btn = target?.closest?.(`[${CHART_FS_BUTTON_ATTR}]`) as HTMLElement | null;
  if (!btn) return;
  const chartId = chartFullscreenTargetId(btn);
  if (!chartId) return;
  try { ev.preventDefault(); } catch {}
  try { ev.stopPropagation(); } catch {}
  if (active && active.chartId === chartId) exitChartFullscreen();
  else enterChartFullscreen(chartId);
}

/** 进入全屏（同一时刻只允许一张图；换图时先收掉前一张） */
export function enterChartFullscreen(chartId: string): void {
  const id = String(chartId || '');
  if (!id) return;
  if (active) {
    if (active.chartId === id) return;
    exitChartFullscreen();
  }
  const doc = getDoc();
  const chartEl = doc.getElementById(id) as HTMLElement | null;
  const card = chartEl?.closest?.('.aus-chart-card') as HTMLElement | null;
  if (!card) return;
  const parent = card.parentNode as HTMLElement | null;
  const layer = ensureLayer(doc);
  // 原位占位：卡片搬走后下方内容不能上跳，退出时也靠它精确回位
  const holder = doc.createElement('div');
  holder.setAttribute(CHART_FS_PLACEHOLDER_ATTR, id);
  const rect = card.getBoundingClientRect?.() || ({ height: 0 } as any);
  holder.style.height = Math.max(1, Math.round(Number(rect.height) || 0)) + 'px';
  holder.style.width = '100%';
  holder.style.flex = '0 0 auto';
  const main = doc.getElementById('aus-main') as HTMLElement | null;
  const scrollTop = main ? Number(main.scrollTop) || 0 : 0;
  try { parent?.insertBefore(holder, card); } catch {}
  try { layer.appendChild(card); } catch { try { holder.remove(); } catch {} return; }
  card.classList.add(CHART_FS_CARD_CLASS);
  paintExpandButton(card, true);
  layer.style.display = 'flex';
  active = { chartId: id, card, holder, main, scrollTop, doc, layer };
  bindActiveListeners(doc);
  // 手机竖握先转成横向（宽高互换），尺寸定下来之后再观察尺寸、重画
  applyOrientation();
  observeSize(layer, card);
  // 先让布局落到新尺寸，再重画（轴上所有按宽度算的参数都会重算）
  repaint(id);
  // 已经转成横向的形态不再请求原生全屏：全屏元素的 100% 尺寸会和互换后的宽高打架
  if (!layer.classList.contains(CHART_FS_ROTATE_CLASS)) requestNativeFullscreen(layer);
}

/** 退出全屏；nativeExit=true 表示浏览器已经把全屏收掉了，不能再反向调 exitFullscreen */
export function exitChartFullscreen(opts?: { nativeExit?: boolean }): void {
  const a = active;
  if (!a) return;
  active = null;
  stopObserveSize();
  unbindActiveListeners(a.doc);
  try { a.card.classList.remove(CHART_FS_CARD_CLASS); } catch {}
  paintExpandButton(a.card, false);
  const layer = a.doc.getElementById(CHART_FS_LAYER_ID) as HTMLElement | null;
  // 放回原位（占位块换成卡片，位置与搬走前一致）
  const parent = a.holder.parentNode as HTMLElement | null;
  try {
    if (parent) parent.replaceChild(a.card, a.holder);
    else a.card.remove();
  } catch {}
  try { a.holder.remove(); } catch {}
  if (layer) {
    layer.classList.remove(CHART_FS_ROTATE_CLASS);
    layer.style.width = '';
    layer.style.height = '';
    layer.style.display = 'none';
    layer.setAttribute('aria-label', '图表全屏');
  }
  if (!opts?.nativeExit) exitNativeFullscreen(a.doc);
  const main = a.main;
  const top = a.scrollTop;
  repaint(a.chartId);
  // 卡片搬回后网格列宽与画布尺寸要等一次重排才稳定：下一帧再归零横向滚动并重画一次。
  // 少这一步，ECharts 会带着全屏时的画布宽度回位，把视图容器顶出 max-width，表现为整页右移、右侧被裁。
  const win: any = (a.doc.defaultView as any) ?? null;
  const afterReturn = () => {
    try { if (main) main.scrollLeft = 0; } catch {}
    if (main && top > 0) { try { main.scrollTop = top; } catch {} }
    repaint(a.chartId);
    // 退出全屏等于一次视口变化：让面板与图表按当前视口重量一次，抹掉任何残留尺寸
    try {
      if (typeof win?.dispatchEvent === 'function' && typeof win?.Event === 'function') {
        win.dispatchEvent(new win.Event('resize'));
      }
    } catch {}
  };
  try {
    if (typeof win?.requestAnimationFrame === 'function') win.requestAnimationFrame(afterReturn);
    else setTimeout(afterReturn, 0);
  } catch { setTimeout(afterReturn, 0); }
}

function bindActiveListeners(doc: Document): void {
  try { doc.addEventListener('keydown', onKeyDown, true); } catch {}
  try { doc.addEventListener('fullscreenchange', onFullscreenChange); } catch {}
  try { doc.addEventListener('webkitfullscreenchange', onFullscreenChange); } catch {}
  const win: any = (doc.defaultView as any) ?? null;
  try { win?.addEventListener?.('orientationchange', onViewportChange); } catch {}
  try { win?.addEventListener?.('resize', onViewportChange); } catch {}
}

function unbindActiveListeners(doc: Document): void {
  try { doc.removeEventListener('keydown', onKeyDown, true); } catch {}
  try { doc.removeEventListener('fullscreenchange', onFullscreenChange); } catch {}
  try { doc.removeEventListener('webkitfullscreenchange', onFullscreenChange); } catch {}
  const win: any = (doc.defaultView as any) ?? null;
  try { win?.removeEventListener?.('orientationchange', onViewportChange); } catch {}
  try { win?.removeEventListener?.('resize', onViewportChange); } catch {}
}

/** 装全屏按钮的点击委托（幂等；扩展重载前必须 dispose，否则旧监听器会留在宿主文档上） */
export function installChartFullscreen(): void {
  if (installed) return;
  installed = true;
  const doc = getDoc();
  try { doc.addEventListener('click', onDelegateClick, true); } catch {}
}

/** 卸载：退出全屏 + 摘监听 + 清空重画表（重载后由各模块重新注册） */
export function disposeChartFullscreen(): void {
  try { exitChartFullscreen(); } catch {}
  if (!installed) { painters.clear(); return; }
  installed = false;
  const doc = getDoc();
  try { doc.removeEventListener('click', onDelegateClick, true); } catch {}
  painters.clear();
}
