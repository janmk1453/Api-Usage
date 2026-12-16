import { icon } from './icons';
import { bindSortableHeaders, paintSortHeader, type SortState } from './sort-header';
import { getSelectedSave, state, getCurrentChatIdForStore } from '../store/index';
import { localDay, esc } from '../utils/date';
import { Y_OPTIONS, Y_GROUPS, X_OPTIONS, getYSelected, getXSelected, getChartType, setChartType, getAxisLabelMode, setAxisLabelMode, toggleY, setXSelected, aggregateForChart, tokenStackDrawOrder, sortTooltipParams } from './chart-config';
import { renderExtraCharts } from './extra-charts';
import { BAR_SQUARE, barTopRadius, estimateBarWidth } from './chart-bar';
import { resizeChart } from './chart-size';
import { CHART_TOOLTIP_CONFIG, registerChartTooltipDismiss } from './chart-tooltip';
import { attachChartZoom, clearChartRanges, detachChartZoom, getChartRange, type RangeZoomHandle } from './range-zoom';
import { renderModelTrends, initModelTrends } from './model-trends';
import { installChartFullscreen, registerChartFullscreenPainter } from './chart-fullscreen';
import { DataEvents, on as onDataEvent } from '../data/events';
import {
  STATS_FILTER_ALL,
  STATS_FILTER_UNKNOWN,
  STATS_FILTER_CURRENT_CHAT,
  computeStatsFour,
  filterStatsHistory,
  getCredentialFilterOptions,
  getEndpointFilterOptions,
  type StatsHistoryFilter,
} from '../data/computed';
import { FOUR_OPTIONS, getFourDisplay } from './overview';
import { historyRecordKey } from '../utils/history-key';
import { repository } from '../data/repository';
import { readFilterPrefs, writeFilterPrefs } from './filter-prefs';
import { filterPickerRows } from './chat-visibility';
import { filterModelPickerRows, filterVisibleModelRows, hiddenModelCountFor } from './model-visibility';
import { afterNextPaint, closeDropdownInstant, closeDropdownThenPaint } from './dropdown-close';
import { REQUEST_TYPE_OPTIONS, requestTypeLabel, requestTypeTitle } from './request-type-filter';
import { formatToken, tokenTitle, tokenUnitOf } from '../data/token-format';
import { toast } from '../utils/logger';
import { allRangeBlocked, countEntriesInDayRange, customRangeBlocked, STATS_RANGE_ALL_LIMIT, STATS_RANGE_CUSTOM_LIMIT } from './stats-range-limit';

type RangeKey = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'lastMonth' | 'custom' | 'all';
// 默认时间维度：工具栏「重置筛选」与首次进入共用同一口径
const DEFAULT_RANGE: RangeKey = '30d';
let currentRange: RangeKey = DEFAULT_RANGE;
let customStart = '';
let customEnd = '';
// 下拉的展开状态不另存模块变量：一律读 DOM 的 inline display（见 isDropOpen）。
// 曾用 pickerOpen / modelPickerOpen / chartYOpen 等变量记录，选中项走 closeDropdownInstant 直接关掉浮层时
// 变量停在「打开」，于是下次点胶囊先被当成「关闭」，要按第二次才展开。
let selectedModels: string[] = [];
let selectedChat: string = STATS_FILTER_ALL;
let selectedEndpoint: string = STATS_FILTER_ALL;
let selectedCredential: string = STATS_FILTER_ALL;
let selectedRequestType: string = STATS_FILTER_ALL;
let lastStatsHistory: any[] = [];

// 五维筛选跨刷新记忆：时间维度/模型/对话/接入/密钥写入 localStorage，
// 下次打开面板时还原（记录里已不存在的选项仍由 renderStatsView 的校验剔除）。
const restoredStatsPrefs = readFilterPrefs().stats;
if (restoredStatsPrefs.range) currentRange = restoredStatsPrefs.range;
if (typeof restoredStatsPrefs.customStart === 'string') customStart = restoredStatsPrefs.customStart;
if (typeof restoredStatsPrefs.customEnd === 'string') customEnd = restoredStatsPrefs.customEnd;
if (restoredStatsPrefs.models) selectedModels = restoredStatsPrefs.models.slice();
if (restoredStatsPrefs.chat) selectedChat = restoredStatsPrefs.chat;
if (restoredStatsPrefs.endpoint) selectedEndpoint = restoredStatsPrefs.endpoint;
if (restoredStatsPrefs.credential) selectedCredential = restoredStatsPrefs.credential;
if (restoredStatsPrefs.requestType) selectedRequestType = restoredStatsPrefs.requestType;

function persistStatsFilters() {
  writeFilterPrefs({
    stats: {
      range: currentRange,
      customStart,
      customEnd,
      models: selectedModels.slice(),
      chat: selectedChat,
      endpoint: selectedEndpoint,
      credential: selectedCredential,
      requestType: selectedRequestType,
    },
  });
}


// 工具栏「重置筛选」：五维恢复为默认（近 30 天 + 全部），关闭所有下拉并重绘（重绘末尾自动落盘）
function resetStatsFilters() {
  const doc = getDoc();
  currentRange = DEFAULT_RANGE;
  customStart = '';
  customEnd = '';
  selectedModels = [];
  selectedChat = STATS_FILTER_ALL;
  selectedEndpoint = STATS_FILTER_ALL;
  selectedCredential = STATS_FILTER_ALL;
  selectedRequestType = STATS_FILTER_ALL;
  ['aus-range-dropdown', 'aus-model-dropdown', 'aus-chat-dropdown', 'aus-endpoint-dropdown', 'aus-credential-dropdown', 'aus-type-dropdown'].forEach((id) => {
    const el = doc.getElementById(id);
    if (el) el.style.display = 'none';
  });
  updatePickerLabel();
  renderStatsView();
}

// 模型汇总表排序：点击表头（除模型外）正序/倒序切换。
// 表头交互与箭头指示统一由 sort-header 提供（与概览「按对话统计」同一份实现）。
type SummarySortKey = 'count' | 'hit' | 'miss' | 'out' | 'total' | 'cost' | 'avgCost' | 'avgDur' | 'avgRate';
const summarySort: SortState<SummarySortKey> = { key: null, dir: 'desc' };
let lastSummaryFiltered: any[] | null = null;

function updateSummarySortHeader() {
  paintSortHeader(getDoc(), 'aus-model-summary', summarySort);
}

function bindSummarySort() {
  bindSortableHeaders(getDoc(), 'aus-model-summary', summarySort, () => {
    if (lastSummaryFiltered) renderModelSummary(lastSummaryFiltered);
  });
}

function getDoc() { return (window.parent as any)?.document ?? document; }
function themeColor(name: string, fallback: string) {
  try {
    const doc = getDoc();
    const el = doc.getElementById('aus-panel') || doc.documentElement;
    const v = getComputedStyle(el).getPropertyValue(name).trim();
    return v || fallback;
  } catch { return fallback; }
}

function getRangeDates(): { start: string; end: string } {
  const today = localDay(Date.now());
  const d = new Date(today + 'T00:00:00');
  const fmt = (x: Date) => localDay(x.getTime());
  switch (currentRange) {
    case 'today': return { start: today, end: today };
    case 'yesterday': { const y = new Date(d); y.setDate(y.getDate()-1); const s=fmt(y); return { start:s,end:s }; }
    case '7d': { const s=new Date(d); s.setDate(s.getDate()-6); return { start:fmt(s), end:today }; }
    case '30d': { const s=new Date(d); s.setDate(s.getDate()-29); return { start:fmt(s), end:today }; }
    case 'month': { const s=new Date(d.getFullYear(), d.getMonth(),1); return { start:fmt(s), end:today }; }
    case 'lastMonth': { const s=new Date(d.getFullYear(), d.getMonth()-1,1); const e=new Date(d.getFullYear(), d.getMonth(),0); return { start:fmt(s), end:fmt(e) }; }
    case 'custom': return { start: customStart || today, end: customEnd || today };
    case 'all': return { start: '2020-01-01', end: today };
  }
  return { start: today, end: today };
}

function getRecordedModels(history?: any[]): string[] {
  const set = new Set<string>();
  for (const h of history || []) if (h?.model) set.add(h.model);
  return Array.from(set).sort();
}

function getRecordedChatsFrom(list: any[]): Array<{ chatId: string | null; chatName: string | null; displayName: string; count: number }> {
  // count = 该对话的用量记录条数（与「按对话统计」的轮数同口径），供「轮数 ≤ 5 默认隐藏」判断
  const map = new Map<string, { chatId: string | null; chatName: string | null; lastSeen: number; count: number }>();
  for (const h of list || []) {
    const cid = (h.chatId ?? null) as string | null;
    const cname = (h.chatName ?? null) as string | null;
    const key = cid ?? '__null__';
    const timestamp = Number(h?.timestamp) || 0;
    if (!map.has(key)) map.set(key, { chatId: cid, chatName: cname, lastSeen: timestamp, count: 1 });
    else {
      const current = map.get(key)!;
      current.count += 1;
      if (timestamp >= current.lastSeen && cname) current.chatName = cname;
      if (timestamp > current.lastSeen) current.lastSeen = timestamp;
    }
  }
  return Array.from(map.values()).sort((a, b) => b.lastSeen - a.lastSeen).map(v => {
    let display = v.chatName || '';
    if (!display) {
      if (v.chatId) display = v.chatId.length > 18 ? v.chatId.slice(0, 8) + '…' + v.chatId.slice(-4) : v.chatId;
      else display = '未分组/旧数据';
    }
    return { chatId: v.chatId, chatName: v.chatName, displayName: display, count: v.count };
  });
}

