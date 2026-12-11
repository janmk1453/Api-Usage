/**
 * 历史记录 v2 存储引擎（IndexedDB）。
 *
 * 设计目标：
 * - 冷热合并：所有历史记录都在 records 里，不再有「热区 MAX_HISTORY + 冷库单键整份 JSON」两层；
 * - 读写分离：完整记录写 records，统计/列表用的轻量投影写 stats；
 * - 分页友好：records 的 id 稳定，stats 带 timestamp/chatId/model/typeMask 索引；
 * - 旧库不碰：新库换名 api_usage_stat_db_v2，旧版扩展 open(DB, 1) 不会遇到 VersionError。
 *
 * 注意：IndexedDB 事务在事件循环空转后会自动提交，所以批量写必须在同一个同步段里发完所有请求；
 * 需要跨批处理时由调用方按批调用 putEntries。
 */
import type { HistoryEntry } from '../types/save';

export const HISTORY_DB_NAME = 'api_usage_stat_db_v2';
export const HISTORY_DB_VERSION = 1;
export const RECORDS_STORE = 'records';
export const STATS_STORE = 'stats';
export const META_STORE = 'meta';
export const HISTORY_SCHEMA_VERSION = 2;
export const HISTORY_BATCH_SIZE = 500;

/** 统计/列表用的轻量行：完整记录去掉大字段后的浅拷贝 */
export interface HistoryStatsRow {
  id: string;
  timestamp: number;
  requestTypeMask: number;
  [key: string]: any;
}

export interface HistoryMeta {
  key: string;
  schemaVersion: number;
  engine: 'idb' | 'legacy' | 'tauridb';
  migratedAt: number;
  sourceCount: number;
  recordCount: number;
  calcFingerprint?: string;
  endpointIdentityVersion?: number;
}

export const META_KEY = 'history_meta';

let dbPromise: Promise<IDBDatabase> | null = null;

export function isHistoryStoreAvailable(): boolean {
  try { return typeof indexedDB !== 'undefined' && !!indexedDB; } catch { return false; }
}

function openHistoryDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(HISTORY_DB_NAME, HISTORY_DB_VERSION);
      req.onupgradeneeded = (e: any) => {
        const db = e.target.result as IDBDatabase;
        if (!db.objectStoreNames.contains(RECORDS_STORE)) {
          const records = db.createObjectStore(RECORDS_STORE, { keyPath: 'id' });
          records.createIndex('timestamp', 'timestamp', { unique: false });
          records.createIndex('agentRunId', 'agentRunId', { unique: false });
        }
        if (!db.objectStoreNames.contains(STATS_STORE)) {
          const stats = db.createObjectStore(STATS_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = (e: any) => {
        const db = e.target.result as IDBDatabase;
        db.onversionchange = () => {
          try { db.close(); } catch {}
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = (e: any) => reject(e.target.error || new Error('打开历史库失败'));
      req.onblocked = () => reject(new Error('历史库被其他页面占用，请关闭其他酒馆标签页后重试'));
    } catch (err) { reject(err); }
  });
}

export function getDB(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = openHistoryDB().catch((error) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('历史库事务已中止'));
    tx.onerror = () => reject(tx.error || new Error('历史库事务失败'));
  });
}

function requestResult<T>(req: IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error || new Error('历史库请求失败'));
  });
}

export async function getMeta(): Promise<HistoryMeta | null> {
  const db = await getDB();
  const tx = db.transaction([META_STORE], 'readonly');
  const row = await requestResult<HistoryMeta | undefined>(tx.objectStore(META_STORE).get(META_KEY));
  await txDone(tx);
  return row && typeof row === 'object' ? row : null;
}

export async function setMeta(meta: Omit<HistoryMeta, 'key'>): Promise<void> {
  const db = await getDB();
  const tx = db.transaction([META_STORE], 'readwrite');
  tx.objectStore(META_STORE).put({ ...meta, key: META_KEY });
  await txDone(tx);
}

