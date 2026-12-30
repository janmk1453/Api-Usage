import { APP_VERSION, BUILD_NO } from '../constants/version';
import { MAX_HISTORY } from '../constants/pricing';
import { state, getSelectedSave, getHistoryForDisplay, getCurrentChatIdForStore } from '../store/index';
import { esc, localDay, localTimeHM } from '../utils/date';
import { isTruncatedOf } from '../utils/finish';
import { saveHot, getColdReadFailure, clearColdReadFailure } from '../store/persistence';
import { queryBalance } from '../services/balance';
import { bindImportExport } from '../services/import-export';
import { renderSettings } from './settings';
import { bindHistoryCompare, renderCompareTab } from './compare';
import { renderOverview } from './overview';
import { icon } from './icons';
import {
  MOBILE_TABS,
  SETTINGS_ENTRIES,
  childParentOf,
  isChildView,
  isSettingsChild,
  resolveTabTap,
  tabOfView,
  viewTitle,
} from './nav-model';
import type { AppView } from './nav-model';
import { initStatsView, positionFilterDropdown, renderStatsView } from './stats-view';
import { disposeChartFullscreen, exitChartFullscreen } from './chart-fullscreen';
import { initExtraCharts, renderExtraCharts, resetChartThemeCache } from './extra-charts';
import { renderForecastView, initForecastView } from './forecast-view';
import { disposeForecastCharts } from './forecast-chart';
import { renderWalletView } from './wallet-view';
import { initChatManageView, renderChatManageView } from './chat-manage';
import { initModelManageView, renderModelManageView } from './model-manage';
import { initTapView, renderTapView } from './tap-view';
import { initLogView, renderLogView } from './log-view';
import { initAnnualReportView, renderAnnualReportView, resetAnnualReport } from './annual-report';
import { renderHistoryHealthBar } from './history-health-bar';
import { coldReadWarnHTML, COLD_WARN_HOST_ID, COLD_WARN_RETRY_ID } from './cold-read-warn';
import { historyBadgeOf, shouldShowStateBadge } from './history-badge';
import { sourceBadgeOf, originTextOf } from './source-badge';
import { REQUEST_TYPE_OPTIONS, requestTypeLabel } from './request-type-filter';
import { pricingSourceLabel } from '../services/pricing';
import { rateText, rateTitle, rateBadgeText } from './rate-text';
import { isEstimatedEntry } from '../data/sample-quality';
import { helpViewHTML } from './help-view';
import { chartCardHTML } from './chart-picker';
import { hideAllChartTooltips } from './chart-tooltip';
import { filterPickerRows } from './chat-visibility';
import { filterModelPickerRows } from './model-visibility';
import { backDebug } from './back-debug';
import { afterNextPaint, closeDropdownInstant } from './dropdown-close';
import { bindHistoryCardModelFit, disposeHistoryCardModelFit } from './history-card-model-fit';
import { playViewEnter } from './view-enter';
import { BACK_GUARD_DEPTH, nextGuardState, readGuardDepth, stripGuardState } from './back-guard';
import { mobileDeviceHint } from '../utils/device';
import { bindChangelog, renderChangelogCard } from './changelog';
import { bindAnnouncementCard, refreshAnnouncementCard, renderAnnouncementCard } from './announcement-card';
import { bindAboutBrandTap, maybeShowChangelogDialog, openChangelogDialog } from './changelog-dialog';
import { readFilterPrefs, writeFilterPrefs } from './filter-prefs';
import { initPillState } from './pill';
import { applyTheme } from '../services/theme';
import { DataEvents, on as onDataEvent } from '../data/events';
import { formatMoney, getDisplayCurrency } from '../services/currency';
import { repository } from '../data/repository';
import { formatToken, tokenTitle, tokenUnitOf } from '../data/token-format';
import { getDetail } from '../data/detail-store';
import type { DetailBlob, DetailSide } from '../data/detail-store';
import { createJsonTree, jsonParseSafe } from './json-tree';
import type { JsonTreeHandle } from './json-tree';
import { trackOpen, trackPage, trackRender, flushTelemetry } from '../services/telemetry';
import {
  STATS_FILTER_ALL,
  STATS_FILTER_UNKNOWN,
  STATS_FILTER_CURRENT_CHAT,
  filterStatsHistory,
  getCredentialFilterOptions,
  getEndpointFilterOptions,
} from '../data/computed';

/** 面板首帧渲染耗时的起点（用于匿名统计里的渲染耗时分桶） */
let panelOpenStartTs = 0;
function nowTs(): number {
  try { return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); } catch { return Date.now(); }
}

/** 当前扩展版本号（构建时由 manifest.version 注入）：侧栏品牌、设置页「关于」入口与关于页共用 */
function appVersionText(): string {
  return APP_VERSION;
}

/** 当前构建号（构建时由 manifest.json#build_no 注入）：与版本号并排显性展示，便于对齐反馈 */
function appBuildText(): string {
  return BUILD_NO;
}

function getDoc(): Document { return (window.parent as any)?.document ?? document; }

// 精简展示完整响应：SSE 流式合并增量内容，隐藏 id/created/object/choices/index/delta 等重复字段
function prettyFullResponse(resp: any): string {
  if (resp == null) return '（原文已清理）';
  if (typeof resp !== 'string') {
    try { return JSON.stringify(resp, null, 2); } catch { return String(resp); }
  }
  const text = resp.trim();
  if (text.indexOf('data:') === -1) {
    try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; }
  }
  let id = '', model = '', finish: string | null = null, usage: any = null;
  let content = '', reasoning = '', chunks = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    let chunk: any;
    try { chunk = JSON.parse(payload); } catch { continue; }
    chunks++;
    if (chunk.id) id = chunk.id;
    if (chunk.model) model = chunk.model;
    if (chunk.usage) usage = chunk.usage;
    const ch = Array.isArray(chunk.choices) ? chunk.choices[0] : null;
    if (ch) {
      const d = ch.delta || {};
      if (typeof d.reasoning_content === 'string') reasoning += d.reasoning_content;
      else if (typeof d.reasoning === 'string') reasoning += d.reasoning;
      if (typeof d.content === 'string') content += d.content;
      if (ch.finish_reason) finish = ch.finish_reason;
    }
  }
  const head: string[] = [];
  if (id) head.push(`id: ${id}`);
  if (model) head.push(`model: ${model}`);
  head.push(`chunks: ${chunks}`);
  head.push(`finish_reason: ${finish ?? '（无）'}`);
  if (usage) head.push(`usage: ${JSON.stringify(usage)}`);
  const body: string[] = [];
  if (reasoning) body.push(`【思维链】\n${reasoning}`);
  body.push(`【正文】\n${content || '（无内容）'}`);
  return `${head.join('\n')}\n\n${body.join('\n\n')}\n\n—— 已合并 SSE 增量并隐藏重复字段 ——`;
}

let panelCreated = false;
let panelOpen = false;
let currentView: AppView = 'overview';
/** 「对话展示管理」的来源页：进入前记录的视图，页内「返回」与顶栏返回箭头都回到这里 */
let chatManageOrigin: AppView = 'overview';
/** 「问题反馈 / 请求日志」的来源页：设置页与历史记录页两个入口共用，返回时各回各家 */
let logOrigin: AppView = 'settings';
/** 「其他请求」的来源页：只从请求日志页进入，返回时回到日志页（再回它自己的来源） */
let tapOrigin: AppView = 'log';
/** 「模型展示管理」的来源页：统计页「模型汇总」与设置页两处入口共用，返回时各回各家 */
let modelManageOrigin: AppView = 'stats';
/** 当前导航高亮键：窄屏二级页归到「设置」，桌面为视图本身 */
let currentNavKey: AppView = 'overview';
let collapsed = false;

/** 只渲染当前页：切页时本来就重画目标页，数据刷新没必要把隐藏的历史 / 图表一起重建。 */
function renderAppView(doc: Document, view: AppView): void {
  if (view === 'overview') renderOverview();
  else if (view === 'stats') renderStatsView();
  else if (view === 'forecast') Promise.resolve(renderForecastView()).catch(() => {});
  else if (view === 'wallet') Promise.resolve(renderWalletView()).catch(() => {});
  else if (view === 'history') { const s = getSelectedSave(); if (s) renderHistory(doc, s); }
  else if (view === 'chat-manage') Promise.resolve(renderChatManageView()).catch(() => {});
  else if (view === 'model-manage') Promise.resolve(renderModelManageView()).catch(() => {});
  else if (view === 'tap') renderTapView();
  else if (view === 'log') renderLogView();
  else if (view === 'annual') renderAnnualReportView();
  else if (view === 'about') Promise.resolve(refreshAnnouncementCard(doc)).catch(() => {});
}

export function refreshUI() {
  try {
    if (!panelOpen) return;
    const doc = getDoc();
    const s: any = getSelectedSave();
    if (!s) return;
    const bal = state.customBalance || state.balance?.balance;
    const balEl = doc.getElementById('aus-balance');
    if (balEl) {
      try {  const v = bal ? parseFloat(String(bal)) : NaN; balEl.textContent = !isNaN(v) ? formatMoney(v, 2) : formatMoney(0, 2); } catch { balEl.textContent = bal ? '¥' + bal + ' CNY' : '¥0.00 CNY'; }
    }
    const totalCostEl = doc.getElementById('aus-total-cost');
    if (totalCostEl) {
      try {  totalCostEl.textContent = formatMoney(s.total_cost || 0, 4); } catch { totalCostEl.textContent = '¥' + (s.total_cost || 0).toFixed(4) + ' CNY'; }
    }
    const tokEl = doc.getElementById('aus-total-tokens');
    if (tokEl) {
      const headUnit = tokenUnitOf(state.settings);
      tokEl.textContent = formatToken(s.total_tokens || 0, headUnit) + ' tokens';
      const headFull = tokenTitle(s.total_tokens || 0, headUnit);
      if (headFull) tokEl.title = headFull + ' tokens';
      else tokEl.removeAttribute('title');
    }
    // 隐藏页不在这里重画：switchView 每次进入都会重画目标页，且只画目标页。
    // 全量 refreshUI 曾被 openPanel / 改设置触发，连带重建隐藏页的列表与 ECharts，是切页卡顿的一大来源。
    renderAppView(doc, currentView);
  } catch {}
}

/**
 * 主题切换后的整体重绘（跟随系统时由 prefers-color-scheme 变化触发）。
 * 面板关闭时无需处理：下次打开由 createPanel/refreshUI 重新取色。
 */
export function refreshTheme() {
  try {
    if (!panelOpen) return;
    try { resetChartThemeCache(); } catch {}
    try { disposeForecastCharts(); } catch {}
    refreshUI();
  } catch {}
}

let historyPage = 1;
const HISTORY_PAGE_SIZE = 30;
let historyFullCache: any[] | null = null;
let historyCacheScope = '';
let historyLoading = false;
/** 全量加载代际：筛选 / 切对话 / 数据更新后旧请求的结果直接丢弃 */
let historyLoadSeq = 0;
type HistoryFilterIndex = {
  base: any[];
  models: HistoryFilterOption[];
  chatOptions: HistoryFilterOption[];
  endpoints: HistoryFilterOption[];
  credentialsByEndpoint: Map<string, HistoryFilterOption[]>;
};
/** 按全量数据数组身份缓存的筛选项索引，切回历史页时不重复遍历与排序 */
let historyFilterIndexCache: HistoryFilterIndex | null = null;
/** 当前这次渲染得到的筛选项与标签状态；下拉浮层点击打开时才生成选项 DOM */
let historyFilterMenuState: any = null;
const invalidateHistoryCache = () => {
  historyFullCache = null;
  historyCacheScope = '';
  historyFilterIndexCache = null;
  historyFilterMenuState = null;
  historyLoadSeq += 1;
  historyLoading = false;
};
const historyFilters = {
  requestType: STATS_FILTER_ALL,
  model: STATS_FILTER_ALL,
  chat: STATS_FILTER_ALL,
  endpoint: STATS_FILTER_ALL,
  credential: STATS_FILTER_ALL,
};

// 五维筛选跨刷新记忆（与统计页共用 aus_filter_prefs_v1，分片存储互不覆盖）；
// 记录里已不存在的选项仍由 renderHistoryFilters 的校验剔除。
const restoredHistoryPrefs = readFilterPrefs().history;
if (restoredHistoryPrefs.model) historyFilters.model = restoredHistoryPrefs.model;
if (restoredHistoryPrefs.chat) historyFilters.chat = restoredHistoryPrefs.chat;
if (restoredHistoryPrefs.endpoint) historyFilters.endpoint = restoredHistoryPrefs.endpoint;
if (restoredHistoryPrefs.credential) historyFilters.credential = restoredHistoryPrefs.credential;
if (restoredHistoryPrefs.requestType) historyFilters.requestType = restoredHistoryPrefs.requestType;
let historyFilterBase: any[] = [];
try {
  onDataEvent(DataEvents.HISTORY_ADDED, invalidateHistoryCache);
  onDataEvent(DataEvents.UPDATED, invalidateHistoryCache);
} catch {}

type HistoryFilterKind = keyof typeof historyFilters;
type HistoryFilterOption = { id: string; label: string; title?: string; unknown?: boolean; count?: number };

// 每一维对应的 DOM id 片段：请求类型的字段名是 requestType，元素 id 用更短的 type
const HISTORY_FILTER_ID: Record<HistoryFilterKind, string> = {
  requestType: 'type',
  model: 'model',
  chat: 'chat',
  endpoint: 'endpoint',
  credential: 'credential',
};
const historyFilterId = (kind: HistoryFilterKind, part: 'btn' | 'dropdown' | 'label') =>
  `aus-history-${HISTORY_FILTER_ID[kind]}-${part}`;

function historyFiltersActive(): boolean {
  return Object.values(historyFilters).some((value) => value !== STATS_FILTER_ALL);
}

function resetHistoryFilters() {
  historyFilters.requestType = STATS_FILTER_ALL;
  historyFilters.model = STATS_FILTER_ALL;
  historyFilters.chat = STATS_FILTER_ALL;
  historyFilters.endpoint = STATS_FILTER_ALL;
  historyFilters.credential = STATS_FILTER_ALL;
  historyPage = 1;
}

