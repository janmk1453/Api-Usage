/**
 * 统一计算层 — 所有展示/统计的唯一来源
 * 禁止在 UI 中直接对 history 做过滤/求和，所有派生在此定义
 */
import { state, getSelectedSave, getCurrentChatIdForStore } from '../store/index';
import { calcSavings } from '../services/pricing';
import { localDay } from '../utils/date';
import { isTruncatedOf } from '../utils/finish';
import type { OverviewView, StatsView, TimeRange } from './types';
import { formatMoney, getDisplayCurrency, getWalletExchangeRate } from '../services/currency';
import { findWalletForHistory, walletBalanceToCny } from './wallets';
import { isReliableCacheSample, isReliablePerformanceSample, matchesRequestType } from './sample-quality';
import {
  computeGlobalHitRate as globalHitRate,
  computeModelHitRate as modelHitRate,
  type ForecastInputEntry,
} from '../stats/forecast-series';
import {
  aggregateModelEfficiency,
  type ModelEfficiencyOptions,
  type ModelEfficiencyRow,
} from '../stats/model-efficiency';

export const STATS_FILTER_ALL = '__all__';
export const STATS_FILTER_UNKNOWN = '__unknown__';
export const STATS_FILTER_NULL = '__null__';
/** 对话筛选的动态项：按「当前打开的对话」过滤，打开面板时现场解析，不存具体 chatId */
export const STATS_FILTER_CURRENT_CHAT = '__current_chat__';

export type StatsHistoryFilter = {
  start?: string;
  end?: string;
  model?: string | string[];
  chat?: string;
  endpoint?: string;
  credential?: string;
  /** 请求类型：conversation / extension / script / interrupted / estimated / agent */
  requestType?: string;
};

export type StatsConnectionOption = {
  id: string;
  label: string;
  count: number;
  unknown?: boolean;
};

function numberValue(value: unknown): number {
  const n = typeof value === 'number' ? value : parseFloat(String(value));
  return Number.isFinite(n) ? n : 0;
}

export function filterStatsHistory(entries: any[], filter: StatsHistoryFilter = {}): any[] {
  return (entries || []).filter((entry: any) => {
    if (!entry) return false;
    if (filter.start || filter.end) {
      const day = localDay(entry.timestamp);
      if (filter.start && day < filter.start) return false;
      if (filter.end && day > filter.end) return false;
    }
    if (filter.model && filter.model !== STATS_FILTER_ALL) {
      const models = Array.isArray(filter.model) ? filter.model : [filter.model];
      if (!models.length || !models.includes(entry.model)) return false;
    }
    if (filter.chat && filter.chat !== STATS_FILTER_ALL) {
      if (filter.chat === STATS_FILTER_CURRENT_CHAT) {
        // 动态项：每次过滤时现场取当前对话；没有打开的对话就没有可匹配的记录
        const current = getCurrentChatIdForStore();
        if (!current || (entry.chatId ?? null) !== current) return false;
      } else if (filter.chat === STATS_FILTER_NULL) {
        if (entry.chatId) return false;
      } else if ((entry.chatId ?? null) !== filter.chat) {
        return false;
      }
    }
    if (filter.endpoint && filter.endpoint !== STATS_FILTER_ALL) {
      if (filter.endpoint === STATS_FILTER_UNKNOWN) {
        if (entry.endpointId) return false;
      } else if (entry.endpointId !== filter.endpoint) {
        return false;
      }
    }
    if (filter.requestType && filter.requestType !== STATS_FILTER_ALL) {
      if (!matchesRequestType(entry, filter.requestType)) return false;
    }
    if (filter.credential && filter.credential !== STATS_FILTER_ALL) {
      if (filter.credential === STATS_FILTER_UNKNOWN) {
        if (entry.credentialId) return false;
      } else if (entry.credentialId !== filter.credential) {
        return false;
      }
    }
    return true;
  });
}

function addLabelCollisionSuffix(options: StatsConnectionOption[]): StatsConnectionOption[] {
  const counts = new Map<string, number>();
  for (const option of options) counts.set(option.label, (counts.get(option.label) || 0) + 1);
  return options.map((option) => {
    if (option.unknown || (counts.get(option.label) || 0) < 2) return option;
    return { ...option, label: `${option.label} · ${option.id.slice(0, 4)}` };
  });
}

