/**
 * 2026 年度报告（独立阅读层，无导航项二级视图）。
 *
 * - 只读 repository 提供的全量轻量历史，聚合全部在 data/annual-report.ts；
 * - 热词 / 世界线重选 / 角色与内心戏 / 年度成就几张页额外读取本机酒馆聊天记录
 *   （data/tavern-year.ts，一次读取同时聚合全部聊天维度），只统计目标年份的消息，仅内存统计；
 * - 16 页一屏一重点，入口在概览顶部横幅（无当年记录时隐藏）；
 * - 不新增任何采集 / 字段 / 存储，页面本身不写入任何状态。
 */
import { repository } from '../data/repository';
import { state } from '../store/index';
import { esc, localDay } from '../utils/date';
import { formatMoney } from '../services/currency';
import { formatToken, tokenTitle, tokenUnitOf } from '../data/token-format';
import { buildAnnualBadges } from '../data/annual-achievements';
import type { AnnualTavernData, TavernYearOutcome } from '../data/tavern-year';
import { icon } from './icons';
import { closeAnnualShare, isAnnualShareOpen, openAnnualShare, syncAnnualShareSource, type AnnualShareSource } from './annual-share';
import {
  annualReportYear,
  buildAnnualReport,
  hasAnnualHistory,
  isAnnualBannerOpen,
  type AnnualHighlight,
  type AnnualReport,
  type AnnualSessionStat,
} from '../data/annual-report';

const TOTAL_PAGES = 16;
// 每页的背景大图形：占据版面与背景，前景只留关键数据与短句
const PAGE_GLYPHS = ['🎭', '📊', '🕰️', '🎭', '💬', '🧠', '🧾', '🩺', '📸', '🧩', '💭', '🎰', '🎬', '🔮', '🏅', '✨'];
/** 依赖本机酒馆聊天记录的各页在轨道中的下标（年度热词之后依次是重选、角色与内心戏；年度成就在年度人格之后） */
const WORDS_SLIDE_INDEX = 10;
const SWIPES_SLIDE_INDEX = 11;
const CHARS_SLIDE_INDEX = 12;
const BADGES_SLIDE_INDEX = 14;
const TAVERN_SLIDE_INDEXES = [WORDS_SLIDE_INDEX, SWIPES_SLIDE_INDEX, CHARS_SLIDE_INDEX, BADGES_SLIDE_INDEX];

type TavernStatus = 'idle' | 'loading' | 'done' | 'empty' | 'error';
type TavernFail = Extract<TavernYearOutcome, { ok: false }>;
let tavernState: {
  status: TavernStatus;
  year: number;
  data: AnnualTavernData | null;
  reason?: TavernFail['reason'];
  diag?: TavernFail['diag'];
} = { status: 'idle', year: 0, data: null };
let tavernSeq = 0;

/** 分享卡数据源：酒馆聊天还在读时不带聊天维度，读完后 syncAnnualShareSource 会补上 */
function currentShareSource(): AnnualShareSource | null {
  if (!report || !report.hasData) return null;
  return {
    report,
    tavern: tavernState.status === 'done' ? tavernState.data : null,
    pendingTavern: tavernState.status === 'loading' || tavernState.status === 'idle',
  };
}

let currentPage = 0;
let report: AnnualReport | null = null;
let loadSeq = 0;
let goOverview: (() => void) | null = null;
let hintDismissed = false;
let suppressClick = false;
let dragBound = false;
let keyHandler: ((event: any) => void) | null = null;
let keyDoc: Document | null = null;

interface ArDragState {
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  axis: 'x' | 'y' | null;
  active: boolean;
}
let dragState: ArDragState | null = null;

function getDoc(): Document {
  return (window.parent as any)?.document ?? document;
}

/* ---------------------------------- 格式化 ---------------------------------- */

function fmtInt(n: number): string {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v).toLocaleString('zh-CN') : '0';
}

function fmtPct(ratio: number, digits = 1): string {
  const v = Number(ratio);
  return Number.isFinite(v) ? `${(v * 100).toFixed(digits)}%` : '0%';
}

function fmtMoney(cny: number, digits = 4): string {
  try { return formatMoney(cny || 0, digits); } catch { return `¥${(cny || 0).toFixed(digits)} CNY`; }
}

function fmtTokens(value: number): string {
  const unit = tokenUnitOf(state.settings);
  const title = tokenTitle(value, unit);
  const text = esc(formatToken(value, unit));
  return title ? `<span title="${esc(title)} tokens">${text}</span>` : text;
}

/** 纯文本 token 格式：只能放进 HTML 属性（title / aria-label）时使用，不能把 fmtTokens 的 HTML 塞进属性。 */
function fmtTokensText(value: number): string {
  try { return formatToken(value, tokenUnitOf(state.settings)); } catch { return String(value); }
}

function fmtDate(dateStr: string): string {
  const parts = String(dateStr || '').split('-');
  if (parts.length !== 3) return esc(dateStr);
  return `${Number(parts[1])} 月 ${Number(parts[2])} 日`;
}

function fmtDuration(ms: number): string {
  const v = Number(ms) || 0;
  if (v < 1000) return `${Math.round(v)} 毫秒`;
  if (v < 60_000) return `${(v / 1000).toFixed(1)} 秒`;
  if (v < 3_600_000) return `${Math.floor(v / 60000)} 分 ${Math.round((v % 60000) / 1000)} 秒`;
  return `${(v / 3_600_000).toFixed(1)} 小时`;
}

function sessionName(s: AnnualSessionStat): string {
  return s.roleName || s.chatName || s.chatId || '未记录会话';
}

function sessionFullTitle(s: AnnualSessionStat): string {
  return s.roleName && s.chatName && s.chatName !== s.roleName ? `${s.roleName} · ${s.chatName}` : sessionName(s);
}

/* ---------------------------------- 页面外壳 ---------------------------------- */

function pageShellHTML(r: AnnualReport, page: number): string {
  // 全部页面一次渲染进横向轨道：拖动跟手、切换过渡、圆点跳页都作用在同一组节点上，不重建 DOM
  const slides = PAGE_RENDERERS.map((renderer, i) => (
    `<section class="aus-ar-slide${i === page ? ' is-active' : ''}" data-ar-slide="${i}" aria-hidden="${i === page ? 'false' : 'true'}"><span class="aus-ar-glyph" aria-hidden="true">${PAGE_GLYPHS[i] || '✦'}</span>${renderer(r)}</section>`
  )).join('');
  const dots = Array.from({ length: TOTAL_PAGES }, (_, i) => (
    `<button type="button" class="aus-ar-dot${i === page ? ' is-active' : ''}" data-annual-action="goto" data-annual-page="${i}" aria-label="第 ${i + 1} 页"${i === page ? ' aria-current="page"' : ''}></button>`
  )).join('');
  const percent = Math.round(((page + 1) / TOTAL_PAGES) * 100);
  return `<div class="aus-ar" data-ar-ready="1">
    <div class="aus-ar-glow aus-ar-glow-a" aria-hidden="true"></div>
    <div class="aus-ar-glow aus-ar-glow-b" aria-hidden="true"></div>
    <div class="aus-ar-stage">
      <div class="aus-ar-top">
        <button type="button" class="aus-ar-back" data-annual-action="back">${icon('chevron-left', 16)}<span>返回概览</span></button>
        <span class="aus-ar-brand">${r.year} · 年度报告</span>
        <div class="aus-ar-top-right">
          <span class="aus-ar-counter" aria-live="polite"><b>${String(page + 1).padStart(2, '0')}</b> / ${TOTAL_PAGES}</span>
          <button type="button" class="aus-ar-share-btn" data-annual-action="share" aria-label="生成年度分享卡" title="生成分享卡">${icon('share', 15)}</button>
        </div>
      </div>
      <div class="aus-ar-progress" aria-hidden="true"><i class="aus-ar-progress-fill" style="width:${percent}%"></i></div>
      <div class="aus-ar-viewport">
        <div class="aus-ar-track" style="transform:translate3d(-${page * 100}%,0,0)">${slides}</div>
      </div>
      <div class="aus-ar-bottom">
        <button type="button" class="aus-ar-arrow aus-ar-arrow-prev" data-annual-action="prev" aria-label="上一页"${page === 0 ? ' disabled' : ''}>${icon('chevron-left', 20)}</button>
        <div class="aus-ar-dots" role="tablist" aria-label="报告页数">${dots}</div>
        <button type="button" class="aus-ar-arrow aus-ar-arrow-next" data-annual-action="next" aria-label="下一页"${page === TOTAL_PAGES - 1 ? ' disabled' : ''}>${icon('chevron-right', 20)}</button>
      </div>
      <div class="aus-ar-hint${hintDismissed ? ' is-hidden' : ''}" aria-hidden="true">
        <span class="aus-ar-hint-arrows">${icon('chevron-left', 13)}${icon('chevron-right', 13)}</span>
        <span class="aus-ar-hint-text-mobile">左右滑动翻页</span>
        <span class="aus-ar-hint-text-desktop">拖动或 ← → 键翻页</span>
      </div>
    </div>
  </div>`;
}

/* ---------------------------------- 各页渲染 ---------------------------------- */