function currentStatsFilter(): StatsHistoryFilter {
  const { start, end } = getRangeDates();
  return {
    start,
    end,
    model: selectedModels.length ? selectedModels : STATS_FILTER_ALL,
    chat: selectedChat,
    endpoint: selectedEndpoint,
    credential: selectedCredential,
    requestType: selectedRequestType,
  };
}

function updateRangeHighlight() {
  const doc = getDoc();
  doc.querySelectorAll('[data-range]').forEach((el: any) => {
    const r = el.getAttribute('data-range');
    if (r === currentRange) { el.style.background = 'var(--ds-card)'; el.style.fontWeight = '600'; }
    else { el.style.background = ''; el.style.fontWeight = ''; }
  });
  // 日历仅自定义时显示
  const calWrap = doc.getElementById('aus-date-calendar');
  if (calWrap) calWrap.style.display = currentRange === 'custom' ? 'block' : 'none';
}

/**
 * 「全部」的记录数超过上限时禁用：灰字 + 禁止点击 + title 说明原因。
 * 只禁这一个选项，今天 / 昨天 / 近 7 天等预设始终可选。
 */
function paintRangeOptions(history?: any[]): void {
  const doc = getDoc();
  const el = doc.querySelector('#aus-range-dropdown [data-range="all"]') as HTMLElement | null;
  if (!el) return;
  const total = (history || lastStatsHistory || []).length;
  const blocked = allRangeBlocked(total);
  el.setAttribute('data-range-disabled', blocked ? '1' : '0');
  el.style.color = blocked ? 'var(--ds-text-3)' : 'var(--ds-text)';
  el.style.cursor = blocked ? 'not-allowed' : 'pointer';
  el.style.opacity = blocked ? '0.55' : '';
  el.title = blocked ? `共 ${total} 条记录，超过 ${STATS_RANGE_ALL_LIMIT} 条上限；请改用近 30 天等预设范围` : '';
}

function renderCalendar() {
  const doc = getDoc();
  const cal = doc.getElementById('aus-date-calendar');
  if (!cal) return;
  updateRangeHighlight();
  if (currentRange !== 'custom') return;
  const todayStr = localDay(Date.now());
  if (!customStart) customStart = todayStr;
  if (!customEnd) customEnd = todayStr;
  const initialCount = lastStatsHistory.length ? countEntriesInDayRange(lastStatsHistory, customStart, customEnd) : 0;
  cal.innerHTML = `<div style="padding:12px;min-width:260px;display:grid;gap:10px;">
    <div><div style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);margin-bottom:4px;">开始日期</div><input type="date" id="aus-custom-start" value="${customStart}" max="${todayStr}" style="width:100%;padding:8px 10px;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-base);box-sizing:border-box;"></div>
    <div><div style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);margin-bottom:4px;">结束日期</div><input type="date" id="aus-custom-end" value="${customEnd}" max="${todayStr}" style="width:100%;padding:8px 10px;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-base);box-sizing:border-box;"></div>
    <button id="aus-custom-apply" style="padding:8px 12px;border-radius:999px;background:var(--ds-black);color:var(--ds-black-text);border:none;font-size:var(--aus-fs-base);cursor:pointer;">应用</button>
    <div id="aus-custom-hint" style="font-size:var(--aus-fs-xs);color:var(--ds-text-2);">范围内 ${initialCount} 条记录</div>
  </div>`;
  const startEl = doc.getElementById('aus-custom-start') as HTMLInputElement | null;
  const endEl = doc.getElementById('aus-custom-end') as HTMLInputElement | null;
  const applyBtn = doc.getElementById('aus-custom-apply');
  const apply = async () => {
    let start = startEl ? (startEl.value || todayStr) : todayStr;
    let end = endEl ? (endEl.value || todayStr) : todayStr;
    if (start > end) { const t = start; start = end; end = t; if (startEl) startEl.value = start; if (endEl) endEl.value = end; }
    const all = lastStatsHistory.length ? lastStatsHistory : await getHistoryForStats();
    const count = countEntriesInDayRange(all, start, end);
    const hint = doc.getElementById('aus-custom-hint');
    // 超限时不写入筛选状态：输入框保留用户刚选的值，方便继续缩小范围
    if (customRangeBlocked(count)) {
      if (hint) {
        hint.textContent = `该范围共 ${count} 条记录，超过 ${STATS_RANGE_CUSTOM_LIMIT} 条上限，请缩小范围`;
        hint.style.color = 'var(--ds-red)';
      }
      toast('warning', `该日期范围共 ${count} 条记录，超过 ${STATS_RANGE_CUSTOM_LIMIT} 条上限，请缩小日期范围`);
      return;
    }
    customStart = start;
    customEnd = end;
    if (hint) {
      hint.textContent = `范围内 ${count} 条记录`;
      hint.style.color = 'var(--ds-text-2)';
    }
    updatePickerLabel();
    updateRangeHighlight();
    renderStatsView();
  };
  if (startEl) startEl.onchange = () => { void apply(); };
  if (endEl) endEl.onchange = () => { void apply(); };
  if (applyBtn) applyBtn.onclick = () => { void apply(); };
}

function updatePickerLabel() {
  const doc = getDoc();
  const label = doc.getElementById('aus-range-label');
  if (!label) return;
  const map: any = { all:'全部', today:'今天', yesterday:'昨天', '7d':'近 7 天', '30d':'近 30 天', month:'本月', lastMonth:'上月', custom:'自定义' };
  if (currentRange === 'custom' && customStart && customEnd) {
    label.textContent = customStart === customEnd ? customStart : `${customStart} ~ ${customEnd}`;
  } else label.textContent = map[currentRange] || '近 30 天';
  updateRangeHighlight();
}

function renderModelPicker(modelsHist?: any[]) {
  const doc = getDoc();
  const dropdown = doc.getElementById('aus-model-dropdown');
  const label = doc.getElementById('aus-model-label');
  if (!dropdown || !label) return;
  const models = getRecordedModels(modelsHist);
  // 全量模型用于校验已选项；下拉只列出未被隐藏的（「模型展示管理」的「下拉选项」集合），
  // 已选中的模型即使被隐藏也照旧参与统计。
  const validModels = new Set(models);
  selectedModels = selectedModels.filter((model) => validModels.has(model));
  const visibleModels = filterModelPickerRows(models);
  const allSelected = selectedModels.length === 0;
  label.textContent = allSelected ? '全部' : selectedModels.length === 1 ? selectedModels[0] : `已选 ${selectedModels.length} 项`;
  label.title = allSelected ? '全部模型' : selectedModels.join('、');
  let html = `<label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${allSelected?'background:var(--ds-card);font-weight:600;':''}"><input type="checkbox" data-model-all ${allSelected?'checked':''} class="aus-checkbox" /><span>全部模型</span></label>`;
  for (const m of visibleModels) {
    const checked = selectedModels.includes(m);
    const active = checked ? 'background:var(--ds-card);font-weight:600;' : '';
    html += `<label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active}"><input type="checkbox" data-model="${esc(m)}" ${checked?'checked':''} class="aus-checkbox" /><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(m)}</span></label>`;
  }
  if (!visibleModels.length) {
    html += '<div style="padding:8px 10px;color:var(--ds-text-3);font-size:var(--aus-fs-base);">'
      + (models.length ? '模型已全部隐藏（可在「模型展示管理」中恢复）' : '暂无模型')
      + '</div>';
  }
  // 模型筛选是多选：下拉保持展开，勾选后只就地重画勾选态（含胶囊文案），统计页留到下一帧再画。
  // 重画前记下滚动位置，长模型列表不会在勾选时跳回顶部。
  // 收起时 display:none，读 scrollTop 会为了一个马上被覆盖的值强制同步排版；只在展开时保住位置
  const keepScroll = isDropOpen(dropdown);
  const dropdownScrollTop = keepScroll ? dropdown.scrollTop : 0;
  dropdown.innerHTML = html;
  if (keepScroll) dropdown.scrollTop = dropdownScrollTop;
  const allInput = dropdown.querySelector('[data-model-all]') as HTMLInputElement | null;
  if (allInput) {
    allInput.onchange = () => {
      selectedModels = [];
      renderModelPicker(lastStatsHistory);
      afterNextPaint(() => { void renderStatsView(); });
    };
  }
  dropdown.querySelectorAll('input[data-model]').forEach((el: any) => {
    el.onchange = () => {
      const model = el.getAttribute('data-model') || '';
      if (!model) return;
      if (el.checked) {
        if (!selectedModels.includes(model)) selectedModels.push(model);
      } else {
        selectedModels = selectedModels.filter((item) => item !== model);
      }
      renderModelPicker(lastStatsHistory);
      afterNextPaint(() => { void renderStatsView(); });
    };
  });
}

