import { middleEllipsis } from './middle-ellipsis';

/**
 * 历史卡模型名的单行中间省略：
 * - 模型名与时间是两个独立 flex 子项，时间 flex-shrink:0，始终占着自己的位置；
 * - 模型名宽度不够时不再换行，而是按真实可用宽度截成「前段…后段」，保留名称首尾；
 * - title 仍是完整模型名，悬停能看全。
 *
 * CSS 的 text-overflow 只能省略尾部，所以截断必须在这里按实际字宽计算。
 *
 * 性能：每次切到历史页都会重绘列表，若逐卡挂探针、改一次文本量一次 DOM 宽度，
 * 每张卡都会让浏览器重新排版（30 张卡实测约 89 次 Layout，单次 rAF 卡住 190ms）。
 * 因此改为「一次批量读布局 → Canvas measureText 算省略 → 批量写文本 → 统一复核溢出」，
 * 只有 Canvas 不可用时才退回旧的 DOM 探针测量。
 */

let observedHost: HTMLElement | null = null;
let hostObserver: ResizeObserver | null = null;
let pendingDoc: Document | null = null;
let fitWindow: Window | null = null;
let fitFrame: number | null = null;
let fitTimer: ReturnType<typeof setTimeout> | null = null;
let lastFitHost: HTMLElement | null = null;
let lastFitWidth = -1;

type ModelFitTarget = {
  model: HTMLElement;
  row: HTMLElement;
  full: string;
  available: number;
  budget: number;
  font: string;
  letterSpacing: string;
  wordSpacing: string;
};

/** 标题行里扣掉角标与时间后，模型名实际能用的宽度。只在批量只读阶段调用。 */
function availableModelWidth(row: HTMLElement, model: HTMLElement, win: Window): number {
  if (row.clientWidth <= 0) return 0;
  const rowStyle = win.getComputedStyle(row);
  if (rowStyle.display === 'none' || rowStyle.visibility === 'hidden') return 0;
  const padLeft = parseFloat(rowStyle.paddingLeft) || 0;
  const padRight = parseFloat(rowStyle.paddingRight) || 0;
  const gap = parseFloat(rowStyle.columnGap) || parseFloat(rowStyle.gap) || 0;
  let used = 0;
  let sideItems = 0;
  for (const child of Array.from(row.children)) {
    if (child === model) continue;
    const side = child as HTMLElement;
    const style = win.getComputedStyle(side);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const width = side.getBoundingClientRect().width;
    if (!(width > 0)) continue;
    used += width;
    sideItems++;
  }
  // 标题行是不换行的 flex 行，其余每个可见子项与模型名之间各有一个 gap（共 sideItems 个）。
  return row.clientWidth - padLeft - padRight - used - gap * sideItems;
}

/** Canvas 的 font 用标准简写：显式拼出字重 / 字号 / 字体族，避免把 line-height 塞进简写后解析失败。 */
function modelFont(style: CSSStyleDeclaration): string {
  const parts: string[] = [];
  if (style.fontStyle && style.fontStyle !== 'normal') parts.push(style.fontStyle);
  if (style.fontWeight) parts.push(style.fontWeight);
  if (style.fontSize) parts.push(style.fontSize);
  if (style.fontFamily) parts.push(style.fontFamily);
  return parts.join(' ') || '10px sans-serif';
}

function createMeasureContext(doc: Document): CanvasRenderingContext2D | null {
  try {
    const canvas = doc.createElement('canvas');
    return typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  } catch { return null; }
}

function applyCanvasFont(ctx: CanvasRenderingContext2D, target: ModelFitTarget): void {
  ctx.font = target.font;
  try { (ctx as any).letterSpacing = target.letterSpacing === 'normal' ? '0px' : target.letterSpacing; } catch {}
  try { (ctx as any).wordSpacing = target.wordSpacing === 'normal' ? '0px' : target.wordSpacing; } catch {}
}

