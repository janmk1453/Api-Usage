/**
 * 页面切换与历史页加载的性能结构守卫：
 * 1. refreshUI 只重画当前页，不再连带重建隐藏的历史列表与 ECharts；
 * 2. 历史全量缓存命中时同步返回，切回历史页不重复读库、不二次重绘；
 * 3. 筛选下拉先存状态、点开才写选项；详情面板点开才从记录构建；
 * 4. 模型名拟合并入下一帧，写完 innerHTML 后不再同步强制布局。
 *
 * 这些行为都依赖完整面板 DOM 与 IndexedDB 时序，沿本目录惯例用源码契约守住关键入口。
 */
import { describe, it, expect } from 'vitest';
import panelSrc from './panel.ts?raw';
import fitSrc from './history-card-model-fit.ts?raw';

function between(src: string, startMarker: string, endMarker: string): string {
  const start = src.indexOf(startMarker);
  expect(start, '缺少起点标记：' + startMarker).toBeGreaterThan(-1);
  const end = src.indexOf(endMarker, start + startMarker.length);
  expect(end, '缺少终点标记：' + endMarker).toBeGreaterThan(start);
  return src.slice(start, end);
}

describe('切页只渲染目标页', () => {
  it('refreshUI 只更新公共头部并分发给当前页，不直接重画隐藏页', () => {
    const refresh = between(panelSrc, 'export function refreshUI() {', '/**\n * 主题切换后的整体重绘');
    expect(refresh).toContain('renderAppView(doc, currentView);');
    for (const hiddenCall of ['renderHistory(doc, s)', 'renderOverview()', 'renderStatsView()', 'renderForecastView()', 'renderWalletView()']) {
      expect(refresh, 'refreshUI 不应再直接调用 ' + hiddenCall).not.toContain(hiddenCall);
    }
  });

  it('renderAppView 仍覆盖所有动态视图，切换目标页时不会漏渲染', () => {
    const dispatch = between(panelSrc, 'function renderAppView(doc: Document, view: AppView): void {', 'export function refreshUI() {');
    for (const view of ['overview', 'stats', 'forecast', 'wallet', 'history', 'chat-manage', 'model-manage', 'tap', 'log', 'about']) {
      expect(dispatch).toContain(`view === '${view}'`);
    }
  });
});

describe('切回历史页复用缓存且只渲染一次', () => {
  const renderHistory = between(panelSrc, 'function renderHistory(doc: Document, s: any) {', '// 顶栏毛玻璃');

  it('首次打开先用 v2 同步轻量全量快照，旧库才回退异步补全', () => {
    const peek = renderHistory.indexOf('const snapshot = repository.peekAllHistoryLite();');
    const syncRender = renderHistory.indexOf('renderHistoryInner(doc, filteredHistoryForDisplay(fullForRender));');
    const asyncRead = renderHistory.indexOf('await repository.getAllHistoryLite()');
    expect(peek).toBeGreaterThan(-1);
    expect(syncRender).toBeGreaterThan(peek);
    expect(asyncRead).toBeGreaterThan(syncRender);
    expect(renderHistory.slice(peek, syncRender)).toContain('full = snapshot.filter((h: any) => h.chatId === curChatId);');
  });

  it('同步渲染完若用的就是全量缓存，立即返回、不重新读库', () => {
    const syncRender = renderHistory.indexOf('renderHistoryInner(doc, filteredHistoryForDisplay(fullForRender));');
    const cacheReturn = renderHistory.indexOf('if (historyFullCache !== null && fullForRender === historyFullCache) return;');
    const asyncRead = renderHistory.indexOf('await repository.getAllHistoryLite()');
    expect(syncRender).toBeGreaterThan(-1);
    expect(cacheReturn).toBeGreaterThan(syncRender);
    expect(asyncRead).toBeGreaterThan(cacheReturn);
  });

  it('异步全量返回先校验代际，离开历史页或面板不可见时只更新缓存', () => {
    const asyncPart = renderHistory.slice(renderHistory.indexOf('await repository.getAllHistoryLite()'));
    const guardAt = asyncPart.indexOf('if (loadSeq !== historyLoadSeq) return;');
    const cacheAt = asyncPart.indexOf('historyFullCache = full;');
    expect(guardAt).toBeGreaterThan(-1);
    expect(cacheAt).toBeGreaterThan(guardAt);
    const afterCache = asyncPart.slice(cacheAt, asyncPart.indexOf('} catch {', cacheAt));
    expect(afterCache).toContain("const pn = doc.getElementById('aus-panel') as HTMLElement | null;");
    expect(afterCache).toContain("if (currentView === 'history' && pn && pn.style.display !== 'none') {");
    expect(afterCache).toContain('keepMainScrollPosition(doc, () => {');
    expect(afterCache).toContain('renderHistoryInner(doc, filteredHistoryForDisplay(full));');
  });
});