function getHistoryChatOptions(history: any[]): HistoryFilterOption[] {
  // count = 该对话的记录条数，只用于「轮数 ≤ 5 默认隐藏」判断，不显示
  const map = new Map<string, { id: string; label: string; title: string; lastSeen: number; count: number }>();
  for (const entry of history || []) {
    const chatId = entry?.chatId ?? null;
    const id = chatId ?? '__null__';
    const chatName = String(entry?.chatName || '').trim();
    const label = chatName || (chatId
      ? (String(chatId).length > 18 ? `${String(chatId).slice(0, 8)}…${String(chatId).slice(-4)}` : String(chatId))
      : '未分组/旧数据');
    const timestamp = Number(entry?.timestamp) || 0;
    const current = map.get(id);
    if (!current) {
      map.set(id, { id, label, title: String(chatId || label), lastSeen: timestamp, count: 1 });
    } else {
      current.count += 1;
      if (timestamp >= current.lastSeen && chatName) {
        current.label = chatName;
        current.title = String(chatId || chatName);
      }
      if (timestamp > current.lastSeen) current.lastSeen = timestamp;
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.lastSeen - a.lastSeen || a.label.localeCompare(b.label, 'zh-CN'))
    .map(({ id, label, title, count }) => ({ id, label, title, count }));
}

function closeHistoryFilterDropdowns() {
  const doc = getDoc();
  for (const kind of ['requestType', 'model', 'chat', 'endpoint', 'credential'] as HistoryFilterKind[]) {
    const dropdown = doc.getElementById(historyFilterId(kind, 'dropdown'));
    if (dropdown) (dropdown as HTMLElement).style.display = 'none';
  }
}

/** 选中某一项后要重建列表时用：先把五个浮层瞬时收掉，重绘留到下一帧。 */
function closeHistoryFilterDropdownsInstant() {
  const doc = getDoc();
  for (const kind of ['requestType', 'model', 'chat', 'endpoint', 'credential'] as HistoryFilterKind[]) {
    closeDropdownInstant(doc.getElementById(historyFilterId(kind, 'dropdown')) as HTMLElement | null);
  }
}

function renderHistoryFilterDropdown(
  kind: HistoryFilterKind,
  selected: string,
  options: HistoryFilterOption[],
  emptyText: string,
  onSelect: (value: string) => void,
  /** 「全部」下方固定插入的项（如对话的「当前对话」动态项），不参与空列表提示 */
  leading: HistoryFilterOption[] = [],
) {
  const doc = getDoc();
  const dropdown = doc.getElementById(historyFilterId(kind, 'dropdown'));
  if (!dropdown) return;
  const item = (id: string, label: string, title = label) => {
    const active = id === selected ? 'background:var(--ds-card);font-weight:600;' : '';
    return `<div data-history-value="${esc(id)}" title="${esc(title)}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active}">${esc(label)}</div>`;
  };
  let html = item(STATS_FILTER_ALL, '全部');
  for (const option of leading) html += item(option.id, option.label, option.title || option.label);
  for (const option of options) html += item(option.id, option.label, option.title || option.label);
  if (!options.length) html += `<div style="padding:8px 10px;color:var(--ds-text-3);font-size:var(--aus-fs-base);">${esc(emptyText)}</div>`;
  dropdown.innerHTML = html;
  dropdown.querySelectorAll('[data-history-value]').forEach((element: any) => {
    element.onclick = () => onSelect(element.getAttribute('data-history-value') || STATS_FILTER_ALL);
  });
}

function historyFilterIndexFor(history: any[]): HistoryFilterIndex {
  // 全量数组身份不变时复用：模型 / 对话 / 接入的聚合与排序不再每次进历史页或换筛选都重跑。
  // 模型与对话选项只缓存「全量」，下拉显示前仍调用 filterModelPickerRows / filterPickerRows 实时过滤，隐藏管理改动立即生效。
  if (historyFilterIndexCache && historyFilterIndexCache.base === history) return historyFilterIndexCache;
  const base = history || [];
  const models = Array.from(new Set(base.map((entry) => String(entry?.model || '').trim()).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, 'zh-CN'))
    .map((id) => ({ id, label: id }));
  const index: HistoryFilterIndex = {
    base,
    models,
    chatOptions: getHistoryChatOptions(base),
    endpoints: getEndpointFilterOptions(base),
    credentialsByEndpoint: new Map<string, HistoryFilterOption[]>(),
  };
  historyFilterIndexCache = index;
  return index;
}

/** 把某一维的选项真正写进浮层；只在按钮点开时调用（此前每次列表渲染都要为 5 个隐藏浮层写全量选项并绑定事件）。 */
function paintHistoryFilterDropdown(kind: HistoryFilterKind): void {
  const state = historyFilterMenuState;
  if (!state) return;
  const onSelect = (value: string) => selectHistoryFilter(kind, value);
  if (kind === 'requestType') {
    renderHistoryFilterDropdown(kind, historyFilters.requestType, REQUEST_TYPE_OPTIONS, '暂无记录', onSelect);
    return;
  }
  if (kind === 'model') {
    renderHistoryFilterDropdown(kind, historyFilters.model, state.visibleModels, state.models.length ? '模型已全部隐藏（可在「模型展示管理」中恢复）' : '暂无模型', onSelect);
    return;
  }
  if (kind === 'chat') {
    renderHistoryFilterDropdown(kind, historyFilters.chat, state.chats, state.chatOptions.length ? '对话已全部隐藏（可在「对话展示管理」中恢复）' : '暂无对话', onSelect, [{
      id: STATS_FILTER_CURRENT_CHAT,
      label: '当前对话',
      title: state.currentChatId ? `按当前对话筛选：${state.currentChatId}` : '当前没有打开的对话',
    }]);
    return;
  }
  if (kind === 'endpoint') {
    renderHistoryFilterDropdown(kind, historyFilters.endpoint, state.endpoints, '暂无接入记录', onSelect);
    return;
  }
  renderHistoryFilterDropdown(kind, historyFilters.credential, state.credentials, '暂无密钥记录', onSelect);
}

function selectHistoryFilter(kind: HistoryFilterKind, value: string): void {
  historyFilters[kind] = value;
  // 接入类型与密钥联动：换接入后密钥重置为全部
  if (kind === 'endpoint') historyFilters.credential = STATS_FILTER_ALL;
  historyPage = 1;
  closeHistoryFilterDropdownsInstant();
  const doc = getDoc();
  afterNextPaint(() => renderHistory(doc, getSelectedSave()));
}

function renderHistoryFilters(history: any[]) {
  historyFilterBase = history || [];
  const doc = getDoc();
  const index = historyFilterIndexFor(historyFilterBase);
  // 全量模型选项用于取值校验与标签回显；下拉里只列未被隐藏的（「模型展示管理」的「下拉选项」集合）
  const models = index.models;
  if (historyFilters.model !== STATS_FILTER_ALL && !models.some((option) => option.id === historyFilters.model)) {
    historyFilters.model = STATS_FILTER_ALL;
  }
  const visibleModels = filterModelPickerRows(models, (option) => option.id);
  // 全量对话选项用于取值校验与名称回显；下拉里只列未被隐藏的（「对话展示管理」的「下拉选项」集合）
  const chatOptions = index.chatOptions;
  // 「当前对话」是动态项，不要求出现在已记录对话列表里
  if (
    historyFilters.chat !== STATS_FILTER_ALL
    && historyFilters.chat !== STATS_FILTER_CURRENT_CHAT
    && !chatOptions.some((option) => option.id === historyFilters.chat)
  ) {
    historyFilters.chat = STATS_FILTER_ALL;
  }
  const currentChatId = getCurrentChatIdForStore();
  const chats = filterPickerRows(chatOptions, (option) => option.id);
  const endpoints = index.endpoints;
  if (historyFilters.endpoint !== STATS_FILTER_ALL && !endpoints.some((option) => option.id === historyFilters.endpoint)) {
    historyFilters.endpoint = STATS_FILTER_ALL;
    historyFilters.credential = STATS_FILTER_ALL;
  }
  let credentials = index.credentialsByEndpoint.get(historyFilters.endpoint);
  if (!credentials) {
    credentials = getCredentialFilterOptions(historyFilterBase, historyFilters.endpoint);
    index.credentialsByEndpoint.set(historyFilters.endpoint, credentials);
  }
  if (historyFilters.credential !== STATS_FILTER_ALL && !credentials.some((option) => option.id === historyFilters.credential)) {
    historyFilters.credential = STATS_FILTER_ALL;
  }
  historyFilterMenuState = { models, visibleModels, chatOptions, chats, endpoints, credentials, currentChatId };
  const labelMap: Record<HistoryFilterKind, string> = {
    requestType: requestTypeLabel(historyFilters.requestType),
    model: historyFilters.model === STATS_FILTER_ALL ? '全部' : historyFilters.model,
    chat: historyFilters.chat === STATS_FILTER_ALL
      ? '全部'
      : historyFilters.chat === STATS_FILTER_CURRENT_CHAT
        ? '当前对话'
        : chatOptions.find((option) => option.id === historyFilters.chat)?.label || historyFilters.chat,
    endpoint: historyFilters.endpoint === STATS_FILTER_ALL
      ? '全部'
      : historyFilters.endpoint === STATS_FILTER_UNKNOWN
        ? '未记录接入'
        : endpoints.find((option) => option.id === historyFilters.endpoint)?.label || historyFilters.endpoint,
    credential: historyFilters.credential === STATS_FILTER_ALL
      ? '全部'
      : historyFilters.credential === STATS_FILTER_UNKNOWN
        ? '未识别密钥'
        : credentials.find((option) => option.id === historyFilters.credential)?.label || historyFilters.credential,
  };
  for (const kind of ['requestType', 'model', 'chat', 'endpoint', 'credential'] as HistoryFilterKind[]) {
    const label = doc.getElementById(historyFilterId(kind, 'label'));
    if (label) {
      label.textContent = labelMap[kind];
      label.title = labelMap[kind];
    }
    const dropdown = doc.getElementById(historyFilterId(kind, 'dropdown')) as HTMLElement | null;
    if (!dropdown) continue;
    // 列表重绘后旧选项已过期：清空隐藏浮层；若某一维正开着则用新状态重画它
    if (dropdown.style.display === 'block') paintHistoryFilterDropdown(kind);
    else dropdown.innerHTML = '';
  }
  // 纯展示偏好：每次渲染筛选器后落盘（含校验剔除后的值），供下次打开还原
  writeFilterPrefs({
    history: {
      requestType: historyFilters.requestType,
      model: historyFilters.model,
      chat: historyFilters.chat,
      endpoint: historyFilters.endpoint,
      credential: historyFilters.credential,
    },
  });
}

function filteredHistoryForDisplay(history: any[]): any[] {
  return filterStatsHistory(history, {
    requestType: historyFilters.requestType,
    model: historyFilters.model,
    chat: historyFilters.chat,
    endpoint: historyFilters.endpoint,
    credential: historyFilters.credential,
  });
}

/**
 * 历史页「重置筛选 / 清除筛选」的唯一实现：五维回全部、关掉下拉、按新条件重画（顺带落盘偏好）。
 * 工具栏与空态两枚按钮都调这里，避免两份逻辑漂移。
 */
function applyHistoryFilterReset(doc: Document): void {
  resetHistoryFilters();
  closeHistoryFilterDropdowns();
  renderHistory(doc, getSelectedSave());
}

function bindHistoryFilters(doc: Document) {
  const controls: Array<[HistoryFilterKind, string]> = [
    ['requestType', '#aus-history-type-btn'],
    ['model', '#aus-history-model-btn'],
    ['chat', '#aus-history-chat-btn'],
    ['endpoint', '#aus-history-endpoint-btn'],
    ['credential', '#aus-history-credential-btn'],
  ];
  for (const [kind, selector] of controls) {
    const button = doc.querySelector(selector) as HTMLElement | null;
    const dropdown = doc.getElementById(historyFilterId(kind, 'dropdown')) as HTMLElement | null;
    if (!button || !dropdown) continue;
    button.onclick = () => {
      const willOpen = dropdown.style.display !== 'block';
      closeHistoryFilterDropdowns();
      if (!willOpen) return;
      renderHistoryFilters(historyFilterBase);
      paintHistoryFilterDropdown(kind);
      dropdown.style.display = 'block';
      positionFilterDropdown(button, dropdown);
    };
  }
  // 顶部筛选「重置筛选」：五维恢复为全部、分页回第一页，并随 renderHistoryFilters 落盘。
  // 查询必须限定在工具栏内：空态那枚「清除筛选」曾经共用同一个 id，而它在文档里更靠后，
  // 全局 getElementById 永远命中工具栏这枚，空态按钮拿不到任何点击处理（点了没反应）。
  const historyResetBtn = doc.querySelector('#aus-history-filter-host #aus-history-filter-reset') as HTMLElement | null;
  if (historyResetBtn) historyResetBtn.onclick = () => applyHistoryFilterReset(doc);
  doc.addEventListener('click', (event: any) => {
    const target = event.target as HTMLElement;
    if (!target.closest('#aus-history-filter-host')) closeHistoryFilterDropdowns();
  });
}

let activeHistoryDetailTs: string | null = null;
let activeHistoryDetailPanel: HTMLElement | null = null;
let activeHistoryDetailHost: HTMLElement | null = null;
let activeHistoryDetailBtn: HTMLElement | null = null;

// 收起动画：抽屉先滑出、遮罩同步淡出，结束后才把面板搬回列表并清状态。
// 定时器只是兜底——抽屉中途被隐藏时 animationend 不会来。
const HISTORY_DETAIL_CLOSE_MS = 200;
let historyDetailClosing = false;
let historyDetailCloseTimer: any = null;

/**
 * 窄屏详情是「二级页」：打开时把列表与筛选栏整体封住（遮罩 + inert），
 * 点上方即返回列表。桌面是并排抽屉，列表照常可点，所以只认窄屏；
 * inert 拿不到（旧内核）时由遮罩兜底，键盘焦点也不会落进被盖住的区域。
 */
function syncHistoryDetailInteraction(doc: Document) {
  const main = doc.getElementById('aus-main') as HTMLElement | null;
  if (!main) return;
  // 与遮罩的显示条件同源：按 #aus-panel-body 实际宽度判定（容器查询同一元素），
  // 平板横屏 / 桌面并排抽屉不锁，避免出现「看不到遮罩但列表点不动」
  const locked = activeHistoryDetailPanel !== null && isNarrowPanel(doc);
  try {
    if (locked) {
      main.setAttribute('inert', '');
      main.setAttribute('aria-hidden', 'true');
    } else {
      main.removeAttribute('inert');
      main.removeAttribute('aria-hidden');
    }
  } catch {}
}

function resetHistoryDetailState(doc: Document, clearBody = false) {
  cancelHistoryDetailClose(doc);
  try {
    const body = doc.getElementById('aus-history-detail-body') as HTMLElement | null;
    if (body && clearBody) body.innerHTML = '';
    const drawer = doc.getElementById('aus-history-detail') as HTMLElement | null;
    if (drawer) drawer.style.display = 'none';
    const content = doc.getElementById('aus-content-body') as HTMLElement | null;
    if (content) content.classList.remove('has-history-detail');
  } catch {}
  activeHistoryDetailTs = null;
  activeHistoryDetailPanel = null;
  activeHistoryDetailHost = null;
  activeHistoryDetailBtn = null;
  syncHistoryDetailInteraction(doc);
}

/**
 * 撤掉正在播放的收起动画：清兜底定时器、摘掉 is-closing。
 * 重新打开 / 立即关闭 / 状态复位都先走这一步，避免半个透明度留在 DOM 上。
 */
function cancelHistoryDetailClose(doc: Document) {
  if (historyDetailCloseTimer) {
    try { clearTimeout(historyDetailCloseTimer); } catch {}
    historyDetailCloseTimer = null;
  }
  historyDetailClosing = false;
  try {
    doc.getElementById('aus-history-detail')?.classList.remove('is-closing');
    doc.getElementById('aus-content-body')?.classList.remove('is-closing');
  } catch {}
}

/**
 * 入口按钮原本的三项内联样式。历史卡上有两枚入口——「详情」是黑底白字、
 * 「对比」是白底描边，收起时按原样还回去，不能统一刷成黑底（否则点过一次
 * 对比，那枚按钮就永远黑着）。列表重绘会换掉节点，WeakMap 随旧节点一起回收。
 */
const detailEntryStyle = new WeakMap<HTMLElement, { background: string; color: string; borderColor: string }>();

/** 真正收尾：把面板搬回列表原位、恢复内联样式与按钮文案，再清状态。 */
function finishHistoryDetailClose(doc: Document) {
  cancelHistoryDetailClose(doc);
  const panel = activeHistoryDetailPanel;
  const host = activeHistoryDetailHost;
  if (panel) {
    try {
      if (panel.parentElement && panel.parentElement.id === 'aus-history-detail-body' && host) host.appendChild(panel);
    } catch {}
    panel.style.display = 'none';
    panel.style.flexDirection = 'column';
    panel.style.maxHeight = 'min(520px,60vh)';
    panel.style.overflowY = 'auto';
    panel.style.overflowX = 'hidden';
    panel.style.marginTop = '8px';
    panel.style.borderTop = '1px solid var(--ds-border)';
    panel.style.paddingTop = '8px';
  }
  const btn = activeHistoryDetailBtn;
  if (btn && btn.isConnected) {
    btn.textContent = btn.getAttribute('data-label') || '详情';
    const saved = detailEntryStyle.get(btn);
    if (saved) {
      btn.style.background = saved.background;
      btn.style.color = saved.color;
      btn.style.borderColor = saved.borderColor;
    } else {
      btn.style.background = 'var(--ds-black)';
      btn.style.color = 'var(--ds-black-text)';
      btn.style.borderColor = 'var(--ds-black)';
    }
  }
  resetHistoryDetailState(doc);
}

/**
 * 收起历史详情。默认播收起动画（桌面右滑淡出、窄屏下滑退场，遮罩同步淡出）；
 * immediate=true 时不播——切页、返回键关面板、重绘前的清理都是「这一下就要干净」的场景。
 */
function closeHistoryDetail(doc: Document, immediate = false) {
  if (!activeHistoryDetailPanel) { resetHistoryDetailState(doc); return; }
  // 立即关闭（切页 / 返回 / 重绘）：即使收起动画还在播也要马上收干净
  if (immediate) { finishHistoryDetailClose(doc); return; }
  // 动画还在播时再点一下：直接当已关闭处理，免得重复挂监听与定时器
  if (historyDetailClosing) return;
  const drawer = doc.getElementById('aus-history-detail') as HTMLElement | null;
  const animate = !immediate && !!drawer && drawer.style.display !== 'none' && !prefersReducedMotion();
  if (!animate) { finishHistoryDetailClose(doc); return; }
  historyDetailClosing = true;
  try {
    drawer.classList.add('is-closing');
    doc.getElementById('aus-content-body')?.classList.add('is-closing');
  } catch {}
  const settle = (ev?: any) => {
    // 只认抽屉自己的 animationend，内部 Tab / 面板的入场动画冒泡上来不算
    if (ev && ev.target !== drawer) return;
    if (!historyDetailClosing) return;
    try { drawer.removeEventListener('animationend', settle); } catch {}
    finishHistoryDetailClose(doc);
  };
  try { drawer.addEventListener('animationend', settle); } catch {}
  try {
    historyDetailCloseTimer = setTimeout(settle, HISTORY_DETAIL_CLOSE_MS + 80);
  } catch { settle(); }
}

/**
 * 切换详情 Tab：选中态、内容显隐、惰性填充三件事的唯一实现。
 * 打开抽屉时也要能直接落到「对比」，所以不能只写在 Tab 的点击回调里。
 */
function activateDetailTab(doc: Document, root: HTMLElement, tab: string, ts: string): void {
  const name = tab || 'req';
  root.querySelectorAll('.aus-tab-btn').forEach((b: any) => b.removeAttribute('data-active'));
  const active = root.querySelector('.aus-tab-btn[data-tab="' + name + '"]') as HTMLElement | null;
  if (active) active.setAttribute('data-active', '1');
  root.querySelectorAll('.aus-tab-content').forEach((c: any) => { c.style.display = 'none'; });
  const target = root.querySelector('[data-content="' + name + '-' + ts + '"]') as HTMLElement | null;
  if (target) target.style.display = 'block';
  // 原文按需读库：第一次切到某个 Tab 时才去详情库取，取到后挂在槽里复用
  void fillDetailTab(doc, root, name, ts);
}

/**
 * 按入口定位抽屉的滚动位置，每次打开都重新算，不继承上一次的滚动位置。
 * 滚动容器是 #aus-history-detail-body，上半屏全是 16 个字段的卡片：
 * 「详情」落在顶部（四块基础信息），其余 Tab（历史卡的「对比」）把 Tab 栏贴到容器顶部。
 */
function positionDetailScroll(doc: Document, panel: HTMLElement, tab: string): void {
  const body = doc.getElementById('aus-history-detail-body') as HTMLElement | null;
  if (!body) return;
  if (!tab || tab === 'req') {
    try { body.scrollTop = 0; } catch {}
    return;
  }
  const tabs = panel.querySelector('.aus-dt-tabs') as HTMLElement | null;
  if (!tabs) return;
  const apply = () => {
    if (!tabs.isConnected) return;
    const delta = tabs.getBoundingClientRect().top - body.getBoundingClientRect().top;
    if (!Number.isFinite(delta)) return;
    const next = Math.max(0, body.scrollTop + delta - 2);
    if (Math.abs(next - body.scrollTop) > 1) body.scrollTop = next;
  };
  try { body.scrollTop = 0; } catch {}
  apply();
  // 抽屉入场（220ms）与面板淡入（240ms）都还在动，动画结束前后各对一次位置
  try {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(apply));
    } else {
      setTimeout(apply, 16);
    }
  } catch {}
  try { setTimeout(apply, 260); } catch {}
  // 对比内容按需读库，读回来后高度还会再变一次；短命观察器跟上，1.2s 后自动断开
  try {
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => apply());
      ro.observe(panel);
      setTimeout(() => { try { ro.disconnect(); } catch {} }, 1200);
    }
  } catch {}
}

function openHistoryDetail(doc: Document, panel: HTMLElement, btn: HTMLElement, tab = 'req') {
  const ts = btn.getAttribute('data-ts') || '';
  if (activeHistoryDetailTs === ts && activeHistoryDetailPanel === panel) { closeHistoryDetail(doc, true); return; }
  if (activeHistoryDetailPanel && activeHistoryDetailPanel !== panel) closeHistoryDetail(doc, true);
  // 上一次收起还没播完就要打开：先复位，别让抽屉带着收起的透明度重新出现
  cancelHistoryDetailClose(doc);
  const body = doc.getElementById('aus-history-detail-body') as HTMLElement | null;
  const drawer = doc.getElementById('aus-history-detail') as HTMLElement | null;
  const title = doc.getElementById('aus-history-detail-title') as HTMLElement | null;
  if (!body || !drawer) return;
  activeHistoryDetailHost = panel.parentElement as HTMLElement | null;
  activeHistoryDetailTs = ts;
  activeHistoryDetailPanel = panel;
  activeHistoryDetailBtn = btn;
  panel.style.display = 'flex';
  panel.style.flexDirection = 'column';
  panel.style.maxHeight = 'none';
  panel.style.overflow = 'visible';
  panel.style.marginTop = '0';
  panel.style.borderTop = 'none';
  panel.style.paddingTop = '0';
  try { body.appendChild(panel); } catch {}
  // 标题两行：第一行模型名（过长省略），第二行记录时间，省掉「模型 · 时间」挤成一行后互相抢宽度
  const sub = doc.getElementById('aus-history-detail-sub') as HTMLElement | null;
  const modelName = btn.getAttribute('data-model') || '记录详情';
  const recordTime = btn.getAttribute('data-time') || '';
  if (title) title.textContent = modelName;
  if (sub) {
    sub.textContent = recordTime;
    sub.style.display = recordTime ? '' : 'none';
  }
  btn.textContent = '收起';
  if (!detailEntryStyle.has(btn)) {
    detailEntryStyle.set(btn, { background: btn.style.background, color: btn.style.color, borderColor: btn.style.borderColor });
  }
  btn.style.background = 'var(--ds-card-inner)';
  btn.style.color = 'var(--ds-text)';
  btn.style.borderColor = 'var(--ds-black)';
  drawer.style.display = 'flex';
  const content = doc.getElementById('aus-content-body') as HTMLElement | null;
  if (content) content.classList.add('has-history-detail');
  // 打开时落到指定 Tab（历史卡的「对比」直接进对比页）；其余 Tab 等切过去再读
  activateDetailTab(doc, panel, tab, ts);
  positionDetailScroll(doc, panel, tab);
  syncHistoryDetailInteraction(doc);
}

/**
 * 在重绘列表期间保持 #aus-main 的滚动位置不变：翻页、异步补齐全量数据都只换内容，
 * 不允许把页面滚到别处（旧实现用 scrollIntoView 把列表拽回顶部）。
 */
/* ── 详情抽屉：完整请求体 / 请求头 / 完整响应 / Raw 用量 ───────────────────────
 * 这些原文单个就可能有数 MB，热区 JSON 里只放得下摘要；完整原文存在独立的详情库
 * （src/data/detail-store.ts），只在打开详情或切换 Tab 时才按需读取。
 * 读到的原文挂成可折叠 JSON 树：一棵树只建一次，重复切 Tab 不重建。
 */

/** 详情原文缓存：键是详情库的 key，重绘历史列表时整体失效 */
const detailBlobCache = new Map<string, DetailBlob | null>();
/** 已挂载的 JSON 树句柄：重绘时统一销毁，避免旧节点上的事件委托残留 */
let detailTreeHandles: JsonTreeHandle[] = [];

function releaseDetailTrees(): void {
  for (const handle of detailTreeHandles) {
    try { handle.destroy(); } catch {}
  }
  detailTreeHandles = [];
}

/** 重绘历史列表前调用：DOM 会被整体替换，树句柄与原文缓存一起作废 */
function clearDetailCache(): void {
  releaseDetailTrees();
  detailBlobCache.clear();
}

function detailHint(doc: Document, text: string): HTMLElement {
  const el = doc.createElement('div');
  el.className = 'aus-dt-hint';
  el.textContent = text;
  return el;
}

function detailEmpty(doc: Document, text: string): HTMLElement {
  const el = doc.createElement('div');
  el.className = 'aus-dt-empty';
  el.textContent = text;
  return el;
}

/** 一段原文的字数说明；归档时被上限截断的记录要显性说明，不能让人以为是完整数据 */
function detailSideNote(side: DetailSide | null | undefined): string {
  if (!side) return '';
  const chars = Number(side.chars) || (typeof side.body === 'string' ? side.body.length : 0);
  return chars.toLocaleString() + ' 字符' + (side.truncated ? '（已达单条上限，尾部未保存）' : '');
}

interface DetailBlock {
  wrap: HTMLElement;
  bar: HTMLElement;
}

/** 详情块：一行工具条（标题 + 说明 + 右侧操作）+ 内容区 */
function makeDetailBlock(doc: Document, parent: HTMLElement, title?: string, note?: string): DetailBlock {
  const wrap = doc.createElement('div');
  wrap.className = 'aus-dt-doc';
  const bar = doc.createElement('div');
  bar.className = 'aus-dt-tools';
  if (title) {
    const t = doc.createElement('span');
    t.className = 'aus-dt-tools-title';
    t.textContent = title;
    bar.appendChild(t);
  }
  if (note) {
    const n = doc.createElement('span');
    n.className = 'aus-dt-tools-note';
    n.textContent = note;
    bar.appendChild(n);
  }
  const gap = doc.createElement('span');
  gap.className = 'aus-dt-tools-gap';
  bar.appendChild(gap);
  wrap.appendChild(bar);
  parent.appendChild(wrap);
  return { wrap, bar };
}

function addDetailTool(doc: Document, bar: HTMLElement, label: string, onClick: () => void): HTMLElement {
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.className = 'aus-dt-tool';
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  bar.appendChild(btn);
  return btn;
}

function addCopyTool(doc: Document, bar: HTMLElement, getText: () => string): void {
  const btn = addDetailTool(doc, bar, '复制', () => {
    const text = getText();
    const clip = (globalThis as any).navigator?.clipboard;
    if (!clip?.writeText) return;
    clip.writeText(text).then(() => {
      btn.textContent = '已复制';
      setTimeout(() => { btn.textContent = '复制'; }, 1500);
    }).catch(() => {});
  });
}

