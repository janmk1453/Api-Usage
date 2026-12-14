/**
 * 历史详情「对比」Tab：把当前请求与选定的基准请求逐段比一遍。
 *
 * 旧实现是历史页顶部一张「缓存断点」卡片 + 每张记录卡两枚「旧 / 新」按钮：选完两条才在
 * 卡片里比，页面一滚就看不见基准选的是谁。现在改成详情抽屉的第五个 Tab，基准就在 Tab 里
 * 选，结果紧贴记录本身，交互与 TauriTavern 的请求查看器一致。
 *
 * 数据来源：归档请求体（最近 5 条）> 热区 fullRequest 摘要 > 热区 messages 截断摘要。
 * 摘要一定不是全量，界面上必须如实标注，不能让用户把它当成原文差异。
 */

import { repository } from '../data/repository';
import { getDetail } from '../data/detail-store';
import { compareRequests, payloadFromEntry } from '../data/request-compare';
import type { MessageSegment, ParamDiff, RequestComparison, RequestPayload } from '../data/request-compare';
import { esc } from '../utils/date';
import { icon } from './icons';

/** 基准候选上限：再多也没人往下翻，读全量投影反而拖慢打开详情 */
const MAX_BASE_OPTIONS = 30;

interface BaseOption {
  ts: string;
  time: string;
  model: string;
}

interface SlotState {
  ts: string;
  baseTs: string;
  entry: any;
  blob: any;
  options: BaseOption[] | null;
  payloads: Map<string, RequestPayload | null>;
  /** 每次重绘 +1，异步读库回来发现代际变了就丢弃结果 */
  seq: number;
}

const slotStates = new WeakMap<HTMLElement, SlotState>();
let bound = false;

function getDoc(): Document {
  try { return (window.parent as any)?.document ?? document; } catch { return document; }
}