export function getEndpointFilterOptions(history: any[]): StatsConnectionOption[] {
  const map = new Map<string, StatsConnectionOption & { lastSeen: number }>();
  for (const entry of history || []) {
    const unknown = !entry?.endpointId;
    const id = unknown ? STATS_FILTER_UNKNOWN : entry.endpointId;
    const timestamp = Number(entry?.timestamp) || 0;
    const label = unknown
      ? '未记录接入'
      : (entry.endpointLabel || `接入 ${String(id).slice(0, 6)}`);
    const current = map.get(id);
    if (!current) {
      map.set(id, { id, label, count: 1, unknown, lastSeen: timestamp });
    } else {
      current.count++;
      if (timestamp >= current.lastSeen && label) {
        current.label = label;
        current.lastSeen = timestamp;
      }
    }
  }
  const options = Array.from(map.values()).map(({ id, label, count, unknown }) => ({ id, label, count, unknown }));
  options.sort((a, b) => Number(!!a.unknown) - Number(!!b.unknown) || a.label.localeCompare(b.label, 'zh-CN'));
  return addLabelCollisionSuffix(options);
}

export function getCredentialFilterOptions(history: any[], endpoint = STATS_FILTER_ALL): StatsConnectionOption[] {
  const map = new Map<string, StatsConnectionOption & { lastSeen: number }>();
  for (const entry of history || []) {
    if (endpoint === STATS_FILTER_UNKNOWN) {
      if (entry?.endpointId) continue;
    } else if (endpoint !== STATS_FILTER_ALL && entry?.endpointId !== endpoint) {
      continue;
    }
    const unknown = !entry?.credentialId;
    const id = unknown ? STATS_FILTER_UNKNOWN : entry.credentialId;
    const timestamp = Number(entry?.timestamp) || 0;
    const label = unknown
      ? '未识别密钥'
      : (entry.credentialLabel || `密钥 ${String(id).slice(0, 6)}`);
    const current = map.get(id);
    if (!current) {
      map.set(id, { id, label, count: 1, unknown, lastSeen: timestamp });
    } else {
      current.count++;
      if (timestamp >= current.lastSeen && label) {
        current.label = label;
        current.lastSeen = timestamp;
      }
    }
  }
  const options = Array.from(map.values())
    .sort((a, b) => b.lastSeen - a.lastSeen || a.label.localeCompare(b.label, 'zh-CN'))
    .map(({ id, label, count, unknown }) => ({ id, label, count, unknown }));
  return addLabelCollisionSuffix(options);
}

export function getFilteredHistory(range?: TimeRange): any[] {
  const s: any = getSelectedSave();
  const hist: any[] = s?.history || [];
  if (!range) return hist;
  return hist.filter((h: any) => {
    const k = localDay(h.timestamp);
    return k >= range.start && k <= range.end;
  });
}

