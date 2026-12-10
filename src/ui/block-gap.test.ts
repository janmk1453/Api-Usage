/**
 * 卡片块间距契约：概览 / 统计页的块间距只有一个来源 --aus-block-gap。
 *
 * 2026-12-10 用户反馈（概览截图，手机）：卡片之间的上下距离不一致。
 * 实物是四小块网格 gap 在窄屏被写成 8px（≤480）、10px（≤760），而卡片之间是内联 margin-top:12px，
 * 同一屏里两个间距，肉眼看得出错位。现在两张页面的卡片 margin、网格 gap 全部取 var(--aus-block-gap)，
 * 窄屏只在断点里改这个变量的值（10px / 8px），两套断点（容器查询 + 媒体查询）必须成对。
 * 谁再给 #aus-overview-four / #aus-stats-four / #aus-stats-three 单独写 gap，这条测试就红。
 */
import { describe, it, expect } from 'vitest';
import cssSrc from '../../style.css?raw';
import panelSrc from './panel.ts?raw';
import settingsSrc from './settings.ts?raw';

const panelCode = panelSrc.replace(/\/\*[\s\S]*?\*\//g, '');
const settingsCode = settingsSrc.replace(/\/\*[\s\S]*?\*\//g, '');

/** 截出某个视图的模板片段 */
function viewOf(startMark: string, endMark: string): string {
  const from = panelCode.indexOf(startMark);
  const to = panelCode.indexOf(endMark, from + 1);
  expect(from).toBeGreaterThan(-1);
  expect(to).toBeGreaterThan(from);
  return panelCode.slice(from, to);
}

describe('块间距只有一个来源', () => {
  it('根变量给出桌面基准 12px', () => {
    expect(cssSrc).toMatch(/--aus-block-gap:\s*12px;/);
  });

  it('概览页的卡片与四小块都取变量，不再写死 12px', () => {
    const view = viewOf('<div data-view="overview">', '<div data-view="stats"');
    const used = view.match(/var\(--aus-block-gap, 12px\)/g) ?? [];
    // 余额行 gap、历史/花费行 gap+margin、四小块 gap+margin、热力图 margin、按对话统计 margin
    expect(used.length).toBeGreaterThanOrEqual(7);
    expect(view).not.toContain('margin-top:12px');
    expect(view).not.toContain('gap:12px');
  });

  it('统计页的卡片与四小块都取变量，不再写死 12px', () => {
    const view = viewOf('<div data-view="stats"', '<div data-view="history"');
    const used = view.match(/var\(--aus-block-gap, 12px\)/g) ?? [];
    // 三块行 gap、四小块 gap+margin、模型汇总 margin、自定义图表 margin、两张网格各自 gap+margin
    expect(used.length).toBeGreaterThanOrEqual(9);
    expect(view).not.toContain('margin-top:12px');
    expect(view).not.toContain('gap:12px');
  });

  it('四小块自身不再声明 gap（列数之外的东西一律交给变量）', () => {
    for (const sel of ['#aus-overview-four', '#aus-stats-four', '#aus-stats-three']) {
      const bodies = cssSrc.match(new RegExp(sel + '\\s*\\{[^}]*\\}', 'g')) ?? [];
      expect(bodies.length).toBeGreaterThan(0);
      for (const body of bodies) expect(body).not.toMatch(/gap:\s/);
    }
  });

  it('窄屏把变量收紧：容器查询与媒体查询各一套 10px / 8px', () => {
    expect(cssSrc.match(/#aus-panel \{ --aus-block-gap: 10px; \}/g)?.length ?? 0).toBe(2);
    expect(cssSrc.match(/#aus-panel \{ --aus-block-gap: 8px; \}/g)?.length ?? 0).toBe(2);
  });

  it('设置页：卡片堆叠、二级入口与关于页同样取变量', () => {
    // 设置卡列表（settings.ts 渲染入口）
    expect(settingsCode).toContain('display:grid;gap:var(--aus-block-gap, 12px);');
    expect(settingsCode).not.toMatch(/display:grid;gap:12px/);
    // 二级入口列表（窄屏）与关于页卡片列表
    expect(panelCode).toContain('grid-template-columns:1fr;gap:var(--aus-block-gap, 12px);margin-bottom:var(--aus-block-gap, 12px);');
    const aboutStart = panelCode.indexOf('<div data-view="about"');
    expect(aboutStart).toBeGreaterThan(-1);
    const about = panelCode.slice(aboutStart, aboutStart + 4000);
    expect(about).toContain('display:grid;gap:var(--aus-block-gap, 12px);');
    expect(about).not.toMatch(/display:grid;gap:12px/);
  });

  it('工具栏与卡片之间也用同一个变量', () => {
    const statsToolbar = panelCode.indexOf('id="aus-stats-filter-reset"');
    expect(statsToolbar).toBeGreaterThan(-1);
    expect(panelCode).toContain('id="aus-history-filter-host" style="display:flex;align-items:center;gap:8px;margin-bottom:var(--aus-block-gap, 12px);');
  });
});
