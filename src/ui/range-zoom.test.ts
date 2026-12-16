import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { attachRangeZoom, type RangeZoomHandle } from './range-zoom';

/** 最小 DOMMatrix 替身：够 readAncestorLinear 解析 matrix(a,b,c,d,e,f) 并左乘 */
class FakeMatrix {
  a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
  constructor(source?: string) {
    const m = typeof source === 'string' ? /matrix\(([^)]+)\)/.exec(source) : null;
    if (!m) return;
    const parts = m[1].split(',').map((n) => Number(n.trim()));
    [this.a, this.b, this.c, this.d, this.e, this.f] = parts;
  }
  multiply(other: FakeMatrix): FakeMatrix {
    const out = new FakeMatrix();
    out.a = this.a * other.a + this.c * other.b;
    out.b = this.b * other.a + this.d * other.b;
    out.c = this.a * other.c + this.c * other.d;
    out.d = this.b * other.c + this.d * other.d;
    return out;
  }
}

type FakeEl = any;

function createEl(tag = 'div'): FakeEl {
  const attrs: Record<string, string> = {};
  const classes = new Set<string>();
  const listeners: Record<string, Array<(ev: any) => void>> = {};
  const node: FakeEl = {
    __listeners: listeners,
    nodeType: 1,
    tagName: tag,
    className: '',
    style: {} as Record<string, string>,
    children: [] as FakeEl[],
    parentNode: null as FakeEl,
    parentElement: null as FakeEl,
    offsetWidth: 800,
    setAttribute: (name: string, value: string) => { attrs[name] = String(value); if (name === 'class') node.className = String(value); },
    getAttribute: (name: string) => (name in attrs ? attrs[name] : null),
    hasAttribute: (name: string) => name in attrs,
    appendChild: (child: FakeEl) => {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = node; child.parentElement = node; node.children.push(child); return child;
    },
    removeChild: (child: FakeEl) => {
      const at = node.children.indexOf(child);
      if (at >= 0) node.children.splice(at, 1);
      child.parentNode = null; child.parentElement = null;
      return child;
    },
    remove: () => { if (node.parentNode) node.parentNode.removeChild(node); },
    querySelector: (sel: string) => queryAttr(node, sel),
    addEventListener: (type: string, fn: (ev: any) => void) => { (listeners[type] = listeners[type] || []).push(fn); },
    removeEventListener: (type: string, fn: (ev: any) => void) => {
      const list = listeners[type];
      if (!list) return;
      const at = list.indexOf(fn); if (at >= 0) list.splice(at, 1);
    },
    // 事件沿 parentNode 冒泡（真实 DOM 里 pointerdown 注册在 root 上、从 handle / window 冒上来）
    dispatch: (type: string, props: Record<string, number>) => {
      const ev: any = {
        type, target: node, clientX: 0, clientY: 0, pointerId: 1,
        preventDefault: () => {}, stopPropagation: () => {},
        ...props,
      };
      let cur: FakeEl = node;
      while (cur) {
        for (const fn of (cur.__listeners && cur.__listeners[type]) || []) fn(ev);
        cur = cur.parentNode;
      }
    },
    setPointerCapture: () => {},
    releasePointerCapture: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 30, right: 800, bottom: 30 }),
    classList: {
      add: (c: string) => { classes.add(c); },
      remove: (c: string) => { classes.delete(c); },
      contains: (c: string) => classes.has(c),
    },
  };
  return node;
}

function queryAttr(node: FakeEl, sel: string): FakeEl {
  const m = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(sel);
  if (!m) return null;
  for (const child of node.children) {
    if (m[2] === undefined ? child.hasAttribute(m[1]) : child.getAttribute(m[1]) === m[2]) return child;
    const deep = queryAttr(child, sel);
    if (deep) return deep;
  }
  return null;
}

let container: FakeEl;
let handle: RangeZoomHandle | null = null;
let root: FakeEl;
const changes: Array<{ start: number; end: number }> = [];

function install(opts: { rotate?: boolean; rectWidth?: number } = {}): RangeZoomHandle {
  const rotate = !!opts.rotate;
  const rectWidth = opts.rectWidth ?? 800;
  container = createEl();
  container.getBoundingClientRect = () => ({ left: 0, top: 0, width: rotate ? 30 : rectWidth, height: rotate ? rectWidth : 30, right: 0, bottom: 0 });
  const win: any = {
    DOMMatrixReadOnly: FakeMatrix,
    getComputedStyle: (el: any) => ({ transform: rotate && el === container ? 'matrix(0, 1, -1, 0, 0, 0)' : 'none' }),
  };
  const doc: any = {
    createElement: (tag: string) => { const el = createEl(tag); el.ownerDocument = doc; return el; },
    defaultView: win,
  };
  container.ownerDocument = doc;
  handle = attachRangeZoom({
    doc,
    container,
    left: 40,
    right: 20,
    bottom: 2,
    onChange: (start, end) => changes.push({ start, end }),
  });
  root = container.querySelector('[data-range-zoom="1"]') as FakeEl;
  // 布局宽度：旋转后 getBoundingClientRect 会给 30（宽高互换），这里必须靠 offsetWidth
  root.offsetWidth = rectWidth;
  return handle!;
}