export async function patchMeta(patch: Partial<Omit<HistoryMeta, 'key'>>): Promise<void> {
  const current = await getMeta();
  const next: Omit<HistoryMeta, 'key'> = {
    schemaVersion: current?.schemaVersion ?? 0,
    engine: current?.engine ?? 'idb',
    migratedAt: current?.migratedAt ?? 0,
    sourceCount: current?.sourceCount ?? 0,
    recordCount: current?.recordCount ?? 0,
    ...current,
    ...patch,
  };
  await setMeta(next);
}

/** 同事务写入完整记录与统计行；entries 与 rows 必须一一对应，调用方负责分批。 */
export async function putEntries(entries: HistoryEntry[], rows: HistoryStatsRow[]): Promise<void> {
  if (!entries.length) return;
  const db = await getDB();
  const tx = db.transaction([RECORDS_STORE, STATS_STORE], 'readwrite');
  const recordStore = tx.objectStore(RECORDS_STORE);
  const statsStore = tx.objectStore(STATS_STORE);
  for (const entry of entries) recordStore.put(entry);
  for (const row of rows) statsStore.put(row);
  await txDone(tx);
}

export async function putStatsRows(rows: HistoryStatsRow[]): Promise<void> {
  if (!rows.length) return;
  const db = await getDB();
  const tx = db.transaction([STATS_STORE], 'readwrite');
  const store = tx.objectStore(STATS_STORE);
  for (const row of rows) store.put(row);
  await txDone(tx);
}

export async function putRecordsOnly(entries: HistoryEntry[]): Promise<void> {
  if (!entries.length) return;
  const db = await getDB();
  const tx = db.transaction([RECORDS_STORE], 'readwrite');
  const store = tx.objectStore(RECORDS_STORE);
  for (const entry of entries) store.put(entry);
  await txDone(tx);
}

export async function getRecord(id: string): Promise<HistoryEntry | null> {
  if (!id) return null;
  const db = await getDB();
  const tx = db.transaction([RECORDS_STORE], 'readonly');
  const row = await requestResult<HistoryEntry | undefined>(tx.objectStore(RECORDS_STORE).get(id));
  await txDone(tx);
  return row || null;
}

export async function getRecordsByIds(ids: string[]): Promise<HistoryEntry[]> {
  if (!ids.length) return [];
  const db = await getDB();
  const tx = db.transaction([RECORDS_STORE], 'readonly');
  const store = tx.objectStore(RECORDS_STORE);
  const out: HistoryEntry[] = [];
  for (const id of ids) {
    const row = await requestResult<HistoryEntry | undefined>(store.get(id));
    if (row) out.push(row);
  }
  await txDone(tx);
  return out;
}

export async function getRecordsByTimestamp(timestamp: number): Promise<HistoryEntry[]> {
  if (!Number.isFinite(timestamp)) return [];
  const db = await getDB();
  const tx = db.transaction([RECORDS_STORE], 'readonly');
  const req = tx.objectStore(RECORDS_STORE).index('timestamp').getAll(timestamp);
  const rows = await requestResult<HistoryEntry[]>(req);
  await txDone(tx);
  return (rows || []).filter(Boolean);
}

export async function getRecordsByAgentRunId(agentRunId: string): Promise<HistoryEntry[]> {
  const id = String(agentRunId || '').trim();
  if (!id) return [];
  const db = await getDB();
  const tx = db.transaction([RECORDS_STORE], 'readonly');
  const req = tx.objectStore(RECORDS_STORE).index('agentRunId').getAll(id);
  const rows = await requestResult<HistoryEntry[]>(req);
  await txDone(tx);
  return (rows || []).filter(Boolean);
 }

