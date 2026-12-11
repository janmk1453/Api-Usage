/**
 * 历史统计投影与内存查询。
 *
 * 完整记录（含 messages/fullRequest/fullResponse/raw_usage）只在详情与导出时读取；
 * 列表、统计、概览、预测、钱包、对话管理统一使用这里的轻量行，避免把 10 万条大对象塞进内存。
 */
import { isDeepSeekOfficialModel } from '../services/pricing';
import { matchesRequestType, requestTypeKeysOf } from './sample-quality';
import type { HistoryStatsRow } from './history-store';

/** 不进入统计投影的大字段：它们只服务详情抽屉与导出 */
export const STATS_HEAVY_KEYS = ['messages', 'fullRequest', 'fullResponse', 'raw_usage'] as const;

const REQUEST_TYPE_BITS: Record<string, number> = {
  conversation: 1,
  extension: 2,
  script: 4,
  interrupted: 8,
  estimated: 16,
  agent: 32,
};

/** 把请求类型键压成位掩码，方便未来在 stats 索引上做粗筛；判定仍以 requestTypeKeysOf 为唯一口径 */
export function requestTypeMaskOf(entry: any): number {
  let mask = 0;
  for (const key of requestTypeKeysOf(entry || {})) mask |= REQUEST_TYPE_BITS[key] || 0;
  return mask;
}

/** 生成轻量统计行：浅拷贝去掉大字段，保留所有统计/筛选/列表要用的字段 */
export function toStatsRow(entry: any): HistoryStatsRow {
  const row: any = { id: String(entry?.id || ''), timestamp: Number(entry?.timestamp) || 0 };
  if (entry && typeof entry === 'object') {
    for (const key of Object.keys(entry)) {
      if (key === 'id' || key === 'timestamp') continue;
      if ((STATS_HEAVY_KEYS as readonly string[]).includes(key)) continue;
      row[key] = entry[key];
    }
  }
  row.requestTypeMask = requestTypeMaskOf(row);
  return row as HistoryStatsRow;
}

export interface HistoryAggregate {
  total_tokens: number;
  total_cost: number;
  input_tokens: number;
  output_tokens: number;
  cache_hit_tokens: number;
  cache_miss_tokens: number;
  input_cost: number;
  output_cost: number;
  rounds: number;
}

/** 与 repository.aggregateHistory 同口径：由全量轻量行累加 */
export function aggregateStatsRows(rows: HistoryStatsRow[]): HistoryAggregate {
  const result: HistoryAggregate = {
    total_tokens: 0, total_cost: 0, input_tokens: 0, output_tokens: 0,
    cache_hit_tokens: 0, cache_miss_tokens: 0, input_cost: 0, output_cost: 0, rounds: 0,
  };
  for (const entry of rows || []) {
    result.total_tokens += Number(entry?.total_tokens) || 0;
    result.total_cost += Number(entry?.cost) || 0;
    result.cache_hit_tokens += Number(entry?.cache_hit_tokens) || 0;
    result.cache_miss_tokens += Number(entry?.cache_miss_tokens) || 0;
    result.input_tokens += (Number(entry?.cache_hit_tokens) || 0) + (Number(entry?.cache_miss_tokens) || 0);
    result.output_tokens += Number(entry?.completion_tokens) || 0;
    result.input_cost += Number(entry?.input_cost) || 0;
    result.output_cost += Number(entry?.output_cost) || 0;
    if (isDeepSeekOfficialModel(entry?.model)) result.rounds += 1;
  }
  return result;
}

export interface HistoryQueryFilter {
  start?: string;
  end?: string;
  model?: string;
  chat?: string;
  endpoint?: string;
  credential?: string;
  requestType?: string;
  keyword?: string;
}

function localDay(ts: number): string {
  const d = new Date(Number(ts) || 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function filterStatsRows(rows: HistoryStatsRow[], filter: HistoryQueryFilter = {}): HistoryStatsRow[] {
  const start = filter.start || '';
  const end = filter.end || '';
  const model = String(filter.model || '').trim();
  const chat = String(filter.chat || '').trim();
  const endpoint = String(filter.endpoint || '').trim();
  const credential = String(filter.credential || '').trim();
  const requestType = String(filter.requestType || '').trim();
  const keyword = String(filter.keyword || '').trim().toLowerCase();
  return (rows || []).filter((entry) => {
    if (!entry) return false;
    if (start || end) {
      const day = localDay(entry.timestamp);
      if (start && day < start) return false;
      if (end && day > end) return false;
    }
    if (model && String(entry.model || '') !== model) return false;
    if (chat) {
      const chatId = String(entry.chatId || '');
      const chatName = String(entry.chatName || '');
      if (chatId !== chat && chatName !== chat) return false;
    }
    if (endpoint && String(entry.endpointId || '') !== endpoint) return false;
    if (credential && String(entry.credentialId || '') !== credential) return false;
    if (requestType && requestType !== '__all__' && !matchesRequestType(entry, requestType)) return false;
    if (keyword) {
      const haystack = [entry.model, entry.chatName, entry.endpointLabel, entry.credentialLabel]
        .map((v) => String(v || '').toLowerCase()).join('\n');
      if (!haystack.includes(keyword)) return false;
    }
    return true;
  });
}

export type HistorySortKey = 'timestamp' | 'cost' | 'total_tokens' | 'duration' | 'tokenRate';

export function sortStatsRows(rows: HistoryStatsRow[], key: HistorySortKey = 'timestamp', desc = true): HistoryStatsRow[] {
  const list = (rows || []).slice();
  const dir = desc ? -1 : 1;
  list.sort((a, b) => {
    const av = Number((a as any)?.[key]) || 0;
    const bv = Number((b as any)?.[key]) || 0;
    if (av === bv) return (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0);
    return (av - bv) * dir;
  });
  return list;
}

export interface FacetItem { value: string; label: string; count: number; }

/** 从全量轻量行聚合某个维度（model/chat/endpoint/credential），供筛选下拉使用 */
export function facetValues(rows: HistoryStatsRow[], kind: 'model' | 'chat' | 'endpoint' | 'credential'): FacetItem[] {
  const map = new Map<string, FacetItem>();
  for (const row of rows || []) {
    let value = '';
    let label = '';
    if (kind === 'model') { value = String(row.model || ''); label = value; }
    else if (kind === 'chat') { value = String(row.chatId || ''); label = String(row.chatName || value); }
    else if (kind === 'endpoint') { value = String(row.endpointId || ''); label = String(row.endpointLabel || value); }
    else { value = String(row.credentialId || ''); label = String(row.credentialLabel || value); }
    if (!value) continue;
    const hit = map.get(value);
    if (hit) hit.count += 1;
    else map.set(value, { value, label: label || value, count: 1 });
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}