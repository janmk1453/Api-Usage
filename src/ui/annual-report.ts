/**
 * 2026 年度报告（独立阅读层，无导航项二级视图）。
 *
 * - 只读 repository 提供的全量轻量历史，聚合全部在 data/annual-report.ts；
 * - 12 页一屏一重点，入口在概览顶部横幅（无当年记录时隐藏）；
 * - 不新增任何采集 / 字段 / 存储，页面本身不写入任何状态。
 */
import { repository } from '../data/repository';
import { state } from '../store/index';
import { esc, localDay } from '../utils/date';
import { formatMoney } from '../services/currency';
import { formatToken, tokenTitle, tokenUnitOf } from '../data/token-format';
import { icon } from './icons';
import {
  annualReportYear,
  buildAnnualReport,
  hasAnnualHistory,
  type AnnualHighlight,
  type AnnualReport,
  type AnnualSessionStat,
} from '../data/annual-report';

const TOTAL_PAGES = 12;

let currentPage = 0;
let report: AnnualReport | null = null;
let loadSeq = 0;
let goOverview: (() => void) | null = null;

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
  return s.roleName || s.chatName || s.chatId || '未分组会话';
}

function sessionFullTitle(s: AnnualSessionStat): string {
  return s.roleName && s.chatName && s.chatName !== s.roleName ? `${s.roleName} · ${s.chatName}` : sessionName(s);
}

/* ---------------------------------- 页面外壳 ---------------------------------- */

function pageShellHTML(r: AnnualReport, page: number): string {
  const renderer = PAGE_RENDERERS[page] || PAGE_RENDERERS[0];
  const inner = renderer(r);
  const dots = Array.from({ length: TOTAL_PAGES }, (_, i) => (
    `<button type="button" class="aus-ar-dot${i === page ? ' is-active' : ''}" data-annual-action="goto" data-annual-page="${i}" aria-label="第 ${i + 1} 页"${i === page ? ' aria-current="page"' : ''}></button>`
  )).join('');
  return `<div class="aus-ar">
    <div class="aus-ar-top">
      <button type="button" class="aus-ar-back" data-annual-action="back">${icon('chevron-left', 14)}<span>返回概览</span></button>
      <span class="aus-ar-counter">${page + 1} / ${TOTAL_PAGES}</span>
    </div>
    <div class="aus-ar-page" data-ar-page="${page}">${inner}</div>
    <div class="aus-ar-nav">
      <button type="button" class="aus-ar-btn aus-ar-btn-ghost" data-annual-action="prev"${page === 0 ? ' disabled' : ''}>上一页</button>
      <div class="aus-ar-dots" aria-label="报告页数">${dots}</div>
      <button type="button" class="aus-ar-btn" data-annual-action="next"${page === TOTAL_PAGES - 1 ? ' disabled' : ''}>下一页</button>
    </div>
  </div>`;
}

/* ---------------------------------- 各页渲染 ---------------------------------- */

function renderCover(r: AnnualReport): string {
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
    `<div class="aus-ar-month" title="${m.month} 月 · ${m.requests} 次请求 · ${fmtTokens(m.tokens)} tokens">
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
    <div class="aus-ar-foot-note">口径：按本地时间的小时 / 星期 / 日期聚合；夜间指 23:00–04:59；连续活跃按自然日计算。</div>`;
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
    <div class="aus-ar-foot-note">口径：会话按 chatId 聚合（含自定义命名会话）；「跨度」为首次到末次记录的天数（含首尾）。</div>`;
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
      <div class="aus-ar-receipt-line"><span>总花费</span><b>${fmtMoney(b.totalCost, 4)}</b></div>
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
  for (const level of [0.25, 0.5, 0.75, 1]) {
    const pts = scores.map((_, i) => point(i, radius * level).map((n) => n.toFixed(1)).join(',')).join(' ');
    svg += `<polygon points="${pts}" fill="none" stroke="var(--ds-border)" stroke-width="1"/>`;
  }
  for (let i = 0; i < scores.length; i++) {
    const [x, y] = point(i, radius);
    svg += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--ds-border)" stroke-width="1"/>`;
  }
  const dataPoints = scores.map((s, i) => point(i, radius * Math.max(0, Math.min(100, s.value)) / 100).map((n) => n.toFixed(1)).join(',')).join(' ');
  svg += `<polygon points="${dataPoints}" fill="var(--ds-orange)" fill-opacity="0.22" stroke="var(--ds-orange)" stroke-width="2"/>`;
  for (let i = 0; i < scores.length; i++) {
    const [x, y] = point(i, radius + 22);
    const anchor = i === 1 ? 'start' : i === 4 ? 'end' : 'middle';
    svg += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle" fill="var(--ds-text-2)" font-size="12">${esc(scores[i].label)} ${scores[i].value}</text>`;
  }
  svg += '</svg>';
  return svg;
}