function addDownloadTool(doc: Document, bar: HTMLElement, getText: () => string, filename: string): void {
  addDetailTool(doc, bar, '下载', () => {
    try {
      const blob = new Blob([getText()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = doc.createElement('a');
      a.href = url;
      a.download = filename;
      doc.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 4000);
    } catch {}
  });
}

interface DetailMountOptions {
  title?: string;
  note?: string;
  filename?: string;
}

/** 挂一棵可折叠 JSON 树，配展开 / 收起 / 复制 / 下载 */
function mountDetailJson(doc: Document, parent: HTMLElement, value: unknown, options: DetailMountOptions = {}): void {
  const { bar } = makeDetailBlock(doc, parent, options.title, options.note);
  const ref: { handle: JsonTreeHandle | null } = { handle: null };
  addDetailTool(doc, bar, '展开全部', () => { try { ref.handle?.expandAll(); } catch {} });
  addDetailTool(doc, bar, '收起全部', () => { try { ref.handle?.collapseAll(); } catch {} });
  const textOf = (): string => {
    if (ref.handle) { try { return ref.handle.rawText(); } catch {} }
    try { return JSON.stringify(value, null, 2); } catch { return String(value); }
  };
  addCopyTool(doc, bar, textOf);
  if (options.filename) addDownloadTool(doc, bar, textOf, options.filename);
  const handle = createJsonTree(doc, value, { expandDepth: 1 });
  ref.handle = handle;
  detailTreeHandles.push(handle);
  parent.appendChild(handle.element);
}

/** 挂一段等宽纯文本（非 JSON 的原文走这里，复制 / 下载仍拿全量） */
function mountDetailText(doc: Document, parent: HTMLElement, text: string, options: DetailMountOptions = {}): void {
  const { wrap, bar } = makeDetailBlock(doc, parent, options.title, options.note);
  addCopyTool(doc, bar, () => text);
  if (options.filename) addDownloadTool(doc, bar, () => text, options.filename);
  const pre = doc.createElement('pre');
  pre.className = 'aus-dt-pre';
  pre.textContent = text;
  wrap.appendChild(pre);
}

/** 默认收起的折叠块（details 原生折叠，展开时才真正铺开内容） */
function mountDetailFold(doc: Document, parent: HTMLElement, title: string, note: string, fill: (host: HTMLElement) => void): void {
  const fold = doc.createElement('details');
  fold.className = 'aus-dt-fold';
  const sum = doc.createElement('summary');
  sum.className = 'aus-dt-fold-sum';
  sum.textContent = note ? title + ' · ' + note : title;
  fold.appendChild(sum);
  parent.appendChild(fold);
  const host = doc.createElement('div');
  host.className = 'aus-dt-fold-body';
  fold.appendChild(host);
  fill(host);
}

/** 把 SSE 原文逐帧拆成可折叠的 JSON 数组；不是 SSE 就返回 null */
function parseSseFrames(raw: string): unknown[] | null {
  const frames: unknown[] = [];
  let touched = false;
  for (const line of String(raw || '').split('\n')) {
    const t = line.trim();
    if (!t.startsWith('data:')) continue;
    touched = true;
    const payload = t.slice(5).trim();
    if (!payload || payload === '[DONE]') { frames.push(payload || '[DONE]'); continue; }
    const parsed = jsonParseSafe(payload);
    frames.push(parsed.ok ? parsed.value : payload);
  }
  return touched ? frames : null;
}

function renderRequestTab(doc: Document, slot: HTMLElement, entry: any, blob: DetailBlob | null): void {
  const bodySide = blob?.request || null;
  const headSide = blob?.requestHeaders || null;
  const stamp = String(entry?.timestamp || '');
  if (!bodySide && !headSide) {
    slot.appendChild(detailHint(doc, '这条记录没有归档完整原文（早于本次更新，或已超出最近 5 条的保留窗口），下面是当时保存的摘要。'));
    const legacy = entry?.fullRequest;
    if (legacy) mountDetailJson(doc, slot, legacy, { title: '请求参数摘要', filename: 'request-' + stamp + '.json' });
    else if (entry?.raw_usage) mountDetailJson(doc, slot, entry.raw_usage, { title: 'Raw 用量', filename: 'usage-' + stamp + '.json' });
    else slot.appendChild(detailEmpty(doc, '（原文已清理，仅保留统计）'));
    return;
  }
  if (bodySide) {
    const parsed = jsonParseSafe(bodySide.body);
    if (parsed.ok) {
      mountDetailJson(doc, slot, parsed.value, { title: '请求体', note: detailSideNote(bodySide), filename: 'request-' + stamp + '.json' });
    } else {
      mountDetailText(doc, slot, bodySide.body, { title: '请求体（原文，非 JSON）', note: detailSideNote(bodySide), filename: 'request-' + stamp + '.txt' });
    }
  } else {
    slot.appendChild(detailHint(doc, '这条记录只归档了请求头，没有请求体。'));
  }
  if (headSide) {
    mountDetailFold(doc, slot, '请求头（密钥已打码）', detailSideNote(headSide), (host) => {
      const parsed = jsonParseSafe(headSide.body);
      if (parsed.ok) mountDetailJson(doc, host, parsed.value, { filename: 'request-headers-' + stamp + '.json' });
      else mountDetailText(doc, host, headSide.body, {});
    });
  }
}

function renderResponseTab(doc: Document, slot: HTMLElement, entry: any, blob: DetailBlob | null): void {
  const side = blob?.response || null;
  const summary = typeof entry?.fullResponse === 'string'
    ? entry.fullResponse
    : (entry?.fullResponse ? JSON.stringify(entry.fullResponse) : '');
  const raw = (side && side.body) ? side.body : summary;
  const stamp = String(entry?.timestamp || '');
  if (!raw) {
    slot.appendChild(detailEmpty(doc, '（原文已清理——仅最近 5 条保留，其余仅统计可用）'));
    return;
  }
  if (!side) {
    slot.appendChild(detailHint(doc, '这条记录只有当时保存的响应摘要（可能已截断），完整原文没有归档。'));
  }
  const chars = raw.length.toLocaleString() + ' 字符';
  mountDetailText(doc, slot, prettyFullResponse(raw), {
    title: '合并后的响应',
    note: chars,
    filename: 'response-merged-' + stamp + '.txt',
  });
  const frames = parseSseFrames(raw);
  if (frames) {
    mountDetailFold(doc, slot, '原始响应帧', frames.length + ' 帧', (host) => {
      mountDetailJson(doc, host, frames, { note: '逐帧保留上游原字段', filename: 'response-frames-' + stamp + '.json' });
    });
  }
  mountDetailFold(doc, slot, '响应原文', chars, (host) => {
    mountDetailText(doc, host, raw, { filename: 'response-raw-' + stamp + '.txt' });
  });
}

function renderUsageTab(doc: Document, slot: HTMLElement, entry: any, blob: DetailBlob | null): void {
  const usage = (blob && blob.usage !== null && blob.usage !== undefined) ? blob.usage : (entry?.raw_usage ?? null);
  if (usage === null || usage === undefined) {
    slot.appendChild(detailEmpty(doc, '（这条记录没有可用的 Raw 用量）'));
    return;
  }
  if (!blob?.usage) slot.appendChild(detailHint(doc, '这条记录没有归档用量原对象，下面是热区里保存的摘要。'));
  mountDetailJson(doc, slot, usage, { title: 'Raw 用量（上游原对象）', filename: 'usage-' + String(entry?.timestamp || '') + '.json' });
}

function renderMessagesTab(doc: Document, slot: HTMLElement, entry: any, blob: DetailBlob | null): void {
  const stamp = String(entry?.timestamp || '');
  let messages: unknown = null;
  if (blob?.request?.body) {
    const parsed = jsonParseSafe(blob.request.body);
    if (parsed.ok) {
      const list = (parsed.value as any)?.messages;
      if (Array.isArray(list) && list.length) messages = list;
    }
  }
  const fromArchive = messages !== null;
  if (!fromArchive) messages = entry?.messages || null;
  if (messages === null || messages === undefined) {
    slot.appendChild(detailEmpty(doc, '（原文已清理——仅最近 5 条保留，其余仅统计可用）'));
    return;
  }
  const count = Array.isArray(messages) ? messages.length : 0;
  if (fromArchive) {
    mountDetailJson(doc, slot, messages, { title: '完整消息列表（来自归档请求体）', note: count + ' 条', filename: 'messages-' + stamp + '.json' });
  } else {
    slot.appendChild(detailHint(doc, '这条记录没有归档请求体，下面是当时保存的截断版本（每条正文最多 600 字）。'));
    mountDetailJson(doc, slot, messages, { title: '消息列表（截断摘要）', note: count + ' 条', filename: 'messages-' + stamp + '.json' });
  }
}

const DETAIL_TAB_RENDERERS: Record<string, (doc: Document, slot: HTMLElement, entry: any, blob: DetailBlob | null) => void> = {
  req: renderRequestTab,
  res: renderResponseTab,
  raw: renderUsageTab,
  msg: renderMessagesTab,
  diff: renderCompareTab,
};

/** 按 Tab 惰性填充内容：同一个槽只填一次，重复切 Tab 直接复用已有 DOM */
async function fillDetailTab(doc: Document, root: HTMLElement, tab: string, ts: string): Promise<void> {
  const slot = root.querySelector('[data-content="' + tab + '-' + ts + '"]') as HTMLElement | null;
  if (!slot || slot.getAttribute('data-filled') === '1') return;
  slot.setAttribute('data-filled', '1');
  slot.innerHTML = '';
  const loading = detailEmpty(doc, '正在读取完整原文…');
  slot.appendChild(loading);
  let entry: any = null;
  let blob: DetailBlob | null = null;
  try {
    entry = await repository.getHistoryEntry(ts);
    const key = entry ? String(entry?.detailKey || '') : '';
    if (key) {
      if (detailBlobCache.has(key)) blob = detailBlobCache.get(key) || null;
      else { blob = await getDetail(key); detailBlobCache.set(key, blob); }
    }
  } catch {}
  // 异步回来时可能已换记录或列表已重绘：旧槽直接丢弃结果，不要往别人的抽屉里写
  if ((slot as any).isConnected === false) return;
  if (!entry) {
    loading.textContent = '这条记录已经不存在了（可能刚被删除或超出保留窗口）。';
    return;
  }
  slot.innerHTML = '';
  const render = DETAIL_TAB_RENDERERS[tab] || renderRequestTab;
  try { render(doc, slot, entry, blob); } catch (error) {
    slot.appendChild(detailEmpty(doc, '原文渲染失败：' + String((error as any)?.message || error)));
  }
}
function keepMainScrollPosition(doc: Document, fn: () => void): void {
  const scroller = doc.getElementById('aus-main') as HTMLElement | null;
  const top = scroller ? scroller.scrollTop : 0;
  const left = scroller ? scroller.scrollLeft : 0;
  fn();
  if (!scroller) return;
  const restore = () => { try { scroller.scrollTop = top; scroller.scrollLeft = left; } catch {} };
  restore();
  // 列表重绘可能触发浏览器的滚动锚定，等布局稳定后再钉一次位置
  try {
    const view = doc.defaultView;
    if (view && view.requestAnimationFrame) view.requestAnimationFrame(restore);
    else setTimeout(restore, 0);
  } catch { setTimeout(restore, 0); }
}

/** 单条历史记录的隐藏详情 HTML：只在用户点开「详情 / 对比」时按需构建，切页/重绘列表不再解析 30 份详情。 */
function historyDetailPanelHTML(h: any): string {
  const total = h.total_tokens || 1;
  const hp = ((h.cache_hit_tokens || 0) / total * 100);
  const mp = ((h.cache_miss_tokens || 0) / total * 100);
  const op = ((h.completion_tokens || 0) / total * 100);
  const hps = hp.toFixed(1), mps = mp.toFixed(1), ops = op.toFixed(1);
  const fmtMoney = (v: number, d = 4) => { try { return formatMoney(v || 0, d); } catch { return '¥' + (v || 0).toFixed(d) + ' CNY'; } };
  const c6 = fmtMoney(h.cost || 0, 6); const in6 = fmtMoney(h.input_cost || 0, 6); const out6 = fmtMoney(h.output_cost || 0, 6);
  const tokUnit = tokenUnitOf(state.settings);
  const tok = (v: number) => formatToken(v, tokUnit);
  const badge = historyBadgeOf(h as any);
  const isEstimated = isEstimatedEntry(h as any);
  const estTag = isEstimated
    ? '<span style="margin-left:4px;padding:0 4px;border-radius:4px;font-size:10px;font-weight:600;background:var(--ds-yellow-bg);color:var(--ds-yellow);">估算</span>'
    : '';
  const recordStateText = badge.kind === 'interrupted-user'
    ? (isEstimated ? '用户中断（token 为本地估算）' : '用户中断（已记录输出）')
    : badge.kind === 'interrupted-upstream'
      ? (isEstimated ? '上游中断（token 为本地估算）' : '上游中断（已记录输出）')
      : isEstimated
        ? '本地估算（上游未返回用量）'
        : '正常（上游用量）';
  const recordDate = new Date(h.timestamp);
  const recordDateText = recordDate.toLocaleDateString('zh-CN');
  const recordTimeText = recordDate.toLocaleTimeString('zh-CN', { hour12: false });
  return `
      <div class="aus-detail-panel" data-detail="${h.timestamp}" style="display:none;">
              <div class="aus-dt-row">
                <section class="aus-dt-block">
                  <div class="aus-dt-head">基础信息</div>
                  <div class="aus-dt-grid">
                    <div class="aus-dt-item is-wide"><span class="aus-dt-label">模型</span><span class="aus-dt-val">${esc(h.model||'—')}${(h as any).modelFallback ? '<span style="margin-left:4px;color:var(--ds-text-3);font-size:var(--aus-fs-xs);">（请求未带模型名，兜底取值）</span>' : ''}</span></div>
                    <div class="aus-dt-item is-wide"><span class="aus-dt-label">请求来源</span><span class="aus-dt-val">${esc(originTextOf(h as any))}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">记录状态</span><span class="aus-dt-val">${esc(recordStateText)}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">时段</span><span class="aus-dt-val">${h.priceType==='new-peak'||h.priceType==='wallet-peak'?'高峰':h.priceType==='new-offpeak'||h.priceType==='wallet-offpeak'?'非高峰':h.priceType==='unpriced'?'待定价':'旧价格'}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">计价来源</span><span class="aus-dt-val">${esc(pricingSourceLabel(h.pricingSource))}</span></div>
                    <div class="aus-dt-item is-wide"><span class="aus-dt-label">钱包</span><span class="aus-dt-val">${esc(repository.getWallet(String(h.walletId||''))?.name || h.endpointLabel || '未归属钱包')}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">日期</span><span class="aus-dt-val">${esc(recordDateText)}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">时间</span><span class="aus-dt-val">${esc(recordTimeText)}</span></div>
                  </div>
                </section>
                <section class="aus-dt-block">
                  <div class="aus-dt-head">性能</div>
                  <div class="aus-dt-grid">
                    <div class="aus-dt-item"><span class="aus-dt-label">耗时</span><span class="aus-dt-val">${((h.duration||0)/1000).toFixed(1)}s</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">首字延迟</span><span class="aus-dt-val">${(h.ttft||0)>0?((h.ttft||0)/1000).toFixed(1)+'s':'—'}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">速率</span><span class="aus-dt-val" style="color:${(h.tokenRate||0)>0?'var(--ds-green)':'var(--ds-text-3)'};" title="${esc(rateTitle(h))};">${rateText(h, h.streamed===false?'非流式':'—')}${rateBadgeText(h) ? `<span style="margin-left:4px;padding:0 4px;border-radius:4px;font-size:10px;font-weight:600;background:var(--ds-card);color:var(--ds-text-2);">${rateBadgeText(h)}</span>` : ''}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">思维链耗时</span><span class="aus-dt-val">${(h.thinkTime||0)>0?((h.thinkTime||0)/1000).toFixed(1)+'s':'—'}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">思维链占比</span><span class="aus-dt-val">${(()=>{ const comp=h.completion_tokens||0, th=h.thinkTokens||0; if(!comp||!th) return '—'; return (th/comp*100).toFixed(1)+'%';})()}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">是否截断</span><span class="aus-dt-val" style="color:${isTruncatedOf(h)?'var(--ds-red)':'var(--ds-text)'};">${isTruncatedOf(h)?'是 ('+(esc(h.finishReason||'length'))+')':'否'}</span></div>
                  </div>
                </section>
              </div>
              <div class="aus-dt-row">
                <section class="aus-dt-block">
                  <div class="aus-dt-head">Token 消耗</div>
                  <div class="aus-dt-bar" title="命中 ${hps}% · 未命中 ${mps}% · 输出 ${ops}%">
                    <div style="width:${hp}%;background:var(--aus-token-hit);"></div>
                    <div style="width:${mp}%;background:var(--aus-token-miss);"></div>
                    <div style="width:${op}%;background:var(--aus-token-output);"></div>
                  </div>
                  <div class="aus-dt-grid">
                    <div class="aus-dt-item"><span class="aus-dt-label"><span class="aus-token-dot" style="background:var(--aus-token-hit);"></span>缓存命中</span><span class="aus-dt-val">${tok(h.cache_hit_tokens||0)}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label"><span class="aus-token-dot" style="background:var(--aus-token-miss);"></span>缓存未命中</span><span class="aus-dt-val">${tok(h.cache_miss_tokens||0)}${estTag}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label"><span class="aus-token-dot" style="background:var(--aus-token-output);"></span>输出 Token</span><span class="aus-dt-val">${tok(h.completion_tokens||0)}${estTag}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">总 Token</span><span class="aus-dt-val is-strong">${tok(h.total_tokens||0)}${estTag}</span></div>
                    <div class="aus-dt-item is-wide"><span class="aus-dt-label">思维链 Token</span><span class="aus-dt-val">${tok(h.thinkTokens||0)}</span></div>
                  </div>
                </section>
                <section class="aus-dt-block">
                  <div class="aus-dt-head">费用明细</div>
                  <div class="aus-dt-cost">
                    <div class="aus-dt-cost-row"><span class="aus-dt-label">输入费用</span><span class="aus-dt-cost-val">${in6}</span></div>
                    <div class="aus-dt-cost-row"><span class="aus-dt-label">输出费用</span><span class="aus-dt-cost-val">${out6}</span></div>
                    <div class="aus-dt-cost-row is-total"><span>总费用</span><span class="aus-dt-cost-val">${c6}</span></div>
                  </div>
                </section>
              </div>
              <div class="aus-dt-tabs" role="tablist">
                <button class="aus-tab-btn" data-tab="req" data-ts="${h.timestamp}" data-active="1" role="tab">请求参数</button>
                <button class="aus-tab-btn" data-tab="res" data-ts="${h.timestamp}" role="tab">完整响应</button>
                <button class="aus-tab-btn" data-tab="raw" data-ts="${h.timestamp}" role="tab">Raw 用量</button>
                <button class="aus-tab-btn" data-tab="msg" data-ts="${h.timestamp}" role="tab">消息内容</button>
                <button class="aus-tab-btn" data-tab="diff" data-ts="${h.timestamp}" role="tab">对比</button>
                <button class="aus-dt-wide-btn" type="button" data-ts="${h.timestamp}" title="把详情抽屉加宽，方便看长 JSON">加宽</button>
              </div>
              <div class="aus-tab-content aus-dt-docs" data-content="req-${h.timestamp}" style="display:block;"></div>
              <div class="aus-tab-content aus-dt-docs" data-content="res-${h.timestamp}" style="display:none;"></div>
              <div class="aus-tab-content aus-dt-docs" data-content="raw-${h.timestamp}" style="display:none;"></div>
              <div class="aus-tab-content aus-dt-docs" data-content="msg-${h.timestamp}" style="display:none;"></div>
              <div class="aus-tab-content aus-dt-docs" data-content="diff-${h.timestamp}" style="display:none;"></div>
      </div>
  `;
}

/** 当前已渲染列表的轻量记录索引：懒创建详情面板时按 timestamp 取回整条记录。 */
const historyRenderedEntries = new Map<string, any>();

function bindHistoryDetailPanel(doc: Document, panel: HTMLElement): void {
  panel.querySelectorAll('.aus-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const el = btn as HTMLElement;
      const ts = el.getAttribute('data-ts') || '';
      const tab = el.getAttribute('data-tab') || 'req';
      const root = el.closest('.aus-detail-panel') as HTMLElement | null;
      if (!root) return;
      // 选中态、显隐与惰性填充都在 activateDetailTab 里，打开抽屉时走的也是它
      activateDetailTab(doc, root, tab, ts);
    });
  });
  // 加宽：只是给抽屉挂个 data-wide，宽度全在 style.css 里定，窄屏不加宽
  panel.querySelectorAll('.aus-dt-wide-btn').forEach((btn: any) => {
    btn.addEventListener('click', () => {
      const drawer = doc.getElementById('aus-history-detail') as HTMLElement | null;
      if (!drawer) return;
      const wide = drawer.getAttribute('data-wide') === '1';
      if (wide) { drawer.removeAttribute('data-wide'); btn.removeAttribute('data-active'); }
      else { drawer.setAttribute('data-wide', '1'); btn.setAttribute('data-active', '1'); }
    });
  });
}

/** 打开详情前才把面板补进对应历史卡；已创建（收起过）的复用同一节点。 */
function ensureHistoryDetailPanel(doc: Document, ts: string): HTMLElement | null {
  const host = doc.getElementById('aus-history');
  if (!host) return null;
  const card = host.querySelector('.aus-history-card[data-history-ts="' + ts + '"]') as HTMLElement | null;
  if (!card) return null;
  let panel = card.querySelector('[data-detail="' + ts + '"]') as HTMLElement | null;
  if (panel) return panel;
  const entry = historyRenderedEntries.get(String(ts));
  if (!entry) return null;
  try { card.insertAdjacentHTML('beforeend', historyDetailPanelHTML(entry)); } catch { return null; }
  panel = card.querySelector('[data-detail="' + ts + '"]') as HTMLElement | null;
  if (panel) bindHistoryDetailPanel(doc, panel);
  return panel;
}