function renderCover(r: AnnualReport): string {
  const firstDay = r.firstUseAt ? localDay(r.firstUseAt) : `${r.year}-01-01`;
  const rangeEnd = `${r.year}-12-31`;
  return `<div class="aus-ar-cover">
    <div class="aus-ar-cover-badge">SillyTavern · API 用量统计</div>
    <div class="aus-ar-cover-year">${r.year}</div>
    <div class="aus-ar-cover-title">年度报告</div>
    <div class="aus-ar-cover-keyword">你的年度关键词 · <strong>${esc(r.persona.keyword)}</strong></div>
    <div class="aus-ar-cover-stats">
      <div><b>${fmtInt(r.totalRequests)}</b><span>次请求</span></div>
      <div><b>${fmtTokens(r.totalTokens)}</b><span>tokens</span></div>
      <div><b>${fmtMoney(r.totalCost, 2)}</b><span>花费</span></div>
    </div>
    <div class="aus-ar-cover-sub">${fmtInt(r.activeDays)} 天的聊天记录，被我们翻成了一本小册子。</div>
    <div class="aus-ar-cover-range"><span>统计范围</span><b>${esc(firstDay)} → ${esc(rangeEnd)}</b></div>
    <button type="button" class="aus-ar-btn aus-ar-btn-primary aus-ar-start-btn" data-annual-action="start">开始回顾 →</button>
    <div class="aus-ar-note">数据来自你本机的用量记录，仅在本机生成，不新增任何采集。</div>
  </div>`;
}

function renderOverviewPage(r: AnnualReport): string {
  const firstUse = r.firstUseAt ? fmtDate(localDay(r.firstUseAt)) : '—';
  const milestone = r.milestone1M
    ? `${fmtDate(r.milestone1M.date)}`
    : '还在路上';
  const peakDay = r.peakTokenDay
    ? `${fmtDate(r.peakTokenDay.date)} · ${fmtTokens(r.peakTokenDay.tokens)}`
    : '—';
  return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">01 · 年度总览</div>
      <h2 class="aus-ar-title">这一年，你和 AI 聊了多少</h2>
    </div>
    <div class="aus-ar-grid aus-ar-grid-4">
      <div class="aus-ar-stat"><span>请求次数</span><b>${fmtInt(r.totalRequests)}</b></div>
      <div class="aus-ar-stat"><span>消耗 Tokens</span><b>${fmtTokens(r.totalTokens)}</b></div>
      <div class="aus-ar-stat"><span>累计花费</span><b>${fmtMoney(r.totalCost, 2)}</b></div>
      <div class="aus-ar-stat"><span>活跃天数</span><b>${fmtInt(r.activeDays)} 天</b></div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-card-title">平均每个活跃日</div>
      <div class="aus-ar-inline-stats">
        <span><b>${r.avgRequestsPerActiveDay.toFixed(1)}</b> 次请求</span>
        <span><b>${fmtTokens(r.avgTokensPerActiveDay)}</b> tokens</span>
        <span><b>${fmtMoney(r.avgCostPerActiveDay, 2)}</b></span>
      </div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-card-title">年度里程碑</div>
      <div class="aus-ar-milestones">
        <div><span>第一次使用</span><b>${firstUse}</b></div>
        <div><span>年内累计 100 万 Tokens</span><b>${milestone}</b></div>
        <div><span>最高产的一天</span><b>${peakDay}</b></div>
      </div>
    </div>
    <div class="aus-ar-card aus-ar-fun">
      <div class="aus-ar-fun-item">
        <span>${fmtTokens(r.totalTokens)} tokens ≈</span>
        <b>${r.conversions.threeBodyTimes.toFixed(2)} 遍《三体》</b>
        <small>按三部曲约 90 万字、1 token ≈ 1 字粗算</small>
      </div>
      <div class="aus-ar-fun-item">
        <span>${fmtMoney(r.totalCost, 2)} ≈</span>
        <b>${r.conversions.milkTeaCups.toFixed(1)} 杯奶茶</b>
        <small>按 ¥15/杯粗算</small>
      </div>
    </div>
    <div class="aus-ar-foot-note">口径：按本地时间统计当年记录；花费随钱包显示币种换算；折算仅为趣味估算。</div>`;
}

/** 年度每日请求热力图（周一为首列，颜色按当年单日最高值分四档） */
function heatmapHTML(r: AnnualReport): string {
  const year = r.year;
  const start = new Date(year, 0, 1);
  const end = new Date(year + 1, 0, 1);
  const days = Math.round((end.getTime() - start.getTime()) / 86400000);
  const offset = (start.getDay() + 6) % 7;
  const weeks = Math.ceil((offset + days) / 7);
  const cells: string[] = [];
  for (let i = 0; i < offset; i++) cells.push('<i class="aus-ar-hm-cell aus-ar-hm-void" aria-hidden="true"></i>');
  let max = 0;
  for (let i = 0; i < days; i++) {
    const date = new Date(year, 0, 1 + i);
    const key = localDay(date.getTime());
    const count = r.dailyRequests[key] || 0;
    if (count > max) max = count;
    let lv = 0;
    if (count > 0 && max > 0) {
      const ratio = count / max;
      lv = ratio <= 0.15 ? 1 : ratio <= 0.35 ? 2 : ratio <= 0.65 ? 3 : 4;
    }
    const label = `${date.getMonth() + 1} 月 ${date.getDate()} 日 · ${count} 次请求`;
    cells.push(`<i class="aus-ar-hm-cell${lv > 0 ? ` aus-ar-hm-lv${lv}` : ''}" title="${label}" aria-label="${label}"></i>`);
  }
  return `<div class="aus-ar-heatmap" style="--ar-weeks:${weeks}" role="img" aria-label="${year} 年每日请求热力图">${cells.join('')}</div>`;
}

function renderRhythmPage(r: AnnualReport): string {
  const maxHour = Math.max(1, ...r.hourly);
  const hourBars = r.hourly.map((count, h) => (
    `<div class="aus-ar-hour${h === r.peakHour ? ' is-peak' : ''}" title="${h}:00 · ${count} 次">
      <div class="aus-ar-hour-track"><div class="aus-ar-hour-bar" style="height:${count > 0 ? Math.max(4, Math.round(count / maxHour * 100)) : 0}%"></div></div>
      <span>${h % 6 === 0 ? h : ''}</span>
    </div>`
  )).join('');
  const maxMonth = Math.max(1, ...r.monthly.map((m) => m.requests));
  const monthBars = r.monthly.map((m) => (
    `<div class="aus-ar-month" title="${m.month} 月 · ${m.requests} 次请求 · ${esc(fmtTokensText(m.tokens))} tokens">
      <div class="aus-ar-month-track"><div class="aus-ar-month-bar" style="height:${m.requests > 0 ? Math.max(4, Math.round(m.requests / maxMonth * 100)) : 0}%"></div></div>
      <span>${m.month}</span>
    </div>`
  )).join('');
  const peakRequestDay = r.peakRequestDay
    ? `${fmtDate(r.peakRequestDay.date)} · ${fmtInt(r.peakRequestDay.requests)} 次请求`
    : '—';
  const streak = r.longestActiveStreak > 0
    ? `${r.longestActiveStreak} 天${r.longestStreakRange ? `（${fmtDate(r.longestStreakRange.start)} – ${fmtDate(r.longestStreakRange.end)}）` : ''}`
    : '—';
  return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">02 · 时间节律</div>
      <h2 class="aus-ar-title">你的 AI 作息表</h2>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-card-title">${r.year} 年 · 每一天</div>
      ${heatmapHTML(r)}
      <div class="aus-ar-heatmap-legend"><span>少</span><i class="aus-ar-hm-cell aus-ar-hm-lv1"></i><i class="aus-ar-hm-cell aus-ar-hm-lv2"></i><i class="aus-ar-hm-cell aus-ar-hm-lv3"></i><i class="aus-ar-hm-cell aus-ar-hm-lv4"></i><span>多</span></div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-card-title">24 小时分布</div>
      <div class="aus-ar-hour-chart" role="img" aria-label="24 小时请求分布柱状图">${hourBars}</div>
      <div class="aus-ar-chart-axis"><span>0 点</span><span>6 点</span><span>12 点</span><span>18 点</span><span>23 点</span></div>
    </div>
    <div class="aus-ar-grid aus-ar-grid-4">
      <div class="aus-ar-stat"><span>最活跃小时</span><b>${r.peakHour === null ? '—' : `${r.peakHour}:00`}</b></div>
      <div class="aus-ar-stat"><span>夜间占比（23–5 点）</span><b>${fmtPct(r.nightRatio)}</b></div>
      <div class="aus-ar-stat"><span>周末占比</span><b>${fmtPct(r.weekendRatio)}</b></div>
      <div class="aus-ar-stat"><span>最晚一次</span><b>${r.latestTime ? r.latestTime.time : '—'}</b></div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-card-title">12 个月请求分布</div>
      <div class="aus-ar-month-chart" role="img" aria-label="12 个月请求分布柱状图">${monthBars}</div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-card-title">时间之最</div>
      <div class="aus-ar-milestones">
        <div><span>最活跃的一天</span><b>${peakRequestDay}</b></div>
        <div><span>最长连续活跃</span><b>${streak}</b></div>
        <div><span>最晚的一次</span><b>${r.latestTime ? `${fmtDate(r.latestTime.date)} ${r.latestTime.time}` : '—'}</b></div>
      </div>
    </div>
    <div class="aus-ar-foot-note">口径：按本地时间的小时 / 星期 / 日期聚合；夜间指 23:00–04:59；连续活跃按自然日计算；每日热力图按当年单日最高请求数分四档着色。</div>`;
}