export function computeOverview(balanceWalletId = 'all', historyOverride?: any[]): OverviewView {
  const s: any = getSelectedSave();
  if (!s) return { balanceText: '¥0.00 CNY', hasBalance: false, walletBalanceCount: 0, totalCost: 0, totalTokens: 0, hit: 0, miss: 0, output: 0, hitRate: 0, savings: 0, inputCost: 0, outputCost: 0, avgCost: 0, avgTokens: 0, avgDuration: 0, avgRate: 0, avgTtft: 0, rounds: 0, remainingRounds: null, avgInputCost: 0, avgInputTokens: 0, avgOutputCost: 0, avgOutputTokens: 0, avgThinkTime: 0, avgThinkTokens: 0, avgHitRate: 0, latestHitRate: null, maxOutput: 0, maxInput: 0, maxTotal: 0, avgThinkRatio: 0, truncationRate: 0 } as any;
  const totalCost = s.total_cost || 0;
  const totalTokens = s.total_tokens || 0;
  const hist: any[] = historyOverride || s.history || [];
  let viewTotalCost = totalCost;
  let viewTotalTokens = totalTokens;
  let viewInputCost = s.input_cost || 0;
  let viewOutputCost = s.output_cost || 0;
  let viewHit = s.cache_hit_tokens || 0;
  let viewMiss = s.cache_miss_tokens || 0;
  let viewOutput = s.output_tokens || 0;
  let viewRounds = s.rounds || 0;
  if (historyOverride) {
    viewTotalCost = 0;
    viewTotalTokens = 0;
    viewInputCost = 0;
    viewOutputCost = 0;
    viewHit = 0;
    viewMiss = 0;
    viewOutput = 0;
    viewRounds = hist.length;
    for (const h of hist) {
      viewTotalCost += Number(h.cost) || 0;
      viewTotalTokens += Number(h.total_tokens) || 0;
      viewInputCost += Number(h.input_cost) || 0;
      viewOutputCost += Number(h.output_cost) || 0;
      viewHit += Number(h.cache_hit_tokens) || 0;
      viewMiss += Number(h.cache_miss_tokens) || 0;
      viewOutput += Number(h.completion_tokens) || 0;
    }
  }
  const hitRate = viewHit + viewMiss > 0 ? (viewHit / (viewHit + viewMiss) * 100) : 0;
  let savings = 0;
  try {
    for (const h of hist) {
      savings += calcSavings(
        { timestamp: h.timestamp, model: h.model, prompt_cache_hit_tokens: h.cache_hit_tokens || 0, prompt_cache_miss_tokens: h.cache_miss_tokens || 0, completion_tokens: h.completion_tokens || 0 },
        state.settings as any,
        findWalletForHistory(state.wallets, h),
      );
    }
  } catch {}
  const rounds = viewRounds;
  // 中断与估算记录不代表上游真实用量：均值、速率、TTFT 与命中率按样本可信度剔除，
  // 金额与 token 总额仍照常累计（用户要看「花了多少」，见上方 view* 累加）。
  // 原本均值、极值、截断率等各扫一遍全表（并生成十余份临时数组）；切页时每轮
  // 历史都重新构建这些数组会形成明显阻塞。这里单遍同时累计，口径保持完全一致。
  let avgCostSum = 0, avgCostCnt = 0, avgTokensSum = 0, avgTokensCnt = 0;
  let avgDurationSum = 0, avgDurationCnt = 0, avgRateSum = 0, avgRateCnt = 0, avgTtftSum = 0, avgTtftCnt = 0;
  let avgInputCostSum = 0, avgInputCostCnt = 0, avgInputTokensSum = 0, avgInputTokensCnt = 0;
  let avgOutputCostSum = 0, avgOutputCostCnt = 0, avgOutputTokensSum = 0, avgOutputTokensCnt = 0;
  let avgThinkTimeSum = 0, avgThinkTimeCnt = 0, avgThinkTokensSum = 0, avgThinkTokensCnt = 0;
  let avgHitRateSum = 0, avgHitRateCnt = 0;
  let latestCacheEntry: any = null;
  let maxOutput = 0, maxInput = 0, maxTotal = 0, sumThink = 0, sumOut = 0, truncCnt = 0;
  for (const h of hist) {
    const cost = numberValue(h.cost);
    if (cost > 0) { avgCostSum += cost; avgCostCnt++; }
    const tokens = numberValue(h.total_tokens);
    if (tokens > 0) { avgTokensSum += tokens; avgTokensCnt++; }
    const perfOk = isReliablePerformanceSample(h);
    if (perfOk) {
      const duration = numberValue(h.duration);
      if (duration > 0) { avgDurationSum += duration; avgDurationCnt++; }
      const rate = numberValue(h.tokenRate);
      if (rate > 0) { avgRateSum += rate; avgRateCnt++; }
      const ttft = numberValue(h.ttft);
      if (ttft > 0) { avgTtftSum += ttft; avgTtftCnt++; }
      const thinkTime = h.thinkTime || 0;
      if (thinkTime > 0) { avgThinkTimeSum += thinkTime; avgThinkTimeCnt++; }
      const thinkTokens = h.thinkTokens || 0;
      if (thinkTokens > 0) { avgThinkTokensSum += thinkTokens; avgThinkTokensCnt++; }
    }
    const inputCost = numberValue(h.input_cost);
    if (inputCost > 0) { avgInputCostSum += inputCost; avgInputCostCnt++; }
    const inputTokens = numberValue(h.cache_hit_tokens) + numberValue(h.cache_miss_tokens);
    if (inputTokens > 0) { avgInputTokensSum += inputTokens; avgInputTokensCnt++; }
    const outputCost = numberValue(h.output_cost);
    if (outputCost > 0) { avgOutputCostSum += outputCost; avgOutputCostCnt++; }
    const outputTokens = numberValue(h.completion_tokens);
    if (outputTokens > 0) { avgOutputTokensSum += outputTokens; avgOutputTokensCnt++; }
    if (isReliableCacheSample(h)) {
      // 原实现先按 timestamp 倒序排序后取第一条；一次扫描保留并列时先出现的那条。
      if (!latestCacheEntry || h.timestamp > latestCacheEntry.timestamp) latestCacheEntry = h;
      const ch = h.cache_hit_tokens || 0, cm = h.cache_miss_tokens || 0, tot = ch + cm;
      const hitRate = tot > 0 ? (ch / tot * 100) : 0;
      if (hitRate > 0) { avgHitRateSum += hitRate; avgHitRateCnt++; }
    }
    const out = h.completion_tokens || 0;
    const inp = (h.cache_hit_tokens || 0) + (h.cache_miss_tokens || 0) || h.prompt_tokens || 0;
    const tot = h.total_tokens || 0;
    if (out > maxOutput) maxOutput = out;
    if (inp > maxInput) maxInput = inp;
    if (tot > maxTotal) maxTotal = tot;
    sumThink += h.thinkTokens || 0;
    sumOut += h.completion_tokens || 0;
    if (isTruncatedOf(h)) truncCnt++;
  }
  const avgCost = avgCostCnt ? avgCostSum / avgCostCnt : 0;
  const avgTokens = avgTokensCnt ? avgTokensSum / avgTokensCnt : 0;
  const avgDuration = avgDurationCnt ? (avgDurationSum / avgDurationCnt) / 1000 : 0;
  const avgRate = avgRateCnt ? avgRateSum / avgRateCnt : 0;
  const avgTtft = avgTtftCnt ? (avgTtftSum / avgTtftCnt) / 1000 : 0;
  // 新增：输入/输出均摊
  const avgInputCost = avgInputCostCnt ? avgInputCostSum / avgInputCostCnt : 0;
  const avgInputTokens = avgInputTokensCnt ? avgInputTokensSum / avgInputTokensCnt : 0;
  const avgOutputCost = avgOutputCostCnt ? avgOutputCostSum / avgOutputCostCnt : 0;
  const avgOutputTokens = avgOutputTokensCnt ? avgOutputTokensSum / avgOutputTokensCnt : 0;
  // 思维链（剔除 0）
  const avgThinkTime = avgThinkTimeCnt ? (avgThinkTimeSum / avgThinkTimeCnt) / 1000 : 0;
  const avgThinkTokens = avgThinkTokensCnt ? avgThinkTokensSum / avgThinkTokensCnt : 0;
  // 平均命中率（剔除 0）
  const avgHitRate = avgHitRateCnt ? avgHitRateSum / avgHitRateCnt : 0;
  // 最新一轮命中率（0 也显示，无可靠缓存样本则 null）
  let latestHitRate: number | null = null;
  if (latestCacheEntry) {
    const ch = latestCacheEntry.cache_hit_tokens || 0, cm = latestCacheEntry.cache_miss_tokens || 0, tot = ch + cm;
    latestHitRate = tot > 0 ? (ch / tot * 100) : 0;
  }
  // 思维链占比 = 全部 thinkTokens / 全部 completion_tokens
  const avgThinkRatio = sumOut > 0 ? (sumThink / sumOut * 100) : 0;
  // 截断率 = 非正常 finish_reason（length / content_filter / sensitive 等）的占比
  const truncationRate = hist.length ? truncCnt / hist.length * 100 : 0;
  const ignored = new Set(state.walletIgnored || []);
  const activeWallets = (state.wallets || []).filter((wallet) => !ignored.has(wallet.id));
  const selectedWallet = balanceWalletId !== 'all'
    ? activeWallets.find((wallet) => wallet.id === balanceWalletId) || null
    : null;
  const balanceWallets = selectedWallet ? [selectedWallet] : activeWallets;
  let balanceCny: number | null = null;
  let walletBalanceCount = 0;
  for (const wallet of balanceWallets) {
    const value = walletBalanceToCny(wallet, getWalletExchangeRate());
    if (value == null) continue;
    walletBalanceCount++;
    balanceCny = (balanceCny ?? 0) + value;
  }
  if (balanceCny == null && !selectedWallet) {
    const legacy = state.customBalance || state.balance?.balance;
    const value = legacy != null && legacy !== '' ? parseFloat(String(legacy)) : NaN;
    if (Number.isFinite(value)) {
      balanceCny = value;
      walletBalanceCount = 1;
    }
  }
  // 余额预测：按当前余额口径过滤历史，EWMA alpha=0.3。
  let remainingRounds: number | null = null;
  try {
    const balNum = balanceCny == null ? NaN : balanceCny;
    if (!isNaN(balNum) && hist.length) {
      const alpha = 0.3;
      let ewma: number | null = null;
      for (let i = hist.length - 1; i >= 0; i--) {
        const h = hist[i];
        if (selectedWallet && h.walletId !== selectedWallet.id) continue;
        ewma = ewma === null ? (h.cost || 0) : alpha * (h.cost || 0) + (1 - alpha) * ewma;
      }
      if (ewma !== null && ewma > 0) remainingRounds = Math.floor(balNum / ewma);
    }
  } catch {}
  const balanceText = (() => {
    try {
      return formatMoney(balanceCny == null ? 0 : balanceCny, 2);
    } catch { return '¥' + (balanceCny || 0).toFixed(2) + ' CNY'; }
  })();
  return {
    balanceText,
    hasBalance: balanceCny != null,
    walletBalanceCount,
    totalCost: viewTotalCost, totalTokens: viewTotalTokens, hit: viewHit, miss: viewMiss, output: viewOutput, hitRate, savings,
    inputCost: viewInputCost, outputCost: viewOutputCost,
    avgCost, avgTokens, avgDuration, avgRate, avgTtft, rounds, remainingRounds,
    avgInputCost, avgInputTokens, avgOutputCost, avgOutputTokens, avgThinkTime, avgThinkTokens, avgHitRate, latestHitRate, maxOutput, maxInput, maxTotal,
    avgThinkRatio, truncationRate,
  } as any;
}

