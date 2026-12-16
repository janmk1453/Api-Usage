import { afterEach, describe, expect, it } from 'vitest';
import { bindHistoryCardModelFit, disposeHistoryCardModelFit, fitHistoryCardModelNames } from './history-card-model-fit';

afterEach(() => { disposeHistoryCardModelFit(); });

/**
 * 用最小 fake DOM 跑真实的模型名拟合流程：
 * - fake 布局以 epoch 模拟「写 DOM 变脏 → 下一次读宽才排版」，统计整轮触发了几次排版；
 * - Canvas measureText 与实际排版可故意使用不同字宽，用来验证回读溢出后的收窄校正。
 *
 * 不引入 jsdom：仓库测试环境是 node，这里只实现 fitHistoryCardModelNames 真正用到的节点字段。
 */
type WorldOptions = {
  canvas?: boolean;
  canvasCharWidth?: number;
  realCharWidth?: number;
  names?: string[];
  rowWidth?: number;
  sideWidth?: number;
  gap?: number;
};

const LONG_NAME = 'deepseek-ai/DeepSeek-V3.2-Exp-preview-reasoning-0915';

function createWorld(opts: WorldOptions = {}) {
  const canvasEnabled = opts.canvas !== false;
  const canvasCharWidth = opts.canvasCharWidth ?? 10;
  const realCharWidth = opts.realCharWidth ?? 10;
  const names = opts.names ?? [LONG_NAME, 'gpt-4o'];
  let rowWidth = opts.rowWidth ?? 300;
  const sideWidth = opts.sideWidth ?? 80;
  const gap = opts.gap ?? 6;
  const availableNow = () => rowWidth - sideWidth - gap;
  let epoch = 0;
  let laidOutEpoch = -1;
  const stats = { layouts: 0, canvasCreates: 0, canvasMeasureCalls: 0, spansCreated: 0, fontsSeen: [] as string[] };
  const touch = () => { epoch++; };
  const ensureLayout = () => {
    if (laidOutEpoch === epoch) return;
    laidOutEpoch = epoch;
    stats.layouts++;
  };
  const textWidth = (text: string, charWidth: number) => Array.from(String(text)).length * charWidth;
  const styles = new WeakMap<object, any>();
  const ctx: any = canvasEnabled ? {
    font: '10px sans-serif',
    letterSpacing: '0px',
    wordSpacing: '0px',
    measureText(text: string) {
      stats.canvasMeasureCalls++;
      stats.fontsSeen.push(ctx.font + '|' + ctx.letterSpacing);
      return { width: textWidth(text, canvasCharWidth) };
    },
  } : null;
  const models: any[] = [];
  const rows: any[] = [];
  for (const full of names) {
    let text = full;
    const model: any = {
      isConnected: true,
      parentElement: null,
      getAttribute(name: string) { return name === 'title' ? full : null; },
      get textContent() { return text; },
      set textContent(next: any) { text = String(next); touch(); },
      get scrollWidth() { ensureLayout(); return textWidth(text, realCharWidth); },
      get clientWidth() { ensureLayout(); return Math.min(availableNow(), textWidth(text, realCharWidth)); },
      getBoundingClientRect() { ensureLayout(); return { width: Math.min(availableNow(), textWidth(text, realCharWidth)) }; },
    };
    const side: any = { getBoundingClientRect() { ensureLayout(); return { width: sideWidth }; } };
    const row: any = {
      children: [model, side],
      get clientWidth() { ensureLayout(); return rowWidth; },
      appendChild(child: any) { row.children.push(child); child.parent = row; return child; },
      removeChild(child: any) {
        const at = row.children.indexOf(child);
        if (at >= 0) row.children.splice(at, 1);
        child.parent = null;
        return child;
      },
    };
    model.parentElement = row;
    rows.push(row);
    models.push(model);
    styles.set(row, { display: 'flex', visibility: 'visible', paddingLeft: '0px', paddingRight: '0px', columnGap: gap + 'px', gap: gap + 'px' });
    styles.set(side, { display: 'block', visibility: 'visible' });
    styles.set(model, {
      display: 'block', visibility: 'visible', fontStyle: 'normal', fontWeight: '600', fontSize: '14px',
      fontFamily: '"Segoe UI", sans-serif', letterSpacing: 'normal', wordSpacing: 'normal',
    });
  }
  const host = { get clientWidth() { ensureLayout(); return rowWidth; } };
  const doc: any = {
    defaultView: { getComputedStyle(el: any) { return styles.get(el) || {}; } },
    getElementById(id: string) { return id === 'aus-history' ? host : null; },
    querySelectorAll(sel: string) { return sel === '.aus-history-card-model' ? models : []; },
    createElement(tag: string) {
      if (tag === 'canvas') {
        stats.canvasCreates++;
        if (!canvasEnabled) return { getContext: () => null };
        return { getContext: (kind: string) => kind === '2d' ? ctx : null };
      }
      if (tag === 'span') {
        stats.spansCreated++;
        let probeText = '';
        const probe: any = {
          style: { cssText: '' },
          parent: null,
          setAttribute() {},
          get textContent() { return probeText; },
          set textContent(next: any) { probeText = String(next); touch(); },
          getBoundingClientRect() { ensureLayout(); return { width: textWidth(probeText, realCharWidth) }; },
          remove() { if (probe.parent) probe.parent.removeChild(probe); },
        };
        return probe;
      }
      return {};
    },
  };
  return { doc, models, rows, stats, get availableWidth() { return availableNow(); }, setRowWidth(next: number) { rowWidth = next; } };
}