function renderRolesPage(r: AnnualReport): string {
  if (r.roles.count === 0) {
    return `<div class="aus-ar-head">
        <div class="aus-ar-kicker">03 · 角色卡榜</div>
        <h2 class="aus-ar-title">年度角色卡榜</h2>
      </div>
      <div class="aus-ar-card aus-ar-empty-card">这一年的会话名都是自定义命名，没能解析出角色。其他统计不受影响。</div>
      <div class="aus-ar-foot-note">口径：角色名由默认会话名「角色 - YYYY-MM-DD@HHhMMmSSs」解析；自定义命名会话不计入角色榜。</div>`;
  }
  const topRows = r.roles.top.map((role, i) => {
    const share = r.totalRequests ? role.requests / r.totalRequests : 0;
    return `<div class="aus-ar-rank-row">
      <span class="aus-ar-rank-no">${i + 1}</span>
      <div class="aus-ar-rank-main">
        <div class="aus-ar-rank-name">${esc(role.name)}<em>${role.sessions} 个会话</em></div>
        <div class="aus-ar-rank-bar"><i style="width:${Math.max(2, Math.round(share * 100))}%"></i></div>
      </div>
      <div class="aus-ar-rank-val">${fmtInt(role.requests)} 次<small>${fmtPct(share)}</small></div>
    </div>`;
  }).join('');
  const awardCards: { title: string; award: any; text: string }[] = [];
  const awards = r.roles.awards;
  if (awards.bestPartner) awardCards.push({ title: '最佳搭档', award: awards.bestPartner, text: `${fmtInt(awards.bestPartner.value)} 次请求` });
  if (awards.mostFlipped) awardCards.push({ title: '最常翻牌', award: awards.mostFlipped, text: `${awards.mostFlipped.value} 天都有来` });
  if (awards.longest) awardCards.push({ title: '最长情', award: awards.longest, text: `跨度 ${awards.longest.value} 天` });
  if (awards.newcomer) awardCards.push({ title: '年度新朋友', award: awards.newcomer, text: `${fmtInt(awards.newcomer.value)} 次请求` });
  if (awards.newChatter) awardCards.push({ title: '最会开新档', award: awards.newChatter, text: `新开 ${awards.newChatter.value} 个会话` });
  const awardHTML = awardCards.map((card) => (
    `<div class="aus-ar-award">
      <div class="aus-ar-award-title">${card.title}</div>
      <div class="aus-ar-award-name">${esc(card.award.role.name)}</div>
      <div class="aus-ar-award-val">${card.text}</div>
    </div>`
  )).join('');
  return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">03 · 角色卡榜</div>
      <h2 class="aus-ar-title">年度角色卡榜</h2>
      <div class="aus-ar-subtitle">这一年你一共认识了 <b>${r.roles.count}</b> 位角色</div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-card-title">最常出现的角色 Top ${r.roles.top.length}</div>
      <div class="aus-ar-rank-list">${topRows}</div>
    </div>
    ${awardHTML ? `<div class="aus-ar-card"><div class="aus-ar-card-title">年度角色奖</div><div class="aus-ar-award-grid">${awardHTML}</div></div>` : ''}
    <div class="aus-ar-foot-note">口径：角色名由默认会话名「角色 - YYYY-MM-DD@HHhMMmSSs」解析，同名角色合并其名下所有会话；自定义命名会话不计入角色榜；「新朋友」指往年没有记录的角色。</div>`;
}

function sessionCard(title: string, s: AnnualSessionStat | null, valueHTML: string, sub: string): string {
  if (!s) return '';
  return `<div class="aus-ar-session-card">
    <div class="aus-ar-session-title">${title}</div>
    <div class="aus-ar-session-name" title="${esc(sessionFullTitle(s))}">${esc(sessionName(s))}</div>
    <div class="aus-ar-session-val">${valueHTML}</div>
    <div class="aus-ar-session-sub">${sub}</div>
  </div>`;
}

function renderSessionsPage(r: AnnualReport): string {
  const cards: string[] = [];
  const topReq = r.sessions.topByRequests;
  if (topReq) cards.push(sessionCard('单会话最多请求', topReq, `${fmtInt(topReq.requests)} 次`, `${fmtDate(localDay(topReq.firstAt))} – ${fmtDate(localDay(topReq.lastAt))} · 活跃 ${topReq.activeDays} 天`));
  if (r.sessions.topByCost) cards.push(sessionCard('最贵会话', r.sessions.topByCost, fmtMoney(r.sessions.topByCost.cost, 2), `${fmtInt(r.sessions.topByCost.requests)} 次请求 · ${fmtTokens(r.sessions.topByCost.tokens)} tokens`));
  if (r.sessions.topBySpan) cards.push(sessionCard('最长跨度会话', r.sessions.topBySpan, `${r.sessions.topBySpan.spanDays} 天`, `${fmtDate(localDay(r.sessions.topBySpan.firstAt))} – ${fmtDate(localDay(r.sessions.topBySpan.lastAt))}`));
  if (r.sessions.topShare) cards.push(sessionCard('单会话占比最高', r.sessions.topShare.session, fmtPct(r.sessions.topShare.ratio), `${fmtInt(r.sessions.topShare.session.requests)} 次请求，占了全年的 ${fmtPct(r.sessions.topShare.ratio)}`));
  const tokenDay = r.sessions.topTokenDay
    ? `<div class="aus-ar-session-card">
        <div class="aus-ar-session-title">单日最高 Tokens</div>
        <div class="aus-ar-session-name">${fmtDate(r.sessions.topTokenDay.date)}</div>
        <div class="aus-ar-session-val">${fmtTokens(r.sessions.topTokenDay.tokens)}</div>
        <div class="aus-ar-session-sub">这一天烧掉的 tokens 最多</div>
      </div>`
    : '';
  return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">04 · 会话之最</div>
      <h2 class="aus-ar-title">年度会话之最</h2>
      <div class="aus-ar-subtitle">这一年你在 <b>${fmtInt(r.sessions.count)}</b> 个会话里留下了足迹</div>
    </div>
    <div class="aus-ar-session-grid">${cards.join('')}${tokenDay}</div>
    <div class="aus-ar-foot-note">口径：会话按 chatId 聚合（含自定义命名会话；旧记录缺 chatId 时按会话名归组），无法归属会话的请求（如扩展直连）不计入会话榜；「跨度」为首次到末次记录的天数（含首尾）。</div>`;
}

function renderModelsPage(r: AnnualReport): string {
  const topRows = r.models.top.map((m, i) => (
    `<div class="aus-ar-rank-row">
      <span class="aus-ar-rank-no">${i + 1}</span>
      <div class="aus-ar-rank-main">
        <div class="aus-ar-rank-name">${esc(m.model)}<em>tokens 占比 ${fmtPct(m.tokenShare)}</em></div>
        <div class="aus-ar-rank-bar"><i style="width:${Math.max(2, Math.round(m.requestShare * 100))}%"></i></div>
      </div>
      <div class="aus-ar-rank-val">${fmtInt(m.requests)} 次<small>${fmtPct(m.requestShare)}</small></div>
    </div>`
  )).join('');
  const facts: string[] = [];
  if (r.models.newFavorite) facts.push(`<div class="aus-ar-fact"><span>年度新欢</span><b>${esc(r.models.newFavorite.model)}</b><small>${fmtInt(r.models.newFavorite.requests)} 次请求，往年没用过</small></div>`);
  if (r.models.oldLove) facts.push(`<div class="aus-ar-fact"><span>旧爱</span><b>${esc(r.models.oldLove.model)}</b><small>往年用过 ${fmtInt(r.models.oldLove.requests)} 次，今年没再翻牌</small></div>`);
  facts.push(`<div class="aus-ar-fact"><span>换模型次数</span><b>${fmtInt(r.models.switches)} 次</b><small>按时间顺序相邻记录切换计一次</small></div>`);
  if (r.models.efficient) facts.push(`<div class="aus-ar-fact"><span>效率之王</span><b>${esc(r.models.efficient.model)}</b><small>平均每请求 ${fmtTokens(r.models.efficient.avgTokensPerRequest)} tokens（≥3 次请求）</small></div>`);
  return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">05 · 本命模型</div>
      <h2 class="aus-ar-title">年度本命模型</h2>
      <div class="aus-ar-subtitle">一共用过 <b>${r.models.count}</b> 个模型，Top1 份额 <b>${fmtPct(r.models.topShare)}</b></div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-card-title">最常翻牌的模型</div>
      <div class="aus-ar-rank-list">${topRows}</div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-card-title">模型轶事</div>
      <div class="aus-ar-facts">${facts.join('')}</div>
    </div>
    <div class="aus-ar-foot-note">口径：模型按记录里的模型名聚合；「新欢」指往年没有记录、今年用得最多的模型；「旧爱」需要往年历史。</div>`;
}

function renderBillingPage(r: AnnualReport): string {
  const b = r.billing;
  const maxMonth = Math.max(0, ...b.monthlyCost);
  const monthBars = b.monthlyCost.map((cost, i) => (
    `<div class="aus-ar-receipt-month" title="${i + 1} 月 · ${fmtMoney(cost, 2)}">
      <div class="aus-ar-receipt-month-track"><div class="aus-ar-receipt-month-bar" style="height:${cost > 0 && maxMonth > 0 ? Math.max(4, Math.round(cost / maxMonth * 100)) : 0}%"></div></div>
      <span>${i + 1}</span>
    </div>`
  )).join('');
  const mostDay = b.mostExpensiveDay
    ? `${fmtDate(b.mostExpensiveDay.date)} · ${fmtMoney(b.mostExpensiveDay.cost, 2)}`
    : '—';
  const mostReq = b.mostExpensiveRequest
    ? `${fmtMoney(b.mostExpensiveRequest.value, 2)} · ${esc(b.mostExpensiveRequest.model)}`
    : '—';
  const hasBreakdown = b.inputCost > 0 || b.outputCost > 0;
  return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">06 · 年度账单</div>
      <h2 class="aus-ar-title">年度账单</h2>
    </div>
    <div class="aus-ar-receipt">
      <div class="aus-ar-receipt-head">
        <div class="aus-ar-receipt-title">${r.year} 年度账单</div>
        <div class="aus-ar-receipt-sub">API 用量统计 · 小票</div>
      </div>
      <div class="aus-ar-receipt-line aus-ar-receipt-total"><span>总花费</span><b>${fmtMoney(b.totalCost, 4)}</b></div>
      ${hasBreakdown ? `
        <div class="aus-ar-receipt-line"><span>输入费用</span><b>${fmtMoney(b.inputCost, 4)}</b></div>
        <div class="aus-ar-receipt-line"><span>输出费用</span><b>${fmtMoney(b.outputCost, 4)}</b></div>
      ` : ''}
      <div class="aus-ar-receipt-sep"></div>
      <div class="aus-ar-receipt-line"><span>缓存命中率</span><b>${fmtPct(b.cacheHitRate)}</b></div>
      <div class="aus-ar-receipt-line"><span>命中 Tokens</span><b>${fmtTokens(b.cacheHitTokens)}</b></div>
      <div class="aus-ar-receipt-line"><span>日均花费（活跃日）</span><b>${fmtMoney(b.avgCostPerActiveDay, 4)}</b></div>
      <div class="aus-ar-receipt-line"><span>平均每请求</span><b>${fmtMoney(b.avgCostPerRequest, 4)}</b></div>
      <div class="aus-ar-receipt-line"><span>最贵一天</span><b>${mostDay}</b></div>
      <div class="aus-ar-receipt-line"><span>最贵一笔</span><b>${mostReq}</b></div>
      ${b.unpricedCount > 0 ? `<div class="aus-ar-receipt-line"><span>未定价记录</span><b>${fmtInt(b.unpricedCount)} 条（按 0 计）</b></div>` : ''}
      <div class="aus-ar-receipt-sep"></div>
      <div class="aus-ar-receipt-monthly">${monthBars}</div>
      <div class="aus-ar-receipt-foot">谢谢惠顾 · 明年再来</div>
    </div>
    <div class="aus-ar-foot-note">口径：金额按当前显示币种换算；缓存命中率 = 命中 Tokens ÷（命中 + 未命中）；未定价记录按 0 计。</div>`;
}