export function computeStats(range: TimeRange): StatsView {
  const filtered = getFilteredHistory(range);
  let totalCost = 0, totalTokens = 0;
  const byDayMap: Record<string, { cost: number; tokens: number; byModel: Record<string, number> }> = {};
  const byModel: Record<string, { cost: number; count: number }> = {};
  for (const e of filtered) {
    const c = e.cost || 0, t = e.total_tokens || 0;
    totalCost += c; totalTokens += t;
    const k = localDay(e.timestamp);
    if (!byDayMap[k]) byDayMap[k] = { cost: 0, tokens: 0, byModel: {} };
    byDayMap[k].cost += c; byDayMap[k].tokens += t;
    const m = e.model || 'unknown';
    byDayMap[k].byModel[m] = (byDayMap[k].byModel[m] || 0) + c;
    if (!byModel[m]) byModel[m] = { cost: 0, count: 0 };
    byModel[m].cost += c; byModel[m].count += 1;
  }
  const days = Object.keys(byDayMap).sort();
  const byDay = days.map(day => ({ day: day.slice(5).replace('-','/'), cost: Number(byDayMap[day].cost.toFixed(4)), tokens: byDayMap[day].tokens, byModel: byDayMap[day].byModel }));
  return { range, totalCost, totalRequests: filtered.length, totalTokens, byDay, byModel };
}

