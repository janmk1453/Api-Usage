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
import tavernWordsCode from '../data/tavern-words.ts?raw';
import tavernYearCode from '../data/tavern-year.ts?raw';
import shareUiCode from './annual-share.ts?raw';
import shareDataCode from '../data/annual-share.ts?raw';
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
    expect(annualCode).toContain('aus-ar-cover-range');
    expect(annualCode).toContain('isAnnualBannerOpen(year)');
    expect(annualCode).toContain('data-annual-action="share">生成分享卡');
  });

  it('数字里的 token 文本不进入 HTML 属性，标签小字样式只作用于直接子元素', () => {
    expect(annualCode).toContain('fmtTokensText(m.tokens)');
    expect(annualCode).not.toContain('${fmtTokens(m.tokens)} tokens">');
    expect(cssCode).toContain('#aus-panel .aus-ar-ending-stat > span');
    expect(cssCode).toContain('#aus-panel .aus-ar-stat > span');
    expect(cssCode).toContain('#aus-panel .aus-ar-cover-stats > div > span');
    expect(cssCode).toContain('.aus-ar-cover-range');
    expect(cssCode).toContain('#aus-annual-banner { margin-bottom');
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

  it('热词、世界线重选、角色内心戏与年度成就共用一份本机酒馆年度数据，只读不落盘，页数与样式顺延', () => {
    expect(annualCode).toContain('renderWordsPage');
    expect(annualCode).toContain('renderSwipesPage');
    expect(annualCode).toContain('renderCharsPage');
    expect(annualCode).toContain('renderBadgesPage');
    expect(annualCode).toContain('loadTavernYear');
    expect(annualCode).not.toContain('loadAnnualWords');
    expect(annualCode).toContain('TOTAL_PAGES = 16');
    expect(annualCode).toContain('WORDS_SLIDE_INDEX = 10');
    expect(annualCode).toContain('SWIPES_SLIDE_INDEX = 11');
    expect(annualCode).toContain('CHARS_SLIDE_INDEX = 12');
    expect(annualCode).toContain('BADGES_SLIDE_INDEX = 14');
    expect(annualCode).toContain('13 · 年度人格');
    expect(cssCode).toContain('.aus-ar-word-cloud');
    expect(cssCode).toContain('.aus-ar-word-t0');
    expect(cssCode).toContain('.aus-ar-heatmap');
    expect(cssCode).toContain('.aus-ar-badge-grid');
    expect(cssCode).toContain('.aus-ar-quote');
    expect(cssCode).toContain('.aus-ar-bignum');
    expect(cssCode).toContain('#aus-panel .aus-ar-slide[data-ar-slide="15"]');
    expect(cssCode).not.toContain('#aus-panel .aus-ar-slide[data-ar-slide="12"] { justify-content: center; }');
    expect(tavernWordsCode).toContain('/api/characters/chats');
    expect(tavernWordsCode).toContain('/api/chats/get');
    expect(tavernWordsCode).not.toContain('localStorage');
    expect(tavernWordsCode).not.toContain('indexedDB');
    expect(tavernYearCode).toContain('loadTavernYear');
    expect(tavernYearCode).not.toContain('localStorage');
    expect(tavernYearCode).not.toContain('indexedDB');
  });

  it('分享卡按发布版式的自定义面板出图，不联网、不落盘', () => {
    expect(annualCode).toContain('data-annual-action="share"');
    expect(annualCode).toContain('openAnnualShare(');
    expect(annualCode).toContain('syncAnnualShareSource(');
    expect(annualCode).toContain('isAnnualShareOpen()');
    expect(panelCode).toContain('id="aus-annual-share"');
    expect(panelCode).toContain('aus-share-layer');
    expect(cssCode).toContain('.aus-share-layer');
    expect(cssCode).toContain('.aus-sh-tile');
    expect(cssCode).toContain('.aus-sh-switch');
    expect(cssCode).toContain('.aus-sh-tagcheck');
    expect(shareUiCode).toContain('paintPreview');
    expect(shareUiCode).toContain('toBlob');
    expect(shareUiCode).toContain('data-share-block');
    expect(shareUiCode).toContain('data-share-stat');
    expect(shareUiCode).toContain('data-share-template');
    expect(shareUiCode).toContain('data-share-text');
    expect(shareUiCode).toContain('data-share-word');
    expect(shareUiCode).toContain('data-share-badge');
    expect(shareUiCode).not.toContain('fetch(');
    expect(shareUiCode).not.toContain('localStorage');
    expect(shareUiCode).not.toContain('indexedDB');
    expect(shareDataCode).toContain('normalizeShareConfig');
    expect(shareDataCode).toContain('shareCardModel');
    expect(shareDataCode).toContain('SHARE_STAT_IDS');
    expect(shareDataCode).not.toContain('fetch(');
    expect(shareDataCode).not.toContain('localStorage');
    expect(shareDataCode).not.toContain('indexedDB');
  });
});