function renderHealthPage(r: AnnualReport): string {
  const h = r.health;
  const items: string[] = [];
  if (h.streamedRatio !== null) items.push(`<div class="aus-ar-fact"><span>流式响应占比</span><b>${fmtPct(h.streamedRatio)}</b><small>有流式标记的 ${fmtInt(h.streamedKnown)} 条记录</small></div>`);
  if (h.ttft) items.push(`<div class="aus-ar-fact"><span>首字延迟（TTFT）</span><b>平均 ${(h.ttft.avg / 1000).toFixed(2)} 秒</b><small>最快 ${(h.ttft.min / 1000).toFixed(2)} 秒 · 最慢 ${(h.ttft.max / 1000).toFixed(2)} 秒 · 样本 ${fmtInt(h.ttft.count)} 条</small></div>`);
  if (h.rate) items.push(`<div class="aus-ar-fact"><span>生成速度</span><b>平均 ${h.rate.avg.toFixed(1)} tokens/秒</b><small>最快 ${h.rate.max.toFixed(1)} tokens/秒 · 样本 ${fmtInt(h.rate.count)} 条</small></div>`);
  items.push(`<div class="aus-ar-fact"><span>思维链总时长</span><b>${fmtDuration(h.thinkTimeMs)}</b><small>思考了 ${fmtTokens(h.thinkTokens)} tokens，占全部输出的 ${fmtPct(h.thinkTokenRatio)}</small></div>`);
  items.push(`<div class="aus-ar-fact"><span>自己终止</span><b>${fmtInt(h.userStopped)} 次</b><small>手动点了停止</small></div>`);
  items.push(`<div class="aus-ar-fact"><span>AI 掉线</span><b>${fmtInt(h.upstreamInterrupted)} 次</b><small>上游中断 / 网络断开</small></div>`);
  items.push(`<div class="aus-ar-fact"><span>截断</span><b>${fmtInt(h.truncated)} 次</b><small>非正常结束（不含用户手动停止）</small></div>`);
  items.push(`<div class="aus-ar-fact"><span>本地估算</span><b>${fmtInt(h.estimatedCount)} 次 · ${fmtPct(h.estimatedRatio)}</b><small>上游没回用量时本地推算的 token</small></div>`);
  return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">07 · API 体检</div>
      <h2 class="aus-ar-title">年度 API 体检报告</h2>
      <div class="aus-ar-subtitle">可靠性能样本 <b>${fmtInt(h.reliablePerfCount)}</b> 条</div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-facts">${items.join('')}</div>
    </div>
    <div class="aus-ar-foot-note">口径：首字延迟 / 速度只取非中断、非估算且耗时大于 0 的可靠样本；均值忽略 0 与空值；截断不含用户手动停止；估算记录不进性能均值。</div>`;
}

function momentCard(title: string, m: AnnualHighlight | null, valueHTML: string): string {
  if (!m) return '';
  return `<div class="aus-ar-moment">
    <div class="aus-ar-moment-title">${title}</div>
    <div class="aus-ar-moment-val">${valueHTML}</div>
    <div class="aus-ar-moment-meta">${fmtDate(m.date)} ${m.time} · ${esc(m.model)}</div>
    <div class="aus-ar-moment-session" title="${esc(m.session)}">${esc(m.session)}</div>
  </div>`;
}

function renderMomentsPage(r: AnnualReport): string {
  const mo = r.moments;
  const cards: string[] = [];
  cards.push(momentCard('最贵一笔', mo.mostExpensive, mo.mostExpensive ? fmtMoney(mo.mostExpensive.value, 4) : ''));
  cards.push(momentCard('最大上下文', mo.biggestContext, mo.biggestContext ? `${fmtTokens(mo.biggestContext.value)} tokens` : ''));
  cards.push(momentCard('最长回答', mo.longestAnswer, mo.longestAnswer ? `${fmtTokens(mo.longestAnswer.value)} tokens` : ''));
  cards.push(momentCard('最快生成', mo.fastest, mo.fastest ? `${mo.fastest.value.toFixed(1)} tokens/秒` : ''));
  cards.push(momentCard('最慢等待', mo.slowestFirstToken, mo.slowestFirstToken ? `${(mo.slowestFirstToken.value / 1000).toFixed(2)} 秒` : ''));
  cards.push(momentCard('最久思考', mo.longestThink, mo.longestThink ? fmtDuration(mo.longestThink.value) : ''));
  cards.push(momentCard('最晚时刻', mo.latestHour, mo.latestHour ? mo.latestHour.time : ''));
  if (mo.mostIntenseDay) {
    cards.push(`<div class="aus-ar-moment">
      <div class="aus-ar-moment-title">最上头一天</div>
      <div class="aus-ar-moment-val">${fmtInt(mo.mostIntenseDay.requests)} 次请求</div>
      <div class="aus-ar-moment-meta">${fmtDate(mo.mostIntenseDay.date)}</div>
    </div>`);
  }
  return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">08 · 年度瞬间</div>
      <h2 class="aus-ar-title">年度瞬间明信片</h2>
    </div>
    <div class="aus-ar-moment-grid">${cards.join('')}</div>
    <div class="aus-ar-foot-note">口径：「最快生成」按可靠样本的生成速率最大值；「最慢等待」按可靠样本的首字延迟最大值；缺项自动隐藏。</div>`;
}