export type ChatSummaryRow = {
  chatId: string | null;
  chatName: string | null;
  displayName: string;
  count: number;
  hit: number; miss: number; out: number; total: number; cost: number;
  avgTokens: number;
  avgHitRate: number;
};

export function getRecordedChats(): Array<{ chatId: string | null; chatName: string | null; displayName: string }> {
  const s: any = getSelectedSave();
  const map = new Map<string, { chatId: string | null; chatName: string | null; lastSeen: number }>();
  for (const h of s?.history || []) {
    const cid = (h.chatId ?? null) as string | null;
    const cname = (h.chatName ?? null) as string | null;
    const key = cid ?? '__null__';
    const timestamp = Number(h?.timestamp) || 0;
    if (!map.has(key)) map.set(key, { chatId: cid, chatName: cname, lastSeen: timestamp });
    else {
      const current = map.get(key)!;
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
    return { chatId: v.chatId, chatName: v.chatName, displayName: display };
  });
}

export function computeChatStats(hist?: any[]): ChatSummaryRow[] {
  const s: any = getSelectedSave();
  const history: any[] = hist ?? (s?.history || []);
  if (!history.length) return [];
  const map = new Map<string, { chatId: string | null; chatName: string | null; count: number; hit: number; miss: number; out: number; total: number; cost: number }>();
  for (const h of history) {
    const cid = (h.chatId ?? null) as string | null;
    const cname = (h.chatName ?? null) as string | null;
    const key = cid ?? '__null__';
    if (!map.has(key)) map.set(key, { chatId: cid, chatName: cname, count: 0, hit: 0, miss: 0, out: 0, total: 0, cost: 0 });
    const e = map.get(key)!;
    if (cname && !e.chatName) e.chatName = cname;
    e.count++; e.hit += h.cache_hit_tokens || 0; e.miss += h.cache_miss_tokens || 0; e.out += h.completion_tokens || 0; e.total += h.total_tokens || 0; e.cost += h.cost || 0;
  }
  const rows: ChatSummaryRow[] = Array.from(map.values()).map(e => {
    let display = e.chatName || '';
    if (!display) {
      if (e.chatId) display = e.chatId.length > 18 ? e.chatId.slice(0, 8) + '…' + e.chatId.slice(-4) : e.chatId;
      else display = '未分组/旧数据';
    }
    const totIn = e.hit + e.miss;
    const avgHitRate = totIn > 0 ? (e.hit / totIn * 100) : 0;
    return { chatId: e.chatId, chatName: e.chatName, displayName: display, count: e.count, hit: e.hit, miss: e.miss, out: e.out, total: e.total, cost: e.cost, avgTokens: e.count ? e.total / e.count : 0, avgHitRate };
  });
  rows.sort((a, b) => b.total - a.total);
  return rows;
}