function renderChatPicker(chatHist?: any[]) {
  const doc = getDoc();
  const dropdown = doc.getElementById('aus-chat-dropdown');
  const label = doc.getElementById('aus-chat-label');
  if (!dropdown || !label) return;
  const fullList = chatHist ? getRecordedChatsFrom(chatHist) : getRecordedChatsFrom((getSelectedSave() as any)?.history || []);
  // 下拉只列出未被隐藏的对话（「对话展示管理」的「下拉选项」集合）；
  // 选中项即使被隐藏也照常按名称显示，统计口径始终按全量历史计算。
  const list = filterPickerRows(fullList);
  const currentChatId = getCurrentChatIdForStore();
  const isCurrentChat = selectedChat === STATS_FILTER_CURRENT_CHAT;
  const currentOption = currentChatId ? fullList.find(c => c.chatId === currentChatId) : undefined;
  const find = fullList.find(c => (c.chatId ?? '__null__') === selectedChat);
  label.textContent = selectedChat === STATS_FILTER_ALL
    ? '全部'
    : isCurrentChat
      ? '当前对话'
      : (find?.displayName || selectedChat);
  label.title = isCurrentChat
    ? (currentChatId || '当前没有打开的对话')
    : (find?.chatId || find?.displayName || '');
  let html = `<div data-chat="${STATS_FILTER_ALL}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${selectedChat===STATS_FILTER_ALL?'background:var(--ds-card);font-weight:600;':''}">全部</div>`;
  // 「当前对话」是动态项：打开面板时现场解析当前 chatId，不参与隐藏，也不要求当前对话已有记录
  html += `<div data-chat="${STATS_FILTER_CURRENT_CHAT}" title="${esc(currentChatId ? `按当前对话筛选：${currentOption?.displayName || currentChatId}` : '当前没有打开的对话')}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${isCurrentChat?'background:var(--ds-card);font-weight:600;':''}">当前对话</div>`;
  for (const c of list) {
    const key = c.chatId ?? '__null__';
    const active = key === selectedChat ? 'background:var(--ds-card);font-weight:600;' : '';
    html += `<div data-chat="${esc(key)}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active}" title="${esc(c.chatId || '')}">${esc(c.displayName)}</div>`;
  }
  if (!list.length) {
    html += '<div style="padding:8px 10px;color:var(--ds-text-3);font-size:var(--aus-fs-base);">'
      + (fullList.length ? '对话已全部隐藏（可在「对话展示管理」中恢复）' : '暂无对话')
      + '</div>';
  }
  dropdown.innerHTML = html;
  dropdown.querySelectorAll('[data-chat]').forEach((el: any) => {
    el.onclick = () => {
      selectedChat = el.getAttribute('data-chat') || '__all__';
      // 先瞬时关掉浮层、下一帧再重建页面：否则关与重绘挤在同一个任务里，浮层要等整页重画完才消失
      closeDropdownThenPaint(dropdown, () => {
        renderChatPicker(chatHist);
        renderStatsView();
      });
    };
  });
}

function renderEndpointPicker(history?: any[]) {
  const doc = getDoc();
  const dropdown = doc.getElementById('aus-endpoint-dropdown');
  const label = doc.getElementById('aus-endpoint-label');
  if (!dropdown || !label) return;
  const options = getEndpointFilterOptions(history || []);
  const current = options.find((option) => option.id === selectedEndpoint);
  label.textContent = selectedEndpoint === STATS_FILTER_ALL
    ? '全部'
    : selectedEndpoint === STATS_FILTER_UNKNOWN
      ? '未记录接入'
      : current?.label || selectedEndpoint;
  label.title = label.textContent;
  const optionHtml = (id: string, text: string, title: string) => {
    const active = id === selectedEndpoint ? 'background:var(--ds-card);font-weight:600;' : '';
    return `<div data-endpoint="${esc(id)}" title="${esc(title)}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active}">${esc(text)}</div>`;
  };
  let html = optionHtml(STATS_FILTER_ALL, '全部', '全部');
  for (const option of options) html += optionHtml(option.id, option.label, option.label);
  if (!options.length) html += '<div style="padding:8px 10px;color:var(--ds-text-3);font-size:var(--aus-fs-base);">暂无接入记录</div>';
  dropdown.innerHTML = html;
  dropdown.querySelectorAll('[data-endpoint]').forEach((el: any) => {
    el.onclick = () => {
      selectedEndpoint = el.getAttribute('data-endpoint') || STATS_FILTER_ALL;
      selectedCredential = STATS_FILTER_ALL;
      closeDropdownThenPaint(dropdown, () => renderStatsView());
    };
  });
}

function renderCredentialPicker(history?: any[], endpoint = selectedEndpoint) {
  const doc = getDoc();
  const dropdown = doc.getElementById('aus-credential-dropdown');
  const label = doc.getElementById('aus-credential-label');
  if (!dropdown || !label) return;
  const options = getCredentialFilterOptions(history || [], endpoint);
  const current = options.find((option) => option.id === selectedCredential);
  label.textContent = selectedCredential === STATS_FILTER_ALL
    ? '全部'
    : selectedCredential === STATS_FILTER_UNKNOWN
      ? '未识别密钥'
      : current?.label || selectedCredential;
  label.title = label.textContent;
  const optionHtml = (id: string, text: string, title: string) => {
    const active = id === selectedCredential ? 'background:var(--ds-card);font-weight:600;' : '';
    return `<div data-credential="${esc(id)}" title="${esc(title)}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active}">${esc(text)}</div>`;
  };
  let html = optionHtml(STATS_FILTER_ALL, '全部', '全部');
  for (const option of options) html += optionHtml(option.id, option.label, option.label);
  if (!options.length) html += '<div style="padding:8px 10px;color:var(--ds-text-3);font-size:var(--aus-fs-base);">暂无密钥记录</div>';
  dropdown.innerHTML = html;
  dropdown.querySelectorAll('[data-credential]').forEach((el: any) => {
    el.onclick = () => {
      selectedCredential = el.getAttribute('data-credential') || STATS_FILTER_ALL;
      closeDropdownThenPaint(dropdown, () => renderStatsView());
    };
  });
}

function renderTypePicker() {
  const doc = getDoc();
  const dropdown = doc.getElementById('aus-type-dropdown');
  const label = doc.getElementById('aus-type-label');
  if (!dropdown || !label) return;
  label.textContent = requestTypeLabel(selectedRequestType);
  label.title = requestTypeTitle(selectedRequestType);
  const optionHtml = (id: string, text: string, title: string) => {
    const active = id === selectedRequestType ? 'background:var(--ds-card);font-weight:600;' : '';
    return `<div data-request-type="${esc(id)}" title="${esc(title)}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active}">${esc(text)}</div>`;
  };
  let html = optionHtml(STATS_FILTER_ALL, '全部', '按请求类型筛选');
  for (const option of REQUEST_TYPE_OPTIONS) html += optionHtml(option.id, option.label, option.title);
  dropdown.innerHTML = html;
  dropdown.querySelectorAll('[data-request-type]').forEach((el: any) => {
    el.onclick = () => {
      selectedRequestType = el.getAttribute('data-request-type') || STATS_FILTER_ALL;
      closeDropdownThenPaint(dropdown, () => renderStatsView());
    };
  });
}

export function positionFilterDropdown(btn: HTMLElement, dropdown: HTMLElement) {
  try {
    const doc = getDoc();
    const panel = doc.getElementById('aus-panel') as HTMLElement | null;
    if (!panel) return;
    const panelRect = panel.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const available = Math.max(160, panelRect.width - 16);
    dropdown.style.maxWidth = `${available}px`;
    dropdown.style.boxSizing = 'border-box';
    const width = Math.min(dropdown.offsetWidth || 220, available);
    const buttonLeft = btnRect.left - panelRect.left;
    const desiredLeft = Math.max(8, Math.min(buttonLeft, panelRect.width - width - 8));
    dropdown.style.left = `${desiredLeft - buttonLeft}px`;
    dropdown.style.right = 'auto';
  } catch {}
}

/** 下拉是否展开：只认 DOM 的 inline display（range 用 flex，其余用 block），不另存模块变量。 */
function isDropOpen(drop: HTMLElement | null | undefined): boolean {
  if (!drop) return false;
  const display = drop.style.display;
  return display === 'block' || display === 'flex';
}

function closeFilterDropdowns(except?: 'range' | 'model' | 'chat' | 'endpoint' | 'credential' | 'type') {
  const doc = getDoc();
  if (except !== 'range') {
    const el = doc.getElementById('aus-range-dropdown');
    if (el) el.style.display = 'none';
  }
  if (except !== 'model') {
    const el = doc.getElementById('aus-model-dropdown');
    if (el) el.style.display = 'none';
  }
  if (except !== 'chat') {
    const el = doc.getElementById('aus-chat-dropdown');
    if (el) el.style.display = 'none';
  }
  if (except !== 'endpoint') {
    const el = doc.getElementById('aus-endpoint-dropdown');
    if (el) el.style.display = 'none';
  }
  if (except !== 'credential') {
    const el = doc.getElementById('aus-credential-dropdown');
    if (el) el.style.display = 'none';
  }
  if (except !== 'type') {
    const el = doc.getElementById('aus-type-dropdown');
    if (el) el.style.display = 'none';
  }
}