function renderHistoryInner(doc: Document, fullHist: any[]) {
  const host = doc.getElementById('aus-history');
  if (!host) return;
  historyRenderedEntries.clear();
  const reopenDetailTs = activeHistoryDetailTs;
  resetHistoryDetailState(doc, true);
  // 列表 DOM 整体重建，详情抽屉里的 JSON 树与原文缓存一并作废
  clearDetailCache();
  const total = fullHist.length;
  if (!total) {
    // 空态的「清除筛选」用独立 id 并在 host 内局部查找：与工具栏「重置筛选」撞 id 时，
    // 全局 getElementById 会命中文档里更靠前的工具栏那枚，这枚按钮就永远没有点击处理。
    host.innerHTML = `<div style="text-align:center;padding:24px;color:var(--ds-text-3);font-size:var(--aus-fs-base);line-height:1.8;">当前筛选无记录<br/><button id="aus-history-empty-reset" style="margin-top:8px;padding:6px 12px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;">清除筛选</button></div>`;
    const reset = host.querySelector('#aus-history-empty-reset') as HTMLButtonElement | null;
    if (reset) reset.onclick = () => applyHistoryFilterReset(doc);
    return;
  }
  const totalPages = Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE));
  if (historyPage > totalPages) historyPage = totalPages;
  if (historyPage < 1) historyPage = 1;
  const start = (historyPage - 1) * HISTORY_PAGE_SIZE;
  const pageHist = fullHist.slice(start, start + HISTORY_PAGE_SIZE);
  const pagerTop = total > HISTORY_PAGE_SIZE ? `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:var(--aus-fs-sm);color:var(--ds-text-2);">
      <span>共 ${total} 条 · 第 ${historyPage}/${totalPages} 页</span>
      <span style="display:flex;gap:6px;">
        <button id="aus-history-prev" ${historyPage<=1?'disabled':''} style="padding:4px 10px;border:1px solid var(--ds-border);border-radius:999px;background:${historyPage<=1?'var(--ds-card)':'var(--ds-card-inner)'};color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:${historyPage<=1?'not-allowed':'pointer'};opacity:${historyPage<=1?'0.5':'1'};display:inline-flex;align-items:center;gap:4px;">${icon('chevron-left', 14)} 上一页</button>
        <button id="aus-history-next" ${historyPage>=totalPages?'disabled':''} style="padding:4px 10px;border:1px solid var(--ds-border);border-radius:999px;background:${historyPage>=totalPages?'var(--ds-card)':'var(--ds-card-inner)'};color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:${historyPage>=totalPages?'not-allowed':'pointer'};opacity:${historyPage>=totalPages?'0.5':'1'};display:inline-flex;align-items:center;gap:4px;">下一页 ${icon('chevron-right', 14)}</button>
      </span>
    </div>` : '';
  const pagerBottom = total > HISTORY_PAGE_SIZE ? `<div style="display:flex;justify-content:center;align-items:center;gap:8px;margin-top:10px;font-size:var(--aus-fs-sm);">
      <button id="aus-history-prev-b" ${historyPage<=1?'disabled':''} style="padding:4px 12px;border:1px solid var(--ds-border);border-radius:999px;background:${historyPage<=1?'var(--ds-card)':'var(--ds-card-inner)'};color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:${historyPage<=1?'not-allowed':'pointer'};opacity:${historyPage<=1?'0.5':'1'};display:inline-flex;align-items:center;gap:4px;">${icon('chevron-left', 14)} 上一页</button>
      <span style="color:var(--ds-text-2);">第 ${historyPage}/${totalPages} 页</span>
      <button id="aus-history-next-b" ${historyPage>=totalPages?'disabled':''} style="padding:4px 12px;border:1px solid var(--ds-border);border-radius:999px;background:${historyPage>=totalPages?'var(--ds-card)':'var(--ds-card-inner)'};color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:${historyPage>=totalPages?'not-allowed':'pointer'};opacity:${historyPage>=totalPages?'0.5':'1'};display:inline-flex;align-items:center;gap:4px;">下一页 ${icon('chevron-right', 14)}</button>
    </div>` : '';
  host.innerHTML = pagerTop + pageHist.map((h: any) => {
    const total = h.total_tokens || 1;
    const hp = ((h.cache_hit_tokens || 0) / total * 100);
    const mp = ((h.cache_miss_tokens || 0) / total * 100);
    const op = ((h.completion_tokens || 0) / total * 100);
    const hps = hp.toFixed(1), mps = mp.toFixed(1), ops = op.toFixed(1);
    const fmtMoney = (v:number,d=4)=>{ try{  return formatMoney(v||0,d);} catch{ return '¥'+(v||0).toFixed(d)+' CNY'; } };
    const c4 = fmtMoney(h.cost||0,4);
    // Token 数字跟随设置里的单位开关；卡片头与列表末位带 title 完整值，详情块用纯文本
    const tokUnit = tokenUnitOf(state.settings);
    const tokT = (v: number) => { const full = tokenTitle(v, tokUnit); return full ? `<span title="${full} tokens">${formatToken(v, tokUnit)}</span>` : formatToken(v, tokUnit); };
    // 记录状态徽标：中断（黄/红）> 估算（黄）> Agent（绿）> 常规（灰）
    const isAgentRecord = String((h as any).origin || '') === 'agent';
    const agentTurnCount = Number((h as any).agentModelTurns) || 0;
    const agentStatusKey = String((h as any).agentStatus || '');
    const agentStatusLabels: Record<string, string> = { completed: '已完成', partial_success: '部分完成', cancelled: '已取消', failed: '失败' };
    const badge = historyBadgeOf(h as any);
    // 估算要按 usageSource 独立判断：中断记录也可能同时是估算补记，
    // 只看角标会把「中断 + 估算」误判成非估算，详情里就不标 token 来源了。
    const isEstimated = isEstimatedEntry(h as any);
    const originTitle = badge.kind === 'interrupted-user'
      ? (isEstimated ? '用户中断：上游没给用量，token 为本地估算' : '用户中断：已有输出，按实际输出记录')
      : badge.kind === 'interrupted-upstream'
        ? (isEstimated ? '上游中断：连接异常且未返回用量，token 为本地估算' : '上游中断：连接异常，已记录到中断前的输出')
        : badge.kind === 'estimated'
          ? '本地估算：上游未返回用量，输入与输出由本地估算得出'
          : isAgentRecord
            ? ['Agent 模式', agentTurnCount > 0 ? agentTurnCount + ' 个模型回合' : '', agentStatusLabels[agentStatusKey] || ''].filter(Boolean).join(' · ')
            : '常规对话';
    // 来源角标与状态角标并排：来源在左（先看「谁发的」），状态在右
    const sourceBadge = sourceBadgeOf(h as any);
    const sourceBadgeHTML = sourceBadge
      ? `<span class="aus-source-badge" style="flex-shrink:0;display:inline-block;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:600;line-height:16px;background:${sourceBadge.background};color:${sourceBadge.color};" title="${esc(sourceBadge.title)}">${esc(sourceBadge.text)}</span>`
      : '';
    const stateBadgeHTML = shouldShowStateBadge(badge, !!sourceBadge)
      ? `<span class="aus-origin-badge" title="${esc(originTitle)}" style="flex-shrink:0;display:inline-block;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:600;line-height:16px;background:${badge.background};color:${badge.color};">${esc(badge.text)}</span>`
      : '';
    const recordDate = new Date(h.timestamp);
    const recordDateText = recordDate.toLocaleDateString('zh-CN');
    const recordTimeText = recordDate.toLocaleTimeString('zh-CN', { hour12: false });
    historyRenderedEntries.set(String(h.timestamp), h);
    return `
    <div class="aus-history-card" data-history-ts="${h.timestamp}" style="padding:10px 12px;background:var(--ds-card);border-radius:var(--ds-radius-card);margin-bottom:8px;font-size:var(--aus-fs-base);">
      <div class="aus-history-card-head" style="display:flex;justify-content:space-between;align-items:center;">
        <div class="aus-history-card-main" style="min-width:0;flex:1;">
          <div class="aus-history-card-title" style="display:flex;align-items:center;gap:6px;font-weight:600;color:var(--ds-text);white-space:nowrap;overflow:hidden;">${sourceBadgeHTML}${stateBadgeHTML}<span class="aus-history-card-model" title="${esc(h.model)}">${esc(h.model)}</span><span class="aus-history-card-time">· ${esc(localTimeHM(h.timestamp))}</span></div>
          <div style="color:var(--ds-text-2);margin-top:2px;">${tokT(h.prompt_tokens || 0)} in · ${tokT(h.completion_tokens || 0)} out · <span title="${esc(rateTitle(h))}">${rateText(h)}</span></div>
        </div>
        <div class="aus-history-card-actions" style="text-align:right;flex-shrink:0;margin-left:8px;display:flex;gap:6px;align-items:center;">
          <div class="aus-history-card-cost">
            <div style="font-weight:700;color:var(--ds-text);">${c4}</div>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="aus-compare-open" data-ts="${h.timestamp}" data-open-tab="diff" data-label="对比" data-model="${esc(h.model || '')}" data-time="${esc(recordDateText + ' ' + recordTimeText)}" style="padding:4px 10px;border:1px solid var(--ds-border);border-radius:var(--ds-radius-pill);background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;">对比</button>
            <button class="aus-detail-toggle" data-ts="${h.timestamp}" data-open-tab="req" data-label="详情" data-model="${esc(h.model || '')}" data-time="${esc(recordDateText + ' ' + recordTimeText)}" style="padding:4px 10px;border:1px solid var(--ds-black);border-radius:var(--ds-radius-pill);background:var(--ds-black);color:var(--ds-black-text);font-size:var(--aus-fs-sm);cursor:pointer;">详情</button>
          </div>
        </div>
      </div>
      <div style="background:var(--ds-border);border-radius:999px;height:6px;overflow:hidden;margin-top:8px;display:flex;">
        <div style="background:var(--aus-token-hit);width:${hp}%;height:100%;"></div>
        <div style="background:var(--aus-token-miss);width:${mp}%;height:100%;"></div>
        <div style="background:var(--aus-token-output);width:${op}%;height:100%;"></div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:var(--aus-fs-sm);margin-top:4px;">
        <div style="display:flex;gap:10px;align-items:center;color:var(--ds-text-2);">
          <span style="display:inline-flex;align-items:center;gap:4px;"><span class="aus-token-dot" style="background:var(--aus-token-hit);"></span><b style="color:var(--ds-text);font-weight:600;">${hps}%</b> 命中</span>
          <span style="display:inline-flex;align-items:center;gap:4px;"><span class="aus-token-dot" style="background:var(--aus-token-miss);"></span><b style="color:var(--ds-text);font-weight:600;">${mps}%</b> 未命中</span>
          <span style="display:inline-flex;align-items:center;gap:4px;"><span class="aus-token-dot" style="background:var(--aus-token-output);"></span><b style="color:var(--ds-text);font-weight:600;">${ops}%</b> 输出</span>
        </div>
        <span style="color:var(--ds-text-2);">${tokT(total)}t</span>
      </div>
    </div>
  `;
  }).join('') + pagerBottom;
  // 模型名固定单行；超宽时按当前可用宽度做中间省略，保留首尾并让时间始终可见
  try { bindHistoryCardModelFit(doc); } catch {}
  // 分页按钮：翻页只替换列表内容，不允许移动页面滚动位置
  const bindPager = (id: string) => {
    const b = doc.getElementById(id) as HTMLButtonElement | null;
    if (!b) return;
    b.onclick = () => {
      const totalPages = Math.max(1, Math.ceil(fullHist.length / HISTORY_PAGE_SIZE));
      const nextPage = historyPage + (id.includes('prev') ? -1 : 1);
      if (nextPage < 1 || nextPage > totalPages) return;
      historyPage = nextPage;
      keepMainScrollPosition(doc, () => renderHistoryInner(doc, fullHist));
    };
  };
  bindPager('aus-history-prev'); bindPager('aus-history-next'); bindPager('aus-history-prev-b'); bindPager('aus-history-next-b');
  // 历史卡上两枚入口：详情（请求参数 Tab）与对比（对比 Tab），共用同一个抽屉
  host.querySelectorAll('.aus-detail-toggle, .aus-compare-open').forEach((btn) => {
    btn.addEventListener('click', () => {
      const el = btn as HTMLElement;
      const ts = el.getAttribute('data-ts');
      if (activeHistoryDetailBtn === el && activeHistoryDetailPanel) { closeHistoryDetail(doc); return; }
      // 详情面板打开时会被搬进抽屉：先立即归还原卡再懒创建 / 复用，避免同卡重复插入面板
      if (activeHistoryDetailPanel) closeHistoryDetail(doc, true);
      const panel = ensureHistoryDetailPanel(doc, ts || '');
      if (!panel) return;
      openHistoryDetail(doc, panel, el, el.getAttribute('data-open-tab') || 'req');
    });
  });
  if (reopenDetailTs) {
    const btn = host.querySelector(`.aus-detail-toggle[data-ts="${reopenDetailTs}"]`) as HTMLElement | null;
    if (!btn) return;
    const panel = ensureHistoryDetailPanel(doc, reopenDetailTs);
    if (panel) openHistoryDetail(doc, panel, btn as HTMLElement);
  }
}

/**
 * 冷库读取失败告警条（#aus-history-cold 是独立容器，不受运行健康提示条的总开关影响）。
 * 读不出来时列表与统计都只剩热区那 MAX_HISTORY 条，必须说明白并给重试入口。
 */
function renderColdReadWarn(doc: Document): void {
  const host = doc.getElementById(COLD_WARN_HOST_ID);
  if (!host) return;
  const failure = getColdReadFailure();
  if (!failure) {
    host.innerHTML = '';
    host.style.display = 'none';
    return;
  }
  host.style.display = 'block';
  host.innerHTML = coldReadWarnHTML(failure, MAX_HISTORY);
  const retry = doc.getElementById(COLD_WARN_RETRY_ID) as HTMLButtonElement | null;
  if (retry) {
    retry.onclick = () => {
      // 先清失败标记再重载：读取成功会自己把状态清空，仍失败则告警条重新亮起
      clearColdReadFailure();
      invalidateHistoryCache();
      historyLoading = false;
      try { refreshUI(); } catch {}
    };
  }
}

function renderHistory(doc: Document, s: any) {
  renderColdReadWarn(doc);
  const host = doc.getElementById('aus-history');
  if (!host) return;
  // 顶部健康提示：最近有「用量为 0 / 没取到用量 / 速率离谱 / 扩展报错」才显示
  // （总开关与已忽略的问题在 renderHistoryHealthBar 内部处理）
  try {
    renderHistoryHealthBar(doc.getElementById('aus-history-health') as HTMLElement | null, {
      history: (s && s.history) || [],
    });
  } catch {}
  let hist: any[] = s.history || [];
  let scope = 'all';
  try {
    scope = (state.settings as any).historyScope || 'all';
    if (scope === 'current') hist = getHistoryForDisplay();
  } catch {}
  if (!hist.length) {
    historyPage = 1;
    invalidateHistoryCache();
    const tip = scope === 'current'
      ? '<div style="text-align:center;padding:16px;color:var(--ds-text-3);font-size:var(--aus-fs-base);line-height:1.8;">当前对话暂无记录<br/><span style="font-size:var(--aus-fs-sm);">已按“当前对话”过滤，旧记录（未关联对话）仅在“全部历史”中可见</span><br/><button id="aus-history-scope-switch" style="margin-top:8px;padding:6px 12px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card-inner);font-size:var(--aus-fs-sm);cursor:pointer;">切换为全部历史</button></div>'
      : '<div style="text-align:center;padding:16px;color:var(--ds-text-3);font-size:var(--aus-fs-base);">暂无历史记录</div>';
    host.innerHTML = tip;
    const btn = doc.getElementById('aus-history-scope-switch') as HTMLButtonElement | null;
    if (btn) btn.onclick = () => {
      (state.settings as any).historyScope = 'all';
      try { (saveHot as any)({ settings: state.settings }); } catch {}
      historyPage = 1;
      try { refreshUI(); } catch {}
    };
    return;
  }
  // 页码越界/对话切换保护：scope 或 currentChatId 变化重置首页，避免跨对话页码错位
  let curChatId: string | null = null;
  try { curChatId = (globalThis as any).SillyTavern?.getContext?.()?.getCurrentChatId?.() || (globalThis as any).SillyTavern?.getContext?.().getCurrentChatId?.call?.(null) || null; } catch {}
  try { if (!curChatId) curChatId = (globalThis as any).SillyTavern?.getContext?.().getCurrentChatId?.() || null; } catch {}
  const scopeKey = scope === 'current' ? `current:${curChatId||''}` : 'all';
  if (historyCacheScope !== scopeKey) {
    historyPage = 1; historyCacheScope = scopeKey; historyFullCache = null; historyFilterIndexCache = null; historyFilterMenuState = null;
    historyLoadSeq += 1; historyLoading = false;
  }
  // 同步先渲染：若已有全量缓存就直接按 30 条/页切缓存；
  // v2 的轻量全量记录已在内存，首次切来也可同步一次画全，不必先画热区再异步补画。
  let fullForRender: any[] = hist;
  if (historyFullCache && historyFullCache.length > hist.length) fullForRender = historyFullCache;
  else if (historyFullCache === null) {
    try {
      const snapshot = repository.peekAllHistoryLite();
      if (snapshot) {
        let full = snapshot;
        if (scope === 'current' && curChatId) full = snapshot.filter((h: any) => h.chatId === curChatId);
        historyFullCache = full;
        fullForRender = full;
      }
    } catch {}
  }
  renderHistoryFilters(fullForRender);
  renderHistoryInner(doc, filteredHistoryForDisplay(fullForRender));
  // 本次已经直接用全量缓存渲染：不再重读，更不再为同一份数据重画第二遍（此前每次切回历史页都会双渲染）
  if (historyFullCache !== null && fullForRender === historyFullCache) return;
  // 异步加载全量（热+冷）以支持 2000 条翻页，加载后若更多数据则二次渲染；统计已用聚合 totals，不受此展示分页影响
  if (historyLoading) return;
  const needFull = hist.length >= HISTORY_PAGE_SIZE || historyFullCache !== null || fullForRender.length >= HISTORY_PAGE_SIZE;
  if (!needFull && hist.length < HISTORY_PAGE_SIZE) return;
  const loadSeq = ++historyLoadSeq;
  historyLoading = true;
  (async () => {
    try {
      // 走 repository 而非直接读 persistence：仓库层会在失败时记录原因并提示一次
      const all: any[] = await repository.getAllHistoryLite();
      if (loadSeq !== historyLoadSeq) return;
      if (!all || !all.length) return;
      let full = all;
      try {
        if (scope === 'current' && curChatId) {
          full = all.filter((h:any)=> h.chatId === curChatId);
        }
      } catch {}
      if (full.length <= hist.length) return;
      historyFullCache = full;
      // 已离开历史页 / 面板已关：只更新缓存，回来时直接复用，不在隐藏容器上白做 DOM
      const pn = doc.getElementById('aus-panel') as HTMLElement | null;
      if (currentView === 'history' && pn && pn.style.display !== 'none') {
        // 若当前页仍指向热数据页，需保持页码但更新总数；筛选栏与列表一起重绘，页面位置不许动
        keepMainScrollPosition(doc, () => {
          renderHistoryFilters(full);
          renderHistoryInner(doc, filteredHistoryForDisplay(full));
        });
      }
    } catch {
      // 冷库读不出来：仓库层已提示一次，这里补一条常驻告警（带重试），别让列表静默变短
      if (loadSeq === historyLoadSeq) { try { renderColdReadWarn(doc); } catch {} }
    } finally { if (loadSeq === historyLoadSeq) historyLoading = false; }
  })();
}

// 顶栏毛玻璃：内容从顶栏底部穿过，滚到顶部之外时才补一条分隔线。
// 只写 data-scrolled 属性，滚动回调走 rAF 节流，避免每帧重排/重绘模糊层。
function syncTopbarState(doc: Document, knownTop?: number): void {
  try {
    const main = doc.getElementById('aus-main') as HTMLElement | null;
    if (!main) return;
    // 切页刚把 scrollTop 归零时调用方直接传 0，避免写完后立即读布局触发同步排版
    const top = typeof knownTop === 'number' ? knownTop : main.scrollTop;
    const on = top > 4 ? '1' : '0';
    for (const id of ['aus-page-header', 'aus-mobile-header']) {
      const bar = doc.getElementById(id);
      if (bar && bar.getAttribute('data-scrolled') !== on) bar.setAttribute('data-scrolled', on);
    }
  } catch {}
}

function bindTopbarScroll(doc: Document): void {
  try {
    const main = doc.getElementById('aus-main') as HTMLElement | null;
    if (!main || main.getAttribute('data-topbar-bound') === '1') return;
    main.setAttribute('data-topbar-bound', '1');
    let raf = 0;
    main.addEventListener('scroll', () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; syncTopbarState(doc); });
    }, { passive: true });
    syncTopbarState(doc);
  } catch {}
}

// 触屏按压反馈：触屏没有 hover，反馈只能靠 pointerdown 在同一帧打上 data-pressed，
// 松手时移除，CSS 侧 120ms 回弹。窄屏的底栏 tab、返回箭头与设置页二级入口都复用这一套。
function bindPressFeedback(doc: Document): void {
  try {
    const sel = '#aus-hamburger-btn, #aus-mobile-back, #aus-bottom-nav .aus-bottom-item, #aus-settings-entries .aus-settings-entry';
    doc.querySelectorAll(sel).forEach((el: any) => {
      const node = el as HTMLElement;
      if (node.getAttribute('data-press-bound') === '1') return;
      node.setAttribute('data-press-bound', '1');
      const press = (on: boolean) => {
        if (on) node.setAttribute('data-pressed', '1');
        else node.removeAttribute('data-pressed');
      };
      node.addEventListener('pointerdown', () => press(true), { passive: true });
      node.addEventListener('pointerup', () => press(false), { passive: true });
      node.addEventListener('pointercancel', () => press(false), { passive: true });
      node.addEventListener('pointerleave', () => press(false), { passive: true });
      // 键盘触发与旧内核兜底：保证点击结束后不残留按压态
      node.addEventListener('click', () => press(false));
      node.addEventListener('blur', () => press(false));
    });
  } catch {}
}

/**
 * 最近一次由 pointerup 接管处理的底栏点按时间戳。
 * 触屏上 click 有两个坑：滑动惯性期间浏览器把这一下点按当成「停止滚动」不再派发 click；
 * 手指在按下与抬起之间挪动几个像素，click 也会落到共同祖先上而不再命中 tab。
 * 因此底栏改为在 pointerup 里按「位移 + 时长」判定点按并直接切页，click 只作为键盘/读屏兜底。
 */
let lastBottomTapAt = 0;

/**
 * 底栏指示胶囊最近一次落位的 x / y（syncBottomNav 写入）。
 * 拖动起点直接从这两个数换算，不去解析 transform 字符串，省掉一个易碎的解析步骤。
 */
let bottomPillX = 0;
let bottomPillY = 0;

/**
 * 底栏点按 + 拖动选中胶囊接管（幂等）：整条底栏只绑一次，用事件委托覆盖内部所有 tab。
 * - 点按：pointerup 里按「位移 + 时长」判定后直接切页，click 只作键盘/读屏兜底；
 * - 拖动：按住选中灰底横向拖动，胶囊跟手移动并预览落点，松手用弹性曲线归位并切到最近的 tab
 *   （纵向为主的滑动不接管，仍然交给页面滚动）。
 */
