import { describe, it, expect, afterEach } from 'vitest';
import { identityLinear, isIdentityLinear, projectLocalDelta, readAncestorLinear } from './local-coords';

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

function node(transform: string, parent: any = null): any {
  return { nodeType: 1, parentElement: parent, __transform: transform };
}

function fakeWindow(rules: Map<any, string>): any {
  return {
    DOMMatrixReadOnly: FakeMatrix,
    getComputedStyle: (el: any) => ({ transform: rules.get(el) || 'none' }),
  };
}

afterEach(() => {});

describe('projectLocalDelta：屏幕位移投影回元素本地轴', () => {
  it('没有变换时原样返回（未旋转的面板）', () => {
    expect(projectLocalDelta(identityLinear(), 80, -30)).toEqual({ x: 80, y: -30 });
  });

  it('rotate(90deg) 时屏幕的向下位移才是滑块向右', () => {
    // matrix(0, 1, -1, 0, 0, 0) 即顺时针转 90°
    const rotated = { a: 0, b: 1, c: -1, d: 0 };
    expect(projectLocalDelta(rotated, 0, 80).x).toBeCloseTo(80, 6);
    expect(projectLocalDelta(rotated, 80, 0).x).toBeCloseTo(0, 6);
  });

  it('rotate(-90deg) 时方向相反', () => {
    const rotated = { a: 0, b: -1, c: 1, d: 0 };
    expect(projectLocalDelta(rotated, 0, 80).x).toBeCloseTo(-80, 6);
  });

  it('带缩放时按缩放折算（2 倍放大后 80px 屏幕位移等于 40px 本地）', () => {
    expect(projectLocalDelta({ a: 2, b: 0, c: 0, d: 2 }, 80, 0).x).toBeCloseTo(40, 6);
  });

  it('矩阵退化（全 0）时退回原始位移，不做放大', () => {
    expect(projectLocalDelta({ a: 0, b: 0, c: 0, d: 0 }, 80, 40)).toEqual({ x: 80, y: 40 });
    expect(projectLocalDelta(null, 12, 34)).toEqual({ x: 12, y: 34 });
  });
});

describe('isIdentityLinear', () => {
  it('单位矩阵（含 null）算未旋转；旋转与缩放不算', () => {
    expect(isIdentityLinear(identityLinear())).toBe(true);
    expect(isIdentityLinear(null)).toBe(true);
    expect(isIdentityLinear({ a: 0, b: 1, c: -1, d: 0 })).toBe(false);
    expect(isIdentityLinear({ a: 2, b: 0, c: 0, d: 2 })).toBe(false);
  });
});

describe('readAncestorLinear：沿祖先链累乘 transform', () => {
  it('环境没有 DOMMatrix 时返回 null，调用方按未旋转处理', () => {
    const el = node('none');
    expect(readAncestorLinear(el, { getComputedStyle: () => ({ transform: 'none' }) } as any)).toBeNull();
  });

  it('祖先带 rotate(90deg) 时能读到交换后的矩阵', () => {
    const outer = node('matrix(0, 1, -1, 0, 0, 0)');
    const inner = node('none', outer);
    const win = fakeWindow(new Map([[outer, 'matrix(0, 1, -1, 0, 0, 0)']]));
    expect(readAncestorLinear(inner, win)).toEqual({ a: 0, b: 1, c: -1, d: 0 });
  });

  it('多层祖先（外层旋转 + 内层位移）累乘后仍是旋转矩阵的线性部分', () => {
    const outer = node('matrix(0, 1, -1, 0, 0, 0)');
    const mid = node('matrix(1, 0, 0, 1, 24, 12)', outer);
    const inner = node('none', mid);
    const win = fakeWindow(new Map([
      [outer, 'matrix(0, 1, -1, 0, 0, 0)'],
      [mid, 'matrix(1, 0, 0, 1, 24, 12)'],
    ]));
    expect(readAncestorLinear(inner, win)).toEqual({ a: 0, b: 1, c: -1, d: 0 });
  });

  it('整条链都没有 transform 时返回单位矩阵', () => {
    const el = node('none');
    const win = fakeWindow(new Map());
    expect(readAncestorLinear(el, win)).toEqual(identityLinear());
  });
});