function bindPicker() {
  const doc = getDoc();
  const btn = doc.getElementById('aus-range-btn');
  const dropdown = doc.getElementById('aus-range-dropdown');
  if (btn && dropdown) {
    btn.onclick = () => {
      const willOpen = !isDropOpen(dropdown);
      closeFilterDropdowns('range');
      dropdown.style.display = willOpen ? 'flex' : 'none';
      if (willOpen) {
        renderCalendar();
        positionFilterDropdown(btn as HTMLElement, dropdown as HTMLElement);
      }
    };
    doc.querySelectorAll('[data-range]').forEach((el: any) => {
      el.onclick = () => {
        const r = el.getAttribute('data-range') as RangeKey;
        // 「全部」超上限时只提示、不切换：渲染整份历史会把主线程占死
        if (r === 'all' && lastStatsHistory.length && allRangeBlocked(lastStatsHistory.length)) {
          paintRangeOptions(lastStatsHistory);
          toast('warning', `共 ${lastStatsHistory.length} 条记录，超过 ${STATS_RANGE_ALL_LIMIT} 条上限，不能选择「全部」`);
          return;
        }
        currentRange = r;
        if (r !== 'custom') { customStart=''; customEnd=''; }
        // 标签先就地改字（浮层已消失，标签必须立刻跟上），页面重建推到下一帧
        updatePickerLabel();
        closeDropdownThenPaint(dropdown, () => renderStatsView());
      };
    });
  }
  const mBtn = doc.getElementById('aus-model-btn');
  const mDropdown = doc.getElementById('aus-model-dropdown');
  if (mBtn && mDropdown) {
    mBtn.onclick = () => {
      const willOpen = !isDropOpen(mDropdown);
      closeFilterDropdowns('model');
      mDropdown.style.display = willOpen ? 'block' : 'none';
      if (willOpen) {
        renderModelPicker(lastStatsHistory);
        positionFilterDropdown(mBtn as HTMLElement, mDropdown as HTMLElement);
      }
    };
  }
  const cBtn = doc.getElementById('aus-chat-btn');
  const cDropdown = doc.getElementById('aus-chat-dropdown');
  if (cBtn && cDropdown) {
    cBtn.onclick = () => {
      const willOpen = !isDropOpen(cDropdown);
      closeFilterDropdowns('chat');
      cDropdown.style.display = willOpen ? 'block' : 'none';
      if (willOpen) {
        (async () => {
          try {
            const h = await getHistoryForStats();
            renderChatPicker(h);
          } catch { renderChatPicker(); }
          positionFilterDropdown(cBtn as HTMLElement, cDropdown as HTMLElement);
        })();
      }
    };
  }
  const eBtn = doc.getElementById('aus-endpoint-btn');
  const eDropdown = doc.getElementById('aus-endpoint-dropdown');
  if (eBtn && eDropdown) {
    eBtn.onclick = () => {
      const willOpen = !isDropOpen(eDropdown);
      closeFilterDropdowns('endpoint');
      eDropdown.style.display = willOpen ? 'block' : 'none';
      if (willOpen) {
        renderEndpointPicker(lastStatsHistory);
        positionFilterDropdown(eBtn as HTMLElement, eDropdown as HTMLElement);
      }
    };
  }
  const kBtn = doc.getElementById('aus-credential-btn');
  const kDropdown = doc.getElementById('aus-credential-dropdown');
  if (kBtn && kDropdown) {
    kBtn.onclick = () => {
      const willOpen = !isDropOpen(kDropdown);
      closeFilterDropdowns('credential');
      kDropdown.style.display = willOpen ? 'block' : 'none';
      if (willOpen) {
        renderCredentialPicker(lastStatsHistory);
        positionFilterDropdown(kBtn as HTMLElement, kDropdown as HTMLElement);
      }
    };
  }
  const tBtn = doc.getElementById('aus-type-btn');
  const tDropdown = doc.getElementById('aus-type-dropdown');
  if (tBtn && tDropdown) {
    tBtn.onclick = () => {
      const willOpen = !isDropOpen(tDropdown);
      closeFilterDropdowns('type');
      tDropdown.style.display = willOpen ? 'block' : 'none';
      if (willOpen) {
        renderTypePicker();
        positionFilterDropdown(tBtn as HTMLElement, tDropdown as HTMLElement);
      }
    };
  }
  const statsResetBtn = doc.getElementById('aus-stats-filter-reset');
  if (statsResetBtn) {
    statsResetBtn.onclick = () => {
      resetStatsFilters();
    };
  }
  // 点外部关闭：只看浮层自己是否展开（点击浮层内部或胶囊本身不算外部）
  const dropPairs: Array<[string, string]> = [
    ['aus-range-dropdown', 'aus-range-btn'],
    ['aus-model-dropdown', 'aus-model-btn'],
    ['aus-chat-dropdown', 'aus-chat-btn'],
    ['aus-endpoint-dropdown', 'aus-endpoint-btn'],
    ['aus-credential-dropdown', 'aus-credential-btn'],
    ['aus-type-dropdown', 'aus-type-btn'],
  ];
  doc.addEventListener('click', (e: any) => {
    const t = e.target as HTMLElement;
    for (const [dropId, btnId] of dropPairs) {
      const d = doc.getElementById(dropId) as HTMLElement | null;
      if (!isDropOpen(d)) continue;
      if (t.closest('#' + dropId) || t.closest('#' + btnId)) continue;
      (d as HTMLElement).style.display = 'none';
    }
  });
}

function renderChartSelectors() {
  const doc = getDoc();
  const yBtn = doc.getElementById('aus-chart-y-btn');
  const xBtn = doc.getElementById('aus-chart-x-btn');
  const yDrop = doc.getElementById('aus-chart-y-dropdown');
  const xDrop = doc.getElementById('aus-chart-x-dropdown');
  const yLabel = doc.getElementById('aus-chart-y-label');
  const xLabel = doc.getElementById('aus-chart-x-label');
  if (!yBtn || !xBtn || !yDrop || !xDrop) return;
  // Y 多选（按 Token / 费用 / 性能 / 比率分组）
  const ySel: string[] = getYSelected() as any;
  if (yLabel) yLabel.textContent = ySel.length ? `${ySel.length} 项` : '选择';
  let yHtml = '';
  for (const group of Y_GROUPS) {
    const opts = Y_OPTIONS.filter(o => o.group === group.key);
    if (!opts.length) continue;
    yHtml += `<div style="padding:6px 8px 2px;font-size:var(--aus-fs-xs);color:var(--ds-text-3);font-weight:600;">${group.label}</div>`;
    for (const opt of opts) {
      const checked = ySel.includes(opt.key);
      yHtml += `<label style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;cursor:pointer;font-size:var(--aus-fs-sm);${checked?'background:var(--ds-card);':''}"><input type="checkbox" data-ykey="${opt.key}" ${checked?'checked':''} class="aus-checkbox" /><span style="display:inline-block;width:8px;height:8px;background:${opt.color};border-radius:2px;"></span>${opt.label}<span style="margin-left:auto;color:var(--ds-text-3);font-size:var(--aus-fs-sm);">${opt.unit}</span></label>`;
    }
  }
  const typeSel = getChartType();
  const typeOpts = [ { v:'auto', l:'自动' }, { v:'bar', l:'柱状' }, { v:'line', l:'曲线' }, { v:'area', l:'面积' } ];
  yHtml += `<div style="margin-top:4px;border-top:1px solid var(--ds-border);padding:6px 8px 2px;font-size:var(--aus-fs-xs);color:var(--ds-text-3);font-weight:600;">展示方式</div>`;
  yHtml += `<div style="display:flex;gap:4px;flex-wrap:wrap;padding:2px 6px 6px;">${typeOpts.map(t => `<div data-chart-type="${t.v}" style="padding:4px 9px;border-radius:999px;border:1px solid var(--ds-border);font-size:var(--aus-fs-sm);cursor:pointer;${typeSel===t.v?'background:var(--ds-card);font-weight:600;':''}">${t.l}</div>`).join('')}</div>`;
  const axisSel = getAxisLabelMode();
  const axisOpts = [ { v:'auto', l:'自动' }, { v:'all', l:'全部' }, { v:'hide', l:'隐藏' } ];
  yHtml += `<div style="padding:2px 8px 2px;font-size:var(--aus-fs-xs);color:var(--ds-text-3);font-weight:600;">轴标签</div>`;
  yHtml += `<div style="display:flex;gap:4px;flex-wrap:wrap;padding:2px 6px 8px;align-items:center;"><span style="font-size:var(--aus-fs-xs);color:var(--ds-text-3);">左右轴合计 &gt; 2 时默认隐藏叠加</span>${axisOpts.map(a => `<div data-axis-label="${a.v}" style="padding:4px 9px;border-radius:999px;border:1px solid var(--ds-border);font-size:var(--aus-fs-sm);cursor:pointer;${axisSel===a.v?'background:var(--ds-card);font-weight:600;':''}">${a.l}</div>`).join('')}</div>`;
  // 重建下拉内容时保住滚动位置：Y 是多选、不再收起，用户滚到「费用」组勾选后列表不能自己跳回顶部
  const keepYScroll = isDropOpen(yDrop);
  const yScrollTop = keepYScroll ? yDrop.scrollTop : 0;
  yDrop.innerHTML = yHtml;
  if (keepYScroll) yDrop.scrollTop = yScrollTop;
  yDrop.querySelectorAll('input[data-ykey]').forEach((el: any)=>{
    el.onchange = () => {
      const key = el.getAttribute('data-ykey') as any;
      toggleY(key);
      // 多选下拉保持展开：就地刷新这一行的勾选态与胶囊文案（toggleY 会拒绝取消最后一项，按结果回写），图表留到下一帧再画
      const on = (getYSelected() as any[]).includes(key);
      el.checked = on;
      const row = el.closest('label') as HTMLElement | null;
      if (row) row.style.background = on ? 'var(--ds-card)' : '';
      const count = (getYSelected() as any[]).length;
      if (yLabel) yLabel.textContent = count ? count + ' 项' : '选择';
      afterNextPaint(() => { void renderStatsView(); });
    };
  });
  yDrop.querySelectorAll('[data-chart-type]').forEach((el: any)=>{
    el.onclick = () => {
      setChartType(el.getAttribute('data-chart-type') as any);
      closeDropdownThenPaint(yDrop, () => {
        renderChartSelectors();
        renderStatsView();
      });
    };
  });
  yDrop.querySelectorAll('[data-axis-label]').forEach((el: any)=>{
    el.onclick = () => {
      setAxisLabelMode(el.getAttribute('data-axis-label') as any);
      closeDropdownThenPaint(yDrop, () => {
        renderChartSelectors();
        renderStatsView();
      });
    };
  });
  // X 单选
  const xSel = getXSelected();
  const xMap: any = { round:'轮次', hour:'每小时', day:'每日', week:'每周', month:'每月' };
  if (xLabel) xLabel.textContent = xMap[xSel] || xSel;
  let xHtml = '';
  for (const opt of X_OPTIONS) {
    const active = opt.key===xSel;
    xHtml += `<div data-xkey="${opt.key}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active?'background:var(--ds-card);font-weight:600;':''}">${opt.label}</div>`;
  }
  xDrop.innerHTML = xHtml;
  xDrop.querySelectorAll('[data-xkey]').forEach((el:any)=>{
    el.onclick = () => {
      setXSelected(el.getAttribute('data-xkey') as any);
      closeDropdownThenPaint(xDrop, () => {
        renderChartSelectors();
        renderStatsView();
      });
    };
  });
}