describe('历史筛选下拉与详情面板按需构建', () => {
  it('筛选渲染只更新标签与菜单状态，不再逐个写五个隐藏浮层的选项', () => {
    const filters = between(panelSrc, 'function renderHistoryFilters(history: any[]) {', 'function filteredHistoryForDisplay');
    expect(filters).not.toContain('renderHistoryFilterDropdown(');
    expect(filters).toContain("if (dropdown.style.display === 'block') paintHistoryFilterDropdown(kind);");
    expect(filters).toContain("else dropdown.innerHTML = '';");
    const bind = between(panelSrc, 'function bindHistoryFilters(doc: Document) {', 'let activeHistoryDetailTs');
    expect(bind).toContain('renderHistoryFilters(historyFilterBase);');
    expect(bind).toContain('paintHistoryFilterDropdown(kind);');
  });

  it('筛选项索引按全量数组身份复用，换接入时密钥选项按接入缓存', () => {
    const indexFn = between(panelSrc, 'function historyFilterIndexFor(history: any[]): HistoryFilterIndex {', '/** 把某一维的选项真正写进浮层');
    expect(indexFn).toContain('historyFilterIndexCache && historyFilterIndexCache.base === history');
    expect(indexFn).toContain('credentialsByEndpoint: new Map<string, HistoryFilterOption[]>(),');
    expect(panelSrc).toContain('let credentials = index.credentialsByEndpoint.get(historyFilters.endpoint);');
    expect(panelSrc).toContain('index.credentialsByEndpoint.set(historyFilters.endpoint, credentials);');
  });

  it('列表模板不再内嵌详情面板，点开入口才按记录插入并绑定 Tab / 加宽', () => {
    const helper = between(panelSrc, 'function historyDetailPanelHTML(h: any): string {', '/** 当前已渲染列表的轻量记录索引');
    expect(helper).toContain('<div class="aus-detail-panel" data-detail="${h.timestamp}" style="display:none;">');
    expect(helper).toContain('<button class="aus-tab-btn" data-tab="diff"');
    const render = between(panelSrc, 'function renderHistoryInner(doc: Document, fullHist: any[]) {', '/**\n * 冷库读取失败告警条');
    expect(render).not.toContain('class="aus-detail-panel"');
    expect(render).not.toContain('<button class="aus-tab-btn"');
    expect(render).toContain('historyRenderedEntries.set(String(h.timestamp), h);');
    expect(render).toContain("const panel = ensureHistoryDetailPanel(doc, ts || '');");
    const ensure = between(panelSrc, 'function ensureHistoryDetailPanel(doc: Document, ts: string): HTMLElement | null {', 'function renderHistoryInner');
    expect(ensure).toContain("card.insertAdjacentHTML('beforeend', historyDetailPanelHTML(entry));");
    expect(ensure).toContain('bindHistoryDetailPanel(doc, panel);');
  });
});

describe('历史卡模型名拟合不阻塞渲染任务', () => {
  it('刚写完列表只登记下一帧拟合，不在同一个任务里同步量全部卡片', () => {
    const bind = between(fitSrc, 'export function bindHistoryCardModelFit(doc: Document): void {', '/** 扩展卸载/重载时解除观察与待执行帧');
    expect(bind).toContain('scheduleHistoryCardModelFit(doc);');
    expect(bind).not.toContain('fitHistoryCardModelNames(doc);');
  });
});