function renderOriginPage(r: AnnualReport): string {
  const o = r.origin;
  const sourceRows = [
    { label: '对话', count: o.counts.tavern },
    { label: '扩展', count: o.counts.extension },
    { label: '脚本', count: o.counts.script },
    { label: '未识别', count: o.counts.unknown },
  ];
  const maxCount = Math.max(1, ...sourceRows.map((row) => row.count));
  const sourceHTML = sourceRows.map((row) => (
    `<div class="aus-ar-source-row">
      <span class="aus-ar-source-label">${row.label}</span>
      <div class="aus-ar-source-bar"><i style="width:${row.count > 0 ? Math.max(2, Math.round(row.count / maxCount * 100)) : 0}%"></i></div>
      <span class="aus-ar-source-val">${fmtInt(row.count)} 次<small>${o.total ? fmtPct(row.count / o.total) : '0%'}</small></span>
    </div>`
  )).join('');
  const listHTML = (title: string, rows: { label: string; count: number }[]) => (
    rows.length
      ? `<div class="aus-ar-origin-block"><div class="aus-ar-card-title">${title}</div>${rows.map((row) => `<div class="aus-ar-origin-line"><span title="${esc(row.label)}">${esc(row.label)}</span><b>${fmtInt(row.count)} 次</b></div>`).join('')}</div>`
      : ''
  );
  const agentBlock = o.agent
    ? `<div class="aus-ar-card aus-ar-agent-egg">
        <div class="aus-ar-card-title">Agent 模式彩蛋</div>
        <div class="aus-ar-inline-stats">
          <span><b>${fmtInt(o.agent.count)}</b> 条记录</span>
          <span><b>${fmtInt(o.agent.runs)}</b> 个 Run</span>
          <span><b>${fmtInt(o.agent.turns)}</b> 个模型回合</span>
        </div>
        <div class="aus-ar-foot-note">TauriTavern Agent 模式由宿主记账；这些记录不经过酒馆的常规生成事件。</div>
      </div>`
    : '';
  return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">09 · 幕后功臣</div>
      <h2 class="aus-ar-title">幕后功臣们</h2>
      <div class="aus-ar-subtitle">这一年你接入了 <b>${fmtInt(o.endpointCount)}</b> 个接入端点</div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-card-title">请求来源分布</div>
      <div class="aus-ar-source-list">${sourceHTML}</div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-origin-grid">
        ${listHTML('最常出现的扩展', o.topExtensions)}
        ${listHTML('最常出现的脚本', o.topScripts)}
        ${listHTML('最常用的接入端点', o.topEndpoints)}
      </div>
    </div>
    ${agentBlock}
    <div class="aus-ar-foot-note">口径：请求来源由酒馆扩展的调用栈判定（对话 / 扩展 / 脚本），旧记录没有来源字段时归入「未识别」；扩展与脚本只在被识别到时统计。</div>`;
}

function renderWordsPage(r: AnnualReport): string {
  const st = tavernState;
  const head = `<div class="aus-ar-head aus-ar-words-head">
      <div class="aus-ar-kicker">10 · 年度热词</div>
      <h2 class="aus-ar-title">你的年度嘴替</h2>
    </div>`;
  if (st.status === 'loading' || st.status === 'idle') {
    return `${head}<div class="aus-ar-words-loading">
      <div class="aus-ar-words-loading-emoji" aria-hidden="true">💭</div>
      <div class="aus-ar-words-loading-title">正在翻你在酒馆里说过的话…</div>
      <div class="aus-ar-foot-note">只读取本机酒馆聊天记录，在内存中统计，不上传、不落盘。</div>
    </div>`;
  }
  if (st.status === 'empty' || st.status === 'error' || !st.data) {
    const reason = st.status === 'error' ? (st.reason || 'failed') : (st.reason || 'no-messages');
    let title = '今年还没在酒馆里找到你说过的话';
    let sub = '等你在酒馆里多聊几句，再来看看年度热词。';
    if (reason === 'no-tavern') {
      title = '没找到本机酒馆的聊天记录';
      sub = '当前页面似乎不在酒馆里运行，或酒馆版本不支持读取本地聊天接口。';
    } else if (reason === 'no-chats') {
      title = '今年还没有在酒馆里开过对话';
      sub = '等你在酒馆里聊几句，再来看看年度热词。';
    } else if (reason === 'failed') {
      title = '没能读取酒馆聊天记录';
      sub = '可能是当前酒馆版本不支持本地聊天接口，或页面不在酒馆里运行。';
    }
    const diag = st.diag;
    const diagText = diag ? `找到 ${fmtInt(diag.characters)} 个角色 / ${fmtInt(diag.chats)} 个会话 / ${fmtInt(diag.messages)} 条你发的消息` : '';
    return `${head}<div class="aus-ar-words-empty">
      <div class="aus-ar-words-empty-emoji" aria-hidden="true">💭</div>
      <div class="aus-ar-words-empty-title">${title}</div>
      <div class="aus-ar-words-empty-sub">${sub}</div>
      ${diagText ? `<div class="aus-ar-words-empty-diag">${diagText}</div>` : ''}
      <div class="aus-ar-foot-note">口径：读取本机 SillyTavern / TauriTavern 聊天记录中你发送的消息，只统计 ${r.year} 年；只保留两个及以上字符的词，不过滤停用词；仅在本机内存中分词统计，不上传、不落盘、不新增采集。</div>
    </div>`;
  }
  const d = st.data;
  if (!d.words.length) {
    return `${head}<div class="aus-ar-words-empty">
      <div class="aus-ar-words-empty-emoji" aria-hidden="true">💭</div>
      <div class="aus-ar-words-empty-title">你说的话里还没有可以统计的字词</div>
      <div class="aus-ar-words-empty-sub">只统计两个及以上字符的词，单字、纯数字与符号不计入。</div>
      <div class="aus-ar-foot-note">口径：读取本机酒馆聊天记录中你发送的 ${fmtInt(d.userMessages)} 条消息，只统计 ${r.year} 年；仅在本机内存中分词统计，不上传、不落盘、不新增采集。</div>
    </div>`;
  }
  const top = d.words;
  const max = top[0]?.count || 1;
  const min = top[top.length - 1]?.count || 1;
  const cloud = top.map((w, i) => {
    const ratio = max === min ? 1 : (w.count - min) / (max - min);
    const size = Math.round(15 + Math.pow(ratio, 0.62) * 30);
    return `<span class="aus-ar-word aus-ar-word-t${i % 6}" style="--wf-size:${size}px" title="${esc(w.word)} · ${fmtInt(w.count)} 次">${esc(w.word)}</span>`;
  }).join('');
  const rows = top.slice(0, 8).map((w, i) => `<div class="aus-ar-word-row">
      <span class="aus-ar-word-rank">${String(i + 1).padStart(2, '0')}</span>
      <span class="aus-ar-word-name">${esc(w.word)}</span>
      <div class="aus-ar-word-bar"><i style="width:${Math.max(4, Math.round((w.count / max) * 100))}%"></i></div>
      <b class="aus-ar-word-count">${fmtInt(w.count)}</b>
    </div>`).join('');
  const avgUserChars = d.userMessages ? Math.round(d.userChars / d.userMessages) : 0;
  const emojiRow = d.emojis.length
    ? `<div class="aus-ar-emoji-row" aria-label="年度表情">${d.emojis.map((e) => `<span class="aus-ar-emoji" title="${fmtInt(e.count)} 次">${esc(e.emoji)}<i>${fmtInt(e.count)}</i></span>`).join('')}</div>`
    : '';
  return `${head}
    <div class="aus-ar-words-hero">
      <div class="aus-ar-words-top">${esc(top[0].word)}</div>
      <div class="aus-ar-words-sub">你说得最多的一个词 · <b>${fmtInt(top[0].count)}</b> 次</div>
    </div>
    <div class="aus-ar-inline-stats aus-ar-words-stats">
      <span>你一共说了 <b>${fmtInt(d.userChars)}</b> 字</span>
      <span><b>${fmtInt(d.userMessages)}</b> 条消息</span>
      <span>平均每条 <b>${fmtInt(avgUserChars)}</b> 字</span>
    </div>
    <div class="aus-ar-word-cloud" aria-label="${r.year} 年度热词词云">${cloud}</div>
    <div class="aus-ar-words-list" aria-label="年度热词 Top 8">${rows}</div>
    ${emojiRow}
    <div class="aus-ar-foot-note">口径：读取本机酒馆聊天记录中你发送的 ${fmtInt(d.userMessages)} 条消息（${fmtInt(d.chats)} 个会话，约 ${fmtInt(d.userChars)} 字），在内存中分词后共 ${fmtInt(d.totalWords)} 个词（只保留两个及以上字符的词，不过滤停用词）；仅本机统计，不上传、不落盘、不新增采集。</div>`;
}

/** 酒馆聊天记录还在读时的加载块（重选 / 角色与内心戏页） */
function tavernLoadingHTML(text: string): string {
  return `<div class="aus-ar-words-loading">
      <div class="aus-ar-words-loading-emoji" aria-hidden="true">💭</div>
      <div class="aus-ar-words-loading-title">${text}</div>
      <div class="aus-ar-foot-note">只读取本机酒馆聊天记录，在内存中统计，不上传、不落盘。</div>
    </div>`;
}

/** 酒馆聊天记录读不到时的空状态（重选 / 角色与内心戏页共用） */
function tavernUnavailableHTML(r: AnnualReport, something: string): string {
  const st = tavernState;
  const reason = st.status === 'error' ? (st.reason || 'failed') : (st.reason || 'no-messages');
  let title = '今年还没有在酒馆里找到' + something;
  let sub = '等你在酒馆里多聊几句，再来这里看看。';
  if (reason === 'no-tavern') {
    title = '没找到本机酒馆的聊天记录';
    sub = '当前页面似乎不在酒馆里运行，或酒馆版本不支持读取本地聊天接口。';
  } else if (reason === 'no-chats') {
    title = '今年还没有在酒馆里开过对话';
    sub = '等你在酒馆里聊几句，再来这里看看。';
  } else if (reason === 'failed') {
    title = '没能读取酒馆聊天记录';
    sub = '可能是当前酒馆版本不支持本地聊天接口，或页面不在酒馆里运行。';
  }
  const diag = st.diag;
  const diagText = diag ? `找到 ${fmtInt(diag.characters)} 个角色 / ${fmtInt(diag.chats)} 个会话 / ${fmtInt(diag.messages)} 条你发的消息` : '';
  return `<div class="aus-ar-words-empty">
      <div class="aus-ar-words-empty-emoji" aria-hidden="true">💭</div>
      <div class="aus-ar-words-empty-title">${title}</div>
      <div class="aus-ar-words-empty-sub">${sub}</div>
      ${diagText ? `<div class="aus-ar-words-empty-diag">${diagText}</div>` : ''}
    </div>`;
}

function renderSwipesPage(r: AnnualReport): string {
  const head = `<div class="aus-ar-head">
      <div class="aus-ar-kicker">11 · 世界线重选</div>
      <h2 class="aus-ar-title">你推倒重来过多少次</h2>
    </div>`;
  const st = tavernState;
  if (st.status === 'idle' || st.status === 'loading') return `${head}${tavernLoadingHTML('正在数你重选过多少次世界线…')}`;
  if (!st.data) return `${head}${tavernUnavailableHTML(r, '重选记录')}`;
  const d = st.data;
  if (d.swipes === 0) {
    return `${head}<div class="aus-ar-words-empty">
      <div class="aus-ar-words-empty-emoji" aria-hidden="true">🎯</div>
      <div class="aus-ar-words-empty-title">这一年你一次都没有重选过世界线</div>
      <div class="aus-ar-words-empty-sub">从一而终，四个字就是为你写的。</div>
      <div class="aus-ar-foot-note">口径：读取本机酒馆聊天记录里每条角色回复的 swipes 列表；重选次数 = 可切换的版本数 − 1，只统计 ${r.year} 年的消息。</div>
    </div>`;
  }
  const swipeRate = d.aiMessages > 0 ? d.swipedMessages / d.aiMessages : 0;
  const bySwipes = d.swipeCharacters;
  const max = bySwipes[0]?.swipes || 1;
  const rows = bySwipes.map((c, i) => `<div class="aus-ar-rank-row">
      <span class="aus-ar-rank-no">${i + 1}</span>
      <div class="aus-ar-rank-main">
        <div class="aus-ar-rank-name">${esc(c.name)}<em>重选率 ${fmtPct(c.messages ? c.swipes / c.messages : 0)}</em></div>
        <div class="aus-ar-rank-bar"><i style="width:${Math.max(2, Math.round(c.swipes / max * 100))}%"></i></div>
      </div>
      <div class="aus-ar-rank-val">${fmtInt(c.swipes)} 次</div>
    </div>`).join('');
  const top = d.topSwipe;
  return `${head}
    <div class="aus-ar-bignum-wrap">
      <div class="aus-ar-bignum">${fmtInt(d.swipes)}</div>
      <div class="aus-ar-bignum-sub">次重选 · ${fmtPct(swipeRate)} 的角色回复被你推倒重来过</div>
    </div>
    ${rows ? `<div class="aus-ar-card"><div class="aus-ar-card-title">最常被翻案的角色</div><div class="aus-ar-rank-list">${rows}</div></div>` : ''}
    ${top ? `<blockquote class="aus-ar-quote">同一条回复，你重选了 <b>${fmtInt(top.swipes)}</b> 遍：「${esc(top.text)}」<cite>— ${esc(top.name || '角色')}${top.ts !== null ? ' · ' + fmtDate(localDay(top.ts)) : ''}</cite></blockquote>` : ''}
    <div class="aus-ar-foot-note">口径：来自本机酒馆聊天记录里每条角色回复的 swipes 列表，重选次数 = 可切换的版本数 − 1；只统计 ${r.year} 年的消息；不包含手动编辑替换的内容；仅本机统计，不上传、不落盘。</div>`;
}

function renderCharsPage(r: AnnualReport): string {
  const head = `<div class="aus-ar-head">
      <div class="aus-ar-kicker">12 · 角色与内心戏</div>
      <h2 class="aus-ar-title">角色们的年度演出</h2>
    </div>`;
  const st = tavernState;
  if (st.status === 'idle' || st.status === 'loading') return `${head}${tavernLoadingHTML('正在数角色们说了多少字…')}`;
  if (!st.data) return `${head}${tavernUnavailableHTML(r, '角色回复')}`;
  const d = st.data;
  if (d.aiMessages === 0) {
    return `${head}<div class="aus-ar-words-empty">
      <div class="aus-ar-words-empty-emoji" aria-hidden="true">🎭</div>
      <div class="aus-ar-words-empty-title">这一年还没等到角色开口</div>
      <div class="aus-ar-words-empty-sub">今年的聊天记录里只有你说的话。</div>
    </div>`;
  }
  const avgChars = d.aiMessages > 0 ? Math.round(d.aiChars / d.aiMessages) : 0;
  const charsPerBook = r.conversions.threeBodyChars || 900000;
  const books = d.aiChars / charsPerBook;
  const booksText = books >= 1 ? `${books.toFixed(1)} 遍《三体》` : `《三体》的 ${fmtPct(books, 1)}`;
  const max = d.topCharacters[0]?.chars || 1;
  const rows = d.topCharacters.map((c, i) => `<div class="aus-ar-rank-row">
      <span class="aus-ar-rank-no">${i + 1}</span>
      <div class="aus-ar-rank-main">
        <div class="aus-ar-rank-name">${esc(c.name)}<em>${fmtInt(c.messages)} 条回复</em></div>
        <div class="aus-ar-rank-bar"><i style="width:${Math.max(2, Math.round(c.chars / max * 100))}%"></i></div>
      </div>
      <div class="aus-ar-rank-val">${fmtInt(c.chars)} 字</div>
    </div>`).join('');
  const longest = d.longestAi;
  const groups = d.groupCount > 0
    ? `<div class="aus-ar-card">
        <div class="aus-ar-card-title">联合宇宙 · 群聊</div>
        <div class="aus-ar-inline-stats">
          <span><b>${fmtInt(d.groupCount)}</b> 个群聊</span>
          <span><b>${fmtInt(d.groupMessages)}</b> 条消息</span>
        </div>
        <div class="aus-ar-rank-list">${d.groups.map((g, i) => `<div class="aus-ar-rank-row">
          <span class="aus-ar-rank-no">${i + 1}</span>
          <div class="aus-ar-rank-main">
            <div class="aus-ar-rank-name">${esc(g.name)}${g.members > 0 ? `<em>${fmtInt(g.members)} 位成员</em>` : ''}</div>
          </div>
          <div class="aus-ar-rank-val">${fmtInt(g.messages)} 条</div>
        </div>`).join('')}</div>
      </div>`
    : '';
  return `${head}
    <div class="aus-ar-bignum-wrap">
      <div class="aus-ar-bignum">${fmtInt(d.aiChars)}</div>
      <div class="aus-ar-bignum-sub">字 · 角色们今年的全部台词（不含内心戏）</div>
    </div>
    <div class="aus-ar-inline-stats aus-ar-words-stats">
      <span><b>${fmtInt(d.aiMessages)}</b> 条回复</span>
      <span>平均每条 <b>${fmtInt(avgChars)}</b> 字</span>
      ${d.reasoningChars > 0 ? `<span>内心戏 <b>${fmtInt(d.reasoningChars)}</b> 字</span>` : ''}
      <span><b>${fmtInt(d.characterCount)}</b> 位角色</span>
    </div>
    <div class="aus-ar-card aus-ar-fun">
      <div class="aus-ar-fun-item">
        <span>角色们的台词 ≈</span>
        <b>${booksText}</b>
        <small>按《三体》三部曲约 ${fmtInt(charsPerBook)} 字、只算回复正文粗算</small>
      </div>
    </div>
    ${rows ? `<div class="aus-ar-card"><div class="aus-ar-card-title">台词最多的角色</div><div class="aus-ar-rank-list">${rows}</div></div>` : ''}
    ${longest ? `<blockquote class="aus-ar-quote">「${esc(longest.text)}」<cite>— ${esc(longest.name || '角色')} · ${fmtInt(longest.chars)} 字${longest.ts !== null ? ' · ' + fmtDate(localDay(longest.ts)) : ''}</cite></blockquote>` : ''}
    ${groups}
    <div class="aus-ar-foot-note">口径：按本机酒馆聊天记录里角色回复的正文（去掉 HTML 标签与空白）统计，内心戏取每条消息的 extra.reasoning；只统计 ${r.year} 年的消息；群聊消息单独统计、不计入角色榜；仅本机统计，不上传、不落盘。</div>`;
}

function radarSVG(scores: { label: string; value: number }[]): string {
  const cx = 150;
  const cy = 118;
  const radius = 80;
  const angle = (i: number) => (-90 + i * 72) * Math.PI / 180;
  const point = (i: number, r: number) => {
    const a = angle(i);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  };
  let svg = `<svg class="aus-ar-radar" viewBox="0 0 300 244" role="img" aria-label="年度人格五维雷达图">`;
  svg += `<defs><linearGradient id="aus-ar-radar-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--ar-orange)"/><stop offset="0.55" stop-color="var(--ar-pink)"/><stop offset="1" stop-color="var(--ar-violet)"/></linearGradient></defs>`;
  for (const level of [0.25, 0.5, 0.75, 1]) {
    const pts = scores.map((_, i) => point(i, radius * level).map((n) => n.toFixed(1)).join(',')).join(' ');
    svg += `<polygon points="${pts}" fill="none" stroke="var(--ar-line)" stroke-width="1"/>`;
  }
  for (let i = 0; i < scores.length; i++) {
    const [x, y] = point(i, radius);
    svg += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--ar-line)" stroke-width="1"/>`;
  }
  const dataPoints = scores.map((s, i) => point(i, radius * Math.max(0, Math.min(100, s.value)) / 100).map((n) => n.toFixed(1)).join(',')).join(' ');
  svg += `<polygon points="${dataPoints}" fill="url(#aus-ar-radar-grad)" fill-opacity="0.35" stroke="var(--ar-orange)" stroke-width="2" stroke-linejoin="round"/>`;
  for (let i = 0; i < scores.length; i++) {
    const [x, y] = point(i, radius + 24);
    const anchor = i === 1 ? 'start' : i === 4 ? 'end' : 'middle';
    svg += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle" fill="var(--ar-muted)" font-size="11" font-weight="600">${esc(scores[i].label)} ${scores[i].value}</text>`;
  }
  svg += '</svg>';
  return svg;
}