function parts() {
  const track = root.children[0];
  const win = root.children[1];
  return { track, win, left: win.children[0], right: win.children[1] };
}

beforeEach(() => { changes.length = 0; });

afterEach(() => {
  try { handle?.destroy(); } catch {}
  handle = null;
});

describe('aus-range-zoom 拖动位移', () => {
  it('未旋转时按布局宽度折算：拖 80px / 800px = 10%', () => {
    const h = install();
    h.setRange(20, 60);
    const { win } = parts();
    win.dispatch('pointerdown', { clientX: 400, clientY: 400 });
    root.dispatch('pointermove', { clientX: 480, clientY: 400 });
    root.dispatch('pointerup', { clientX: 480, clientY: 400 });
    expect(h.getRange()).toEqual({ start: 30, end: 70 });
  });

  it('分母取 offsetWidth：旋转后 rect 宽度只剩 30 也不会放大灵敏度', () => {
    // 旋转层里水平方向没有本地位移：视窗必须一动不动（若误用 rect.width 会瞬间冲到边界）
    const h = install({ rotate: true });
    h.setRange(20, 60);
    const { win } = parts();
    win.dispatch('pointerdown', { clientX: 400, clientY: 400 });
    root.dispatch('pointermove', { clientX: 480, clientY: 400 });
    root.dispatch('pointerup', { clientX: 480, clientY: 400 });
    expect(h.getRange()).toEqual({ start: 20, end: 60 });
  });

  it('rotate(90deg) 时屏幕向下拖 80px 等于滑块向右 10%', () => {
    const h = install({ rotate: true });
    h.setRange(20, 60);
    const { win } = parts();
    win.dispatch('pointerdown', { clientX: 400, clientY: 400 });
    root.dispatch('pointermove', { clientX: 400, clientY: 480 });
    root.dispatch('pointerup', { clientX: 400, clientY: 480 });
    expect(h.getRange()).toEqual({ start: 30, end: 70 });
  });

  it('拖右把手改变可视范围上限（同样按本地位移折算）', () => {
    const h = install();
    h.setRange(20, 60);
    const { right } = parts();
    right.dispatch('pointerdown', { clientX: 400, clientY: 400 });
    root.dispatch('pointermove', { clientX: 480, clientY: 400 });
    root.dispatch('pointerup', { clientX: 480, clientY: 400 });
    expect(h.getRange()).toEqual({ start: 20, end: 70 });
  });

  it('没有按下时移动不改变视窗', () => {
    const h = install();
    h.setRange(10, 50);
    root.dispatch('pointermove', { clientX: 700, clientY: 400 });
    expect(changes).toEqual([]);
    expect(h.getRange()).toEqual({ start: 10, end: 50 });
  });

  it('一次拖动只在 pointerdown 量一次宽度，连续 pointermove 写样式后不再读 offsetWidth', () => {
    const h = install();
    h.setRange(20, 60);
    let widthReads = 0;
    Object.defineProperty(root, 'offsetWidth', { configurable: true, get: () => { widthReads += 1; return 800; } });
    const { win } = parts();
    win.dispatch('pointerdown', { clientX: 400, clientY: 400 });
    expect(widthReads).toBe(1);
    root.dispatch('pointermove', { clientX: 440, clientY: 400 });
    root.dispatch('pointermove', { clientX: 480, clientY: 400 });
    root.dispatch('pointermove', { clientX: 520, clientY: 400 });
    expect(widthReads).toBe(1);
    expect(h.getRange()).toEqual({ start: 35, end: 75 });
    root.dispatch('pointerup', { clientX: 520, clientY: 400 });
  });

  it('destroy 之后拖动不再改变视窗', () => {
    const h = install();
    h.setRange(0, 50);
    const { win } = parts();
    win.dispatch('pointerdown', { clientX: 400, clientY: 400 });
    h.destroy();
    changes.length = 0;
    root.dispatch('pointermove', { clientX: 600, clientY: 400 });
    expect(changes).toEqual([]);
  });
});