function bindChartSelectors() {
  const doc = getDoc();
  const yBtn = doc.getElementById('aus-chart-y-btn');
  const yDrop = doc.getElementById('aus-chart-y-dropdown');
  const xBtn = doc.getElementById('aus-chart-x-btn');
  const xDrop = doc.getElementById('aus-chart-x-dropdown');
  if (yBtn && yDrop) {
    yBtn.onclick = () => {
      const willOpen = !isDropOpen(yDrop);
      yDrop.style.display = willOpen ? 'block' : 'none';
      if (willOpen) { const xD = doc.getElementById('aus-chart-x-dropdown'); if (xD) xD.style.display='none'; renderChartSelectors(); }
    };
  }
  if (xBtn && xDrop) {
    xBtn.onclick = () => {
      const willOpen = !isDropOpen(xDrop);
      xDrop.style.display = willOpen ? 'block' : 'none';
      if (willOpen) { const yD = doc.getElementById('aus-chart-y-dropdown'); if (yD) yD.style.display='none'; renderChartSelectors(); }
    };
  }
  doc.addEventListener('click', (e:any)=>{
    const t = e.target as HTMLElement;
    const yD = doc.getElementById('aus-chart-y-dropdown') as HTMLElement | null;
    if (isDropOpen(yD) && !t.closest('#aus-chart-y-dropdown') && !t.closest('#aus-chart-y-btn')) (yD as HTMLElement).style.display = 'none';
    const xD = doc.getElementById('aus-chart-x-dropdown') as HTMLElement | null;
    if (isDropOpen(xD) && !t.closest('#aus-chart-x-dropdown') && !t.closest('#aus-chart-x-btn')) (xD as HTMLElement).style.display = 'none';
  });
  // 初始化即按已保存配置刷新胶囊文案（Y 项数、X 维度），刷新后不必点开下拉才对
  renderChartSelectors();
}