function bindBottomNavTap(doc: Document): void {
  try {
    const bar = doc.getElementById('aus-bottom-nav') as HTMLElement | null;
    if (!bar || bar.getAttribute('data-tap-bound') === '1') return;
    bar.setAttribute('data-tap-bound', '1');
    // 位移超过 12px 视为滑动，不当作点按；按下超过 800ms 视为长按
    const TAP_SLOP = 12;
    const TAP_MAX_MS = 800;
    // 拖动锁定阈值：横向位移超过 6px 且明显偏横向就抓起胶囊（比点按阈值更松，轻轻一划就能拖）
    const DRAG_LOCK = 6;
    // 松手弹性归位时长，必须与 style.css 里 #aus-bottom-indicator.is-snapping 的过渡时长一致
    const SNAP_MS = 420;
    let item: HTMLElement | null = null;
    let startX = 0;
    let startY = 0;
    let startAt = 0;
    let moved = false;
    let pointerId: number | null = null;
    // 按下点是否落在选中胶囊上：只有从这里按下才允许拖胶囊（按在别的 tab 上一律当普通点按）
    let onPill = false;
    // —— 拖动状态：pill 非空即表示正在拖胶囊 ——
    let pill: HTMLElement | null = null;
    let pillW = BOTTOM_PILL_W;
    let trackW = 0;
    let baseX = 0;
    let slots: Array<{ el: HTMLElement; cx: number }> = [];
    let dropEl: HTMLElement | null = null;
    let snapTimer: any = null;
    const reset = () => { item = null; moved = false; pointerId = null; onPill = false; };

    /** 量一遍底栏与每个 tab 的中心：只在拖动开始与尺寸变化时做，拖动过程中不再触发布局 */
    const measure = (): boolean => {
      const barRect = bar.getBoundingClientRect();
      trackW = barRect.width;
      slots = [];
      bar.querySelectorAll('[data-bottom-nav]').forEach((el: any) => {
        const node = el as HTMLElement;
        const r = node.getBoundingClientRect();
        slots.push({ el: node, cx: r.left - barRect.left + r.width / 2 });
      });
      return !!(trackW && slots.length);
    };
    /** 落点预览：只给非当前 tab 打标记（当前 tab 本身就是选中态，不必再高亮） */
    const paintDrop = (next: HTMLElement | null) => {
      if (dropEl === next) return;
      const prev = dropEl;
      if (prev) prev.removeAttribute('data-pill-target');
      dropEl = next;
      const cur = dropEl;
      if (cur && !cur.classList.contains('active')) cur.setAttribute('data-pill-target', '1');
    };
    /**
     * 按下点是否落在选中胶囊上。胶囊自身是 pointer-events:none（好让点击穿透到 tab），
     * 所以只能按几何位置判断；留 4px 容差，手指按在边缘也能抓住。拿不到尺寸时判 false。
     */
    const hitPill = (x: number, y: number): boolean => {
      const ind = doc.getElementById('aus-bottom-indicator') as HTMLElement | null;
      if (!ind) return false;
      const r = ind.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      const pad = 4;
      return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
    };

    /** 胶囊 x 夹在底栏内，避免拖出边界 */
    const clampX = (x: number) => Math.max(0, Math.min(Math.max(0, trackW - pillW), x));
    const startDrag = (id: number): boolean => {
      // 底栏不在用（桌面 / 移动端兼容 UI 关闭）时不接管拖动
      if (!bottomNavActive(doc)) return false;
      pill = doc.getElementById('aus-bottom-indicator') as HTMLElement | null;
      if (!pill || !measure()) { pill = null; return false; }
      pillW = pill.offsetWidth || BOTTOM_PILL_W;
      baseX = bottomPillX;
      if (snapTimer) { clearTimeout(snapTimer); snapTimer = null; }
      pill.classList.remove('is-snapping');
      pill.classList.add('is-dragging');
      try { if (bar.setPointerCapture) bar.setPointerCapture(id); } catch {}
      return true;
    };
    const moveDrag = (clientX: number) => {
      if (!pill) return;
      const x = clampX(baseX + (clientX - startX));
      // 缩放写进同一个 transform：拖起来时轻微放大，跟手感更明显
      pill.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(bottomPillY) + 'px,0) scale(1.06)';
      const center = x + pillW / 2;
      let best: HTMLElement | null = null;
      let bestGap = Infinity;
      for (const slot of slots) {
        const gap = Math.abs(slot.cx - center);
        if (gap < bestGap) { bestGap = gap; best = slot.el; }
      }
      paintDrop(best);
    };
    const endDrag = (commit: boolean) => {
      const p = pill;
      const target = dropEl;
      pill = null;
      paintDrop(null);
      if (pointerId !== null) {
        try { if (bar.releasePointerCapture) bar.releasePointerCapture(pointerId); } catch {}
      }
      if (!p) return;
      p.classList.remove('is-dragging');
      const slot = target ? slots.find((s) => s.el === target) : undefined;
      // 弹性归位：落到目标 tab 的中心（没有目标就回原位），再交回默认过渡
      const x = clampX(slot ? slot.cx - pillW / 2 : baseX);
      p.classList.add('is-snapping');
      p.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(bottomPillY) + 'px,0)';
      bottomPillX = Math.round(x);
      if (snapTimer) clearTimeout(snapTimer);
      snapTimer = setTimeout(() => {
        snapTimer = null;
        try { p.classList.remove('is-snapping'); } catch {}
      }, SNAP_MS + 40);
      // 松手即算一次「已处理的点按」，压掉随后可能补发的 click，避免二次切页
      lastBottomTapAt = Date.now();
      if (!commit || !slot) return;
      const v = slot.el.getAttribute('data-bottom-nav');
      // 拖到别的 tab 才切页；落回当前 tab 只归位，不触发「重复点 tab 回到顶部」
      if (v && !slot.el.classList.contains('active')) handleBottomTabTap(v as AppView);
    };

    bar.addEventListener('pointerdown', (e: any) => {
      if (e.pointerType === 'mouse' && e.button !== 0) { reset(); return; }
      const target = e.target as HTMLElement | null;
      const hit = target && target.closest ? (target.closest('.aus-bottom-item') as HTMLElement | null) : null;
      if (!hit) { reset(); return; }
      item = hit; startX = e.clientX; startY = e.clientY; startAt = Date.now(); moved = false;
      onPill = hitPill(e.clientX, e.clientY);
      pointerId = typeof e.pointerId === 'number' ? e.pointerId : null;
    }, { passive: true });
    bar.addEventListener('pointermove', (e: any) => {
      if (!item) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > TAP_SLOP || Math.abs(dy) > TAP_SLOP) moved = true;
      if (!pill) {
        // 必须是从胶囊上按下去的才拖；按在别的 tab 上横向划动什么都不做
        if (!onPill) return;
        // 纵向为主的滑动留给页面滚动，只有明显偏横向才接管成「拖胶囊」
        if (!(Math.abs(dx) > DRAG_LOCK && Math.abs(dx) > Math.abs(dy))) return;
        if (!startDrag(pointerId === null ? 0 : pointerId)) return;
      }
      moveDrag(e.clientX);
    }, { passive: true });
    bar.addEventListener('pointercancel', () => {
      if (pill) endDrag(false);
      reset();
    }, { passive: true });
    bar.addEventListener('pointerup', () => {
      if (pill) { endDrag(true); reset(); return; }
      const hit = item;
      const wasMoved = moved;
      const elapsed = Date.now() - startAt;
      reset();
      if (!hit || wasMoved || elapsed > TAP_MAX_MS) return;
      lastBottomTapAt = Date.now();
      const v = hit.getAttribute('data-bottom-nav');
      if (v) handleBottomTabTap(v as AppView);
    }, { passive: true });
  } catch {}
}

export function bindPanel(doc: Document) {
  const q = doc.getElementById('aus-btn-query-balance') as HTMLButtonElement | null;
  if (q) q.onclick = () => queryBalance();
  // 胶囊下拉的打开状态（箭头旋转 / 开合时长）统一由 pill.ts 跟随 DOM 变化标注
  try { initPillState(doc); } catch {}
  // 顶栏毛玻璃的滚动联动（幂等，重复调用只补一次监听）
  bindTopbarScroll(doc);
  // 移动端菜单按钮的按压反馈（幂等）
  bindPressFeedback(doc);
  // 底栏点按接管：滑动期间也能稳定响应（幂等）
  bindBottomNavTap(doc);
}

/** 「移动端兼容 UI」关闭时窄屏回到改造前的侧栏抽屉（含汉堡按钮与遮罩） */
let mobileOpen = false;
/** 由 createPanel 注入：切换「移动端兼容 UI」后立即按新布局重排导航 */
let applyMobileNavModeImpl: (() => void) | null = null;

/** 移动端兼容 UI 开关：true（默认）窄屏用底栏；false 回到改造前的侧栏抽屉 */
function mobileNavMode(): 'bottom' | 'sidebar' {
  try { return (state.settings as any).mobileCompatUi === false ? 'sidebar' : 'bottom'; } catch { return 'bottom'; }
}

/** 窄屏且开启底栏布局时才走底栏语义（指示胶囊 / 返回箭头 / 重复点 tab / 入场动画） */
function bottomNavActive(doc: Document): boolean {
  return isNarrowPanel(doc) && mobileNavMode() === 'bottom';
}

/** 设置页开关调用：把当前选择写到 #aus-panel[data-mobile-nav] 并重排导航，无需刷新页面 */
export function applyMobileNavMode(): void {
  try { applyMobileNavModeImpl?.(); } catch {}
}

/**
 * 面板当前是否按窄屏（底栏）布局渲染。
 * 用 #aus-panel-body 的实际宽度判定；面板未显示（clientWidth 为 0）时回退到窗口宽度。
 */
function isNarrowPanel(doc?: Document): boolean {
  try {
    const d = doc || getDoc();
    const body = d.getElementById('aus-panel-body') as HTMLElement | null;
    if (body && body.clientWidth > 0) return body.clientWidth <= 760;
    return ((window.parent as any)?.innerWidth ?? window.innerWidth) <= 760;
  } catch { return true; }
}

function prefersReducedMotion(): boolean {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { return false; }
}

/**
 * 底栏指示胶囊的兜底尺寸：实际以 #aus-bottom-indicator 量到的 offsetWidth/Height 为准
 * （极短横屏会把胶囊压小），量不到时才回退这两个值，改动须与 style.css 同步。
 */
const BOTTOM_PILL_W = 64;
const BOTTOM_PILL_H = 48;

/**
 * 底栏布局下「先让胶囊起跑、再渲染目标页」。
 * 切换距离远时（概览 ↔ 设置）目标页要新建几十毫秒的 DOM，若和写 transform 落在同一个任务里，
 * 浏览器必须等这轮任务结束才做首次绘制——手感就是「点了先愣一下、胶囊才滑出去」，滑动途中还会被主线程抢帧。
 * 做法：第一帧只强制一次样式计算让过渡真正起跑（此时胶囊已是独立合成层，见 style.css 的 will-change），
 * 第二帧再渲染内容，只晚约 16ms，肉眼不可见。
 */
function renderAfterPillStart(doc: Document, run: () => void): void {
  const ind = doc.getElementById('aus-bottom-indicator') as HTMLElement | null;
  let done = false;
  const fire = (): void => {
    if (done) return;
    done = true;
    try { run(); } catch {}
  };
  const raf: (fn: () => void) => void = typeof requestAnimationFrame === 'function'
    ? (fn: () => void) => { requestAnimationFrame(fn); }
    : (fn: () => void) => { setTimeout(fn, 16); };
  raf(() => {
    // 第一帧只做一次样式计算：让 transform 过渡在本次绘制就起跑（画面此时已是胶囊的起点）
    try { if (ind) void ind.getBoundingClientRect(); } catch {}
    raf(fire);
  });
  // 页面切到后台时 rAF 会被暂停，兜底保证目标页最终一定渲染出来
  setTimeout(fire, 120);
}

/**
 * 底栏指示胶囊跟随当前 tab（切换动画的核心）。
 * 首次定位关掉过渡，避免面板一打开胶囊就从最左侧"飞过来"。
 */
function syncBottomNav(doc: Document, animate: boolean): void {
  try {
    const bar = doc.getElementById('aus-bottom-nav') as HTMLElement | null;
    if (!bar) return;
    let activeEl: HTMLElement | null = null;
    bar.querySelectorAll('[data-bottom-nav]').forEach((el: any) => {
      const on = el.getAttribute('data-bottom-nav') === currentNavKey;
      el.classList.toggle('active', on);
      if (on) activeEl = el as HTMLElement;
    });
    const ind = doc.getElementById('aus-bottom-indicator') as HTMLElement | null;
    if (!ind) return;
    const target = activeEl as HTMLElement | null;
    if (!target) { ind.style.opacity = '0'; return; }
    // 底栏在「移动端兼容 UI」关闭时整体隐藏（display:none），此时量不到位置，直接跳过
    if (!target.offsetWidth) { ind.style.opacity = '0'; return; }
    ind.style.opacity = '1';
    // 胶囊对准整个 tab（图标 + 文字）的中心：只圈住图标会像个悬空的椭圆环，观感很怪
    const barRect = bar.getBoundingClientRect();
    const itemRect = target.getBoundingClientRect();
    if (!barRect.height || !itemRect.width) { ind.style.opacity = '0'; return; }
    const pillW = ind.offsetWidth || BOTTOM_PILL_W;
    const pillH = ind.offsetHeight || BOTTOM_PILL_H;
    const x = Math.round(itemRect.left - barRect.left + itemRect.width / 2 - pillW / 2);
    const y = Math.round(itemRect.top - barRect.top + itemRect.height / 2 - pillH / 2);
    // 记住落位：拖动起点从这里换算（见 bindBottomNavTap）
    bottomPillX = x;
    bottomPillY = y;
    const first = bar.getAttribute('data-ready') !== '1';
    const next = 'translate3d(' + x + 'px,' + y + 'px,0)';
    if (!animate || first) {
      const prev = ind.style.transition;
      ind.style.transition = 'none';
      ind.style.transform = next;
      void ind.offsetWidth;
      ind.style.transition = prev;
      bar.setAttribute('data-ready', '1');
    } else {
      ind.style.transform = next;
    }
  } catch {}
}

/**
 * 侧栏 / 底栏高亮 + 二级页返回箭头显隐：切页与窗口尺寸变化共用。
 * bottom=true 表示当前是底栏布局（窄屏 + 移动端兼容 UI 开启）：二级页的高亮归到「设置」并显示返回箭头；
 * bottom=false 是桌面侧栏或「移动端兼容 UI」关闭后的原侧栏抽屉，直接按当前视图高亮，也没有返回箭头。
 */
function paintNavState(doc: Document, bottom: boolean, animate: boolean): void {
  // 底栏布局：一律归父级 tab（设置二级页 → settings、对话展示管理 → overview）；
  // 桌面侧栏：设置二级页有自己的导航项（要高亮自身），对话展示管理没有导航项，归到父级「概览」。
  // 「对话展示管理」与「请求日志」没有自己的导航项：底栏高亮跟着进入前的来源页走
  // （对话展示管理从设置进入就高亮「设置」，请求日志从历史进入就高亮「历史」）
  const navSource = viewSourceOf(currentView);
  // 二级页按「进入来源链」解析到真正的根 tab：其他请求 ← 请求日志 ← 历史 / 设置。
  // 只取 parentTabOf(viewSourceOf(view)) 会在两级嵌套时停在中间的日志页上（进而恒算成「设置」）。
  currentNavKey = bottom || !isSettingsChild(currentView) ? tabOf(currentView) : navSource;
  try {
    doc.querySelectorAll('#aus-sidebar [data-nav]').forEach((el: any) => {
      const v = el.getAttribute('data-nav');
      el.classList.toggle('active', v === currentNavKey);
    });
  } catch {}
  if (bottom) syncBottomNav(doc, animate);
  const backBtn = doc.getElementById('aus-mobile-back') as HTMLElement | null;
  if (backBtn) backBtn.style.display = bottom && isChildView(currentView) ? 'flex' : 'none';
}

/**
 * 底栏 tab 点击语义：
 * - 桌面端（底栏不显示）直接切页；
 * - 窄屏换 tab → 切到该 tab 的**根页**（不记忆上次停留的二级页）；
 * - 窄屏重复点当前 tab → 二级页回根页，已在根页则回到顶部。
 */
function handleBottomTabTap(target: AppView): void {
  const doc = getDoc();
  // 底栏不显示（桌面 / 移动端兼容 UI 关闭）时它就是普通切页
  if (!bottomNavActive(doc)) { switchView(target); return; }
  // 「对话展示管理」「请求日志」「其他请求」没有自己的 tab：归属要按进入前的来源页算
  // （从趋势进 → 趋势、从设置进 → 设置、其他请求 → 请求日志的来源页），
  // 与 paintNavState 的底栏高亮共用 tabOf，否则点「概览」会被误判成重复点当前 tab，只回上一页。
  const currentTab = tabOf(currentView);
  const action = resolveTabTap(target, currentView, isChildView(currentView), currentTab);
  // 换 tab 一律进入该 tab 的根页：设置下的二级页（钱包 / 使用说明 / 关于）只能从设置主页的入口进，
  // 不按「上次停在哪个二级页」恢复 —— 否则「关于 → 历史 → 设置」会直接落回关于页，用户以为设置列表进不去。
  if (action === 'switch') { switchView(target); return; }
  // 二级页重复点当前 tab：回到自己的父级根页（设置二级页 → 设置、对话展示管理 → 概览）
  if (action === 'pop-root') { switchView(returnFromChild()); return; }
  try {
    const main = doc.getElementById('aus-main') as HTMLElement | null;
    if (main) main.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    const contentBody = doc.getElementById('aus-content-body') as HTMLElement | null;
    if (contentBody) contentBody.scrollTop = 0;
  } catch {}
}

/**
 * 侧栏抽屉显隐（仅「移动端兼容 UI」关闭时的窄屏：原侧栏抽屉 + 汉堡 + 遮罩，与改造前实现一致）。
 * 滑动/淡入淡出动画全部由 style.css 提供，这里只管 class 与遮罩可点性。
 */
function syncMobileSidebar(doc: Document): void {
  try {
    const sb = doc.getElementById('aus-sidebar') as HTMLElement | null;
    if (!sb) return;
    const ov = doc.getElementById('aus-sidebar-overlay') as HTMLElement | null;
    if (isNarrowPanel(doc) && mobileNavMode() === 'sidebar') {
      sb.classList.toggle('is-open', mobileOpen);
      if (ov) {
        ov.classList.toggle('is-open', mobileOpen);
        ov.style.display = '';
        ov.onclick = mobileOpen ? () => { mobileOpen = false; syncMobileSidebar(doc); } : null;
      }
      // 窄屏强制还原完整导航，避免宽屏折叠残留的 inline 隐藏
      const brand = doc.getElementById('aus-brand') as HTMLElement | null;
      if (brand) brand.style.removeProperty('display');
      doc.querySelectorAll('#aus-sidebar .aus-nav-label').forEach((el: any) => { (el as HTMLElement).style.removeProperty('display'); });
      doc.querySelectorAll('#aus-sidebar .aus-nav-item').forEach((el: any) => {
        const c = el as HTMLElement;
        c.style.removeProperty('justify-content');
        c.style.removeProperty('padding');
      });
      sb.style.removeProperty('width');
      sb.style.removeProperty('min-width');
      sb.style.removeProperty('max-width');
    } else {
      sb.classList.remove('is-open');
      if (ov) {
        ov.classList.remove('is-open');
        ov.style.display = 'none';
        ov.onclick = null;
      }
    }
  } catch {}
}

/**
 * 视图的真实归属页：没有自己导航项的二级页按进入前的来源页算。
 * 「对话展示管理」（概览/趋势/设置三处入口）、「请求日志」（设置/历史两处入口）与
 * 「其他请求」（请求日志页一处入口）都走这里；后者的来源是日志页，故归属要再回溯一层（见 tabOf）。
 */
function viewSourceOf(view: AppView): AppView {
  if (view === 'chat-manage') return chatManageOrigin;
  if (view === 'model-manage') return modelManageOrigin;
  if (view === 'log') return logOrigin;
  if (view === 'tap') return tapOrigin;
  return view;
}

/** 视图最终归属的底栏 tab：按「进入来源链」解析到底（其他请求 ← 请求日志 ← 历史 / 设置） */
function tabOf(view: AppView): AppView {
  return tabOfView(view, viewSourceOf);
}

/** 二级页「返回」目标：对话展示管理 / 请求日志 / 其他请求回到进入前的来源页，其余回到自己的父级根页 */
function returnFromChild(): AppView {
  if (currentView === 'chat-manage') return chatManageOrigin;
  if (currentView === 'model-manage') return modelManageOrigin;
  if (currentView === 'log') return logOrigin;
  if (currentView === 'tap') return tapOrigin;
  return childParentOf(currentView) ?? 'settings';
}

/** 进入对话展示管理页并记住来源（概览 / 趋势预测 / 设置三处入口共用） */
function openChatManage(from: AppView): void {
  chatManageOrigin = from;
  switchView('chat-manage');
}

/** 进入请求日志页并记住来源（设置页「问题反馈 / 请求日志」与历史记录页工具栏两处入口共用） */
function openRequestLog(from: AppView): void {
  logOrigin = from;
  switchView('log');
}

/** 进入「模型展示管理」页并记住来源（统计页「模型汇总」标题右侧与设置页两处入口共用） */
function openModelManage(from: AppView): void {
  modelManageOrigin = from;
  switchView('model-manage');
}

/** 进入「其他请求」页并记住来源（请求日志页工具栏唯一入口，返回时回到日志页） */
function openTap(from: AppView): void {
  tapOrigin = from;
  switchView('tap');
}