/** 拿不到 2D 上下文时的兜底：沿用探针测量，保功能不变。 */
function fitTargetsWithProbe(doc: Document, targets: ModelFitTarget[]): void {
  for (const target of targets) {
    const { model, row, full, available } = target;
    const probe = doc.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;white-space:nowrap;pointer-events:none;';
    row.appendChild(probe);
    try {
      const measure = (text: string): number => {
        probe.textContent = text;
        return probe.getBoundingClientRect().width;
      };
      let budget = Math.max(0, available - 1);
      let shown = middleEllipsis(full, budget, measure);
      model.textContent = shown;
      for (let guard = 0; guard < 4 && model.scrollWidth > model.clientWidth; guard++) {
        budget = Math.max(0, budget - Math.max(1, model.scrollWidth - model.clientWidth));
        shown = middleEllipsis(full, budget, measure);
        model.textContent = shown;
      }
    } finally {
      try { probe.remove(); } catch { try { row.removeChild(probe); } catch {} }
    }
  }
}

/** 重绘后、尺寸变化时调用：把所有历史卡的模型名按当前宽度重新拟合一次。 */
export function fitHistoryCardModelNames(doc: Document): void {
  const win = doc.defaultView;
  if (!win) return;
  const host = doc.getElementById('aus-history') as HTMLElement | null;
  lastFitHost = host;
  lastFitWidth = host ? host.clientWidth : -1;
  let models: NodeListOf<Element>;
  try { models = doc.querySelectorAll('.aus-history-card-model'); } catch { return; }

  // 只读阶段：先把所有卡片可用宽度、字体读完；中间不写任何 DOM，整轮只排一次版。
  const ctx = createMeasureContext(doc);
  const targets: ModelFitTarget[] = [];
  const emptyModels: HTMLElement[] = [];
  for (const node of Array.from(models)) {
    try {
      const model = node as HTMLElement;
      const row = model.parentElement;
      if (!row || !model.isConnected) continue;
      const full = model.getAttribute('title') || '';
      if (!full) {
        if (model.textContent) emptyModels.push(model);
        continue;
      }
      const available = availableModelWidth(row, model, win);
      if (!(available > 0)) continue;
      const style = win.getComputedStyle(model);
      targets.push({
        model, row, full, available,
        budget: Math.max(0, available - 1),
        font: modelFont(style),
        letterSpacing: style.letterSpacing || 'normal',
        wordSpacing: style.wordSpacing || 'normal',
      });
    } catch {}
  }
  for (const model of emptyModels) { try { model.textContent = ''; } catch {} }
  if (!targets.length) return;
  if (!ctx) { fitTargetsWithProbe(doc, targets); return; }

  // 计算阶段：Canvas 量字宽不触发布局；同字体 / 字距的卡片共用一份文本宽度缓存。
  const widthCache = new Map<string, number>();
  const measureByStyle = new Map<string, (text: string) => number>();
  const measureFor = (target: ModelFitTarget): ((text: string) => number) => {
    const styleKey = target.font + '|' + target.letterSpacing + '|' + target.wordSpacing;
    let measure = measureByStyle.get(styleKey);
    if (!measure) {
      applyCanvasFont(ctx, target);
      measure = (text: string): number => {
        const cacheKey = styleKey + '\u0000' + text;
        const hit = widthCache.get(cacheKey);
        if (hit !== undefined) return hit;
        const width = ctx.measureText(text).width;
        widthCache.set(cacheKey, width);
        return width;
      };
      measureByStyle.set(styleKey, measure);
    }
    // ctx.font 是全局状态，其他字体组可能刚改过它，每次测量前都重设当前卡片的字体。
    applyCanvasFont(ctx, target);
    return measure;
  };

  const active: ModelFitTarget[] = [];
  for (const target of targets) {
    try {
      const measure = measureFor(target);
      // 留 1px 余量：内容若哪怕多出 1px，flex 会把它压到可用宽，CSS text-overflow 就会在尾部再切一刀，
      // 把刚保住的后缀又吞掉。
      target.budget = Math.max(0, target.available - 1);
      const shown = middleEllipsis(target.full, target.budget, measure);
      active.push(target);
      if (target.model.textContent !== shown) target.model.textContent = shown;
    } catch {}
  }

  // 写入阶段结束后才批量回读 overflow：Canvas 与真实排版存在亚像素 / 字体回退差异时，
  // 按实际溢出量收窄预算再算一轮；每轮都是「全读 → 全写」，不再一卡一次布局。
  for (let guard = 0; guard < 4; guard++) {
    const overflowing: Array<{ target: ModelFitTarget; overflow: number }> = [];
    for (const target of active) {
      try {
        const overflow = target.model.scrollWidth - target.model.clientWidth;
        if (overflow > 0) overflowing.push({ target, overflow });
      } catch {}
    }
    if (!overflowing.length) break;
    for (const { target, overflow } of overflowing) {
      try {
        target.budget = Math.max(0, target.budget - Math.max(1, overflow));
        const shown = middleEllipsis(target.full, target.budget, measureFor(target));
        if (target.model.textContent !== shown) target.model.textContent = shown;
      } catch {}
    }
  }
}

