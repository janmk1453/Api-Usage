import { describe, it, expect } from 'vitest';
// 历史卡标题的布局由模板与样式表共同成立，完整渲染依赖面板宿主环境，沿用本目录的源码契约测试写法。
import panelSrc from './panel.ts?raw';
import cssSrc from '../../style.css?raw';

function blockOf(src: string, selector: string): string {
  const start = src.indexOf(selector);
  if (start < 0) return '';
  const open = src.indexOf('{', start);
  const close = open < 0 ? -1 : src.indexOf('}', open);
  return open < 0 || close < 0 ? '' : src.slice(open + 1, close);
}

describe('历史记录卡片标题：长模型名不再挤掉时间', () => {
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

  it('模型名可以收缩并省略，时间不参与收缩且不换行', () => {
    const model = blockOf(cssSrc, '.aus-history-card-model {');
    expect(model).toContain('min-width: 0');
    expect(model).toContain('overflow: hidden');
    expect(model).toContain('text-overflow: ellipsis');
    expect(model).toContain('white-space: nowrap');
    const time = blockOf(cssSrc, '.aus-history-card-time {');
    expect(time).toContain('flex-shrink: 0');
    expect(time).toContain('white-space: nowrap');
  });

  it('窄屏标题独占一行时模型名换行显示全名，时间仍留在标题行（视口与容器两套断点同步）', () => {
    const modelRule = '.aus-history-card-model { white-space: normal !important; overflow: visible !important; text-overflow: clip !important; overflow-wrap: anywhere !important; }';
    const start = cssSrc.indexOf('.aus-history-card-title { white-space: normal !important;');
    expect(start).toBeGreaterThan(-1);
    const narrow = cssSrc.slice(start, start + 600);
    expect(narrow).toContain(modelRule);
    const containerStart = cssSrc.indexOf('@container ausbody (max-width: 760px) {\n  .aus-history-card-head');
    expect(containerStart).toBeGreaterThan(-1);
    const container = cssSrc.slice(containerStart, containerStart + 900);
    expect(container).toContain(modelRule);
  });

  it('详情抽屉压缩列表时模型名同样可换行，时间继续独立占位', () => {
    const compact = blockOf(cssSrc, '#aus-content-body.has-history-detail .aus-history-card-model');
    expect(compact).toContain('white-space: normal');
    expect(compact).toContain('overflow: visible');
    expect(compact).toContain('overflow-wrap: anywhere');
  });
});