function switchView(view: AppView, opts?: { track?: boolean; back?: boolean }) {
  // 切页先退出图表全屏：全屏层盖着整块面板，不退出会挡在目标页上面
  try { exitChartFullscreen(); } catch {}
  // 切页时先把图表悬浮窗收掉：页面隐藏后浮层仍留在 DOM 里，回到该页会“凭空”浮着一张旧卡片
  try { hideAllChartTooltips(); } catch {}
  const prevView = currentView;
  currentView = view;
  // 离开钱包页时收起所有已展开的钱包，下次进入保持默认收起
  if (prevView === 'wallet' && view !== 'wallet') {
    try { repository.collapseAllWallets(); } catch {}
  }
  // 匿名使用统计：页面使用率（仅本地累加，关闭面板时统一上报）
  // 只有「用户真的看到这个页面」才计数：构建面板时的初始化切换必须传 track:false，
  // 否则每次酒馆页面加载都会凭空记 1 次概览浏览并开始计时，上报后变成
  // 「opens=0 却有 1 次概览浏览 + 一段挂机时长」的稀疏记录（数据库里约六成 device_daily 行）。
  if (opts?.track !== false) { try { trackPage(view); } catch {} }
  const doc = getDoc();
  const bottom = bottomNavActive(doc);
    // 切页要立刻干净，不等收起动画
    if (view !== 'history') closeHistoryDetail(doc, true);
  doc.querySelectorAll('[data-view]').forEach((el: any) => {
    const v = el.getAttribute('data-view');
    const on = v === view;
    el.style.display = on ? 'block' : 'none';
    // 瞬时切换：不再走"先透明再淡入"，避免点击后有一小段延迟感
    if (on) { el.style.transition = 'none'; el.style.opacity = '1'; }
    // 入场动画桌面与窄屏都播（原先只有底栏布局播，桌面是硬切）
    if (on && view !== prevView) playViewEnter(el as HTMLElement);
  });
  // 所有视图共用 #aus-main 作为滚动容器，切换页面时必须把滚动位置归零，
  // 否则会沿用上一页的 scrollTop，出现"切过去直接显示页面中部"的问题。
  try {
    for (const id of ['aus-main', 'aus-content-body']) {
      const scroller = doc.getElementById(id) as HTMLElement | null;
      if (!scroller) continue;
      scroller.scrollTop = 0;
      scroller.scrollLeft = 0;
    }
  } catch {}
  syncTopbarState(doc, 0);
  // 侧栏/底栏高亮（底栏布局下二级页归到「设置」）+ 二级页返回箭头
  paintNavState(doc, bottom, bottom);
  const titleText = viewTitle(view);
  const titleEl = doc.getElementById('aus-page-title');
  const mobileTitleEl = doc.getElementById('aus-mobile-page-title');
  if (titleEl) titleEl.textContent = titleText;
  if (mobileTitleEl) mobileTitleEl.textContent = titleText;
  // 只渲染目标视图：原先每次点击都全量 refreshUI（历史/概览/统计/预测/钱包五页，其中两页要重建 ECharts），
  // 再叠加 60ms 定时器二次渲染，是点击卡顿与延迟的主要来源；数据变更仍由 refreshUI 统一刷新。
  const renderTargetView = () => {
    // 连点/快速切换时旧的延迟渲染作废，只渲染最后停留的那一页
    if (currentView !== view) return;
    try { renderAppView(doc, view); } catch {}
  };
  // 底栏布局下切到别的页时，先把指示胶囊送上轨道（原因见 renderAfterPillStart 注释）；
  // 桌面端同样不把「动画起跑」和「建 DOM / 建 ECharts」挤在同一个任务里——
  // 否则主线程被渲染占住，浏览器首次绘制时动画已推进到中段，看起来就是"内容直接出现"。
  const animateIn = view !== prevView;
  if (animateIn && bottom) renderAfterPillStart(doc, renderTargetView);
  else if (animateIn) {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(renderTargetView);
    else renderTargetView();
  } else renderTargetView();
  // 图表容器宽度兜底：首次显示若尚未完成布局，下一帧补渲染一次（替代原先 60ms/80ms 定时器）
  if (view === 'stats' || view === 'forecast') {
    requestAnimationFrame(() => {
      try {
        const chartEl = doc.getElementById(view === 'stats' ? 'aus-stats-chart' : 'aus-forecast-main-chart');
        if (chartEl && (chartEl.clientWidth === 0 || chartEl.clientHeight === 0)) {
          if (view === 'stats') renderStatsView();
          else Promise.resolve(renderForecastView()).catch(() => {});
        }
      } catch {}
    });
  }
}

/**
 * 移动端浏览器的「浏览器工具栏」不占布局视口：Edge（安卓版把地址栏放底部）/ Chrome 的
 * 100vh 与 window.innerHeight 取的是「工具栏收起」的大视口，比真正可见的区域高出一个工具栏，
 * 于是面板底栏（position:absolute;bottom:0）正好落在工具栏背后——既看不见也点不到。
 * visualViewport.height 才是此刻真正可见的高度，面板按它收一下就能贴住可见底部。
 * 双指缩放（scale≠1）时不动，避免面板被反复裁切、内容重排。
 */
function visibleViewportHeight(): number | null {
  try {
    const vv = (getDoc().defaultView as any)?.visualViewport;
    if (!vv || !(vv.height > 0)) return null;
    const scale = typeof vv.scale === 'number' ? vv.scale : 1;
    if (Math.abs(scale - 1) > 0.01) return null;
    return vv.height;
  } catch { return null; }
}

/** 把 #aus-overlay / #aus-panel 的高度贴到当前可视视口（工具栏显隐、键盘弹出都会变） */
function syncViewportHeight() {
  const doc = getDoc();
  const h = visibleViewportHeight();
  const supportsDvh = (() => { try { return !!(window.CSS && CSS.supports && CSS.supports('height', '100dvh')); } catch { return false; } })();
  for (const id of ['aus-overlay', 'aus-panel']) {
    const node = doc.getElementById(id) as HTMLElement | null;
    if (!node) continue;
    // 拿不到可视视口（旧内核 / 缩放中）：退回整块视口高度，dvh 优先
    node.style.height = h == null ? (supportsDvh ? '100dvh' : '100vh') : `${Math.round(h)}px`;
  }
}

function positionPanel() {
  // 已改为 fixed，无需手动跟随滚动；保留空实现以兼容旧调用
  // 但浏览器工具栏（移动端底部地址栏）显隐会改可视视口高度，底栏必须始终贴在可见底部
  try { syncViewportHeight(); } catch {}
  try { syncHistoryDetailInteraction(getDoc()); } catch {}
  try {
    const doc = getDoc();
    const charts: any[] = [];
    // 触发图表自适应（解决 resize 不重算）
    for (const id of ['aus-stats-chart','aus-chart-token','aus-chart-cost','aus-chart-hit','aus-chart-req','aus-chart-dur','aus-chart-pie','aus-chart-model-token','aus-chart-model-req','aus-forecast-main-chart','aus-forecast-hit-chart','aus-forecast-cost-chart']) {
      const el = doc.getElementById(id) as any;
      // 显式带尺寸：init 时给过兜底宽高的图（扩展图 / 模型趋势）无参 resize 不会重算容器尺寸
      const chart = el && (el as any).__echarts_instance;
      const w = el ? Number(el.clientWidth) || 0 : 0;
      const h = el ? Number(el.clientHeight) || 0 : 0;
      if (chart && w > 0 && h > 0) try { chart.resize({ width: w, height: h }); } catch {}
    }
  } catch {}
}