function scheduleHistoryCardModelFit(doc: Document): void {
  pendingDoc = doc;
  if (fitFrame != null || fitTimer != null) return;
  const win = doc.defaultView;
  fitWindow = win;
  const raf = win && typeof win.requestAnimationFrame === 'function'
    ? win.requestAnimationFrame.bind(win)
    : null;
  if (raf) {
    fitFrame = raf(() => {
      fitFrame = null;
      const target = pendingDoc;
      pendingDoc = null;
      if (target) { try { fitHistoryCardModelNames(target); } catch {} }
    });
  } else {
    fitTimer = setTimeout(() => {
      fitTimer = null;
      const target = pendingDoc;
      pendingDoc = null;
      if (target) { try { fitHistoryCardModelNames(target); } catch {} }
    }, 16);
  }
}

/** 渲染完历史列表后调用：观察列表宿主宽度变化（窄屏/抽屉/侧栏折叠），首次拟合延到下一帧。
 * 刚写完 innerHTML 同步量 30 行会反复触发布局；延后一帧既不改观感，也把读取集中到同一次布局后。 */
export function bindHistoryCardModelFit(doc: Document): void {
  const host = doc.getElementById('aus-history') as HTMLElement | null;
  if (!host) return;
  if (hostObserver && observedHost !== host) {
    try { hostObserver.disconnect(); } catch {}
    hostObserver = null;
    observedHost = null;
    lastFitHost = null;
    lastFitWidth = -1;
  }
  if (!hostObserver) {
    const RO: any = typeof ResizeObserver === 'function'
      ? ResizeObserver
      : (doc.defaultView as any)?.ResizeObserver;
    if (typeof RO === 'function') {
      try {
        hostObserver = new RO(() => {
          // 拟合写完文本后浏览器还会投递一次尺寸未变的 RO 通知；宽度没变就跳过，
          // 避免同一批卡片连着量两遍。强制重绘仍由下面的 schedule 入口触发重新拟合。
          const observed = observedHost;
          try {
            if (observed && observed === lastFitHost && observed.clientWidth === lastFitWidth) return;
          } catch {}
          scheduleHistoryCardModelFit(doc);
        }) as ResizeObserver;
        observedHost = host;
        hostObserver.observe(host);
      } catch {
        hostObserver = null;
        observedHost = null;
      }
    }
  }
  scheduleHistoryCardModelFit(doc);
}

/** 扩展卸载/重载时解除观察与待执行帧，避免旧面板宿主被观察器留着。 */
export function disposeHistoryCardModelFit(): void {
  try { hostObserver?.disconnect(); } catch {}
  hostObserver = null;
  observedHost = null;
  if (fitFrame != null) {
    try { fitWindow?.cancelAnimationFrame(fitFrame); } catch {}
  }
  if (fitTimer != null) { try { clearTimeout(fitTimer as any); } catch {} }
  fitFrame = null;
  fitTimer = null;
  fitWindow = null;
  pendingDoc = null;
  lastFitHost = null;
  lastFitWidth = -1;
}
