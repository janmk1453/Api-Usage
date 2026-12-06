/**
 * 屏幕坐标 ↔ 元素本地坐标的线性换算（应对祖先 CSS 旋转 / 缩放）。
 *
 * 图表全屏在手机上用 CSS 旋转把竖屏变横向（`#aus-chart-fs.is-landscape` 的
 * `transform: rotate(90deg) translateY(-100%)`）。旋转之后：
 * ① `getBoundingClientRect()` 返回的是**轴对齐包围盒**，宽高与布局尺寸互换，
 *    拿它算位移会得到「灵敏度翻几倍 + 方向错 90°」的拖动；
 * ② 指针事件的 `clientX/clientY` 仍是**物理屏幕坐标**，与元素本地轴差一个 90° 旋转。
 * 凡是在旋转层里做几何换算的组件（自绘视窗滑块 `ui/range-zoom.ts`、浮层定位），
 * 都必须先用祖先链累乘出的变换矩阵，把屏幕位移投影回元素本地坐标系。
 * 布局尺寸一律读 `offsetWidth/offsetHeight`（它们不受 transform 影响）。
 */

export interface LinearMatrix {
  a: number;
  b: number;
  c: number;
  d: number;
}

export function identityLinear(): LinearMatrix {
  return { a: 1, b: 0, c: 0, d: 1 };
}

export function isIdentityLinear(matrix: LinearMatrix | null | undefined, epsilon = 1e-4): boolean {
  if (!matrix) return true;
  return Math.abs(matrix.a - 1) <= epsilon
    && Math.abs(matrix.d - 1) <= epsilon
    && Math.abs(matrix.b) <= epsilon
    && Math.abs(matrix.c) <= epsilon;
}

/** 屏幕位移 → 元素本地位移（取线性部分的逆矩阵）；矩阵退化时原样返回 */
export function projectLocalDelta(
  matrix: LinearMatrix | null | undefined,
  dx: number,
  dy: number,
): { x: number; y: number } {
  if (!matrix) return { x: dx, y: dy };
  const det = matrix.a * matrix.d - matrix.b * matrix.c;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-6) return { x: dx, y: dy };
  return {
    x: (matrix.d * dx - matrix.c * dy) / det,
    y: (matrix.a * dy - matrix.b * dx) / det,
  };
}

/**
 * 沿祖先链累乘 `transform` 矩阵的线性部分（本地 → 屏幕）。
 * 拿不到 DOMMatrix（老环境 / 测试替身）时返回 null，调用方按未旋转处理。
 */
export function readAncestorLinear(
  el: Element | null,
  win?: Window | null,
): LinearMatrix | null {
  const view = win || (el && el.ownerDocument ? el.ownerDocument.defaultView : null);
  const Matrix = view ? (view as any).DOMMatrixReadOnly || (view as any).DOMMatrix : null;
  if (!el || !view || typeof Matrix !== 'function') return null;
  try {
    let acc: any = new Matrix();
    let touched = false;
    let node: Element | null = el;
    while (node && node.nodeType === 1) {
      const raw = view.getComputedStyle(node as Element).transform;
      if (raw && raw !== 'none') {
        acc = new Matrix(raw).multiply(acc);
        touched = true;
      }
      node = (node as Element).parentElement;
    }
    if (!touched) return identityLinear();
    return { a: acc.a, b: acc.b, c: acc.c, d: acc.d };
  } catch {
    return null;
  }
}
