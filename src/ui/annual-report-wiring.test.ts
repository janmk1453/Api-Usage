import { describe, expect, it } from 'vitest';
import {
  childParentOf,
  isChildView,
  isSettingsChild,
  resolveTabTap,
  tabOfView,
  viewTitle,
} from './nav-model';
import panelCode from './panel.ts?raw';
import overviewCode from './overview.ts?raw';
import annualCode from './annual-report.ts?raw';
import cssCode from '../../style.css?raw';

/**
 * 年度报告是「无导航项的二级阅读层」：入口只在概览横幅，返回回概览。
 * 这里锁定导航模型行为，并守住面板 / 概览 / 样式里的接入点不被误删。
 */
describe('年度报告视图接入', () => {
  it('注册为挂在概览下的二级视图，不进入设置子页', () => {
    expect(isChildView('annual')).toBe(true);
    expect(isSettingsChild('annual')).toBe(false);
    expect(childParentOf('annual')).toBe('overview');
    expect(viewTitle('annual')).toBe('年度报告');
  });

  it('底栏归属概览，重复点当前 tab 回父级根页', () => {
    expect(tabOfView('annual', (v) => v)).toBe('overview');
    expect(resolveTabTap('overview', 'annual', true, 'overview')).toBe('pop-root');
    expect(resolveTabTap('stats', 'annual', true, 'overview')).toBe('switch');
  });

  it('面板模板挂载年度报告根节点与概览横幅 host', () => {
    expect(panelCode).toContain('id="aus-annual-root"');
    expect(panelCode).toContain('data-view="annual"');
    expect(panelCode).toContain('id="aus-annual-banner"');
    expect(panelCode).toContain('renderAnnualReportView()');
    expect(panelCode).toContain('initAnnualReportView(');
    expect(panelCode).toContain('resetAnnualReport()');
  });

  it('年度报告层挂在面板直属层级，位于底栏之后，不在 #aus-main 内', () => {
    const annualPos = panelCode.indexOf('data-view="annual"');
    const bottomNavPos = panelCode.indexOf('id="aus-bottom-nav"');
    const mainPos = panelCode.indexOf('id="aus-main"');
    expect(annualPos).toBeGreaterThan(bottomNavPos);
    expect(mainPos).toBeGreaterThan(0);
    expect(panelCode.indexOf('class="aus-ar-view"')).toBeGreaterThan(0);
  });

  it('全屏阅读层具备滑动轨道、每页大图形、首次引导与键盘翻页', () => {
    expect(annualCode).toContain('aus-ar-slide');
    expect(annualCode).toContain('aus-ar-track');
    expect(annualCode).toContain('aus-ar-glyph');
    expect(annualCode).toContain('aus-ar-hint');
    expect(annualCode).toContain('aus-ar-dots');
    expect(annualCode).toContain('pointerdown');
    expect(annualCode).toContain('ArrowRight');
    expect(annualCode).toContain('ArrowLeft');
    expect(annualCode).toContain('applyPage');
    expect(annualCode).toContain('PAGE_GLYPHS');
    expect(annualCode).toContain('aus-ar-persona-keyword');
    expect(annualCode).toContain('aus-ar-ending-stats');
  });

  it('数字里的 token 文本不进入 HTML 属性，标签小字样式只作用于直接子元素', () => {
    expect(annualCode).toContain('fmtTokensText(m.tokens)');
    expect(annualCode).not.toContain('${fmtTokens(m.tokens)} tokens">');
    expect(cssCode).toContain('#aus-panel .aus-ar-ending-stat > span');
    expect(cssCode).toContain('#aus-panel .aus-ar-stat > span');
    expect(cssCode).toContain('#aus-panel .aus-ar-cover-stats > div > span');
  });

  it('概览渲染时刷新横幅，样式覆盖两套窄屏断点', () => {
    expect(overviewCode).toContain('renderAnnualBanner(');
    expect(cssCode).toContain('.aus-ar-banner');
    expect(cssCode).toContain('.aus-ar-hour-chart');
    expect(cssCode).toContain('.aus-ar-stage');
    expect(cssCode).toContain('.aus-ar-slide');
    expect(cssCode).toContain('.aus-ar-track');
    expect(cssCode).toContain('.aus-ar-glyph');
    expect(cssCode).toContain('.aus-ar-hint');
    expect(cssCode).toContain('prefers-reduced-motion');
    const narrowBlocks = cssCode.split('@media (max-width:760px)');
    expect(narrowBlocks.length).toBeGreaterThan(1);
    expect(narrowBlocks[narrowBlocks.length - 1]).toContain('#aus-panel .aus-ar');
    const containerBlocks = cssCode.split('@container ausbody (max-width:760px)');
    expect(containerBlocks[containerBlocks.length - 1]).toContain('#aus-panel .aus-ar');
  });
});