// 可配置图表（Y多选 X单选，双轴）
let chart: any = null;
let rangeZoom: RangeZoomHandle | null = null;
async function renderChart(filteredRaw: any[]) {
  const doc = getDoc();
  const el = doc.getElementById('aus-stats-chart') as HTMLElement | null;
  if (!el) return;
  const yKeys = getYSelected() as any;
  const xKey = getXSelected() as any;
  const { labels, series, tips } = aggregateForChart(filteredRaw, yKeys, xKey);
  if (!labels.length) {
    if (chart) { try { chart.dispose(); } catch {} chart = null; }
    if (chart) { try { detachChartZoom(chart); } catch {} }
    if (rangeZoom) { try { rangeZoom.destroy(); } catch {} rangeZoom = null; }
    el.innerHTML = '<div style="text-align:center;padding:40px;color:var(--ds-text-3);font-size:var(--aus-fs-base);">该筛选无数据（历史 ' + filteredRaw.length + ' 条）</div>';
    return;
  }
  const w = (el as HTMLElement).clientWidth, h = (el as HTMLElement).clientHeight;
  if (w === 0 || h === 0) {
    // 统计页隐藏时（首次加载默认显示概览），不报错不重试，等待切换到统计页时由 switchView 触发
    const statsView = doc.querySelector('[data-view="stats"]') as HTMLElement | null;
    const isHidden = statsView ? (statsView.style.display === 'none' || (statsView as any).offsetParent === null) : false;
    if (isHidden) {
      try { const { log } = await import('../utils/logger'); log.debug('renderChart 容器隐藏，等待切换'); } catch {}
      return;
    }
    const tries = (renderChart as any)._retryCount || 0;
    if (tries >= 80) {
      el.innerHTML = '<div style="text-align:center;padding:20px;color:var(--ds-text-3);font-size:var(--aus-fs-sm);">图表容器未就绪，请切换视图重试</div>';
      return;
    }
    (renderChart as any)._retryCount = tries + 1;
    setTimeout(() => renderChart(filteredRaw), 120);
    return;
  }
  (renderChart as any)._retryCount = 0;
  let echarts: any;
  try {
    echarts = await import('echarts/core').then(async (ec: any) => {
      const { BarChart, LineChart } = await import('echarts/charts');
      const { GridComponent, TooltipComponent, DataZoomInsideComponent } = await import('echarts/components');
      const { CanvasRenderer } = await import('echarts/renderers');
      ec.use([BarChart, LineChart, GridComponent, TooltipComponent, DataZoomInsideComponent, CanvasRenderer]);
      return ec;
    });
  } catch (e) {
    el.innerHTML = '<div style="text-align:center;padding:20px;color:#DC2626;font-size:var(--aus-fs-base);">图表加载失败，请检查网络后重试</div>';
    console.error('[Api-Usage] echarts load failed', e);
    return;
  }
  if (!chart) {
    chart = echarts.init(el);
    // 点别处 / 滚页面时收起悬浮窗（移动端没有 mouseout，ECharts 不会自己收）
    registerChartTooltipDismiss(chart);
  } else {
    resizeChart(chart, el);
  }
  const kinds = new Set(series.map(s => s.kind));
  const hasToken = kinds.has('token');
  const hasCost = kinds.has('cost');
  const hasCount = kinds.has('count');
  const hasDuration = kinds.has('duration');
  const hasRate = kinds.has('rate');
  const hasPercent = kinds.has('percent');
  const chartType = getChartType();
  const cBorder = themeColor('--ds-border', '#E5E7EB');
  const cCard = themeColor('--ds-card', '#F5F6F7');
  const cText3 = themeColor('--ds-text-3', '#9CA3AF');
  const curCur = (()=>{ try{  return getDisplayCurrency(); } catch{ return {code:'CNY',symbol:'¥',rate:1} as any; } })();
  if (hasCost) {
    // 费用单位动态换算：CNY→USD 时图表数据需除以汇率
    for (const s of series) if (s.kind==='cost') s.data = s.data.map((v:any)=> curCur.code==='USD' ? Number((Number(v)/curCur.rate).toFixed(4)) : v);
  }
  // 窄屏（手机竖屏）压缩轴占位：隐藏轴名、缩小字号、Token 用 万/k 缩写，避免左右轴挤掉绘图区
  const narrow = w < 560;
  const labelSize = narrow ? 10 : 12;
  const axisGap = narrow ? 40 : 46;
  const compactNum = (v: number) => {
    const n = Number(v);
    if (!isFinite(n)) return '0';
    if (Math.abs(n) >= 10000) return (n / 10000).toFixed(Math.abs(n) % 10000 ? 1 : 0) + '万';
    if (Math.abs(n) >= 1000) return (n / 1000).toFixed(Math.abs(n) % 1000 ? 1 : 0) + 'k';
    return String(Math.round(n));
  };
  // 多轴：左轴 token（无 token 时放请求数），其余按类型依次挂右侧并偏移，避免互相压线
  const yAxis: any[] = [];
  const axisIndex: Record<string, number> = {};
  let rightOffset = 0;
  const labelStyle = { color: cText3, fontSize: labelSize };
  const addAxis = (key: string, cfg: any, left = false, gap = axisGap) => {
    const axis: any = { type:'value', ...cfg };
    if (left) axis.position = 'left';
    else { axis.position = 'right'; axis.offset = rightOffset; rightOffset += gap; }
    axisIndex[key] = yAxis.length;
    yAxis.push(axis);
  };
  if (hasToken) addAxis('token', { name: narrow ? '' : 'tokens', axisLine:{show:false}, splitLine:{lineStyle:{color:cCard}}, axisLabel: { ...labelStyle, formatter: compactNum } }, true);
  if (hasCount) addAxis('count', { name: narrow ? '' : '次', minInterval:1, axisLine:{show:false}, splitLine:{show:false}, axisLabel: narrow ? { show:false } : labelStyle }, !hasToken, narrow ? 12 : axisGap);
  if (hasCost) addAxis('cost', { name: narrow ? '' : curCur.code, axisLine:{show:false}, splitLine:{show:false}, axisLabel:{ ...labelStyle, formatter:(v:number)=> curCur.symbol + Number(v).toFixed(narrow ? 3 : 4) } });
  if (hasDuration) addAxis('duration', { name: narrow ? '' : '耗时 s', axisLine:{show:false}, splitLine:{show:false}, axisLabel:{ ...labelStyle, formatter:(v:number)=> Number(v).toFixed(1) } });
  if (hasRate) addAxis('rate', { name: narrow ? '' : '速率 t/s', axisLine:{show:false}, splitLine:{show:false}, axisLabel:{ ...labelStyle, formatter:(v:number)=> Math.round(v) } });
  if (hasPercent) addAxis('percent', { name: narrow ? '' : '%', min:0, max:100, axisLine:{show:false}, splitLine:{show:false}, axisLabel:{ ...labelStyle, formatter:(v:number)=> v + '%' } });
  // 轴标签模式：auto 在左右轴合计 > 2 时只保留左轴，右轴标签隐藏并叠加到同一位置（tooltip 仍可看数值）
  const axisMode = getAxisLabelMode();
  const totalAxisCount = yAxis.length;
  const hideRightLabels = axisMode === 'hide' || (axisMode === 'auto' && totalAxisCount > 2);
  if (hideRightLabels) {
    for (const axis of yAxis) {
      if (axis.position !== 'right') continue;
      axis.name = '';
      axis.axisLabel = { ...(axis.axisLabel || {}), show: false };
      axis.axisLine = { show: false };
      axis.axisTick = { show: false };
      axis.offset = 0;
    }
    rightOffset = 0;
  }
  // 柱宽估算 + 顶部圆角（半径 ≈ 柱宽 1/6，见 chart-bar.ts）
  const BAR_MAX_WIDTH = 18;
  const barWidth = estimateBarWidth(w || 320, narrow ? 70 : 104, labels.length, BAR_MAX_WIDTH);
  // 堆叠次序按「输出最深压底、命中最浅置顶」重排（只影响绘制顺序，不改变 Y 选择顺序）
  const drawSeries = tokenStackDrawOrder(series);
  const tokenSeries = drawSeries.filter(s => s.kind === 'token');
  const lastTokenIdx = tokenSeries.length ? drawSeries.indexOf(tokenSeries[tokenSeries.length - 1]) : -1;
  const seriesOpt = drawSeries.map((s, idx)=>{
    const kind = s.kind;
    let type: 'bar' | 'line';
    if (chartType === 'bar') type = 'bar';
    else if (chartType === 'line' || chartType === 'area') type = 'line';
    else type = (kind === 'token' || kind === 'count') ? 'bar' : 'line';
    const isStack = kind === 'token' && type === 'bar';
    const isTop = idx === lastTokenIdx;
    let col = s.color;
    if (col === '#111827' || (typeof col === 'string' && col.indexOf('var(')===0)) col = themeColor('--ds-text', '#111827');
    const base: any = {
      name: s.name,
      type,
      yAxisIndex: axisIndex[kind] ?? 0,
      data: s.data,
      emphasis: { focus: 'series' },
      itemStyle: { color: col },
    };
    if (type === 'bar') {
      base.barMaxWidth = BAR_MAX_WIDTH;
      if (isStack) { base.stack = 'token'; base.barGap = '-100%'; }
      const radius = barTopRadius(barWidth);
      base.itemStyle.borderRadius = isStack ? (isTop ? radius : BAR_SQUARE) : radius;
    } else {
      base.smooth = true;
      base.symbol = 'circle';
      base.symbolSize = 4;
      base.lineStyle = { color: col, width: kind === 'percent' ? 1.6 : 2, type: kind === 'percent' ? 'dashed' : 'solid' };
      if (chartType === 'area' || (chartType === 'auto' && kind === 'percent')) {
        base.areaStyle = { color: col, opacity: 0.08 };
      }
    }
    return base;
  });
  const cCardInner = themeColor('--ds-card-inner', '#FFFFFF');
  const cText = themeColor('--ds-text', '#111827');
  // X 轴密度随容器宽度动态计算，最少展示 8 个
  const cw = w || 320;
  const minPerLabel = cw < 500 ? 42 : cw < 760 ? 56 : 68;
  const maxLabels = Math.max(8, Math.floor(cw / minPerLabel));
  const xInterval = labels.length <= maxLabels ? 0 : Math.ceil(labels.length / maxLabels) - 1;
  // 第一张图表常驻视窗滑块：数据点 ≥2 即显示，可拖中间平移、拖两端缩放。
  // 默认（含切换时间维度、切换 X 维度、改筛选后）都完整展示全部 X 轴数据，由用户自己拉窄放大。
  const showZoom = labels.length > 1;
  const savedZoom = getChartRange('stats-main');
  const gridLeft = narrow ? 40 : 50;
  const gridRight = 12 + rightOffset;
  chart.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: cCardInner,
      borderColor: cBorder,
      borderWidth: 1,
      // 浮层不越出图表容器：confine 负责夹取，CSS 上限负责不超尺寸
      ...CHART_TOOLTIP_CONFIG,
      textStyle: { color: cText, fontSize: 12 },
      formatter: (params:any)=>{
        if (!params?.length) return '';
        const idx = params[0].dataIndex;
        // 悬浮窗标题用完整日期时间（X 轴标签是压缩格式，看不清具体时刻）
        const label = tips[idx] || labels[idx];
        let html = `<div style="font-weight:600;margin-bottom:6px;">${esc(label)}</div>`;
        // 悬浮窗条目按 Y 选项顺序（命中 → 未命中 → 输出）展示，与读图习惯一致
        for (const p of sortTooltipParams(params)) {
          const v = p.value;
          const meta = Y_OPTIONS.find((o:any)=>o.label===p.seriesName);
          const kind = meta?.kind;
          let disp: string;
          if (kind === 'cost') disp = curCur.symbol + Number(v).toFixed(4) + ' ' + curCur.code;
          else if (kind === 'percent') disp = Number(v).toFixed(1) + ' %';
          else if (kind === 'duration') disp = Number(v).toFixed(2) + ' s';
          else if (kind === 'rate') disp = Math.round(Number(v)) + ' t/s';
          else if (kind === 'count') disp = Number(v).toLocaleString() + ' 次';
          // Token 类图例值跟随设置里的单位开关（Y 轴刻度不受影响）
          else disp = formatToken(Number(v), tokenUnitOf(state.settings)) + ' ' + (meta?.unit || '');
          html += `<div style="display:flex;align-items:center;gap:6px;"><span style="display:inline-block;width:8px;height:8px;background:${p.color};border-radius:2px;"></span>${esc(p.seriesName)}<span style="margin-left:auto;font-weight:600;">${disp}</span></div>`;
        }
        return `<div style="padding:4px 2px;min-width:180px;">${html}</div>`;
      }
    },
    grid: { left: gridLeft, right: gridRight, top: 8, bottom: showZoom ? (narrow ? 50 : 54) : 28 },
    // 底部视窗滑块：拖中间平移 X 轴，拖两端改变可视范围（缩放）
    dataZoom: showZoom
      ? [{ type: 'inside', xAxisIndex: 0, start: savedZoom?.start ?? 0, end: savedZoom?.end ?? 100, zoomOnMouseWheel: false, moveOnMouseMove: true, zoomLock: true }]
      : undefined,
    // 有视窗滑块时让 ECharts 按当前可视范围自适应标签密度（缩放后不会只剩一两个刻度）
    xAxis: { type:'category', data: labels, axisLine:{lineStyle:{color:cBorder}}, axisLabel:{color:cText3,fontSize: 12,interval: showZoom ? 'auto' : xInterval,rotate: labels.length>12?30:0, hideOverlap: false} },
    yAxis: yAxis.length?yAxis:{ type:'value', axisLabel:{color:cText3,fontSize: 12} },
    series: seriesOpt,
  }, true);
  // 自绘视窗滑块（与 inside dataZoom 双向同步，触屏可拖）
  rangeZoom = attachChartZoom({
    doc,
    chart,
    container: el,
    left: gridLeft,
    right: gridRight,
    bottom: narrow ? 2 : 4,
    enabled: showZoom,
    rangeKey: 'stats-main',
  });
  setTimeout(()=>{ resizeChart(chart, el); }, 60);
}

