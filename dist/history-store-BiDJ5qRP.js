//#region src/data/history-store.ts
var HISTORY_DB_NAME = "api_usage_stat_db_v2";
var RECORDS_STORE = "records";
var STATS_STORE = "stats";
var META_STORE = "meta";
var META_KEY = "history_meta";
var dbPromise = null;
function isHistoryStoreAvailable() {
	try {
		return typeof indexedDB !== "undefined" && !!indexedDB;
	} catch {
		return false;
	}
}
function openHistoryDB() {
	return new Promise((resolve, reject) => {
		try {
			const req = indexedDB.open(HISTORY_DB_NAME, 1);
			req.onupgradeneeded = (e) => {
				const db = e.target.result;
				if (!db.objectStoreNames.contains("records")) {
					const records = db.createObjectStore(RECORDS_STORE, { keyPath: "id" });
					records.createIndex("timestamp", "timestamp", { unique: false });
					records.createIndex("agentRunId", "agentRunId", { unique: false });
				}
				if (!db.objectStoreNames.contains("stats")) db.createObjectStore(STATS_STORE, { keyPath: "id" });
				if (!db.objectStoreNames.contains("meta")) db.createObjectStore(META_STORE, { keyPath: "key" });
			};
			req.onsuccess = (e) => {
				const db = e.target.result;
				db.onversionchange = () => {
					try {
						db.close();
					} catch {}
					dbPromise = null;
				};
				resolve(db);
			};
			req.onerror = (e) => reject(e.target.error || /* @__PURE__ */ new Error("打开历史库失败"));
			req.onblocked = () => reject(/* @__PURE__ */ new Error("历史库被其他页面占用，请关闭其他酒馆标签页后重试"));
		} catch (err) {
			reject(err);
		}
	});
}
function getDB() {
	if (!dbPromise) dbPromise = openHistoryDB().catch((error) => {
		dbPromise = null;
		throw error;
	});
	return dbPromise;
}
function txDone(tx) {
	return new Promise((resolve, reject) => {
		tx.oncomplete = () => resolve();
		tx.onabort = () => reject(tx.error || /* @__PURE__ */ new Error("历史库事务已中止"));
		tx.onerror = () => reject(tx.error || /* @__PURE__ */ new Error("历史库事务失败"));
	});
}
function requestResult(req) {
	return new Promise((resolve, reject) => {
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error || /* @__PURE__ */ new Error("历史库请求失败"));
	});
}
async function getMeta() {
	const tx = (await getDB()).transaction([META_STORE], "readonly");
	const row = await requestResult(tx.objectStore(META_STORE).get(META_KEY));
	await txDone(tx);
	return row && typeof row === "object" ? row : null;
}
async function setMeta(meta) {
	const tx = (await getDB()).transaction([META_STORE], "readwrite");
	tx.objectStore(META_STORE).put({
		...meta,
		key: META_KEY
	});
	await txDone(tx);
}
/** 同事务写入完整记录与统计行；entries 与 rows 必须一一对应，调用方负责分批。 */
async function putEntries(entries, rows) {
	if (!entries.length) return;
	const tx = (await getDB()).transaction([RECORDS_STORE, STATS_STORE], "readwrite");
	const recordStore = tx.objectStore(RECORDS_STORE);
	const statsStore = tx.objectStore(STATS_STORE);
	for (const entry of entries) recordStore.put(entry);
	for (const row of rows) statsStore.put(row);
	await txDone(tx);
}
async function getRecord(id) {
	if (!id) return null;
	const tx = (await getDB()).transaction([RECORDS_STORE], "readonly");
	const row = await requestResult(tx.objectStore(RECORDS_STORE).get(id));
	await txDone(tx);
	return row || null;
}
async function getRecordsByIds(ids) {
	if (!ids.length) return [];
	const tx = (await getDB()).transaction([RECORDS_STORE], "readonly");
	const store = tx.objectStore(RECORDS_STORE);
	const out = [];
	for (const id of ids) {
		const row = await requestResult(store.get(id));
		if (row) out.push(row);
	}
	await txDone(tx);
	return out;
}
async function getRecordsByTimestamp(timestamp) {
	if (!Number.isFinite(timestamp)) return [];
	const tx = (await getDB()).transaction([RECORDS_STORE], "readonly");
	const rows = await requestResult(tx.objectStore(RECORDS_STORE).index("timestamp").getAll(timestamp));
	await txDone(tx);
	return (rows || []).filter(Boolean);
}
async function getRecordsByAgentRunId(agentRunId) {
	const id = String(agentRunId || "").trim();
	if (!id) return [];
	const tx = (await getDB()).transaction([RECORDS_STORE], "readonly");
	const rows = await requestResult(tx.objectStore(RECORDS_STORE).index("agentRunId").getAll(id));
	await txDone(tx);
	return (rows || []).filter(Boolean);
}
/** 最近 N 条完整记录（timestamp 倒序），用于热镜像与详情 */
async function getRecentRecords(limit) {
	const safe = Math.max(1, Math.min(5e3, Math.floor(limit) || 1));
	const db = await getDB();
	return new Promise((resolve, reject) => {
		const out = [];
		let settled = false;
		const done = () => {
			if (!settled) {
				settled = true;
				resolve(out);
			}
		};
		try {
			const tx = db.transaction([RECORDS_STORE], "readonly");
			const req = tx.objectStore(RECORDS_STORE).index("timestamp").openCursor(null, "prev");
			req.onsuccess = () => {
				const cursor = req.result;
				if (!cursor || out.length >= safe) {
					done();
					return;
				}
				out.push(cursor.value);
				if (out.length >= safe) {
					done();
					return;
				}
				try {
					cursor.continue();
				} catch {
					done();
				}
			};
			req.onerror = () => done();
			tx.onabort = () => done();
		} catch {
			done();
		}
	});
}
async function getAllStatsRows() {
	const tx = (await getDB()).transaction([STATS_STORE], "readonly");
	const rows = await requestResult(tx.objectStore(STATS_STORE).getAll());
	await txDone(tx);
	return (rows || []).filter(Boolean);
}
async function readAllRecords() {
	const tx = (await getDB()).transaction([RECORDS_STORE], "readonly");
	const rows = await requestResult(tx.objectStore(RECORDS_STORE).getAll());
	await txDone(tx);
	return (rows || []).filter(Boolean);
}
async function countRecords() {
	const tx = (await getDB()).transaction([RECORDS_STORE], "readonly");
	const count = await requestResult(tx.objectStore(RECORDS_STORE).count());
	await txDone(tx);
	return Number(count) || 0;
}
async function deleteByIds(ids) {
	if (!ids.length) return 0;
	const db = await getDB();
	let deleted = 0;
	for (let offset = 0; offset < ids.length; offset += 500) {
		const chunk = ids.slice(offset, offset + 500);
		const tx = db.transaction([RECORDS_STORE, STATS_STORE], "readwrite");
		const records = tx.objectStore(RECORDS_STORE);
		const stats = tx.objectStore(STATS_STORE);
		for (const id of chunk) {
			records.delete(id);
			stats.delete(id);
		}
		await txDone(tx);
		deleted += chunk.length;
	}
	return deleted;
}
/** 只清 records/stats，不动 meta（迁移中断重跑、全量替换用） */
async function clearAllRecords() {
	const tx = (await getDB()).transaction([RECORDS_STORE, STATS_STORE], "readwrite");
	tx.objectStore(RECORDS_STORE).clear();
	tx.objectStore(STATS_STORE).clear();
	await txDone(tx);
}
async function closeHistoryDB() {
	const pending = dbPromise;
	dbPromise = null;
	if (!pending) return;
	try {
		(await pending).close();
	} catch {}
}
//#endregion
export { readAllRecords as _, closeHistoryDB as a, getAllStatsRows as c, getRecord as d, getRecordsByAgentRunId as f, putEntries as g, isHistoryStoreAvailable as h, clearAllRecords as i, getMeta as l, getRecordsByTimestamp as m, RECORDS_STORE as n, countRecords as o, getRecordsByIds as p, STATS_STORE as r, deleteByIds as s, HISTORY_DB_NAME as t, getRecentRecords as u, setMeta as v };