/** 带秒的时钟文案：对比要看的是「上一轮」而不是「今天哪一小时」 */
function clockText(ts: number): string {
  const d = new Date(ts);
  if (!isFinite(d.getTime())) return '—';
  const p = (n: number) => (n < 10 ? '0' + n : String(n));
  return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

function noteEl(doc: Document, text: string, cls: string): HTMLElement {
  const el = doc.createElement('div');
  el.className = 'aus-cmp-note ' + cls;
  el.textContent = text;
  return el;
}

/** 参数值的一行摘要：对象 / 数组压平，过长的截断 */
function shortValue(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return '—';
  let text = '';
  if (typeof value === 'string') text = value;
  else {
    try { text = JSON.stringify(value) ?? String(value); } catch { text = String(value); }
  }
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > 80 ? flat.slice(0, 80) + '…' : flat;
}

async function loadOptions(ts: string): Promise<BaseOption[]> {
  const out: BaseOption[] = [];
  try {
    const rows = await repository.getAllHistoryLite();
    for (const row of rows as any[]) {
      const rowTs = Number(row?.timestamp || 0);
      if (!rowTs || String(rowTs) === ts) continue;
      out.push({ ts: String(rowTs), time: clockText(rowTs), model: String(row?.model || '') });
    }
  } catch {}
  // 不依赖调用方是否已排序：按时间倒序取最近的一批，下拉里从上到下就是从近到远
  out.sort((a, b) => Number(b.ts) - Number(a.ts));
  return out.slice(0, MAX_BASE_OPTIONS);
}

/** 默认基准：时间上紧邻的上一轮；当前是最早一条时退而取之后最近的一轮 */
function defaultBaseTs(options: BaseOption[], curTs: number): string {
  const earlier = options.filter((o) => Number(o.ts) < curTs);
  if (earlier.length) return earlier[0].ts;
  const later = options.filter((o) => Number(o.ts) > curTs);
  if (later.length) return later[later.length - 1].ts;
  return options.length ? options[0].ts : '';
}

/** 读一条记录的请求内容：优先归档原文，其次摘要；结果按 ts 缓存在槽状态里 */
async function loadPayload(state: SlotState, ts: string): Promise<RequestPayload | null> {
  if (state.payloads.has(ts)) return state.payloads.get(ts) ?? null;
  let payload: RequestPayload | null = null;
  try {
    const entry = ts === state.ts ? state.entry : await repository.getHistoryEntry(ts);
    if (entry) {
      let body: string | null = null;
      const key = entry.detailKey ? String(entry.detailKey) : '';
      if (key) {
        try {
          const blob = await getDetail(key);
          body = blob?.request?.body ?? null;
        } catch {}
      }
      payload = payloadFromEntry(entry, body);
    }
  } catch {}
  state.payloads.set(ts, payload);
  return payload;
}

function chipsHTML(result: RequestComparison): string {
  const counts = result.counts;
  const items: string[] = [];
  if (counts.added) items.push('<span class="aus-cmp-chip is-added">+' + counts.added + ' 新增</span>');
  if (counts.removed) items.push('<span class="aus-cmp-chip is-removed">−' + counts.removed + ' 删除</span>');
  if (counts.changed) items.push('<span class="aus-cmp-chip is-changed">~' + counts.changed + ' 改动</span>');
  items.push('<span class="aus-cmp-chip is-same">' + counts.same + ' 段相同</span>');
  return items.join('');
}

function breakInfo(result: RequestComparison): { text: string; tone: 'ok' | 'warn' } {
  const cache = result.cache;
  const total = result.afterCount;
  if (!total) return { text: '当前请求没有消息内容，算不出缓存断点。', tone: 'warn' };
  if (cache.sameMessages >= total) {
    return { text: '与基准完全一致：' + total + ' 段、' + cache.sameChars.toLocaleString() + ' 字可全部复用缓存。', tone: 'ok' };
  }
  if (cache.sameMessages === 0) {
    return { text: '第一段就不相同，这次请求用不上基准的缓存。', tone: 'warn' };
  }
  const role = cache.divergeRole || '消息';
  return {
    text: '前 ' + cache.sameMessages + ' 段（' + cache.sameChars.toLocaleString() + ' 字）命中缓存，第 ' + cache.divergeAt + ' 段（' + role + '）开始发散。',
    tone: 'warn',
  };
}

function sourceNotes(before: RequestPayload, after: RequestPayload): string {
  const out: string[] = [];
  if (after.source === 'summary') out.push('当前记录没有归档请求体，消息取自热区摘要（最近 10 条、每条最多 600 字），差异可能不完整。');
  if (before.source === 'summary') out.push('基准记录没有归档请求体，消息取自热区摘要。');
  if (after.messageCount > after.messages.length) {
    out.push('当前请求声明 ' + after.messageCount + ' 条消息，摘要只留下 ' + after.messages.length + ' 条。');
  }
  if (!out.length) return '';
  return '<div class="aus-cmp-note is-source">' + out.map((t) => '<div>' + esc(t) + '</div>').join('') + '</div>';
}

function barHTML(state: SlotState, options: BaseOption[]): string {
  const base = options.find((o) => o.ts === state.baseTs) || null;
  const opts = options.map((o) => [
    '<button type="button" class="aus-cmp-opt' + (o.ts === state.baseTs ? ' is-active' : '') + '" data-cmp-base="' + esc(o.ts) + '" role="option">',
    '<span class="aus-cmp-opt-mark">' + (o.ts === state.baseTs ? '✓' : '') + '</span>',
    '<span class="aus-cmp-opt-time">' + esc(o.time) + '</span>',
    '<span class="aus-cmp-opt-model">' + esc(o.model || '未记录模型') + '</span>',
    '</button>',
  ].join('')).join('');
  return [
    '<div class="aus-cmp-bar">',
    '<span class="aus-cmp-bar-label">对比基准</span>',
    '<div class="aus-cmp-base">',
    '<button type="button" class="aus-cmp-base-btn" data-cmp-base-btn="1" aria-haspopup="listbox" aria-expanded="false">',
    '<span class="aus-cmp-base-time">' + esc(base ? base.time : '选择基准') + '</span>',
    '<span class="aus-cmp-base-model">' + esc(base?.model || '') + '</span>',
    icon('chevron-down', 14),
    '</button>',
    '<div class="aus-cmp-base-drop" data-cmp-base-drop="1" role="listbox" style="display:none;">' + opts + '</div>',
    '</div>',
    '</div>',
  ].join('');
}

function paramTableHTML(diffs: ParamDiff[]): string {
  if (!diffs.length) return '<div class="aus-cmp-empty">两次请求都没有可比参数。</div>';
  const rows = diffs.map((p) => [
    '<tr class="aus-cmp-param is-' + p.status + '">',
    '<td class="aus-cmp-param-key">' + esc(p.key) + '</td>',
    '<td class="aus-cmp-param-old">' + esc(p.status === 'added' ? '—' : shortValue(p.before)) + '</td>',
    '<td class="aus-cmp-param-new">' + esc(p.status === 'removed' ? '—' : shortValue(p.after)) + '</td>',
    '</tr>',
  ].join('')).join('');
  return [
    '<div class="aus-cmp-table-wrap">',
    '<table class="aus-cmp-table">',
    '<thead><tr><th>参数</th><th>基准</th><th>当前</th></tr></thead>',
    '<tbody>' + rows + '</tbody>',
    '</table>',
    '</div>',
  ].join('');
}

function sameRowHTML(seg: MessageSegment, hit: boolean): string {
  return [
    '<div class="aus-cmp-seg is-same' + (hit ? ' is-hit' : '') + '">',
    '<span class="aus-cmp-mark">·</span>',
    '<span class="aus-cmp-role">' + esc(seg.role) + '</span>',
    '<span class="aus-cmp-lead">' + esc(seg.lead || '（空消息）') + '</span>',
    '<span class="aus-cmp-chars">' + seg.afterChars.toLocaleString() + ' 字</span>',
    '</div>',
  ].join('');
}

function sameFoldHTML(group: MessageSegment[], chars: number, hit: boolean): string {
  const body = group.map((seg) => sameRowHTML(seg, hit)).join('');
  return [
    '<details class="aus-cmp-fold' + (hit ? ' is-hit' : '') + '">',
    '<summary class="aus-cmp-fold-sum">',
    '<span class="aus-cmp-fold-title">' + group.length + ' 段相同</span>',
    '<span class="aus-cmp-fold-note">' + chars.toLocaleString() + ' 字' + (hit ? ' · 命中缓存' : '') + '</span>',
    '</summary>',
    '<div class="aus-cmp-fold-body">' + body + '</div>',
    '</details>',
  ].join('');
}

function diffLinesHTML(seg: MessageSegment): string {
  const lines = seg.lines.map((line) => {
    const mark = line.op === 'added' ? '+' : (line.op === 'removed' ? '−' : '');
    const text = line.text === '' ? '&nbsp;' : esc(line.text);
    return [
      '<div class="aus-cmp-line is-' + line.op + '">',
      '<span class="aus-cmp-mark">' + mark + '</span>',
      '<span class="aus-cmp-code">' + text + '</span>',
      '</div>',
    ].join('');
  }).join('');
  return '<div class="aus-cmp-lines">' + lines + '</div>';
}

function changedSegHTML(seg: MessageSegment): string {
  const delta = (seg.addedLines ? '+' + seg.addedLines : '') + (seg.removedLines ? ' −' + seg.removedLines : '');
  return [
    '<details class="aus-cmp-seg is-changed">',
    '<summary class="aus-cmp-seg-sum">',
    '<span class="aus-cmp-mark">~</span>',
    '<span class="aus-cmp-role">' + esc(seg.role) + '</span>',
    '<span class="aus-cmp-lead">' + esc(seg.lead || '（空消息）') + '</span>',
    '<span class="aus-cmp-delta">' + delta.trim() + '</span>',
    '</summary>',
    '<div class="aus-cmp-seg-body">' + diffLinesHTML(seg) + '</div>',
    '</details>',
  ].join('');
}

function wholeSegHTML(seg: MessageSegment, status: 'added' | 'removed'): string {
  const text = status === 'added' ? (seg.after?.text || '') : (seg.before?.text || '');
  const clipped = text.length > 20000;
  const shown = clipped ? text.slice(0, 20000) + '\n…（超出 2 万字已省略，"消息内容" Tab 里有全文）' : text;
  return [
    '<details class="aus-cmp-seg is-' + status + '">',
    '<summary class="aus-cmp-seg-sum">',
    '<span class="aus-cmp-mark">' + (status === 'added' ? '+' : '−') + '</span>',
    '<span class="aus-cmp-role">' + esc(seg.role) + '</span>',
    '<span class="aus-cmp-lead">' + esc(seg.lead || '（空消息）') + '</span>',
    '<span class="aus-cmp-chars">' + text.length.toLocaleString() + ' 字</span>',
    '</summary>',
    '<div class="aus-cmp-seg-body"><pre class="aus-cmp-pre">' + esc(shown) + '</pre></div>',
    '</details>',
  ].join('');
}

function segmentsHTML(result: RequestComparison): string {
  const out: string[] = [];
  const segs = result.segments;
  let i = 0;
  while (i < segs.length) {
    const seg = segs[i];
    if (seg.status === 'same') {
      let j = i;
      let chars = 0;
      while (j < segs.length && segs[j].status === 'same') { chars += segs[j].afterChars; j += 1; }
      const group = segs.slice(i, j);
      const hit = i + group.length <= result.cache.sameMessages;
      out.push(group.length === 1 ? sameRowHTML(group[0], hit) : sameFoldHTML(group, chars, hit));
      i = j;
      continue;
    }
    if (seg.status === 'changed') out.push(changedSegHTML(seg));
    else if (seg.status === 'added') out.push(wholeSegHTML(seg, 'added'));
    else out.push(wholeSegHTML(seg, 'removed'));
    i += 1;
  }
  if (!out.length) return '<div class="aus-cmp-empty">两次请求都没有消息内容。</div>';
  return '<div class="aus-cmp-rows">' + out.join('') + '</div>';
}

function buildView(
  doc: Document,
  state: SlotState,
  options: BaseOption[],
  before: RequestPayload,
  after: RequestPayload,
  result: RequestComparison,
): HTMLElement {
  const root = doc.createElement('div');
  root.className = 'aus-cmp';
  const brk = breakInfo(result);
  const changed = result.params.filter((p) => p.status !== 'same').length;
  const paramLead = result.params
    .filter((p) => p.status !== 'removed')
    .slice(0, 4)
    .map((p) => '<span class="aus-cmp-param-pair">' + esc(p.key) + '<b>' + esc(shortValue(p.after)) + '</b></span>')
    .join('<span class="aus-cmp-sep">·</span>');
  root.innerHTML = [
    barHTML(state, options),
    '<div class="aus-cmp-chips">',
    chipsHTML(result),
    '<span class="aus-cmp-chips-gap"></span>',
    '<span class="aus-cmp-now">当前 ' + esc(clockText(Number(state.ts))) + '</span>',
    '</div>',
    '<div class="aus-cmp-break is-' + brk.tone + '"><span class="aus-cmp-break-dot"></span>' + esc(brk.text) + '</div>',
    sourceNotes(before, after),
    '<details class="aus-cmp-params">',
    '<summary class="aus-cmp-params-sum">',
    '<span class="aus-cmp-params-title">参数</span>',
    '<span class="aus-cmp-params-lead">' + (paramLead || '（没有可比参数）') + '</span>',
    '<span class="aus-cmp-params-count">' + (changed ? changed + ' 项变化' : '无变化') + '</span>',
    '</summary>',
    '<div class="aus-cmp-params-body">' + paramTableHTML(result.params) + '</div>',
    '</details>',
    segmentsHTML(result),
  ].join('');
  return root;
}

async function paint(doc: Document, slot: HTMLElement, state: SlotState): Promise<void> {
  const seq = (state.seq += 1);
  slot.textContent = '';
  slot.appendChild(noteEl(doc, '正在比对请求…', 'is-loading'));
  const current = await loadPayload(state, state.ts);
  if (seq !== state.seq) return;
  if (!current) {
    slot.textContent = '';
    slot.appendChild(noteEl(doc, '这条记录没有可对比的请求内容（原文已清理，也没有留下摘要）。', 'is-empty'));
    return;
  }
  if (!state.options) {
    const options = await loadOptions(state.ts);
    if (seq !== state.seq) return;
    state.options = options;
    if (!state.baseTs) state.baseTs = defaultBaseTs(options, Number(state.ts));
  }
  const options = state.options || [];
  if (!options.length) {
    slot.textContent = '';
    slot.appendChild(noteEl(doc, '历史里只有这一条记录，没有可以对比的基准。', 'is-empty'));
    return;
  }
  if (!state.baseTs) state.baseTs = options[0].ts;
  const before = await loadPayload(state, state.baseTs);
  if (seq !== state.seq) return;
  if (!before) {
    slot.innerHTML = barHTML(state, options) + '<div class="aus-cmp-note is-empty">这条基准记录没有可对比的请求内容，换一条基准试试。</div>';
    return;
  }
  const result = compareRequests(before, current);
  slot.textContent = '';
  slot.appendChild(buildView(doc, state, options, before, current, result));
}

/** 由详情 Tab 渲染器调用：先画骨架，再异步读库补全 */
export function renderCompareTab(doc: Document, slot: HTMLElement, entry: any, blob: any): void {
  const ts = String(entry?.timestamp || '');
  const state: SlotState = {
    ts,
    baseTs: '',
    entry,
    blob,
    options: null,
    payloads: new Map(),
    seq: 0,
  };
  slotStates.set(slot, state);
  void paint(doc, slot, state).catch((error) => {
    slot.textContent = '';
    slot.appendChild(noteEl(doc, '对比失败：' + String((error as any)?.message || error), 'is-error'));
  });
}

function closeAllDrops(doc: Document): void {
  try {
    doc.querySelectorAll('.aus-cmp-base-drop').forEach((el) => {
      const drop = el as HTMLElement;
      if (drop.style.display === 'none') return;
      drop.style.display = 'none';
      const bar = drop.closest('.aus-cmp');
      const btn = bar ? (bar.querySelector('[data-cmp-base-btn]') as HTMLElement | null) : null;
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  } catch {}
}

function onDocumentClick(e: Event): void {
  const target = e.target as HTMLElement | null;
  if (!target || typeof target.closest !== 'function') return;
  const btn = target.closest('[data-cmp-base-btn]') as HTMLElement | null;
  if (btn) {
    const root = btn.closest('.aus-cmp');
    const drop = root ? (root.querySelector('[data-cmp-base-drop]') as HTMLElement | null) : null;
    if (drop) {
      const open = drop.style.display !== 'none';
      drop.style.display = open ? 'none' : 'block';
      btn.setAttribute('aria-expanded', open ? 'false' : 'true');
    }
    return;
  }
  const opt = target.closest('[data-cmp-base]') as HTMLElement | null;
  if (opt) {
    const ts = opt.getAttribute('data-cmp-base') || '';
    const slotEl = opt.closest('.aus-tab-content') as HTMLElement | null;
    const state = slotEl ? slotStates.get(slotEl) : null;
    if (slotEl && state && ts && ts !== state.baseTs) {
      state.baseTs = ts;
      void paint(opt.ownerDocument, slotEl, state).catch(() => {});
    }
    return;
  }
  closeAllDrops(getDoc());
}

/**
 * 文档级委托：对比 Tab 的内容是 innerHTML 反复重建的，逐个元素绑事件会随重建失效。
 * 依赖宿主 document（与详情抽屉在同一个文档里），因此由面板初始化时调用一次即可。
 */
export function bindHistoryCompare(): void {
  if (bound) return;
  bound = true;
  try { getDoc().addEventListener('click', onDocumentClick); } catch {}
}