function renderModelSummary(filtered: any[]) {
  const doc = getDoc();
  const tbody = doc.getElementById('aus-summary-tbody');
  if (!tbody) return;
  lastSummaryFiltered = filtered;
  // 确保表头排序交互已绑定（面板创建后才有 DOM）
  try { bindSummarySort(); } catch {}
  try { updateSummarySortHeader(); } catch {}
  if (!filtered.length) { tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:16px;color:var(--ds-text-3);">暂无数据</td></tr>'; return; }
  const map: Record<string, { count: number; hit: number; miss: number; out: number; total: number; cost: number; dur: number; rate: number; rateCnt: number }> = {};
  for (const h of filtered) {
    const m = h.model || 'unknown';
    if (!map[m]) map[m] = { count: 0, hit: 0, miss: 0, out: 0, total: 0, cost: 0, dur: 0, rate: 0, rateCnt: 0 };
    const e = map[m]; e.count++; e.hit += h.cache_hit_tokens || 0; e.miss += h.cache_miss_tokens || 0; e.out += h.completion_tokens || 0; e.total += h.total_tokens || 0; e.cost += h.cost || 0;
    if (h.duration) { e.dur += h.duration; }
    if (h.tokenRate) { e.rate += h.tokenRate; e.rateCnt++; }
  }
  type Row = { m: string; count: number; hit: number; miss: number; out: number; total: number; cost: number; avgCost: number; avgDurVal: number; avgRateVal: number; avgDurStr: string; avgRateStr: string };
  let list: Row[] = Object.keys(map).map(m => {
    const e = map[m];
    const avgCost = e.count ? e.cost / e.count : 0;
    const avgDurVal = e.count && e.dur ? e.dur / e.count : -1;
    const avgDurStr = e.count && e.dur ? (e.dur / e.count / 1000).toFixed(1) + 's' : '—';
    const avgRateVal = e.rateCnt ? e.rate / e.rateCnt : -1;
    const avgRateStr = e.rateCnt ? Math.round(e.rate / e.rateCnt) + ' t/s' : '—';
    return { m, count: e.count, hit: e.hit, miss: e.miss, out: e.out, total: e.total, cost: e.cost, avgCost, avgDurVal, avgRateVal, avgDurStr, avgRateStr };
  });
  // 只列出未被隐藏的模型（「模型展示管理」的「表格展示」集合）：隐藏只影响这张表，
  // 统计合计、图表与历史记录仍按全量历史计算。
  const totalModels = list.length;
  list = filterVisibleModelRows(list, (row) => row.m);
  try {
    const badge = doc.getElementById('aus-model-manage-count');
    if (badge) {
      const hiddenCount = hiddenModelCountFor('table');
      badge.textContent = hiddenCount ? '已隐藏 ' + hiddenCount + ' 个' : '';
      badge.style.display = hiddenCount ? '' : 'none';
    }
  } catch {}
  const sortKey = summarySort.key;
  if (sortKey) {
    const dir = summarySort.dir === 'asc' ? 1 : -1;
    const getVal = (r: Row): number => {
      switch (sortKey) {
        case 'count': return r.count;
        case 'hit': return r.hit;
        case 'miss': return r.miss;
        case 'out': return r.out;
        case 'total': return r.total;
        case 'cost': return r.cost;
        case 'avgCost': return r.avgCost;
        case 'avgDur': return r.avgDurVal;
        case 'avgRate': return r.avgRateVal;
        default: return 0;
      }
    };
    list.sort((a, b) => {
      const av = getVal(a), bv = getVal(b);
      if (av === bv) return a.m.localeCompare(b.m);
      return (av - bv) * dir;
    });
  } else {
    list.sort((a, b) => a.m.localeCompare(b.m));
  }
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:16px;color:var(--ds-text-3);">'
      + (totalModels ? '全部模型都已隐藏 · 点击右上角「管理模型」恢复显示' : '暂无数据')
      + '</td></tr>';
    return;
  }
  const fmtC = (v:number)=>{ try{  return formatMoney(v||0,4);} catch{ return '¥'+(v||0).toFixed(4)+' CNY'; } };
  // Token 列跟随单位开关，缩写态带 title 完整值
  const tokCell = (v:number)=>{ const unit = tokenUnitOf(state.settings); const full = tokenTitle(v, unit); return full ? '<span title="'+full+' tokens">'+formatToken(v, unit)+'</span>' : formatToken(v, unit); };
  const rows = list.map(r => {
     return `<tr style="border-bottom:1px solid var(--ds-card);"><td style="padding:6px 8px;text-align:left;color:var(--ds-text);font-weight:500;max-width:140px;overflow:hidden;text-overflow:ellipsis;">${esc(r.m)}</td><td style="padding:6px 8px;text-align:right;">${r.count}</td><td style="padding:6px 8px;text-align:right;color:#0BA25E;">${tokCell(r.hit)}</td><td style="padding:6px 8px;text-align:right;color:#DC2626;">${tokCell(r.miss)}</td><td style="padding:6px 8px;text-align:right;color:var(--aus-token-output);">${tokCell(r.out)}</td><td style="padding:6px 8px;text-align:right;font-weight:600;">${tokCell(r.total)}</td><td style="padding:6px 8px;text-align:right;color:var(--ds-text);">${fmtC(r.cost)}</td><td style="padding:6px 8px;text-align:right;">${fmtC(r.avgCost)}</td><td style="padding:6px 8px;text-align:right;color:var(--ds-text-2);">${r.avgDurStr}</td><td style="padding:6px 8px;text-align:right;color:#0BA25E;">${r.avgRateStr}</td></tr>`;
  }).join('');
  tbody.innerHTML = rows;
}

let cachedAllHistory: any[] | null = null;
let cachedHistoryKeys: Set<string> | null = null;
let allHistoryPromise: Promise<any[]> | null = null;

export function invalidateStatsCache() {
  cachedAllHistory = null;
  cachedHistoryKeys = null;
  lastStatsHistory = [];
}
try {
  onDataEvent(DataEvents.HISTORY_ADDED, invalidateStatsCache);
  onDataEvent(DataEvents.UPDATED, invalidateStatsCache);
} catch {}

export async function getHistoryForStats(): Promise<any[]> {
  const s: any = getSelectedSave();
  const hot: any[] = s?.history || [];
  if (cachedAllHistory) {
    const keyOf = historyRecordKey;
    // 全量历史在未收到数据事件时不会变化：索引只在失效后重建一次。
    // 热镜像只有最近 200 条，仍逐条合入以兜住宿主/异步载入期间漏通知的新记录。
    const seen = cachedHistoryKeys || (cachedHistoryKeys = new Set(cachedAllHistory.map(keyOf)));
    const fresh = hot.filter((h: any) => !seen.has(keyOf(h)));
    if (fresh.length) {
      for (const h of fresh) seen.add(keyOf(h));
      cachedAllHistory = [...fresh, ...cachedAllHistory].sort((a: any,b: any)=> b.timestamp - a.timestamp);
    }
    return cachedAllHistory;
  }
  if (allHistoryPromise) return allHistoryPromise;
  allHistoryPromise = (async () => {
    try {
      const all = await repository.getAllHistoryLite();
      const result = all || hot;
      cachedAllHistory = result;
      return result;
    } catch {
      // 冷库读不出来时仓库层已提示一次（历史页另有常驻告警与重试入口），这里退回热区保证页面能画
    } finally {
      allHistoryPromise = null;
    }
    cachedAllHistory = hot;
    return hot;
  })();
  return allHistoryPromise;
}

/** 视窗记忆签名：时间维度/筛选/X/Y/图表类型变化时重置为全量，仅页面切换时保留 */
let lastZoomSignature = '';
function currentZoomSignature(): string {
  const filter = currentStatsFilter();
  let chartType = '';
  try { chartType = getChartType(); } catch {}
  return [
    currentRange,
    filter.start || '',
    filter.end || '',
    Array.isArray(filter.model) ? filter.model.join(',') : String(filter.model || ''),
    String(filter.chat || ''),
    String(filter.endpoint || ''),
    String(filter.credential || ''),
    String(getXSelected() || ''),
    (getYSelected() as any[]).join(','),
    chartType,
  ].join('|');
}

