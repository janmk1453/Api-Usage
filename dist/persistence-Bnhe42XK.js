import { pn as __exportAll } from "./graphic-BAx7jeh4.js";
import { t as log } from "./logger-8RGXnvfI.js";
//#region src/constants/pricing.ts
var FLASH_PRICE_CUTOFF = (/* @__PURE__ */ new Date("2026-09-10T12:00:00+08:00")).getTime();
var FLASH_OLD_PRICING = {
	offpeak: {
		hit: .05,
		miss: 1.5,
		output: 4.5
	},
	peak: {
		hit: .1,
		miss: 3,
		output: 9
	}
};
var V4_PRO_PRICING = {
	offpeak: {
		hit: .15,
		miss: 4.5,
		output: 13.5
	},
	peak: {
		hit: .3,
		miss: 9,
		output: 27
	}
};
var V41_FLASH_PRICING = {
	offpeak: {
		hit: .02,
		miss: 1,
		output: 4
	},
	peak: {
		hit: .04,
		miss: 2,
		output: 8
	}
};
/** 未配置或无法识别模型时的上下文参考兜底（1M token） */
var DEFAULT_CONTEXT_LIMIT = 1e6;
/** 旧版 DeepSeek 自动推断的上下文上限，仅用于一次性迁移到 1M */
var LEGACY_DEEPSEEK_CONTEXT_LIMIT = 128e3;
var PRICING = {
	"deepseek-v4-flash": {
		usePeakPricing: true,
		offpeak: { ...V41_FLASH_PRICING.offpeak },
		peak: { ...V41_FLASH_PRICING.peak }
	},
	"deepseek-flash": {
		usePeakPricing: true,
		offpeak: { ...V41_FLASH_PRICING.offpeak },
		peak: { ...V41_FLASH_PRICING.peak }
	},
	"deepseek-v4-pro": {
		usePeakPricing: true,
		offpeak: { ...V4_PRO_PRICING.offpeak },
		peak: { ...V4_PRO_PRICING.peak }
	},
	"deepseek-v4-flash-vision-exp": {
		usePeakPricing: true,
		offpeak: {
			hit: .05,
			miss: 1.5,
			output: 4.5
		},
		peak: {
			hit: .1,
			miss: 3,
			output: 9
		}
	}
};
var DEFAULT_PEAK_HOURS = [{
	start: "09:00",
	end: "12:00"
}, {
	start: "14:00",
	end: "18:00"
}];
var PRICE_HISTORY = {
	"deepseek-v4-flash": [{
		since: 0,
		offpeak: { ...FLASH_OLD_PRICING.offpeak },
		peak: { ...FLASH_OLD_PRICING.peak },
		usePeakPricing: true,
		label: "2026-09-10 12:00 前旧价"
	}, {
		since: FLASH_PRICE_CUTOFF,
		offpeak: { ...PRICING["deepseek-v4-flash"].offpeak },
		peak: { ...PRICING["deepseek-v4-flash"].peak },
		usePeakPricing: true,
		label: "2026-09-10 12:00 起新价"
	}],
	"deepseek-flash": [{
		since: 0,
		offpeak: { ...PRICING["deepseek-flash"].offpeak },
		peak: { ...PRICING["deepseek-flash"].peak },
		usePeakPricing: true,
		label: "V4.1 Flash：空闲 0.02/1/4，高峰 2×"
	}],
	"deepseek-v4-pro": [{
		since: 0,
		offpeak: { ...V4_PRO_PRICING.offpeak },
		peak: { ...V4_PRO_PRICING.peak },
		usePeakPricing: true,
		label: "V4 Pro 持续定价：空闲 0.15/4.5/13.5，高峰 2×"
	}],
	"deepseek-v4-flash-vision-exp": [{
		since: 0,
		offpeak: { ...PRICING["deepseek-v4-flash-vision-exp"].offpeak },
		peak: { ...PRICING["deepseek-v4-flash-vision-exp"].peak },
		usePeakPricing: true
	}]
};
var HIDDEN_PRICING_MODELS = [
	"deepseek-v4-flash",
	"deepseek-v4-flash-vision-exp",
	"deepseek-v4.1-flash"
];
var MAX_HISTORY = 2e3;
var STORAGE_KEYS = {
	KEY: "ds_api_key",
	BALANCE: "ds_balance_data",
	SAVES: "ds_saves",
	CURRENT_SAVE: "ds_current_save",
	SETTINGS: "ds_settings",
	MESSAGE_COUNT: "ds_message_count",
	CUSTOM_BALANCE: "ds_custom_balance",
	LAST_VERSION: "ds_last_version",
	SYNC_META: "ds_sync_meta",
	WEBDAV_PASS: "ds_webdav_pass",
	PEAK_DOT_POS: "ds_peak_dot_pos"
};
var WEBDAV_SYNC_FILE = "DeepSeekStatSync.json";
var PRICING_SYNC_SOURCE = "https://models.dev/api.json";
var PRICING_SYNC_FALLBACK = "https://raw.githubusercontent.com/anomalyco/opencode/main/models.json";
var DEFAULT_EXCHANGE_RATE = 7.2;
var EXCHANGE_RATE_FETCH_INTERVAL = 864e5;
//#endregion
//#region src/utils/history-key.ts
/**
* 历史记录去重键：兼容旧记录缺少钱包字段的情况。
* 优先使用 endpointId，钱包记录与迁移前记录才能保持同一身份。
* 有 requestId 时再追加一项：同毫秒、同模型、同 token 的两条真实请求靠它区分。
*/
function historyRecordKey(entry) {
	const agentRunId = typeof entry?.agentRunId === "string" ? entry.agentRunId.trim() : "";
	if (agentRunId) return JSON.stringify(["agent", agentRunId]);
	const parts = [
		Number(entry?.timestamp) || 0,
		String(entry?.model || ""),
		Number(entry?.total_tokens) || 0,
		Number(entry?.cache_hit_tokens) || 0,
		Number(entry?.cache_miss_tokens) || 0,
		Number(entry?.completion_tokens) || 0,
		String(entry?.endpointId || entry?.walletId || ""),
		String(entry?.credentialId || "")
	];
	const requestId = typeof entry?.requestId === "string" ? entry.requestId.trim() : "";
	if (requestId) parts.push(requestId);
	return JSON.stringify(parts);
}
//#endregion
//#region src/store/persistence.ts
/**
* 两层存储：extensionSettings(热，最近 MAX_HISTORY 条) + IndexedDB 单键 cold_history(冷，整份 JSON)
* + 旧 LS/TavernHelper 迁移
* 已废弃多存档，迁移时将所有旧 saves 合并为单一历史
*/
var persistence_exports = /* @__PURE__ */ __exportAll({
	DB_NAME: () => DB_NAME,
	HOT_KEEP: () => 50,
	MODULE_NAME: () => MODULE_NAME,
	appendHistoryCold: () => appendHistoryCold,
	blockPersistentWrites: () => blockPersistentWrites,
	clearColdReadFailure: () => clearColdReadFailure,
	clearHistoryCold: () => clearHistoryCold,
	closeDB: () => closeDB,
	deleteMigrationBackups: () => deleteMigrationBackups,
	flushSaveHot: () => flushSaveHot,
	getAllHistory: () => getAllHistory,
	getColdReadFailure: () => getColdReadFailure,
	getExtensionSettings: () => getExtensionSettings,
	isMigrationBackupKey: () => isMigrationBackupKey,
	listMigrationBackupKeys: () => listMigrationBackupKeys,
	loadHistoryCold: () => loadHistoryCold,
	loadHot: () => loadHot,
	migrateIfNeeded: () => migrateIfNeeded,
	saveExtensionSettings: () => saveExtensionSettings,
	saveHistoryCold: () => saveHistoryCold,
	saveHot: () => saveHot
});
var MODULE = "api_usage_stat";
var MODULE_NAME = MODULE;
var DB_NAME = "api_usage_stat_db";
var STORE_NAME = "kv";
var dbPromise = null;
function openDB() {
	return new Promise((resolve, reject) => {
		try {
			const req = indexedDB.open(DB_NAME, 1);
			req.onupgradeneeded = (e) => {
				const db = e.target.result;
				if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
			};
			req.onsuccess = (e) => {
				const db = e.target.result;
				db.onversionchange = () => {
					try {
						db.close();
					} catch {}
					if (dbPromise) dbPromise = null;
				};
				resolve(db);
			};
			req.onerror = (e) => reject(e.target.error);
		} catch (err) {
			reject(err);
		}
	});
}
function getDB() {
	if (!dbPromise) dbPromise = openDB().catch((error) => {
		dbPromise = null;
		throw error;
	});
	return dbPromise;
}
async function dbGet(key) {
	try {
		const db = await getDB();
		return await new Promise((res, rej) => {
			const r = db.transaction([STORE_NAME], "readonly").objectStore(STORE_NAME).get(key);
			r.onsuccess = (e) => res(e.target.result ?? null);
			r.onerror = (e) => rej(e.target.error);
		});
	} catch (dbError) {
		try {
			const fallback = localStorage.getItem("aus_" + key);
			if (fallback != null) return fallback;
		} catch {}
		log.warn("IndexedDB 读取失败且无本地降级数据", dbError);
		throw dbError;
	}
}
async function dbSet(key, value) {
	try {
		const db = await getDB();
		await new Promise((res, rej) => {
			const tx = db.transaction([STORE_NAME], "readwrite");
			const r = tx.objectStore(STORE_NAME).put(value, key);
			tx.oncomplete = () => res();
			tx.onabort = () => rej(tx.error || r.error);
			tx.onerror = () => rej(tx.error || r.error);
			r.onerror = (e) => rej(e.target.error);
		});
		try {
			localStorage.removeItem("aus_" + key);
		} catch {}
	} catch (dbError) {
		try {
			localStorage.setItem("aus_" + key, value);
		} catch (storageError) {
			log.error("持久化写入失败", key, dbError, storageError);
			throw storageError;
		}
	}
}
async function dbDelete(key) {
	try {
		const db = await getDB();
		await new Promise((res, rej) => {
			const tx = db.transaction([STORE_NAME], "readwrite");
			const r = tx.objectStore(STORE_NAME).delete(key);
			tx.oncomplete = () => res();
			tx.onabort = () => rej(tx.error || r.error);
			tx.onerror = () => rej(tx.error || r.error);
			r.onerror = (e) => rej(e.target.error);
		});
		try {
			localStorage.removeItem("aus_" + key);
		} catch {}
	} catch (dbError) {
		try {
			localStorage.removeItem("aus_" + key);
		} catch {}
		log.warn("IndexedDB 删除失败，已尝试清理本地降级存储", dbError);
	}
}
/**
* 旧版迁移备份的键名白名单。
* 迁移时写入的键固定为 "migration_backup_" + 毫秒时间戳（见 migrateIfNeeded）。
* 清理逻辑一律先过这道正则：只认这一种形态，冷历史（cold_history）、
* 冷存档（cold_<name>）以及任何未知键都不会被匹配，杜绝误删。
*/
var MIGRATION_BACKUP_KEY_RE = /^migration_backup_\d+$/;
/** 是否为旧版迁移备份键（纯函数，供清理与统计共用） */
function isMigrationBackupKey(key) {
	return typeof key === "string" && MIGRATION_BACKUP_KEY_RE.test(key);
}
/**
* 列出可清理的旧版迁移备份键（只读扫描，不动任何数据）。
* 额外要求值为字符串：dbSet 只写字符串，类型不符说明是异常数据，交由人工处理。
*/
async function listMigrationBackupKeys() {
	try {
		const db = await getDB();
		if (!db.objectStoreNames.contains(STORE_NAME)) return [];
		return await new Promise((resolve) => {
			const keys = [];
			let settled = false;
			const done = () => {
				if (!settled) {
					settled = true;
					resolve(keys);
				}
			};
			try {
				const tx = db.transaction([STORE_NAME], "readonly");
				const req = tx.objectStore(STORE_NAME).openCursor();
				req.onsuccess = (e) => {
					const cur = e.target.result;
					if (!cur) {
						done();
						return;
					}
					const key = String(cur.key);
					if (isMigrationBackupKey(key) && typeof cur.value === "string") keys.push(key);
					try {
						cur.continue();
					} catch {
						done();
					}
				};
				req.onerror = () => done();
				tx.onabort = () => done();
			} catch {
				done();
			}
			setTimeout(done, 800);
		});
	} catch {
		return [];
	}
}
/**
* 清理旧版迁移备份（升级前的数据快照）。
*
* 安全约束（缺一不可）：
*  1. 键名必须完全匹配 migration_backup_<数字>，逐条二次校验，白名单外一律跳过；
*  2. 只删值为字符串的条目（见 listMigrationBackupKeys），异常数据不动；
*  3. 只按已知键名逐条 dbDelete，绝不使用 clear()/deleteDatabase()；
*  4. 删除后再扫描一次确认，返回真实删除数与剩余数，不虚报；
*  5. 同时清掉 localStorage 降级副本 aus_migration_backup_*（同一份数据的兜底副本），
*     且只认 aus_ + 合法键名，不触碰 aus_cold*（那是冷历史降级副本，仍在用）。
*/
async function deleteMigrationBackups() {
	const skipped = [];
	let targets = [];
	try {
		targets = (await listMigrationBackupKeys()).filter((key) => isMigrationBackupKey(key));
	} catch {
		return {
			deleted: 0,
			remaining: 0,
			skipped
		};
	}
	for (const key of targets) {
		if (!isMigrationBackupKey(key)) {
			skipped.push(key);
			continue;
		}
		try {
			await dbDelete(key);
			try {
				localStorage.removeItem("aus_" + key);
			} catch {}
		} catch {
			skipped.push(key);
		}
	}
	try {
		const ls = globalThis?.localStorage;
		if (ls && typeof ls.removeItem === "function") {
			const doomed = [];
			for (let i = 0; i < ls.length; i++) {
				const raw = ls.key(i);
				if (!raw || !raw.startsWith("aus_")) continue;
				if (isMigrationBackupKey(raw.slice(4))) doomed.push(raw);
			}
			for (const raw of doomed) try {
				ls.removeItem(raw);
			} catch {}
		}
	} catch {}
	let remaining = 0;
	try {
		remaining = (await listMigrationBackupKeys()).length;
	} catch {}
	return {
		deleted: Math.max(0, targets.length - Math.min(targets.length, remaining)),
		remaining,
		skipped
	};
}
function loadLegacy(key) {
	try {
		const gv = globalThis.getAllVariables;
		if (typeof gv === "function") {
			const v = gv();
			if (v && v[key] != null) return v[key];
		}
	} catch {}
	try {
		return localStorage.getItem("ds_" + key) ?? localStorage.getItem(key);
	} catch {
		return null;
	}
}
/**
* 写盘闸门：数据已被清除时置位，避免 300ms 延迟保存（防抖）把设置又写回 settings.json。
* 只在卸载清理（onClean 钩子）里打开，正常使用期间始终为 false。
*/
var writesBlocked = false;
function blockPersistentWrites(blocked = true) {
	writesBlocked = blocked;
}
function getExtensionSettings() {
	try {
		return globalThis.SillyTavern?.getContext?.().extensionSettings?.[MODULE] ?? null;
	} catch {
		return null;
	}
}
function saveExtensionSettings(data) {
	if (writesBlocked) return;
	try {
		const ctx = globalThis.SillyTavern?.getContext?.();
		if (!ctx) return;
		ctx.extensionSettings[MODULE] = data;
		ctx.saveSettingsDebounced?.();
	} catch {}
}
var saveTimer = null;
var pendingPatch = null;
function saveHot(patch) {
	if (writesBlocked) return;
	pendingPatch = {
		...pendingPatch || {},
		...patch
	};
	if (saveTimer) clearTimeout(saveTimer);
	saveTimer = setTimeout(() => {
		saveTimer = null;
		const merged = {
			...getExtensionSettings() || {},
			...pendingPatch || {},
			_updated: Date.now()
		};
		pendingPatch = null;
		saveExtensionSettings(merged);
	}, 300);
}
/** 关闭 IndexedDB 连接：删库（清理扩展数据）前必须先断开，否则 deleteDatabase 会被 blocked */
async function closeDB() {
	const pending = dbPromise;
	dbPromise = null;
	if (!pending) return;
	try {
		(await pending).close();
	} catch {}
}
function flushSaveHot() {
	if (!saveTimer && !pendingPatch) return;
	if (saveTimer) {
		try {
			clearTimeout(saveTimer);
		} catch {}
		saveTimer = null;
	}
	if (pendingPatch) {
		const patch = pendingPatch;
		pendingPatch = null;
		saveExtensionSettings({
			...getExtensionSettings() || {},
			...patch,
			_updated: Date.now()
		});
	}
}
async function migrateIfNeeded() {
	const cur = getExtensionSettings();
	if (cur && cur._migrated) {
		if (cur.saves && !cur.history) try {
			let allHistory = [];
			let agg = {
				total_tokens: 0,
				total_cost: 0,
				input_tokens: 0,
				output_tokens: 0,
				cache_hit_tokens: 0,
				cache_miss_tokens: 0,
				input_cost: 0,
				output_cost: 0,
				rounds: 0,
				startTime: Date.now()
			};
			let earliest = Date.now();
			for (const s of Object.values(cur.saves)) {
				const h = s.history || [];
				allHistory = allHistory.concat(h);
				agg.total_tokens += s.total_tokens || 0;
				agg.total_cost += s.total_cost || 0;
				agg.input_tokens += s.input_tokens || 0;
				agg.output_tokens += s.output_tokens || 0;
				agg.cache_hit_tokens += s.cache_hit_tokens || 0;
				agg.cache_miss_tokens += s.cache_miss_tokens || 0;
				agg.input_cost += s.input_cost || 0;
				agg.output_cost += s.output_cost || 0;
				agg.rounds += s.rounds || 0;
				if (s.startTime && s.startTime < earliest) earliest = s.startTime;
				try {
					const coldRaw = await dbGet("cold_" + s.name);
					if (coldRaw) {
						const cold = JSON.parse(coldRaw);
						allHistory = allHistory.concat(cold);
					}
				} catch {}
			}
			allHistory.sort((a, b) => b.timestamp - a.timestamp);
			const hot = allHistory.slice(0, 50);
			const cold = allHistory.slice(50);
			if (cold.length) await dbSet("cold_history", JSON.stringify(cold));
			const next = {
				history: hot,
				_coldCount: cold.length,
				total_tokens: agg.total_tokens,
				total_cost: agg.total_cost,
				input_tokens: agg.input_tokens,
				output_tokens: agg.output_tokens,
				cache_hit_tokens: agg.cache_hit_tokens,
				cache_miss_tokens: agg.cache_miss_tokens,
				input_cost: agg.input_cost,
				output_cost: agg.output_cost,
				rounds: agg.rounds,
				startTime: earliest,
				_migratedArchive: true
			};
			delete next.saves;
			delete next.currentSave;
			saveExtensionSettings({
				...cur,
				...next
			});
		} catch {}
		return;
	}
	const legacySaves = loadLegacy(STORAGE_KEYS.SAVES);
	const hasNewHistory = cur?.history;
	if (!legacySaves && !cur) {
		saveExtensionSettings({
			_migrated: true,
			_updated: Date.now(),
			history: [],
			total_tokens: 0,
			total_cost: 0,
			input_tokens: 0,
			output_tokens: 0,
			cache_hit_tokens: 0,
			cache_miss_tokens: 0,
			input_cost: 0,
			output_cost: 0,
			rounds: 0,
			startTime: Date.now()
		});
		return;
	}
	if (hasNewHistory) {
		saveExtensionSettings({
			...cur,
			_migrated: true,
			_updated: Date.now()
		});
		return;
	}
	try {
		const backup = {};
		for (const k of Object.values(STORAGE_KEYS)) {
			const v = loadLegacy(k);
			if (v) backup[k] = v;
		}
		if (Object.keys(backup).length) await dbSet("migration_backup_" + Date.now(), JSON.stringify(backup));
	} catch {}
	try {
		const savesRaw = loadLegacy(STORAGE_KEYS.SAVES);
		const settingsRaw = loadLegacy(STORAGE_KEYS.SETTINGS);
		const balanceRaw = loadLegacy(STORAGE_KEYS.BALANCE);
		const customBal = loadLegacy(STORAGE_KEYS.CUSTOM_BALANCE);
		const msgCount = loadLegacy(STORAGE_KEYS.MESSAGE_COUNT);
		const next = {
			_migrated: true,
			_updated: Date.now()
		};
		if (savesRaw) try {
			const saves = JSON.parse(savesRaw);
			let allHistory = [];
			let agg = {
				total_tokens: 0,
				total_cost: 0,
				input_tokens: 0,
				output_tokens: 0,
				cache_hit_tokens: 0,
				cache_miss_tokens: 0,
				input_cost: 0,
				output_cost: 0,
				rounds: 0,
				startTime: Date.now()
			};
			let earliest = Date.now();
			let count = 0;
			for (const s of Object.values(saves)) {
				const h = s.history || [];
				allHistory = allHistory.concat(h);
				agg.total_tokens += s.total_tokens || 0;
				agg.total_cost += s.total_cost || 0;
				agg.input_tokens += s.input_tokens || 0;
				agg.output_tokens += s.output_tokens || 0;
				agg.cache_hit_tokens += s.cache_hit_tokens || 0;
				agg.cache_miss_tokens += s.cache_miss_tokens || 0;
				agg.input_cost += s.input_cost || 0;
				agg.output_cost += s.output_cost || 0;
				agg.rounds += s.rounds || 0;
				if (s.startTime && s.startTime < earliest) earliest = s.startTime;
				count++;
			}
			allHistory.sort((a, b) => b.timestamp - a.timestamp);
			const hot = allHistory.slice(0, 50);
			const cold = allHistory.slice(50);
			if (cold.length) await dbSet("cold_history", JSON.stringify(cold));
			next.history = hot;
			next._coldCount = cold.length;
			next.total_tokens = agg.total_tokens;
			next.total_cost = agg.total_cost;
			next.input_tokens = agg.input_tokens;
			next.output_tokens = agg.output_tokens;
			next.cache_hit_tokens = agg.cache_hit_tokens;
			next.cache_miss_tokens = agg.cache_miss_tokens;
			next.input_cost = agg.input_cost;
			next.output_cost = agg.output_cost;
			next.rounds = agg.rounds;
			next.startTime = count ? earliest : Date.now();
		} catch {}
		else {
			next.history = [];
			next.total_tokens = 0;
			next.total_cost = 0;
			next.input_tokens = 0;
			next.output_tokens = 0;
			next.cache_hit_tokens = 0;
			next.cache_miss_tokens = 0;
			next.input_cost = 0;
			next.output_cost = 0;
			next.rounds = 0;
			next.startTime = Date.now();
		}
		if (settingsRaw) try {
			next.settings = JSON.parse(settingsRaw);
		} catch {}
		if (balanceRaw) try {
			next.balance = JSON.parse(balanceRaw);
		} catch {
			next.balance = balanceRaw;
		}
		if (customBal) next.customBalance = customBal;
		if (msgCount) next.messageCount = parseInt(msgCount, 10) || 0;
		saveExtensionSettings({
			...cur || {},
			...next
		});
	} catch {}
}
async function loadHot() {
	await migrateIfNeeded();
	return getExtensionSettings();
}
/**
* 冷库（IndexedDB 单键 cold_history）是 MAX_HISTORY 之外记录的唯一来源。
* 读取失败时历史页 / 统计 / 导出会悄悄退化成只剩热区，所以这里把失败原因留在模块里，
* 供 UI 解释「列表为什么变短」并给重试入口——失败不能只写一条日志就被调用方吞掉。
* 读取成功（含「键不存在」）时自动清空，重试成功后告警条会自己消失。
*/
var coldReadFailure = null;
function getColdReadFailure() {
	return coldReadFailure ? { ...coldReadFailure } : null;
}
function clearColdReadFailure() {
	coldReadFailure = null;
}
function describeReadError(error) {
	if (error instanceof Error && error.message) return error.message;
	const text = String(error ?? "");
	return text && text !== "[object Object]" ? text : "未知错误";
}
async function readHistoryColdRaw() {
	try {
		const raw = await dbGet("cold_history");
		if (!raw) {
			coldReadFailure = null;
			return [];
		}
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) throw new Error("冷历史格式无效");
		coldReadFailure = null;
		return parsed;
	} catch (error) {
		coldReadFailure = {
			message: describeReadError(error),
			at: Date.now()
		};
		log.error("冷历史读取失败", error);
		throw error;
	}
}
var coldWriteChain = Promise.resolve();
function enqueueColdWrite(task) {
	const run = coldWriteChain.then(task, task);
	coldWriteChain = run.catch(() => {});
	return run;
}
async function loadHistoryCold() {
	await coldWriteChain;
	return readHistoryColdRaw();
}
async function appendHistoryCold(entries) {
	if (!entries.length) return;
	return enqueueColdWrite(async () => {
		const cold = await readHistoryColdRaw();
		const keyOf = historyRecordKey;
		const seen = new Set(cold.map((h) => keyOf(h)));
		const toAdd = entries.filter((h) => !seen.has(keyOf(h)));
		if (!toAdd.length) return;
		const next = [...toAdd, ...cold];
		await dbSet("cold_history", JSON.stringify(next));
		try {
			const cur = getExtensionSettings();
			if (cur) saveExtensionSettings({
				...cur,
				_coldCount: next.length,
				_updated: Date.now()
			});
		} catch {}
	});
}
async function saveHistoryCold(entries) {
	const next = Array.isArray(entries) ? entries : [];
	return enqueueColdWrite(async () => {
		await dbSet("cold_history", JSON.stringify(next));
		try {
			const cur = getExtensionSettings();
			if (cur) saveExtensionSettings({
				...cur,
				_coldCount: next.length,
				_updated: Date.now()
			});
		} catch {}
	});
}
async function clearHistoryCold() {
	return enqueueColdWrite(async () => {
		await dbDelete("cold_history");
		try {
			const cur = getExtensionSettings();
			if (cur) saveExtensionSettings({
				...cur,
				_coldCount: 0,
				_updated: Date.now()
			});
		} catch {}
	});
}
async function getAllHistory() {
	const hot = getExtensionSettings()?.history || [];
	const cold = await loadHistoryCold();
	const merged = [...hot, ...cold].sort((a, b) => b.timestamp - a.timestamp);
	const keyOf = historyRecordKey;
	const seen = /* @__PURE__ */ new Set();
	const dedup = [];
	for (const h of merged) {
		const k = keyOf(h);
		if (!seen.has(k)) {
			seen.add(k);
			dedup.push(h);
		}
	}
	return dedup;
}
//#endregion
export { PRICING_SYNC_FALLBACK as A, DEFAULT_PEAK_HOURS as C, MAX_HISTORY as D, LEGACY_DEEPSEEK_CONTEXT_LIMIT as E, WEBDAV_SYNC_FILE as M, PRICE_HISTORY as O, DEFAULT_EXCHANGE_RATE as S, HIDDEN_PRICING_MODELS as T, saveExtensionSettings as _, clearColdReadFailure as a, historyRecordKey as b, deleteMigrationBackups as c, getColdReadFailure as d, getExtensionSettings as f, persistence_exports as g, loadHot as h, blockPersistentWrites as i, PRICING_SYNC_SOURCE as j, PRICING as k, flushSaveHot as l, loadHistoryCold as m, MODULE_NAME as n, clearHistoryCold as o, isMigrationBackupKey as p, appendHistoryCold as r, closeDB as s, DB_NAME as t, getAllHistory as u, saveHistoryCold as v, EXCHANGE_RATE_FETCH_INTERVAL as w, DEFAULT_CONTEXT_LIMIT as x, saveHot as y };