function renderPersonaPage(r: AnnualReport): string {
  const p = r.persona;
  const tags = p.tags.map((tag) => `<span class="aus-ar-tag">${esc(tag)}</span>`).join('');
  return `<div class="aus-ar-persona-hero">
      <div class="aus-ar-kicker">13 · 年度人格</div>
      <div class="aus-ar-persona-label">AI 眼中的你</div>
      <div class="aus-ar-persona-keyword">${esc(p.keyword)}</div>
    </div>
    <div class="aus-ar-radar-wrap">${radarSVG(p.scores)}</div>
    <div class="aus-ar-persona-tags">${tags}</div>
    <div class="aus-ar-persona-summary">${esc(p.summary)}</div>
    <div class="aus-ar-foot-note">评分规则（0–100）：熬夜 = 23–5 点请求占比；专一 = Top1 模型请求占比；长情 = 最长连续活跃天数（30 天满分）；缓存 = 缓存命中率；广度 = 模型数 + 角色数（10 个满分）。标签与年度关键词由以上分数按规则自动生成。</div>`;
}

function renderBadgesPage(r: AnnualReport): string {
  const tavern = tavernState.status === 'done' ? tavernState.data : null;
  const badges = buildAnnualBadges(r, tavern);
  const waiting = tavernState.status === 'idle' || tavernState.status === 'loading';
  const grid = badges.length > 0
    ? `<div class="aus-ar-badge-grid">${badges.map((b) => `<div class="aus-ar-badge" data-badge="${esc(b.id)}"><i aria-hidden="true">${b.icon}</i><b>${esc(b.name)}</b><span>${esc(b.desc)}</span></div>`).join('')}</div>`
    : `<div class="aus-ar-card aus-ar-empty-card">今年的用量还没攒够徽章，继续聊下去，明年会亮起来。</div>`;
  let said = '';
  if (tavern && tavern.firstUser) {
    const first = tavern.firstUser;
    const last = tavern.lastUser || first;
    const same = first.ts !== null && last.ts !== null && first.ts === last.ts && first.text === last.text;
    const dateOf = (q: { ts: number | null }) => (q.ts !== null ? ' · ' + fmtDate(localDay(q.ts)) : '');
    said = `<div class="aus-ar-card">
        <div class="aus-ar-card-title">你说过的话</div>
        <div class="aus-ar-said">
          <div class="aus-ar-said-item"><span>${same ? '今年唯一的一条' : '今年第一条' + dateOf(first)}</span><p>${esc(first.text)}</p></div>
          ${same ? '' : `<div class="aus-ar-said-item"><span>今年最后一条${dateOf(last)}</span><p>${esc(last.text)}</p></div>`}
        </div>
      </div>`;
  }
  return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">14 · 年度成就</div>
      <h2 class="aus-ar-title">今年的成就</h2>
      <div class="aus-ar-subtitle">点亮了 ${fmtInt(badges.length)} 枚徽章${waiting ? ' · 酒馆聊天记录还在统计，稍后回来会多几枚' : ''}</div>
    </div>
    ${grid}
    ${said}
    <div class="aus-ar-foot-note">徽章按本机用量记录与酒馆聊天记录自动点亮，够到门槛才会出现，只统计 ${r.year} 年；读不到酒馆聊天记录时不评聊天类徽章。</div>`;
}

function renderEndingPage(r: AnnualReport): string {
  // 收尾不再堆一大段总结句：超大年份 + 全年 tokens 主数字 + 其余关键数字两列网格，文字只留一句祝福与必要说明
  const stats: { key: string; value: string; label: string }[] = [];
  if (r.roles.count > 0) stats.push({ key: 'roles', value: fmtInt(r.roles.count), label: '位角色' });
  if (r.sessions.count > 0) stats.push({ key: 'sessions', value: fmtInt(r.sessions.count), label: '个会话' });
  stats.push({ key: 'requests', value: fmtInt(r.totalRequests), label: '次请求' });
  if (r.activeDays > 0) stats.push({ key: 'days', value: fmtInt(r.activeDays), label: '天陪伴' });
  const statHTML = stats.map((s) => `<div class="aus-ar-ending-stat" data-ending-stat="${s.key}"><b>${s.value}</b><span>${esc(s.label)}</span></div>`).join('');
  return `<div class="aus-ar-ending">
    <div class="aus-ar-ending-hero">
      <div class="aus-ar-ending-kicker">${r.year} · 写在最后</div>
      <div class="aus-ar-ending-year">${r.year}</div>
      <div class="aus-ar-ending-keyword">你的年度关键词<strong>${esc(r.persona.keyword)}</strong></div>
    </div>
    <div class="aus-ar-ending-stats">
      <div class="aus-ar-ending-stat aus-ar-ending-tokens" data-ending-stat="tokens"><b>${fmtTokens(r.totalTokens)}</b><span>tokens 全年累计</span></div>
      ${statHTML}
    </div>
    <div class="aus-ar-ending-bless">${esc(r.closing.blessing)}</div>
    <div class="aus-ar-ending-actions">
      <button type="button" class="aus-ar-btn aus-ar-btn-primary" data-annual-action="share">生成分享卡</button>
      <button type="button" class="aus-ar-btn aus-ar-btn-ghost" data-annual-action="restart">再看一遍</button>
      <button type="button" class="aus-ar-btn aus-ar-btn-ghost" data-annual-action="back">回到概览</button>
    </div>
    <div class="aus-ar-note">报告只读取本机用量记录与酒馆本地聊天记录，不上传任何内容、不新增采集；旧版本记录可能缺少部分字段，对应项会自动隐藏。</div>
  </div>`;
}

const PAGE_RENDERERS: ((r: AnnualReport) => string)[] = [
  renderCover,
  renderOverviewPage,
  renderRhythmPage,
  renderRolesPage,
  renderSessionsPage,
  renderModelsPage,
  renderBillingPage,
  renderHealthPage,
  renderMomentsPage,
  renderOriginPage,
  renderWordsPage,
  renderSwipesPage,
  renderCharsPage,
  renderPersonaPage,
  renderBadgesPage,
  renderEndingPage,
];

/* ---------------------------------- 渲染入口 ---------------------------------- */

function plainStageHTML(year: number, bodyHTML: string): string {
  return `<div class="aus-ar aus-ar-plain">
    <div class="aus-ar-glow aus-ar-glow-a" aria-hidden="true"></div>
    <div class="aus-ar-glow aus-ar-glow-b" aria-hidden="true"></div>
    <div class="aus-ar-stage">
      <div class="aus-ar-top">
        <button type="button" class="aus-ar-back" data-annual-action="back">${icon('chevron-left', 16)}<span>返回概览</span></button>
        <span class="aus-ar-brand">${year} · 年度报告</span>
      </div>
      ${bodyHTML}
    </div>
  </div>`;
}

function emptyHTML(year: number): string {
  return plainStageHTML(year, `<div class="aus-ar-empty">
      <div class="aus-ar-empty-year">${year}</div>
      <div class="aus-ar-empty-title">这一年还没有使用记录</div>
      <div class="aus-ar-empty-sub">等有了聊天记录，再来翻开你的年度报告。</div>
      <button type="button" class="aus-ar-btn aus-ar-btn-primary" data-annual-action="back">回到概览</button>
    </div>`);
}

function dismissHint(root: HTMLElement): void {
  hintDismissed = true;
  const hint = root.querySelector('.aus-ar-hint');
  if (hint) hint.classList.add('is-hidden');
}

function trackOf(root: HTMLElement): HTMLElement | null {
  return root.querySelector('.aus-ar-track') as HTMLElement | null;
}

function viewportOf(root: HTMLElement): HTMLElement | null {
  return root.querySelector('.aus-ar-viewport') as HTMLElement | null;
}

/** 把当前页同步到轨道位置、圆点、页码、进度条、箭头与引导（不重建 DOM） */
function applyPage(root: HTMLElement, opts?: { animate?: boolean; resetScroll?: boolean }): void {
  const ar = root.querySelector('.aus-ar') as HTMLElement | null;
  if (!ar) return;
  const track = ar.querySelector('.aus-ar-track') as HTMLElement | null;
  if (!track) return;
  const page = currentPage;
  const animate = opts?.animate !== false;
  if (animate) track.classList.remove('is-dragging'); else track.classList.add('is-dragging');
  track.style.transform = `translate3d(-${page * 100}%, 0, 0)`;
  ar.querySelectorAll('.aus-ar-slide').forEach((el: any, i: number) => {
    const active = i === page;
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-hidden', active ? 'false' : 'true');
    if (active && opts?.resetScroll) el.scrollTop = 0;
  });
  ar.querySelectorAll('.aus-ar-dot').forEach((el: any, i: number) => {
    const active = i === page;
    el.classList.toggle('is-active', active);
    if (active) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
  });
  const counter = ar.querySelector('.aus-ar-counter');
  if (counter) counter.innerHTML = `<b>${String(page + 1).padStart(2, '0')}</b> / ${TOTAL_PAGES}`;
  const fill = ar.querySelector('.aus-ar-progress-fill') as HTMLElement | null;
  if (fill) fill.style.width = `${Math.round(((page + 1) / TOTAL_PAGES) * 100)}%`;
  const prev = ar.querySelector('[data-annual-action="prev"]') as HTMLButtonElement | null;
  const next = ar.querySelector('[data-annual-action="next"]') as HTMLButtonElement | null;
  if (prev) prev.disabled = page === 0;
  if (next) next.disabled = page === TOTAL_PAGES - 1;
  const hint = ar.querySelector('.aus-ar-hint');
  if (hint) hint.classList.toggle('is-hidden', hintDismissed || page > 0);
  if (!animate) {
    const release = () => track.classList.remove('is-dragging');
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(release); else setTimeout(release, 0);
  }
}

function paint(root: HTMLElement): void {
  const r = report;
  if (!r || !r.hasData) {
    root.innerHTML = emptyHTML(annualReportYear());
    return;
  }
  if (currentPage < 0 || currentPage >= TOTAL_PAGES) currentPage = 0;
  root.innerHTML = pageShellHTML(r, currentPage);
  applyPage(root, { animate: false, resetScroll: true });
}

function setPage(page: number, opts?: { animate?: boolean; resetScroll?: boolean }): void {
  const next = Math.max(0, Math.min(TOTAL_PAGES - 1, Math.floor(page)));
  const doc = getDoc();
  const root = doc.getElementById('aus-annual-root') as HTMLElement | null;
  if (!root) return;
  const changed = next !== currentPage;
  currentPage = next;
  if (changed && next > 0) hintDismissed = true;
  applyPage(root, { animate: opts?.animate !== false, resetScroll: changed || opts?.resetScroll === true });
  if (changed) {
    try {
      const main = doc.getElementById('aus-main') as HTMLElement | null;
      if (main) main.scrollTop = 0;
    } catch {}
  }
}

/** 进入报告页前重置到封面（每次从入口进来都从头开始） */
export function resetAnnualReport(): void {
  closeAnnualShare();
  currentPage = 0;
  report = null;
  hintDismissed = false;
  tavernSeq++;
  tavernState = { status: 'idle', year: 0, data: null };
}

/** 异步读取本机酒馆聊天记录并聚合年度聊天数据：完成后只替换依赖它的那几页，不重建整条轨道 */
function ensureTavernData(year: number): void {
  if (tavernState.status === 'done' && tavernState.year === year && tavernState.data) return;
  if (tavernState.status === 'loading' && tavernState.year === year) return;
  const my = ++tavernSeq;
  tavernState = { status: 'loading', year, data: null };
  const refresh = () => {
    if (my !== tavernSeq) return;
    const doc = getDoc();
    const rootNow = doc.getElementById('aus-annual-root') as HTMLElement | null;
    if (!rootNow || !report) return;
    const current = report;
    let touched = false;
    for (const index of TAVERN_SLIDE_INDEXES) {
      const slide = rootNow.querySelector('.aus-ar-slide[data-ar-slide="' + index + '"]') as HTMLElement | null;
      const renderer = PAGE_RENDERERS[index];
      if (!slide || !renderer) continue;
      slide.innerHTML = `<span class="aus-ar-glyph" aria-hidden="true">${PAGE_GLYPHS[index] || '✦'}</span>${renderer(current)}`;
      touched = true;
    }
    if (touched) applyPage(rootNow, { animate: false });
    const shareSrc = currentShareSource();
    if (shareSrc) syncAnnualShareSource(shareSrc);
  };
  // 酒馆年度数据模块带着内置词表，按需加载，不拖慢面板首屏
  import('../data/tavern-year').then((mod) => mod.loadTavernYear(year)).then((outcome) => {
    if (my !== tavernSeq) return;
    if (outcome.ok) tavernState = { status: 'done', year, data: outcome.data };
    else {
      const empty = outcome.reason === 'no-chats' || outcome.reason === 'no-messages';
      tavernState = { status: empty ? 'empty' : 'error', year, data: null, reason: outcome.reason, diag: outcome.diag };
    }
    refresh();
  }).catch(() => {
    if (my !== tavernSeq) return;
    tavernState = { status: 'error', year, data: null };
    refresh();
  });
}

/** 渲染当前年度报告（切到 annual 视图或数据刷新时调用） */
export function renderAnnualReportView(): void {
  const doc = getDoc();
  const root = doc.getElementById('aus-annual-root') as HTMLElement | null;
  if (!root) return;
  const year = annualReportYear();
  const token = ++loadSeq;
  const peek = repository.peekAllHistoryLite();
  if (peek) {
    report = buildAnnualReport(peek, year);
    paint(root);
    if (report?.hasData) ensureTavernData(year);
    return;
  }
  root.innerHTML = plainStageHTML(year, '<div class="aus-ar-loading">正在整理你的年度记录…</div>');
  repository.getAllHistoryLite().then((all) => {
    if (token !== loadSeq) return;
    report = buildAnnualReport(all, year);
    paint(root);
    if (report?.hasData) ensureTavernData(year);
  }).catch(() => {
    if (token !== loadSeq) return;
    root.innerHTML = plainStageHTML(year, '<div class="aus-ar-empty"><div class="aus-ar-empty-title">年度记录读取失败</div><div class="aus-ar-empty-sub">请稍后再试。</div><button type="button" class="aus-ar-btn aus-ar-btn-primary" data-annual-action="back">回到概览</button></div>');
  });
}

/** 拖动 / 滑动翻页的收尾：超过阈值翻页，否则回弹 */
function finishDrag(root: HTMLElement, event: any, cancelled: boolean): void {
  const state = dragState;
  if (!state || (event && event.pointerId !== state.pointerId)) return;
  dragState = null;
  const track = trackOf(root);
  const viewport = viewportOf(root);
  if (!track || !viewport) return;
  track.classList.remove('is-dragging');
  if (!state.active) return;
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 80);
  const dx = state.lastX - state.startX;
  const width = viewport.clientWidth || 1;
  const threshold = Math.max(48, Math.min(110, width * 0.2));
  let target = currentPage;
  if (!cancelled && Math.abs(dx) >= threshold) target = dx < 0 ? currentPage + 1 : currentPage - 1;
  target = Math.max(0, Math.min(TOTAL_PAGES - 1, target));
  if (target !== currentPage) {
    currentPage = target;
    if (currentPage > 0) hintDismissed = true;
    applyPage(root, { animate: true, resetScroll: true });
  } else {
    applyPage(root, { animate: true });
  }
}

/** 绑定左右滑动 / 鼠标拖动（根节点只绑一次） */
function bindAnnualPointer(root: HTMLElement): void {
  if (dragBound) return;
  dragBound = true;
  root.addEventListener('pointerdown', (event: any) => {
    suppressClick = false;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target as Element | null;
    if (target?.closest?.('button, a, input, textarea, select, [data-no-drag]')) return;
    if (!trackOf(root)) return;
    dragState = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY, axis: null, active: false };
  });
  root.addEventListener('pointermove', (event: any) => {
    const state = dragState;
    if (!state || event.pointerId !== state.pointerId) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.active) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) { state.axis = 'y'; return; }
      if (state.axis === 'y') return;
      state.active = true;
      const track = trackOf(root);
      const viewport = viewportOf(root);
      if (!track || !viewport) return;
      try { viewport.setPointerCapture?.(event.pointerId); } catch {}
      track.classList.add('is-dragging');
      dismissHint(root);
    }
    state.lastX = event.clientX;
    state.lastY = event.clientY;
    let delta = event.clientX - state.startX;
    if ((currentPage === 0 && delta > 0) || (currentPage === TOTAL_PAGES - 1 && delta < 0)) delta *= 0.32;
    const track = trackOf(root);
    if (track) track.style.transform = `translate3d(calc(${-currentPage * 100}% + ${delta}px), 0, 0)`;
    if (event.cancelable) event.preventDefault();
  }, { passive: false });
  const end = (event: any) => finishDrag(root, event, event.type === 'pointercancel');
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  // 拖动结束后浏览器仍会补一个 click，捕获阶段吞掉它，避免误触开始 / 圆点按钮
  root.addEventListener('click', (event: any) => {
    if (!suppressClick) return;
    suppressClick = false;
    event.stopPropagation();
    event.preventDefault();
  }, true);
}

/** 键盘左右键翻页（只在年度报告层可见时生效） */
function bindAnnualKeys(doc: Document): void {
  if (keyHandler && keyDoc) {
    try { keyDoc.removeEventListener('keydown', keyHandler); } catch {}
  }
  keyHandler = (event: any) => {
    const view = doc.querySelector('[data-view="annual"]') as HTMLElement | null;
    if (!view || view.style.display === 'none') return;
    if (isAnnualShareOpen()) return;
    const target = event.target as HTMLElement | null;
    const tag = String(target?.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target as any)?.isContentEditable) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); setPage(currentPage - 1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); setPage(currentPage + 1); }
  };
  keyDoc = doc;
  doc.addEventListener('keydown', keyHandler);
}

/** 绑定报告页内的翻页 / 返回按钮（面板创建时调用一次） */
export function initAnnualReportView(opts: { go: () => void }): void {
  goOverview = opts.go;
  const doc = getDoc();
  const root = doc.getElementById('aus-annual-root') as HTMLElement | null;
  if (!root) return;
  root.onclick = (event: any) => {
    const target = event.target as Element | null;
    const btn = target?.closest?.('[data-annual-action]') as HTMLElement | null;
    if (!btn) return;
    const action = btn.getAttribute('data-annual-action');
    if (action === 'back') { goOverview?.(); return; }
    if (action === 'share') {
      const src = currentShareSource();
      if (src) openAnnualShare(src);
      return;
    }
    if (action === 'prev') { setPage(currentPage - 1); return; }
    if (action === 'next') { setPage(currentPage + 1); return; }
    if (action === 'start') { setPage(1); return; }
    if (action === 'restart') { hintDismissed = false; setPage(0); return; }
    if (action === 'goto') {
      const page = Number(btn.getAttribute('data-annual-page'));
      if (Number.isFinite(page)) setPage(page);
    }
  };
  bindAnnualPointer(root);
  bindAnnualKeys(doc);
}
/** 概览顶部入口横幅：没有当年记录时隐藏 */
export function renderAnnualBanner(history?: any[] | null): void {
  const doc = getDoc();
  const host = doc.getElementById('aus-annual-banner') as HTMLElement | null;
  if (!host) return;
  const year = annualReportYear();
  const list = history || [];
  if (!hasAnnualHistory(list, year) || !isAnnualBannerOpen(year)) {
    host.style.display = 'none';
    host.innerHTML = '';
    return;
  }
  host.style.display = 'block';
  host.innerHTML = `<button type="button" id="aus-annual-banner-btn" class="aus-ar-banner" title="查看 ${year} 年度报告">
    <span class="aus-ar-banner-badge">${year}</span>
    <span class="aus-ar-banner-text">
      <span class="aus-ar-banner-title">年度报告已生成</span>
      <span class="aus-ar-banner-sub">看看这一年，你和 AI 角色们的故事</span>
    </span>
    <span class="aus-ar-banner-arrow">${icon('chevron-right', 16)}</span>
  </button>`;
}