export async function renderStatsView() {
  const doc = getDoc();
  const s: any = getSelectedSave();
  if (!s) return;
  const allHistory: any[] = await getHistoryForStats();
  lastStatsHistory = allHistory;
  // 记录涨过上限后，已保存的「全部」/超大自定义范围不能直接开渲染：
  // 「全部」超上限回落近 30 天；自定义范围内条数超上限则清空自定义并回落近 30 天。
  if (currentRange === 'all' && allRangeBlocked(allHistory.length)) {
    currentRange = DEFAULT_RANGE;
    toast('warning', `记录已超过 ${STATS_RANGE_ALL_LIMIT} 条，统计页「全部」已停用，已切换为近 30 天`);
    updatePickerLabel();
  } else if (currentRange === 'custom' && customStart && customEnd) {
    const { start, end } = getRangeDates();
    const customCount = countEntriesInDayRange(allHistory, start, end);
    if (customRangeBlocked(customCount)) {
      currentRange = DEFAULT_RANGE;
      customStart = '';
      customEnd = '';
      toast('warning', `自定义范围共 ${customCount} 条记录，超过 ${STATS_RANGE_CUSTOM_LIMIT} 条上限，已切换为近 30 天`);
      updatePickerLabel();
    }
  }
  const zoomSignature = currentZoomSignature();
  if (zoomSignature !== lastZoomSignature) {
    lastZoomSignature = zoomSignature;
    // 时间维度 / 筛选 / 维度变化：视窗回到全量；切换页面（签名不变）时保留上次缩放位置
    clearChartRanges();
  }
  const endpointOptions = getEndpointFilterOptions(allHistory);
  const validEndpoints = new Set([STATS_FILTER_ALL, ...endpointOptions.map((option) => option.id)]);
  if (!validEndpoints.has(selectedEndpoint)) {
    selectedEndpoint = STATS_FILTER_ALL;
    selectedCredential = STATS_FILTER_ALL;
  }
  const credentialOptions = getCredentialFilterOptions(allHistory, selectedEndpoint);
  const validCredentials = new Set([STATS_FILTER_ALL, ...credentialOptions.map((option) => option.id)]);
  if (!validCredentials.has(selectedCredential)) selectedCredential = STATS_FILTER_ALL;
  const summaryFiltered = filterStatsHistory(allHistory, currentStatsFilter());
  const chartFiltered = summaryFiltered;
  let totalCost = 0, totalReq = summaryFiltered.length, totalTok = 0;
  for (const e of summaryFiltered) { totalCost += e.cost || 0; totalTok += e.total_tokens || 0; }
  const costEl = doc.getElementById('aus-stats-cost');
  if (costEl) { try {  costEl.textContent = formatMoney(totalCost, 2); } catch { costEl.textContent = '¥' + totalCost.toFixed(2) + ' CNY'; } }
  const reqEl = doc.getElementById('aus-stats-req');
  if (reqEl) reqEl.textContent = String(totalReq);
  const tokEl = doc.getElementById('aus-stats-tok');
  if (tokEl) {
    const tokUnit = tokenUnitOf(state.settings);
    tokEl.textContent = formatToken(totalTok, tokUnit);
    const fullTok = tokenTitle(totalTok, tokUnit);
    if (fullTok) tokEl.title = fullTok + ' tokens';
    else tokEl.removeAttribute('title');
  }
  renderStatsFour(summaryFiltered);
  renderModelSummary(summaryFiltered);
  renderModelPicker(allHistory);
  renderChatPicker(allHistory);
  renderEndpointPicker(allHistory);
  renderCredentialPicker(allHistory);
  renderTypePicker();
  paintRangeOptions(allHistory);
  renderChartSelectors();
  // 首次加载时统计页为 display:none，跳过图表渲染，等待 switchView 切到统计页时再渲染，避免 0 尺寸报错
  const statsViewEl = doc.querySelector('[data-view="stats"]') as HTMLElement | null;
  const isStatsHidden = statsViewEl ? (statsViewEl.style.display === 'none' || (statsViewEl as any).offsetParent === null) : false;
  if (!isStatsHidden) {
    renderChart(chartFiltered);
    renderExtraCharts(chartFiltered);
    renderModelTrends(chartFiltered);
  } else {
    try { const { log } = await import('../utils/logger'); log.debug('stats 隐藏，跳过图表初始化'); } catch {}
  }
  // 本页五维筛选是纯展示偏好，每次渲染后落盘（含校验剔除后的值），供下次打开还原
  persistStatsFilters();
}

// 统计页 4 小块（响应时间+模型双维度筛选）
import { saveHot } from '../store/persistence';
import { formatMoney, getDisplayCurrency } from '../services/currency';
function ensureStatsFour(): string[] {
  const def = ['avg_cost','avg_tokens','avg_think_ratio','truncation_rate'];
  let cur: any = (state.settings as any).statsFour;
  const valid = new Set(FOUR_OPTIONS.map(o=>o.key));
  if (!Array.isArray(cur) || cur.length !== 4 || cur.some((k:any)=> !valid.has(k))) {
    cur = def.slice();
    (state.settings as any).statsFour = cur;
    try { saveHot({ settings: state.settings }); } catch {}
    return cur as string[];
  }
  return cur as string[];
}
let statsFourBound = false;
function bindStatsFour() {
  if (statsFourBound) return;
  statsFourBound = true;
  const doc = getDoc();
  doc.addEventListener('click', (e:any)=>{
    const t = e.target as HTMLElement;
    for (let i=0;i<4;i++) {
      const drop = doc.getElementById(`aus-stats-four-drop-${i}`);
      const btn = doc.getElementById(`aus-stats-four-btn-${i}`);
      if (drop && btn && !t.closest(`#aus-stats-four-drop-${i}`) && !t.closest(`#aus-stats-four-btn-${i}`)) drop.style.display='none';
    }
  });
}
function openStatsFourDrop(idx:number, v:any) {
  const doc = getDoc();
  const drop = doc.getElementById(`aus-stats-four-drop-${idx}`) as HTMLElement | null;
  if (!drop) return;
  const curKeys = ensureStatsFour();
  const cur = curKeys[idx];
  drop.innerHTML = FOUR_OPTIONS.map(o=>{
    const active = o.key===cur;
    return `<div data-sfour="${idx}" data-key="${o.key}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-sm);${active?'background:var(--ds-card);font-weight:600;color:var(--ds-text);':''}">${o.label}</div>`;
  }).join('');
  drop.querySelectorAll('[data-sfour]').forEach((el:any)=>{
    el.onclick = () => {
      const key = el.getAttribute('data-key');
      const at = Number(el.getAttribute('data-sfour'));
      const arr = ensureStatsFour().slice();
      arr[at] = key as any;
      (state.settings as any).statsFour = arr;
      try { saveHot({ settings: state.settings }); } catch {}
      closeDropdownThenPaint(drop, () => renderStatsView());
    };
  });
  drop.style.display = drop.style.display==='block' ? 'none' : 'block';
}
export function renderStatsFour(filtered:any[]) {
  const doc = getDoc();
  const host = doc.getElementById('aus-stats-four');
  if (!host) return;
  const v = computeStatsFour(filtered || []);
  const keys = ensureStatsFour();
  bindStatsFour();
  host.innerHTML = keys.map((k,i)=>{
    const d = getFourDisplay(k as any, v as any);
    const isRate = k==='avg_rate';
    const valColor = isRate ? 'var(--ds-green)' : 'var(--ds-text)';
    return `<div class="ds-card" style="padding:14px;position:relative;overflow:visible;"${isRate ? ' title="速率为平均值：包含非流式/首字缺失记录的估算值（历史页对应记录标 ≈）"' : ''}>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <div style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${d.title}</div>
        <button id="aus-stats-four-btn-${i}" title="切换指标" style="flex-shrink:0;padding:4px 7px;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card-inner);color:var(--ds-text-2);font-size:var(--aus-fs-sm);cursor:pointer;line-height:1;">${icon('chevron-down', 14)}</button>
        <div id="aus-stats-four-drop-${i}" style="display:none;position:absolute;top:38px;right:8px;z-index:6;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.12);padding:6px;min-width:180px;max-height:260px;overflow:auto;"></div>
      </div>
      <div style="font-size:18px;font-weight:600;color:${valColor};margin-top:6px;word-break:break-all;">${d.html}</div>
    </div>`;
  }).join('');
  keys.forEach((_,i)=>{
    const btn = doc.getElementById(`aus-stats-four-btn-${i}`);
    if (btn) btn.onclick = () => openStatsFourDrop(i, v);
  });
}

export function initStatsView() {
  bindPicker();
  bindChartSelectors();
  try { bindSummarySort(); } catch {}
  try { initModelTrends(); } catch {}
  // 图表全屏：按钮点击委托只装一次；主图的重画回调跟着当前筛选走，全屏里改 Y/X 也是这套口径
  try { installChartFullscreen(); } catch {}
  try {
    registerChartFullscreenPainter('aus-stats-chart', () => {
      const filtered = filterStatsHistory(lastStatsHistory, currentStatsFilter());
      return renderChart(filtered);
    });
  } catch {}
  updatePickerLabel();
  renderStatsView();
}
