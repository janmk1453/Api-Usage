/**
 * 旧版历史 → v2 分片库迁移。
 *
 * 安全约束：
 * - 只读旧热区（extensionSettings.api_usage_stat.history）与旧冷库（api_usage_stat_db/kv.cold_history），不删旧数据；
 * - 迁移前清空 v2 库的 records/stats（仅这两张表，不动 meta，也不碰旧库）；中断后重跑是幂等的；
 * - 校验条数与 20 条抽样，任何不一致都抛错，由 repository 回退 legacy 模式；
 * - 旧热区在成功后由调用方缩成最近 200 条镜像，旧冷库保留，降级旧版仍能读全量。
 */
import type { HistoryEntry } from '../types/save';
import { historyRecordKey } from '../utils/history-key';
import {
  clearAllRecords, countRecords, getRecord, HISTORY_BATCH_SIZE,
  putEntries, setMeta,
} from './history-store';
import type { HistoryStatsRow } from './history-store';
import { toStatsRow } from './history-stats';

export function fnv1a32(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/**
 * 稳定 id：优先 Agent Run（一次 Run 一条记录，必须幂等 upsert），其次 requestId，
 * 最后用「记录指纹 + 时间戳」的 FNV-1a 32 位散列。
 * 同一份旧数据重复迁移会得到同一个 id，便于校验与去重。
 */
export function makeHistoryId(entry: any): string {
  const agentRunId = String(entry?.agentRunId || '').trim();
  if (agentRunId) return 'a_' + agentRunId.slice(0, 120);
  const requestId = String(entry?.requestId || '').trim();
  if (requestId) return 'r_' + requestId.slice(0, 120);
  const ts = Number(entry?.timestamp) || 0;
  const key = historyRecordKey(entry || {});
  return 'h_' + ts + '_' + fnv1a32(key).toString(16).padStart(8, '0');
}

/** 给记录补 id；已有 id 时原样保留（导入数据可能自带） */
export function ensureHistoryId(entry: any, used?: Set<string>): string {
  let id = String(entry?.id || '').trim();
  if (!id) id = makeHistoryId(entry);
  if (used) {
    if (!used.has(id)) { used.add(id); return id; }
    let n = 2;
    while (used.has(id + '_' + n)) n += 1;
    id = id + '_' + n;
    used.add(id);
  }
  return id;
}

function yieldToMain(): Promise<void> {
  return new Promise((resolve) => {
    try { setTimeout(resolve, 0); } catch { resolve(); }
  });
}

export interface MigrationProgress { done: number; total: number; phase: 'dedupe' | 'write' | 'verify'; }

export interface MigrationResult {
  entries: HistoryEntry[];
  rows: HistoryStatsRow[];
  sourceCount: number;
  duplicated: number;
}

function isEntry(value: any): boolean {
  return !!value && typeof value === 'object' && !Array.isArray(value) && Number.isFinite(Number(value.timestamp));
}

/**
 * 把旧热区 + 旧冷库合并迁移到 v2。调用方必须确保 hot 已由 loadHot() 触发过旧多存档合并。
 * 抛错时 v2 库可能已有半批数据；下次启动会重新 clear 后重跑。
 */
export async function migrateLegacyToV2(
  hot: any[],
  cold: any[],
  options: { onProgress?: (progress: MigrationProgress) => void } = {},
): Promise<MigrationResult> {
  const source = [...(Array.isArray(hot) ? hot : []), ...(Array.isArray(cold) ? cold : [])].filter(isEntry);
  options.onProgress?.({ done: 0, total: source.length, phase: 'dedupe' });
  const seen = new Set<string>();
  const dedup: any[] = [];
  let duplicated = 0;
  for (const entry of source) {
    const key = historyRecordKey(entry);
    if (seen.has(key)) { duplicated += 1; continue; }
    seen.add(key);
    dedup.push(entry);
  }
  dedup.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));

  await clearAllRecords();

  const used = new Set<string>();
  const entries: HistoryEntry[] = [];
  const rows: HistoryStatsRow[] = [];
  for (let offset = 0; offset < dedup.length; offset += HISTORY_BATCH_SIZE) {
    const chunk = dedup.slice(offset, offset + HISTORY_BATCH_SIZE);
    const chunkEntries: HistoryEntry[] = [];
    const chunkRows: HistoryStatsRow[] = [];
    for (const sourceEntry of chunk) {
      const id = ensureHistoryId(sourceEntry, used);
      const entry = { ...sourceEntry, id } as HistoryEntry;
      chunkEntries.push(entry);
      chunkRows.push(toStatsRow(entry));
    }
    await putEntries(chunkEntries, chunkRows);
    entries.push(...chunkEntries);
    rows.push(...chunkRows);
    options.onProgress?.({ done: Math.min(offset + chunk.length, dedup.length), total: dedup.length, phase: 'write' });
    await yieldToMain();
  }

  options.onProgress?.({ done: dedup.length, total: dedup.length, phase: 'verify' });
  const storedCount = await countRecords();
  if (storedCount !== entries.length) {
    throw new Error(`历史迁移校验失败：应写入 ${entries.length} 条，实际 ${storedCount} 条`);
  }
  const sampleStep = Math.max(1, Math.floor(entries.length / 20));
  for (let i = 0; i < entries.length; i += sampleStep) {
    const expect = entries[i];
    const expectId = String(expect.id || '');
    const actual = await getRecord(expectId);
    if (!actual) throw new Error(`历史迁移校验失败：抽样记录 ${expectId} 不存在`);
    if (Number(actual.timestamp) !== Number(expect.timestamp)) {
      throw new Error(`历史迁移校验失败：抽样记录 ${expectId} 时间戳不一致`);
    }
    if (historyRecordKey(actual) !== historyRecordKey(expect)) {
      throw new Error(`历史迁移校验失败：抽样记录 ${expectId} 指纹不一致`);
    }
  }

  await setMeta({
    schemaVersion: 2,
    engine: 'idb',
    migratedAt: Date.now(),
    sourceCount: source.length,
    recordCount: entries.length,
  });

  return { entries, rows, sourceCount: source.length, duplicated };
}