export function computeStatsFour(filtered: any[]): { avgCost:number; avgTokens:number; avgDuration:number; avgRate:number; avgTtft:number; avgInputCost:number; avgInputTokens:number; avgOutputCost:number; avgOutputTokens:number; avgThinkTime:number; avgThinkTokens:number; avgHitRate:number; latestHitRate:number|null; maxOutput:number; maxInput:number; maxTotal:number; avgThinkRatio:number; truncationRate:number; rounds:number } {
  if (!filtered || !filtered.length) {
    return { avgCost:0, avgTokens:0, avgDuration:0, avgRate:0, avgTtft:0, avgInputCost:0, avgInputTokens:0, avgOutputCost:0, avgOutputTokens:0, avgThinkTime:0, avgThinkTokens:0, avgHitRate:0, latestHitRate:null, maxOutput:0, maxInput:0, maxTotal:0, avgThinkRatio:0, truncationRate:0, rounds:0 };
  }
  const rounds = filtered.length;
  // 中断/估算记录只贡献金额与 token 总额，不参与性能与命中率均值（口径同概览）
  const cacheFour = filtered.filter((h: any) => isReliableCacheSample(h));
  let costSum = 0, costCnt = 0, tokensSum = 0, tokensCnt = 0, durSum = 0, durCnt = 0, rateSum = 0, rateCnt = 0;
  let inputCostSum = 0, inputCostCnt = 0, inputTokensSum = 0, inputTokensCnt = 0, outputCostSum = 0, outputCostCnt = 0, outputTokensSum = 0, outputTokensCnt = 0;
  let ttftSum = 0, ttftCnt = 0;
  let thinkTimeSum = 0, thinkTokensSum = 0, thinkTimeCnt = 0, thinkTokensCnt = 0;
  let hitRateSum = 0, hitRateCnt = 0;
  let maxOutput = 0, maxInput = 0, maxTotal = 0;
  let sumThink = 0, sumOut = 0, truncCnt = 0;
  for (const h of filtered) {
    const cost = numberValue(h.cost); if (cost > 0) { costSum += cost; costCnt++; }
    const tokens = numberValue(h.total_tokens); if (tokens > 0) { tokensSum += tokens; tokensCnt++; }
    const perfOk = isReliablePerformanceSample(h);
    const duration = perfOk ? numberValue(h.duration) : 0; if (duration > 0) { durSum += duration; durCnt++; }
    const rate = perfOk ? numberValue(h.tokenRate) : 0; if (rate > 0) { rateSum += rate; rateCnt++; }
    const inputCost = numberValue(h.input_cost); if (inputCost > 0) { inputCostSum += inputCost; inputCostCnt++; }
    const inputTokens = numberValue(h.cache_hit_tokens) + numberValue(h.cache_miss_tokens); if (inputTokens > 0) { inputTokensSum += inputTokens; inputTokensCnt++; }
    const outputCost = numberValue(h.output_cost); if (outputCost > 0) { outputCostSum += outputCost; outputCostCnt++; }
    const outputTokens = numberValue(h.completion_tokens); if (outputTokens > 0) { outputTokensSum += outputTokens; outputTokensCnt++; }
    if (perfOk && (h.ttft || 0) > 0) { ttftSum += h.ttft; ttftCnt++; }
    if (perfOk && (h.thinkTime||0) > 0) { thinkTimeSum += h.thinkTime; thinkTimeCnt++; }
    if (perfOk && (h.thinkTokens||0) > 0) { thinkTokensSum += h.thinkTokens; thinkTokensCnt++; }
    if (isReliableCacheSample(h)) {
      const ch = h.cache_hit_tokens||0, cm = h.cache_miss_tokens||0, tot = ch+cm;
      if (tot>0) { hitRateSum += ch/tot*100; hitRateCnt++; }
    }
    const out = h.completion_tokens||0, inp = (h.cache_hit_tokens||0)+(h.cache_miss_tokens||0), totTok = h.total_tokens||0;
    if (out>maxOutput) maxOutput=out; if (inp>maxInput) maxInput=inp; if (totTok>maxTotal) maxTotal=totTok;
    sumThink += h.thinkTokens||0; sumOut += h.completion_tokens||0;
    if (isTruncatedOf(h)) truncCnt++;
  }
  return {
    avgCost: costCnt? costSum/costCnt : 0, avgTokens: tokensCnt? tokensSum/tokensCnt : 0, avgDuration: durCnt? durSum/durCnt/1000 : 0, avgRate: rateCnt? rateSum/rateCnt : 0, avgTtft: ttftCnt? ttftSum/ttftCnt/1000 : 0,
    avgInputCost: inputCostCnt? inputCostSum/inputCostCnt : 0, avgInputTokens: inputTokensCnt? inputTokensSum/inputTokensCnt : 0, avgOutputCost: outputCostCnt? outputCostSum/outputCostCnt : 0, avgOutputTokens: outputTokensCnt? outputTokensSum/outputTokensCnt : 0,
    avgThinkTime: thinkTimeCnt? thinkTimeSum/thinkTimeCnt/1000 : 0, avgThinkTokens: thinkTokensCnt? thinkTokensSum/thinkTokensCnt : 0,
    avgHitRate: hitRateCnt? hitRateSum/hitRateCnt : 0,
    latestHitRate: (()=>{ if (!cacheFour.length) return null; const latest=[...cacheFour].sort((a,b)=>b.timestamp-a.timestamp)[0]; const ch=latest.cache_hit_tokens||0, cm=latest.cache_miss_tokens||0, tot=ch+cm; return tot>0? ch/tot*100 : 0; })(),
    maxOutput, maxInput, maxTotal,
    avgThinkRatio: sumOut>0? sumThink/sumOut*100 : 0,
    truncationRate: truncCnt/rounds*100,
    rounds,
  };
}

export type WalletStats = {
  requests: number;
  tokens: number;
  cost: number;
};

export function computeWalletStats(walletId: string, history?: any[]): WalletStats {
  let requests = 0;
  let tokens = 0;
  let cost = 0;
  for (const entry of history || state.history || []) {
    if (entry.walletId !== walletId) continue;
    requests++;
    tokens += entry.total_tokens || 0;
    cost += entry.cost || 0;
  }
  return { requests, tokens, cost };
}

/** 全量历史有效缓存命中率；无样本时返回 null */
export function computeGlobalHitRate(history: any[]): number | null {
  return globalHitRate((history || []) as ForecastInputEntry[]);
}

/** 指定模型的有效缓存命中率；无样本时返回 null */
export function computeModelHitRate(history: any[], model: string): number | null {
  return modelHitRate((history || []) as ForecastInputEntry[], model);
}

/** 模型效率对比（按每 1k 输出成本升序，无价排最后） */
export function computeModelEfficiency(
  history: any[],
  options: ModelEfficiencyOptions = {},
): ModelEfficiencyRow[] {
  return aggregateModelEfficiency((history || []) as ForecastInputEntry[], options);
}
