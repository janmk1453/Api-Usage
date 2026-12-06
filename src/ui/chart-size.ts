/**
 * ECharts 实例尺寸与容器的对齐。
 *
 * 为什么必须有这个工具：`echarts.init(dom, theme, { width, height })` 一旦传了显式尺寸，
 * zrender 的 `getSize()` 就**永远优先用它**（`node_modules/zrender/lib/canvas/helper.js#getSize`：
 * `if (opts[wh] != null && opts[wh] !== 'auto') return parseFloat(opts[wh])`）——
 * 之后 `chart.resize()` 不传参根本不会重新读容器尺寸。于是容器尺寸一变（图表全屏、
 * 桌面窗口拉伸、折叠面板、横竖屏切换），图表还停在初始化那一刻的大小：柱状图挤在左上角、
 * 底部的视窗滑块却按新容器宽度铺满，看起来就是「图没铺满 / 对不齐」。
 * 所以：init 传过兜底宽高的地方，resize 必须显式带尺寸（本文件统一出口）。
 */

export interface ChartBox {
  width: number;
  height: number;
}

/** 容器当前内容盒尺寸；容器还没有尺寸（display:none / 尚未布局）时用兜底值 */
export function chartBox(
  el: { clientWidth?: number; clientHeight?: number } | null | undefined,
  fallbackWidth = 320,
  fallbackHeight = 290,
): ChartBox {
  const width = Math.round(Number(el && el.clientWidth) || 0);
  const height = Math.round(Number(el && el.clientHeight) || 0);
  return {
    width: width > 0 ? width : fallbackWidth,
    height: height > 0 ? height : fallbackHeight,
  };
}

/** 按容器实际尺寸重算图表（显式传参，绕开 zrender 对 init 尺寸的锁定） */
export function resizeChart(
  chart: { resize?: (opts?: any) => unknown } | null | undefined,
  el: { clientWidth?: number; clientHeight?: number } | null | undefined,
  fallbackWidth = 320,
  fallbackHeight = 290,
): void {
  if (!chart || typeof chart.resize !== 'function') return;
  try { chart.resize(chartBox(el, fallbackWidth, fallbackHeight)); } catch {}
}