describe('历史卡模型名拟合：批量测量，不再逐卡触发排版', () => {
  it('窄卡保留首尾并中间省略，短名原样保留，只创建一只 Canvas、不挂 DOM 探针', () => {
    const world = createWorld();
    fitHistoryCardModelNames(world.doc);
    const long = world.models[0];
    const short = world.models[1];
    const shown = String(long.textContent);
    expect(long.getAttribute('title')).toBe(LONG_NAME);
    expect(shown.includes('…')).toBe(true);
    expect(shown[0]).toBe(LONG_NAME[0]);
    expect(shown[shown.length - 1]).toBe(LONG_NAME[LONG_NAME.length - 1]);
    expect(shown).not.toBe(LONG_NAME);
    expect(Array.from(shown).length * 10).toBeLessThanOrEqual(world.availableWidth - 1);
    expect(short.textContent).toBe('gpt-4o');
    expect(world.stats.spansCreated).toBe(0);
    expect(world.stats.canvasCreates).toBe(1);
    expect(world.stats.canvasMeasureCalls).toBeGreaterThan(0);
    expect(world.stats.fontsSeen[0]).toContain('600 14px');
    expect(world.stats.fontsSeen[0]).toContain('"Segoe UI"');
    // 读一遍布局 + 写完文本后统一回读一次；旧实现每张卡改探针文本都要重新排版。
    expect(world.stats.layouts).toBeLessThanOrEqual(2);
  });

  it('Canvas 估窄、真实字体更宽时按实际溢出收窄预算并最终不溢出', () => {
    const world = createWorld({ canvasCharWidth: 8, realCharWidth: 10 });
    fitHistoryCardModelNames(world.doc);
    const model = world.models[0];
    const shown = String(model.textContent);
    expect(shown.includes('…')).toBe(true);
    expect(shown[0]).toBe(LONG_NAME[0]);
    expect(Array.from(shown).length * 10).toBeLessThanOrEqual(world.availableWidth);
    expect(model.scrollWidth).toBeLessThanOrEqual(model.clientWidth);
    expect(world.stats.layouts).toBeGreaterThanOrEqual(3);
    expect(world.stats.layouts).toBeLessThanOrEqual(5);
    expect(world.stats.spansCreated).toBe(0);
  });

  it('拿不到 Canvas 2D 时退回探针测量，仍完成中间省略且探针用完即移除', () => {
    const world = createWorld({ canvas: false, names: [LONG_NAME] });
    fitHistoryCardModelNames(world.doc);
    const model = world.models[0];
    const shown = String(model.textContent);
    expect(shown.includes('…')).toBe(true);
    expect(shown[0]).toBe(LONG_NAME[0]);
    expect(shown[shown.length - 1]).toBe(LONG_NAME[LONG_NAME.length - 1]);
    expect(model.scrollWidth).toBeLessThanOrEqual(model.clientWidth);
    expect(world.stats.spansCreated).toBeGreaterThan(0);
    expect(world.rows[0].children).toHaveLength(2);
  });

  it('bind 延到下一帧；ResizeObserver 宽度没变的通知不重复排队，宽度变化才重拟合', () => {
    const world = createWorld();
    const frames: Array<() => void> = [];
    const view = world.doc.defaultView;
    view.requestAnimationFrame = (fn: () => void) => { frames.push(fn); return frames.length; };
    view.cancelAnimationFrame = () => {};
    let notify: () => void = () => {};
    view.ResizeObserver = class {
      constructor(cb: () => void) { notify = cb; }
      observe() {}
      disconnect() { notify = () => {}; }
    };
    bindHistoryCardModelFit(world.doc);
    expect(frames).toHaveLength(1);
    expect(world.stats.layouts).toBe(0);
    frames.shift()!();
    expect(world.stats.layouts).toBe(2);
    expect(frames).toHaveLength(0);
    notify();
    expect(frames).toHaveLength(0);
    world.setRowWidth(240);
    notify();
    expect(frames).toHaveLength(1);
    const measuresBefore = world.stats.canvasMeasureCalls;
    frames.shift()!();
    expect(world.stats.canvasMeasureCalls).toBeGreaterThan(measuresBefore);
    expect(Array.from(String(world.models[0].textContent)).length * 10).toBeLessThanOrEqual(world.availableWidth);
  });
});
