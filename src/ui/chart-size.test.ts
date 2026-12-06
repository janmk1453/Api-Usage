import { describe, it, expect, vi } from 'vitest';
import { chartBox, resizeChart } from './chart-size';
import extraChartsSrc from './extra-charts.ts?raw';
import modelTrendsSrc from './model-trends.ts?raw';
import statsViewSrc from './stats-view.ts?raw';

describe('chartBox', () => {
  it('取容器当前内容盒尺寸', () => {
    expect(chartBox({ clientWidth: 812, clientHeight: 300 }, 320, 290)).toEqual({ width: 812, height: 300 });
  });

  it('容器还没尺寸时用兜底值（display:none / 未布局）', () => {
    expect(chartBox({ clientWidth: 0, clientHeight: 0 }, 320, 290)).toEqual({ width: 320, height: 290 });
    expect(chartBox(null, 320, 260)).toEqual({ width: 320, height: 260 });
    expect(chartBox(undefined, 320, 250)).toEqual({ width: 320, height: 250 });
  });

  it('小数尺寸四舍五入，避免 canvas 半像素', () => {
    expect(chartBox({ clientWidth: 812.6, clientHeight: 299.4 }, 320, 290)).toEqual({ width: 813, height: 299 });
  });
});

describe('resizeChart', () => {
  it('把容器尺寸显式传给 resize（无参 resize 会被 init 尺寸锁住）', () => {
    const chart = { resize: vi.fn() };
    resizeChart(chart, { clientWidth: 1200, clientHeight: 620 }, 320, 290);
    expect(chart.resize).toHaveBeenCalledTimes(1);
    expect(chart.resize).toHaveBeenCalledWith({ width: 1200, height: 620 });
  });

  it('容器不可见时退回兜底尺寸', () => {
    const chart = { resize: vi.fn() };
    resizeChart(chart, { clientWidth: 0, clientHeight: 0 }, 320, 290);
    expect(chart.resize).toHaveBeenCalledWith({ width: 320, height: 290 });
  });

  it('实例还没建好 / 没有 resize 方法时静默返回', () => {
    expect(() => resizeChart(null, { clientWidth: 100, clientHeight: 100 })).not.toThrow();
    expect(() => resizeChart({}, { clientWidth: 100, clientHeight: 100 })).not.toThrow();
  });

  it('resize 内部抛错不外溢（图表坏了不能拖垮整页渲染）', () => {
    const chart = { resize: vi.fn(() => { throw new Error('disposed'); }) };
    expect(() => resizeChart(chart, { clientWidth: 100, clientHeight: 100 })).not.toThrow();
  });
});

describe('图表模块尺寸契约', () => {
  it('init 时传过兜底宽高的模块，resize 必须显式带尺寸', () => {
    for (const src of [extraChartsSrc, modelTrendsSrc]) {
      expect(src).toMatch(/chartBox\(el/);
      expect(src).toMatch(/resizeChart\(/);
    }
    for (const src of [extraChartsSrc, modelTrendsSrc, statsViewSrc]) {
      // 遗留的无参 resize：会被 zrender 的 init 尺寸锁死
      expect(src).not.toMatch(/\.resize\(\)/);
    }
  });

  it('init 的宽高改走 chartBox，不再手写 el.clientWidth || 兜底', () => {
    for (const src of [extraChartsSrc, modelTrendsSrc]) {
      expect(src).not.toMatch(/init\(el, undefined, \{ width:/);
    }
  });
});
