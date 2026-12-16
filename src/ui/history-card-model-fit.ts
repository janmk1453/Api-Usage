import { middleEllipsis } from './middle-ellipsis';

/**
 * 历史卡模型名的单行中间省略：
 * - 模型名与时间是两个独立 flex 子项，时间 flex-shrink:0，始终占着自己的位置；
 * - 模型名宽度不够时不再换行，而是按真实可用宽度截成「前段…后段」，保留名称首尾；
 * - title 仍是完整模型名，悬停能看全。
 *
 * CSS 的 text-overflow 只能省略尾部，所以截断必须在这里按实际字宽计算。
 */

let observedHost: HTMLElement | null = null;
let hostObserver: ResizeObserver | null = null;
let pendingDoc: Document | null = null;
let fitWindow: Window | null = null;
let fitFrame: number | null = null;
let fitTimer: ReturnType<typeof setTimeout> | null = null;

/** 标题行里扣掉角标与时间后，模型名实际能用的宽度。 */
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

function fitOneModel(doc: Document, model: HTMLElement, win: Window): void {
  const row = model.parentElement;
  if (!row || !model.isConnected) return;
  const full = model.getAttribute('title') || '';
  if (!full) {
    if (model.textContent) model.textContent = '';
    return;
  }
  const available = availableModelWidth(row, model, win);
  if (!(available > 0)) return;

  // 离屏探针挂在同一标题行里，继承模型名的字体、字号、字重与字距；量完即移除，不参与布局。
  const probe = doc.createElement('span');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;white-space:nowrap;pointer-events:none;';
  row.appendChild(probe);
  try {
    const measure = (text: string): number => {
      probe.textContent = text;
      return probe.getBoundingClientRect().width;
    };
    // 留 1px 余量：内容若哪怕多出 1px，flex 会把它压到可用宽，CSS text-overflow 就会在尾部再切一刀，
    // 把刚保住的后缀又吞掉。
    let budget = Math.max(0, available - 1);
    let shown = middleEllipsis(full, budget, measure);
    model.textContent = shown;
    // 真排出来后仍被挤压（亚像素/字体回退）就按实际溢出量再收几轮，直到不会触发尾部省略。
    for (let guard = 0; guard < 4 && model.scrollWidth > model.clientWidth; guard++) {
      budget = Math.max(0, budget - Math.max(1, model.scrollWidth - model.clientWidth));
      shown = middleEllipsis(full, budget, measure);
      model.textContent = shown;
    }
  } finally {
    try { probe.remove(); } catch { try { row.removeChild(probe); } catch {} }
  }
}

/** 重绘后、尺寸变化时调用：把所有历史卡的模型名按当前宽度重新拟合一次。 */
export function fitHistoryCardModelNames(doc: Document): void {
  const win = doc.defaultView;
  if (!win) return;
  let models: NodeListOf<Element>;
  try { models = doc.querySelectorAll('.aus-history-card-model'); } catch { return; }
  for (const node of Array.from(models)) {
    try { fitOneModel(doc, node as HTMLElement, win); } catch {}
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
  }
  if (!hostObserver) {
    const RO: any = typeof ResizeObserver === 'function'
      ? ResizeObserver
      : (doc.defaultView as any)?.ResizeObserver;
    if (typeof RO === 'function') {
      try {
        hostObserver = new RO(() => scheduleHistoryCardModelFit(doc)) as ResizeObserver;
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
}