/** 最近 N 条完整记录（timestamp 倒序），用于热镜像与详情 */
export async function getRecentRecords(limit: number): Promise<HistoryEntry[]> {
  const safe = Math.max(1, Math.min(5000, Math.floor(limit) || 1));
  const db = await getDB();
  return new Promise<HistoryEntry[]>((resolve, reject) => {
    const out: HistoryEntry[] = [];
    let settled = false;
    const done = () => { if (!settled) { settled = true; resolve(out); } };
    try {
      const tx = db.transaction([RECORDS_STORE], 'readonly');
      const req = tx.objectStore(RECORDS_STORE).index('timestamp').openCursor(null, 'prev');
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor || out.length >= safe) { done(); return; }
        out.push(cursor.value as HistoryEntry);
        if (out.length >= safe) { done(); return; }
        try { cursor.continue(); } catch { done(); }
      };
      req.onerror = () => done();
      tx.onabort = () => done();
    } catch { done(); }
  });
}

export async function getAllStatsRows(): Promise<HistoryStatsRow[]> {
  const db = await getDB();
  const tx = db.transaction([STATS_STORE], 'readonly');
  const rows = await requestResult<HistoryStatsRow[]>(tx.objectStore(STATS_STORE).getAll());
  await txDone(tx);
  return (rows || []).filter(Boolean);
}

export async function readAllRecords(): Promise<HistoryEntry[]> {
  const db = await getDB();
  const tx = db.transaction([RECORDS_STORE], 'readonly');
  const rows = await requestResult<HistoryEntry[]>(tx.objectStore(RECORDS_STORE).getAll());
  await txDone(tx);
  return (rows || []).filter(Boolean);
}

/**
 * 按 timestamp 倒序分块遍历完整记录。
 * onBatch 必须是同步函数：IndexedDB 事务在 await 后可能已提交，不能在其中做异步写入。
 */
export async function iterateRecords(
  onBatch: (batch: HistoryEntry[]) => void,
  batchSize = 1000,
): Promise<number> {
  const safe = Math.max(1, Math.min(5000, Math.floor(batchSize) || 1000));
  const db = await getDB();
  return new Promise<number>((resolve) => {
    let total = 0;
    let batch: HistoryEntry[] = [];
    let settled = false;
    const flush = () => { if (batch.length) { const copy = batch; batch = []; try { onBatch(copy); } catch {} total += copy.length; } };
    const done = () => { flush(); if (!settled) { settled = true; resolve(total); } };
    try {
      const tx = db.transaction([RECORDS_STORE], 'readonly');
      const req = tx.objectStore(RECORDS_STORE).index('timestamp').openCursor(null, 'prev');
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) { done(); return; }
        batch.push(cursor.value as HistoryEntry);
        if (batch.length >= safe) flush();
        try { cursor.continue(); } catch { done(); }
      };
      req.onerror = () => done();
      tx.onabort = () => done();
    } catch { done(); }
  });
}

export async function countRecords(): Promise<number> {
  const db = await getDB();
  const tx = db.transaction([RECORDS_STORE], 'readonly');
  const count = await requestResult<number>(tx.objectStore(RECORDS_STORE).count());
  await txDone(tx);
  return Number(count) || 0;
}

export async function deleteByIds(ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  const db = await getDB();
  let deleted = 0;
  for (let offset = 0; offset < ids.length; offset += HISTORY_BATCH_SIZE) {
    const chunk = ids.slice(offset, offset + HISTORY_BATCH_SIZE);
    const tx = db.transaction([RECORDS_STORE, STATS_STORE], 'readwrite');
    const records = tx.objectStore(RECORDS_STORE);
    const stats = tx.objectStore(STATS_STORE);
    for (const id of chunk) { records.delete(id); stats.delete(id); }
    await txDone(tx);
    deleted += chunk.length;
  }
  return deleted;
}

/** 只清 records/stats，不动 meta（迁移中断重跑、全量替换用） */
export async function clearAllRecords(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction([RECORDS_STORE, STATS_STORE], 'readwrite');
  tx.objectStore(RECORDS_STORE).clear();
  tx.objectStore(STATS_STORE).clear();
  await txDone(tx);
}

export async function closeHistoryDB(): Promise<void> {
  const pending = dbPromise;
  dbPromise = null;
  if (!pending) return;
  try { const db = await pending; db.close(); } catch {}
}