export function createPanel() {
  if (panelCreated) return;
  const doc = getDoc();
  if (doc.getElementById('aus-panel')) { panelCreated = true; return; }
  panelCreated = true;
  const theme = (state.settings as any).theme || 'light';
  const overlay = doc.createElement('div');
  overlay.id = 'aus-overlay';
  overlay.setAttribute('data-extension', 'api-usage-stat');
  overlay.setAttribute('data-ds-theme', theme);
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;height:100dvh;background:var(--ds-overlay);z-index:100000;display:none;opacity:0;transition:opacity 0.2s;';
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closePanel(); });
  const panel = doc.createElement('div');
  panel.id = 'aus-panel';
  panel.setAttribute('data-extension', 'api-usage-stat');
  panel.setAttribute('data-ds-theme', theme);
  // 窄屏布局二选一：bottom=底部标签栏（移动端兼容 UI 开启）/ sidebar=改造前的侧栏抽屉
  panel.setAttribute('data-mobile-nav', mobileNavMode());
  panel.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;height:100dvh;z-index:100001;background:var(--ds-panel-bg);color:var(--ds-text);font-family:\'Microsoft YaHei\',\'微软雅黑\',system-ui,-apple-system,sans-serif;display:none;flex-direction:column;overflow:hidden;transform:none;filter:none;will-change:auto;';
  panel.innerHTML = `
    <div id="aus-mobile-header" style="display:none;height:56px;align-items:center;padding:0 16px;flex-shrink:0;">
      <button id="aus-hamburger-btn" title="菜单" style="display:none;width:28px;height:28px;align-items:center;justify-content:center;background:transparent;border:none;cursor:pointer;color:var(--ds-text);padding:0;flex-shrink:0;">${icon('menu', 22)}</button>
      <button id="aus-mobile-back" title="返回" style="display:none;">${icon('chevron-left', 20)}</button>
      <span id="aus-mobile-brand" style="margin-left:12px;font-size:var(--aus-fs-base);font-weight:700;color:var(--ds-text);white-space:nowrap;flex-shrink:0;">API用量统计</span>
      <span id="aus-mobile-page-title" style="margin-left:10px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--aus-fs-base);font-weight:600;color:var(--ds-text-2);">用量概览</span>
      <button id="aus-mobile-panel-close" title="关闭" style="margin-left:auto;width:32px;height:32px;padding:0;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;line-height:1;flex-shrink:0;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card-inner);color:var(--ds-text-2);cursor:pointer;font-size:var(--aus-fs-base);">${icon('close', 16)}</button>
    </div>
    <div id="aus-panel-body" style="flex:1;display:flex;flex-direction:row;overflow:hidden;min-height:0;">
    <div id="aus-sidebar" style="width:260px;flex-shrink:0;background:var(--ds-sidebar-bg);border-right:1px solid var(--ds-border);display:flex;flex-direction:column;overflow:hidden;">
      <div id="aus-brand-row" style="height:56px;display:flex;align-items:flex-start;justify-content:space-between;padding:0 14px;flex-shrink:0;">
        <div style="display:flex;align-items:flex-start;gap:12px;min-width:0;margin-top:18px;" id="aus-brand">
          <span class="aus-brand-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;color:var(--ds-orange);">${icon('brand', 18)}</span>
          <div style="display:flex;flex-direction:column;min-width:0;">
            <span style="font-size:15px;font-weight:700;line-height:20px;color:var(--ds-text);white-space:nowrap;">API用量统计</span>
            <span style="font-size:var(--aus-fs-sm);line-height:16px;color:var(--ds-text-2);white-space:nowrap;">v${appVersionText()}${appBuildText() ? ' · b' + appBuildText() : ''}</span>
          </div>
        </div>
        <button id="aus-sidebar-toggle" style="width:30px;height:30px;margin-top:13px;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card-inner);color:var(--ds-text-2);cursor:pointer;flex-shrink:0;font-size:var(--aus-fs-base);padding:0;line-height:1;">${icon('chevron-left', 14)}</button>
      </div>
      <div style="flex:1;overflow:auto;padding:10px;display:flex;flex-direction:column;gap:4px;">
        <div class="aus-nav-group" style="display:flex;flex-direction:column;gap:4px;">
          <div class="aus-nav-item active" data-nav="overview" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon('overview')}</span><span class="aus-nav-label">用量概览</span></div>
          <div class="aus-nav-item" data-nav="stats" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon('stats')}</span><span class="aus-nav-label">用量统计</span></div>
          <div class="aus-nav-item" data-nav="history" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon('history')}</span><span class="aus-nav-label">历史记录</span></div>
          <div class="aus-nav-item" data-nav="forecast" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon('forecast')}</span><span class="aus-nav-label">趋势预测</span></div>
          <div class="aus-nav-item" data-nav="wallet" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon('wallet')}</span><span class="aus-nav-label">钱包</span></div>
        </div>
        <div style="flex:1;"></div>
        <div class="aus-nav-group" style="display:flex;flex-direction:column;gap:4px;border-top:1px solid var(--ds-border);padding-top:10px;">
          <div class="aus-nav-item" data-nav="settings" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon('settings')}</span><span class="aus-nav-label">设置</span></div>
          <div class="aus-nav-item" data-nav="help" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon('help')}</span><span class="aus-nav-label">使用说明</span></div>
          <div class="aus-nav-item" data-nav="about" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon('about')}</span><span class="aus-nav-label">关于</span><span id="aus-nav-update-badge" data-update-badge="1" data-on="0" title="检测到新版本，点击查看关于页">新版本</span></div>
        </div>
      </div>
    </div>
    <div style="flex:1;display:flex;flex-direction:column;overflow:hidden;background:var(--ds-panel-bg);position:relative;">
      <div id="aus-page-header" style="flex-shrink:0;height:56px;display:flex;align-items:flex-start;justify-content:space-between;padding:0 20px;">
        <span id="aus-page-title" style="font-size:var(--aus-fs-base);font-weight:600;line-height:20px;margin-top:18px;color:var(--ds-text);">用量概览</span>
        <button id="aus-panel-close" style="width:32px;height:32px;margin-top:12px;padding:0;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;line-height:1;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card-inner);color:var(--ds-text-2);cursor:pointer;font-size:var(--aus-fs-base);">${icon('close', 16)}</button>
      </div>
      <div id="aus-content-body" style="flex:1;display:flex;flex-direction:row;overflow:hidden;min-height:0;position:relative;">
      <div id="aus-main" style="flex:1;min-width:0;overflow:auto;padding:20px;background:var(--ds-panel-bg);">
        <div style="max-width:1100px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:16px;">
           <div data-view="overview">
             <div id="aus-annual-banner" style="display:none;"></div>
             <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--aus-block-gap, 12px);">
              <div class="ds-card aus-overview-balance-card" style="position:relative;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><div class="ds-card-title">充值余额</div><div id="aus-overview-wallet-btn" class="aus-pill aus-pill-sm"><span style="color:var(--ds-text-2);">余额口径</span><span id="aus-overview-wallet-label" style="font-weight:600;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部钱包合计</span>${icon('chevron-down', 14)}</div><div id="aus-overview-wallet-dropdown" style="display:none;position:absolute;top:44px;right:10px;z-index:20;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.12);padding:6px;min-width:190px;max-height:260px;"></div></div><div class="ds-card-val" id="aus-balance">¥0.00<small>CNY</small></div><div id="aus-balance-remaining" style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);margin-top:6px;min-height:16px;"></div><div style="margin-top:8px;display:flex;gap:6px;"><button id="aus-btn-query-balance" class="ds-btn-pill" style="padding:6px 12px;font-size:var(--aus-fs-sm);">查询余额</button><button id="aus-btn-export" style="padding:6px 10px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;">导出记录</button><button id="aus-btn-import" style="padding:6px 10px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;">导入记录</button></div></div>
              <div class="ds-card"><div class="ds-card-title">累计消费</div><div class="ds-card-val" id="aus-total-cost">¥0.0000<small>CNY</small></div><div style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);margin-top:2px;" id="aus-total-tokens">0 tokens</div></div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--aus-block-gap, 12px);margin-top:var(--aus-block-gap, 12px);">
              <div class="ds-card" id="aus-overview-history"></div>
              <div class="ds-card" id="aus-overview-spend"></div>
            </div>
            <div id="aus-overview-four" style="display:grid;grid-template-columns:repeat(4,1fr);gap:var(--aus-block-gap, 12px);margin-top:var(--aus-block-gap, 12px);"></div>
            <div id="aus-heatmap-card-overview" class="ds-card" style="margin-top:var(--aus-block-gap, 12px);width:100%;max-width:100%;overflow:hidden;box-sizing:border-box;">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-wrap:wrap;gap:8px;">
                <div style="font-size:var(--aus-fs-base);font-weight:600;color:var(--ds-text);">Token 使用量热力图</div>
                <div id="aus-heatmap-legend-overview" style="display:flex;align-items:center;gap:3px;font-size:var(--aus-fs-sm);color:var(--ds-text-3);"></div>
              </div>
              <div style="display:flex;gap:0;overflow:hidden;max-width:100%;box-sizing:border-box;">
                <div id="aus-heatmap-labels-overview" style="flex-shrink:0;padding:4px 0"></div>
                <div id="aus-heatmap-scroll-overview" style="overflow-x:auto;overflow-y:hidden;flex:1;min-width:0;max-width:100%;padding:4px 0;cursor:grab;scrollbar-width:thin;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;">
                  <div id="aus-heatmap-container-overview" style="display:inline-block;min-width:max-content;"></div>
                </div>
              </div>
              <div style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);margin-top:6px;display:flex;justify-content:space-between;">
                <span>按日聚合 Token（深绿=高用量，展示近 2 年）</span>
                <span style="color:var(--ds-text-2);">悬停查看日期</span>
              </div>
            </div>
            <div id="aus-chat-summary-overview" class="ds-card" style="margin-top:var(--aus-block-gap, 12px);">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
                <div style="font-size:var(--aus-fs-base);font-weight:600;color:var(--ds-text);">按对话统计</div>
                <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span id="aus-chat-manage-count" style="display:none;font-size:var(--aus-fs-xs);color:var(--ds-text-3);white-space:nowrap;"></span>
                  <button id="aus-chat-manage-btn" type="button" class="aus-manage-chat-btn" title="设置哪些对话出现在按对话统计表与各页「对话」下拉中（不影响数据统计）">${icon('menu', 14)}管理对话</button>
                </div>
              </div>
              <div class="aus-table-scroll" data-scroll-x="1">
                <table style="width:100%;border-collapse:collapse;font-size:var(--aus-fs-sm);white-space:nowrap;min-width:720px;">
                <thead><tr style="color:var(--ds-text-2);border-bottom:1px solid var(--ds-border);text-align:right;"><th style="text-align:left;padding:6px 8px;">对话</th><th data-sort-key="count" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">轮次<span class="aus-sort-ind"></span></th><th data-sort-key="hit" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">命中<span class="aus-sort-ind"></span></th><th data-sort-key="miss" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">未命中<span class="aus-sort-ind"></span></th><th data-sort-key="out" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">输出<span class="aus-sort-ind"></span></th><th data-sort-key="total" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">总 Tokens<span class="aus-sort-ind"></span></th><th data-sort-key="cost" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">总费用<span class="aus-sort-ind"></span></th><th data-sort-key="avgTokens" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">平均 Token/轮<span class="aus-sort-ind"></span></th><th data-sort-key="avgHitRate" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">平均命中率<span class="aus-sort-ind"></span></th></tr></thead>
                <tbody id="aus-chat-summary-tbody"><tr><td colspan="9" style="text-align:center;padding:16px;color:var(--ds-text-3);">暂无数据</td></tr></tbody>
                </table>
              </div>
              <div style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);margin-top:6px;">默认按总 Tokens 倒序，点击表头可切换排序 · 数据来源为全部历史（不受统计页筛选影响）· 点「管理对话」可隐藏不常看的对话</div>
            </div>
            </div>
           <div data-view="chat-manage" style="display:none;">
             <div id="aus-chat-manage-body"></div>
           </div>
           <div data-view="model-manage" style="display:none;">
             <div id="aus-model-manage-body"></div>
           </div>
           <div data-view="tap" style="display:none;">
             <div id="aus-tap-root"></div>
           </div>
          <div data-view="log" style="display:none;">
            <div id="aus-log-body"></div>
          </div>
          <div data-view="stats" style="display:none;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:var(--aus-block-gap, 12px);position:relative;flex-wrap:wrap;">
              <div class="aus-stats-filter">
                <div id="aus-range-btn" class="aus-pill"><span style="color:var(--ds-text-2);">时间维度</span><span id="aus-range-label" style="font-weight:600;color:var(--ds-text);">近 30 天</span>${icon('chevron-down', 14)}</div>
                <div id="aus-range-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);overflow:hidden;flex-direction:row;">
                  <div class="aus-range-menu">
                    <div data-range="all" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">全部</div>
                    <div data-range="today" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">今天</div>
                    <div data-range="yesterday" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">昨天</div>
                    <div data-range="7d" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">近 7 天</div>
                    <div data-range="30d" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">近 30 天</div>
                    <div data-range="month" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">本月</div>
                    <div data-range="lastMonth" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">上月</div>
                    <div data-range="custom" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">自定义</div>
                  </div>
                  <div id="aus-date-calendar"></div>
                </div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-type-btn" class="aus-pill"><span style="color:var(--ds-text-2);">请求类型</span><span id="aus-type-label" style="font-weight:600;color:var(--ds-text);">全部</span>${icon('chevron-down', 14)}</div>
                <div id="aus-type-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:150px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-model-btn" class="aus-pill"><span style="color:var(--ds-text-2);">模型</span><span id="aus-model-label" style="font-weight:600;color:var(--ds-text);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon('chevron-down', 14)}</div>
                <div id="aus-model-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:180px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-chat-btn" class="aus-pill"><span style="color:var(--ds-text-2);">对话</span><span id="aus-chat-label" style="font-weight:600;color:var(--ds-text);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon('chevron-down', 14)}</div>
                <div id="aus-chat-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-endpoint-btn" class="aus-pill"><span style="color:var(--ds-text-2);">接入类型</span><span id="aus-endpoint-label" style="font-weight:600;color:var(--ds-text);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon('chevron-down', 14)}</div>
                <div id="aus-endpoint-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-width:320px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-credential-btn" class="aus-pill"><span style="color:var(--ds-text-2);">API 密钥</span><span id="aus-credential-label" style="font-weight:600;color:var(--ds-text);max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon('chevron-down', 14)}</div>
                <div id="aus-credential-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-width:320px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div id="aus-stats-filter-reset" class="aus-filter-reset" title="重置筛选" aria-label="重置筛选" style="display:flex;align-items:center;gap:6px;border:1px solid var(--ds-border);border-radius:999px;background:transparent;color:var(--ds-text-2);cursor:pointer;margin-left:auto;">${icon('refresh', 14)}<span>重置筛选</span></div>
            </div>
            <div id="aus-stats-three" style="display:grid;grid-template-columns:repeat(3,1fr);gap:var(--aus-block-gap, 12px);">
              <div class="ds-card"><div style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);">消费金额</div><div id="aus-stats-cost" style="font-size:22px;font-weight:700;color:var(--ds-text);margin-top:6px;">¥0.00 CNY</div></div>
              <div class="ds-card"><div style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);">API 请求次数</div><div id="aus-stats-req" style="font-size:22px;font-weight:700;color:var(--ds-text);margin-top:6px;">0</div></div>
              <div class="ds-card"><div style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);">Tokens</div><div id="aus-stats-tok" style="font-size:22px;font-weight:700;color:var(--ds-text);margin-top:6px;">0</div></div>
            </div>
            <div id="aus-stats-four" style="display:grid;grid-template-columns:repeat(4,1fr);gap:var(--aus-block-gap, 12px);margin-top:var(--aus-block-gap, 12px);"></div>
            <div id="aus-model-summary" class="ds-card" style="margin-top:var(--aus-block-gap, 12px);">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
                <div style="font-size:var(--aus-fs-base);font-weight:600;color:var(--ds-text);">模型汇总</div>
                <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span id="aus-model-manage-count" style="display:none;font-size:var(--aus-fs-xs);color:var(--ds-text-3);white-space:nowrap;"></span>
                  <button id="aus-model-manage-btn" type="button" class="aus-manage-chat-btn" title="设置哪些模型出现在模型汇总表与各页「模型」下拉中（不影响数据统计）">${icon('menu', 14)}管理模型</button>
                </div>
              </div>
              <div class="aus-table-scroll" data-scroll-x="1">
                <table style="width:100%;border-collapse:collapse;font-size:var(--aus-fs-sm);white-space:nowrap;">
                <thead><tr style="color:var(--ds-text-2);border-bottom:1px solid var(--ds-border);text-align:right;"><th style="text-align:left;padding:6px 8px;">模型</th><th data-sort-key="count" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">调用次数<span class="aus-sort-ind"></span></th><th data-sort-key="hit" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">输入(命中)<span class="aus-sort-ind"></span></th><th data-sort-key="miss" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">输入(未命中)<span class="aus-sort-ind"></span></th><th data-sort-key="out" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">输出<span class="aus-sort-ind"></span></th><th data-sort-key="total" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">总 Tokens<span class="aus-sort-ind"></span></th><th data-sort-key="cost" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">总成本<span class="aus-sort-ind"></span></th><th data-sort-key="avgCost" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">平均成本<span class="aus-sort-ind"></span></th><th data-sort-key="avgDur" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">平均耗时<span class="aus-sort-ind"></span></th><th data-sort-key="avgRate" title="点击排序 · 含非流式/首字缺失记录的估算值" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">平均速率<span class="aus-sort-ind"></span></th></tr></thead>
                <tbody id="aus-summary-tbody"><tr><td colspan="10" style="text-align:center;padding:16px;color:var(--ds-text-3);">暂无数据</td></tr></tbody>
                </table>
              </div>
            </div>
            <div style="margin-top:var(--aus-block-gap, 12px);">
              ${chartCardHTML({ title: '自定义图表', chartId: 'aus-stats-chart', height: 300, pills: [
                { key: 'Y', btnId: 'aus-chart-y-btn', labelId: 'aus-chart-y-label', dropId: 'aus-chart-y-dropdown', label: '5 项' },
                { key: 'X', btnId: 'aus-chart-x-btn', labelId: 'aus-chart-x-label', dropId: 'aus-chart-x-dropdown', label: '轮次' },
              ] })}
            </div>
            <div id="aus-extra-charts" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--aus-block-gap, 12px);margin-top:var(--aus-block-gap, 12px);">
              ${chartCardHTML({ title: 'Token 趋势', chartId: 'aus-chart-token', pills: [
                { key: 'Y', btnId: 'aus-extra-y-btn-token', labelId: 'aus-extra-y-label-token', dropId: 'aus-extra-y-drop-token', label: '3 项' },
                { key: 'X', btnId: 'aus-extra-x-btn-token', labelId: 'aus-extra-x-label-token', dropId: 'aus-extra-x-drop-token', label: '轮次' },
              ] })}
              ${chartCardHTML({ title: '费用 趋势', chartId: 'aus-chart-cost', pills: [
                { key: 'Y', btnId: 'aus-extra-y-btn-cost', labelId: 'aus-extra-y-label-cost', dropId: 'aus-extra-y-drop-cost', label: '1 项' },
                { key: 'X', btnId: 'aus-extra-x-btn-cost', labelId: 'aus-extra-x-label-cost', dropId: 'aus-extra-x-drop-cost', label: '轮次' },
              ] })}
              ${chartCardHTML({ title: '缓存命中 趋势', chartId: 'aus-chart-hit', pills: [
                { key: 'X', btnId: 'aus-extra-x-btn-hit', labelId: 'aus-extra-x-label-hit', dropId: 'aus-extra-x-drop-hit', label: '轮次' },
              ] })}
              ${chartCardHTML({ title: 'API请求数 趋势', chartId: 'aus-chart-req', pills: [
                { key: 'X', btnId: 'aus-extra-x-btn-req', labelId: 'aus-extra-x-label-req', dropId: 'aus-extra-x-drop-req', label: '每日' },
              ] })}
              ${chartCardHTML({ title: '耗时与速率 趋势', chartId: 'aus-chart-dur', pills: [
                { key: 'X', btnId: 'aus-extra-x-btn-dur', labelId: 'aus-extra-x-label-dur', dropId: 'aus-extra-x-drop-dur', label: '轮次' },
              ] })}
              ${chartCardHTML({ title: '模型用量占比', chartId: 'aus-chart-pie', pills: [
                { key: '口径', btnId: 'aus-pie-toggle', labelId: 'aus-pie-toggle-val', dropId: '', label: 'Token', dropdown: false },
              ] })}
            </div>
            <div id="aus-model-trends" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--aus-block-gap, 12px);margin-top:var(--aus-block-gap, 12px);">
              ${chartCardHTML({ title: '模型 Token 趋势', chartId: 'aus-chart-model-token', pills: [
                { key: 'X', btnId: 'aus-modeltrends-x-btn-token', labelId: 'aus-modeltrends-x-label-token', dropId: 'aus-modeltrends-x-drop-token', label: '每日' },
              ] })}
              ${chartCardHTML({ title: '模型调用次数趋势', chartId: 'aus-chart-model-req', pills: [
                { key: 'X', btnId: 'aus-modeltrends-x-btn-req', labelId: 'aus-modeltrends-x-label-req', dropId: 'aus-modeltrends-x-drop-req', label: '每日' },
              ] })}
            </div>
          </div>
          <div data-view="forecast" style="display:none;">
            <div id="aus-forecast-root" class="aus-forecast-root">
              <div class="aus-forecast-toolbar">
                <div class="aus-forecast-toolbar-main">
                  <div class="aus-forecast-picker">
                    <div id="aus-forecast-chat-btn" class="aus-forecast-pill" title="选择要预测的对话">
                      <span class="aus-forecast-pill-label">对话</span><span id="aus-forecast-chat-label" class="aus-forecast-pill-value">当前对话</span>${icon('chevron-down', 14)}
                    </div>
                    <div id="aus-forecast-chat-dropdown" class="aus-forecast-dropdown"></div>
                  </div>
                  <div id="aus-forecast-model-wrap" class="aus-forecast-picker" style="display:none;">
                    <div id="aus-forecast-model-btn" class="aus-forecast-pill" title="选择计价模型">
                      <span class="aus-forecast-pill-label">计价模型</span><span id="aus-forecast-model-label" class="aus-forecast-pill-value">—</span>${icon('chevron-down', 14)}
                    </div>
                    <div id="aus-forecast-model-dropdown" class="aus-forecast-dropdown"></div>
                  </div>
                  <div class="aus-forecast-picker">
                    <div id="aus-forecast-horizon-btn" class="aus-forecast-pill" title="选择未来预测轮数">
                      <span class="aus-forecast-pill-label">视界</span><span id="aus-forecast-horizon-label" class="aus-forecast-pill-value">10 轮</span>${icon('chevron-down', 14)}
                    </div>
                    <div id="aus-forecast-horizon-dropdown" class="aus-forecast-dropdown"></div>
                  </div>
                  <div id="aus-forecast-hit-control" class="aus-forecast-hit-control"></div>
                  <label class="aus-forecast-toggle">
                    <input id="aus-forecast-compaction-toggle" type="checkbox" checked>
                    <span class="aus-forecast-checkbox" aria-hidden="true"></span>
                    <span id="aus-forecast-compaction-label">压缩情景</span>
                  </label>
                  <button id="aus-forecast-chat-manage-btn" type="button" class="aus-manage-chat-btn" title="设置哪些对话出现在「对话」下拉中（不影响数据统计）">${icon('menu', 14)}管理对话</button>
                </div>
                <div id="aus-forecast-sub" class="aus-forecast-sub"></div>
              </div>
              <div id="aus-forecast-kpis" class="aus-forecast-kpis"></div>
              <div class="ds-card aus-forecast-chart-card">
                <div class="aus-forecast-card-head">
                  <div>
                    <div class="aus-forecast-card-title">轮次趋势与预测</div>
                    <div id="aus-forecast-main-sub" class="aus-forecast-card-sub"></div>
                  </div>
                </div>
                <div id="aus-forecast-main-chart" class="aus-forecast-chart" style="height:300px;"></div>
              </div>
              <div class="aus-forecast-chart-grid">
                <div id="aus-forecast-hit-card" class="ds-card aus-forecast-chart-card">
                  <div class="aus-forecast-card-title">缓存命中率趋势</div>
                  <div id="aus-forecast-hit-chart" class="aus-forecast-chart" style="height:220px;"></div>
                </div>
                <div class="ds-card aus-forecast-chart-card">
                  <div class="aus-forecast-card-title">累计成本趋势</div>
                  <div id="aus-forecast-cost-chart" class="aus-forecast-chart" style="height:220px;"></div>
                </div>
              </div>
              <div class="aus-forecast-two-col">
                <div class="ds-card">
                  <div class="aus-forecast-card-title">对话健康</div>
                  <div id="aus-forecast-health"></div>
                </div>
                <div class="ds-card">
                  <div class="aus-forecast-card-title">上下文压缩</div>
                  <div id="aus-forecast-compaction"></div>
                </div>
              </div>
              <div class="ds-card" id="aus-forecast-efficiency-card">
                <div class="aus-forecast-card-head">
                  <div>
                    <div class="aus-forecast-card-title">模型效率对比</div>
                    <div id="aus-forecast-efficiency-sub" class="aus-forecast-card-sub"></div>
                  </div>
                  <div class="aus-forecast-picker">
                    <div id="aus-forecast-scope-btn" class="aus-forecast-pill">
                      <span class="aus-forecast-pill-label">范围</span><span class="aus-forecast-pill-value">全部历史</span>${icon('chevron-down', 14)}
                    </div>
                    <div id="aus-forecast-scope-dropdown" class="aus-forecast-dropdown"></div>
                  </div>
                </div>
                <div id="aus-forecast-efficiency"></div>
              </div>
              <div class="ds-card">
                <button id="aus-forecast-top-toggle" class="aus-forecast-top-toggle" type="button">▸ 最耗对话 Top</button>
                <div id="aus-forecast-top" style="display:none;"></div>
              </div>
            </div>
          </div>
          <div data-view="wallet" style="display:none;">
            <div id="aus-wallet"></div>
          </div>
          <div data-view="history" style="display:none;">
            <div id="${COLD_WARN_HOST_ID}" style="display:none;"></div>
            <div id="aus-history-health" style="display:none;"></div>
            <div id="aus-history-filter-host" style="display:flex;align-items:center;gap:8px;margin-bottom:var(--aus-block-gap, 12px);position:relative;flex-wrap:wrap;">
              <div class="aus-stats-filter">
                <div id="aus-history-type-btn" class="aus-pill"><span style="color:var(--ds-text-2);">请求类型</span><span id="aus-history-type-label" style="font-weight:600;color:var(--ds-text);">全部</span>${icon('chevron-down', 14)}</div>
                <div id="aus-history-type-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:150px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-history-model-btn" class="aus-pill"><span style="color:var(--ds-text-2);">模型</span><span id="aus-history-model-label" style="font-weight:600;color:var(--ds-text);max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon('chevron-down', 14)}</div>
                <div id="aus-history-model-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:180px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-history-chat-btn" class="aus-pill"><span style="color:var(--ds-text-2);">对话</span><span id="aus-history-chat-label" style="font-weight:600;color:var(--ds-text);max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon('chevron-down', 14)}</div>
                <div id="aus-history-chat-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-history-endpoint-btn" class="aus-pill"><span style="color:var(--ds-text-2);">接入类型</span><span id="aus-history-endpoint-label" style="font-weight:600;color:var(--ds-text);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon('chevron-down', 14)}</div>
                <div id="aus-history-endpoint-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-width:320px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-history-credential-btn" class="aus-pill"><span style="color:var(--ds-text-2);">API 密钥</span><span id="aus-history-credential-label" style="font-weight:600;color:var(--ds-text);max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon('chevron-down', 14)}</div>
                <div id="aus-history-credential-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-width:320px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div id="aus-history-filter-reset" class="aus-filter-reset" title="重置筛选" aria-label="重置筛选" style="display:flex;align-items:center;gap:6px;border:1px solid var(--ds-border);border-radius:999px;background:transparent;color:var(--ds-text-2);cursor:pointer;margin-left:auto;">${icon('refresh', 14)}<span>重置筛选</span></div>
              <button id="aus-history-log-btn" type="button" class="aus-pill" title="问题反馈：查看最近一轮请求的标头、正文与响应元数据（与设置页「问题反馈」是同一页）">反馈</button>
            </div>
            <div id="aus-history"></div>
          </div>
          <div data-view="settings" style="display:none;">
            <div id="aus-settings-entries" style="display:none;grid-template-columns:1fr;gap:var(--aus-block-gap, 12px);margin-bottom:var(--aus-block-gap, 12px);">${SETTINGS_ENTRIES.map((e) => {
              // 「关于」入口带上当前版本号：桌面端入口在侧栏、版本显示在品牌区，这里补上窄屏设置页的版本信息
              const version = e.view === 'about' && appVersionText() ? '<span class="aus-settings-entry-version" title="当前版本与构建号">v' + appVersionText() + (appBuildText() ? ' · b' + appBuildText() : '') + '</span>' : '';
              return `
              <div class="aus-settings-entry" data-settings-entry="${e.view}" role="button" tabindex="0">
                <span class="aus-settings-entry-icon">${icon(e.icon, 20)}</span>
                <span class="aus-settings-entry-text">
                  <span class="aus-settings-entry-label">${e.label}${version}</span>
                  <span class="aus-settings-entry-desc">${e.desc}</span>
                </span>
                ${e.view === 'about' ? '<span class="aus-entry-badge" data-update-badge="1" data-on="0">新版本</span>' : ''}
                <span class="aus-settings-entry-arrow">${icon('chevron-right', 16)}</span>
              </div>`;
            }).join('')}
            </div>
            <div id="aus-settings"></div>
          </div>
          <div data-view="help" style="display:none;">${helpViewHTML()}</div>
          <div data-view="about" style="display:none;">
            <div style="display:grid;gap:var(--aus-block-gap, 12px);">
              <div class="ds-card" style="line-height:1.7;font-size:var(--aus-fs-base);color:var(--ds-text);">
                <div id="aus-about-brand" style="font-size:var(--aus-fs-base);font-weight:600;cursor:default;user-select:none;">关于<br/>API用量统计</div>
                <div style="margin-top:6px;font-size:var(--aus-fs-sm);color:var(--ds-text-3);">v${appVersionText()}${appBuildText() ? ' · 构建 ' + appBuildText() : ''}</div>
                <div style="margin-top:8px;color:var(--ds-text-2);">致力于实现最全面的用量可视化统计<br/><br/>仓库：<a href="https://github.com/janmk1453/Api-Usage" target="_blank" style="color:var(--ds-text);">janmk1453/Api-Usage</a></div>
              </div>
              <div class="ds-card" style="display:grid;gap:8px;">
                <div style="font-size:var(--aus-fs-base);font-weight:600;color:var(--ds-text);">检查更新</div>
                <div id="aus-update-banner" style="display:none;padding:8px 10px;border-radius:8px;background:var(--ds-yellow-bg);border:1px solid var(--ds-yellow-border);font-size:var(--aus-fs-sm);color:var(--ds-text);"></div>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  <div style="position:relative;z-index:5;">
                    <button id="aus-update-branch-btn" class="ds-btn-pill" style="padding:6px 14px;font-size:var(--aus-fs-sm);">更新分支：<span id="aus-update-branch-label">main</span></button>
                    <div id="aus-update-branch-dropdown" style="display:none;position:absolute;top:calc(100% + 6px);left:0;min-width:150px;padding:6px;background:var(--ds-bg);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.12);z-index:60;flex-direction:column;gap:4px;">
                      <div data-update-branch="main" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);">main（稳定）</div>
                      <div data-update-branch="dev" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);">dev（测试）</div>
                    </div>
                  </div>
                  <button id="aus-check-update" class="ds-btn-pill" style="padding:6px 14px;font-size:var(--aus-fs-sm);">检查更新</button>
                  <button id="aus-run-update" class="ds-btn-pill" style="display:none;padding:6px 14px;font-size:var(--aus-fs-sm);">更新并刷新</button>
                </div>
                <div style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);">可选择 main（稳定）或 dev（测试）分支获取更新，默认 main；更新完成后自动刷新网页。</div>
              </div>
              ${renderAnnouncementCard()}
              ${renderChangelogCard()}
            </div>
          </div>
        </div>
      </div>
      <div id="aus-history-detail-scrim" aria-hidden="true"></div>
      <aside id="aus-history-detail" style="display:none;">
        <div id="aus-history-detail-head">
          <span id="aus-history-detail-grip" aria-hidden="true"></span>
          <div id="aus-history-detail-heading">
            <span id="aus-history-detail-title">记录详情</span>
            <span id="aus-history-detail-sub"></span>
          </div>
          <button id="aus-history-detail-close" title="关闭" aria-label="关闭详情">${icon('close', 16)}</button>
        </div>
        <div id="aus-history-detail-body"></div>
      </aside>
    </div>
    </div>
    </div>
    <div id="aus-bottom-nav" style="display:none;">
      <div id="aus-bottom-indicator" aria-hidden="true"></div>
      ${MOBILE_TABS.map((t) => `
        <div class="aus-bottom-item" data-bottom-nav="${t.view}" role="tab" title="${t.label}">
          <span class="aus-bottom-icon">${icon(t.icon, 22)}</span>
          <span class="aus-bottom-label">${t.label}</span>
          ${t.view === 'settings' ? '<span class="aus-bottom-badge" data-update-badge="1" data-on="0" title="检测到新版本，去「设置 → 关于」查看">新版本</span>' : ''}
        </div>`).join('')}
    </div>
    <!-- 年度报告：面板直属全屏层，不走 #aus-main（避免 container-type 的包含块把 fixed/absolute 层困住） -->
    <div data-view="annual" class="aus-ar-view" style="display:none;">
      <div id="aus-annual-root"></div>
      <!-- 分享卡工作室：与报告同层，跟随年度视图一起显隐 -->
      <div id="aus-annual-share" class="aus-share-layer" hidden></div>
    </div>
  `;
  // 侧栏抽屉遮罩：仅「移动端兼容 UI」关闭 + 窄屏时出现，点遮罩关闭抽屉
  const sbOverlay = doc.createElement('div');
  sbOverlay.id = 'aus-sidebar-overlay';
  sbOverlay.style.cssText = 'display:none;';
  panel.appendChild(sbOverlay);
  doc.body.appendChild(overlay);
  doc.body.appendChild(panel);
  // 面板可能晚于更新检查创建：挂载后按当前（含持久化）更新状态同步徽标 + 横幅 + 「更新并刷新」按钮
  try { import('../services/update').then((mod: any) => mod.syncUpdateIndicators?.()); } catch {}
  try { applyTheme(theme); } catch {}
  try {
    const p = (window.parent as any) || window;
    p.addEventListener('resize', positionPanel, { passive: true } as any);
  } catch {}
  doc.getElementById('aus-panel-close')?.addEventListener('click', closePanel);
  doc.getElementById('aus-mobile-panel-close')?.addEventListener('click', closePanel);
  doc.getElementById('aus-history-detail-close')?.addEventListener('click', () => closeHistoryDetail(doc));
  // 窄屏二级页：点上方遮罩 = 返回历史列表
  doc.getElementById('aus-history-detail-scrim')?.addEventListener('click', () => closeHistoryDetail(doc));
  // 侧栏（仅桌面显示）：直接切页，不做底栏的重复点语义
  doc.querySelectorAll('#aus-sidebar [data-nav]').forEach((el: any) => {
    el.addEventListener('click', () => {
      const v = el.getAttribute('data-nav');
      if (v) switchView(v as AppView);
      // 原侧栏抽屉：窄屏点完导航自动收起（底栏布局下本就不会进这里）
      if (mobileOpen) { mobileOpen = false; syncMobileSidebar(doc); }
    });
  });
  // 底栏（仅窄屏显示）：走 tab 语义（换页 / 二级页回根 / 回顶部）
  doc.querySelectorAll('#aus-bottom-nav [data-bottom-nav]').forEach((el: any) => {
    el.addEventListener('click', () => {
      // 触屏点按已由 bindBottomNavTap 在 pointerup 处理，这里只服务键盘与读屏点击
      if (Date.now() - lastBottomTapAt < 600) return;
      const v = el.getAttribute('data-bottom-nav');
      if (v) handleBottomTabTap(v as AppView);
    });
  });
  // 设置页内的二级入口：钱包 / 使用说明 / 关于
  doc.querySelectorAll('#aus-settings-entries [data-settings-entry]').forEach((el: any) => {
    el.addEventListener('click', () => {
      const v = el.getAttribute('data-settings-entry');
      if (v) switchView(v as AppView);
    });
    el.addEventListener('keydown', (e: any) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      const v = el.getAttribute('data-settings-entry');
      if (v) switchView(v as AppView);
    });
  });
  // 窄屏二级页顶栏返回箭头：回到「设置」根页
  // 窄屏二级页顶栏返回箭头：回到当前二级页自己的父级（设置二级页 → 设置、对话展示管理 → 概览）
  doc.getElementById('aus-mobile-back')?.addEventListener('click', () => switchView(returnFromChild()));
  // 三处入口都进同一个「对话展示管理」页：概览表格标题右侧、趋势预测工具栏、设置页「对话展示」设置项
  // （设置页内容在 renderSettings 里生成，这里用委托绑定，避免依赖渲染顺序）
  doc.getElementById('aus-chat-manage-btn')?.addEventListener('click', () => openChatManage('overview'));
  doc.getElementById('aus-forecast-chat-manage-btn')?.addEventListener('click', () => openChatManage('forecast'));
  doc.getElementById('aus-panel')?.addEventListener('click', (e: any) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest?.('#aus-settings-chat-manage')) openChatManage('settings');
    if (target?.closest?.('#aus-settings-model-manage')) openModelManage('settings');
    if (target?.closest?.('#aus-settings-request-log')) openRequestLog('settings');
    if (target?.closest?.('#aus-annual-banner')) { resetAnnualReport(); switchView('annual'); }
  });
  // 页内「返回」按钮：回到进入前的来源页
  initChatManageView({ go: () => switchView(chatManageOrigin) });
  // 两处入口都进同一个「模型展示管理」页：统计页「模型汇总」标题右侧与设置页「模型展示」设置项
  doc.getElementById('aus-model-manage-btn')?.addEventListener('click', () => openModelManage('stats'));
  initModelManageView({ go: () => switchView(modelManageOrigin) });
  // 历史记录工具栏「请求日志」：与设置页「问题反馈 / 请求日志」同一个页面，返回时回到历史记录页
  doc.getElementById('aus-history-log-btn')?.addEventListener('click', () => openRequestLog('history'));
  // 「其他请求」的入口在请求日志页工具栏：页内返回 / 顶栏返回箭头 / 底栏 pop-root 统一回日志页
  initTapView({ go: () => switchView(returnFromChild()) });
  initLogView({ go: () => switchView(returnFromChild()), goTap: () => openTap('log') });
  initAnnualReportView({ go: () => switchView(returnFromChild()) });
  const applyCollapsed = (v: boolean) => {
    collapsed = v;
    const sb = doc.getElementById('aus-sidebar') as HTMLElement | null;
    const brand = doc.getElementById('aus-brand') as HTMLElement | null;
    const btn = doc.getElementById('aus-sidebar-toggle') as HTMLElement | null;
    if (!sb) return;
    // 窄屏：底栏布局下侧栏整体隐藏；兼容 UI 关闭时由抽屉开关（mobileOpen）控制显隐，都不做折叠
    if (isNarrowPanel(doc)) { if (mobileNavMode() === 'sidebar') syncMobileSidebar(doc); return; }
    // 折叠态隐藏「有新版本」徽标（60px 侧栏放不下），展开后按真实状态恢复
    sb.setAttribute('data-collapsed', collapsed ? '1' : '0');
    // 宽屏：保留 60/260 折叠
    sb.style.setProperty('width', collapsed ? '60px' : '260px', 'important');
    sb.style.setProperty('min-width', collapsed ? '60px' : '260px', 'important');
    sb.style.setProperty('max-width', collapsed ? '60px' : '260px', 'important');
    if (brand) brand.style.setProperty('display', collapsed ? 'none' : 'flex', 'important');
    if (btn) btn.innerHTML = collapsed ? icon('chevron-right', 14) : icon('chevron-left', 14);
    doc.querySelectorAll('#aus-sidebar .aus-nav-label').forEach((el: any) => { (el as HTMLElement).style.setProperty('display', collapsed ? 'none' : 'inline', 'important'); });
    doc.querySelectorAll('#aus-sidebar .aus-nav-item').forEach((el: any) => { (el as HTMLElement).style.justifyContent = collapsed ? 'center' : 'flex-start'; });
    doc.querySelectorAll('#aus-sidebar .aus-nav-item').forEach((el: any) => {
      (el as HTMLElement).style.padding = collapsed ? '10px 0' : '10px 12px';
    });
  };
  doc.getElementById('aus-sidebar-toggle')?.addEventListener('click', () => applyCollapsed(!collapsed));
  // 原侧栏抽屉：左上角菜单按钮开合
  doc.getElementById('aus-hamburger-btn')?.addEventListener('click', () => {
    mobileOpen = !mobileOpen;
    syncMobileSidebar(doc);
  });
  /**
   * 把「移动端兼容 UI」开关状态写到 #aus-panel[data-mobile-nav]（CSS 靠这个属性二选一），
   * 并立刻按新布局重排：关掉抽屉、必要时恢复宽屏折叠、重算底栏高亮与返回箭头。
   */
  const applyMobileNavModeLocal = () => {
    const pn = doc.getElementById('aus-panel') as HTMLElement | null;
    if (pn) pn.setAttribute('data-mobile-nav', mobileNavMode());
    mobileOpen = false;
    syncMobileSidebar(doc);
    if (!isNarrowPanel(doc)) applyCollapsed(collapsed);
    paintNavState(doc, bottomNavActive(doc), false);
  };
  applyMobileNavModeImpl = applyMobileNavModeLocal;
  applyMobileNavModeLocal();
  try {
    let rzT: any = null;
    const onResize = () => {
      if (rzT) return;
      rzT = setTimeout(() => {
        rzT = null;
        const narrow = isNarrowPanel(doc);
        if (!narrow) {
          mobileOpen = false;
          syncMobileSidebar(doc);
          applyCollapsed(collapsed);
        } else {
          syncMobileSidebar(doc);
        }
        // 底栏在尺寸变化后需重新量位置（宽度变了 tab 中线也变了），不播动画
        paintNavState(doc, bottomNavActive(doc), false);
        try { positionPanel(); } catch {}
      }, 150);
    };
    (window.parent as any)?.addEventListener('resize', onResize);
    window.addEventListener('resize', onResize);
  } catch {}
  try {
    // 移动端 Edge/Chrome 底部地址栏、虚拟键盘的显隐只发 visualViewport 事件、不发 window.resize，
    // 不听就会让底栏继续躺在工具栏背后。rAF 合并同一帧的多次触发，落地后再量一次底栏胶囊位置。
    const vv: any = (window as any).visualViewport;
    let vvRaf: any = null;
    const onViewportChange = () => {
      try { syncViewportHeight(); } catch {}
      if (vvRaf) return;
      const raf = (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn: any) => setTimeout(fn, 16));
      vvRaf = raf(() => {
        vvRaf = null;
        try { syncViewportHeight(); } catch {}
        try { paintNavState(doc, bottomNavActive(doc), false); } catch {}
        try { positionPanel(); } catch {}
      });
    };
    vv?.addEventListener?.('resize', onViewportChange, { passive: true } as any);
    vv?.addEventListener?.('scroll', onViewportChange, { passive: true } as any);
  } catch {}
  bindPanel(doc);
  bindHistoryFilters(doc);
  bindImportExport(doc);
  renderSettings(doc);
  bindHistoryCompare();
  bindChangelog(doc);
  bindAnnouncementCard(doc);
  // 开发者自测入口：关于页「API用量统计」标题连点十次唤出更新弹窗（不写已读版本）
  bindAboutBrandTap(doc, () => {
    openChangelogDialog({ currentVersion: APP_VERSION, onOpenAll: () => switchView('about'), markSeen: false });
  });
  initStatsView();
  initExtraCharts();
  try { initForecastView(); } catch {}
  // 关于页检查更新按钮
  try {
    // 更新分支胶囊下拉，默认 main
    import('../services/update').then(m => {
      const branchBtn = doc.getElementById('aus-update-branch-btn') as HTMLButtonElement | null;
      const branchLabel = doc.getElementById('aus-update-branch-label') as HTMLElement | null;
      const branchDrop = doc.getElementById('aus-update-branch-dropdown') as HTMLElement | null;
      if (!branchBtn || !branchLabel || !branchDrop) return;
      const renderBranch = () => {
        const branch = m.getUpdateBranch();
        branchLabel.textContent = branch;
        branchDrop.querySelectorAll('[data-update-branch]').forEach((el: any) => {
          const active = el.getAttribute('data-update-branch') === branch;
          el.style.background = active ? 'var(--ds-card)' : 'transparent';
          el.style.fontWeight = active ? '600' : '400';
        });
      };
      renderBranch();
      branchBtn.onclick = (e) => {
        e.stopPropagation();
        branchDrop.style.display = branchDrop.style.display === 'flex' ? 'none' : 'flex';
      };
      branchDrop.querySelectorAll('[data-update-branch]').forEach((el: any) => {
        el.onclick = () => {
          const branch = el.getAttribute('data-update-branch');
          if (branch !== 'main' && branch !== 'dev') return;
          m.setUpdateBranch(branch);
          renderBranch();
          closeDropdownInstant(branchDrop);
          m.checkUpdate(true);
        };
      });
      doc.addEventListener('click', (ev: any) => {
        const drop = doc.getElementById('aus-update-branch-dropdown') as HTMLElement | null;
        if (!drop) return;
        if (!ev?.target?.closest?.('#aus-update-branch-dropdown') && !ev?.target?.closest?.('#aus-update-branch-btn')) {
          drop.style.display = 'none';
        }
      });
    }).catch(() => {});
    const updBtn = doc.getElementById('aus-check-update') as HTMLButtonElement | null;
    if (updBtn) {
      updBtn.onclick = () => {
        updBtn.textContent = '检查中…';
        updBtn.setAttribute('disabled', '');
        import('../services/update').then(m => m.checkUpdate(true).finally(() => {
          updBtn.textContent = '检查更新';
          updBtn.removeAttribute('disabled');
        }));
      };
    }
    const runUpdBtn = doc.getElementById('aus-run-update') as HTMLButtonElement | null;
    if (runUpdBtn) {
      runUpdBtn.onclick = () => {
        if (runUpdBtn.hasAttribute('disabled')) return;
        runUpdBtn.textContent = '更新中…';
        runUpdBtn.setAttribute('disabled', '');
        import('../services/update').then(m => m.updateSelf()).then(res => {
          if (res.ok && res.changed) {
            const bannerEl = doc.getElementById('aus-update-banner') as HTMLElement | null;
            if (bannerEl) {
              bannerEl.style.display = 'block';
              bannerEl.style.background = 'var(--ds-green-bg)';
              bannerEl.style.borderColor = 'var(--ds-green)';
              bannerEl.textContent = `已更新到 ${res.branch} 分支，正在刷新页面…`;
            }
            runUpdBtn.textContent = '即将刷新…';
            setTimeout(() => {
              try {
                (window.parent as any)?.location?.reload?.();
              } catch {
                try { location.reload(); } catch {}
              }
            }, 1500);
            return;
          }
          runUpdBtn.textContent = '更新并刷新';
          runUpdBtn.removeAttribute('disabled');
          if (res.ok && !res.changed) {
            const bannerEl = doc.getElementById('aus-update-banner') as HTMLElement | null;
            if (bannerEl) {
              bannerEl.style.display = 'block';
              bannerEl.style.background = 'var(--ds-green-bg)';
              bannerEl.style.borderColor = 'var(--ds-green)';
              bannerEl.textContent = `已是最新版本（${res.branch}），无需更新` + (res.commit ? '（' + res.commit + '）' : '');
            }
            runUpdBtn.style.display = 'none';
          }
        }).catch(() => {
          runUpdBtn.textContent = '更新并刷新';
          runUpdBtn.removeAttribute('disabled');
        });
      };
    }
  } catch {}
  // 仅初始化界面状态，不算一次浏览（用户还没打开面板）；真实浏览在 openPanel 里记。
  switchView('overview', { track: false });
  refreshUI();
}