function renderPersonaPage(r: AnnualReport): string {
  const p = r.persona;
  const tags = p.tags.map((tag) => `<span class="aus-ar-tag">${esc(tag)}</span>`).join('');
  return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">10 · 年度人格</div>
      <h2 class="aus-ar-title">你的年度 AI 人格</h2>
    </div>
    <div class="aus-ar-card aus-ar-persona">
      <div class="aus-ar-radar-wrap">${radarSVG(p.scores)}</div>
      <div class="aus-ar-persona-tags">${tags}</div>
      <div class="aus-ar-persona-summary">${esc(p.summary)}</div>
    </div>
    <div class="aus-ar-foot-note">评分规则（0–100）：熬夜 = 23–5 点请求占比；专一 = Top1 模型请求占比；长情 = 最长连续活跃天数（30 天满分）；缓存 = 缓存命中率；广度 = 模型数 + 角色数（10 个满分）。标签与年度关键词由以上分数按规则自动生成。</div>`;
}

function renderEndingPage(r: AnnualReport): string {
  return `<div class="aus-ar-ending">
    <div class="aus-ar-ending-kicker">${r.year} · 写在最后</div>
    <div class="aus-ar-ending-summary">${esc(r.closing.summary)}</div>
    <div class="aus-ar-ending-bless">${esc(r.closing.blessing)}</div>
    <div class="aus-ar-ending-actions">
      <button type="button" class="aus-ar-btn aus-ar-btn-ghost" data-annual-action="restart">再看一遍</button>
      <button type="button" class="aus-ar-btn aus-ar-btn-primary" data-annual-action="back">回到概览</button>
    </div>
    <div class="aus-ar-note">报告只读取本机历史记录，不联网、不新增采集；旧版本记录可能缺少部分字段，对应项会自动隐藏。</div>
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
  renderPersonaPage,
  renderEndingPage,
];

/* ---------------------------------- 渲染入口 ---------------------------------- */

function emptyHTML(year: number): string {
  return `<div class="aus-ar">
    <div class="aus-ar-top">
      <button type="button" class="aus-ar-back" data-annual-action="back">${icon('chevron-left', 14)}<span>返回概览</span></button>
    </div>
    <div class="aus-ar-empty">
      <div class="aus-ar-empty-year">${year}</div>
      <div class="aus-ar-empty-title">这一年还没有使用记录</div>
      <div class="aus-ar-empty-sub">等有了聊天记录，再来翻开你的年度报告。</div>
      <button type="button" class="aus-ar-btn aus-ar-btn-primary" data-annual-action="back">回到概览</button>
    </div>
  </div>`;
}

function paint(root: HTMLElement): void {
  const r = report;
  if (!r || !r.hasData) {
    root.innerHTML = emptyHTML(annualReportYear());
    return;
  }
  if (currentPage < 0 || currentPage >= TOTAL_PAGES) currentPage = 0;
  root.innerHTML = pageShellHTML(r, currentPage);
}

function setPage(page: number): void {
  const next = Math.max(0, Math.min(TOTAL_PAGES - 1, Math.floor(page)));
  if (next === currentPage) return;
  currentPage = next;
  const doc = getDoc();
  const root = doc.getElementById('aus-annual-root') as HTMLElement | null;
  if (root) paint(root);
  try {
    const main = doc.getElementById('aus-main') as HTMLElement | null;
    if (main) main.scrollTop = 0;
  } catch {}
}

/** 进入报告页前重置到封面（每次从入口进来都从头开始） */
export function resetAnnualReport(): void {
  currentPage = 0;
  report = null;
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
    return;
  }
  root.innerHTML = '<div class="aus-ar"><div class="aus-ar-loading">正在整理你的年度记录…</div></div>';
  repository.getAllHistoryLite().then((all) => {
    if (token !== loadSeq) return;
    report = buildAnnualReport(all, year);
    paint(root);
  }).catch(() => {
    if (token !== loadSeq) return;
    root.innerHTML = `<div class="aus-ar">
      <div class="aus-ar-top"><button type="button" class="aus-ar-back" data-annual-action="back">${icon('chevron-left', 14)}<span>返回概览</span></button></div>
      <div class="aus-ar-empty"><div class="aus-ar-empty-title">年度记录读取失败</div><div class="aus-ar-empty-sub">请稍后再试。</div></div>
    </div>`;
  });
}

/** 绑定报告页内的翻页 / 返回按钮（面板创建时调用一次） */
export function initAnnualReportView(opts: { go: () => void }): void {
  goOverview = opts.go;
  const doc = getDoc();
  const root = doc.getElementById('aus-annual-root') as HTMLElement | null;
  if (!root) return;
  root.onclick = (event: any) => {
    const target = event.target as HTMLElement | null;
    const btn = target?.closest?.('[data-annual-action]') as HTMLElement | null;
    if (!btn) return;
    const action = btn.getAttribute('data-annual-action');
    if (action === 'back') { goOverview?.(); return; }
    if (action === 'prev') { setPage(currentPage - 1); return; }
    if (action === 'next') { setPage(currentPage + 1); return; }
    if (action === 'start') { setPage(1); return; }
    if (action === 'restart') { setPage(0); return; }
    if (action === 'goto') {
      const page = Number(btn.getAttribute('data-annual-page'));
      if (Number.isFinite(page)) setPage(page);
    }
  };
}

/** 概览顶部入口横幅：没有当年记录时隐藏 */
export function renderAnnualBanner(history?: any[] | null): void {
  const doc = getDoc();
  const host = doc.getElementById('aus-annual-banner') as HTMLElement | null;
  if (!host) return;
  const year = annualReportYear();
  const list = history || [];
  if (!hasAnnualHistory(list, year)) {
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
