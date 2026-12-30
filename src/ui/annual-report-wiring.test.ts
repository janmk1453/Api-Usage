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

  it('概览渲染时刷新横幅，样式覆盖两套窄屏断点', () => {
    expect(overviewCode).toContain('renderAnnualBanner(');
    expect(cssCode).toContain('.aus-ar-banner');
    expect(cssCode).toContain('.aus-ar-hour-chart');
    const narrowBlocks = cssCode.split('@media (max-width:760px)');
    expect(narrowBlocks.length).toBeGreaterThan(1);
    expect(narrowBlocks[narrowBlocks.length - 1]).toContain('#aus-panel .aus-ar');
    const containerBlocks = cssCode.split('@container ausbody (max-width:760px)');
    expect(containerBlocks[containerBlocks.length - 1]).toContain('#aus-panel .aus-ar');
  });
});
