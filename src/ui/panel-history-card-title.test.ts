import { describe, it, expect } from 'vitest';
// 历史卡标题的布局由模板与样式表共同成立，完整渲染依赖面板宿主环境，沿用本目录的源码契约测试写法。
import panelSrc from './panel.ts?raw';
import fitSrc from './history-card-model-fit.ts?raw';
import cssSrc from '../../style.css?raw';

function blockOf(src: string, selector: string): string {
  const start = src.indexOf(selector);
  if (start < 0) return '';
  const open = src.indexOf('{', start);
  const close = open < 0 ? -1 : src.indexOf('}', open);
  return open < 0 || close < 0 ? '' : src.slice(open + 1, close);
}

/** 所有选择器里点名了模型名的 CSS 规则（含窄屏 @media / @container 与详情压缩态）。 */
function modelRuleBlocks(src: string): string[] {
  const out: string[] = [];
  const rule = /([^{}]+)\{([^{}]*)\}/g;
  let match: RegExpExecArray | null;
  while ((match = rule.exec(src))) {
    if (match[1].includes('.aus-history-card-model')) out.push(match[2]);
  }
  return out;
}

describe('历史记录卡片标题：模型名单行、中间省略、不挤掉时间', () => {
  it('模型名与时间是标题里的两个独立子项，不再共用省略容器', () => {
    const start = panelSrc.indexOf('class="aus-history-card-title"');
    const end = panelSrc.indexOf('class="aus-history-card-actions"');
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const title = panelSrc.slice(start, end);
    expect(title).toContain('<span class="aus-history-card-model" title="${esc(h.model)}">${esc(h.model)}</span>');
    expect(title).toContain('<span class="aus-history-card-time">· ${esc(localTimeHM(h.timestamp))}</span>');
    expect(title).not.toContain('${esc(h.model)} · ${esc(localTimeHM(h.timestamp))}');
  });

  it('模型名基础样式固定单行且可收缩，时间不参与收缩且不换行', () => {
    const model = blockOf(cssSrc, '.aus-history-card-model {');
    expect(model).toContain('min-width: 0');
    expect(model).toContain('overflow: hidden');
    expect(model).toContain('white-space: nowrap');
    const time = blockOf(cssSrc, '.aus-history-card-time {');
    expect(time).toContain('flex-shrink: 0');
    expect(time).toContain('white-space: nowrap');
  });

  it('窄屏（视口与容器两套断点）和详情抽屉压缩时都不再把模型名放成多行', () => {
    const blocks = modelRuleBlocks(cssSrc);
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      expect(block).not.toMatch(/white-space\s*:\s*normal/);
      expect(block).not.toMatch(/overflow-wrap\s*:\s*anywhere/);
    }
    // 外层标题行可以随卡片宽度重排/改 overflow，但模型名自己的 white-space 必须始终是 nowrap
    expect(cssSrc).not.toContain('.aus-history-card-model { white-space: normal');
  });

  it('历史列表渲染后会按实测宽度做中间省略，并监听宿主宽度变化', () => {
    expect(fitSrc).toContain("querySelectorAll('.aus-history-card-model')");
    expect(fitSrc).toContain('middleEllipsis(full, budget, measure)');
    expect(fitSrc).toContain('ResizeObserver');
    expect(fitSrc).toContain("model.getAttribute('title')");
    const start = panelSrc.indexOf('function renderHistoryInner');
    expect(start).toBeGreaterThan(-1);
    const render = panelSrc.slice(start, panelSrc.indexOf('function renderColdReadWarn', start));
    const htmlAt = render.indexOf("}).join('') + pagerBottom;");
    const bindAt = render.indexOf('bindHistoryCardModelFit(doc)');
    expect(htmlAt).toBeGreaterThan(-1);
    expect(bindAt).toBeGreaterThan(htmlAt);
    const resetAt = panelSrc.indexOf('export function resetPanelState()');
    expect(panelSrc.slice(resetAt, resetAt + 600)).toContain('disposeHistoryCardModelFit()');
  });
});