/* ── 返回键接管 ─────────────────────────────────────────────────────────
 * 面板是覆盖全屏的浮层，移动端按系统返回键（安卓物理返回、浏览器后退手势）
 * 默认会直接退出酒馆页面。这里的做法很简单：窄屏打开面板时，往酒馆当前记录
 * 之上压**一条**哨兵记录，用户按一次系统返回就把面板关掉、留在酒馆页面上——
 * 按一次就回，不再「先退浮层 → 再退一级页面 → 才关面板」地逐层后退。
 *
 * 三条硬约束（都是真机日志换来的，别再改回去）：
 *   ① **popstate 处理里绝不碰历史**：不 pushState、不 go、不 replaceState。安卓侧滑
 *      手势触发的后退会被浏览器的「历史操纵干预」处理——页面在事件里插入的记录会被
 *      忽略，用户下一次手势就直接跳过哨兵退进旧文档，表现为整页重载（就是「退出酒馆」）；
 *   ② 哨兵只压一条（BACK_GUARD_DEPTH = 1）：一条就够隔开那一次返回；压得越多，
 *      关面板后留在历史里的空记录越多，用户回上一页要多按好几次；
 *   ③ 压哨兵前先把当前记录洗成干净基线（清掉上次会话残留的哨兵标记），否则刷新后
 *      历史里那片旧标记会让判定失真。
 * 点右上角关闭按钮（不是按返回）关面板时，照已知深度把那条哨兵退回去，
 * 免得「关掉面板后按返回第一下没反应」。
 * 桌面端不接管，保持「后退 = 回上一页」的原生语义。
 * ------------------------------------------------------------------- */
const NARROW_VIEWPORT_MAX = 760;

let backGuardPushed = false;
let backGuardWin: any = null;

/** 历史记录属于宿主窗口（扩展通常跑在 iframe 里），跨源时回退到自身窗口 */
function backGuardHost(): any {
  try {
    const w: any = window.parent;
    if (w && w !== window && w.history) return w;
  } catch {}
  return window;
}

/**
 * 是否该接管返回键：窄屏（手机竖屏 / 小窗）或本身就是移动设备
 * （平板横屏、折叠屏展开后宽度会超过 760，但返回键行为与手机一致）。
 */
function isNarrowViewport(): boolean {
  try {
    const w = backGuardHost();
    const width = Number(w?.innerWidth || window.innerWidth || 0);
    if (width > 0 && width <= NARROW_VIEWPORT_MAX) return true;
    return mobileDeviceHint();
  } catch {
    return false;
  }
}

/** 关掉面板内最上面的一层浮层（展开的胶囊下拉 / 历史详情窗口），关掉了返回 true */
function closeTopOverlay(): boolean {
  const doc = getDoc();
  try {
    const open = Array.from(doc.querySelectorAll('[data-aus-drop-open="1"]')) as HTMLElement[];
    if (open.length) {
      // 同一时刻一般只有一个下拉是展开的，这里一并收掉
      for (const el of open) closeDropdownInstant(el);
      return true;
    }
  } catch {}
  if (activeHistoryDetailTs !== null) {
    // 返回键 / Esc 紧接着就会关面板，动画来不及看，直接收干净
    try { closeHistoryDetail(doc, true); return true; } catch {}
  }
  return false;
}

/**
 * 打开面板时压入唯一一条哨兵：把「系统返回」从「退出酒馆」改成「关掉面板」。
 * 桌面端不接管，保持「后退 = 回上一页」的原生语义。
 */
function armBackGuard(): void {
  if (backGuardPushed) return;
  if (!isNarrowViewport()) { backDebug('arm-skip-wide'); return; }
  const w = backGuardHost();
  try {
    if (!w?.history?.pushState) return;
    backGuardWin = w;
    backGuardPushed = true;
    w.addEventListener('popstate', onBackGuardPop);
    // 基线先洗干净：上次会话留下的哨兵标记不该继续挂在酒馆那条记录上
    const base = stripGuardState(w.history.state);
    if (base) w.history.replaceState(base, '');
    w.history.pushState(nextGuardState(base ?? w.history.state, BACK_GUARD_DEPTH), '');
    backDebug('arm', { depth: BACK_GUARD_DEPTH, len: w.history.length });
  } catch (e) {
    backDebug('arm-error', { msg: String(e) });
    backGuardPushed = false;
    backGuardWin = null;
  }
}

/**
 * 系统返回：直接把面板关掉，回到酒馆页面。
 * 这里**不做任何历史操作**（约束①）——用户这一下已经退回酒馆那条记录了，
 * 剩下的收尾只是关 DOM，历史一动就可能在下次手势里被吃掉。
 */
function onBackGuardPop(ev: any): void {
  backDebug('pop-enter', { evDepth: readGuardDepth(ev?.state), open: panelOpen });
  if (!panelOpen) { releaseBackGuard(false); return; }
  const w = backGuardWin;
  backGuardWin = null;
  backGuardPushed = false;
  if (w) { try { w.removeEventListener('popstate', onBackGuardPop); } catch {} }
  backDebug('pop-close-panel');
  // 展开的下拉 / 历史详情跟着面板一起收掉，下次打开是干净的
  try { closeTopOverlay(); } catch {}
  try { closePanel(); } catch {}
}

/**
 * 解除接管。
 * stepBack=true（点关闭按钮 / 按 Esc）时把还压在上面的那条哨兵退回去，
 * 否则它会留在历史里，让「关掉面板后按返回」第一下什么都不发生；
 * 由返回键触发时传 false——那时用户这一下已经退到酒馆记录上了，绝不能再去 go。
 */
function releaseBackGuard(stepBack = true): void {
  const w = backGuardWin;
  const pushed = backGuardPushed;
  backGuardWin = null;
  backGuardPushed = false;
  backDebug('release', { stepBack, pushed });
  if (!w) return;
  try { w.removeEventListener('popstate', onBackGuardPop); } catch {}
  if (!stepBack || !pushed) return;
  let depth = 0;
  try { depth = readGuardDepth(w.history?.state); } catch {}
  if (depth <= 0) return;
  // 只退一条、退到酒馆记录就停手；挪到下一轮再动，别和用户的点击抢同一个任务
  setTimeout(() => {
    // 期间用户可能已经自己按了返回：那时指针已退回酒馆记录，再 go 就多退一步
    let left = 0;
    try { left = readGuardDepth(w.history?.state); } catch {}
    if (left <= 0) return;
    try { w.history.go(-left); } catch {}
  }, 250);
}

export function resetPanelState() {
  // 扩展被禁用 / 重载：先摘掉挂在宿主文档上的全屏监听（否则旧监听器会留在宿主页面）
  try { disposeChartFullscreen(); } catch {}
  try { disposeHistoryCardModelFit(); } catch {}
  panelCreated = false;
  panelOpen = false;
  // 扩展被禁用/重载时面板 DOM 已被移除，等于关闭面板：把压入的历史记录一并弹掉
  try { releaseBackGuard(); } catch {}
}

/** 打开面板时试弹未读公告（异步、失败静默；判定见 announcement-dialog.ts） */
function maybeShowAnnouncements(): void {
  try { import('./announcement-dialog').then(m => m.maybeShowAnnouncementDialog()).catch(() => {}); } catch {}
}

export function openPanel() {
  const doc = getDoc();
  panelOpenStartTs = nowTs();
  try { trackOpen(); } catch {}
  let ov = doc.getElementById('aus-overlay') as HTMLElement | null;
  let pn = doc.getElementById('aus-panel') as HTMLElement | null;
  if (!ov || !pn) {
    createPanel();
    ov = doc.getElementById('aus-overlay') as HTMLElement | null;
    pn = doc.getElementById('aus-panel') as HTMLElement | null;
    if (!ov || !pn) return;
  }
  // 打开面板 = 一次落地页浏览：只在真正打开时记（面板构建时的初始化切换已跳过计数）
  try { trackPage(currentView); } catch {}
  ov.style.display = 'block';
  pn.style.display = 'flex';
  // 面板刚显示，此时才能量到底栏 tab 的真实位置：按当前兼容 UI 开关摆好导航，不播动画
  try { applyMobileNavModeImpl?.(); } catch {}
  positionPanel();
  requestAnimationFrame(() => {
    ov.style.opacity = '1';
    positionPanel();
    try { if (panelOpenStartTs) trackRender(nowTs() - panelOpenStartTs); } catch {}
  });
  panelOpen = true;
  backDebug('open-panel');
  try { armBackGuard(); } catch {}
  refreshUI();
  // Agent 模式用量对账（无 TauriTavern 时该模块立即返回，不产生任何 IPC）
  try { import('../services/agent-usage/collector').then(m => m.reconcileOnPanelOpen()).catch(() => {}); } catch {}
  // 先按持久化状态回填徽标/横幅（刷新后不再丢失），再按 10 分钟节流做一次自动检查
  try {
    import('../services/update').then(m => {
      m.syncUpdateIndicators?.();
      m.maybeAutoCheck();
    });
  } catch {}
  // 版本升级后的第一次打开：稍等入场动画与首帧渲染，再把最新一版的更新内容弹出来
  // （全新安装不弹；已弹过的版本不再重复，判定见 changelog-dialog.ts）
  try {
    setTimeout(() => {
      let changelogShown = false;
      try {
        changelogShown = maybeShowChangelogDialog({
          onOpenAll: () => switchView('about'),
          // 更新弹窗关掉之后接着看公告：一次只出一个弹窗，但两个都不漏
          onClose: () => setTimeout(maybeShowAnnouncements, 300),
        });
      } catch {}
      // 更新弹窗这一轮已经出来就先不叠公告，等它关掉（上面的 onClose 会再试）
      if (changelogShown) return;
      maybeShowAnnouncements();
    }, 320);
  } catch {}
}
export function closePanel() {
  const doc = getDoc();
  // 关面板前先退出图表全屏（把卡片放回原位、解除原生全屏与横屏锁）
  try { exitChartFullscreen(); } catch {}
  // 关面板前把图表悬浮窗收掉，下次打开不会残留一张旧浮层
  try { hideAllChartTooltips(); } catch {}
  const ov = doc.getElementById('aus-overlay') as HTMLElement | null;
  const pn = doc.getElementById('aus-panel') as HTMLElement | null;
  if (ov) { ov.style.opacity = '0'; setTimeout(() => { ov.style.display = 'none'; }, 200); }
  if (pn) pn.style.display = 'none';
  // 收起原侧栏抽屉，下次打开从关闭态开始
  mobileOpen = false;
  syncMobileSidebar(doc);
  panelOpen = false;
  backDebug('close-panel');
  // 关闭时把为返回键压入的那条哨兵退回去，避免下次返回多退一步
  try { releaseBackGuard(); } catch {}
  // 匿名使用统计：关闭面板时合并上报本次会话数据
  try { flushTelemetry('close'); } catch {}
}
export function togglePanel() { if (panelOpen) closePanel(); else openPanel(); }
