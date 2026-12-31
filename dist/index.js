import { pn as __exportAll } from "./graphic-BAx7jeh4.js";
import { a as getDisplayCurrency, c as getHistoryForDisplay, f as mobileDeviceHint, i as formatMoney, l as getSelectedSave, o as getWalletExchangeRate, s as getCurrentChatIdForStore, t as cnyToDisplay$1, u as state$2 } from "./currency-DshRS2Oj.js";
import { D as MAX_HISTORY, a as clearColdReadFailure, b as historyRecordKey, d as getColdReadFailure, x as DEFAULT_CONTEXT_LIMIT, y as saveHot } from "./persistence-kHMQTzyt.js";
import { r as toast, t as log } from "./logger-8RGXnvfI.js";
import { s as getDetail } from "./detail-store-BHnwe589.js";
import { C as walletBalanceToCny, O as DEEPSEEK_WALLET_ID, S as mergeWalletCollections, _ as cloneWallet, b as findWalletForHistory, c as sanitizeHistoryTiming, d as getPricing, g as pricingSourceLabel, h as normalizeModel, i as saveWalletApiKey, m as isWalletPeakHour, p as isPeakHour, r as getWalletApiKey, s as measureTokenRate, t as repository, u as calcSavings, v as defaultContextLimitForModel, w as walletPendingModelCount, x as findWalletModel } from "./repository-pboLdDaW.js";
import { c as localDay, i as isPeakHour$1, l as localTimeHM, n as isChinaHoliday, r as isExtraOffDay, s as isWeekendDay, t as esc$3, u as CN_HOLIDAY_COVERAGE_LABEL } from "./date-Dsu8hrMO.js";
import { r as on, t as DataEvents } from "./events-BD2MbRMW.js";
import { a as isReliableCacheSample, c as matchesRequestType, d as isTruncatedOf, i as isEstimatedEntry, n as interruptKindOf, o as isReliableForecastSample, r as isConversationEntry, s as isReliablePerformanceSample, t as REQUEST_TYPE_KEYS } from "./sample-quality-CZfgh7ZL.js";
import { a as listCaptureStages, c as readRecentTurns, i as captureDigest, l as readRequestLog, o as LOG_VALUE_LIMIT, s as clearRequestLog, t as installInterception, u as summarizeRequestLog } from "./interception-CVvGsutw.js";
import { r as registerRequestOriginSelf } from "./request-origin-DqpBionH.js";
import { a as readSeenAnnouncementIds, c as bindChangelog, d as renderChangelogCard, f as CHANGELOG, h as BUILD_NO, i as readCachedAnnouncements, l as changelogSectionsHTML, m as APP_VERSION, n as isAnnouncementActive, o as sortAnnouncements, p as APP_BUILD_TAG, t as fetchAnnouncements, u as formatChangelogDate } from "./announcement-BEEe1MyR.js";
import { a as BALANCE_ADAPTERS, c as vendorInitialFallback, n as queryBalance, o as resolveBalanceAdapter, r as queryWalletBalance, s as resolveVendor } from "./balance-B4KF8BRM.js";
import { t as icon } from "./icons-z9elR6Qj.js";
import { a as trackOpen, c as afterNextPaint, d as applyTheme, f as unwatchSystemTheme, i as initTelemetry, l as closeDropdownInstant, m as switchHTML, o as trackPage, p as watchSystemTheme, r as flushTelemetry, s as trackRender, t as renderSettings, u as closeDropdownThenPaint } from "./settings-CPaF30Bd.js";
import { i as fetchModelsDevCatalog, l as walletSyncStatus, n as buildSyncPlan, r as catalogProviderLabel, t as applySyncPlan } from "./pricing-sync-CNwNQZfl.js";
import { n as buildAnnualReport, r as hasAnnualHistory, t as annualReportYear } from "./annual-report-BK5aed8e.js";
import { a as listTapRecords, i as clearTapRecords, n as tapDiagnostics, o as subscribeTap, r as stripModelTag } from "./request-tap-CSgHdY4V.js";
//#region src/services/import-export.ts
function isUnsafeKey(k) {
	return k === "__proto__" || k === "constructor" || k === "prototype";
}
function finiteNonNegative(value, fallback = 0) {
	const number = typeof value === "number" ? value : parseFloat(String(value));
	return Number.isFinite(number) && number >= 0 ? number : fallback;
}
function cleanText(value) {
	return String(value ?? "").trim() || null;
}
function sanitizeImportedValue(value, depth = 0) {
	if (value == null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
	if (depth >= 6) return null;
	if (Array.isArray(value)) return value.map((item) => sanitizeImportedValue(item, depth + 1));
	if (typeof value !== "object") return null;
	const clean = {};
	for (const [key, item] of Object.entries(value)) {
		if (isUnsafeKey(key)) continue;
		clean[key] = sanitizeImportedValue(item, depth + 1);
	}
	return clean;
}
function stripHistory(history) {
	return history.filter((h) => h && h._debug !== true).map((h) => {
		const c = { ...h };
		delete c.messages;
		delete c.fullRequest;
		delete c.fullResponse;
		delete c.detailKey;
		return c;
	});
}
async function exportHistory() {
	const doc = window.parent?.document ?? document;
	const d = /* @__PURE__ */ new Date();
	const pad = (n) => n < 10 ? "0" + n : "" + n;
	const safeSettings = JSON.parse(JSON.stringify(state$2.settings || {}));
	if (safeSettings.webdav) safeSettings.webdav = {
		url: "",
		username: "",
		path: "",
		proxy: ""
	};
	const _appVer = "3.2.8";
	let fullHist = [];
	try {
		fullHist = await repository.getAllHistory();
	} catch (error) {
		alert("导出失败：无法读取完整历史（" + (error?.message || error) + "）");
		return;
	}
	const payload = {
		format: "deepseek-stat-export",
		version: 1,
		exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
		appVersion: _appVer,
		scope: "full",
		walletFormat: 2,
		data: {
			history: stripHistory(fullHist),
			total_tokens: state$2.total_tokens,
			total_cost: state$2.total_cost,
			input_tokens: state$2.input_tokens,
			output_tokens: state$2.output_tokens,
			cache_hit_tokens: state$2.cache_hit_tokens,
			cache_miss_tokens: state$2.cache_miss_tokens,
			input_cost: state$2.input_cost,
			output_cost: state$2.output_cost,
			rounds: state$2.rounds,
			startTime: state$2.startTime,
			balance: state$2.balance,
			customBalance: state$2.customBalance,
			wallets: state$2.wallets,
			walletIgnored: state$2.walletIgnored,
			settings: safeSettings,
			messageCount: state$2.messageCount,
			saves: { default: {
				name: "default",
				history: stripHistory(fullHist),
				total_tokens: state$2.total_tokens,
				total_cost: state$2.total_cost,
				input_tokens: state$2.input_tokens,
				output_tokens: state$2.output_tokens,
				cache_hit_tokens: state$2.cache_hit_tokens,
				cache_miss_tokens: state$2.cache_miss_tokens,
				input_cost: state$2.input_cost,
				output_cost: state$2.output_cost,
				rounds: state$2.rounds,
				startTime: state$2.startTime
			} },
			currentSave: "default"
		}
	};
	const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
	const url = URL.createObjectURL(blob);
	const a = doc.createElement("a");
	a.href = url;
	a.download = `API用量统计_导出_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.json`;
	doc.body.appendChild(a);
	a.click();
	doc.body.removeChild(a);
	setTimeout(() => {
		try {
			URL.revokeObjectURL(url);
		} catch {}
	}, 1e3);
}
function normalizeImportData(raw) {
	if (!raw || typeof raw !== "object") return { error: "文件格式不正确" };
	let version = raw.version ?? 1;
	if (typeof version !== "number" || isNaN(version) || version < 1) version = 1;
	if (version > 1) return { error: `文件版本 v${version} 高于当前 v1，请升级扩展` };
	const d = raw.data;
	if (!d || typeof d !== "object") return { error: "文件中缺少数据" };
	let history = [];
	if (Array.isArray(d.history)) history = d.history;
	else if (d.saves && typeof d.saves === "object") for (const s of Object.values(d.saves)) {
		const h = s.history || [];
		history = history.concat(h);
	}
	const cleaned = [];
	let skipped = 0;
	for (const h of history) {
		if (!h || typeof h !== "object") {
			skipped++;
			continue;
		}
		const timestamp = finiteNonNegative(h.timestamp, NaN);
		const rawModel = cleanText(h.model);
		if (!Number.isFinite(timestamp) || timestamp <= 0 || !rawModel) {
			skipped++;
			continue;
		}
		const model = normalizeModel(rawModel);
		const nh = {
			timestamp,
			model,
			rawModel: rawModel !== model ? rawModel : null,
			prompt_tokens: finiteNonNegative(h.prompt_tokens),
			cache_hit_tokens: finiteNonNegative(h.cache_hit_tokens),
			cache_miss_tokens: finiteNonNegative(h.cache_miss_tokens),
			completion_tokens: finiteNonNegative(h.completion_tokens),
			total_tokens: finiteNonNegative(h.total_tokens),
			priceType: cleanText(h.priceType) || "old"
		};
		const SKIP_IMPORT = /* @__PURE__ */ new Set([
			"messages",
			"fullRequest",
			"fullResponse",
			"raw_usage",
			"detailKey"
		]);
		for (const f of Object.keys(h)) {
			if (isUnsafeKey(f) || SKIP_IMPORT.has(f)) continue;
			if (nh[f] === void 0) nh[f] = sanitizeImportedValue(h[f]);
		}
		for (const field of [
			"cost",
			"input_cost",
			"output_cost"
		]) if (nh[field] !== void 0) nh[field] = finiteNonNegative(nh[field]);
		if (h.raw_usage && typeof h.raw_usage === "object") {
			const raw = sanitizeImportedValue(h.raw_usage);
			if (raw && typeof raw === "object") try {
				if (JSON.stringify(raw).length <= 8192) nh.raw_usage = raw;
			} catch {}
		}
		if (!(Number(nh.total_tokens) > 0)) {
			const derived = Number(nh.prompt_tokens || 0) + Number(nh.completion_tokens || 0);
			if (derived > 0) nh.total_tokens = derived;
		}
		sanitizeHistoryTiming(nh);
		cleaned.push(nh);
	}
	cleaned.sort((a, b) => b.timestamp - a.timestamp);
	return {
		data: {
			history: cleaned,
			balance: sanitizeImportedValue(d.balance),
			customBalance: sanitizeImportedValue(d.customBalance),
			wallets: Array.isArray(d.wallets) ? sanitizeImportedValue(d.wallets) : void 0,
			walletIgnored: Array.isArray(d.walletIgnored) ? sanitizeImportedValue(d.walletIgnored) : void 0,
			settings: sanitizeImportedValue(d.settings),
			messageCount: finiteNonNegative(d.messageCount),
			total_tokens: finiteNonNegative(d.total_tokens),
			total_cost: finiteNonNegative(d.total_cost),
			input_tokens: finiteNonNegative(d.input_tokens),
			output_tokens: finiteNonNegative(d.output_tokens),
			cache_hit_tokens: finiteNonNegative(d.cache_hit_tokens),
			cache_miss_tokens: finiteNonNegative(d.cache_miss_tokens),
			input_cost: finiteNonNegative(d.input_cost),
			output_cost: finiteNonNegative(d.output_cost),
			rounds: finiteNonNegative(d.rounds),
			startTime: finiteNonNegative(d.startTime, Date.now())
		},
		skipped: { entries: skipped }
	};
}
async function applyImportedData(d) {
	const existing = await repository.getAllHistory();
	const seen = new Set(existing.map((h) => historyRecordKey(h)));
	const toAdd = [];
	for (const h of d.history || []) {
		const key = historyRecordKey(h);
		if (!seen.has(key)) {
			seen.add(key);
			toAdd.push(h);
		}
	}
	const merged = [...toAdd, ...existing].sort((a, b) => b.timestamp - a.timestamp);
	await repository.replaceAll({ history: merged });
	if (Array.isArray(d.wallets)) await repository.replaceAll({
		wallets: mergeWalletCollections(repository.getWallets(), d.wallets),
		walletIgnored: Array.from(/* @__PURE__ */ new Set([...state$2.walletIgnored || [], ...d.walletIgnored || []]))
	});
	if (d.settings && typeof d.settings === "object") {
		const mergedSettings = { ...d.settings };
		mergedSettings.webdav = { ...state$2.settings?.webdav || {} };
		await repository.replaceAll({ settings: mergedSettings });
	}
	await repository.recalcAll();
	await repository.rebuildAggregates();
	try {
		globalThis.ApiUsageStat?.refreshUI?.();
	} catch {}
}
function bindImportExport(doc) {
	const exp = doc.getElementById("aus-btn-export");
	if (exp) exp.onclick = () => exportHistory();
	const imp = doc.getElementById("aus-btn-import");
	if (imp) imp.onclick = () => triggerImport();
}
function triggerImport() {
	const doc = window.parent?.document ?? document;
	let inputEl = doc.getElementById("aus-import-file");
	if (!inputEl) {
		const el = doc.createElement("input");
		el.type = "file";
		el.id = "aus-import-file";
		el.accept = ".json,application/json";
		el.style.display = "none";
		doc.body.appendChild(el);
		el.addEventListener("change", () => {
			const inp = el;
			const file = inp.files?.[0];
			inp.value = "";
			if (!file) return;
			const reader = new FileReader();
			reader.onload = async () => {
				let raw = null;
				try {
					raw = JSON.parse(reader.result);
				} catch {}
				if (!raw || raw.format !== "deepseek-stat-export") return alert("导入失败：文件格式不正确");
				const res = normalizeImportData(raw);
				if (res.error) return alert("导入失败：" + res.error);
				if (!confirm("合并导入：历史按记录去重，钱包与设置一并合并，本机 WebDAV 配置保留。\n确定导入？取消则不导入。")) return;
				try {
					await applyImportedData(res.data);
					alert("已合并导入");
				} catch (error) {
					alert("导入失败：" + (error?.message || error));
				}
			};
			reader.readAsText(file, "utf-8");
		});
		inputEl = el;
	}
	inputEl.click();
}
//#endregion
//#region src/data/request-compare.ts
/** 参数表里不当作参数展示的字段（消息本体；条数单列成 messages_length 由调用方决定） */
var MESSAGE_KEYS = /* @__PURE__ */ new Set(["messages"]);
/** LCS 单元格预算：超过就退化成顺序对齐，宁可粗一点也不能卡住主线程 */
var MAX_LCS_CELLS = 4e5;
/** 行级 LCS 的额外上限：单条消息动辄上百行，超过就整段删 / 加 */
var MAX_LINE_CELLS = 2e5;
/** 最长公共子序列对齐：相同项保留，其余按「先删后加」输出；超预算返回 null */
function alignByLcs(before, after, sameOf, maxCells) {
	const n = before.length;
	const m = after.length;
	if (n === 0) return after.map((item) => ({
		op: "added",
		after: item
	}));
	if (m === 0) return before.map((item) => ({
		op: "removed",
		before: item
	}));
	if (n * m > maxCells) return null;
	const width = m + 1;
	const table = new Uint32Array((n + 1) * width);
	for (let i = n - 1; i >= 0; i -= 1) {
		const row = i * width;
		const next = row + width;
		for (let j = m - 1; j >= 0; j -= 1) table[row + j] = sameOf(before[i], after[j]) ? table[next + j + 1] + 1 : Math.max(table[next + j], table[row + j + 1]);
	}
	const steps = [];
	let i = 0;
	let j = 0;
	while (i < n && j < m) if (sameOf(before[i], after[j]) && table[i * width + j] === table[(i + 1) * width + j + 1] + 1) {
		steps.push({
			op: "same",
			before: before[i],
			after: after[j]
		});
		i += 1;
		j += 1;
	} else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
		steps.push({
			op: "removed",
			before: before[i]
		});
		i += 1;
	} else {
		steps.push({
			op: "added",
			after: after[j]
		});
		j += 1;
	}
	while (i < n) {
		steps.push({
			op: "removed",
			before: before[i]
		});
		i += 1;
	}
	while (j < m) {
		steps.push({
			op: "added",
			after: after[j]
		});
		j += 1;
	}
	return steps;
}
/** content 可能是字符串，也可能是 [{type:'text'}, {type:'image_url'}] 这类分段数组 */
function messageTextOf(content) {
	if (typeof content === "string") return content;
	if (content === null || content === void 0) return "";
	if (Array.isArray(content)) return content.map((part) => {
		if (typeof part === "string") return part;
		if (!part || typeof part !== "object") return String(part ?? "");
		const item = part;
		if (typeof item.text === "string") return item.text;
		if (typeof item.content === "string") return item.content;
		if (typeof item.type === "string") {
			if (item.type === "image_url" || item.type === "image") return "[图片]";
			return "[" + item.type + "]";
		}
		return safeStringify(item);
	}).filter(Boolean).join("\n");
	if (typeof content === "object") return safeStringify(content);
	return String(content);
}
function safeStringify(value) {
	try {
		return JSON.stringify(value);
	} catch {
		return String(value);
	}
}
function toCompareMessage(message) {
	return {
		role: typeof message?.role === "string" ? message.role : "",
		text: messageTextOf(message?.content)
	};
}
function paramsOf(payload) {
	const params = [];
	for (const key of Object.keys(payload)) {
		if (MESSAGE_KEYS.has(key)) continue;
		params.push({
			key,
			value: payload[key]
		});
	}
	return params;
}
/** 解析一段请求体 JSON（归档原文 / fullRequest 都走这里）；不是对象就返回 null */
function parseRequestPayload(text) {
	const raw = typeof text === "string" ? text.trim() : "";
	if (!raw) return null;
	let parsed = null;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return null;
	}
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
	const list = Array.isArray(parsed.messages) ? parsed.messages : [];
	const count = list.length;
	return {
		params: paramsOf(parsed),
		messages: list.map(toCompareMessage),
		messageCount: count,
		source: "body",
		clipped: false
	};
}
/**
* 从一条历史记录取出可用于对比的请求数据：归档请求体 > 热区 fullRequest > messages 摘要。
* body 是调用方已经读到的归档原文（没有就传 null / undefined）。
*/
function payloadFromEntry(entry, body) {
	const fromBody = parseRequestPayload(body);
	if (fromBody) return fromBody;
	const full = entry?.fullRequest;
	if (full && typeof full === "object" && !Array.isArray(full)) {
		const params = [];
		for (const key of Object.keys(full)) {
			if (MESSAGE_KEYS.has(key)) continue;
			params.push({
				key,
				value: full[key]
			});
		}
		const list = Array.isArray(full.messages) ? full.messages : [];
		const declared = Number(full.messages_length ?? full.messages);
		const count = Number.isFinite(declared) && declared > 0 ? Math.max(declared, list.length) : list.length;
		return {
			params,
			messages: list.map(toCompareMessage),
			messageCount: count,
			source: "summary",
			clipped: true
		};
	}
	const messages = Array.isArray(entry?.messages) ? entry.messages : [];
	if (messages.length) return {
		params: [],
		messages: messages.map(toCompareMessage),
		messageCount: messages.length,
		source: "summary",
		clipped: true
	};
	return null;
}
/** 两条消息是不是「同一段被改过」：同角色 + 共享足够多的行或首尾 */
function messagesRelated(before, after) {
	if (before.role !== after.role) return false;
	if (before.text === after.text) return true;
	const a = before.text;
	const b = after.text;
	if (!a || !b) return false;
	const known = new Set(b.split("\n"));
	let kept = 0;
	for (const line of a.split("\n")) if (known.has(line)) kept += line.length;
	if (kept * 2 >= Math.min(a.length, b.length)) return true;
	const shortest = Math.min(a.length, b.length);
	let head = 0;
	while (head < shortest && a.charCodeAt(head) === b.charCodeAt(head)) head += 1;
	let tail = 0;
	while (tail < shortest - head && a.charCodeAt(a.length - 1 - tail) === b.charCodeAt(b.length - 1 - tail)) tail += 1;
	return (head + tail) * 2 >= Math.min(a.length, b.length);
}
function firstContentLine(text, limit = 140) {
	const lines = String(text || "").split("\n");
	for (const line of lines) {
		const trimmed = line.trim();
		if (trimmed) return trimmed.length > limit ? trimmed.slice(0, limit) + "…" : trimmed;
	}
	return "";
}
/** 逐行差异：先剥掉公共首尾，剩下的再做 LCS；超预算就整段删 / 加 */
function diffLines(before, after) {
	const a = before === "" ? [] : before.split("\n");
	const b = after === "" ? [] : after.split("\n");
	let head = 0;
	while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
	let tail = 0;
	while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail += 1;
	const midA = a.slice(head, a.length - tail);
	const midB = b.slice(head, b.length - tail);
	const aligned = alignByLcs(midA, midB, (x, y) => x === y, MAX_LINE_CELLS);
	const steps = [];
	for (const line of a.slice(0, head)) steps.push({
		op: "same",
		text: line
	});
	if (aligned) for (const step of aligned) if (step.op === "same") steps.push({
		op: "same",
		text: step.after
	});
	else if (step.op === "removed") steps.push({
		op: "removed",
		text: step.before
	});
	else steps.push({
		op: "added",
		text: step.after
	});
	else {
		for (const line of midA) steps.push({
			op: "removed",
			text: line
		});
		for (const line of midB) steps.push({
			op: "added",
			text: line
		});
	}
	for (const line of a.slice(a.length - tail)) steps.push({
		op: "same",
		text: line
	});
	return steps;
}
function countLines(lines, op) {
	let total = 0;
	for (const line of lines) if (line.op === op) total += 1;
	return total;
}
function sameValue(before, after) {
	if (before === after) return true;
	return safeStringify(before) === safeStringify(after);
}
/** 参数差异：当前请求有的一律列出，基准独有且已消失的追加在后面 */
function compareParams(before, after) {
	const was = new Map(before.map((item) => [item.key, item.value]));
	const now = new Set(after.map((item) => item.key));
	const diffs = after.map(({ key, value }) => {
		if (!was.has(key)) return {
			key,
			after: value,
			status: "added"
		};
		const old = was.get(key);
		return sameValue(old, value) ? {
			key,
			before: old,
			after: value,
			status: "same"
		} : {
			key,
			before: old,
			after: value,
			status: "changed"
		};
	});
	for (const { key, value } of before) if (!now.has(key)) diffs.push({
		key,
		before: value,
		status: "removed"
	});
	return diffs;
}
function segmentOf(status, before, after, index, lines = []) {
	const latest = after ?? before;
	return {
		id: "seg-" + index + "-" + status,
		role: latest?.role || "",
		status,
		lead: firstContentLine(lines.length ? changedLead(lines) : latest?.text || ""),
		before,
		after,
		lines,
		addedLines: countLines(lines, "added"),
		removedLines: countLines(lines, "removed"),
		beforeChars: before?.text.length ?? 0,
		afterChars: after?.text.length ?? 0
	};
}
/** 改动段的摘要取第一处新增行的文字，没有新增就取第一条删除行 */
function changedLead(lines) {
	for (let start = 0; start < lines.length; start += 1) {
		if (lines[start].op === "same") continue;
		let end = start;
		while (end < lines.length && lines[end].op !== "same") end += 1;
		for (const line of lines.slice(start, end)) if (line.op === "added" && line.text.trim()) return line.text;
		for (const line of lines.slice(start, end)) if (line.op === "removed" && line.text.trim()) return line.text;
		start = end;
	}
	return lines.find((line) => line.op !== "same")?.text || "";
}
/**
* 消息段对齐：整段相同直接保留；同一角色且内容相关的一删一加合并为「改动」，
* 其余按新增 / 删除列出。顺序沿用「先列出被删掉的，再按当前顺序列出改动与新增」。
*/
function alignMessages(before, after) {
	const sameOf = (a, b) => a.role === b.role && a.text === b.text;
	let steps = alignByLcs(before, after, sameOf, MAX_LCS_CELLS);
	if (!steps) {
		steps = [];
		const shared = Math.min(before.length, after.length);
		for (let i = 0; i < shared; i += 1) if (sameOf(before[i], after[i])) steps.push({
			op: "same",
			before: before[i],
			after: after[i]
		});
		else if (before[i].role === after[i].role) steps.push({
			op: "removed",
			before: before[i]
		}, {
			op: "added",
			after: after[i]
		});
		else steps.push({
			op: "removed",
			before: before[i]
		}, {
			op: "added",
			after: after[i]
		});
		for (let i = shared; i < before.length; i += 1) steps.push({
			op: "removed",
			before: before[i]
		});
		for (let i = shared; i < after.length; i += 1) steps.push({
			op: "added",
			after: after[i]
		});
	}
	const segments = [];
	let removed = [];
	let added = [];
	const flush = () => {
		if (!removed.length && !added.length) return;
		const pairs = /* @__PURE__ */ new Map();
		const usedRemoved = /* @__PURE__ */ new Set();
		added.forEach((message, index) => {
			const at = removed.findIndex((candidate, i) => !usedRemoved.has(i) && messagesRelated(candidate, message));
			if (at < 0) return;
			usedRemoved.add(at);
			pairs.set(index, at);
		});
		removed.forEach((message, index) => {
			if (!usedRemoved.has(index)) segments.push(segmentOf("removed", message, null, segments.length));
		});
		added.forEach((message, index) => {
			const at = pairs.get(index);
			if (at === void 0) {
				segments.push(segmentOf("added", null, message, segments.length));
				return;
			}
			const paired = removed[at];
			const lines = diffLines(paired.text, message.text);
			segments.push(segmentOf("changed", paired, message, segments.length, lines));
		});
		removed = [];
		added = [];
	};
	for (const step of steps) if (step.op === "same") {
		flush();
		segments.push(segmentOf("same", step.before, step.after, segments.length));
	} else if (step.op === "removed") removed.push(step.before);
	else added.push(step.after);
	flush();
	return segments;
}
/** 缓存断点：从头开始连续相同的消息条数与字符数，以及第一条不一致的消息 */
function cacheBreakOf(segments) {
	let sameMessages = 0;
	let sameChars = 0;
	for (const segment of segments) {
		if (segment.status !== "same") break;
		sameMessages += 1;
		sameChars += segment.afterChars;
	}
	const diverge = segments[sameMessages];
	return {
		sameMessages,
		sameChars,
		divergeAt: sameMessages + (diverge ? 1 : 0),
		divergeRole: diverge?.role || ""
	};
}
function compareRequests(before, after) {
	const segments = alignMessages(before.messages, after.messages);
	const counts = {
		added: 0,
		removed: 0,
		changed: 0,
		same: 0
	};
	for (const segment of segments) counts[segment.status] += 1;
	return {
		params: compareParams(before.params, after.params),
		segments,
		counts,
		cache: cacheBreakOf(segments),
		beforeSource: before.source,
		afterSource: after.source,
		beforeClipped: before.clipped,
		afterClipped: after.clipped,
		beforeCount: before.messageCount,
		afterCount: after.messageCount
	};
}
//#endregion
//#region src/ui/compare.ts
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
/** 基准候选上限：再多也没人往下翻，读全量投影反而拖慢打开详情 */
var MAX_BASE_OPTIONS = 30;
var slotStates = /* @__PURE__ */ new WeakMap();
var bound$1 = false;
function getDoc$15() {
	try {
		return window.parent?.document ?? document;
	} catch {
		return document;
	}
}
/** 带秒的时钟文案：对比要看的是「上一轮」而不是「今天哪一小时」 */
function clockText(ts) {
	const d = new Date(ts);
	if (!isFinite(d.getTime())) return "—";
	const p = (n) => n < 10 ? "0" + n : String(n);
	return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
}
function noteEl(doc, text, cls) {
	const el = doc.createElement("div");
	el.className = "aus-cmp-note " + cls;
	el.textContent = text;
	return el;
}
/** 参数值的一行摘要：对象 / 数组压平，过长的截断 */
function shortValue(value) {
	if (value === null) return "null";
	if (value === void 0) return "—";
	let text = "";
	if (typeof value === "string") text = value;
	else try {
		text = JSON.stringify(value) ?? String(value);
	} catch {
		text = String(value);
	}
	const flat = text.replace(/\s+/g, " ").trim();
	return flat.length > 80 ? flat.slice(0, 80) + "…" : flat;
}
async function loadOptions(ts) {
	const out = [];
	try {
		const rows = await repository.getAllHistoryLite();
		for (const row of rows) {
			const rowTs = Number(row?.timestamp || 0);
			if (!rowTs || String(rowTs) === ts) continue;
			out.push({
				ts: String(rowTs),
				time: clockText(rowTs),
				model: String(row?.model || "")
			});
		}
	} catch {}
	out.sort((a, b) => Number(b.ts) - Number(a.ts));
	return out.slice(0, MAX_BASE_OPTIONS);
}
/** 默认基准：时间上紧邻的上一轮；当前是最早一条时退而取之后最近的一轮 */
function defaultBaseTs(options, curTs) {
	const earlier = options.filter((o) => Number(o.ts) < curTs);
	if (earlier.length) return earlier[0].ts;
	const later = options.filter((o) => Number(o.ts) > curTs);
	if (later.length) return later[later.length - 1].ts;
	return options.length ? options[0].ts : "";
}
/** 读一条记录的请求内容：优先归档原文，其次摘要；结果按 ts 缓存在槽状态里 */
async function loadPayload(state, ts) {
	if (state.payloads.has(ts)) return state.payloads.get(ts) ?? null;
	let payload = null;
	try {
		const entry = ts === state.ts ? state.entry : await repository.getHistoryEntry(ts);
		if (entry) {
			let body = null;
			const key = entry.detailKey ? String(entry.detailKey) : "";
			if (key) try {
				body = (await getDetail(key))?.request?.body ?? null;
			} catch {}
			payload = payloadFromEntry(entry, body);
		}
	} catch {}
	state.payloads.set(ts, payload);
	return payload;
}
function chipsHTML(result) {
	const counts = result.counts;
	const items = [];
	if (counts.added) items.push("<span class=\"aus-cmp-chip is-added\">+" + counts.added + " 新增</span>");
	if (counts.removed) items.push("<span class=\"aus-cmp-chip is-removed\">−" + counts.removed + " 删除</span>");
	if (counts.changed) items.push("<span class=\"aus-cmp-chip is-changed\">~" + counts.changed + " 改动</span>");
	items.push("<span class=\"aus-cmp-chip is-same\">" + counts.same + " 段相同</span>");
	return items.join("");
}
function breakInfo(result) {
	const cache = result.cache;
	const total = result.afterCount;
	if (!total) return {
		text: "当前请求没有消息内容，算不出缓存断点。",
		tone: "warn"
	};
	if (cache.sameMessages >= total) return {
		text: "与基准完全一致：" + total + " 段、" + cache.sameChars.toLocaleString() + " 字可全部复用缓存。",
		tone: "ok"
	};
	if (cache.sameMessages === 0) return {
		text: "第一段就不相同，这次请求用不上基准的缓存。",
		tone: "warn"
	};
	const role = cache.divergeRole || "消息";
	return {
		text: "前 " + cache.sameMessages + " 段（" + cache.sameChars.toLocaleString() + " 字）命中缓存，第 " + cache.divergeAt + " 段（" + role + "）开始发散。",
		tone: "warn"
	};
}
function sourceNotes(before, after) {
	const out = [];
	if (after.source === "summary") out.push("当前记录没有归档请求体，消息取自热区摘要（最近 10 条、每条最多 600 字），差异可能不完整。");
	if (before.source === "summary") out.push("基准记录没有归档请求体，消息取自热区摘要。");
	if (after.messageCount > after.messages.length) out.push("当前请求声明 " + after.messageCount + " 条消息，摘要只留下 " + after.messages.length + " 条。");
	if (!out.length) return "";
	return "<div class=\"aus-cmp-note is-source\">" + out.map((t) => "<div>" + esc$3(t) + "</div>").join("") + "</div>";
}
function barHTML$1(state, options) {
	const base = options.find((o) => o.ts === state.baseTs) || null;
	const opts = options.map((o) => [
		"<button type=\"button\" class=\"aus-cmp-opt" + (o.ts === state.baseTs ? " is-active" : "") + "\" data-cmp-base=\"" + esc$3(o.ts) + "\" role=\"option\">",
		"<span class=\"aus-cmp-opt-mark\">" + (o.ts === state.baseTs ? "✓" : "") + "</span>",
		"<span class=\"aus-cmp-opt-time\">" + esc$3(o.time) + "</span>",
		"<span class=\"aus-cmp-opt-model\">" + esc$3(o.model || "未记录模型") + "</span>",
		"</button>"
	].join("")).join("");
	return [
		"<div class=\"aus-cmp-bar\">",
		"<span class=\"aus-cmp-bar-label\">对比基准</span>",
		"<div class=\"aus-cmp-base\">",
		"<button type=\"button\" class=\"aus-cmp-base-btn\" data-cmp-base-btn=\"1\" aria-haspopup=\"listbox\" aria-expanded=\"false\">",
		"<span class=\"aus-cmp-base-time\">" + esc$3(base ? base.time : "选择基准") + "</span>",
		"<span class=\"aus-cmp-base-model\">" + esc$3(base?.model || "") + "</span>",
		icon("chevron-down", 14),
		"</button>",
		"<div class=\"aus-cmp-base-drop\" data-cmp-base-drop=\"1\" role=\"listbox\" style=\"display:none;\">" + opts + "</div>",
		"</div>",
		"</div>"
	].join("");
}
function paramTableHTML(diffs) {
	if (!diffs.length) return "<div class=\"aus-cmp-empty\">两次请求都没有可比参数。</div>";
	return [
		"<div class=\"aus-cmp-table-wrap\">",
		"<table class=\"aus-cmp-table\">",
		"<thead><tr><th>参数</th><th>基准</th><th>当前</th></tr></thead>",
		"<tbody>" + diffs.map((p) => [
			"<tr class=\"aus-cmp-param is-" + p.status + "\">",
			"<td class=\"aus-cmp-param-key\">" + esc$3(p.key) + "</td>",
			"<td class=\"aus-cmp-param-old\">" + esc$3(p.status === "added" ? "—" : shortValue(p.before)) + "</td>",
			"<td class=\"aus-cmp-param-new\">" + esc$3(p.status === "removed" ? "—" : shortValue(p.after)) + "</td>",
			"</tr>"
		].join("")).join("") + "</tbody>",
		"</table>",
		"</div>"
	].join("");
}
function sameRowHTML(seg, hit) {
	return [
		"<div class=\"aus-cmp-seg is-same" + (hit ? " is-hit" : "") + "\">",
		"<span class=\"aus-cmp-mark\">·</span>",
		"<span class=\"aus-cmp-role\">" + esc$3(seg.role) + "</span>",
		"<span class=\"aus-cmp-lead\">" + esc$3(seg.lead || "（空消息）") + "</span>",
		"<span class=\"aus-cmp-chars\">" + seg.afterChars.toLocaleString() + " 字</span>",
		"</div>"
	].join("");
}
function sameFoldHTML(group, chars, hit) {
	const body = group.map((seg) => sameRowHTML(seg, hit)).join("");
	return [
		"<details class=\"aus-cmp-fold" + (hit ? " is-hit" : "") + "\">",
		"<summary class=\"aus-cmp-fold-sum\">",
		"<span class=\"aus-cmp-fold-title\">" + group.length + " 段相同</span>",
		"<span class=\"aus-cmp-fold-note\">" + chars.toLocaleString() + " 字" + (hit ? " · 命中缓存" : "") + "</span>",
		"</summary>",
		"<div class=\"aus-cmp-fold-body\">" + body + "</div>",
		"</details>"
	].join("");
}
function diffLinesHTML(seg) {
	return "<div class=\"aus-cmp-lines\">" + seg.lines.map((line) => {
		const mark = line.op === "added" ? "+" : line.op === "removed" ? "−" : "";
		const text = line.text === "" ? "&nbsp;" : esc$3(line.text);
		return [
			"<div class=\"aus-cmp-line is-" + line.op + "\">",
			"<span class=\"aus-cmp-mark\">" + mark + "</span>",
			"<span class=\"aus-cmp-code\">" + text + "</span>",
			"</div>"
		].join("");
	}).join("") + "</div>";
}
function changedSegHTML(seg) {
	const delta = (seg.addedLines ? "+" + seg.addedLines : "") + (seg.removedLines ? " −" + seg.removedLines : "");
	return [
		"<details class=\"aus-cmp-seg is-changed\">",
		"<summary class=\"aus-cmp-seg-sum\">",
		"<span class=\"aus-cmp-mark\">~</span>",
		"<span class=\"aus-cmp-role\">" + esc$3(seg.role) + "</span>",
		"<span class=\"aus-cmp-lead\">" + esc$3(seg.lead || "（空消息）") + "</span>",
		"<span class=\"aus-cmp-delta\">" + delta.trim() + "</span>",
		"</summary>",
		"<div class=\"aus-cmp-seg-body\">" + diffLinesHTML(seg) + "</div>",
		"</details>"
	].join("");
}
function wholeSegHTML(seg, status) {
	const text = status === "added" ? seg.after?.text || "" : seg.before?.text || "";
	const shown = text.length > 2e4 ? text.slice(0, 2e4) + "\n…（超出 2 万字已省略，\"消息内容\" Tab 里有全文）" : text;
	return [
		"<details class=\"aus-cmp-seg is-" + status + "\">",
		"<summary class=\"aus-cmp-seg-sum\">",
		"<span class=\"aus-cmp-mark\">" + (status === "added" ? "+" : "−") + "</span>",
		"<span class=\"aus-cmp-role\">" + esc$3(seg.role) + "</span>",
		"<span class=\"aus-cmp-lead\">" + esc$3(seg.lead || "（空消息）") + "</span>",
		"<span class=\"aus-cmp-chars\">" + text.length.toLocaleString() + " 字</span>",
		"</summary>",
		"<div class=\"aus-cmp-seg-body\"><pre class=\"aus-cmp-pre\">" + esc$3(shown) + "</pre></div>",
		"</details>"
	].join("");
}
function segmentsHTML(result) {
	const out = [];
	const segs = result.segments;
	let i = 0;
	while (i < segs.length) {
		const seg = segs[i];
		if (seg.status === "same") {
			let j = i;
			let chars = 0;
			while (j < segs.length && segs[j].status === "same") {
				chars += segs[j].afterChars;
				j += 1;
			}
			const group = segs.slice(i, j);
			const hit = i + group.length <= result.cache.sameMessages;
			out.push(group.length === 1 ? sameRowHTML(group[0], hit) : sameFoldHTML(group, chars, hit));
			i = j;
			continue;
		}
		if (seg.status === "changed") out.push(changedSegHTML(seg));
		else if (seg.status === "added") out.push(wholeSegHTML(seg, "added"));
		else out.push(wholeSegHTML(seg, "removed"));
		i += 1;
	}
	if (!out.length) return "<div class=\"aus-cmp-empty\">两次请求都没有消息内容。</div>";
	return "<div class=\"aus-cmp-rows\">" + out.join("") + "</div>";
}
function buildView(doc, state, options, before, after, result) {
	const root = doc.createElement("div");
	root.className = "aus-cmp";
	const brk = breakInfo(result);
	const changed = result.params.filter((p) => p.status !== "same").length;
	const paramLead = result.params.filter((p) => p.status !== "removed").slice(0, 4).map((p) => "<span class=\"aus-cmp-param-pair\">" + esc$3(p.key) + "<b>" + esc$3(shortValue(p.after)) + "</b></span>").join("<span class=\"aus-cmp-sep\">·</span>");
	root.innerHTML = [
		barHTML$1(state, options),
		"<div class=\"aus-cmp-chips\">",
		chipsHTML(result),
		"<span class=\"aus-cmp-chips-gap\"></span>",
		"<span class=\"aus-cmp-now\">当前 " + esc$3(clockText(Number(state.ts))) + "</span>",
		"</div>",
		"<div class=\"aus-cmp-break is-" + brk.tone + "\"><span class=\"aus-cmp-break-dot\"></span>" + esc$3(brk.text) + "</div>",
		sourceNotes(before, after),
		"<details class=\"aus-cmp-params\">",
		"<summary class=\"aus-cmp-params-sum\">",
		"<span class=\"aus-cmp-params-title\">参数</span>",
		"<span class=\"aus-cmp-params-lead\">" + (paramLead || "（没有可比参数）") + "</span>",
		"<span class=\"aus-cmp-params-count\">" + (changed ? changed + " 项变化" : "无变化") + "</span>",
		"</summary>",
		"<div class=\"aus-cmp-params-body\">" + paramTableHTML(result.params) + "</div>",
		"</details>",
		segmentsHTML(result)
	].join("");
	return root;
}
async function paint$2(doc, slot, state) {
	const seq = state.seq += 1;
	slot.textContent = "";
	slot.appendChild(noteEl(doc, "正在比对请求…", "is-loading"));
	const current = await loadPayload(state, state.ts);
	if (seq !== state.seq) return;
	if (!current) {
		slot.textContent = "";
		slot.appendChild(noteEl(doc, "这条记录没有可对比的请求内容（原文已清理，也没有留下摘要）。", "is-empty"));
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
		slot.textContent = "";
		slot.appendChild(noteEl(doc, "历史里只有这一条记录，没有可以对比的基准。", "is-empty"));
		return;
	}
	if (!state.baseTs) state.baseTs = options[0].ts;
	const before = await loadPayload(state, state.baseTs);
	if (seq !== state.seq) return;
	if (!before) {
		slot.innerHTML = barHTML$1(state, options) + "<div class=\"aus-cmp-note is-empty\">这条基准记录没有可对比的请求内容，换一条基准试试。</div>";
		return;
	}
	const result = compareRequests(before, current);
	slot.textContent = "";
	slot.appendChild(buildView(doc, state, options, before, current, result));
}
/** 由详情 Tab 渲染器调用：先画骨架，再异步读库补全 */
function renderCompareTab(doc, slot, entry, blob) {
	const state = {
		ts: String(entry?.timestamp || ""),
		baseTs: "",
		entry,
		blob,
		options: null,
		payloads: /* @__PURE__ */ new Map(),
		seq: 0
	};
	slotStates.set(slot, state);
	paint$2(doc, slot, state).catch((error) => {
		slot.textContent = "";
		slot.appendChild(noteEl(doc, "对比失败：" + String(error?.message || error), "is-error"));
	});
}
function closeAllDrops(doc) {
	try {
		doc.querySelectorAll(".aus-cmp-base-drop").forEach((el) => {
			const drop = el;
			if (drop.style.display === "none") return;
			drop.style.display = "none";
			const bar = drop.closest(".aus-cmp");
			const btn = bar ? bar.querySelector("[data-cmp-base-btn]") : null;
			if (btn) btn.setAttribute("aria-expanded", "false");
		});
	} catch {}
}
function onDocumentClick(e) {
	const target = e.target;
	if (!target || typeof target.closest !== "function") return;
	const btn = target.closest("[data-cmp-base-btn]");
	if (btn) {
		const root = btn.closest(".aus-cmp");
		const drop = root ? root.querySelector("[data-cmp-base-drop]") : null;
		if (drop) {
			const open = drop.style.display !== "none";
			drop.style.display = open ? "none" : "block";
			btn.setAttribute("aria-expanded", open ? "false" : "true");
		}
		return;
	}
	const opt = target.closest("[data-cmp-base]");
	if (opt) {
		const ts = opt.getAttribute("data-cmp-base") || "";
		const slotEl = opt.closest(".aus-tab-content");
		const state = slotEl ? slotStates.get(slotEl) : null;
		if (slotEl && state && ts && ts !== state.baseTs) {
			state.baseTs = ts;
			paint$2(opt.ownerDocument, slotEl, state).catch(() => {});
		}
		return;
	}
	closeAllDrops(getDoc$15());
}
/**
* 文档级委托：对比 Tab 的内容是 innerHTML 反复重建的，逐个元素绑事件会随重建失效。
* 依赖宿主 document（与详情抽屉在同一个文档里），因此由面板初始化时调用一次即可。
*/
function bindHistoryCompare() {
	if (bound$1) return;
	bound$1 = true;
	try {
		getDoc$15().addEventListener("click", onDocumentClick);
	} catch {}
}
function clamp01$1(value) {
	if (!Number.isFinite(value)) return 0;
	return Math.max(0, Math.min(1, value));
}
function average(values) {
	if (!values.length) return 0;
	let sum = 0;
	for (const value of values) sum += value;
	return sum / values.length;
}
function standardDeviation(values) {
	if (values.length <= 1) return 0;
	const mean = average(values);
	let sum = 0;
	for (const value of values) sum += (value - mean) ** 2;
	return Math.sqrt(sum / values.length);
}
function median(values) {
	if (!values.length) return 0;
	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
function quantile(values, q) {
	if (!values.length) return 0;
	const sorted = [...values].sort((a, b) => a - b);
	if (sorted.length === 1) return sorted[0];
	const pos = (sorted.length - 1) * q;
	const base = Math.floor(pos);
	const rest = pos - base;
	const next = sorted[Math.min(sorted.length - 1, base + 1)];
	return sorted[base] + rest * (next - sorted[base]);
}
function medianAbsoluteDeviation(values) {
	if (!values.length) return 0;
	const med = median(values);
	return median(values.map((value) => Math.abs(value - med)));
}
/**
* 数据准备：按时间升序、过滤空 prompt 与不可信样本、计算命中率与截断标记。
* 中断记录（耗时/输出被截断）一律不进入序列；估算记录保留参与输入/输出拟合
* （上游没回 usage 时也要能预测），但其缓存命中未知：不把估算的 hit=0/miss=prompt
* 当真实缓存样本，命中率保持 null 且不计入命中率测算。
* 扩展 / 脚本直连的请求同样剔除（见 isConversationEntry）：它们不属于这串上下文。
* 无缓存字段时 hit=0、miss=prompt，仅用于堆叠图展示，不伪造命中率。
*/
function prepareEntries(history) {
	const sorted = [...history || []].sort((a, b) => (Number(a?.timestamp) || 0) - (Number(b?.timestamp) || 0));
	const prepared = [];
	for (const entry of sorted) {
		if (!isReliableForecastSample(entry)) continue;
		if (!isConversationEntry(entry)) continue;
		const estimated = isEstimatedEntry(entry);
		const cacheKnown = isReliableCacheSample(entry);
		const rawHit = cacheKnown ? Math.max(0, Number(entry?.cache_hit_tokens) || 0) : 0;
		const rawMiss = cacheKnown ? Math.max(0, Number(entry?.cache_miss_tokens) || 0) : 0;
		const cacheSamples = rawHit + rawMiss;
		const prompt = Math.max(0, Number(entry?.prompt_tokens) || cacheSamples);
		if (prompt <= 0) continue;
		const output = Math.max(0, Number(entry?.completion_tokens) || 0);
		const hitRate = cacheSamples > 0 ? clamp01$1(rawHit / cacheSamples) : null;
		prepared.push({
			index: prepared.length,
			timestamp: Number(entry?.timestamp) || 0,
			model: entry?.model || "unknown",
			prompt,
			hit: cacheSamples > 0 ? rawHit : 0,
			miss: cacheSamples > 0 ? rawMiss : prompt,
			output,
			total: Math.max(0, Number(entry?.total_tokens) || prompt + output),
			cost: Number(entry?.cost) || 0,
			inputCost: Number(entry?.input_cost) || 0,
			outputCost: Number(entry?.output_cost) || 0,
			hitRate,
			cacheSamples,
			truncated: estimated ? false : isTruncatedOf(entry),
			estimated,
			round: prepared.length + 1
		});
	}
	return prepared;
}
/**
* 识别上下文回落点。连续回落只记录第一次，避免一次压缩被拆成多个点。
*/
function detectCompactions(prepared) {
	const points = [];
	let lastRound = 0;
	for (let i = 1; i < prepared.length; i++) {
		if (points.length && points[points.length - 1].index === i - 1) continue;
		const previous = prepared[i - 1];
		const current = prepared[i];
		const drop = previous.prompt - current.prompt;
		if (previous.prompt <= 0) continue;
		if (current.prompt / previous.prompt > .8) continue;
		if (drop < 1500) continue;
		const gapRounds = lastRound ? current.round - lastRound : current.round;
		points.push({
			index: i,
			round: current.round,
			before: previous.prompt,
			after: current.prompt,
			dropPct: drop / previous.prompt,
			gapRounds,
			postHitRate: current.hitRate
		});
		lastRound = current.round;
	}
	return points;
}
function regression(xs, ys) {
	const n = xs.length;
	let sx = 0;
	let sy = 0;
	let sxx = 0;
	let sxy = 0;
	for (let i = 0; i < n; i += 1) {
		sx += xs[i];
		sy += ys[i];
		sxx += xs[i] * xs[i];
		sxy += xs[i] * ys[i];
	}
	const xMean = n ? sx / n : 0;
	const yMean = n ? sy / n : 0;
	const centeredXX = xs.reduce((sum, x) => sum + (x - xMean) ** 2, 0);
	const denominator = centeredXX;
	const slope = denominator > 1e-9 ? xs.reduce((sum, x, i) => sum + (x - xMean) * (ys[i] - yMean), 0) / denominator : 0;
	const intercept = yMean - slope * xMean;
	let rss = 0;
	let tss = 0;
	for (let i = 0; i < n; i += 1) {
		const predicted = intercept + slope * xs[i];
		rss += (ys[i] - predicted) ** 2;
		tss += (ys[i] - yMean) ** 2;
	}
	const variance = n > 2 ? rss / (n - 2) : 0;
	const sigma = Math.sqrt(Math.max(0, variance));
	return {
		slope,
		intercept,
		r2: tss > 1e-9 ? 1 - rss / tss : 1,
		sigma,
		xMean,
		sxx: centeredXX
	};
}
function averageIntervalMs$1(prepared) {
	if (prepared.length < 2) return 0;
	const recent = prepared.slice(-21);
	const diffs = [];
	for (let i = 1; i < recent.length; i += 1) {
		const diff = recent[i].timestamp - recent[i - 1].timestamp;
		if (diff > 0) diffs.push(diff);
	}
	return diffs.length ? average(diffs) : 0;
}
/**
* 对最后一个压缩点之后的当前段做增长拟合。
* 样本 >= 12 时先用中位绝对偏差剔除离群点，再回归。
*/
function computeGrowthFit(prepared, compactions) {
	const segStart = compactions.length ? compactions[compactions.length - 1].index : 0;
	const segment = prepared.slice(segStart);
	const n = segment.length;
	const interval = averageIntervalMs$1(prepared);
	if (!n) return {
		model: "recent-mean",
		c0: 0,
		delta: 0,
		sigma: 0,
		r2: 0,
		n: 0,
		segStart,
		lastPrompt: 0,
		avgIntervalMs: interval,
		xMean: 0,
		sxx: 0
	};
	const y = segment.map((entry) => entry.prompt);
	const lastPrompt = y[n - 1];
	if (n === 1) return {
		model: "recent-mean",
		c0: lastPrompt,
		delta: 0,
		sigma: Math.max(1, lastPrompt * .01),
		r2: 0,
		n,
		segStart,
		lastPrompt,
		avgIntervalMs: interval,
		xMean: 0,
		sxx: 0
	};
	if (n === 2) {
		const delta = Math.max(0, y[1] - y[0]);
		return {
			model: "linear",
			c0: y[0],
			delta,
			sigma: Math.max(1, standardDeviation(y), lastPrompt * .01),
			r2: 0,
			n,
			segStart,
			lastPrompt,
			avgIntervalMs: interval,
			xMean: .5,
			sxx: .5
		};
	}
	let xs = y.map((_, index) => index);
	let ys = y.slice();
	if (n >= 12) {
		const med = median(y);
		const mad = medianAbsoluteDeviation(y) * 1.4826;
		if (mad > 0) {
			const filtered = y.map((value, index) => ({
				value,
				index
			})).filter((point) => Math.abs(point.value - med) <= 3 * mad);
			if (filtered.length >= 6) {
				xs = filtered.map((point) => point.index);
				ys = filtered.map((point) => point.value);
			}
		}
	}
	const fit = regression(xs, ys);
	const sigmaFloor = Math.max(1, lastPrompt * .01);
	const sigma = Math.max(fit.sigma, sigmaFloor);
	if (fit.r2 < .35 && n >= 6) {
		const recent = y.slice(-Math.min(5, n));
		return {
			model: "recent-mean",
			c0: median(recent),
			delta: 0,
			sigma: Math.max(standardDeviation(recent), sigmaFloor),
			r2: fit.r2,
			n,
			segStart,
			lastPrompt,
			avgIntervalMs: interval,
			xMean: 0,
			sxx: 0
		};
	}
	return {
		model: "linear",
		c0: Math.max(0, fit.intercept),
		delta: Math.max(0, fit.slope),
		sigma,
		r2: fit.r2,
		n,
		segStart,
		lastPrompt,
		avgIntervalMs: interval,
		xMean: fit.xMean,
		sxx: fit.sxx
	};
}
/** 当前段内第 offset 轮的拟合 prompt（offset 从当前段起点算） */
function promptAt(fit, offset) {
	if (fit.model === "recent-mean") return Math.max(0, fit.c0);
	return Math.max(0, fit.c0 + fit.delta * offset);
}
/** 95% 预测区间半宽 */
function predictionBand(fit, offset) {
	if (fit.n <= 0) return 0;
	const base = fit.sigma * Math.sqrt(1 + 1 / fit.n);
	if (fit.model === "recent-mean" || fit.sxx <= 1e-9) return 1.96 * base;
	const distance = offset - fit.xMean;
	const factor = Math.sqrt(1 + 1 / fit.n + distance * distance / fit.sxx);
	return 1.96 * fit.sigma * factor;
}
/** 全量历史的有效缓存命中率（hit / (hit + miss)） */
function computeGlobalHitRate$1(history) {
	let hit = 0;
	let samples = 0;
	for (const entry of history || []) {
		if (!isReliableCacheSample(entry)) continue;
		const h = Math.max(0, Number(entry?.cache_hit_tokens) || 0);
		const m = Math.max(0, Number(entry?.cache_miss_tokens) || 0);
		if (h + m <= 0) continue;
		hit += h;
		samples += h + m;
	}
	return samples > 0 ? clamp01$1(hit / samples) : null;
}
/** 指定模型的有效缓存命中率 */
function computeModelHitRate$1(history, model) {
	let hit = 0;
	let samples = 0;
	for (const entry of history || []) {
		if ((entry?.model || "") !== model) continue;
		if (!isReliableCacheSample(entry)) continue;
		const h = Math.max(0, Number(entry?.cache_hit_tokens) || 0);
		const m = Math.max(0, Number(entry?.cache_miss_tokens) || 0);
		if (h + m <= 0) continue;
		hit += h;
		samples += h + m;
	}
	return samples > 0 ? clamp01$1(hit / samples) : null;
}
function pickWeightedHitRate(entries) {
	const recent = entries.slice(-10);
	let hit = 0;
	let samples = 0;
	for (const entry of recent) {
		if (entry.hitRate == null || entry.cacheSamples <= 0) continue;
		hit += entry.hit;
		samples += entry.cacheSamples;
	}
	return samples > 0 ? {
		rate: clamp01$1(hit / samples),
		samples
	} : null;
}
/**
* 命中率测算：
* 1. 当前段有有效样本 → token 加权（最近 10 个有效样本）；
* 2. 当前段无、但对话更早有样本 → 用对话最近的有效样本；
* 3. 完全没有样本 → 按选项回退（全站/同模型/手动），都没有则为 0。
*/
function computeHitEstimate(prepared, compactions, fallback) {
	const segStart = compactions.length ? compactions[compactions.length - 1].index : 0;
	const segmentData = prepared.slice(segStart).filter((entry) => entry.hitRate != null && entry.cacheSamples > 0);
	const allData = prepared.filter((entry) => entry.hitRate != null && entry.cacheSamples > 0);
	const segmentPick = pickWeightedHitRate(segmentData);
	if (segmentPick) return {
		rate: segmentPick.rate,
		source: "data",
		samples: segmentPick.samples,
		segmentSamples: segmentData.length,
		hasData: true
	};
	const allPick = pickWeightedHitRate(allData);
	if (allPick) return {
		rate: allPick.rate,
		source: "data",
		samples: allPick.samples,
		segmentSamples: 0,
		hasData: true
	};
	if (fallback.mode === "manual" && fallback.manualRate != null) return {
		rate: clamp01$1(fallback.manualRate),
		source: "manual",
		samples: 0,
		segmentSamples: 0,
		hasData: false
	};
	if (fallback.mode === "model" && fallback.modelRate != null) return {
		rate: clamp01$1(fallback.modelRate),
		source: "model",
		samples: 0,
		segmentSamples: 0,
		hasData: false
	};
	if (fallback.globalRate != null) return {
		rate: clamp01$1(fallback.globalRate),
		source: "global",
		samples: 0,
		segmentSamples: 0,
		hasData: false
	};
	return {
		rate: 0,
		source: "none",
		samples: 0,
		segmentSamples: 0,
		hasData: false
	};
}
/** 输出 token 估计：当前段非截断样本的中位数，MAD 作为波动半宽 */
function computeOutputEstimate(prepared, compactions) {
	const segStart = compactions.length ? compactions[compactions.length - 1].index : 0;
	const segment = prepared.slice(segStart);
	const excluded = prepared.filter((entry) => entry.truncated).length;
	const segmentCandidates = segment.filter((entry) => !entry.truncated && entry.output > 0);
	const allCandidates = prepared.filter((entry) => !entry.truncated && entry.output > 0);
	const list = (segmentCandidates.length ? segmentCandidates : allCandidates).slice(-10);
	if (!list.length) return {
		value: 0,
		low: 0,
		high: 0,
		samples: 0,
		excluded
	};
	const values = list.map((entry) => entry.output);
	const med = median(values);
	const mad = medianAbsoluteDeviation(values) * 1.4826;
	const spread = mad > 0 ? mad : Math.max(0, quantile(values, .75) - quantile(values, .25)) / 2;
	return {
		value: med,
		low: Math.max(0, med - spread),
		high: med + spread,
		samples: values.length,
		excluded
	};
}
/**
* 压缩预测：用最近一次压缩的“压缩前段长度”作为周期。
* 即使只有一次压缩，也能给出下次压缩的估计。
*/
function computeCompactionForecast(prepared, compactions) {
	if (!compactions.length) return {
		detected: false,
		count: 0,
		lastRound: null,
		period: null,
		retention: null,
		postHitRate: null,
		segmentAge: prepared.length,
		roundsUntilNext: null,
		nextRound: null,
		medianGap: null
	};
	const last = compactions[compactions.length - 1];
	const currentRound = prepared.length;
	const period = last.gapRounds > 0 ? last.gapRounds : null;
	const segmentAge = Math.max(0, currentRound - last.round);
	const roundsUntilNext = period != null ? Math.max(1, period - segmentAge) : null;
	const retention = last.before > 0 ? Math.max(.05, Math.min(.95, last.after / last.before)) : null;
	const medianGap = compactions.length >= 2 ? median(compactions.map((point) => point.gapRounds)) : null;
	return {
		detected: true,
		count: compactions.length,
		lastRound: last.round,
		period,
		retention,
		postHitRate: last.postHitRate,
		segmentAge,
		roundsUntilNext,
		nextRound: roundsUntilNext != null ? currentRound + roundsUntilNext : null,
		medianGap
	};
}
function buildHistoryPoints(prepared, compactions) {
	const compactionRounds = new Set(compactions.map((point) => point.round));
	let cumulative = 0;
	return prepared.map((entry) => {
		cumulative += entry.cost;
		return {
			round: entry.round,
			timestamp: entry.timestamp,
			input: entry.prompt,
			hit: entry.hit,
			miss: entry.miss,
			output: entry.output,
			cost: entry.cost,
			cumulativeCost: cumulative,
			hitRate: entry.hitRate,
			compaction: compactionRounds.has(entry.round)
		};
	});
}
function projectRounds(prepared, fit, hit, output, pricing, ctxLimit, compactionForecast, compactionEnabled, maxRounds) {
	const out = [];
	const currentRound = prepared.length;
	let cumulative = prepared.reduce((sum, entry) => sum + entry.cost, 0);
	let factor = 1;
	let currentHit = hit.rate;
	const retention = compactionForecast.retention ?? .5;
	let nextCompactionRound = compactionEnabled && compactionForecast.detected ? compactionForecast.nextRound : null;
	for (let k = 0; k < maxRounds; k += 1) {
		const round = currentRound + k + 1;
		const offset = fit.n + k;
		const base = promptAt(fit, offset);
		const baseBand = predictionBand(fit, offset);
		let input = base * factor;
		let overLimit = ctxLimit != null && input > ctxLimit;
		let isCompaction = false;
		if (compactionEnabled && nextCompactionRound != null && round >= nextCompactionRound) {
			isCompaction = true;
			factor *= retention;
			input = base * factor;
			currentHit = compactionForecast.postHitRate ?? hit.rate;
			nextCompactionRound = compactionForecast.period != null ? round + compactionForecast.period : null;
		} else if (compactionEnabled && compactionForecast.postHitRate != null && currentHit < hit.rate) currentHit = Math.min(hit.rate, currentHit + (hit.rate - currentHit) * .35);
		const hitRate = clamp01$1(currentHit);
		const hitTokens = input * hitRate;
		const missTokens = input * (1 - hitRate);
		let cost = null;
		let costLow = null;
		let costHigh = null;
		if (pricing) {
			const costAt = (rate) => (input * rate * pricing.hit + input * (1 - rate) * pricing.miss + output.value * pricing.output) / 1e6;
			cost = costAt(hitRate);
			const low = costAt(clamp01$1(hitRate + .1));
			const high = costAt(clamp01$1(hitRate - .1));
			costLow = Math.min(low, high);
			costHigh = Math.max(low, high);
			cumulative += cost;
		}
		const band = baseBand * factor;
		out.push({
			round,
			input,
			inputLow: Math.max(0, input - band),
			inputHigh: input + band,
			hit: hitTokens,
			miss: missTokens,
			output: output.value,
			hitRate,
			cost,
			costLow,
			costHigh,
			cumulativeCost: pricing ? cumulative : null,
			compaction: isCompaction,
			overLimit
		});
		if (overLimit) break;
	}
	return out;
}
/**
* 构建完整预测序列。历史点完整保留，未来点按 horizon 生成。
* 无任何有效历史时返回 null。
*/
function buildForecastSeries(history, options) {
	const prepared = prepareEntries(history);
	if (!prepared.length) return null;
	const compactions = detectCompactions(prepared);
	const fit = computeGrowthFit(prepared, compactions);
	const hit = computeHitEstimate(prepared, compactions, options.hitFallback);
	const output = computeOutputEstimate(prepared, compactions);
	const compactionForecast = computeCompactionForecast(prepared, compactions);
	const historyPoints = buildHistoryPoints(prepared, compactions);
	const horizon = Math.max(1, Math.floor(options.horizon) || 10);
	const future = projectRounds(prepared, fit, hit, output, options.pricing, options.ctxLimit, compactionForecast, options.compaction, horizon);
	const first = future[0];
	const last = prepared[prepared.length - 1];
	const totalCost = prepared.reduce((sum, entry) => sum + entry.cost, 0);
	const next = first ? {
		input: first.input,
		inputLow: first.inputLow,
		inputHigh: first.inputHigh,
		output: first.output,
		hitRate: first.hitRate,
		cost: first.cost,
		costLow: first.costLow,
		costHigh: first.costHigh
	} : {
		input: promptAt(fit, fit.n),
		inputLow: promptAt(fit, fit.n),
		inputHigh: promptAt(fit, fit.n),
		output: output.value,
		hitRate: hit.rate,
		cost: null,
		costLow: null,
		costHigh: null
	};
	return {
		prepared,
		history: historyPoints,
		future,
		compactions,
		fit,
		hit,
		output,
		compactionForecast,
		currentRound: prepared.length,
		currentPrompt: last?.prompt || 0,
		totalCost,
		averageCost: prepared.length ? totalCost / prepared.length : 0,
		next
	};
}
/**
* 逐轮模拟余额可支撑轮数。与图表共用 projectRounds，保证口径一致。
* 返回 null 表示无法估算（价格未知）。
*/
function simulateRemainingRounds(budget, series, options, maxRounds = 1e4) {
	if (!options.pricing) return null;
	if (!Number.isFinite(budget) || budget <= 0) return {
		R: 0,
		low: 0,
		high: 0,
		ctxLimited: false
	};
	const run = (deltaScale, hitDelta) => {
		const fit = {
			...series.fit,
			delta: series.fit.delta * deltaScale
		};
		const hit = {
			...series.hit,
			rate: clamp01$1(series.hit.rate + hitDelta)
		};
		const points = projectRounds(series.prepared, fit, hit, series.output, options.pricing, options.ctxLimit, series.compactionForecast, options.compaction, maxRounds);
		let spent = 0;
		let rounds = 0;
		let ctxLimited = false;
		for (const point of points) {
			if (point.overLimit) {
				ctxLimited = true;
				break;
			}
			if (point.cost == null) break;
			if (spent + point.cost > budget) break;
			spent += point.cost;
			rounds += 1;
		}
		return {
			R: rounds,
			ctxLimited
		};
	};
	const base = run(1, 0);
	const optimistic = run(.5, .05);
	const pessimistic = run(1.5, -.05);
	return {
		R: base.R,
		low: Math.min(base.R, pessimistic.R),
		high: Math.max(base.R, optimistic.R),
		ctxLimited: base.ctxLimited
	};
}
/**
* 上下文可支撑轮数。
* - 未启用压缩预测：按当前段 Δ 线性外推；
* - 启用且检测到压缩：返回 null，由“距下次压缩”表达（压缩会主动回落）。
*/
function contextRoundsFor(series, ctxLimit, compactionEnabled) {
	if (!ctxLimit) return null;
	if (compactionEnabled && series.compactionForecast.detected) return null;
	if (series.fit.delta <= 0) return null;
	const remain = ctxLimit - series.currentPrompt;
	return remain <= 0 ? 0 : Math.max(0, Math.floor(remain / series.fit.delta));
}
//#endregion
//#region src/stats/model-efficiency.ts
/**
* 模型效率/性价比聚合 — 纯函数。
*
* 输入输出比只说明“单位产出的上下文开销”，不能单独代表便宜；
* 每 1k 输出 token 成本才是产出成本的直接度量。两者并列展示。
*/
function clamp01(value) {
	if (!Number.isFinite(value)) return 0;
	return Math.max(0, Math.min(1, value));
}
function compareNullableAsc(a, b) {
	if (a == null && b == null) return 0;
	if (a == null) return 1;
	if (b == null) return -1;
	return a - b;
}
/**
* 按模型聚合效率指标，默认按每 1k 输出成本升序（无价排最后）。
*/
function aggregateModelEfficiency(history, options = {}) {
	const prepared = prepareEntries(history);
	const map = /* @__PURE__ */ new Map();
	for (const entry of prepared) {
		const model = entry.model || "unknown";
		let acc = map.get(model);
		if (!acc) {
			acc = {
				model,
				rounds: 0,
				inputTokens: 0,
				outputTokens: 0,
				totalTokens: 0,
				cost: 0,
				inputCost: 0,
				outputCost: 0,
				hit: 0,
				hitSamples: 0
			};
			map.set(model, acc);
		}
		acc.rounds += 1;
		acc.inputTokens += entry.prompt;
		acc.outputTokens += entry.output;
		acc.totalTokens += entry.total;
		acc.cost += entry.cost;
		acc.inputCost += entry.inputCost;
		acc.outputCost += entry.outputCost;
		if (entry.cacheSamples > 0) {
			acc.hit += entry.hit;
			acc.hitSamples += entry.cacheSamples;
		}
	}
	const rows = [];
	for (const acc of map.values()) {
		const price = options.priceForModel ? options.priceForModel(acc.model) : null;
		const priced = acc.cost > 0 || acc.inputCost > 0 || acc.outputCost > 0;
		const ioRatio = acc.outputTokens > 0 ? acc.inputTokens / acc.outputTokens : null;
		const outputShare = acc.totalTokens > 0 ? acc.outputTokens / acc.totalTokens : 0;
		const costPer1kOutput = priced && acc.outputTokens > 0 ? acc.cost / acc.outputTokens * 1e3 : null;
		const avgCost = priced && acc.rounds > 0 ? acc.cost / acc.rounds : null;
		const hitRate = acc.hitSamples > 0 ? clamp01(acc.hit / acc.hitSamples) : null;
		let cacheSaving = null;
		if (price && price.miss > 0 && acc.inputTokens > 0 && (acc.cost > 0 || acc.inputCost > 0)) {
			const expected = acc.inputTokens * price.miss / 1e6;
			if (expected > 0) cacheSaving = clamp01(1 - acc.inputCost / expected);
		}
		rows.push({
			model: acc.model,
			rounds: acc.rounds,
			inputTokens: acc.inputTokens,
			outputTokens: acc.outputTokens,
			totalTokens: acc.totalTokens,
			cost: acc.cost,
			inputCost: acc.inputCost,
			outputCost: acc.outputCost,
			ioRatio,
			outputShare,
			costPer1kOutput,
			avgCost,
			hitRate,
			cacheSaving,
			priced
		});
	}
	rows.sort((a, b) => {
		const byCost = compareNullableAsc(a.costPer1kOutput, b.costPer1kOutput);
		if (byCost !== 0) return byCost;
		const byRatio = compareNullableAsc(a.ioRatio, b.ioRatio);
		if (byRatio !== 0) return byRatio;
		return a.model.localeCompare(b.model);
	});
	return rows;
}
//#endregion
//#region src/data/computed.ts
/**
* 统一计算层 — 所有展示/统计的唯一来源
* 禁止在 UI 中直接对 history 做过滤/求和，所有派生在此定义
*/
var STATS_FILTER_ALL = "__all__";
var STATS_FILTER_UNKNOWN = "__unknown__";
/** 对话筛选的动态项：按「当前打开的对话」过滤，打开面板时现场解析，不存具体 chatId */
var STATS_FILTER_CURRENT_CHAT = "__current_chat__";
function numberValue(value) {
	const n = typeof value === "number" ? value : parseFloat(String(value));
	return Number.isFinite(n) ? n : 0;
}
function filterStatsHistory(entries, filter = {}) {
	return (entries || []).filter((entry) => {
		if (!entry) return false;
		if (filter.start || filter.end) {
			const day = localDay(entry.timestamp);
			if (filter.start && day < filter.start) return false;
			if (filter.end && day > filter.end) return false;
		}
		if (filter.model && filter.model !== "__all__") {
			const models = Array.isArray(filter.model) ? filter.model : [filter.model];
			if (!models.length || !models.includes(entry.model)) return false;
		}
		if (filter.chat && filter.chat !== "__all__") {
			if (filter.chat === "__current_chat__") {
				const current = getCurrentChatIdForStore();
				if (!current || (entry.chatId ?? null) !== current) return false;
			} else if (filter.chat === "__null__") {
				if (entry.chatId) return false;
			} else if ((entry.chatId ?? null) !== filter.chat) return false;
		}
		if (filter.endpoint && filter.endpoint !== "__all__") {
			if (filter.endpoint === "__unknown__") {
				if (entry.endpointId) return false;
			} else if (entry.endpointId !== filter.endpoint) return false;
		}
		if (filter.requestType && filter.requestType !== "__all__") {
			if (!matchesRequestType(entry, filter.requestType)) return false;
		}
		if (filter.credential && filter.credential !== "__all__") {
			if (filter.credential === "__unknown__") {
				if (entry.credentialId) return false;
			} else if (entry.credentialId !== filter.credential) return false;
		}
		return true;
	});
}
function addLabelCollisionSuffix(options) {
	const counts = /* @__PURE__ */ new Map();
	for (const option of options) counts.set(option.label, (counts.get(option.label) || 0) + 1);
	return options.map((option) => {
		if (option.unknown || (counts.get(option.label) || 0) < 2) return option;
		return {
			...option,
			label: `${option.label} · ${option.id.slice(0, 4)}`
		};
	});
}
function getEndpointFilterOptions(history) {
	const map = /* @__PURE__ */ new Map();
	for (const entry of history || []) {
		const unknown = !entry?.endpointId;
		const id = unknown ? STATS_FILTER_UNKNOWN : entry.endpointId;
		const timestamp = Number(entry?.timestamp) || 0;
		const label = unknown ? "未记录接入" : entry.endpointLabel || `接入 ${String(id).slice(0, 6)}`;
		const current = map.get(id);
		if (!current) map.set(id, {
			id,
			label,
			count: 1,
			unknown,
			lastSeen: timestamp
		});
		else {
			current.count++;
			if (timestamp >= current.lastSeen && label) {
				current.label = label;
				current.lastSeen = timestamp;
			}
		}
	}
	const options = Array.from(map.values()).map(({ id, label, count, unknown }) => ({
		id,
		label,
		count,
		unknown
	}));
	options.sort((a, b) => Number(!!a.unknown) - Number(!!b.unknown) || a.label.localeCompare(b.label, "zh-CN"));
	return addLabelCollisionSuffix(options);
}
function getCredentialFilterOptions(history, endpoint = STATS_FILTER_ALL) {
	const map = /* @__PURE__ */ new Map();
	for (const entry of history || []) {
		if (endpoint === "__unknown__") {
			if (entry?.endpointId) continue;
		} else if (endpoint !== "__all__" && entry?.endpointId !== endpoint) continue;
		const unknown = !entry?.credentialId;
		const id = unknown ? STATS_FILTER_UNKNOWN : entry.credentialId;
		const timestamp = Number(entry?.timestamp) || 0;
		const label = unknown ? "未识别密钥" : entry.credentialLabel || `密钥 ${String(id).slice(0, 6)}`;
		const current = map.get(id);
		if (!current) map.set(id, {
			id,
			label,
			count: 1,
			unknown,
			lastSeen: timestamp
		});
		else {
			current.count++;
			if (timestamp >= current.lastSeen && label) {
				current.label = label;
				current.lastSeen = timestamp;
			}
		}
	}
	return addLabelCollisionSuffix(Array.from(map.values()).sort((a, b) => b.lastSeen - a.lastSeen || a.label.localeCompare(b.label, "zh-CN")).map(({ id, label, count, unknown }) => ({
		id,
		label,
		count,
		unknown
	})));
}
function computeOverview(balanceWalletId = "all", historyOverride) {
	const s = getSelectedSave();
	if (!s) return {
		balanceText: "¥0.00 CNY",
		hasBalance: false,
		walletBalanceCount: 0,
		totalCost: 0,
		totalTokens: 0,
		hit: 0,
		miss: 0,
		output: 0,
		hitRate: 0,
		savings: 0,
		inputCost: 0,
		outputCost: 0,
		avgCost: 0,
		avgTokens: 0,
		avgDuration: 0,
		avgRate: 0,
		avgTtft: 0,
		rounds: 0,
		remainingRounds: null,
		avgInputCost: 0,
		avgInputTokens: 0,
		avgOutputCost: 0,
		avgOutputTokens: 0,
		avgThinkTime: 0,
		avgThinkTokens: 0,
		avgHitRate: 0,
		latestHitRate: null,
		maxOutput: 0,
		maxInput: 0,
		maxTotal: 0,
		avgThinkRatio: 0,
		truncationRate: 0
	};
	const totalCost = s.total_cost || 0;
	const totalTokens = s.total_tokens || 0;
	const hist = historyOverride || s.history || [];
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
	const hitRate = viewHit + viewMiss > 0 ? viewHit / (viewHit + viewMiss) * 100 : 0;
	let savings = 0;
	try {
		for (const h of hist) savings += calcSavings({
			timestamp: h.timestamp,
			model: h.model,
			prompt_cache_hit_tokens: h.cache_hit_tokens || 0,
			prompt_cache_miss_tokens: h.cache_miss_tokens || 0,
			completion_tokens: h.completion_tokens || 0
		}, state$2.settings, findWalletForHistory(state$2.wallets, h));
	} catch {}
	const rounds = viewRounds;
	let avgCostSum = 0, avgCostCnt = 0, avgTokensSum = 0, avgTokensCnt = 0;
	let avgDurationSum = 0, avgDurationCnt = 0, avgRateSum = 0, avgRateCnt = 0, avgTtftSum = 0, avgTtftCnt = 0;
	let avgInputCostSum = 0, avgInputCostCnt = 0, avgInputTokensSum = 0, avgInputTokensCnt = 0;
	let avgOutputCostSum = 0, avgOutputCostCnt = 0, avgOutputTokensSum = 0, avgOutputTokensCnt = 0;
	let avgThinkTimeSum = 0, avgThinkTimeCnt = 0, avgThinkTokensSum = 0, avgThinkTokensCnt = 0;
	let avgHitRateSum = 0, avgHitRateCnt = 0;
	let latestCacheEntry = null;
	let maxOutput = 0, maxInput = 0, maxTotal = 0, sumThink = 0, sumOut = 0, truncCnt = 0;
	for (const h of hist) {
		const cost = numberValue(h.cost);
		if (cost > 0) {
			avgCostSum += cost;
			avgCostCnt++;
		}
		const tokens = numberValue(h.total_tokens);
		if (tokens > 0) {
			avgTokensSum += tokens;
			avgTokensCnt++;
		}
		if (isReliablePerformanceSample(h)) {
			const duration = numberValue(h.duration);
			if (duration > 0) {
				avgDurationSum += duration;
				avgDurationCnt++;
			}
			const rate = numberValue(h.tokenRate);
			if (rate > 0) {
				avgRateSum += rate;
				avgRateCnt++;
			}
			const ttft = numberValue(h.ttft);
			if (ttft > 0) {
				avgTtftSum += ttft;
				avgTtftCnt++;
			}
			const thinkTime = h.thinkTime || 0;
			if (thinkTime > 0) {
				avgThinkTimeSum += thinkTime;
				avgThinkTimeCnt++;
			}
			const thinkTokens = h.thinkTokens || 0;
			if (thinkTokens > 0) {
				avgThinkTokensSum += thinkTokens;
				avgThinkTokensCnt++;
			}
		}
		const inputCost = numberValue(h.input_cost);
		if (inputCost > 0) {
			avgInputCostSum += inputCost;
			avgInputCostCnt++;
		}
		const inputTokens = numberValue(h.cache_hit_tokens) + numberValue(h.cache_miss_tokens);
		if (inputTokens > 0) {
			avgInputTokensSum += inputTokens;
			avgInputTokensCnt++;
		}
		const outputCost = numberValue(h.output_cost);
		if (outputCost > 0) {
			avgOutputCostSum += outputCost;
			avgOutputCostCnt++;
		}
		const outputTokens = numberValue(h.completion_tokens);
		if (outputTokens > 0) {
			avgOutputTokensSum += outputTokens;
			avgOutputTokensCnt++;
		}
		if (isReliableCacheSample(h)) {
			if (!latestCacheEntry || h.timestamp > latestCacheEntry.timestamp) latestCacheEntry = h;
			const ch = h.cache_hit_tokens || 0, tot = ch + (h.cache_miss_tokens || 0);
			const hitRate = tot > 0 ? ch / tot * 100 : 0;
			if (hitRate > 0) {
				avgHitRateSum += hitRate;
				avgHitRateCnt++;
			}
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
	const avgDuration = avgDurationCnt ? avgDurationSum / avgDurationCnt / 1e3 : 0;
	const avgRate = avgRateCnt ? avgRateSum / avgRateCnt : 0;
	const avgTtft = avgTtftCnt ? avgTtftSum / avgTtftCnt / 1e3 : 0;
	const avgInputCost = avgInputCostCnt ? avgInputCostSum / avgInputCostCnt : 0;
	const avgInputTokens = avgInputTokensCnt ? avgInputTokensSum / avgInputTokensCnt : 0;
	const avgOutputCost = avgOutputCostCnt ? avgOutputCostSum / avgOutputCostCnt : 0;
	const avgOutputTokens = avgOutputTokensCnt ? avgOutputTokensSum / avgOutputTokensCnt : 0;
	const avgThinkTime = avgThinkTimeCnt ? avgThinkTimeSum / avgThinkTimeCnt / 1e3 : 0;
	const avgThinkTokens = avgThinkTokensCnt ? avgThinkTokensSum / avgThinkTokensCnt : 0;
	const avgHitRate = avgHitRateCnt ? avgHitRateSum / avgHitRateCnt : 0;
	let latestHitRate = null;
	if (latestCacheEntry) {
		const ch = latestCacheEntry.cache_hit_tokens || 0, tot = ch + (latestCacheEntry.cache_miss_tokens || 0);
		latestHitRate = tot > 0 ? ch / tot * 100 : 0;
	}
	const avgThinkRatio = sumOut > 0 ? sumThink / sumOut * 100 : 0;
	const truncationRate = hist.length ? truncCnt / hist.length * 100 : 0;
	const ignored = new Set(state$2.walletIgnored || []);
	const activeWallets = (state$2.wallets || []).filter((wallet) => !ignored.has(wallet.id));
	const selectedWallet = balanceWalletId !== "all" ? activeWallets.find((wallet) => wallet.id === balanceWalletId) || null : null;
	const balanceWallets = selectedWallet ? [selectedWallet] : activeWallets;
	let balanceCny = null;
	let walletBalanceCount = 0;
	for (const wallet of balanceWallets) {
		const value = walletBalanceToCny(wallet, getWalletExchangeRate());
		if (value == null) continue;
		walletBalanceCount++;
		balanceCny = (balanceCny ?? 0) + value;
	}
	if (balanceCny == null && !selectedWallet) {
		const legacy = state$2.customBalance || state$2.balance?.balance;
		const value = legacy != null && legacy !== "" ? parseFloat(String(legacy)) : NaN;
		if (Number.isFinite(value)) {
			balanceCny = value;
			walletBalanceCount = 1;
		}
	}
	let remainingRounds = null;
	try {
		const balNum = balanceCny == null ? NaN : balanceCny;
		if (!isNaN(balNum) && hist.length) {
			const alpha = .3;
			let ewma = null;
			for (let i = hist.length - 1; i >= 0; i--) {
				const h = hist[i];
				if (selectedWallet && h.walletId !== selectedWallet.id) continue;
				ewma = ewma === null ? h.cost || 0 : alpha * (h.cost || 0) + .7 * ewma;
			}
			if (ewma !== null && ewma > 0) remainingRounds = Math.floor(balNum / ewma);
		}
	} catch {}
	return {
		balanceText: (() => {
			try {
				return formatMoney(balanceCny == null ? 0 : balanceCny, 2);
			} catch {
				return "¥" + (balanceCny || 0).toFixed(2) + " CNY";
			}
		})(),
		hasBalance: balanceCny != null,
		walletBalanceCount,
		totalCost: viewTotalCost,
		totalTokens: viewTotalTokens,
		hit: viewHit,
		miss: viewMiss,
		output: viewOutput,
		hitRate,
		savings,
		inputCost: viewInputCost,
		outputCost: viewOutputCost,
		avgCost,
		avgTokens,
		avgDuration,
		avgRate,
		avgTtft,
		rounds,
		remainingRounds,
		avgInputCost,
		avgInputTokens,
		avgOutputCost,
		avgOutputTokens,
		avgThinkTime,
		avgThinkTokens,
		avgHitRate,
		latestHitRate,
		maxOutput,
		maxInput,
		maxTotal,
		avgThinkRatio,
		truncationRate
	};
}
function computeChatStats(hist) {
	const s = getSelectedSave();
	const history = hist ?? (s?.history || []);
	if (!history.length) return [];
	const map = /* @__PURE__ */ new Map();
	for (const h of history) {
		const cid = h.chatId ?? null;
		const cname = h.chatName ?? null;
		const key = cid ?? "__null__";
		if (!map.has(key)) map.set(key, {
			chatId: cid,
			chatName: cname,
			count: 0,
			hit: 0,
			miss: 0,
			out: 0,
			total: 0,
			cost: 0
		});
		const e = map.get(key);
		if (cname && !e.chatName) e.chatName = cname;
		e.count++;
		e.hit += h.cache_hit_tokens || 0;
		e.miss += h.cache_miss_tokens || 0;
		e.out += h.completion_tokens || 0;
		e.total += h.total_tokens || 0;
		e.cost += h.cost || 0;
	}
	const rows = Array.from(map.values()).map((e) => {
		let display = e.chatName || "";
		if (!display) {
			if (e.chatId) display = e.chatId.length > 18 ? e.chatId.slice(0, 8) + "…" + e.chatId.slice(-4) : e.chatId;
			else display = "未分组/旧数据";
		}
		const totIn = e.hit + e.miss;
		const avgHitRate = totIn > 0 ? e.hit / totIn * 100 : 0;
		return {
			chatId: e.chatId,
			chatName: e.chatName,
			displayName: display,
			count: e.count,
			hit: e.hit,
			miss: e.miss,
			out: e.out,
			total: e.total,
			cost: e.cost,
			avgTokens: e.count ? e.total / e.count : 0,
			avgHitRate
		};
	});
	rows.sort((a, b) => b.total - a.total);
	return rows;
}
function computeStatsFour(filtered) {
	if (!filtered || !filtered.length) return {
		avgCost: 0,
		avgTokens: 0,
		avgDuration: 0,
		avgRate: 0,
		avgTtft: 0,
		avgInputCost: 0,
		avgInputTokens: 0,
		avgOutputCost: 0,
		avgOutputTokens: 0,
		avgThinkTime: 0,
		avgThinkTokens: 0,
		avgHitRate: 0,
		latestHitRate: null,
		maxOutput: 0,
		maxInput: 0,
		maxTotal: 0,
		avgThinkRatio: 0,
		truncationRate: 0,
		rounds: 0
	};
	const rounds = filtered.length;
	const cacheFour = filtered.filter((h) => isReliableCacheSample(h));
	let costSum = 0, costCnt = 0, tokensSum = 0, tokensCnt = 0, durSum = 0, durCnt = 0, rateSum = 0, rateCnt = 0;
	let inputCostSum = 0, inputCostCnt = 0, inputTokensSum = 0, inputTokensCnt = 0, outputCostSum = 0, outputCostCnt = 0, outputTokensSum = 0, outputTokensCnt = 0;
	let ttftSum = 0, ttftCnt = 0;
	let thinkTimeSum = 0, thinkTokensSum = 0, thinkTimeCnt = 0, thinkTokensCnt = 0;
	let hitRateSum = 0, hitRateCnt = 0;
	let maxOutput = 0, maxInput = 0, maxTotal = 0;
	let sumThink = 0, sumOut = 0, truncCnt = 0;
	for (const h of filtered) {
		const cost = numberValue(h.cost);
		if (cost > 0) {
			costSum += cost;
			costCnt++;
		}
		const tokens = numberValue(h.total_tokens);
		if (tokens > 0) {
			tokensSum += tokens;
			tokensCnt++;
		}
		const perfOk = isReliablePerformanceSample(h);
		const duration = perfOk ? numberValue(h.duration) : 0;
		if (duration > 0) {
			durSum += duration;
			durCnt++;
		}
		const rate = perfOk ? numberValue(h.tokenRate) : 0;
		if (rate > 0) {
			rateSum += rate;
			rateCnt++;
		}
		const inputCost = numberValue(h.input_cost);
		if (inputCost > 0) {
			inputCostSum += inputCost;
			inputCostCnt++;
		}
		const inputTokens = numberValue(h.cache_hit_tokens) + numberValue(h.cache_miss_tokens);
		if (inputTokens > 0) {
			inputTokensSum += inputTokens;
			inputTokensCnt++;
		}
		const outputCost = numberValue(h.output_cost);
		if (outputCost > 0) {
			outputCostSum += outputCost;
			outputCostCnt++;
		}
		const outputTokens = numberValue(h.completion_tokens);
		if (outputTokens > 0) {
			outputTokensSum += outputTokens;
			outputTokensCnt++;
		}
		if (perfOk && (h.ttft || 0) > 0) {
			ttftSum += h.ttft;
			ttftCnt++;
		}
		if (perfOk && (h.thinkTime || 0) > 0) {
			thinkTimeSum += h.thinkTime;
			thinkTimeCnt++;
		}
		if (perfOk && (h.thinkTokens || 0) > 0) {
			thinkTokensSum += h.thinkTokens;
			thinkTokensCnt++;
		}
		if (isReliableCacheSample(h)) {
			const ch = h.cache_hit_tokens || 0, tot = ch + (h.cache_miss_tokens || 0);
			if (tot > 0) {
				hitRateSum += ch / tot * 100;
				hitRateCnt++;
			}
		}
		const out = h.completion_tokens || 0, inp = (h.cache_hit_tokens || 0) + (h.cache_miss_tokens || 0), totTok = h.total_tokens || 0;
		if (out > maxOutput) maxOutput = out;
		if (inp > maxInput) maxInput = inp;
		if (totTok > maxTotal) maxTotal = totTok;
		sumThink += h.thinkTokens || 0;
		sumOut += h.completion_tokens || 0;
		if (isTruncatedOf(h)) truncCnt++;
	}
	return {
		avgCost: costCnt ? costSum / costCnt : 0,
		avgTokens: tokensCnt ? tokensSum / tokensCnt : 0,
		avgDuration: durCnt ? durSum / durCnt / 1e3 : 0,
		avgRate: rateCnt ? rateSum / rateCnt : 0,
		avgTtft: ttftCnt ? ttftSum / ttftCnt / 1e3 : 0,
		avgInputCost: inputCostCnt ? inputCostSum / inputCostCnt : 0,
		avgInputTokens: inputTokensCnt ? inputTokensSum / inputTokensCnt : 0,
		avgOutputCost: outputCostCnt ? outputCostSum / outputCostCnt : 0,
		avgOutputTokens: outputTokensCnt ? outputTokensSum / outputTokensCnt : 0,
		avgThinkTime: thinkTimeCnt ? thinkTimeSum / thinkTimeCnt / 1e3 : 0,
		avgThinkTokens: thinkTokensCnt ? thinkTokensSum / thinkTokensCnt : 0,
		avgHitRate: hitRateCnt ? hitRateSum / hitRateCnt : 0,
		latestHitRate: (() => {
			if (!cacheFour.length) return null;
			const latest = [...cacheFour].sort((a, b) => b.timestamp - a.timestamp)[0];
			const ch = latest.cache_hit_tokens || 0, tot = ch + (latest.cache_miss_tokens || 0);
			return tot > 0 ? ch / tot * 100 : 0;
		})(),
		maxOutput,
		maxInput,
		maxTotal,
		avgThinkRatio: sumOut > 0 ? sumThink / sumOut * 100 : 0,
		truncationRate: truncCnt / rounds * 100,
		rounds
	};
}
/** 全量历史有效缓存命中率；无样本时返回 null */
function computeGlobalHitRate(history) {
	return computeGlobalHitRate$1(history || []);
}
/** 指定模型的有效缓存命中率；无样本时返回 null */
function computeModelHitRate(history, model) {
	return computeModelHitRate$1(history || [], model);
}
/** 模型效率对比（按每 1k 输出成本升序，无价排最后） */
function computeModelEfficiency(history, options = {}) {
	return aggregateModelEfficiency(history || [], options);
}
//#endregion
//#region src/ui/sort-header.ts
/**
* 表头排序：点击带 data-sort-key 的表头切换排序（同列切换升/降序，换列回到降序）。
*
* 用量统计的「模型汇总」与用量概览的「按对话统计」共用这一份实现，
* 保证交互、指示箭头与悬停高亮完全一致；排序本身由各表自己按业务字段映射。
*/
/** 表头容器：只认表头里带 data-sort-key 的列（首列名称列保持不可排序） */
function sortableHeaders(doc, tableId) {
	try {
		const table = doc.getElementById(tableId);
		if (!table) return [];
		return Array.from(table.querySelectorAll("thead th[data-sort-key]"));
	} catch {
		return [];
	}
}
/** 重绘排序指示（当前排序列加粗 + 箭头，其余列复原） */
function paintSortHeader(doc, tableId, state) {
	const ths = sortableHeaders(doc, tableId);
	for (const th of ths) {
		th.style.color = "";
		th.style.fontWeight = "";
		const ind = th.querySelector(".aus-sort-ind");
		if (ind) ind.textContent = "";
	}
	if (!state.key) return;
	const cur = ths.find((th) => th.getAttribute("data-sort-key") === state.key);
	if (!cur) return;
	cur.style.color = "var(--ds-text)";
	cur.style.fontWeight = "600";
	const ind = cur.querySelector(".aus-sort-ind");
	if (ind) ind.innerHTML = state.dir === "asc" ? icon("chevron-up", 14) : icon("chevron-down", 14);
}
/**
* 绑定表头点击排序（幂等：同一张表只绑一次，表头由首屏模板渲染、不会被重绘）。
* @param onChange 状态变化后触发重绘，由调用方用最近一次数据重新渲染表体
*/
function bindSortableHeaders(doc, tableId, state, onChange) {
	const table = doc.getElementById(tableId);
	if (!table || table._ausSortBound) return;
	const ths = sortableHeaders(doc, tableId);
	if (!ths.length) return;
	table._ausSortBound = true;
	for (const th of ths) {
		const key = th.getAttribute("data-sort-key");
		if (!key) continue;
		th.style.cursor = "pointer";
		th.style.userSelect = "none";
		th.addEventListener("click", () => {
			if (state.key === key) state.dir = state.dir === "asc" ? "desc" : "asc";
			else {
				state.key = key;
				state.dir = "desc";
			}
			paintSortHeader(doc, tableId, state);
			try {
				onChange();
			} catch {}
		});
		th.addEventListener("mouseenter", () => {
			if (key !== state.key) th.style.color = "var(--ds-text)";
		});
		th.addEventListener("mouseleave", () => {
			if (key !== state.key) th.style.color = "";
		});
	}
}
/**
* 按状态排序：未选列时原样返回；相等值按 tie 文本升序稳定兜底，避免顺序抖动。
* @param pick 从行里取该列的可比较数值
*/
function sortRows(rows, state, pick, tie) {
	const key = state.key;
	if (!key) return rows;
	const dir = state.dir === "asc" ? 1 : -1;
	return [...rows].sort((a, b) => {
		const av = Number(pick(a, key)) || 0;
		const bv = Number(pick(b, key)) || 0;
		if (av === bv) return tie(a).localeCompare(tie(b));
		return (av - bv) * dir;
	});
}
//#endregion
//#region src/ui/chat-visibility.ts
/**
* 对话显隐偏好（纯展示偏好，localStorage）。
*
* 定位与 `filter-prefs.ts` / `chart-prefs.ts` 一致：不进 `settings`、不参与导出与
* WebDAV 同步，也不影响任何统计口径——隐藏只是让该对话不出现在某个展示位置，
* 热力图、统计页、历史页、趋势预测、能耗评分等全部照旧按全量历史计算。
*
* 两个互相独立的隐藏集合：
* - `hidden`：概览「按对话统计」表格里不列出；
* - `hiddenPickers`：统计页/历史页/趋势预测页的「对话」下拉胶囊里不列出。
*   胶囊只是少一个可选项，数据统计口径不变（已选中的对话仍按全量计算）。
*
* 存储形态：`{ hidden: string[], hiddenPickers: string[] }`，元素是「对话键」而不是
* chatId 原值：无 chatId 的记录（旧数据/未分组）统一用 `NULL_CHAT_KEY`，与
* `data/computed.ts#computeChatStats` 内部的聚合键保持一致，这样没有 chatId 的
* 那一行也能被单独隐藏。旧版只有 `{ hidden }` 的数据照常读取，缺的集合视为空。
*
* 默认可关闭：轮数 ≤ `DEFAULT_HIDDEN_MAX_ROUNDS` 的对话（试聊、废聊）在两个位置都
* 默认隐藏，不写任何偏好就能让列表干净。默认值只压「没有人为选择」的情况——
* 显式隐藏 > 显式显示（`shown` / `shownPickers`）> 轮数默认值，用户单独打开一次就
* 记一条显式显示，此后一直显示；点「全部显示」则一次性把默认会藏的对话全部记为显示。
*
* 读写全部包 try/catch：宿主禁用存储或隐私模式下静默退化为内存态
* （本次会话有效，刷新后回到全部显示），不影响功能可用性。
*/
var CHAT_VISIBILITY_KEY = "aus_chat_visibility_v1";
/** 无 chatId 的记录（旧数据/未分组）在所有统计里共用的聚合键 */
var NULL_CHAT_KEY = "__null__";
/** chatId → 存储键：空值统一落到 NULL_CHAT_KEY */
function chatVisibilityKey(chatId) {
	return chatId ? String(chatId) : NULL_CHAT_KEY;
}
/** 校验并去重：只保留非空字符串，非法输入一律丢弃 */
function normalizeHiddenKeys(value) {
	if (!Array.isArray(value)) return [];
	const out = [];
	for (const item of value) {
		if (typeof item !== "string" || !item) continue;
		if (!out.includes(item)) out.push(item);
	}
	return out;
}
/** 校验整份偏好：缺字段、脏字段一律回落为空数组（兼容旧版只有 hidden 的数据） */
function normalizePrefs(value) {
	const raw = value ?? {};
	return {
		hidden: normalizeHiddenKeys(raw.hidden),
		hiddenPickers: normalizeHiddenKeys(raw.hiddenPickers),
		shown: normalizeHiddenKeys(raw.shown),
		shownPickers: normalizeHiddenKeys(raw.shownPickers)
	};
}
function storage$6() {
	try {
		const store = globalThis.localStorage;
		if (!store || typeof store.getItem !== "function" || typeof store.setItem !== "function") return null;
		store.getItem(CHAT_VISIBILITY_KEY);
		return store;
	} catch {
		return null;
	}
}
/** 内存态兜底（localStorage 不可用时本次会话仍可切换） */
var memoryPrefs$1 = null;
/** 读取整份偏好（每次返回新对象，调用方可安全修改） */
function readPrefs() {
	const store = storage$6();
	if (!store) return normalizePrefs(memoryPrefs$1 ?? {});
	try {
		const raw = store.getItem(CHAT_VISIBILITY_KEY);
		if (!raw) return {
			hidden: [],
			hiddenPickers: [],
			shown: [],
			shownPickers: []
		};
		return normalizePrefs(JSON.parse(raw));
	} catch {
		return {
			hidden: [],
			hiddenPickers: [],
			shown: [],
			shownPickers: []
		};
	}
}
function writePrefs(prefs) {
	const clean = normalizePrefs(prefs);
	memoryPrefs$1 = clean;
	const store = storage$6();
	if (!store) return;
	try {
		store.setItem(CHAT_VISIBILITY_KEY, JSON.stringify(clean));
	} catch {}
}
function listOf$1(prefs, target) {
	return target === "picker" ? prefs.hiddenPickers : prefs.hidden;
}
function shownListOf(prefs, target) {
	return target === "picker" ? prefs.shownPickers : prefs.shown;
}
/** 把一对集合写回指定位置（内部用，写完由调用方统一 writePrefs） */
function applyPair(prefs, target, hidden, shown) {
	if (target === "picker") {
		prefs.hiddenPickers = normalizeHiddenKeys(hidden);
		prefs.shownPickers = normalizeHiddenKeys(shown);
	} else {
		prefs.hidden = normalizeHiddenKeys(hidden);
		prefs.shown = normalizeHiddenKeys(shown);
	}
}
/**
* 是否属于「轮数默认隐藏」：1 ~ DEFAULT_HIDDEN_MAX_ROUNDS 轮。
* 0 / 负数 / 非数字（拿不到轮数）一律不算，避免误吞数据不全的行。
*/
function isDefaultHiddenByRounds(rounds) {
	const n = Number(rounds);
	if (!Number.isFinite(n) || n <= 0) return false;
	return n <= 5;
}
/** 该对话在该位置是否被隐藏（入参是存储键） */
function isHiddenFor(target, key, rounds = Number.POSITIVE_INFINITY) {
	const prefs = readPrefs();
	if (listOf$1(prefs, target).includes(key)) return true;
	if (shownListOf(prefs, target).includes(key)) return false;
	return isDefaultHiddenByRounds(rounds);
}
/** 设置某个对话键在某位置的显隐 */
function setHiddenFor(target, key, hidden, rounds = Number.POSITIVE_INFINITY) {
	if (!key) return;
	const prefs = readPrefs();
	const hiddenList = listOf$1(prefs, target).slice();
	const shownList = shownListOf(prefs, target).slice();
	let changed = false;
	if (hidden) {
		if (!hiddenList.includes(key)) {
			hiddenList.push(key);
			changed = true;
		}
		const at = shownList.indexOf(key);
		if (at >= 0) {
			shownList.splice(at, 1);
			changed = true;
		}
	} else {
		const at = hiddenList.indexOf(key);
		if (at >= 0) {
			hiddenList.splice(at, 1);
			changed = true;
		}
		if (isDefaultHiddenByRounds(rounds) && !shownList.includes(key)) {
			shownList.push(key);
			changed = true;
		}
	}
	if (!changed) return;
	applyPair(prefs, target, hiddenList, shownList);
	writePrefs(prefs);
}
/** 一次写入多个键的显隐（「全部隐藏 / 全部显示」用，避免逐条读写存储） */
function setAllHiddenFor(target, keys, hidden) {
	const clean = normalizeHiddenKeys(keys);
	const prefs = readPrefs();
	const current = listOf$1(prefs, target).slice();
	const shown = shownListOf(prefs, target).slice();
	if (hidden) {
		const merged = current.slice();
		for (const key of clean) if (!merged.includes(key)) merged.push(key);
		applyPair(prefs, target, merged, shown.filter((key) => !clean.includes(key)));
	} else {
		const drop = new Set(clean);
		applyPair(prefs, target, current.filter((key) => !drop.has(key)), shown);
	}
	writePrefs(prefs);
}
/**
* 「全部显示」：清掉显式隐藏，并把轮数 ≤ DEFAULT_HIDDEN_MAX_ROUNDS（本来默认会藏）
* 的对话逐条记为显式显示。传全量行，保证点一次就真的全部出现。
*/
function revealAllFor(target, rows) {
	const prefs = readPrefs();
	const shown = [];
	for (const row of rows) {
		if (!row || !row.key) continue;
		if (isDefaultHiddenByRounds(row.rounds)) shown.push(row.key);
	}
	applyPair(prefs, target, [], shown);
	writePrefs(prefs);
}
/** 读出某位置的两份集合（一次渲染只读一次存储） */
function visibilitySets(target) {
	const prefs = readPrefs();
	return {
		hidden: new Set(listOf$1(prefs, target)),
		shown: new Set(shownListOf(prefs, target))
	};
}
/** 行 → 对话键（默认取 ChatSummaryRow.chatId） */
var defaultRowKey = (row) => chatVisibilityKey(row?.chatId ?? null);
/** 行 → 轮数（按对话统计与下拉可选对话都用 count：该对话的用量记录条数） */
var defaultRowRounds = (row) => Number(row?.count ?? row?.rounds ?? 0) || 0;
/**
* 过滤出应当展示的行（纯函数，按入参顺序、不改变排序与原型）。
* 判定顺序：显式隐藏 > 显式显示（压默认）> 轮数 ≤ DEFAULT_HIDDEN_MAX_ROUNDS 默认隐藏。
* 轮数涨过阈值且用户没手动关过时自动恢复——默认值从不写进 hidden 集合。
*/
function filterByVisibility(target, rows, keyOf = defaultRowKey, roundsOf = defaultRowRounds) {
	const { hidden, shown } = visibilitySets(target);
	return rows.filter((row) => {
		const key = keyOf(row);
		if (hidden.has(key)) return false;
		if (shown.has(key)) return true;
		return !isDefaultHiddenByRounds(roundsOf(row));
	});
}
/** 该位置「看不见」的行数（显式隐藏 + 被默认规则藏起来的），用于徽标与底注 */
function countHiddenFor(target, rows, keyOf = defaultRowKey, roundsOf = defaultRowRounds) {
	const { hidden, shown } = visibilitySets(target);
	let count = 0;
	for (const row of rows) {
		const key = keyOf(row);
		if (hidden.has(key)) {
			count++;
			continue;
		}
		if (shown.has(key)) continue;
		if (isDefaultHiddenByRounds(roundsOf(row))) count++;
	}
	return count;
}
/**
* 过滤出应当出现在「按对话统计」表中的行（纯函数，按入参顺序、不改变排序）。
* 传 keyOf 便于测试与复用；默认按 ChatSummaryRow.chatId 取键、按 count 取轮数。
*/
function filterVisibleRows(rows, keyOf = defaultRowKey, roundsOf = defaultRowRounds) {
	return filterByVisibility("table", rows, keyOf, roundsOf);
}
/**
* 过滤出应当出现在「对话」下拉胶囊里的选项（纯函数，按入参顺序）。
* 默认按选项的 chatId 取键、按 count 取轮数；历史页选项自带 `id`（已是对话键），传 keyOf 取它。
*/
function filterPickerRows(rows, keyOf = defaultRowKey, roundsOf = defaultRowRounds) {
	return filterByVisibility("picker", rows, keyOf, roundsOf);
}
var STEPS = [
	{
		base: 1e3,
		suffix: "K"
	},
	{
		base: 1e6,
		suffix: "M"
	},
	{
		base: 1e9,
		suffix: "B"
	}
];
function toNumber(value) {
	const n = Number(value);
	return Number.isFinite(n) ? n : 0;
}
/** 完整千分位：999 → 999，1234567 → 1,234,567 */
function formatTokenFull(value) {
	return Math.round(toNumber(value)).toLocaleString("zh-CN");
}
function roundCompact(scaled) {
	return scaled >= 100 ? Math.round(scaled) : Number(scaled.toFixed(1));
}
/** 强制缩写：一万以下原样千分位，一万起 K / M / B */
function formatTokenCompact(value) {
	const n = toNumber(value);
	const abs = Math.abs(n);
	if (abs < 1e4) return formatTokenFull(n);
	const sign = n < 0 ? "-" : "";
	let index = 0;
	for (let i = 0; i < STEPS.length; i += 1) if (abs >= STEPS[i].base) index = i;
	let rounded = roundCompact(abs / STEPS[index].base);
	while (index < STEPS.length - 1 && rounded >= 1e3) {
		index += 1;
		rounded = roundCompact(abs / STEPS[index].base);
	}
	return sign + String(rounded) + STEPS[index].suffix;
}
/** 开关感知：unit 为 compact 时缩写，否则完整千分位 */
function formatToken(value, unit = "full") {
	return unit === "compact" ? formatTokenCompact(value) : formatTokenFull(value);
}
/** 从设置里取当前口径；字段缺失 / 非布尔一律按完整数字（老用户升级后行为不变） */
function tokenUnitOf(settings) {
	return settings && settings.tokenUnitCompact === true ? "compact" : "full";
}
/**
* title 属性用的完整值：缩写态下让鼠标悬停仍能看到精确数字（缩写不可用于对账）。
* 完整态不需要 title 时返回空串，调用方据此决定是否写属性。
*/
function tokenTitle(value, unit) {
	return unit === "compact" ? formatTokenFull(value) : "";
}
//#endregion
//#region src/ui/chat-summary-table.ts
/** 排序状态：key 为 null 时保持数据源默认顺序（总 Tokens 倒序） */
var sortState = {
	key: null,
	dir: "desc"
};
/** 最近一次渲染的数据，供点击表头时就地重排，避免重新聚合 */
var lastRows = [];
var TABLE_ID = "aus-chat-summary-overview";
var TBODY_ID = "aus-chat-summary-tbody";
/** 列 → 可比较数值（导出以便单测，保持与表头 data-sort-key 一一对应） */
function pickChatSortValue(row, key) {
	switch (key) {
		case "count": return row.count;
		case "hit": return row.hit;
		case "miss": return row.miss;
		case "out": return row.out;
		case "total": return row.total;
		case "cost": return row.cost;
		case "avgTokens": return row.avgTokens;
		case "avgHitRate": return row.avgHitRate;
		default: return 0;
	}
}
/** 绑定表头排序（幂等），点击后按最近一次数据重排重绘 */
function bindChatSummarySort(doc) {
	bindSortableHeaders(doc, TABLE_ID, sortState, () => {
		renderChatSummaryTable(doc, lastRows);
	});
	paintSortHeader(doc, TABLE_ID, sortState);
}
/** 概览表格标题右侧「管理对话」按钮上的隐藏计数（0 个时整块隐藏） */
function paintChatManageBadge(doc) {
	const badge = doc.getElementById("aus-chat-manage-count");
	if (!badge) return;
	const hidden = countHiddenFor("table", lastRows);
	badge.textContent = hidden ? "已隐藏 " + hidden + " 个" : "";
	badge.style.display = hidden ? "inline" : "none";
}
/** 渲染表体：先按当前排序状态排序，未选列时保持入参顺序 */
function renderChatSummaryTable(doc, rows) {
	const tbody = doc.getElementById(TBODY_ID);
	if (!tbody) return;
	lastRows = rows || [];
	try {
		bindChatSummarySort(doc);
	} catch {}
	try {
		paintChatManageBadge(doc);
	} catch {}
	if (!lastRows.length) {
		tbody.innerHTML = "<tr><td colspan=\"9\" style=\"text-align:center;padding:16px;color:var(--ds-text-3);\">暂无数据</td></tr>";
		return;
	}
	const visible = filterVisibleRows(lastRows);
	if (!visible.length) {
		tbody.innerHTML = "<tr><td colspan=\"9\" style=\"text-align:center;padding:16px;color:var(--ds-text-3);\">全部对话都已隐藏 · 点击右上角「管理对话」恢复显示</td></tr>";
		return;
	}
	const sorted = sortRows(visible, sortState, pickChatSortValue, (row) => row.displayName);
	const unit = tokenUnitOf(state$2.settings);
	const tokenCell = (value) => {
		const text = formatToken(value, unit);
		const full = tokenTitle(value, unit);
		return full ? "<span title=\"" + full + " tokens\">" + text + "</span>" : text;
	};
	tbody.innerHTML = sorted.map((r) => {
		const avgRate = r.avgHitRate > 0 ? r.avgHitRate.toFixed(1) + "%" : "—";
		const colorRate = r.avgHitRate >= 50 ? "var(--ds-green)" : r.avgHitRate > 0 ? "var(--ds-text)" : "var(--ds-text-3)";
		let costTxt = "¥" + r.cost.toFixed(4);
		try {
			costTxt = formatMoney(r.cost, 4);
		} catch {}
		return [
			"<tr style=\"border-bottom:1px solid var(--ds-card);\">",
			"<td style=\"padding:6px 8px;text-align:left;color:var(--ds-text);font-weight:500;max-width:160px;overflow:hidden;text-overflow:ellipsis;\" title=\"" + esc$3(r.chatId || "null") + "\">" + esc$3(r.displayName) + "</td>",
			"<td style=\"padding:6px 8px;text-align:right;\">" + r.count + "</td>",
			"<td style=\"padding:6px 8px;text-align:right;color:#0BA25E;\">" + tokenCell(r.hit) + "</td>",
			"<td style=\"padding:6px 8px;text-align:right;color:#DC2626;\">" + tokenCell(r.miss) + "</td>",
			"<td style=\"padding:6px 8px;text-align:right;color:var(--aus-token-output);\">" + tokenCell(r.out) + "</td>",
			"<td style=\"padding:6px 8px;text-align:right;font-weight:600;\">" + tokenCell(r.total) + "</td>",
			"<td style=\"padding:6px 8px;text-align:right;color:var(--ds-text);\">" + costTxt + "</td>",
			"<td style=\"padding:6px 8px;text-align:right;\">" + tokenCell(Math.round(r.avgTokens)) + "</td>",
			"<td style=\"padding:6px 8px;text-align:right;color:" + colorRate + ";\">" + avgRate + "</td>",
			"</tr>"
		].join("");
	}).join("");
}
//#endregion
//#region src/data/annual-achievements.ts
/** 成长类 / 趣味类徽章：满足条件才点亮，按固定顺序返回 */
function buildAnnualBadges(report, tavern) {
	const badges = [];
	if (!report.hasData) return badges;
	const add = (id, icon, name, desc, lit) => {
		if (lit) badges.push({
			id,
			icon,
			name,
			desc
		});
	};
	add("requests1k", "💬", "千锤百炼", "一年发出 1000 次请求", report.totalRequests >= 1e3);
	add("requests10k", "🔁", "万次呼唤", "一年发出 10000 次请求", report.totalRequests >= 1e4);
	add("days100", "🏠", "常驻居民", "一年活跃 100 天", report.activeDays >= 100);
	add("days200", "🌤️", "半载常客", "一年活跃 200 天", report.activeDays >= 200);
	add("days300", "🌳", "年度全勤", "一年活跃 300 天", report.activeDays >= 300);
	add("night", "🌙", "夜猫子", "23–5 点的请求占比 20% 以上", report.nightRatio >= .2);
	add("streak", "🗓️", "从不鸽你", "连续活跃 30 天以上", report.longestActiveStreak >= 30);
	add("models3", "🔮", "模型尝鲜者", "用过 3 个以上模型", report.models.count >= 3);
	add("models10", "🧪", "模型收藏家", "用过 10 个以上模型", report.models.count >= 10);
	add("loyal", "💘", "专一之人", "最爱的模型占了全年一半以上的请求", report.models.topShare >= .5);
	add("cache", "⚡", "古希腊掌管缓存的神", "缓存命中率 30% 以上", report.billing.cacheHitRate >= .3);
	add("sessions20", "🧵", "多线叙事者", "今年在 20 个以上会话里周旋", report.sessions.count >= 20);
	add("roles10", "🎭", "角色卡漫游者", "和 10 位以上角色对过戏", report.roles.count >= 10);
	add("roles30", "🃏", "角色卡收藏家", "和 30 位以上角色对过戏", report.roles.count >= 30);
	add("tokens1m", "📚", "百万 Token 俱乐部", "全年消耗 100 万 tokens 以上", report.totalTokens >= 1e6);
	add("truncate", "✂️", "截断克星", "全年 100 次以上请求，没有一次回答被截断", report.totalRequests >= 100 && report.health.truncated === 0);
	if (tavern) {
		const written = tavern.userChars + tavern.aiChars;
		const avgUserChars = tavern.userMessages > 0 ? tavern.userChars / tavern.userMessages : 0;
		add("swipes100", "🧶", "世界线编织者", "重选了 100 次世界线", tavern.swipes >= 100);
		add("swipes500", "🎰", "重 roll 狂魔", "重选了 500 次世界线", tavern.swipes >= 500);
		add("words100k", "📜", "万字解析", "你和角色们今年一共写了 10 万字", written >= 1e5);
		add("words1m", "📖", "百万字俱乐部", "你和角色们今年一共写了 100 万字", written >= 1e6);
		add("group", "🎪", "群聊导演", "今年在群聊里留下了消息", tavern.groupMessages > 0);
		add("thinker", "🤔", "雷霆大思考", "内心戏写了 10 万字以上", tavern.reasoningChars >= 1e5);
		add("writer", "✍️", "长篇撰写享受者", "平均每条消息 60 字以上", tavern.userMessages >= 20 && avgUserChars >= 60);
		add("quick", "⏩", "继续！", "平均每条消息不到 15 字——「继续」永不过时", tavern.userMessages >= 50 && avgUserChars <= 15);
	}
	return badges;
}
var SHARE_TEMPLATE_IDS = [
	"neon",
	"paper",
	"ticket",
	"grid"
];
var SHARE_TEMPLATE_NAMES = {
	neon: "霓虹夜行",
	paper: "日光纸感",
	ticket: "热感小票",
	grid: "赛博网格"
};
var SHARE_FONT_IDS = [
	"sans",
	"serif",
	"kai",
	"mono"
];
var SHARE_FONT_NAMES = {
	sans: "现代黑体",
	serif: "宋体书卷",
	kai: "楷体手写",
	mono: "等宽终端"
};
var SHARE_COLOR_KEYS = [
	"bg1",
	"bg2",
	"accent",
	"ink",
	"muted",
	"closing"
];
var SHARE_COPY_LIMIT = {
	eyebrow: 60,
	title: 40,
	subtitle: 120,
	closing: 360,
	footer: 60,
	chipsTitle: 40
};
var SHARE_WIDTH_MAX = 2400;
var SHARE_WIDTH_DEFAULT = 1080;
var SHARE_SCALE_MIN = .75;
var SHARE_SCALE_MAX = 1.5;
var SHARE_BG_OPACITY_MIN = .1;
var SHARE_BG_OPACITY_DEFAULT = .5;
var SHARE_STORAGE_KEY = "aus_annual_share_v1";
/** 不依赖具体报告也能确定的默认值 */
var DEFAULT_SHARE_CONFIG = {
	template: "neon",
	items: [
		"requests",
		"tokens",
		"roles",
		"topRole"
	],
	signature: "",
	eyebrow: "API USAGE · 年度报告",
	title: "年度报告",
	subtitle: "",
	closing: "2027，下一页见。",
	footer: "Api-Usage · 年度报告",
	chipsTitle: "年度热词",
	chips: [],
	font: "sans",
	width: SHARE_WIDTH_DEFAULT,
	padding: 76,
	scale: 1,
	colors: null,
	stars: true,
	planet: true,
	watermark: true,
	bgImage: "",
	bgImageOpacity: SHARE_BG_OPACITY_DEFAULT
};
function intText(n) {
	const v = Number(n);
	return Number.isFinite(v) ? Math.round(v).toLocaleString("zh-CN") : "0";
}
function moneyText$1(cny) {
	try {
		return formatMoney(cny || 0, 2);
	} catch {
		return "¥" + (cny || 0).toFixed(2);
	}
}
function clampNumber$1(raw, min, max, fallback) {
	if (raw === null || raw === void 0 || raw === "") return fallback;
	const n = typeof raw === "number" ? raw : Number(raw);
	if (!Number.isFinite(n)) return fallback;
	return Math.min(max, Math.max(min, n));
}
/** 单行文案：换行压成空格、连续空白合并、去控制字符，再按字符数截断 */
function cleanLine(raw, max) {
	const text = String(raw == null ? "" : raw).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
	return Array.from(text).slice(0, Math.max(0, max)).join("").trim();
}
/** 多行文案（结语）：保留换行，压掉行内多余空白与控制字符，再按字符数截断 */
function cleanMultiline(raw, max) {
	const text = String(raw == null ? "" : raw).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").split("\n").map((line) => line.trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
	return Array.from(text).slice(0, Math.max(0, max)).join("").trim();
}
/** 署名：单行、最多 SHARE_SIGNATURE_MAX 字 */
function cleanShareSignature(raw) {
	return cleanLine(raw, 16);
}
/** 依据报告与酒馆数据列出可上卡的数据项；缺数据的项直接不出现 */
function buildShareItems(report, tavern) {
	if (!report || !report.hasData) return [];
	const items = [];
	items.push({
		id: "requests",
		label: "发出请求",
		value: intText(report.totalRequests),
		unit: "次"
	});
	if (report.totalTokens > 0) items.push({
		id: "tokens",
		label: "消耗 tokens",
		value: formatTokenFull(report.totalTokens),
		unit: "tokens"
	});
	if (report.totalCost > 0) items.push({
		id: "cost",
		label: "全年花费",
		value: moneyText$1(report.totalCost),
		unit: ""
	});
	if (report.activeDays > 0) items.push({
		id: "days",
		label: "活跃天数",
		value: intText(report.activeDays),
		unit: "天"
	});
	if (report.roles.count > 0) items.push({
		id: "roles",
		label: "对过戏的角色",
		value: intText(report.roles.count),
		unit: "位"
	});
	const topRole = report.roles.top[0];
	if (topRole) items.push({
		id: "topRole",
		label: "最常聊的角色",
		value: topRole.name,
		unit: ""
	});
	const topModel = report.models.topModel;
	if (topModel) items.push({
		id: "topModel",
		label: "本命模型",
		value: topModel.model,
		unit: ""
	});
	if (report.latestTime) items.push({
		id: "night",
		label: "最晚还醒着",
		value: report.latestTime.time,
		unit: ""
	});
	if (tavern) {
		const word = tavern.words[0];
		if (word) items.push({
			id: "hotword",
			label: "年度热词",
			value: word.word,
			unit: ""
		});
		if (tavern.swipes > 0) items.push({
			id: "swipes",
			label: "重选世界线",
			value: intText(tavern.swipes),
			unit: "次"
		});
		if (tavern.aiChars > 0) items.push({
			id: "lines",
			label: "角色台词",
			value: intText(tavern.aiChars),
			unit: "字"
		});
	}
	const badges = buildAnnualBadges(report, tavern);
	if (badges.length > 0) items.push({
		id: "badges",
		label: "点亮徽章",
		value: intText(badges.length),
		unit: "枚"
	});
	return items;
}
/** 可以印到卡片上的标签候选：年度热词（带次数）在前，其次是人格标签（无次数） */
function buildShareChips(report, tavern) {
	const out = [];
	const seen = /* @__PURE__ */ new Set();
	const push = (text, count) => {
		const clean = cleanLine(text, 20);
		if (!clean || seen.has(clean) || out.length >= 16) return;
		seen.add(clean);
		out.push({
			text: clean,
			count: cleanLine(count, 12)
		});
	};
	const words = Array.isArray(tavern?.words) ? tavern.words : [];
	for (const w of words.slice(0, 8)) push(w?.word, w?.count ? "×" + intText(w.count) : "");
	const tags = Array.isArray(report?.persona?.tags) ? report.persona.tags : [];
	for (const tag of tags) push(tag, "");
	return out;
}
/** 默认文案：年份 + 年度关键词 + 结语祝福，都可以在工作室里改掉 */
function shareCopyDefaults(report) {
	const year = Number(report?.year) || 0;
	const keyword = cleanLine(report?.persona?.keyword, SHARE_COPY_LIMIT.subtitle);
	return {
		eyebrow: cleanLine(year ? "API USAGE · " + year : "API USAGE · 年度报告", SHARE_COPY_LIMIT.eyebrow),
		title: cleanLine(year ? String(year) : "年度报告", SHARE_COPY_LIMIT.title),
		subtitle: cleanLine(keyword ? "年度关键词 · " + keyword : "", SHARE_COPY_LIMIT.subtitle),
		closing: cleanMultiline(report?.closing?.blessing || DEFAULT_SHARE_CONFIG.closing, SHARE_COPY_LIMIT.closing),
		footer: DEFAULT_SHARE_CONFIG.footer,
		chipsTitle: DEFAULT_SHARE_CONFIG.chipsTitle
	};
}
/** 把报告 / 酒馆数据整理成工作室与画布需要的一份上下文 */
function shareContextOf(report, tavern) {
	const safeReport = report || {};
	return {
		items: buildShareItems(safeReport, tavern),
		chips: buildShareChips(safeReport, tavern),
		copy: shareCopyDefaults(safeReport)
	};
}
/** 只接受 #rrggbb；缺一项或格式不对就整体回落模板配色 */
function cleanShareColors(raw) {
	if (!raw || typeof raw !== "object") return null;
	const out = {};
	for (const key of SHARE_COLOR_KEYS) {
		const value = raw[key];
		if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) return null;
		out[key] = value.toLowerCase();
	}
	return out;
}
function cleanBgImage(raw) {
	const text = typeof raw === "string" ? raw : "";
	if (text.indexOf("data:image/") !== 0) return "";
	if (text.length > 24e5) return "";
	return text;
}
function cleanChips(raw) {
	if (!Array.isArray(raw)) return [];
	const out = [];
	const seen = /* @__PURE__ */ new Set();
	for (const item of raw) {
		if (!item || typeof item !== "object") continue;
		const text = cleanLine(item.text, 20);
		if (!text || seen.has(text)) continue;
		seen.add(text);
		out.push({
			text,
			count: cleanLine(item.count, 12)
		});
		if (out.length >= 8) break;
	}
	return out;
}
/**
* 把任意来源（上次的草稿 / 导入的模板 / 外部传入）归一成当前可用的合法配置：
* 模板与字体非法回默认、数据项只留可用并去重封顶、标签同样去重封顶、
* 文案按字段长度截断（缺字段用这份报告的默认文案补齐）、数值夹到各自区间、
* 自定义配色必须六色齐全才生效、背景图只收 data:image/ 且不能太大。
*/
function normalizeShareConfig(raw, ctx) {
	const source = raw && typeof raw === "object" ? raw : {};
	const context = ctx || {
		items: [],
		chips: [],
		copy: shareCopyDefaults(null)
	};
	const ids = (context.items || []).map((i) => i.id);
	const rawTemplate = typeof source.template === "string" ? source.template : "";
	const template = SHARE_TEMPLATE_IDS.indexOf(rawTemplate) >= 0 ? rawTemplate : DEFAULT_SHARE_CONFIG.template;
	const rawFont = typeof source.font === "string" ? source.font : "";
	const font = SHARE_FONT_IDS.indexOf(rawFont) >= 0 ? rawFont : DEFAULT_SHARE_CONFIG.font;
	const picked = [];
	const seen = /* @__PURE__ */ new Set();
	const gaveItems = Array.isArray(source.items);
	const rawItems = gaveItems ? source.items : DEFAULT_SHARE_CONFIG.items;
	const itemCap = gaveItems ? 6 : Math.min(6, 4);
	for (const id of rawItems) {
		if (typeof id !== "string") continue;
		if (seen.has(id) || ids.indexOf(id) < 0) continue;
		seen.add(id);
		picked.push(id);
		if (picked.length >= itemCap) break;
	}
	const copy = context.copy || shareCopyDefaults(null);
	const textOf = (key, multiline) => {
		const value = source[key];
		const limit = SHARE_COPY_LIMIT[key];
		if (typeof value === "string") return multiline ? cleanMultiline(value, limit) : cleanLine(value, limit);
		const fallback = copy[key];
		return multiline ? cleanMultiline(fallback, limit) : cleanLine(fallback, limit);
	};
	const chips = Array.isArray(source.chips) ? cleanChips(source.chips) : cleanChips((context.chips || []).slice(0, 4));
	const flag = (key) => {
		const value = source[key];
		return typeof value === "boolean" ? value : DEFAULT_SHARE_CONFIG[key];
	};
	return {
		template,
		items: picked,
		signature: cleanShareSignature(source.signature),
		eyebrow: textOf("eyebrow", false),
		title: textOf("title", false),
		subtitle: textOf("subtitle", false),
		closing: textOf("closing", true),
		footer: textOf("footer", false),
		chipsTitle: textOf("chipsTitle", false),
		chips,
		font,
		width: Math.round(clampNumber$1(source.width, 640, SHARE_WIDTH_MAX, SHARE_WIDTH_DEFAULT)),
		padding: Math.round(clampNumber$1(source.padding, 24, 220, 76)),
		scale: Math.round(clampNumber$1(source.scale, SHARE_SCALE_MIN, SHARE_SCALE_MAX, 1) * 100) / 100,
		colors: cleanShareColors(source.colors),
		stars: flag("stars"),
		planet: flag("planet"),
		watermark: flag("watermark"),
		bgImage: cleanBgImage(source.bgImage),
		bgImageOpacity: Math.round(clampNumber$1(source.bgImageOpacity, SHARE_BG_OPACITY_MIN, 1, SHARE_BG_OPACITY_DEFAULT) * 100) / 100
	};
}
/** 没有草稿时也能拿到一份针对这份报告的默认配置 */
function defaultShareConfig(ctx) {
	return normalizeShareConfig(null, ctx);
}
function storage$5() {
	try {
		const store = globalThis?.localStorage;
		return store && typeof store.getItem === "function" ? store : null;
	} catch {
		return null;
	}
}
/** 读本机分享卡草稿（只做 JSON 解析，合法性交给 normalizeShareConfig 判断） */
function readShareDraft() {
	try {
		const store = storage$5();
		if (!store) return null;
		const raw = store.getItem(SHARE_STORAGE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw);
		return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
	} catch {
		return null;
	}
}
/** 写本机分享卡草稿；配额不够（比如背景图太大）时返回 false，调用方提示导出模板备份 */
function writeShareDraft(config) {
	try {
		const store = storage$5();
		if (!store) return false;
		store.setItem(SHARE_STORAGE_KEY, JSON.stringify(config));
		return true;
	} catch {
		return false;
	}
}
/** 清掉本机分享卡草稿（恢复默认时用） */
function clearShareDraft() {
	try {
		storage$5()?.removeItem(SHARE_STORAGE_KEY);
	} catch {}
}
//#endregion
//#region src/ui/annual-share.ts
/**
* 年度报告分享卡工作室：canvas 自绘长图（宽度可调、高度随内容增长）+ 可自定义的编辑面板。
*
* - 参考本地「分享卡自由工坊」：文案、数据块、标签块、外观与画布分区编辑，改动立刻重画预览；
* - 只读年度报告与酒馆年度数据，不新增采集；草稿只存本机（读写走 data/annual-share 的草稿函数）；
* - 画布是独立视觉系统，色板写在 TEMPLATES 里（canvas 用不了 CSS 变量）；
* - 预览用 data URL 方便手机长按保存；保存走 <a download>，复制走 Clipboard API，失败给提示。
*/
var FONT_STACKS = {
	sans: "'PingFang SC','Microsoft YaHei','Noto Sans SC','Hiragino Sans GB',system-ui,-apple-system,sans-serif",
	serif: "'Songti SC','Noto Serif SC',SimSun,serif",
	kai: "KaiTi,STKaiti,'Kaiti SC',serif",
	mono: "'SFMono-Regular',Menlo,Consolas,'Courier New',monospace"
};
var COLOR_LABELS = {
	bg1: "背景起始",
	bg2: "背景结束",
	accent: "强调色",
	ink: "主文字",
	muted: "次要文字",
	closing: "结语颜色"
};
var TEMPLATES = {
	neon: {
		bg: [
			"#0b0818",
			"#241242",
			"#3a1250"
		],
		ink: "#f7f3ff",
		muted: "#b6abd9",
		accent: [
			"#ff9a66",
			"#ff4f9a",
			"#a78bfa"
		],
		closing: "#8be9fd",
		glyph: "🌌",
		decoration: "halo",
		font: "sans",
		swatch: "linear-gradient(135deg,#0b0818,#2d1552 55%,#6a1e6f)"
	},
	paper: {
		bg: [
			"#fffdf8",
			"#f6ecdd",
			"#efd9bd"
		],
		ink: "#201b15",
		muted: "#7b6a55",
		accent: [
			"#f26b3a",
			"#ef4f8b",
			"#7b5cff"
		],
		closing: "#2f6f4f",
		glyph: "🌾",
		decoration: "paper",
		font: "serif",
		swatch: "linear-gradient(135deg,#fffdf8,#f3e4cf 60%,#efd7bd)"
	},
	ticket: {
		bg: [
			"#f5efe4",
			"#e9dfcd",
			"#e1d5be"
		],
		ink: "#2b241b",
		muted: "#7a6a55",
		accent: [
			"#c2410c",
			"#b45309",
			"#8a5a2b"
		],
		closing: "#8a2c0a",
		glyph: "🎫",
		decoration: "ticket",
		font: "mono",
		swatch: "repeating-linear-gradient(135deg,#f5efe4 0 10px,#e6ddcc 10px 20px)"
	},
	grid: {
		bg: [
			"#03141c",
			"#05212a",
			"#03202a"
		],
		ink: "#e9fbff",
		muted: "#8fb6c4",
		accent: [
			"#3de0c1",
			"#3aa0ff",
			"#a78bfa"
		],
		closing: "#7ef9d8",
		glyph: "🛸",
		decoration: "grid",
		font: "sans",
		swatch: "linear-gradient(135deg,#03141c,#0a3340 50%,#0f3f52)"
	}
};
function hexToRgba(hex, alpha) {
	let h = String(hex || "").replace("#", "").trim();
	if (h.length === 3) h = h.split("").map((x) => x + x).join("");
	if (!/^[0-9a-f]{6}$/i.test(h)) return hex;
	const n = parseInt(h, 16);
	return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + alpha + ")";
}
function resolveTheme(cfg) {
	const tpl = TEMPLATES[cfg.template] || TEMPLATES.neon;
	const custom = cfg.colors;
	const ink = custom ? custom.ink : tpl.ink;
	return {
		bg: custom ? [
			custom.bg1,
			custom.bg2,
			custom.bg2
		] : tpl.bg,
		ink,
		muted: custom ? custom.muted : tpl.muted,
		accent: custom ? [
			custom.accent,
			custom.accent,
			custom.accent
		] : tpl.accent,
		closing: custom ? custom.closing : tpl.closing,
		surface: hexToRgba(ink, .07),
		line: hexToRgba(ink, .16),
		glyph: tpl.glyph,
		decoration: tpl.decoration,
		font: FONT_STACKS[cfg.font] || FONT_STACKS.sans
	};
}
/** 六色调色盘当前值：自定义配色优先，否则取所选样式的色板 */
function themeColorsOf(cfg) {
	const theme = resolveTheme(cfg);
	return {
		bg1: theme.bg[0],
		bg2: theme.bg[1],
		accent: theme.accent[0],
		ink: theme.ink,
		muted: theme.muted,
		closing: theme.closing
	};
}
function roundRectPath(ctx, x, y, w, h, r) {
	const rr = Math.min(r, w / 2, h / 2);
	ctx.beginPath();
	ctx.moveTo(x + rr, y);
	ctx.lineTo(x + w - rr, y);
	ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
	ctx.lineTo(x + w, y + h - rr);
	ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
	ctx.lineTo(x + rr, y + h);
	ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
	ctx.lineTo(x, y + rr);
	ctx.quadraticCurveTo(x, y, x + rr, y);
	ctx.closePath();
}
function setFont(ctx, weight, size, family) {
	ctx.font = weight + " " + size + "px " + family;
}
/** 按最大宽度逐字换行（中英文都能断），返回每行文本 */
function wrapText(ctx, text, weight, size, family, maxW) {
	const out = [];
	const limit = Math.max(24, maxW);
	setFont(ctx, weight, size, family);
	for (const paragraph of String(text == null ? "" : text).split(/\n/)) {
		if (!paragraph) {
			out.push("");
			continue;
		}
		let line = "";
		for (const ch of Array.from(paragraph)) {
			const next = line + ch;
			if (line && ctx.measureText(next).width > limit) {
				out.push(line);
				line = ch;
			} else line = next;
		}
		if (line) out.push(line);
	}
	return out;
}
/** 把一行文字缩到放得下：先缩字号，缩到下限还放不下再截断加省略号 */
function fitText(ctx, text, weight, size, family, maxW, minSize) {
	const limit = Math.max(24, maxW);
	let s = size;
	let t = String(text == null ? "" : text);
	setFont(ctx, weight, s, family);
	while (s > minSize && ctx.measureText(t).width > limit) {
		s = Math.max(minSize, s - Math.max(2, s * .08));
		setFont(ctx, weight, s, family);
	}
	if (ctx.measureText(t).width > limit) {
		const chars = Array.from(t);
		let cut = chars.length;
		let done = false;
		while (cut > 1) {
			const next = chars.slice(0, cut - 1).join("") + "…";
			if (ctx.measureText(next).width <= limit) {
				t = next;
				done = true;
				break;
			}
			cut -= 1;
		}
		if (!done) t = chars.slice(0, 1).join("") + "…";
	}
	return {
		size: s,
		text: t
	};
}
var LAYOUT_MIN_HEIGHT = 1200;
function layoutCard(ctx, W, cfg, theme, items) {
	const U = W / SHARE_WIDTH_DEFAULT * cfg.scale;
	const M = Math.min(Math.max(cfg.padding, 16), Math.max(16, Math.min(240, (W - 160) / 2)));
	const CW = Math.max(40, W - M * 2);
	const family = theme.font;
	const ops = [];
	const text = (t, x, y, weight, size, color, extra) => {
		ops.push({
			type: "text",
			text: t,
			x,
			y,
			weight,
			size,
			color,
			...extra || {}
		});
	};
	const headMax = CW - (cfg.planet ? Math.min(CW * .34, 230 * U) : 0);
	let y = M;
	if (cfg.eyebrow.trim()) {
		const fitted = fitText(ctx, cfg.eyebrow.trim(), "700", 34 * U, family, CW, 18 * U);
		text(fitted.text, M, y, "700", fitted.size, theme.accent[0]);
		y += fitted.size * 1.35 + 18 * U;
	}
	if (cfg.title.trim()) {
		const titleSize = 132 * U;
		for (const line of wrapText(ctx, cfg.title.trim(), "900", titleSize, family, headMax)) {
			if (!line) continue;
			text(line, M, y, "900", titleSize, theme.ink, { grad: theme.accent });
			y += titleSize * 1.08;
		}
		y += 14 * U;
	}
	if (cfg.subtitle.trim()) {
		const subSize = 40 * U;
		for (const line of wrapText(ctx, cfg.subtitle.trim(), "500", subSize, family, CW)) {
			if (!line) {
				y += subSize * .6;
				continue;
			}
			text(line, M, y, "500", subSize, theme.muted);
			y += subSize * 1.45;
		}
		y += 10 * U;
	}
	if (cfg.signature.trim()) {
		const sigSize = 32 * U;
		for (const line of wrapText(ctx, "—— " + cfg.signature.trim(), "600", sigSize, family, CW)) {
			if (!line) continue;
			text(line, M, y, "600", sigSize, theme.muted);
			y += sigSize * 1.45;
		}
	}
	y += 34 * U;
	if (items.length) {
		const cols = items.length > 1 ? 2 : 1;
		const gapX = 40 * U;
		const gapY = 44 * U;
		const cellW = cols === 2 ? (CW - gapX) / 2 : CW;
		for (let i = 0; i < items.length; i += cols) {
			let rowH = 0;
			for (let c = 0; c < cols; c++) {
				const item = items[i + c];
				if (!item) continue;
				const x = M + c * (cellW + gapX);
				const fitted = fitText(ctx, item.unit ? item.value + " " + item.unit : item.value, "900", 84 * U, family, cellW, 32 * U);
				const labelLines = item.label.trim() ? wrapText(ctx, item.label.trim(), "600", 28 * U, family, cellW) : [];
				const cellH = fitted.size * 1.12 + 8 * U + labelLines.length * 28 * U * 1.35;
				rowH = Math.max(rowH, cellH);
				text(fitted.text, x, y, "900", fitted.size, theme.ink);
				let ly = y + fitted.size * 1.12 + 8 * U;
				for (const line of labelLines) {
					if (line) text(line, x, ly, "600", 28 * U, theme.accent[1] || theme.accent[0]);
					ly += 28 * U * 1.35;
				}
			}
			y += rowH + gapY;
		}
		y += 8 * U;
	}
	const chips = cfg.chips.filter((c) => c.text.trim());
	if (chips.length) {
		if (cfg.chipsTitle.trim()) {
			text(cfg.chipsTitle.trim(), M, y, "600", 30 * U, theme.accent[0]);
			y += 30 * U * 1.4 + 12 * U;
		}
		const fs = 34 * U;
		const cs = 26 * U;
		const padX = 22 * U;
		const innerGap = 10 * U;
		const gap = 14 * U;
		const chipH = 62 * U;
		let cx = M;
		for (const chip of chips) {
			setFont(ctx, "700", fs, family);
			const tw = ctx.measureText(chip.text).width;
			setFont(ctx, "500", cs, family);
			const cw = chip.count.trim() ? ctx.measureText(chip.count).width : 0;
			const w = Math.min(CW, padX * 2 + tw + (cw ? innerGap + cw : 0));
			if (cx > M && cx + w > M + CW) {
				cx = M;
				y += chipH + gap;
			}
			ops.push({
				type: "chip",
				x: cx,
				y,
				w,
				h: chipH,
				text: chip.text,
				count: chip.count.trim(),
				fs,
				cs,
				padX,
				innerGap,
				tw
			});
			cx += w + gap;
		}
		y += chipH + 40 * U;
	}
	if (cfg.closing.trim()) {
		const fs = 38 * U;
		for (const paragraph of cfg.closing.split("\n")) {
			if (!paragraph.trim()) {
				y += fs * .7;
				continue;
			}
			for (const line of wrapText(ctx, paragraph.trim(), "500", fs, family, CW)) {
				if (!line) continue;
				text(line, M, y, "500", fs, theme.closing);
				y += fs * 1.5;
			}
		}
		y += 18 * U;
	}
	if (cfg.footer.trim()) {
		y += 22 * U;
		const fs = 24 * U;
		text(cfg.footer.trim(), W - M, y, "400", fs, hexToRgba(theme.muted, .78), { align: "right" });
		y += fs * 1.4;
	}
	y += M;
	return {
		W,
		H: Math.max(Math.round(y), Math.round(LAYOUT_MIN_HEIGHT * U)),
		M,
		U,
		ops
	};
}
function paintBackground(ctx, cfg, theme, L, bgImage) {
	const W = L.W;
	const H = L.H;
	const M = L.M;
	const U = L.U;
	const g = ctx.createLinearGradient(0, 0, W, H);
	g.addColorStop(0, theme.bg[0]);
	g.addColorStop(.55, theme.bg[1]);
	g.addColorStop(1, theme.bg[2]);
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, W, H);
	if (cfg.bgImage && bgImage) {
		const iw = bgImage.naturalWidth || bgImage.width || 1;
		const ih = bgImage.naturalHeight || bgImage.height || 1;
		const sc = Math.max(W / iw, H / ih);
		ctx.save();
		ctx.globalAlpha = cfg.bgImageOpacity;
		try {
			ctx.drawImage(bgImage, (W - iw * sc) / 2, (H - ih * sc) / 2, iw * sc, ih * sc);
		} catch {}
		ctx.restore();
	}
	if (theme.decoration === "halo") {
		ctx.save();
		ctx.globalAlpha = .3;
		const h1 = ctx.createRadialGradient(W * .88, 140 * U, 0, W * .88, 140 * U, 620 * U);
		h1.addColorStop(0, theme.accent[1]);
		h1.addColorStop(1, "rgba(0,0,0,0)");
		ctx.fillStyle = h1;
		ctx.beginPath();
		ctx.arc(W * .88, 140 * U, 620 * U, 0, Math.PI * 2);
		ctx.fill();
		const h2 = ctx.createRadialGradient(90 * U, H - 130 * U, 0, 90 * U, H - 130 * U, 540 * U);
		h2.addColorStop(0, theme.accent[2]);
		h2.addColorStop(1, "rgba(0,0,0,0)");
		ctx.fillStyle = h2;
		ctx.beginPath();
		ctx.arc(90 * U, H - 130 * U, 540 * U, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	} else if (theme.decoration === "paper") {
		ctx.strokeStyle = theme.line;
		ctx.lineWidth = Math.max(1, 2 * U);
		ctx.beginPath();
		ctx.moveTo(M, 172 * U);
		ctx.lineTo(W - M, 172 * U);
		ctx.stroke();
		ctx.beginPath();
		ctx.moveTo(M, H - 140 * U);
		ctx.lineTo(W - M, H - 140 * U);
		ctx.stroke();
		ctx.fillStyle = theme.accent[0];
		ctx.beginPath();
		ctx.arc(W - M - 12 * U, 106 * U, 9 * U, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = theme.accent[1];
		ctx.beginPath();
		ctx.arc(W - M - 40 * U, 106 * U, 5 * U, 0, Math.PI * 2);
		ctx.fill();
	} else if (theme.decoration === "grid") {
		ctx.strokeStyle = theme.line;
		ctx.lineWidth = Math.max(1, 1.2 * U);
		const step = Math.max(48, 72 * U);
		for (let gx = 0; gx <= W; gx += step) {
			ctx.beginPath();
			ctx.moveTo(gx, 0);
			ctx.lineTo(gx, H);
			ctx.stroke();
		}
		for (let gy = 0; gy <= H; gy += step) {
			ctx.beginPath();
			ctx.moveTo(0, gy);
			ctx.lineTo(W, gy);
			ctx.stroke();
		}
		ctx.strokeStyle = theme.accent[0];
		ctx.lineWidth = Math.max(2, 5 * U);
		const c = 62 * U;
		ctx.beginPath();
		ctx.moveTo(34 * U + c, 34 * U);
		ctx.lineTo(34 * U, 34 * U);
		ctx.lineTo(34 * U, 34 * U + c);
		ctx.stroke();
		ctx.beginPath();
		ctx.moveTo(W - 34 * U - c, H - 34 * U);
		ctx.lineTo(W - 34 * U, H - 34 * U);
		ctx.lineTo(W - 34 * U, H - 34 * U - c);
		ctx.stroke();
	} else if (theme.decoration === "ticket") {
		ctx.strokeStyle = theme.line;
		ctx.lineWidth = Math.max(1, 3 * U);
		ctx.setLineDash([12 * U, 14 * U]);
		ctx.beginPath();
		ctx.moveTo(M, 172 * U);
		ctx.lineTo(W - M, 172 * U);
		ctx.stroke();
		ctx.beginPath();
		ctx.moveTo(M, H - 140 * U);
		ctx.lineTo(W - M, H - 140 * U);
		ctx.stroke();
		ctx.setLineDash([]);
		ctx.fillStyle = theme.bg[0];
		const r = 30 * U;
		ctx.beginPath();
		ctx.arc(0, H - 140 * U, r, 0, Math.PI * 2);
		ctx.fill();
		ctx.beginPath();
		ctx.arc(W, H - 140 * U, r, 0, Math.PI * 2);
		ctx.fill();
		ctx.beginPath();
		ctx.arc(0, 172 * U, r, 0, Math.PI * 2);
		ctx.fill();
		ctx.beginPath();
		ctx.arc(W, 172 * U, r, 0, Math.PI * 2);
		ctx.fill();
	}
	if (cfg.stars) {
		let seed = 20260101;
		const rnd = () => {
			seed = (seed * 1103515245 + 12345) % 2147483648;
			return seed / 2147483648;
		};
		const count = Math.max(50, Math.min(620, Math.round(260 * (W * H) / (SHARE_WIDTH_DEFAULT * 1600))));
		ctx.save();
		for (let i = 0; i < count; i++) {
			ctx.globalAlpha = .15 + rnd() * .7;
			ctx.fillStyle = rnd() > .75 ? theme.accent[0] : "#ffffff";
			const sx = rnd() * W;
			const sy = rnd() * H;
			const sr = rnd() * 2.4 + .6;
			ctx.beginPath();
			ctx.arc(sx, sy, sr, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.restore();
	}
	if (cfg.planet) {
		const pr = Math.min(64 * U, W * .085);
		if (pr > 4) drawPlanet(ctx, W - M - pr * .9, M + pr, pr, theme.accent[0]);
	}
	if (cfg.watermark) {
		ctx.save();
		ctx.globalAlpha = .14;
		ctx.textAlign = "center";
		ctx.font = "400 " + 420 * U + "px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
		ctx.fillText(theme.glyph, W - 250 * U, 540 * U);
		ctx.restore();
	}
}
/** Q 版小星球：带光环、眼睛、腮红和笑嘴 */
function drawPlanet(ctx, px, py, pr, accent) {
	ctx.save();
	ctx.translate(px, py + 6 * (pr / 70));
	ctx.rotate(-.28);
	ctx.strokeStyle = hexToRgba(accent, .72);
	ctx.lineWidth = pr * .11;
	ctx.beginPath();
	ctx.ellipse(0, 0, pr * 1.62, pr * .44, 0, Math.PI, Math.PI * 2, false);
	ctx.stroke();
	ctx.restore();
	const pg = ctx.createRadialGradient(px - pr * .4, py - pr * .42, pr * .1, px, py, pr);
	pg.addColorStop(0, "#fff6d5");
	pg.addColorStop(.3, "#ffd166");
	pg.addColorStop(.62, "#ff9f43");
	pg.addColorStop(.86, "#ff6b6b");
	pg.addColorStop(1, "#c9365a");
	ctx.beginPath();
	ctx.arc(px, py, pr, 0, Math.PI * 2);
	ctx.fillStyle = pg;
	ctx.fill();
	ctx.fillStyle = "#3b1226";
	for (const dx of [-.32, .32]) {
		ctx.beginPath();
		ctx.ellipse(px + dx * pr, py - pr * .05, pr * .11, pr * .15, 0, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.fillStyle = "rgba(255,255,255,0.9)";
	for (const dx of [-.36, .28]) {
		ctx.beginPath();
		ctx.arc(px + dx * pr, py - pr * .12, pr * .04, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.fillStyle = "rgba(255,110,140,0.45)";
	for (const dx of [-.56, .56]) {
		ctx.beginPath();
		ctx.ellipse(px + dx * pr, py + pr * .22, pr * .16, pr * .09, 0, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.strokeStyle = "#3b1226";
	ctx.lineWidth = pr * .075;
	ctx.lineCap = "round";
	ctx.beginPath();
	ctx.moveTo(px - pr * .2, py + pr * .3);
	ctx.quadraticCurveTo(px, py + pr * .48, px + pr * .2, py + pr * .3);
	ctx.stroke();
	ctx.save();
	ctx.translate(px, py + 6 * (pr / 70));
	ctx.rotate(-.28);
	ctx.strokeStyle = hexToRgba(accent, .94);
	ctx.lineWidth = pr * .11;
	ctx.beginPath();
	ctx.ellipse(0, 0, pr * 1.62, pr * .44, 0, 0, Math.PI, false);
	ctx.stroke();
	ctx.restore();
}
function paintOps(ctx, L, theme) {
	ctx.textBaseline = "top";
	for (const op of L.ops) if (op.type === "text") {
		setFont(ctx, op.weight, op.size, theme.font);
		ctx.textAlign = op.align || "left";
		if (op.grad) {
			const w = Math.max(60, ctx.measureText(op.text).width);
			const g = ctx.createLinearGradient(op.x, 0, op.x + w, 0);
			g.addColorStop(0, op.grad[0]);
			g.addColorStop(.55, op.grad[1]);
			g.addColorStop(1, op.grad[2]);
			ctx.fillStyle = g;
		} else ctx.fillStyle = op.color;
		ctx.fillText(op.text, op.x, op.y);
	} else {
		roundRectPath(ctx, op.x, op.y, op.w, op.h, op.h / 2);
		ctx.fillStyle = hexToRgba(theme.accent[0], .1);
		ctx.fill();
		ctx.strokeStyle = hexToRgba(theme.accent[0], .32);
		ctx.lineWidth = Math.max(1, 2 * L.U);
		ctx.stroke();
		ctx.textAlign = "left";
		setFont(ctx, "700", op.fs, theme.font);
		ctx.fillStyle = theme.ink;
		ctx.fillText(op.text, op.x + op.padX, op.y + (op.h - op.fs) / 2 - op.fs * .04);
		if (op.count) {
			setFont(ctx, "500", op.cs, theme.font);
			ctx.fillStyle = theme.accent[0];
			ctx.fillText(op.count, op.x + op.padX + op.tw + op.innerGap, op.y + (op.h - op.cs) / 2);
		}
	}
}
/**
* 把一张分享卡画进给定 canvas：先量出排版与自适应高度，再定尺寸绘制。
* 只读传入的报告与配置；背景图由调用方传进来，拿不到就按无背景图画。
*/
function paintShareCard(canvas, src, cfg, context, bgImage) {
	const theme = resolveTheme(cfg);
	const W = Math.round(Math.min(SHARE_WIDTH_MAX, Math.max(640, cfg.width || 1080)));
	const itemMap = /* @__PURE__ */ new Map();
	for (const item of context?.items || []) itemMap.set(item.id, item);
	const chosen = [];
	for (const id of cfg.items || []) {
		const item = itemMap.get(id);
		if (item) chosen.push(item);
	}
	const probe = canvas.getContext("2d");
	if (!probe) return;
	const L = layoutCard(probe, W, cfg, theme, chosen);
	canvas.width = L.W;
	canvas.height = L.H;
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	try {
		paintBackground(ctx, cfg, theme, L, bgImage || null);
		paintOps(ctx, L, theme);
	} catch {}
}
function itemsListHTML(context, cfg) {
	const map = /* @__PURE__ */ new Map();
	for (const item of context.items) map.set(item.id, item);
	return cfg.items.map((id) => {
		const item = map.get(id);
		if (!item) return "";
		return "<div class=\"aus-share-row-item\" data-share-item=\"" + esc$3(id) + "\"><span class=\"aus-share-row-label\">" + esc$3(item.label) + "</span><span class=\"aus-share-row-value\">" + esc$3(item.value) + (item.unit ? " " + esc$3(item.unit) : "") + "</span><button type=\"button\" class=\"aus-share-iconbtn\" data-share-item-act=\"up\" aria-label=\"上移\">↑</button><button type=\"button\" class=\"aus-share-iconbtn\" data-share-item-act=\"down\" aria-label=\"下移\">↓</button><button type=\"button\" class=\"aus-share-iconbtn is-del\" data-share-item-act=\"del\" aria-label=\"移除\">✕</button></div>";
	}).join("");
}
function itemsAddsHTML(context, cfg) {
	return context.items.filter((item) => cfg.items.indexOf(item.id) < 0).map((item) => "<button type=\"button\" class=\"aus-share-add\" data-share-item-add=\"" + esc$3(item.id) + "\">＋ " + esc$3(item.label) + "<i>" + esc$3(item.value) + "</i></button>").join("");
}
function chipsListHTML(cfg) {
	return cfg.chips.map((chip, index) => "<div class=\"aus-share-row-item\" data-share-chip-index=\"" + index + "\"><span class=\"aus-share-row-label\">" + esc$3(chip.text) + "</span><span class=\"aus-share-row-value\">" + esc$3(chip.count || "") + "</span><button type=\"button\" class=\"aus-share-iconbtn\" data-share-chip-act=\"up\" aria-label=\"上移\">↑</button><button type=\"button\" class=\"aus-share-iconbtn\" data-share-chip-act=\"down\" aria-label=\"下移\">↓</button><button type=\"button\" class=\"aus-share-iconbtn is-del\" data-share-chip-act=\"del\" aria-label=\"移除\">✕</button></div>").join("");
}
function chipsAddsHTML(context, cfg) {
	if (cfg.chips.length >= 8) return "";
	const chosen = new Set(cfg.chips.map((c) => c.text));
	return context.chips.map((chip, index) => ({
		chip,
		index
	})).filter((entry) => !chosen.has(entry.chip.text)).map((entry) => "<button type=\"button\" class=\"aus-share-add\" data-share-chip-add=\"" + entry.index + "\">＋ " + esc$3(entry.chip.text) + (entry.chip.count ? "<i>" + esc$3(entry.chip.count) + "</i>" : "") + "</button>").join("");
}
function studioHTML(src, context, cfg) {
	const year = esc$3(src.report?.year || 2026);
	const tiles = SHARE_TEMPLATE_IDS.map((id) => {
		const active = id === cfg.template;
		return "<button type=\"button\" class=\"aus-share-tile" + (active ? " is-active" : "") + "\" data-share-template=\"" + id + "\" aria-pressed=\"" + (active ? "true" : "false") + "\" title=\"" + esc$3(SHARE_TEMPLATE_NAMES[id]) + "\"><span class=\"aus-share-tile-swatch\" style=\"background:" + TEMPLATES[id].swatch + "\"></span><span class=\"aus-share-tile-name\">" + esc$3(SHARE_TEMPLATE_NAMES[id]) + "</span></button>";
	}).join("");
	const colors = themeColorsOf(cfg);
	const colorInputs = SHARE_COLOR_KEYS.map((key) => "<label class=\"aus-share-color\"><span>" + esc$3(COLOR_LABELS[key]) + "</span><input type=\"color\" data-share-color=\"" + key + "\" value=\"" + esc$3(colors[key]) + "\"></label>").join("");
	const fontOptions = SHARE_FONT_IDS.map((id) => "<option value=\"" + id + "\"" + (id === cfg.font ? " selected" : "") + ">" + esc$3(SHARE_FONT_NAMES[id]) + "</option>").join("");
	const pendingNote = src.pendingTavern ? "<div class=\"aus-share-note\" data-share-note>酒馆聊天数据还在统计，热词 / 重选 / 角色台词这些稍后会自动补上。</div>" : "";
	const field = (key, label, placeholder) => "<label class=\"aus-share-field\"><span>" + label + "</span><input type=\"text\" data-share-text=\"" + key + "\" maxlength=\"" + SHARE_COPY_LIMIT[key] + "\" placeholder=\"" + esc$3(placeholder) + "\" value=\"" + esc$3(cfg[key]) + "\"></label>";
	return "<div class=\"aus-share\" role=\"dialog\" aria-modal=\"true\" aria-label=\"生成年度分享卡\"><div class=\"aus-share-sheet\"><div class=\"aus-share-head\"><div class=\"aus-share-heading\"><div class=\"aus-share-kicker\">" + year + " · 分享卡工坊</div><div class=\"aus-share-title\">做一张只属于你的年度卡片</div></div><div class=\"aus-share-tools\"><button type=\"button\" class=\"aus-share-mini\" data-share-action=\"reset\">恢复默认</button><button type=\"button\" class=\"aus-share-mini\" data-share-action=\"export\">导出模板</button><button type=\"button\" class=\"aus-share-mini\" data-share-action=\"import\">导入模板</button><button type=\"button\" class=\"aus-share-close\" data-share-action=\"close\" aria-label=\"关闭\">" + icon("close", 18) + "</button></div></div><div class=\"aus-share-body\"><div class=\"aus-share-preview-col\"><div class=\"aus-share-preview-wrap\"><img class=\"aus-share-preview\" alt=\"年度分享卡预览\" /></div><div class=\"aus-share-dims\" data-share-dims>—</div><div class=\"aus-share-msg\" data-share-msg aria-live=\"polite\">手机端也可以长按预览图保存</div><div class=\"aus-share-actions\"><button type=\"button\" class=\"aus-share-btn aus-share-btn-primary\" data-share-action=\"save\">保存图片</button><button type=\"button\" class=\"aus-share-btn aus-share-btn-ghost\" data-share-action=\"copy\">复制图片</button></div><input class=\"aus-share-file\" data-share-bgfile type=\"file\" accept=\"image/png,image/jpeg,image/webp\" /><input class=\"aus-share-file\" data-share-templatefile type=\"file\" accept=\"application/json,.json\" /></div><div class=\"aus-share-controls\"><details class=\"aus-share-sec\" open><summary>样式<em>四套底子，细节还能接着改</em></summary><div class=\"aus-share-sec-body\"><div class=\"aus-share-tiles\">" + tiles + "</div></div></details><details class=\"aus-share-sec\"><summary>文案<em>顶部小标 · 主标题 · 副标题 · 署名 · 结语 · 页脚</em></summary><div class=\"aus-share-sec-body\">" + field("eyebrow", "顶部小标", "比如 API USAGE · 2026") + field("title", "主标题（字最大）", "比如 2026") + field("subtitle", "副标题", "比如 年度关键词 · 深夜诗人") + "<label class=\"aus-share-field\"><span>署名（可留空）</span><input type=\"text\" data-share-text=\"signature\" maxlength=\"16\" placeholder=\"比如 @你的名字\" value=\"" + esc$3(cfg.signature) + "\"></label><label class=\"aus-share-field\"><span>结语（可多行）</span><textarea data-share-text=\"closing\" rows=\"3\" maxlength=\"" + SHARE_COPY_LIMIT.closing + "\">" + esc$3(cfg.closing) + "</textarea></label>" + field("footer", "页脚（可留空）", "比如 Api-Usage · 年度报告") + "</div></details><details class=\"aus-share-sec\"><summary>数据块<em>摆哪几项、什么顺序由你定，最多 6 项</em></summary><div class=\"aus-share-sec-body\"><div class=\"aus-share-list\" data-share-list=\"items\">" + itemsListHTML(context, cfg) + "</div><div class=\"aus-share-adds\" data-share-adds=\"items\">" + itemsAddsHTML(context, cfg) + "</div><div class=\"aus-share-note\"><span data-share-item-count>" + cfg.items.length + "/6</span> 项已选</div></div></details><details class=\"aus-share-sec\"><summary>标签块<em>年度热词与人格标签，可选可排序，最多 8 个</em></summary><div class=\"aus-share-sec-body\">" + field("chipsTitle", "标签区标题（留空则不显示）", "比如 年度热词") + "<div class=\"aus-share-list\" data-share-list=\"chips\">" + chipsListHTML(cfg) + "</div><div class=\"aus-share-adds\" data-share-adds=\"chips\">" + chipsAddsHTML(context, cfg) + "</div><div class=\"aus-share-note\"><span data-share-chip-count>" + cfg.chips.length + "/8</span> 个已选</div>" + pendingNote + "</div></details><details class=\"aus-share-sec\"><summary>外观与画布<em>字体、宽度、留白、字号、配色、装饰、背景图</em></summary><div class=\"aus-share-sec-body\"><div class=\"aus-share-two\"><label class=\"aus-share-field\"><span>字体</span><select data-share-font>" + fontOptions + "</select></label><label class=\"aus-share-field\"><span>画布宽度（px）</span><input type=\"number\" data-share-width min=\"640\" max=\"" + SHARE_WIDTH_MAX + "\" step=\"20\" value=\"" + cfg.width + "\"></label></div><label class=\"aus-share-field\"><span>左右留白<em data-share-out=\"padding\">" + cfg.padding + "px</em></span><input type=\"range\" data-share-range=\"padding\" min=\"24\" max=\"220\" step=\"4\" value=\"" + cfg.padding + "\"></label><label class=\"aus-share-field\"><span>整体字号<em data-share-out=\"scale\">" + cfg.scale.toFixed(2) + "×</em></span><input type=\"range\" data-share-range=\"scale\" min=\"" + SHARE_SCALE_MIN + "\" max=\"" + SHARE_SCALE_MAX + "\" step=\"0.05\" value=\"" + cfg.scale + "\"></label><div class=\"aus-share-swatches\">" + colorInputs + "</div><div class=\"aus-share-flags\"><label class=\"aus-share-check\"><input type=\"checkbox\" data-share-flag=\"stars\"" + (cfg.stars ? " checked" : "") + "> 星空粒子</label><label class=\"aus-share-check\"><input type=\"checkbox\" data-share-flag=\"planet\"" + (cfg.planet ? " checked" : "") + "> Q 版星球</label><label class=\"aus-share-check\"><input type=\"checkbox\" data-share-flag=\"watermark\"" + (cfg.watermark ? " checked" : "") + "> 大表情水印</label><button type=\"button\" class=\"aus-share-mini\" data-share-action=\"colors-follow\">配色跟随样式</button></div><div class=\"aus-share-bgline\"><img class=\"aus-share-bgthumb" + (cfg.bgImage ? "" : " is-hidden") + "\" data-share-bgthumb alt=\"背景图\"" + (cfg.bgImage ? " src=\"" + esc$3(cfg.bgImage) + "\"" : "") + "><button type=\"button\" class=\"aus-share-mini\" data-share-action=\"pick-bg\">选择背景图</button><button type=\"button\" class=\"aus-share-mini\" data-share-action=\"clear-bg\">移除背景图</button></div><label class=\"aus-share-field\"><span>背景图不透明度<em data-share-out=\"bgImageOpacity\">" + Math.round(cfg.bgImageOpacity * 100) + "%</em></span><input type=\"range\" data-share-range=\"bgImageOpacity\" min=\"" + SHARE_BG_OPACITY_MIN + "\" max=\"1\" step=\"0.05\" value=\"" + cfg.bgImageOpacity + "\"></label><div class=\"aus-share-note\">背景图只在本机浏览器里处理，不上传。改动会自动存在这台设备上，换设备前记得先「导出模板」。</div></div></details></div></div></div></div>";
}
var host = null;
var docRef = null;
var source = null;
var context = null;
var config = null;
var liveCanvas = null;
var open = false;
var escDoc = null;
var bgImg = null;
var bgKey = "";
var previewTimer = 0;
var saveTimer = 0;
var resetTimer = 0;
var resetArmed = false;
var ESC_HANDLER = (event) => {
	if (!open) return;
	if (event.key === "Escape") {
		if (event.cancelable) event.preventDefault();
		closeAnnualShare();
	}
};
function setMsg(text) {
	if (!host) return;
	const el = host.querySelector("[data-share-msg]");
	if (el) el.textContent = text;
}
function scheduleSave() {
	if (!config) return;
	try {
		clearTimeout(saveTimer);
	} catch {}
	saveTimer = setTimeout(() => {
		if (!config) return;
		if (!writeShareDraft(config)) setMsg("草稿太大没存下（多半是背景图），换设备前记得「导出模板」备份。");
	}, 400);
}
function ensureBg() {
	if (!config || !config.bgImage) {
		bgImg = null;
		bgKey = "";
		return;
	}
	if (bgImg && bgKey === config.bgImage) return;
	const key = config.bgImage;
	try {
		const img = new Image();
		img.onload = () => {
			if (!config || config.bgImage !== key) return;
			bgImg = img;
			bgKey = key;
			paintPreview();
		};
		img.onerror = () => {
			bgImg = null;
			bgKey = "";
		};
		img.src = key;
	} catch {}
}
function paintPreview() {
	if (!open || !host || !source || !context || !config) return;
	const doc = docRef || document;
	if (!liveCanvas) liveCanvas = doc.createElement("canvas");
	const image = config.bgImage && bgImg && bgKey === config.bgImage ? bgImg : null;
	paintShareCard(liveCanvas, source, config, context, image);
	const img = host.querySelector(".aus-share-preview");
	if (img) try {
		img.src = liveCanvas.toDataURL("image/png");
	} catch {}
	const dims = host.querySelector("[data-share-dims]");
	if (dims) dims.textContent = liveCanvas.width + " × " + liveCanvas.height;
	ensureBg();
}
function schedulePreview() {
	try {
		clearTimeout(previewTimer);
	} catch {}
	previewTimer = setTimeout(() => {
		paintPreview();
		scheduleSave();
	}, 60);
}
function syncLists() {
	if (!host || !context || !config) return;
	const itemsBox = host.querySelector("[data-share-list=\"items\"]");
	if (itemsBox) itemsBox.innerHTML = itemsListHTML(context, config);
	const itemsAdds = host.querySelector("[data-share-adds=\"items\"]");
	if (itemsAdds) itemsAdds.innerHTML = itemsAddsHTML(context, config);
	const chipsBox = host.querySelector("[data-share-list=\"chips\"]");
	if (chipsBox) chipsBox.innerHTML = chipsListHTML(config);
	const chipsAdds = host.querySelector("[data-share-adds=\"chips\"]");
	if (chipsAdds) chipsAdds.innerHTML = chipsAddsHTML(context, config);
	const itemCount = host.querySelector("[data-share-item-count]");
	if (itemCount) itemCount.textContent = config.items.length + "/6";
	const chipCount = host.querySelector("[data-share-chip-count]");
	if (chipCount) chipCount.textContent = config.chips.length + "/8";
}
function syncAppearance() {
	if (!host || !config) return;
	host.querySelectorAll("[data-share-template]").forEach((el) => {
		const on = el.getAttribute("data-share-template") === config.template;
		el.classList.toggle("is-active", on);
		el.setAttribute("aria-pressed", on ? "true" : "false");
	});
	const fontSel = host.querySelector("[data-share-font]");
	if (fontSel) fontSel.value = config.font;
	const widthInput = host.querySelector("[data-share-width]");
	if (widthInput) widthInput.value = String(config.width);
	const colors = themeColorsOf(config);
	host.querySelectorAll("[data-share-color]").forEach((el) => {
		const key = el.getAttribute("data-share-color");
		if (key && colors[key]) el.value = colors[key];
	});
	const padRange = host.querySelector("[data-share-range=\"padding\"]");
	if (padRange) padRange.value = String(config.padding);
	const scaleRange = host.querySelector("[data-share-range=\"scale\"]");
	if (scaleRange) scaleRange.value = String(config.scale);
	const opacityRange = host.querySelector("[data-share-range=\"bgImageOpacity\"]");
	if (opacityRange) opacityRange.value = String(config.bgImageOpacity);
	const padOut = host.querySelector("[data-share-out=\"padding\"]");
	if (padOut) padOut.textContent = config.padding + "px";
	const scaleOut = host.querySelector("[data-share-out=\"scale\"]");
	if (scaleOut) scaleOut.textContent = config.scale.toFixed(2) + "×";
	const opacityOut = host.querySelector("[data-share-out=\"bgImageOpacity\"]");
	if (opacityOut) opacityOut.textContent = Math.round(config.bgImageOpacity * 100) + "%";
	host.querySelectorAll("[data-share-flag]").forEach((el) => {
		const key = el.getAttribute("data-share-flag");
		if (key) el.checked = !!config[key];
	});
	const thumb = host.querySelector("[data-share-bgthumb]");
	if (thumb) {
		if (config.bgImage) {
			thumb.src = config.bgImage;
			thumb.classList.remove("is-hidden");
		} else {
			thumb.removeAttribute("src");
			thumb.classList.add("is-hidden");
		}
	}
}
function rebuildStudio() {
	if (!host || !source || !context || !config) return;
	host.innerHTML = studioHTML(source, context, config);
	paintPreview();
	scheduleSave();
}
function applyChange(patch) {
	if (!context || !config) return;
	config = normalizeShareConfig({
		...config,
		...patch
	}, context);
	schedulePreview();
}
function applyTemplate(id) {
	if (!id || !config || !context) return;
	if (SHARE_TEMPLATE_IDS.indexOf(id) < 0) return;
	const tpl = TEMPLATES[id];
	config = normalizeShareConfig({
		...config,
		template: id,
		colors: null,
		font: tpl.font
	}, context);
	syncAppearance();
	paintPreview();
	scheduleSave();
	setMsg("已换成「" + SHARE_TEMPLATE_NAMES[id] + "」，细节都能接着改");
}
function addItem(id) {
	if (!id || !config || !context) return;
	if (config.items.indexOf(id) >= 0) return;
	if (config.items.length >= 6) {
		setMsg("最多选 6 项，先移除一项吧。");
		return;
	}
	applyChange({ items: config.items.concat([id]) });
	syncLists();
}
function moveItem(act, id) {
	if (!act || !id || !config) return;
	const list = config.items.slice();
	const index = list.indexOf(id);
	if (index < 0) return;
	if (act === "del") list.splice(index, 1);
	else if (act === "up" && index > 0) {
		const t = list[index - 1];
		list[index - 1] = list[index];
		list[index] = t;
	} else if (act === "down" && index < list.length - 1) {
		const t = list[index + 1];
		list[index + 1] = list[index];
		list[index] = t;
	} else return;
	applyChange({ items: list });
	syncLists();
}
function addChip(index) {
	if (!config || !context) return;
	const candidate = context.chips[index];
	if (!candidate) return;
	if (config.chips.length >= 8) {
		setMsg("最多印 8 个标签，先移除一个吧。");
		return;
	}
	if (config.chips.some((c) => c.text === candidate.text)) return;
	applyChange({ chips: config.chips.concat([candidate]) });
	syncLists();
}
function moveChip(act, index) {
	if (!act || !config || !Number.isFinite(index)) return;
	const list = config.chips.slice();
	if (index < 0 || index >= list.length) return;
	if (act === "del") list.splice(index, 1);
	else if (act === "up" && index > 0) {
		const t = list[index - 1];
		list[index - 1] = list[index];
		list[index] = t;
	} else if (act === "down" && index < list.length - 1) {
		const t = list[index + 1];
		list[index + 1] = list[index];
		list[index] = t;
	} else return;
	applyChange({ chips: list });
	syncLists();
}
function resetToDefaults() {
	if (!context || !config) return;
	if (!resetArmed) {
		resetArmed = true;
		const btn = host?.querySelector("[data-share-action=\"reset\"]");
		if (btn) btn.textContent = "再点一次确认恢复";
		try {
			clearTimeout(resetTimer);
		} catch {}
		resetTimer = setTimeout(() => {
			resetArmed = false;
			const b = host?.querySelector("[data-share-action=\"reset\"]");
			if (b) b.textContent = "恢复默认";
		}, 3e3);
		return;
	}
	resetArmed = false;
	config = defaultShareConfig(context);
	bgImg = null;
	bgKey = "";
	clearShareDraft();
	rebuildStudio();
	setMsg("已恢复默认样式");
}
function exportTemplate() {
	if (!config) return;
	const doc = docRef || document;
	const name = "年度报告-分享卡模板-" + (source?.report?.year || 2026) + ".json";
	try {
		const blob = new Blob([JSON.stringify(config, null, 2)], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const a = doc.createElement("a");
		a.href = url;
		a.download = name;
		a.style.display = "none";
		(doc.body || doc.documentElement).appendChild(a);
		a.click();
		setTimeout(() => {
			try {
				a.remove();
			} catch {}
			try {
				URL.revokeObjectURL(url);
			} catch {}
		}, 4e3);
		setMsg("模板已导出，下次导入就能接着改。");
	} catch {
		setMsg("导出模板失败，再试一次吧。");
	}
}
function onTemplateFile(input) {
	const file = input.files && input.files[0];
	try {
		input.value = "";
	} catch {}
	if (!file) return;
	try {
		const reader = new FileReader();
		reader.onload = () => {
			try {
				const raw = JSON.parse(String(reader.result || "null"));
				if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("bad");
				if (!context) return;
				config = normalizeShareConfig(raw, context);
				bgImg = null;
				bgKey = "";
				rebuildStudio();
				setMsg("模板已载入");
			} catch {
				setMsg("这个模板文件读不了，换一个试试。");
			}
		};
		reader.readAsText(file);
	} catch {
		setMsg("这个模板文件读不了，换一个试试。");
	}
}
function onBgFile(input) {
	const file = input.files && input.files[0];
	try {
		input.value = "";
	} catch {}
	if (!file) return;
	if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) {
		setMsg("请选 PNG / JPG / WebP 的背景图。");
		return;
	}
	try {
		const reader = new FileReader();
		reader.onload = () => {
			try {
				const img = new Image();
				img.onload = () => {
					try {
						const doc = docRef || document;
						const max = 1600;
						const sc = Math.min(1, max / (img.width || max), max / (img.height || max));
						const c = doc.createElement("canvas");
						c.width = Math.max(1, Math.round((img.width || 1) * sc));
						c.height = Math.max(1, Math.round((img.height || 1) * sc));
						const cx = c.getContext("2d");
						if (cx) cx.drawImage(img, 0, 0, c.width, c.height);
						const dataUrl = c.toDataURL("image/jpeg", .82);
						if (!config || !context) return;
						config = normalizeShareConfig({
							...config,
							bgImage: dataUrl
						}, context);
						if (!config.bgImage) {
							setMsg("这张图太大了，换一张小一点的吧。");
							return;
						}
						bgImg = null;
						bgKey = "";
						syncAppearance();
						paintPreview();
						scheduleSave();
						setMsg("背景图已添加");
					} catch {
						setMsg("这张图片处理不了，换一张试试。");
					}
				};
				img.onerror = () => setMsg("这张图片读不出来，换一张试试。");
				img.src = String(reader.result || "");
			} catch {
				setMsg("这张图片处理不了，换一张试试。");
			}
		};
		reader.readAsDataURL(file);
	} catch {
		setMsg("这张图片处理不了，换一张试试。");
	}
}
function handleAction(action) {
	if (action === "close") {
		closeAnnualShare();
		return;
	}
	if (action === "save") {
		saveShareImage();
		return;
	}
	if (action === "copy") {
		copyShareImage();
		return;
	}
	if (action === "reset") {
		resetToDefaults();
		return;
	}
	if (action === "export") {
		exportTemplate();
		return;
	}
	if (action === "import") {
		const input = host?.querySelector("[data-share-templatefile]");
		if (input) input.click();
		return;
	}
	if (action === "pick-bg") {
		const input = host?.querySelector("[data-share-bgfile]");
		if (input) input.click();
		return;
	}
	if (action === "clear-bg") {
		if (!config) return;
		bgImg = null;
		bgKey = "";
		applyChange({ bgImage: "" });
		syncAppearance();
		setMsg("背景图已移除");
		return;
	}
	if (action === "colors-follow") {
		applyChange({ colors: null });
		syncAppearance();
		setMsg("配色已跟随所选样式");
	}
}
function onHostClick(event) {
	if (!host) return;
	const target = event.target;
	if (!target || !target.closest) return;
	if (target === host || target.classList?.contains("aus-share")) {
		closeAnnualShare();
		return;
	}
	const inHost = (el) => !!el && host.contains(el);
	const actionEl = target.closest("[data-share-action]");
	if (inHost(actionEl)) {
		handleAction(actionEl.getAttribute("data-share-action") || "");
		return;
	}
	const tile = target.closest("[data-share-template]");
	if (inHost(tile)) {
		applyTemplate(tile.getAttribute("data-share-template"));
		return;
	}
	const itemAct = target.closest("[data-share-item-act]");
	if (inHost(itemAct)) {
		const row = itemAct.closest("[data-share-item]");
		moveItem(itemAct.getAttribute("data-share-item-act"), row ? row.getAttribute("data-share-item") : null);
		return;
	}
	const itemAdd = target.closest("[data-share-item-add]");
	if (inHost(itemAdd)) {
		addItem(itemAdd.getAttribute("data-share-item-add"));
		return;
	}
	const chipAct = target.closest("[data-share-chip-act]");
	if (inHost(chipAct)) {
		const row = chipAct.closest("[data-share-chip-index]");
		moveChip(chipAct.getAttribute("data-share-chip-act"), Number(row ? row.getAttribute("data-share-chip-index") : "-1"));
		return;
	}
	const chipAdd = target.closest("[data-share-chip-add]");
	if (inHost(chipAdd)) {
		addChip(Number(chipAdd.getAttribute("data-share-chip-add")));
		return;
	}
}
function onHostEdit(event) {
	const target = event.target;
	if (!target || !target.getAttribute || !config || !context) return;
	const textKey = target.getAttribute("data-share-text");
	if (textKey !== null && textKey) {
		const value = target.value;
		applyChange({ [textKey]: value });
		return;
	}
	const rangeKey = target.getAttribute("data-share-range");
	if (rangeKey !== null && rangeKey) {
		const value = Number(target.value);
		if (rangeKey === "padding") applyChange({ padding: value });
		else if (rangeKey === "scale") applyChange({ scale: value });
		else if (rangeKey === "bgImageOpacity") applyChange({ bgImageOpacity: value });
		if (!config) return;
		const out = host?.querySelector("[data-share-out=\"" + rangeKey + "\"]");
		if (out) out.textContent = rangeKey === "padding" ? config.padding + "px" : rangeKey === "scale" ? config.scale.toFixed(2) + "×" : Math.round(config.bgImageOpacity * 100) + "%";
		return;
	}
	const colorKey = target.getAttribute("data-share-color");
	if (colorKey !== null && colorKey) {
		const value = target.value;
		applyChange({ colors: {
			...config.colors || themeColorsOf(config),
			[colorKey]: value
		} });
		return;
	}
	if (target.getAttribute("data-share-width") !== null) {
		const raw = Number(target.value);
		if (Number.isFinite(raw) && raw >= 640 && raw <= 2400) applyChange({ width: raw });
		return;
	}
	if (target.getAttribute("data-share-font") !== null) {
		applyChange({ font: target.value });
		return;
	}
	const flag = target.getAttribute("data-share-flag");
	if (flag === "stars" || flag === "planet" || flag === "watermark") applyChange({ [flag]: target.checked });
}
function onHostChange(event) {
	const target = event.target;
	if (!target || !target.getAttribute) return;
	if (target.getAttribute("data-share-bgfile") !== null) {
		onBgFile(target);
		return;
	}
	if (target.getAttribute("data-share-templatefile") !== null) {
		onTemplateFile(target);
		return;
	}
	if (target.getAttribute("data-share-width") !== null) {
		onHostEdit(event);
		if (config) target.value = String(config.width);
		return;
	}
	if (target.getAttribute("data-share-font") !== null || target.getAttribute("data-share-flag") !== null) onHostEdit(event);
}
function bindHost() {
	if (!host || host.dataset.shareBound === "1") return;
	host.dataset.shareBound = "1";
	host.addEventListener("click", onHostClick);
	host.addEventListener("input", onHostEdit);
	host.addEventListener("change", onHostChange);
}
function saveShareImage() {
	const canvas = liveCanvas;
	if (!canvas) return;
	const doc = docRef || document;
	const name = "年度报告-" + (source?.report?.year || 2026) + ".png";
	const viaDataUrl = () => {
		try {
			const a = doc.createElement("a");
			a.href = canvas.toDataURL("image/png");
			a.download = name;
			a.style.display = "none";
			(doc.body || doc.documentElement).appendChild(a);
			a.click();
			setTimeout(() => {
				try {
					a.remove();
				} catch {}
			}, 4e3);
			setMsg("已发起下载。若没有反应，长按上面的预览图保存。");
		} catch {
			setMsg("当前环境不能下载图片，请长按预览图保存。");
		}
	};
	const toBlob = canvas.toBlob;
	if (typeof toBlob !== "function") {
		viaDataUrl();
		return;
	}
	try {
		toBlob.call(canvas, (blob) => {
			if (!blob) {
				viaDataUrl();
				return;
			}
			try {
				const url = URL.createObjectURL(blob);
				const a = doc.createElement("a");
				a.href = url;
				a.download = name;
				a.style.display = "none";
				(doc.body || doc.documentElement).appendChild(a);
				a.click();
				setTimeout(() => {
					try {
						a.remove();
					} catch {}
					try {
						URL.revokeObjectURL(url);
					} catch {}
				}, 4e3);
				setMsg("已发起下载。若没有反应，长按上面的预览图保存。");
			} catch {
				viaDataUrl();
			}
		}, "image/png");
	} catch {
		viaDataUrl();
	}
}
function copyShareImage() {
	const canvas = liveCanvas;
	if (!canvas) return;
	const nav = typeof navigator !== "undefined" ? navigator : null;
	const CI = typeof ClipboardItem !== "undefined" ? ClipboardItem : null;
	if (!nav || !nav.clipboard || typeof nav.clipboard.write !== "function" || !CI) {
		setMsg("当前环境不支持复制图片，请用保存图片或长按预览图保存。");
		return;
	}
	const toBlob = canvas.toBlob;
	if (typeof toBlob !== "function") {
		setMsg("当前环境不支持复制图片，请用保存图片或长按预览图保存。");
		return;
	}
	try {
		toBlob.call(canvas, (blob) => {
			if (!blob) {
				setMsg("图片生成失败，再试一次吧。");
				return;
			}
			try {
				const item = new CI({ "image/png": blob });
				nav.clipboard.write([item]).then(() => setMsg("已复制到剪贴板，去粘贴分享吧。"), () => setMsg("没有复制成功（可能缺少权限），请用保存图片或长按预览图保存。"));
			} catch {
				setMsg("没有复制成功（可能缺少权限），请用保存图片或长按预览图保存。");
			}
		}, "image/png");
	} catch {
		setMsg("当前环境不支持复制图片，请用保存图片或长按预览图保存。");
	}
}
/** 打开分享卡工作室（年度报告的「分享卡」按钮调用） */
function openAnnualShare(src) {
	const doc = window.parent?.document || document;
	const layer = doc.getElementById("aus-annual-share");
	if (!layer) return;
	docRef = doc;
	host = layer;
	source = src;
	bindHost();
	context = shareContextOf(src.report, src.tavern);
	config = normalizeShareConfig(readShareDraft() || config || null, context);
	liveCanvas = null;
	bgImg = null;
	bgKey = "";
	resetArmed = false;
	open = true;
	host.hidden = false;
	host.classList.add("is-open");
	host.innerHTML = studioHTML(src, context, config);
	paintPreview();
	if (escDoc !== doc) {
		try {
			escDoc?.removeEventListener("keydown", ESC_HANDLER);
		} catch {}
		try {
			doc.addEventListener("keydown", ESC_HANDLER);
		} catch {}
		escDoc = doc;
	}
}
/** 关闭分享卡工作室（配置留在草稿里，下次打开沿用） */
function closeAnnualShare() {
	if (!host) return;
	open = false;
	host.hidden = true;
	host.classList.remove("is-open");
	host.innerHTML = "";
	liveCanvas = null;
	source = null;
	context = null;
	try {
		clearTimeout(previewTimer);
	} catch {}
	try {
		clearTimeout(resetTimer);
	} catch {}
	resetArmed = false;
	try {
		escDoc?.removeEventListener("keydown", ESC_HANDLER);
	} catch {}
	escDoc = null;
}
function isAnnualShareOpen() {
	return open;
}
/** 酒馆聊天数据后来读完了：工作室开着就整体刷新选项（保留已选） */
function syncAnnualShareSource(src) {
	if (!open || !host || !src) return;
	source = src;
	context = shareContextOf(src.report, src.tavern);
	config = normalizeShareConfig(config, context);
	rebuildStudio();
}
//#endregion
//#region src/ui/annual-report.ts
/**
* 2026 年度报告（独立阅读层，无导航项二级视图）。
*
* - 只读 repository 提供的全量轻量历史，聚合全部在 data/annual-report.ts；
* - 热词 / 世界线重选 / 角色与内心戏 / 年度成就几张页额外读取本机酒馆聊天记录
*   （data/tavern-year.ts，一次读取同时聚合全部聊天维度），只统计目标年份的消息，仅内存统计；
* - 16 页一屏一重点，入口在概览顶部横幅（无当年记录时隐藏）；
* - 不新增任何采集 / 字段 / 存储，页面本身不写入任何状态。
*/
var TOTAL_PAGES = 16;
var PAGE_GLYPHS = [
	"🎭",
	"📊",
	"🕰️",
	"🎭",
	"💬",
	"🧠",
	"🧾",
	"🩺",
	"📸",
	"🧩",
	"💭",
	"🎰",
	"🎬",
	"🔮",
	"🏅",
	"✨"
];
var TAVERN_SLIDE_INDEXES = [
	10,
	11,
	12,
	14
];
var tavernState = {
	status: "idle",
	year: 0,
	data: null
};
var tavernSeq = 0;
/** 分享卡数据源：酒馆聊天还在读时不带聊天维度，读完后 syncAnnualShareSource 会补上 */
function currentShareSource() {
	if (!report || !report.hasData) return null;
	return {
		report,
		tavern: tavernState.status === "done" ? tavernState.data : null,
		pendingTavern: tavernState.status === "loading" || tavernState.status === "idle"
	};
}
var currentPage = 0;
var report = null;
var loadSeq = 0;
var goOverview = null;
var hintDismissed = false;
var suppressClick = false;
var dragBound = false;
var keyHandler = null;
var keyDoc = null;
var dragState = null;
function getDoc$14() {
	return window.parent?.document ?? document;
}
function fmtInt(n) {
	const v = Number(n);
	return Number.isFinite(v) ? Math.round(v).toLocaleString("zh-CN") : "0";
}
function fmtPct(ratio, digits = 1) {
	const v = Number(ratio);
	return Number.isFinite(v) ? `${(v * 100).toFixed(digits)}%` : "0%";
}
function fmtMoney(cny, digits = 4) {
	try {
		return formatMoney(cny || 0, digits);
	} catch {
		return `¥${(cny || 0).toFixed(digits)} CNY`;
	}
}
function fmtTokens(value) {
	const unit = tokenUnitOf(state$2.settings);
	const title = tokenTitle(value, unit);
	const text = esc$3(formatToken(value, unit));
	return title ? `<span title="${esc$3(title)} tokens">${text}</span>` : text;
}
/** 纯文本 token 格式：只能放进 HTML 属性（title / aria-label）时使用，不能把 fmtTokens 的 HTML 塞进属性。 */
function fmtTokensText(value) {
	try {
		return formatToken(value, tokenUnitOf(state$2.settings));
	} catch {
		return String(value);
	}
}
function fmtDate(dateStr) {
	const parts = String(dateStr || "").split("-");
	if (parts.length !== 3) return esc$3(dateStr);
	return `${Number(parts[1])} 月 ${Number(parts[2])} 日`;
}
function fmtDuration(ms) {
	const v = Number(ms) || 0;
	if (v < 1e3) return `${Math.round(v)} 毫秒`;
	if (v < 6e4) return `${(v / 1e3).toFixed(1)} 秒`;
	if (v < 36e5) return `${Math.floor(v / 6e4)} 分 ${Math.round(v % 6e4 / 1e3)} 秒`;
	return `${(v / 36e5).toFixed(1)} 小时`;
}
function sessionName(s) {
	return s.roleName || s.chatName || s.chatId || "未记录会话";
}
function sessionFullTitle(s) {
	return s.roleName && s.chatName && s.chatName !== s.roleName ? `${s.roleName} · ${s.chatName}` : sessionName(s);
}
function pageShellHTML(r, page) {
	const slides = PAGE_RENDERERS.map((renderer, i) => `<section class="aus-ar-slide${i === page ? " is-active" : ""}" data-ar-slide="${i}" aria-hidden="${i === page ? "false" : "true"}"><span class="aus-ar-glyph" aria-hidden="true">${PAGE_GLYPHS[i] || "✦"}</span>${renderer(r)}</section>`).join("");
	const dots = Array.from({ length: TOTAL_PAGES }, (_, i) => `<button type="button" class="aus-ar-dot${i === page ? " is-active" : ""}" data-annual-action="goto" data-annual-page="${i}" aria-label="第 ${i + 1} 页"${i === page ? " aria-current=\"page\"" : ""}></button>`).join("");
	const percent = Math.round((page + 1) / TOTAL_PAGES * 100);
	return `<div class="aus-ar" data-ar-ready="1">
    <div class="aus-ar-glow aus-ar-glow-a" aria-hidden="true"></div>
    <div class="aus-ar-glow aus-ar-glow-b" aria-hidden="true"></div>
    <div class="aus-ar-stage">
      <div class="aus-ar-top">
        <button type="button" class="aus-ar-back" data-annual-action="back">${icon("chevron-left", 16)}<span>返回概览</span></button>
        <span class="aus-ar-brand">${r.year} · 年度报告</span>
        <div class="aus-ar-top-right">
          <span class="aus-ar-counter" aria-live="polite"><b>${String(page + 1).padStart(2, "0")}</b> / ${TOTAL_PAGES}</span>
          <button type="button" class="aus-ar-share-btn" data-annual-action="share" aria-label="生成年度分享卡" title="生成分享卡">${icon("share", 15)}</button>
        </div>
      </div>
      <div class="aus-ar-progress" aria-hidden="true"><i class="aus-ar-progress-fill" style="width:${percent}%"></i></div>
      <div class="aus-ar-viewport">
        <div class="aus-ar-track" style="transform:translate3d(-${page * 100}%,0,0)">${slides}</div>
      </div>
      <div class="aus-ar-bottom">
        <button type="button" class="aus-ar-arrow aus-ar-arrow-prev" data-annual-action="prev" aria-label="上一页"${page === 0 ? " disabled" : ""}>${icon("chevron-left", 20)}</button>
        <div class="aus-ar-dots" role="tablist" aria-label="报告页数">${dots}</div>
        <button type="button" class="aus-ar-arrow aus-ar-arrow-next" data-annual-action="next" aria-label="下一页"${page === 15 ? " disabled" : ""}>${icon("chevron-right", 20)}</button>
      </div>
      <div class="aus-ar-hint${hintDismissed ? " is-hidden" : ""}" aria-hidden="true">
        <span class="aus-ar-hint-arrows">${icon("chevron-left", 13)}${icon("chevron-right", 13)}</span>
        <span class="aus-ar-hint-text-mobile">左右滑动翻页</span>
        <span class="aus-ar-hint-text-desktop">拖动或 ← → 键翻页</span>
      </div>
    </div>
  </div>`;
}
function renderCover(r) {
	return `<div class="aus-ar-cover">
    <div class="aus-ar-cover-badge">SillyTavern · API 用量统计</div>
    <div class="aus-ar-cover-year">${r.year}</div>
    <div class="aus-ar-cover-title">年度报告</div>
    <div class="aus-ar-cover-keyword">你的年度关键词 · <strong>${esc$3(r.persona.keyword)}</strong></div>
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
function renderOverviewPage(r) {
	const firstUse = r.firstUseAt ? fmtDate(localDay(r.firstUseAt)) : "—";
	const milestone = r.milestone1M ? `${fmtDate(r.milestone1M.date)}` : "还在路上";
	const peakDay = r.peakTokenDay ? `${fmtDate(r.peakTokenDay.date)} · ${fmtTokens(r.peakTokenDay.tokens)}` : "—";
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
function heatmapHTML(r) {
	const year = r.year;
	const start = new Date(year, 0, 1);
	const end = new Date(year + 1, 0, 1);
	const days = Math.round((end.getTime() - start.getTime()) / 864e5);
	const offset = (start.getDay() + 6) % 7;
	const weeks = Math.ceil((offset + days) / 7);
	const cells = [];
	for (let i = 0; i < offset; i++) cells.push("<i class=\"aus-ar-hm-cell aus-ar-hm-void\" aria-hidden=\"true\"></i>");
	let max = 0;
	for (let i = 0; i < days; i++) {
		const date = new Date(year, 0, 1 + i);
		const key = localDay(date.getTime());
		const count = r.dailyRequests[key] || 0;
		if (count > max) max = count;
		let lv = 0;
		if (count > 0 && max > 0) {
			const ratio = count / max;
			lv = ratio <= .15 ? 1 : ratio <= .35 ? 2 : ratio <= .65 ? 3 : 4;
		}
		const label = `${date.getMonth() + 1} 月 ${date.getDate()} 日 · ${count} 次请求`;
		cells.push(`<i class="aus-ar-hm-cell${lv > 0 ? ` aus-ar-hm-lv${lv}` : ""}" title="${label}" aria-label="${label}"></i>`);
	}
	return `<div class="aus-ar-heatmap" style="--ar-weeks:${weeks}" role="img" aria-label="${year} 年每日请求热力图">${cells.join("")}</div>`;
}
function renderRhythmPage(r) {
	const maxHour = Math.max(1, ...r.hourly);
	const hourBars = r.hourly.map((count, h) => `<div class="aus-ar-hour${h === r.peakHour ? " is-peak" : ""}" title="${h}:00 · ${count} 次">
      <div class="aus-ar-hour-track"><div class="aus-ar-hour-bar" style="height:${count > 0 ? Math.max(4, Math.round(count / maxHour * 100)) : 0}%"></div></div>
      <span>${h % 6 === 0 ? h : ""}</span>
    </div>`).join("");
	const maxMonth = Math.max(1, ...r.monthly.map((m) => m.requests));
	const monthBars = r.monthly.map((m) => `<div class="aus-ar-month" title="${m.month} 月 · ${m.requests} 次请求 · ${esc$3(fmtTokensText(m.tokens))} tokens">
      <div class="aus-ar-month-track"><div class="aus-ar-month-bar" style="height:${m.requests > 0 ? Math.max(4, Math.round(m.requests / maxMonth * 100)) : 0}%"></div></div>
      <span>${m.month}</span>
    </div>`).join("");
	const peakRequestDay = r.peakRequestDay ? `${fmtDate(r.peakRequestDay.date)} · ${fmtInt(r.peakRequestDay.requests)} 次请求` : "—";
	const streak = r.longestActiveStreak > 0 ? `${r.longestActiveStreak} 天${r.longestStreakRange ? `（${fmtDate(r.longestStreakRange.start)} – ${fmtDate(r.longestStreakRange.end)}）` : ""}` : "—";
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
      <div class="aus-ar-stat"><span>最活跃小时</span><b>${r.peakHour === null ? "—" : `${r.peakHour}:00`}</b></div>
      <div class="aus-ar-stat"><span>夜间占比（23–5 点）</span><b>${fmtPct(r.nightRatio)}</b></div>
      <div class="aus-ar-stat"><span>周末占比</span><b>${fmtPct(r.weekendRatio)}</b></div>
      <div class="aus-ar-stat"><span>最晚一次</span><b>${r.latestTime ? r.latestTime.time : "—"}</b></div>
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
        <div><span>最晚的一次</span><b>${r.latestTime ? `${fmtDate(r.latestTime.date)} ${r.latestTime.time}` : "—"}</b></div>
      </div>
    </div>
    <div class="aus-ar-foot-note">口径：按本地时间的小时 / 星期 / 日期聚合；夜间指 23:00–04:59；连续活跃按自然日计算；每日热力图按当年单日最高请求数分四档着色。</div>`;
}
function renderRolesPage(r) {
	if (r.roles.count === 0) return `<div class="aus-ar-head">
        <div class="aus-ar-kicker">03 · 角色卡榜</div>
        <h2 class="aus-ar-title">年度角色卡榜</h2>
      </div>
      <div class="aus-ar-card aus-ar-empty-card">这一年的会话名都是自定义命名，没能解析出角色。其他统计不受影响。</div>
      <div class="aus-ar-foot-note">口径：角色名由默认会话名「角色 - YYYY-MM-DD@HHhMMmSSs」解析；自定义命名会话不计入角色榜。</div>`;
	const topRows = r.roles.top.map((role, i) => {
		const share = r.totalRequests ? role.requests / r.totalRequests : 0;
		return `<div class="aus-ar-rank-row">
      <span class="aus-ar-rank-no">${i + 1}</span>
      <div class="aus-ar-rank-main">
        <div class="aus-ar-rank-name">${esc$3(role.name)}<em>${role.sessions} 个会话</em></div>
        <div class="aus-ar-rank-bar"><i style="width:${Math.max(2, Math.round(share * 100))}%"></i></div>
      </div>
      <div class="aus-ar-rank-val">${fmtInt(role.requests)} 次<small>${fmtPct(share)}</small></div>
    </div>`;
	}).join("");
	const awardCards = [];
	const awards = r.roles.awards;
	if (awards.bestPartner) awardCards.push({
		title: "最佳搭档",
		award: awards.bestPartner,
		text: `${fmtInt(awards.bestPartner.value)} 次请求`
	});
	if (awards.mostFlipped) awardCards.push({
		title: "最常翻牌",
		award: awards.mostFlipped,
		text: `${awards.mostFlipped.value} 天都有来`
	});
	if (awards.longest) awardCards.push({
		title: "最长情",
		award: awards.longest,
		text: `跨度 ${awards.longest.value} 天`
	});
	if (awards.newcomer) awardCards.push({
		title: "年度新朋友",
		award: awards.newcomer,
		text: `${fmtInt(awards.newcomer.value)} 次请求`
	});
	if (awards.newChatter) awardCards.push({
		title: "最会开新档",
		award: awards.newChatter,
		text: `新开 ${awards.newChatter.value} 个会话`
	});
	const awardHTML = awardCards.map((card) => `<div class="aus-ar-award">
      <div class="aus-ar-award-title">${card.title}</div>
      <div class="aus-ar-award-name">${esc$3(card.award.role.name)}</div>
      <div class="aus-ar-award-val">${card.text}</div>
    </div>`).join("");
	return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">03 · 角色卡榜</div>
      <h2 class="aus-ar-title">年度角色卡榜</h2>
      <div class="aus-ar-subtitle">这一年你一共认识了 <b>${r.roles.count}</b> 位角色</div>
    </div>
    <div class="aus-ar-card">
      <div class="aus-ar-card-title">最常出现的角色 Top ${r.roles.top.length}</div>
      <div class="aus-ar-rank-list">${topRows}</div>
    </div>
    ${awardHTML ? `<div class="aus-ar-card"><div class="aus-ar-card-title">年度角色奖</div><div class="aus-ar-award-grid">${awardHTML}</div></div>` : ""}
    <div class="aus-ar-foot-note">口径：角色名由默认会话名「角色 - YYYY-MM-DD@HHhMMmSSs」解析，同名角色合并其名下所有会话；自定义命名会话不计入角色榜；「新朋友」指往年没有记录的角色。</div>`;
}
function sessionCard(title, s, valueHTML, sub) {
	if (!s) return "";
	return `<div class="aus-ar-session-card">
    <div class="aus-ar-session-title">${title}</div>
    <div class="aus-ar-session-name" title="${esc$3(sessionFullTitle(s))}">${esc$3(sessionName(s))}</div>
    <div class="aus-ar-session-val">${valueHTML}</div>
    <div class="aus-ar-session-sub">${sub}</div>
  </div>`;
}
function renderSessionsPage(r) {
	const cards = [];
	const topReq = r.sessions.topByRequests;
	if (topReq) cards.push(sessionCard("单会话最多请求", topReq, `${fmtInt(topReq.requests)} 次`, `${fmtDate(localDay(topReq.firstAt))} – ${fmtDate(localDay(topReq.lastAt))} · 活跃 ${topReq.activeDays} 天`));
	if (r.sessions.topByCost) cards.push(sessionCard("最贵会话", r.sessions.topByCost, fmtMoney(r.sessions.topByCost.cost, 2), `${fmtInt(r.sessions.topByCost.requests)} 次请求 · ${fmtTokens(r.sessions.topByCost.tokens)} tokens`));
	if (r.sessions.topBySpan) cards.push(sessionCard("最长跨度会话", r.sessions.topBySpan, `${r.sessions.topBySpan.spanDays} 天`, `${fmtDate(localDay(r.sessions.topBySpan.firstAt))} – ${fmtDate(localDay(r.sessions.topBySpan.lastAt))}`));
	if (r.sessions.topShare) cards.push(sessionCard("单会话占比最高", r.sessions.topShare.session, fmtPct(r.sessions.topShare.ratio), `${fmtInt(r.sessions.topShare.session.requests)} 次请求，占了全年的 ${fmtPct(r.sessions.topShare.ratio)}`));
	const tokenDay = r.sessions.topTokenDay ? `<div class="aus-ar-session-card">
        <div class="aus-ar-session-title">单日最高 Tokens</div>
        <div class="aus-ar-session-name">${fmtDate(r.sessions.topTokenDay.date)}</div>
        <div class="aus-ar-session-val">${fmtTokens(r.sessions.topTokenDay.tokens)}</div>
        <div class="aus-ar-session-sub">这一天烧掉的 tokens 最多</div>
      </div>` : "";
	return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">04 · 会话之最</div>
      <h2 class="aus-ar-title">年度会话之最</h2>
      <div class="aus-ar-subtitle">这一年你在 <b>${fmtInt(r.sessions.count)}</b> 个会话里留下了足迹</div>
    </div>
    <div class="aus-ar-session-grid">${cards.join("")}${tokenDay}</div>
    <div class="aus-ar-foot-note">口径：会话按 chatId 聚合（含自定义命名会话；旧记录缺 chatId 时按会话名归组），无法归属会话的请求（如扩展直连）不计入会话榜；「跨度」为首次到末次记录的天数（含首尾）。</div>`;
}
function renderModelsPage(r) {
	const topRows = r.models.top.map((m, i) => `<div class="aus-ar-rank-row">
      <span class="aus-ar-rank-no">${i + 1}</span>
      <div class="aus-ar-rank-main">
        <div class="aus-ar-rank-name">${esc$3(m.model)}<em>tokens 占比 ${fmtPct(m.tokenShare)}</em></div>
        <div class="aus-ar-rank-bar"><i style="width:${Math.max(2, Math.round(m.requestShare * 100))}%"></i></div>
      </div>
      <div class="aus-ar-rank-val">${fmtInt(m.requests)} 次<small>${fmtPct(m.requestShare)}</small></div>
    </div>`).join("");
	const facts = [];
	if (r.models.newFavorite) facts.push(`<div class="aus-ar-fact"><span>年度新欢</span><b>${esc$3(r.models.newFavorite.model)}</b><small>${fmtInt(r.models.newFavorite.requests)} 次请求，往年没用过</small></div>`);
	if (r.models.oldLove) facts.push(`<div class="aus-ar-fact"><span>旧爱</span><b>${esc$3(r.models.oldLove.model)}</b><small>往年用过 ${fmtInt(r.models.oldLove.requests)} 次，今年没再翻牌</small></div>`);
	facts.push(`<div class="aus-ar-fact"><span>换模型次数</span><b>${fmtInt(r.models.switches)} 次</b><small>按时间顺序相邻记录切换计一次</small></div>`);
	if (r.models.efficient) facts.push(`<div class="aus-ar-fact"><span>效率之王</span><b>${esc$3(r.models.efficient.model)}</b><small>平均每请求 ${fmtTokens(r.models.efficient.avgTokensPerRequest)} tokens（≥3 次请求）</small></div>`);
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
      <div class="aus-ar-facts">${facts.join("")}</div>
    </div>
    <div class="aus-ar-foot-note">口径：模型按记录里的模型名聚合；「新欢」指往年没有记录、今年用得最多的模型；「旧爱」需要往年历史。</div>`;
}
function renderBillingPage(r) {
	const b = r.billing;
	const maxMonth = Math.max(0, ...b.monthlyCost);
	const monthBars = b.monthlyCost.map((cost, i) => `<div class="aus-ar-receipt-month" title="${i + 1} 月 · ${fmtMoney(cost, 2)}">
      <div class="aus-ar-receipt-month-track"><div class="aus-ar-receipt-month-bar" style="height:${cost > 0 && maxMonth > 0 ? Math.max(4, Math.round(cost / maxMonth * 100)) : 0}%"></div></div>
      <span>${i + 1}</span>
    </div>`).join("");
	const mostDay = b.mostExpensiveDay ? `${fmtDate(b.mostExpensiveDay.date)} · ${fmtMoney(b.mostExpensiveDay.cost, 2)}` : "—";
	const mostReq = b.mostExpensiveRequest ? `${fmtMoney(b.mostExpensiveRequest.value, 2)} · ${esc$3(b.mostExpensiveRequest.model)}` : "—";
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
      ` : ""}
      <div class="aus-ar-receipt-sep"></div>
      <div class="aus-ar-receipt-line"><span>缓存命中率</span><b>${fmtPct(b.cacheHitRate)}</b></div>
      <div class="aus-ar-receipt-line"><span>命中 Tokens</span><b>${fmtTokens(b.cacheHitTokens)}</b></div>
      <div class="aus-ar-receipt-line"><span>日均花费（活跃日）</span><b>${fmtMoney(b.avgCostPerActiveDay, 4)}</b></div>
      <div class="aus-ar-receipt-line"><span>平均每请求</span><b>${fmtMoney(b.avgCostPerRequest, 4)}</b></div>
      <div class="aus-ar-receipt-line"><span>最贵一天</span><b>${mostDay}</b></div>
      <div class="aus-ar-receipt-line"><span>最贵一笔</span><b>${mostReq}</b></div>
      ${b.unpricedCount > 0 ? `<div class="aus-ar-receipt-line"><span>未定价记录</span><b>${fmtInt(b.unpricedCount)} 条（按 0 计）</b></div>` : ""}
      <div class="aus-ar-receipt-sep"></div>
      <div class="aus-ar-receipt-monthly">${monthBars}</div>
      <div class="aus-ar-receipt-foot">谢谢惠顾 · 明年再来</div>
    </div>
    <div class="aus-ar-foot-note">口径：金额按当前显示币种换算；缓存命中率 = 命中 Tokens ÷（命中 + 未命中）；未定价记录按 0 计。</div>`;
}
function renderHealthPage(r) {
	const h = r.health;
	const items = [];
	if (h.streamedRatio !== null) items.push(`<div class="aus-ar-fact"><span>流式响应占比</span><b>${fmtPct(h.streamedRatio)}</b><small>有流式标记的 ${fmtInt(h.streamedKnown)} 条记录</small></div>`);
	if (h.ttft) items.push(`<div class="aus-ar-fact"><span>首字延迟（TTFT）</span><b>平均 ${(h.ttft.avg / 1e3).toFixed(2)} 秒</b><small>最快 ${(h.ttft.min / 1e3).toFixed(2)} 秒 · 最慢 ${(h.ttft.max / 1e3).toFixed(2)} 秒 · 样本 ${fmtInt(h.ttft.count)} 条</small></div>`);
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
      <div class="aus-ar-facts">${items.join("")}</div>
    </div>
    <div class="aus-ar-foot-note">口径：首字延迟 / 速度只取非中断、非估算且耗时大于 0 的可靠样本；均值忽略 0 与空值；截断不含用户手动停止；估算记录不进性能均值。</div>`;
}
function momentCard(title, m, valueHTML) {
	if (!m) return "";
	return `<div class="aus-ar-moment">
    <div class="aus-ar-moment-title">${title}</div>
    <div class="aus-ar-moment-val">${valueHTML}</div>
    <div class="aus-ar-moment-meta">${fmtDate(m.date)} ${m.time} · ${esc$3(m.model)}</div>
    <div class="aus-ar-moment-session" title="${esc$3(m.session)}">${esc$3(m.session)}</div>
  </div>`;
}
function renderMomentsPage(r) {
	const mo = r.moments;
	const cards = [];
	cards.push(momentCard("最贵一笔", mo.mostExpensive, mo.mostExpensive ? fmtMoney(mo.mostExpensive.value, 4) : ""));
	cards.push(momentCard("最大上下文", mo.biggestContext, mo.biggestContext ? `${fmtTokens(mo.biggestContext.value)} tokens` : ""));
	cards.push(momentCard("最长回答", mo.longestAnswer, mo.longestAnswer ? `${fmtTokens(mo.longestAnswer.value)} tokens` : ""));
	cards.push(momentCard("最快生成", mo.fastest, mo.fastest ? `${mo.fastest.value.toFixed(1)} tokens/秒` : ""));
	cards.push(momentCard("最慢等待", mo.slowestFirstToken, mo.slowestFirstToken ? `${(mo.slowestFirstToken.value / 1e3).toFixed(2)} 秒` : ""));
	cards.push(momentCard("最久思考", mo.longestThink, mo.longestThink ? fmtDuration(mo.longestThink.value) : ""));
	cards.push(momentCard("最晚时刻", mo.latestHour, mo.latestHour ? mo.latestHour.time : ""));
	if (mo.mostIntenseDay) cards.push(`<div class="aus-ar-moment">
      <div class="aus-ar-moment-title">最上头一天</div>
      <div class="aus-ar-moment-val">${fmtInt(mo.mostIntenseDay.requests)} 次请求</div>
      <div class="aus-ar-moment-meta">${fmtDate(mo.mostIntenseDay.date)}</div>
    </div>`);
	return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">08 · 年度瞬间</div>
      <h2 class="aus-ar-title">年度瞬间明信片</h2>
    </div>
    <div class="aus-ar-moment-grid">${cards.join("")}</div>
    <div class="aus-ar-foot-note">口径：「最快生成」按可靠样本的生成速率最大值；「最慢等待」按可靠样本的首字延迟最大值；缺项自动隐藏。</div>`;
}
function renderOriginPage(r) {
	const o = r.origin;
	const sourceRows = [
		{
			label: "对话",
			count: o.counts.tavern
		},
		{
			label: "扩展",
			count: o.counts.extension
		},
		{
			label: "脚本",
			count: o.counts.script
		},
		{
			label: "未识别",
			count: o.counts.unknown
		}
	];
	const maxCount = Math.max(1, ...sourceRows.map((row) => row.count));
	const sourceHTML = sourceRows.map((row) => `<div class="aus-ar-source-row">
      <span class="aus-ar-source-label">${row.label}</span>
      <div class="aus-ar-source-bar"><i style="width:${row.count > 0 ? Math.max(2, Math.round(row.count / maxCount * 100)) : 0}%"></i></div>
      <span class="aus-ar-source-val">${fmtInt(row.count)} 次<small>${o.total ? fmtPct(row.count / o.total) : "0%"}</small></span>
    </div>`).join("");
	const listHTML = (title, rows) => rows.length ? `<div class="aus-ar-origin-block"><div class="aus-ar-card-title">${title}</div>${rows.map((row) => `<div class="aus-ar-origin-line"><span title="${esc$3(row.label)}">${esc$3(row.label)}</span><b>${fmtInt(row.count)} 次</b></div>`).join("")}</div>` : "";
	const agentBlock = o.agent ? `<div class="aus-ar-card aus-ar-agent-egg">
        <div class="aus-ar-card-title">Agent 模式彩蛋</div>
        <div class="aus-ar-inline-stats">
          <span><b>${fmtInt(o.agent.count)}</b> 条记录</span>
          <span><b>${fmtInt(o.agent.runs)}</b> 个 Run</span>
          <span><b>${fmtInt(o.agent.turns)}</b> 个模型回合</span>
        </div>
        <div class="aus-ar-foot-note">TauriTavern Agent 模式由宿主记账；这些记录不经过酒馆的常规生成事件。</div>
      </div>` : "";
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
        ${listHTML("最常出现的扩展", o.topExtensions)}
        ${listHTML("最常出现的脚本", o.topScripts)}
        ${listHTML("最常用的接入端点", o.topEndpoints)}
      </div>
    </div>
    ${agentBlock}
    <div class="aus-ar-foot-note">口径：请求来源由酒馆扩展的调用栈判定（对话 / 扩展 / 脚本），旧记录没有来源字段时归入「未识别」；扩展与脚本只在被识别到时统计。</div>`;
}
function renderWordsPage(r) {
	const st = tavernState;
	const head = `<div class="aus-ar-head aus-ar-words-head">
      <div class="aus-ar-kicker">10 · 年度热词</div>
      <h2 class="aus-ar-title">你的年度嘴替</h2>
    </div>`;
	if (st.status === "loading" || st.status === "idle") return `${head}<div class="aus-ar-words-loading">
      <div class="aus-ar-words-loading-emoji" aria-hidden="true">💭</div>
      <div class="aus-ar-words-loading-title">正在翻你在酒馆里说过的话…</div>
      <div class="aus-ar-foot-note">只读取本机酒馆聊天记录，在内存中统计，不上传、不落盘。</div>
    </div>`;
	if (st.status === "empty" || st.status === "error" || !st.data) {
		const reason = st.status === "error" ? st.reason || "failed" : st.reason || "no-messages";
		let title = "今年还没在酒馆里找到你说过的话";
		let sub = "等你在酒馆里多聊几句，再来看看年度热词。";
		if (reason === "no-tavern") {
			title = "没找到本机酒馆的聊天记录";
			sub = "当前页面似乎不在酒馆里运行，或酒馆版本不支持读取本地聊天接口。";
		} else if (reason === "no-chats") {
			title = "今年还没有在酒馆里开过对话";
			sub = "等你在酒馆里聊几句，再来看看年度热词。";
		} else if (reason === "failed") {
			title = "没能读取酒馆聊天记录";
			sub = "可能是当前酒馆版本不支持本地聊天接口，或页面不在酒馆里运行。";
		}
		const diag = st.diag;
		const diagText = diag ? `找到 ${fmtInt(diag.characters)} 个角色 / ${fmtInt(diag.chats)} 个会话 / ${fmtInt(diag.messages)} 条你发的消息` : "";
		return `${head}<div class="aus-ar-words-empty">
      <div class="aus-ar-words-empty-emoji" aria-hidden="true">💭</div>
      <div class="aus-ar-words-empty-title">${title}</div>
      <div class="aus-ar-words-empty-sub">${sub}</div>
      ${diagText ? `<div class="aus-ar-words-empty-diag">${diagText}</div>` : ""}
      <div class="aus-ar-foot-note">口径：读取本机 SillyTavern / TauriTavern 聊天记录中你发送的消息，只统计 ${r.year} 年；只保留两个及以上字符的词，不过滤停用词；仅在本机内存中分词统计，不上传、不落盘、不新增采集。</div>
    </div>`;
	}
	const d = st.data;
	if (!d.words.length) return `${head}<div class="aus-ar-words-empty">
      <div class="aus-ar-words-empty-emoji" aria-hidden="true">💭</div>
      <div class="aus-ar-words-empty-title">你说的话里还没有可以统计的字词</div>
      <div class="aus-ar-words-empty-sub">只统计两个及以上字符的词，单字、纯数字与符号不计入。</div>
      <div class="aus-ar-foot-note">口径：读取本机酒馆聊天记录中你发送的 ${fmtInt(d.userMessages)} 条消息，只统计 ${r.year} 年；仅在本机内存中分词统计，不上传、不落盘、不新增采集。</div>
    </div>`;
	const top = d.words;
	const max = top[0]?.count || 1;
	const min = top[top.length - 1]?.count || 1;
	const cloud = top.map((w, i) => {
		const ratio = max === min ? 1 : (w.count - min) / (max - min);
		const size = Math.round(15 + Math.pow(ratio, .62) * 30);
		return `<span class="aus-ar-word aus-ar-word-t${i % 6}" style="--wf-size:${size}px" title="${esc$3(w.word)} · ${fmtInt(w.count)} 次">${esc$3(w.word)}</span>`;
	}).join("");
	const rows = top.slice(0, 8).map((w, i) => `<div class="aus-ar-word-row">
      <span class="aus-ar-word-rank">${String(i + 1).padStart(2, "0")}</span>
      <span class="aus-ar-word-name">${esc$3(w.word)}</span>
      <div class="aus-ar-word-bar"><i style="width:${Math.max(4, Math.round(w.count / max * 100))}%"></i></div>
      <b class="aus-ar-word-count">${fmtInt(w.count)}</b>
    </div>`).join("");
	const avgUserChars = d.userMessages ? Math.round(d.userChars / d.userMessages) : 0;
	const emojiRow = d.emojis.length ? `<div class="aus-ar-emoji-row" aria-label="年度表情">${d.emojis.map((e) => `<span class="aus-ar-emoji" title="${fmtInt(e.count)} 次">${esc$3(e.emoji)}<i>${fmtInt(e.count)}</i></span>`).join("")}</div>` : "";
	return `${head}
    <div class="aus-ar-words-hero">
      <div class="aus-ar-words-top">${esc$3(top[0].word)}</div>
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
function tavernLoadingHTML(text) {
	return `<div class="aus-ar-words-loading">
      <div class="aus-ar-words-loading-emoji" aria-hidden="true">💭</div>
      <div class="aus-ar-words-loading-title">${text}</div>
      <div class="aus-ar-foot-note">只读取本机酒馆聊天记录，在内存中统计，不上传、不落盘。</div>
    </div>`;
}
/** 酒馆聊天记录读不到时的空状态（重选 / 角色与内心戏页共用） */
function tavernUnavailableHTML(r, something) {
	const st = tavernState;
	const reason = st.status === "error" ? st.reason || "failed" : st.reason || "no-messages";
	let title = "今年还没有在酒馆里找到" + something;
	let sub = "等你在酒馆里多聊几句，再来这里看看。";
	if (reason === "no-tavern") {
		title = "没找到本机酒馆的聊天记录";
		sub = "当前页面似乎不在酒馆里运行，或酒馆版本不支持读取本地聊天接口。";
	} else if (reason === "no-chats") {
		title = "今年还没有在酒馆里开过对话";
		sub = "等你在酒馆里聊几句，再来这里看看。";
	} else if (reason === "failed") {
		title = "没能读取酒馆聊天记录";
		sub = "可能是当前酒馆版本不支持本地聊天接口，或页面不在酒馆里运行。";
	}
	const diag = st.diag;
	const diagText = diag ? `找到 ${fmtInt(diag.characters)} 个角色 / ${fmtInt(diag.chats)} 个会话 / ${fmtInt(diag.messages)} 条你发的消息` : "";
	return `<div class="aus-ar-words-empty">
      <div class="aus-ar-words-empty-emoji" aria-hidden="true">💭</div>
      <div class="aus-ar-words-empty-title">${title}</div>
      <div class="aus-ar-words-empty-sub">${sub}</div>
      ${diagText ? `<div class="aus-ar-words-empty-diag">${diagText}</div>` : ""}
    </div>`;
}
function renderSwipesPage(r) {
	const head = `<div class="aus-ar-head">
      <div class="aus-ar-kicker">11 · 世界线重选</div>
      <h2 class="aus-ar-title">你推倒重来过多少次</h2>
    </div>`;
	const st = tavernState;
	if (st.status === "idle" || st.status === "loading") return `${head}${tavernLoadingHTML("正在数你重选过多少次世界线…")}`;
	if (!st.data) return `${head}${tavernUnavailableHTML(r, "重选记录")}`;
	const d = st.data;
	if (d.swipes === 0) return `${head}<div class="aus-ar-words-empty">
      <div class="aus-ar-words-empty-emoji" aria-hidden="true">🎯</div>
      <div class="aus-ar-words-empty-title">这一年你一次都没有重选过世界线</div>
      <div class="aus-ar-words-empty-sub">从一而终，四个字就是为你写的。</div>
      <div class="aus-ar-foot-note">口径：读取本机酒馆聊天记录里每条角色回复的 swipes 列表；重选次数 = 可切换的版本数 − 1，只统计 ${r.year} 年的消息。</div>
    </div>`;
	const swipeRate = d.aiMessages > 0 ? d.swipedMessages / d.aiMessages : 0;
	const bySwipes = d.swipeCharacters;
	const max = bySwipes[0]?.swipes || 1;
	const rows = bySwipes.map((c, i) => `<div class="aus-ar-rank-row">
      <span class="aus-ar-rank-no">${i + 1}</span>
      <div class="aus-ar-rank-main">
        <div class="aus-ar-rank-name">${esc$3(c.name)}<em>重选率 ${fmtPct(c.messages ? c.swipes / c.messages : 0)}</em></div>
        <div class="aus-ar-rank-bar"><i style="width:${Math.max(2, Math.round(c.swipes / max * 100))}%"></i></div>
      </div>
      <div class="aus-ar-rank-val">${fmtInt(c.swipes)} 次</div>
    </div>`).join("");
	const top = d.topSwipe;
	return `${head}
    <div class="aus-ar-bignum-wrap">
      <div class="aus-ar-bignum">${fmtInt(d.swipes)}</div>
      <div class="aus-ar-bignum-sub">次重选 · ${fmtPct(swipeRate)} 的角色回复被你推倒重来过</div>
    </div>
    ${rows ? `<div class="aus-ar-card"><div class="aus-ar-card-title">最常被翻案的角色</div><div class="aus-ar-rank-list">${rows}</div></div>` : ""}
    ${top ? `<blockquote class="aus-ar-quote">同一条回复，你重选了 <b>${fmtInt(top.swipes)}</b> 遍：「${esc$3(top.text)}」<cite>— ${esc$3(top.name || "角色")}${top.ts !== null ? " · " + fmtDate(localDay(top.ts)) : ""}</cite></blockquote>` : ""}
    <div class="aus-ar-foot-note">口径：来自本机酒馆聊天记录里每条角色回复的 swipes 列表，重选次数 = 可切换的版本数 − 1；只统计 ${r.year} 年的消息；不包含手动编辑替换的内容；仅本机统计，不上传、不落盘。</div>`;
}
function renderCharsPage(r) {
	const head = `<div class="aus-ar-head">
      <div class="aus-ar-kicker">12 · 角色与内心戏</div>
      <h2 class="aus-ar-title">角色们的年度演出</h2>
    </div>`;
	const st = tavernState;
	if (st.status === "idle" || st.status === "loading") return `${head}${tavernLoadingHTML("正在数角色们说了多少字…")}`;
	if (!st.data) return `${head}${tavernUnavailableHTML(r, "角色回复")}`;
	const d = st.data;
	if (d.aiMessages === 0) return `${head}<div class="aus-ar-words-empty">
      <div class="aus-ar-words-empty-emoji" aria-hidden="true">🎭</div>
      <div class="aus-ar-words-empty-title">这一年还没等到角色开口</div>
      <div class="aus-ar-words-empty-sub">今年的聊天记录里只有你说的话。</div>
    </div>`;
	const avgChars = d.aiMessages > 0 ? Math.round(d.aiChars / d.aiMessages) : 0;
	const charsPerBook = r.conversions.threeBodyChars || 9e5;
	const books = d.aiChars / charsPerBook;
	const booksText = books >= 1 ? `${books.toFixed(1)} 遍《三体》` : `《三体》的 ${fmtPct(books, 1)}`;
	const max = d.topCharacters[0]?.chars || 1;
	const rows = d.topCharacters.map((c, i) => `<div class="aus-ar-rank-row">
      <span class="aus-ar-rank-no">${i + 1}</span>
      <div class="aus-ar-rank-main">
        <div class="aus-ar-rank-name">${esc$3(c.name)}<em>${fmtInt(c.messages)} 条回复</em></div>
        <div class="aus-ar-rank-bar"><i style="width:${Math.max(2, Math.round(c.chars / max * 100))}%"></i></div>
      </div>
      <div class="aus-ar-rank-val">${fmtInt(c.chars)} 字</div>
    </div>`).join("");
	const longest = d.longestAi;
	const groups = d.groupCount > 0 ? `<div class="aus-ar-card">
        <div class="aus-ar-card-title">联合宇宙 · 群聊</div>
        <div class="aus-ar-inline-stats">
          <span><b>${fmtInt(d.groupCount)}</b> 个群聊</span>
          <span><b>${fmtInt(d.groupMessages)}</b> 条消息</span>
        </div>
        <div class="aus-ar-rank-list">${d.groups.map((g, i) => `<div class="aus-ar-rank-row">
          <span class="aus-ar-rank-no">${i + 1}</span>
          <div class="aus-ar-rank-main">
            <div class="aus-ar-rank-name">${esc$3(g.name)}${g.members > 0 ? `<em>${fmtInt(g.members)} 位成员</em>` : ""}</div>
          </div>
          <div class="aus-ar-rank-val">${fmtInt(g.messages)} 条</div>
        </div>`).join("")}</div>
      </div>` : "";
	return `${head}
    <div class="aus-ar-bignum-wrap">
      <div class="aus-ar-bignum">${fmtInt(d.aiChars)}</div>
      <div class="aus-ar-bignum-sub">字 · 角色们今年的全部台词（不含内心戏）</div>
    </div>
    <div class="aus-ar-inline-stats aus-ar-words-stats">
      <span><b>${fmtInt(d.aiMessages)}</b> 条回复</span>
      <span>平均每条 <b>${fmtInt(avgChars)}</b> 字</span>
      ${d.reasoningChars > 0 ? `<span>内心戏 <b>${fmtInt(d.reasoningChars)}</b> 字</span>` : ""}
      <span><b>${fmtInt(d.characterCount)}</b> 位角色</span>
    </div>
    <div class="aus-ar-card aus-ar-fun">
      <div class="aus-ar-fun-item">
        <span>角色们的台词 ≈</span>
        <b>${booksText}</b>
        <small>按《三体》三部曲约 ${fmtInt(charsPerBook)} 字、只算回复正文粗算</small>
      </div>
    </div>
    ${rows ? `<div class="aus-ar-card"><div class="aus-ar-card-title">台词最多的角色</div><div class="aus-ar-rank-list">${rows}</div></div>` : ""}
    ${longest ? `<blockquote class="aus-ar-quote">「${esc$3(longest.text)}」<cite>— ${esc$3(longest.name || "角色")} · ${fmtInt(longest.chars)} 字${longest.ts !== null ? " · " + fmtDate(localDay(longest.ts)) : ""}</cite></blockquote>` : ""}
    ${groups}
    <div class="aus-ar-foot-note">口径：按本机酒馆聊天记录里角色回复的正文（去掉 HTML 标签与空白）统计，内心戏取每条消息的 extra.reasoning；只统计 ${r.year} 年的消息；群聊消息单独统计、不计入角色榜；仅本机统计，不上传、不落盘。</div>`;
}
function radarSVG(scores) {
	const cx = 150;
	const cy = 118;
	const radius = 80;
	const angle = (i) => (-90 + i * 72) * Math.PI / 180;
	const point = (i, r) => {
		const a = angle(i);
		return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
	};
	let svg = `<svg class="aus-ar-radar" viewBox="0 0 300 244" role="img" aria-label="年度人格五维雷达图">`;
	svg += `<defs><linearGradient id="aus-ar-radar-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--ar-orange)"/><stop offset="0.55" stop-color="var(--ar-pink)"/><stop offset="1" stop-color="var(--ar-violet)"/></linearGradient></defs>`;
	for (const level of [
		.25,
		.5,
		.75,
		1
	]) {
		const pts = scores.map((_, i) => point(i, radius * level).map((n) => n.toFixed(1)).join(",")).join(" ");
		svg += `<polygon points="${pts}" fill="none" stroke="var(--ar-line)" stroke-width="1"/>`;
	}
	for (let i = 0; i < scores.length; i++) {
		const [x, y] = point(i, radius);
		svg += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--ar-line)" stroke-width="1"/>`;
	}
	const dataPoints = scores.map((s, i) => point(i, radius * Math.max(0, Math.min(100, s.value)) / 100).map((n) => n.toFixed(1)).join(",")).join(" ");
	svg += `<polygon points="${dataPoints}" fill="url(#aus-ar-radar-grad)" fill-opacity="0.35" stroke="var(--ar-orange)" stroke-width="2" stroke-linejoin="round"/>`;
	for (let i = 0; i < scores.length; i++) {
		const [x, y] = point(i, 104);
		const anchor = i === 1 ? "start" : i === 4 ? "end" : "middle";
		svg += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle" fill="var(--ar-muted)" font-size="11" font-weight="600">${esc$3(scores[i].label)} ${scores[i].value}</text>`;
	}
	svg += "</svg>";
	return svg;
}
function renderPersonaPage(r) {
	const p = r.persona;
	const tags = p.tags.map((tag) => `<span class="aus-ar-tag">${esc$3(tag)}</span>`).join("");
	return `<div class="aus-ar-persona-hero">
      <div class="aus-ar-kicker">13 · 年度人格</div>
      <div class="aus-ar-persona-label">AI 眼中的你</div>
      <div class="aus-ar-persona-keyword">${esc$3(p.keyword)}</div>
    </div>
    <div class="aus-ar-radar-wrap">${radarSVG(p.scores)}</div>
    <div class="aus-ar-persona-tags">${tags}</div>
    <div class="aus-ar-persona-summary">${esc$3(p.summary)}</div>
    <div class="aus-ar-foot-note">评分规则（0–100）：熬夜 = 23–5 点请求占比；专一 = Top1 模型请求占比；长情 = 最长连续活跃天数（30 天满分）；缓存 = 缓存命中率；广度 = 模型数 + 角色数（10 个满分）。标签与年度关键词由以上分数按规则自动生成。</div>`;
}
function renderBadgesPage(r) {
	const tavern = tavernState.status === "done" ? tavernState.data : null;
	const badges = buildAnnualBadges(r, tavern);
	const waiting = tavernState.status === "idle" || tavernState.status === "loading";
	const grid = badges.length > 0 ? `<div class="aus-ar-badge-grid">${badges.map((b) => `<div class="aus-ar-badge" data-badge="${esc$3(b.id)}"><i aria-hidden="true">${b.icon}</i><b>${esc$3(b.name)}</b><span>${esc$3(b.desc)}</span></div>`).join("")}</div>` : `<div class="aus-ar-card aus-ar-empty-card">今年的用量还没攒够徽章，继续聊下去，明年会亮起来。</div>`;
	let said = "";
	if (tavern && tavern.firstUser) {
		const first = tavern.firstUser;
		const last = tavern.lastUser || first;
		const same = first.ts !== null && last.ts !== null && first.ts === last.ts && first.text === last.text;
		const dateOf = (q) => q.ts !== null ? " · " + fmtDate(localDay(q.ts)) : "";
		said = `<div class="aus-ar-card">
        <div class="aus-ar-card-title">你说过的话</div>
        <div class="aus-ar-said">
          <div class="aus-ar-said-item"><span>${same ? "今年唯一的一条" : "今年第一条" + dateOf(first)}</span><p>${esc$3(first.text)}</p></div>
          ${same ? "" : `<div class="aus-ar-said-item"><span>今年最后一条${dateOf(last)}</span><p>${esc$3(last.text)}</p></div>`}
        </div>
      </div>`;
	}
	return `<div class="aus-ar-head">
      <div class="aus-ar-kicker">14 · 年度成就</div>
      <h2 class="aus-ar-title">今年的成就</h2>
      <div class="aus-ar-subtitle">点亮了 ${fmtInt(badges.length)} 枚徽章${waiting ? " · 酒馆聊天记录还在统计，稍后回来会多几枚" : ""}</div>
    </div>
    ${grid}
    ${said}
    <div class="aus-ar-foot-note">徽章按本机用量记录与酒馆聊天记录自动点亮，够到门槛才会出现，只统计 ${r.year} 年；读不到酒馆聊天记录时不评聊天类徽章。</div>`;
}
function renderEndingPage(r) {
	const stats = [];
	if (r.roles.count > 0) stats.push({
		key: "roles",
		value: fmtInt(r.roles.count),
		label: "位角色"
	});
	if (r.sessions.count > 0) stats.push({
		key: "sessions",
		value: fmtInt(r.sessions.count),
		label: "个会话"
	});
	stats.push({
		key: "requests",
		value: fmtInt(r.totalRequests),
		label: "次请求"
	});
	if (r.activeDays > 0) stats.push({
		key: "days",
		value: fmtInt(r.activeDays),
		label: "天陪伴"
	});
	const statHTML = stats.map((s) => `<div class="aus-ar-ending-stat" data-ending-stat="${s.key}"><b>${s.value}</b><span>${esc$3(s.label)}</span></div>`).join("");
	return `<div class="aus-ar-ending">
    <div class="aus-ar-ending-hero">
      <div class="aus-ar-ending-kicker">${r.year} · 写在最后</div>
      <div class="aus-ar-ending-year">${r.year}</div>
      <div class="aus-ar-ending-keyword">你的年度关键词<strong>${esc$3(r.persona.keyword)}</strong></div>
    </div>
    <div class="aus-ar-ending-stats">
      <div class="aus-ar-ending-stat aus-ar-ending-tokens" data-ending-stat="tokens"><b>${fmtTokens(r.totalTokens)}</b><span>tokens 全年累计</span></div>
      ${statHTML}
    </div>
    <div class="aus-ar-ending-bless">${esc$3(r.closing.blessing)}</div>
    <div class="aus-ar-ending-actions">
      <button type="button" class="aus-ar-btn aus-ar-btn-ghost" data-annual-action="share">生成分享卡</button>
      <button type="button" class="aus-ar-btn aus-ar-btn-ghost" data-annual-action="restart">再看一遍</button>
      <button type="button" class="aus-ar-btn aus-ar-btn-primary" data-annual-action="back">回到概览</button>
    </div>
    <div class="aus-ar-note">报告只读取本机用量记录与酒馆本地聊天记录，不上传任何内容、不新增采集；旧版本记录可能缺少部分字段，对应项会自动隐藏。</div>
  </div>`;
}
var PAGE_RENDERERS = [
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
	renderEndingPage
];
function plainStageHTML(year, bodyHTML) {
	return `<div class="aus-ar aus-ar-plain">
    <div class="aus-ar-glow aus-ar-glow-a" aria-hidden="true"></div>
    <div class="aus-ar-glow aus-ar-glow-b" aria-hidden="true"></div>
    <div class="aus-ar-stage">
      <div class="aus-ar-top">
        <button type="button" class="aus-ar-back" data-annual-action="back">${icon("chevron-left", 16)}<span>返回概览</span></button>
        <span class="aus-ar-brand">${year} · 年度报告</span>
      </div>
      ${bodyHTML}
    </div>
  </div>`;
}
function emptyHTML(year) {
	return plainStageHTML(year, `<div class="aus-ar-empty">
      <div class="aus-ar-empty-year">${year}</div>
      <div class="aus-ar-empty-title">这一年还没有使用记录</div>
      <div class="aus-ar-empty-sub">等有了聊天记录，再来翻开你的年度报告。</div>
      <button type="button" class="aus-ar-btn aus-ar-btn-primary" data-annual-action="back">回到概览</button>
    </div>`);
}
function dismissHint(root) {
	hintDismissed = true;
	const hint = root.querySelector(".aus-ar-hint");
	if (hint) hint.classList.add("is-hidden");
}
function trackOf(root) {
	return root.querySelector(".aus-ar-track");
}
function viewportOf(root) {
	return root.querySelector(".aus-ar-viewport");
}
/** 把当前页同步到轨道位置、圆点、页码、进度条、箭头与引导（不重建 DOM） */
function applyPage(root, opts) {
	const ar = root.querySelector(".aus-ar");
	if (!ar) return;
	const track = ar.querySelector(".aus-ar-track");
	if (!track) return;
	const page = currentPage;
	const animate = opts?.animate !== false;
	if (animate) track.classList.remove("is-dragging");
	else track.classList.add("is-dragging");
	track.style.transform = `translate3d(-${page * 100}%, 0, 0)`;
	ar.querySelectorAll(".aus-ar-slide").forEach((el, i) => {
		const active = i === page;
		el.classList.toggle("is-active", active);
		el.setAttribute("aria-hidden", active ? "false" : "true");
		if (active && opts?.resetScroll) el.scrollTop = 0;
	});
	ar.querySelectorAll(".aus-ar-dot").forEach((el, i) => {
		const active = i === page;
		el.classList.toggle("is-active", active);
		if (active) el.setAttribute("aria-current", "page");
		else el.removeAttribute("aria-current");
	});
	const counter = ar.querySelector(".aus-ar-counter");
	if (counter) counter.innerHTML = `<b>${String(page + 1).padStart(2, "0")}</b> / ${TOTAL_PAGES}`;
	const fill = ar.querySelector(".aus-ar-progress-fill");
	if (fill) fill.style.width = `${Math.round((page + 1) / TOTAL_PAGES * 100)}%`;
	const prev = ar.querySelector("[data-annual-action=\"prev\"]");
	const next = ar.querySelector("[data-annual-action=\"next\"]");
	if (prev) prev.disabled = page === 0;
	if (next) next.disabled = page === 15;
	const hint = ar.querySelector(".aus-ar-hint");
	if (hint) hint.classList.toggle("is-hidden", hintDismissed || page > 0);
	if (!animate) {
		const release = () => track.classList.remove("is-dragging");
		if (typeof requestAnimationFrame === "function") requestAnimationFrame(release);
		else setTimeout(release, 0);
	}
}
function paint$1(root) {
	const r = report;
	if (!r || !r.hasData) {
		root.innerHTML = emptyHTML(annualReportYear());
		return;
	}
	if (currentPage < 0 || currentPage >= TOTAL_PAGES) currentPage = 0;
	root.innerHTML = pageShellHTML(r, currentPage);
	applyPage(root, {
		animate: false,
		resetScroll: true
	});
}
function setPage(page, opts) {
	const next = Math.max(0, Math.min(15, Math.floor(page)));
	const doc = getDoc$14();
	const root = doc.getElementById("aus-annual-root");
	if (!root) return;
	const changed = next !== currentPage;
	currentPage = next;
	if (changed && next > 0) hintDismissed = true;
	applyPage(root, {
		animate: opts?.animate !== false,
		resetScroll: changed || opts?.resetScroll === true
	});
	if (changed) try {
		const main = doc.getElementById("aus-main");
		if (main) main.scrollTop = 0;
	} catch {}
}
/** 进入报告页前重置到封面（每次从入口进来都从头开始） */
function resetAnnualReport() {
	closeAnnualShare();
	currentPage = 0;
	report = null;
	hintDismissed = false;
	tavernSeq++;
	tavernState = {
		status: "idle",
		year: 0,
		data: null
	};
}
/** 异步读取本机酒馆聊天记录并聚合年度聊天数据：完成后只替换依赖它的那几页，不重建整条轨道 */
function ensureTavernData(year) {
	if (tavernState.status === "done" && tavernState.year === year && tavernState.data) return;
	if (tavernState.status === "loading" && tavernState.year === year) return;
	const my = ++tavernSeq;
	tavernState = {
		status: "loading",
		year,
		data: null
	};
	const refresh = () => {
		if (my !== tavernSeq) return;
		const rootNow = getDoc$14().getElementById("aus-annual-root");
		if (!rootNow || !report) return;
		const current = report;
		let touched = false;
		for (const index of TAVERN_SLIDE_INDEXES) {
			const slide = rootNow.querySelector(".aus-ar-slide[data-ar-slide=\"" + index + "\"]");
			const renderer = PAGE_RENDERERS[index];
			if (!slide || !renderer) continue;
			slide.innerHTML = `<span class="aus-ar-glyph" aria-hidden="true">${PAGE_GLYPHS[index] || "✦"}</span>${renderer(current)}`;
			touched = true;
		}
		if (touched) applyPage(rootNow, { animate: false });
		const shareSrc = currentShareSource();
		if (shareSrc) syncAnnualShareSource(shareSrc);
	};
	import("./tavern-year-B6RJUBBI.js").then((mod) => mod.loadTavernYear(year)).then((outcome) => {
		if (my !== tavernSeq) return;
		if (outcome.ok) tavernState = {
			status: "done",
			year,
			data: outcome.data
		};
		else tavernState = {
			status: outcome.reason === "no-chats" || outcome.reason === "no-messages" ? "empty" : "error",
			year,
			data: null,
			reason: outcome.reason,
			diag: outcome.diag
		};
		refresh();
	}).catch(() => {
		if (my !== tavernSeq) return;
		tavernState = {
			status: "error",
			year,
			data: null
		};
		refresh();
	});
}
/** 渲染当前年度报告（切到 annual 视图或数据刷新时调用） */
function renderAnnualReportView() {
	const root = getDoc$14().getElementById("aus-annual-root");
	if (!root) return;
	const year = annualReportYear();
	const token = ++loadSeq;
	const peek = repository.peekAllHistoryLite();
	if (peek) {
		report = buildAnnualReport(peek, year);
		paint$1(root);
		if (report?.hasData) ensureTavernData(year);
		return;
	}
	root.innerHTML = plainStageHTML(year, "<div class=\"aus-ar-loading\">正在整理你的年度记录…</div>");
	repository.getAllHistoryLite().then((all) => {
		if (token !== loadSeq) return;
		report = buildAnnualReport(all, year);
		paint$1(root);
		if (report?.hasData) ensureTavernData(year);
	}).catch(() => {
		if (token !== loadSeq) return;
		root.innerHTML = plainStageHTML(year, "<div class=\"aus-ar-empty\"><div class=\"aus-ar-empty-title\">年度记录读取失败</div><div class=\"aus-ar-empty-sub\">请稍后再试。</div><button type=\"button\" class=\"aus-ar-btn aus-ar-btn-primary\" data-annual-action=\"back\">回到概览</button></div>");
	});
}
/** 拖动 / 滑动翻页的收尾：超过阈值翻页，否则回弹 */
function finishDrag(root, event, cancelled) {
	const state = dragState;
	if (!state || event && event.pointerId !== state.pointerId) return;
	dragState = null;
	const track = trackOf(root);
	const viewport = viewportOf(root);
	if (!track || !viewport) return;
	track.classList.remove("is-dragging");
	if (!state.active) return;
	suppressClick = true;
	setTimeout(() => {
		suppressClick = false;
	}, 80);
	const dx = state.lastX - state.startX;
	const width = viewport.clientWidth || 1;
	const threshold = Math.max(48, Math.min(110, width * .2));
	let target = currentPage;
	if (!cancelled && Math.abs(dx) >= threshold) target = dx < 0 ? currentPage + 1 : currentPage - 1;
	target = Math.max(0, Math.min(15, target));
	if (target !== currentPage) {
		currentPage = target;
		if (currentPage > 0) hintDismissed = true;
		applyPage(root, {
			animate: true,
			resetScroll: true
		});
	} else applyPage(root, { animate: true });
}
/** 绑定左右滑动 / 鼠标拖动（根节点只绑一次） */
function bindAnnualPointer(root) {
	if (dragBound) return;
	dragBound = true;
	root.addEventListener("pointerdown", (event) => {
		suppressClick = false;
		if (event.pointerType === "mouse" && event.button !== 0) return;
		if (event.target?.closest?.("button, a, input, textarea, select, [data-no-drag]")) return;
		if (!trackOf(root)) return;
		dragState = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			lastX: event.clientX,
			lastY: event.clientY,
			axis: null,
			active: false
		};
	});
	root.addEventListener("pointermove", (event) => {
		const state = dragState;
		if (!state || event.pointerId !== state.pointerId) return;
		const dx = event.clientX - state.startX;
		const dy = event.clientY - state.startY;
		if (!state.active) {
			if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
			if (Math.abs(dy) > Math.abs(dx)) {
				state.axis = "y";
				return;
			}
			if (state.axis === "y") return;
			state.active = true;
			const track = trackOf(root);
			const viewport = viewportOf(root);
			if (!track || !viewport) return;
			try {
				viewport.setPointerCapture?.(event.pointerId);
			} catch {}
			track.classList.add("is-dragging");
			dismissHint(root);
		}
		state.lastX = event.clientX;
		state.lastY = event.clientY;
		let delta = event.clientX - state.startX;
		if (currentPage === 0 && delta > 0 || currentPage === 15 && delta < 0) delta *= .32;
		const track = trackOf(root);
		if (track) track.style.transform = `translate3d(calc(${-currentPage * 100}% + ${delta}px), 0, 0)`;
		if (event.cancelable) event.preventDefault();
	}, { passive: false });
	const end = (event) => finishDrag(root, event, event.type === "pointercancel");
	root.addEventListener("pointerup", end);
	root.addEventListener("pointercancel", end);
	root.addEventListener("click", (event) => {
		if (!suppressClick) return;
		suppressClick = false;
		event.stopPropagation();
		event.preventDefault();
	}, true);
}
/** 键盘左右键翻页（只在年度报告层可见时生效） */
function bindAnnualKeys(doc) {
	if (keyHandler && keyDoc) try {
		keyDoc.removeEventListener("keydown", keyHandler);
	} catch {}
	keyHandler = (event) => {
		const view = doc.querySelector("[data-view=\"annual\"]");
		if (!view || view.style.display === "none") return;
		if (isAnnualShareOpen()) return;
		const target = event.target;
		const tag = String(target?.tagName || "").toUpperCase();
		if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
		if (event.key === "ArrowLeft") {
			event.preventDefault();
			setPage(currentPage - 1);
		} else if (event.key === "ArrowRight") {
			event.preventDefault();
			setPage(currentPage + 1);
		}
	};
	keyDoc = doc;
	doc.addEventListener("keydown", keyHandler);
}
/** 绑定报告页内的翻页 / 返回按钮（面板创建时调用一次） */
function initAnnualReportView(opts) {
	goOverview = opts.go;
	const doc = getDoc$14();
	const root = doc.getElementById("aus-annual-root");
	if (!root) return;
	root.onclick = (event) => {
		const btn = event.target?.closest?.("[data-annual-action]");
		if (!btn) return;
		const action = btn.getAttribute("data-annual-action");
		if (action === "back") {
			goOverview?.();
			return;
		}
		if (action === "share") {
			const src = currentShareSource();
			if (src) openAnnualShare(src);
			return;
		}
		if (action === "prev") {
			setPage(currentPage - 1);
			return;
		}
		if (action === "next") {
			setPage(currentPage + 1);
			return;
		}
		if (action === "start") {
			setPage(1);
			return;
		}
		if (action === "restart") {
			hintDismissed = false;
			setPage(0);
			return;
		}
		if (action === "goto") {
			const page = Number(btn.getAttribute("data-annual-page"));
			if (Number.isFinite(page)) setPage(page);
		}
	};
	bindAnnualPointer(root);
	bindAnnualKeys(doc);
}
/** 概览顶部入口横幅：没有当年记录时隐藏 */
function renderAnnualBanner(history) {
	const host = getDoc$14().getElementById("aus-annual-banner");
	if (!host) return;
	const year = annualReportYear();
	if (!hasAnnualHistory(history || [], year)) {
		host.style.display = "none";
		host.innerHTML = "";
		return;
	}
	host.style.display = "block";
	host.innerHTML = `<button type="button" id="aus-annual-banner-btn" class="aus-ar-banner" title="查看 ${year} 年度报告">
    <span class="aus-ar-banner-badge">${year}</span>
    <span class="aus-ar-banner-text">
      <span class="aus-ar-banner-title">年度报告已生成</span>
      <span class="aus-ar-banner-sub">看看这一年，你和 AI 角色们的故事</span>
    </span>
    <span class="aus-ar-banner-arrow">${icon("chevron-right", 16)}</span>
  </button>`;
}
//#endregion
//#region src/ui/heatmap.ts
function getDoc$13() {
	return window.parent?.document ?? document;
}
function themeIsDark() {
	try {
		return getDoc$13().getElementById("aus-panel")?.getAttribute("data-ds-theme") === "dark";
	} catch {
		return false;
	}
}
function renderHeatmap(filtered) {
	const doc = getDoc$13();
	const container = doc.getElementById("aus-heatmap-container-overview") || doc.getElementById("aus-heatmap-container");
	const legendEl = doc.getElementById("aus-heatmap-legend-overview") || doc.getElementById("aus-heatmap-legend");
	const labelsEl = doc.getElementById("aus-heatmap-labels-overview") || doc.getElementById("aus-heatmap-labels");
	const scrollEl = doc.getElementById("aus-heatmap-scroll-overview") || doc.getElementById("aus-heatmap-scroll");
	if (!container) return;
	if (!filtered || filtered.length === 0) {
		container.innerHTML = "<div style=\"text-align:center;padding:20px;color:var(--ds-text-3);font-size:var(--aus-fs-base)\">暂无数据</div>";
		if (legendEl) legendEl.innerHTML = "";
		if (labelsEl) labelsEl.innerHTML = "";
		return;
	}
	const dayMap = {};
	for (const h of filtered) {
		const k = localDay(h.timestamp);
		dayMap[k] = (dayMap[k] || 0) + (h.total_tokens || 0);
	}
	const keys = Object.keys(dayMap).sort();
	const isDark = themeIsDark();
	const endStr = localDay((/* @__PURE__ */ new Date()).getTime());
	const endDate = /* @__PURE__ */ new Date(endStr + "T00:00:00");
	let startDate = new Date(endDate);
	startDate.setFullYear(startDate.getFullYear() - 2);
	if (keys.length > 0) {
		const earliest = /* @__PURE__ */ new Date(keys[0] + "T00:00:00");
		if (earliest < startDate) startDate = earliest;
	}
	const sd = startDate.getDay();
	startDate.setDate(startDate.getDate() + (sd === 0 ? -6 : 1 - sd));
	const ed = endDate.getDay();
	endDate.setDate(endDate.getDate() + (ed === 0 ? 0 : 7 - ed));
	const totalDays = Math.round((endDate.getTime() - startDate.getTime()) / 864e5);
	const totalWeeks = Math.ceil(totalDays / 7);
	const vals = [];
	for (const k in dayMap) if (dayMap[k] > 0) vals.push(dayMap[k]);
	vals.sort((a, b) => a - b);
	const pct = (arr, p) => {
		if (arr.length === 0) return 0;
		const idx = Math.ceil(arr.length * p / 100) - 1;
		return arr[Math.max(0, Math.min(idx, arr.length - 1))];
	};
	let p25 = pct(vals, 25), p50 = pct(vals, 50), p75 = pct(vals, 75);
	if (p25 === 0 && p50 === 0 && p75 === 0) {
		p25 = 1;
		p50 = 1e3;
		p75 = 1e4;
	} else if (p25 === p50 && p50 === p75) {
		p25 = Math.max(1, Math.floor(p50 / 2));
		p75 = p50 * 2;
	}
	const getLevel = (t) => {
		if (t <= 0) return 0;
		if (t <= p25) return 1;
		if (t <= p50) return 2;
		if (t <= p75) return 3;
		return 4;
	};
	const clr = isDark ? [
		"#161b22",
		"#0d3b20",
		"#1a7f37",
		"#3fb950",
		"#aceebb"
	] : [
		"#EBEDF0",
		"#9BE9A8",
		"#40C463",
		"#30A14E",
		"#216E39"
	];
	const borderClr = isDark ? "#1f2937" : "#E5E7EB";
	const mn = [
		"1月",
		"2月",
		"3月",
		"4月",
		"5月",
		"6月",
		"7月",
		"8月",
		"9月",
		"10月",
		"11月",
		"12月"
	];
	const dl = [
		"周一",
		"",
		"周三",
		"",
		"周五",
		"",
		"周日"
	];
	if (labelsEl) {
		let lhtml = "<div style=\"display:flex;flex-direction:column\">";
		lhtml += "<div style=\"height:16px;width:28px;\"></div>";
		for (let d = 0; d < 7; d++) lhtml += "<div style=\"height:14px;width:28px;padding:0 4px 0 0;line-height:14px;font-size:var(--aus-fs-xs);color:var(--ds-text-3);text-align:right;box-sizing:border-box\">" + (d % 2 === 0 ? dl[d] : "") + "</div>";
		lhtml += "</div>";
		labelsEl.innerHTML = lhtml;
	}
	let html = "<table style=\"border-collapse:collapse;font-size:var(--aus-fs-sm);color:var(--ds-text-3)\"><tr><td style=\"height:16px;padding:0;line-height:16px\"></td>";
	let lastM = -1;
	for (let w = 0; w < totalWeeks; w++) {
		const ws = new Date(startDate);
		ws.setDate(startDate.getDate() + w * 7);
		const mk = ws.getFullYear() * 12 + ws.getMonth();
		if (mk !== lastM) {
			let span = 1;
			for (let w2 = w + 1; w2 < totalWeeks; w2++) {
				const ws2 = new Date(startDate);
				ws2.setDate(startDate.getDate() + w2 * 7);
				if (ws2.getFullYear() * 12 + ws2.getMonth() === mk) span++;
				else break;
			}
			let label = mn[ws.getMonth()];
			if (ws.getMonth() === 0) label = ws.getFullYear() + "年";
			html += "<td colspan=\"" + span + "\" style=\"padding:0 0 0 2px;line-height:16px;height:16px;font-size:var(--aus-fs-sm);color:var(--ds-text-3);white-space:nowrap\">" + label + "</td>";
			lastM = mk;
		}
	}
	html += "</tr>";
	for (let d = 0; d < 7; d++) {
		html += "<tr>";
		for (let w = 0; w < totalWeeks; w++) {
			const cd = new Date(startDate);
			cd.setDate(startDate.getDate() + w * 7 + d);
			const t = dayMap[localDay(cd.getTime())] || 0;
			const lv = getLevel(t);
			const weekday = [
				"周日",
				"周一",
				"周二",
				"周三",
				"周四",
				"周五",
				"周六"
			][cd.getDay()];
			const tip = cd.getFullYear() + "年" + (cd.getMonth() + 1) + "月" + cd.getDate() + "日 " + weekday + (t > 0 ? " · " + t.toLocaleString() + " Token" : " · 无记录");
			html += "<td style=\"padding:1px;line-height:0;font-size:0\"><div style=\"width:12px;height:12px;border-radius:2px;background:" + clr[lv] + ";border:1px solid " + borderClr + ";cursor:pointer;box-sizing:border-box;\" title=\"" + tip + "\"></div></td>";
		}
		html += "</tr>";
	}
	html += "</table>";
	container.innerHTML = html;
	if (legendEl) {
		let lhtml = "更少 ";
		for (let i = 0; i < 5; i++) lhtml += "<span style=\"display:inline-block;width:11px;height:11px;border-radius:2px;background:" + clr[i] + ";border:1px solid " + borderClr + ";vertical-align:middle;margin:0 0 0 3px\"></span>";
		lhtml += " 更多";
		legendEl.innerHTML = lhtml;
	}
	setTimeout(() => {
		if (scrollEl) scrollEl.scrollLeft = scrollEl.scrollWidth;
	}, 50);
}
//#endregion
//#region src/ui/dropdown-placement.ts
function placeDropdownRelativeToHost(input) {
	const gap = input.gap ?? 6;
	const margin = input.margin ?? 8;
	const minWidth = input.minWidth ?? 160;
	const maxWidth = input.maxWidth ?? 280;
	const minHeight = input.minHeight ?? 120;
	const { anchor, host, bounds } = input;
	const boundsWidth = Math.max(0, bounds.right - bounds.left);
	const width = Math.min(maxWidth, Math.max(minWidth, boundsWidth - margin * 2));
	let left = Math.round(anchor.right - width);
	left = Math.min(left, Math.round(bounds.right - margin - width));
	left = Math.max(left, Math.round(bounds.left + margin));
	const below = bounds.bottom - margin - (anchor.bottom + gap);
	const above = anchor.top - gap - (bounds.top + margin);
	const openUp = below < input.estimatedHeight && above > below;
	const room = openUp ? above : below;
	const height = Math.max(minHeight, Math.min(input.estimatedHeight, Math.floor(room)));
	const top = openUp ? Math.round(anchor.top - gap - height) : Math.round(anchor.bottom + gap);
	return {
		left: left - Math.round(host.left),
		top: top - Math.round(host.top),
		width: Math.round(width),
		maxHeight: Math.round(height),
		openUp
	};
}
//#endregion
//#region src/ui/overview-breakdown.ts
/** 金额差额的判定阈值：小于半分钱视为同额（避免浮点噪声多出一行「未分项 ¥0.0000」） */
var COST_EPS = 5e-4;
function num$3(value) {
	const n = Number(value);
	return Number.isFinite(n) ? n : 0;
}
function percentOf(value, total) {
	if (!(total > 0) || !(value > 0)) return 0;
	return Math.round(value / total * 1e3) / 10;
}
/**
* 左卡四段：命中 / 未命中 / 输出，以及合计与三段之和不符时的「未分项」。
* 分母取 max(total_tokens, 三段之和)：旧记录或中断轮次可能只写了总计、没有分项，
* 反过来也可能只写了分项。这样占比条与合计行永远自洽。
*/
function tokenBreakdown(v) {
	const hit = Math.max(0, num$3(v.hit));
	const miss = Math.max(0, num$3(v.miss));
	const output = Math.max(0, num$3(v.output));
	const partsSum = hit + miss + output;
	const total = Math.max(num$3(v.totalTokens), partsSum);
	const parts = [
		{
			key: "hit",
			label: "命中缓存",
			value: hit,
			percent: percentOf(hit, total)
		},
		{
			key: "miss",
			label: "未命中缓存",
			value: miss,
			percent: percentOf(miss, total)
		},
		{
			key: "output",
			label: "输出",
			value: output,
			percent: percentOf(output, total)
		}
	];
	const rest = Math.max(0, Math.round((total - partsSum) * 100) / 100);
	if (rest > 0) parts.push({
		key: "rest",
		label: "未分项",
		value: rest,
		percent: percentOf(rest, total)
	});
	return {
		total,
		parts
	};
}
/** 右卡：输入支出 / 输出支出（金额），合计与两者不符时补「未分项」 */
function costBreakdown(v) {
	const inputCost = Math.max(0, num$3(v.inputCost));
	const outputCost = Math.max(0, num$3(v.outputCost));
	const partsSum = inputCost + outputCost;
	const total = Math.max(num$3(v.totalCost), partsSum);
	const parts = [{
		key: "input",
		label: "输入支出",
		value: inputCost,
		percent: percentOf(inputCost, total)
	}, {
		key: "output",
		label: "输出支出",
		value: outputCost,
		percent: percentOf(outputCost, total)
	}];
	const rest = total - partsSum;
	if (rest > COST_EPS) parts.push({
		key: "rest",
		label: "未分项",
		value: Math.round(rest * 1e4) / 1e4,
		percent: percentOf(rest, total)
	});
	return {
		total,
		parts
	};
}
/** 缓存省下多少输入费用：节省 ÷（节省 + 实际输入支出），两者同币种同口径 */
function savingSharePercent(v) {
	const savings = Math.max(0, num$3(v.savings));
	const inputCost = Math.max(0, num$3(v.inputCost));
	if (savings + inputCost <= 0) return 0;
	return Math.round(savings / (savings + inputCost) * 1e3) / 10;
}
function percentText(percent) {
	const n = num$3(percent);
	return (Number.isInteger(n) ? String(n) : n.toFixed(1)) + "%";
}
function barHTML(parts) {
	const segs = parts.map((part) => "<span class=\"aus-ovm-seg is-" + part.key + "\" style=\"--aus-ovm-seg:" + part.percent + "\"></span>").join("");
	return "<div class=\"aus-ovm-bar\" role=\"img\" aria-label=\"" + parts.map((part) => part.label + " " + percentText(part.percent)).join("，") + "\">" + segs + "</div>";
}
function rowHTML$2(part, valueHTML) {
	return "<div class=\"aus-ovm-row is-" + part.key + "\"><span class=\"aus-ovm-key\"><i class=\"aus-ovm-dot\"></i>" + part.label + "</span><span class=\"aus-ovm-num\">" + valueHTML + "<small>" + percentText(part.percent) + "</small></span></div>";
}
/** 左卡：合计 tokens 大字 + 三段占比条 + 四行明细 + 缓存命中率附注 */
function historyBreakdownHTML(v, text) {
	const { total, parts } = tokenBreakdown(v);
	const rows = parts.map((part) => rowHTML$2(part, text.fmt(part.value))).join("");
	return "<div class=\"aus-ovm\"><div class=\"ds-card-title\">历史消耗</div><div class=\"aus-ovm-total ds-card-val\">" + text.fmt(total) + "<small>tokens</small></div>" + barHTML(parts) + "<div class=\"aus-ovm-rows\">" + rows + "</div><div class=\"aus-ovm-foot\"><span class=\"aus-ovm-key\">缓存命中率</span><span class=\"aus-ovm-num\">" + percentText(num$3(v.hitRate)) + "</span></div></div>";
}
/** 右卡：合计支出大字 + 成本占比条 + 明细行 + 预计节省附注 */
function spendBreakdownHTML(v, text) {
	const { total, parts } = costBreakdown(v);
	const rows = parts.map((part) => rowHTML$2(part, text.money(part.value))).join("");
	const share = savingSharePercent(v);
	const sub = share > 0 ? "<small>省下输入 " + percentText(share) + "</small>" : "";
	return "<div class=\"aus-ovm\"><div class=\"ds-card-title\">支出明细</div><div class=\"aus-ovm-total ds-card-val\">" + text.money(total) + "</div>" + barHTML(parts) + "<div class=\"aus-ovm-rows\">" + rows + "</div><div class=\"aus-ovm-foot\"><span class=\"aus-ovm-key\">预计节省</span><span class=\"aus-ovm-num is-save\">" + text.money(num$3(v.savings)) + sub + "</span></div></div>";
}
//#endregion
//#region src/ui/overview.ts
function getDoc$12() {
	return window.parent?.document ?? document;
}
function tokenUnit() {
	return tokenUnitOf(state$2.settings);
}
function tokenText$1(n) {
	return formatToken(n, tokenUnit());
}
function tokenHtml(n) {
	const full = tokenTitle(n, tokenUnit());
	return full ? `<span title="${full} tokens">${tokenText$1(n)}</span>` : tokenText$1(n);
}
function moneyHtml(cny, digits = 4) {
	try {
		const cur = getDisplayCurrency();
		const v = cur.code === "USD" ? cny / cur.rate : cny;
		return `${cur.symbol}${v.toFixed(digits)} <span style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);font-weight:400;">${cur.code}</span>`;
	} catch {
		return `¥${(cny || 0).toFixed(digits)} <span style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);font-weight:400;">CNY</span>`;
	}
}
var FOUR_OPTIONS = [
	{
		key: "avg_cost",
		label: "每轮费用"
	},
	{
		key: "avg_tokens",
		label: "每轮 Token"
	},
	{
		key: "avg_duration",
		label: "平均耗时"
	},
	{
		key: "avg_ttft",
		label: "平均首字延迟"
	},
	{
		key: "avg_rate",
		label: "输出速率"
	},
	{
		key: "avg_input_cost",
		label: "每轮平均输入费用"
	},
	{
		key: "avg_input_tokens",
		label: "每轮平均输入 Token"
	},
	{
		key: "avg_output_cost",
		label: "每轮平均输出费用"
	},
	{
		key: "avg_output_tokens",
		label: "每轮平均输出 Token"
	},
	{
		key: "avg_think_time",
		label: "思维链平均耗时"
	},
	{
		key: "avg_think_tokens",
		label: "思维链平均 Token"
	},
	{
		key: "avg_hit_rate",
		label: "平均缓存命中率"
	},
	{
		key: "latest_hit_rate",
		label: "最新命中率"
	},
	{
		key: "max_output",
		label: "单轮最大输出"
	},
	{
		key: "max_input",
		label: "单轮最大输入"
	},
	{
		key: "max_total",
		label: "单轮最大总 Token"
	},
	{
		key: "avg_think_ratio",
		label: "思维链占比"
	},
	{
		key: "truncation_rate",
		label: "截断率"
	}
];
var FOUR_LABEL_MAP = new Map(FOUR_OPTIONS.map((o) => [o.key, o.label]));
function ensureFour() {
	let cur = state$2.settings.overviewFour;
	const valid = new Set(FOUR_OPTIONS.map((o) => o.key));
	const defaults = [
		"avg_cost",
		"avg_tokens",
		"avg_duration",
		"avg_rate",
		"avg_input_tokens",
		"avg_output_tokens",
		"avg_hit_rate",
		"max_total"
	];
	if (!Array.isArray(cur) || cur.some((k) => !valid.has(k))) {
		cur = defaults.slice();
		state$2.settings.overviewFour = cur;
		try {
			saveHot({ settings: state$2.settings });
		} catch {}
		return cur;
	}
	if (cur.length === 4) {
		cur = [...cur, ...defaults.slice(4)];
		state$2.settings.overviewFour = cur;
		try {
			saveHot({ settings: state$2.settings });
		} catch {}
	}
	if (cur.length !== 8) {
		cur = defaults.slice();
		state$2.settings.overviewFour = cur;
		try {
			saveHot({ settings: state$2.settings });
		} catch {}
	}
	return cur;
}
function getFourDisplay(key, v) {
	const title = FOUR_LABEL_MAP.get(key) || key;
	switch (key) {
		case "avg_cost": return {
			title,
			html: moneyHtml(v.avgCost || 0, 4)
		};
		case "avg_tokens": return {
			title,
			html: tokenHtml(Math.round(v.avgTokens || 0))
		};
		case "avg_duration": return {
			title,
			html: `${(v.avgDuration || 0).toFixed(1)} <span style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);font-weight:400;">s</span>`
		};
		case "avg_ttft": return {
			title,
			html: (v.avgTtft || 0) > 0 ? `${v.avgTtft.toFixed(1)} <span style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);font-weight:400;">s</span>` : `<span style="color:var(--ds-text-3);">—</span>`
		};
		case "avg_rate": return {
			title,
			html: (v.avgRate || 0) > 0 ? `${Math.round(v.avgRate)} <span style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);font-weight:400;">t/s</span>` : `<span style="color:var(--ds-text-3);">—</span>`
		};
		case "avg_input_cost": return {
			title,
			html: moneyHtml(v.avgInputCost || 0, 4)
		};
		case "avg_input_tokens": return {
			title,
			html: tokenHtml(Math.round(v.avgInputTokens || 0))
		};
		case "avg_output_cost": return {
			title,
			html: moneyHtml(v.avgOutputCost || 0, 4)
		};
		case "avg_output_tokens": return {
			title,
			html: tokenHtml(Math.round(v.avgOutputTokens || 0))
		};
		case "avg_think_time": return {
			title,
			html: (v.avgThinkTime || 0) > 0 ? `${v.avgThinkTime.toFixed(1)} <span style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);font-weight:400;">s</span>` : `<span style="color:var(--ds-text-3);">—</span>`
		};
		case "avg_think_tokens": return {
			title,
			html: (v.avgThinkTokens || 0) > 0 ? tokenHtml(Math.round(v.avgThinkTokens)) : `<span style="color:var(--ds-text-3);">—</span>`
		};
		case "avg_hit_rate": return {
			title,
			html: (v.avgHitRate || 0) > 0 ? `${v.avgHitRate.toFixed(1)}<span style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);font-weight:400;">%</span>` : `<span style="color:var(--ds-text-3);">—</span>`
		};
		case "latest_hit_rate": {
			const val = v.latestHitRate;
			if (val == null) return {
				title,
				html: `<span style="color:var(--ds-text-3);">—</span>`
			};
			return {
				title,
				html: `${val.toFixed(1)}<span style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);font-weight:400;">%</span>`
			};
		}
		case "max_output": return {
			title,
			html: tokenHtml(v.maxOutput || 0)
		};
		case "max_input": return {
			title,
			html: tokenHtml(v.maxInput || 0)
		};
		case "max_total": return {
			title,
			html: tokenHtml(v.maxTotal || 0)
		};
		case "avg_think_ratio": {
			const has = (v.avgThinkRatio || 0) > 0 || (v.rounds || 0) > 0;
			const val = v.avgThinkRatio || 0;
			return {
				title,
				html: has && val > 0 ? `${val.toFixed(1)}<span style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);font-weight:400;">%</span>` : `<span style="color:var(--ds-text-3);">—</span>`
			};
		}
		case "truncation_rate": {
			const has = (v.rounds || 0) > 0;
			const val = v.truncationRate || 0;
			return {
				title,
				html: has ? `${val.toFixed(1)}<span style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);font-weight:400;">%</span>` : `<span style="color:var(--ds-text-3);">—</span>`
			};
		}
		default: return {
			title,
			html: "—"
		};
	}
}
var fourBound = false;
var overviewWalletBound = false;
var overviewWalletViewportBound = false;
var overviewAsyncToken = 0;
function closeOverviewWalletDropdown() {
	const dropdown = getDoc$12().getElementById("aus-overview-wallet-dropdown");
	if (dropdown) dropdown.style.display = "none";
}
function bindOverviewWalletViewport() {
	if (overviewWalletViewportBound) return;
	overviewWalletViewportBound = true;
	try {
		(window.parent || window).addEventListener("resize", closeOverviewWalletDropdown, { passive: true });
	} catch {}
	try {
		window.addEventListener("resize", closeOverviewWalletDropdown, { passive: true });
	} catch {}
	try {
		getDoc$12().getElementById("aus-main")?.addEventListener("scroll", closeOverviewWalletDropdown, { passive: true });
	} catch {}
}
function positionOverviewWalletDropdown(btn, dropdown) {
	try {
		const doc = getDoc$12();
		const hostEl = btn.closest(".aus-overview-balance-card") || btn.parentElement;
		if (!hostEl) return;
		try {
			if ((doc.defaultView ?? window).getComputedStyle(hostEl).position === "static") hostEl.style.position = "relative";
		} catch {}
		const hostRect = hostEl.getBoundingClientRect();
		const btnRect = btn.getBoundingClientRect();
		const mainRect = doc.getElementById("aus-main")?.getBoundingClientRect();
		const vv = window.visualViewport;
		const viewportRight = (vv?.offsetLeft ?? 0) + (vv?.width ?? window.innerWidth);
		const viewportBottom = (vv?.offsetTop ?? 0) + (vv?.height ?? window.innerHeight);
		const bounds = mainRect ? {
			left: mainRect.left,
			right: Math.min(mainRect.right, viewportRight),
			top: mainRect.top,
			bottom: Math.min(mainRect.bottom, viewportBottom)
		} : {
			left: 0,
			right: viewportRight,
			top: 0,
			bottom: viewportBottom
		};
		const placed = placeDropdownRelativeToHost({
			anchor: {
				left: btnRect.left,
				right: btnRect.right,
				top: btnRect.top,
				bottom: btnRect.bottom
			},
			host: {
				left: hostRect.left + hostEl.clientLeft,
				top: hostRect.top + hostEl.clientTop
			},
			bounds,
			estimatedHeight: Math.min(dropdown.scrollHeight || 220, 320)
		});
		dropdown.style.position = "absolute";
		dropdown.style.width = placed.width + "px";
		dropdown.style.minWidth = "0";
		dropdown.style.maxWidth = placed.width + "px";
		dropdown.style.maxHeight = placed.maxHeight + "px";
		dropdown.style.top = placed.top + "px";
		dropdown.style.left = placed.left + "px";
		dropdown.style.right = "auto";
		dropdown.style.bottom = "auto";
		dropdown.style.zIndex = "40";
	} catch {}
}
function bindFour() {
	if (fourBound) return;
	fourBound = true;
	const doc = window.parent?.document ?? document;
	doc.addEventListener("click", (e) => {
		const t = e.target;
		for (let i = 0; i < 8; i++) {
			const drop = doc.getElementById(`aus-four-drop-${i}`);
			const btn = doc.getElementById(`aus-four-btn-${i}`);
			if (drop && btn && !t.closest(`#aus-four-drop-${i}`) && !t.closest(`#aus-four-btn-${i}`)) drop.style.display = "none";
		}
	});
}
function openFourDrop(idx, v) {
	const drop = (window.parent?.document ?? document).getElementById(`aus-four-drop-${idx}`);
	if (!drop) return;
	const cur = ensureFour()[idx];
	drop.innerHTML = FOUR_OPTIONS.map((o) => {
		const active = o.key === cur;
		return `<div data-four="${idx}" data-key="${o.key}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-sm);${active ? "background:var(--ds-card);font-weight:600;color:var(--ds-text);" : ""}">${o.label}</div>`;
	}).join("");
	drop.querySelectorAll("[data-four]").forEach((el) => {
		el.onclick = () => {
			const key = el.getAttribute("data-key");
			const at = Number(el.getAttribute("data-four"));
			const arr = ensureFour().slice();
			arr[at] = key;
			state$2.settings.overviewFour = arr;
			try {
				saveHot({ settings: state$2.settings });
			} catch {}
			closeDropdownThenPaint(drop, () => renderOverview());
		};
	});
	drop.style.display = drop.style.display === "block" ? "none" : "block";
}
function renderOverview(fullHistory) {
	const doc = window.parent?.document ?? document;
	const historyForRender = fullHistory ?? repository.peekAllHistoryLite() ?? void 0;
	const ignored = new Set(repository.getIgnoredWalletIds());
	const wallets = repository.getWallets().filter((wallet) => !ignored.has(wallet.id));
	const selectedWalletId = String(state$2.settings.overviewWalletId || "all");
	const activeWalletId = selectedWalletId !== "all" && wallets.some((wallet) => wallet.id === selectedWalletId) ? selectedWalletId : "all";
	const v = computeOverview(activeWalletId, historyForRender);
	const walletBtn = doc.getElementById("aus-overview-wallet-btn");
	const walletLabel = doc.getElementById("aus-overview-wallet-label");
	const walletDrop = doc.getElementById("aus-overview-wallet-dropdown");
	if (walletLabel) walletLabel.textContent = activeWalletId === "all" ? "全部钱包合计" : wallets.find((wallet) => wallet.id === activeWalletId)?.name || "全部钱包合计";
	if (walletDrop) {
		const item = (id, label) => {
			const active = id === activeWalletId;
			return `<div data-overview-wallet="${esc$3(id)}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-sm);${active ? "background:var(--ds-card);font-weight:600;" : ""}">${esc$3(label)}</div>`;
		};
		walletDrop.innerHTML = item("all", "全部钱包合计") + wallets.map((wallet) => item(wallet.id, wallet.name)).join("");
		walletDrop.querySelectorAll("[data-overview-wallet]").forEach((el) => {
			el.onclick = () => {
				state$2.settings.overviewWalletId = el.getAttribute("data-overview-wallet") || "all";
				state$2.settings.overviewWalletManuallySet = true;
				try {
					saveHot({ settings: state$2.settings });
				} catch {}
				closeDropdownThenPaint(walletDrop, () => renderOverview());
			};
		});
	}
	if (walletBtn && walletDrop) walletBtn.onclick = (event) => {
		event.stopPropagation();
		const open = walletDrop.style.display !== "block";
		walletDrop.style.display = open ? "block" : "none";
		if (open) {
			bindOverviewWalletViewport();
			positionOverviewWalletDropdown(walletBtn, walletDrop);
		}
	};
	if (!overviewWalletBound) {
		overviewWalletBound = true;
		doc.addEventListener("click", (event) => {
			const target = event.target;
			const drop = doc.getElementById("aus-overview-wallet-dropdown");
			if (drop && !target?.closest?.("#aus-overview-wallet-dropdown") && !target?.closest?.("#aus-overview-wallet-btn")) drop.style.display = "none";
		});
	}
	const balEl = doc.getElementById("aus-balance");
	if (balEl) balEl.textContent = v.balanceText;
	const remEl = doc.getElementById("aus-balance-remaining");
	if (remEl) {
		if (v.remainingRounds != null) remEl.textContent = "预计还可进行 " + v.remainingRounds.toLocaleString("zh-CN") + " 轮对话";
		else remEl.textContent = v.hasBalance ? "暂无可用于预测的费用记录" : "设置钱包余额后可预测剩余轮次";
	}
	const costEl = doc.getElementById("aus-total-cost");
	if (costEl) try {
		costEl.textContent = formatMoney(v.totalCost, 4);
	} catch {
		costEl.textContent = "¥" + v.totalCost.toFixed(4) + " CNY";
	}
	const tokEl = doc.getElementById("aus-total-tokens");
	if (tokEl) {
		tokEl.textContent = tokenText$1(v.totalTokens) + " tokens";
		const fullTokens = tokenTitle(v.totalTokens, tokenUnit());
		if (fullTokens) tokEl.title = fullTokens + " tokens";
		else tokEl.removeAttribute("title");
	}
	const breakdownInput = {
		totalTokens: v.totalTokens,
		hit: v.hit,
		miss: v.miss,
		output: v.output,
		totalCost: v.totalCost,
		inputCost: v.inputCost,
		outputCost: v.outputCost,
		savings: v.savings,
		hitRate: v.hitRate
	};
	const breakdownText = {
		fmt: (value) => tokenHtml(value),
		money: (value) => moneyHtml(value)
	};
	const histHost = doc.getElementById("aus-overview-history");
	if (histHost) histHost.innerHTML = historyBreakdownHTML(breakdownInput, breakdownText);
	const spendHost = doc.getElementById("aus-overview-spend");
	if (spendHost) spendHost.innerHTML = spendBreakdownHTML(breakdownInput, breakdownText);
	const fourHost = doc.getElementById("aus-overview-four");
	if (fourHost) {
		const keys = ensureFour();
		bindFour();
		fourHost.innerHTML = keys.map((k, i) => {
			const d = getFourDisplay(k, v);
			const isRate = k === "avg_rate";
			const valColor = isRate ? "var(--ds-green)" : "var(--ds-text)";
			return `<div class="ds-card" style="padding:14px;position:relative;overflow:visible;"${isRate ? " title=\"速率为平均值：包含非流式/首字缺失记录的估算值（历史页对应记录标 ≈）\"" : ""}>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <div style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${d.title}</div>
          <button id="aus-four-btn-${i}" title="切换指标" style="flex-shrink:0;padding:4px 7px;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card-inner);color:var(--ds-text-2);font-size:var(--aus-fs-sm);cursor:pointer;line-height:1;">${icon("chevron-down", 14)}</button>
          <div id="aus-four-drop-${i}" style="display:none;position:absolute;top:38px;right:8px;z-index:6;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.12);padding:6px;min-width:180px;max-height:260px;overflow:auto;"></div>
        </div>
        <div style="font-size:18px;font-weight:600;color:${valColor};margin-top:6px;word-break:break-all;">${d.html}</div>
      </div>`;
		}).join("");
		keys.forEach((_, i) => {
			const btn = doc.getElementById(`aus-four-btn-${i}`);
			if (btn) btn.onclick = () => openFourDrop(i, v);
		});
	}
	try {
		renderHeatmap(historyForRender || state$2.history || []);
	} catch {}
	try {
		renderChatSummaryOverview(historyForRender);
	} catch {}
	try {
		renderAnnualBanner(historyForRender || state$2.history);
	} catch {}
	if (!historyForRender) {
		const token = ++overviewAsyncToken;
		repository.getAllHistoryLite().then((all) => {
			if (token === overviewAsyncToken && all?.length) renderOverview(all);
		}).catch(() => {});
	}
}
function renderChatSummaryOverview(fullHistory) {
	const doc = window.parent?.document ?? document;
	if (!doc.getElementById("aus-chat-summary-overview")) return;
	const hotRows = computeChatStats(fullHistory);
	renderChatSummaryTable(doc, hotRows);
	if (fullHistory) return;
	(async () => {
		try {
			const all = await repository.getAllHistoryLite();
			if (!all || all.length <= (state$2.history?.length || 0)) return;
			const fullRows = computeChatStats(all);
			if (fullRows.length !== hotRows.length || fullRows.some((r, i) => r.total !== hotRows[i]?.total)) renderChatSummaryTable(doc, fullRows);
		} catch {}
	})();
}
//#endregion
//#region src/ui/nav-model.ts
/** 底栏从左到右：概览、统计、历史、趋势、设置 */
var MOBILE_TABS = [
	{
		view: "overview",
		label: "概览",
		icon: "overview"
	},
	{
		view: "stats",
		label: "统计",
		icon: "stats"
	},
	{
		view: "history",
		label: "历史",
		icon: "history"
	},
	{
		view: "forecast",
		label: "趋势",
		icon: "forecast"
	},
	{
		view: "settings",
		label: "设置",
		icon: "settings"
	}
];
/** 收进「设置」页的二级入口（顺序即列表顺序） */
var SETTINGS_ENTRIES = [
	{
		view: "wallet",
		label: "钱包",
		desc: "余额、模型价格与接入管理",
		icon: "wallet"
	},
	{
		view: "help",
		label: "使用说明",
		desc: "功能说明、隐私与免责声明",
		icon: "help"
	},
	{
		view: "about",
		label: "关于",
		desc: "版本信息与更新日志",
		icon: "about"
	}
];
/** 挂在「设置」下的二级视图 */
var SETTINGS_CHILD_VIEWS = [
	"wallet",
	"help",
	"about"
];
/**
* 所有二级视图 → 父级根视图（用于底栏高亮、返回箭头、重复点 tab 回根页）。
* `tap`（其他请求）的入口是请求日志页，真实归属按「来源链」解析（`tabOfView` + `panel.ts#viewSourceOf`）；
* 这里写 'history' 只是兜底值。值必须是根 tab 本身（`parentTabOf(父值) === 父值`），
* 写成 'log' 会让底栏高亮停在中间页、并破坏 `parentTabOf` 的不变式。
*/
var CHILD_PARENT = {
	wallet: "settings",
	help: "settings",
	about: "settings",
	"chat-manage": "overview",
	"model-manage": "stats",
	tap: "history",
	log: "settings",
	annual: "overview"
};
/** 二级视图清单（顺序即声明顺序） */
var CHILD_VIEWS = [
	"wallet",
	"help",
	"about",
	"chat-manage",
	"model-manage",
	"tap",
	"log",
	"annual"
];
function isSettingsChild(view) {
	return SETTINGS_CHILD_VIEWS.includes(view);
}
/** 任意二级页判定（含挂在概览下的对话展示管理） */
function isChildView(view) {
	return CHILD_VIEWS.includes(view);
}
/** 二级页的父级根视图；非二级页返回 null */
function childParentOf(view) {
	return CHILD_PARENT[view] ?? null;
}
/**
* 视图所属的底栏 tab：二级页归到父级（设置 / 概览），其余自身。
* 底栏高亮与「重复点当前 tab」判定都以它为准。
*/
function parentTabOf(view) {
	return CHILD_PARENT[view] ?? view;
}
/**
* 视图最终归属的底栏 tab：沿「进入来源」链一路解析到根 tab。
* 其他请求（tap）← 请求日志（log）← 历史 / 设置 是两级嵌套：只看 `parentTabOf(view)`
* 会停在中间的 log 上（进而恒算成设置 tab），必须继续回溯到 log 的来源页。
* `sourceOf` 由调用方注入（`panel.ts#viewSourceOf`）；来源等于自身说明已到静态父级，取它的父级 tab 即可。
*/
function tabOfView(view, sourceOf) {
	let cur = view;
	for (let i = 0; i < 4; i++) {
		const src = sourceOf(cur);
		const parent = parentTabOf(src);
		if (parent === src || src === cur) return parent;
		cur = src;
	}
	return parentTabOf(sourceOf(cur));
}
/** 页面标题（全称）：桌面顶栏与窄屏 header 共用 */
var VIEW_TITLES = {
	overview: "用量概览",
	stats: "用量统计",
	history: "历史记录",
	forecast: "趋势预测",
	wallet: "钱包",
	settings: "设置",
	help: "使用说明",
	about: "关于",
	"chat-manage": "对话展示管理",
	"model-manage": "模型展示管理",
	tap: "其他请求",
	log: "问题反馈 / 请求日志",
	annual: "年度报告"
};
function viewTitle(view) {
	return VIEW_TITLES[view] || VIEW_TITLES.overview;
}
/**
* 底栏 tab 点击语义。
* @param target 用户点到的 tab（根视图）
* @param current 当前视图（可能是二级页）
* @param currentIsChildView 当前视图是否为二级页
* @param currentTab 当前视图实际归属的 tab；默认按 `parentTabOf(current)`。
*   对话展示管理这类「没有固定 tab」的页面必须传进入前的来源 tab（从趋势页进入就得传 forecast），
*   否则它会被恒定算成概览 tab —— 用户点底栏「概览」会被误判成重复点当前 tab，只回上一页而不切页。
*/
function resolveTabTap(target, current, currentIsChildView, currentTab = parentTabOf(current)) {
	if (target !== currentTab) return "switch";
	if (currentIsChildView) return "pop-root";
	return "scroll-top";
}
//#endregion
//#region src/ui/chart-time.ts
var WEEKDAY = [
	"周日",
	"周一",
	"周二",
	"周三",
	"周四",
	"周五",
	"周六"
];
var pad$1 = (n) => String(n).padStart(2, "0");
var num$2 = (v) => {
	const n = Number(v);
	return Number.isFinite(n) && n > 0 ? n : 0;
};
/** 2026-10-23 */
function chartDate(ts) {
	const t = num$2(ts);
	if (!t) return "";
	const d = new Date(t);
	return `${d.getFullYear()}-${pad$1(d.getMonth() + 1)}-${pad$1(d.getDate())}`;
}
/** 2026-10-23 周五 */
function chartDateWeek(ts) {
	const t = num$2(ts);
	if (!t) return "";
	return chartDate(t) + " " + WEEKDAY[new Date(t).getDay()];
}
/** 2026-10-23 19:12 */
function chartDateTime(ts) {
	const t = num$2(ts);
	if (!t) return "";
	const d = new Date(t);
	return chartDate(t) + " " + pad$1(d.getHours()) + ":" + pad$1(d.getMinutes());
}
/** 19:12:33 */
function chartClock(ts) {
	const t = num$2(ts);
	if (!t) return "";
	const d = new Date(t);
	return pad$1(d.getHours()) + ":" + pad$1(d.getMinutes()) + ":" + pad$1(d.getSeconds());
}
/** ISO 周键：2026-W43 */
function isoWeekKey(ts) {
	const t = num$2(ts);
	if (!t) return "";
	const d = new Date(t);
	const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
	const dayNum = tmp.getUTCDay() || 7;
	tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
	const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
	const weekNo = Math.ceil(((tmp - yearStart) / 864e5 + 1) / 7);
	return tmp.getUTCFullYear() + "-W" + pad$1(weekNo);
}
/** 单条记录的悬浮标题：2026-10-23 19:12:33 */
function entryTip(entry) {
	const ts = num$2(entry?.timestamp);
	if (!ts) return "";
	return chartDate(ts) + " " + chartClock(ts);
}
/** 轮次图（X = 轮次）的悬浮标题：#3 · 2026-10-23 19:12:33 */
function roundTip(round, timestamp) {
	const head = "#" + (Number(round) || 1);
	const time = entryTip({ timestamp });
	return time ? head + " · " + time : head;
}
/**
* 分桶图（X = 每小时/每日/每周/每月）的悬浮标题，带上日期与时间：
* - 每小时：2026-10-23 周五 14:00–15:00
* - 每日：2026-10-23 周五
* - 每周：2026-10-19 周一 ~ 2026-10-25 周日（2026-W43）
* - 每月：2026 年 10 月
*/
function bucketTip(x, firstTs, lastTs) {
	const first = num$2(firstTs);
	if (!first) return "";
	const last = num$2(lastTs) || first;
	if (x === "hour") {
		const d = new Date(first);
		const from = pad$1(d.getHours()) + ":00";
		const to = pad$1((d.getHours() + 1) % 24) + ":00";
		return chartDateWeek(first) + " " + from + "–" + to;
	}
	if (x === "day") return chartDateWeek(first);
	if (x === "week") {
		const from = chartDateWeek(first);
		const to = chartDateWeek(last);
		const week = isoWeekKey(first);
		return (from === to ? from : from + " ~ " + to) + (week ? "（" + week + "）" : "");
	}
	if (x === "month") {
		const d = new Date(first);
		return d.getFullYear() + " 年 " + (d.getMonth() + 1) + " 月";
	}
	return chartDate(first) + " " + chartClock(first);
}
/** 汇总类图表（如模型占比）的悬浮时间范围：2026-10-01 09:12 ~ 2026-10-23 19:20 */
function rangeTip(entries) {
	let min = 0;
	let max = 0;
	for (const e of entries || []) {
		const ts = num$2(e?.timestamp);
		if (!ts) continue;
		if (!min || ts < min) min = ts;
		if (!max || ts > max) max = ts;
	}
	if (!min) return "";
	if (min === max) return chartDateTime(min);
	return chartDateTime(min) + " ~ " + chartDateTime(max);
}
//#endregion
//#region src/ui/chart-prefs.ts
/**
* 用量统计页图表配置的持久化（Y 轴多选、X 轴维度、展示方式、轴标签、占比模式）。
*
* 为什么放 localStorage 而不是 settings：这些是纯展示偏好，
* 与趋势预测的 aus_forecast_prefs_v1 同一定位——不进导出、不参与 WebDAV 同步、
* 不污染 `extensionSettings`。读写全部包在 try/catch 内，
* 宿主禁用存储或隐私模式时静默退化为内存态，不影响图表本身。
*
* 只做「整段读、按块合并写」：main 是自定义图表，extra 按图表 id 分片，
* 这样改其中一张图不会覆盖另一张图已保存的配置。
*/
var CHART_PREFS_KEY = "aus_stats_chart_prefs_v1";
function isPlainObject$1(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function storage$4() {
	try {
		const store = globalThis.localStorage;
		return store && typeof store.getItem === "function" && typeof store.setItem === "function" ? store : null;
	} catch {
		return null;
	}
}
function normalizeExtra(value) {
	const out = {};
	if (!isPlainObject$1(value)) return out;
	for (const [id, section] of Object.entries(value)) if (isPlainObject$1(section)) out[id] = section;
	return out;
}
/** 读取全部图表配置；损坏数据或不可用存储统一回退为空对象（调用方按默认值处理） */
function readChartPrefs() {
	const store = storage$4();
	if (store) try {
		const raw = store.getItem(CHART_PREFS_KEY);
		if (raw) {
			const parsed = JSON.parse(raw);
			if (isPlainObject$1(parsed)) return {
				main: isPlainObject$1(parsed.main) ? parsed.main : {},
				extra: normalizeExtra(parsed.extra),
				pie: isPlainObject$1(parsed.pie) ? parsed.pie : {}
			};
		}
	} catch {}
	return {
		main: {},
		extra: {},
		pie: {}
	};
}
/** 按块合并写入（只覆盖 patch 里出现的字段与图表，其余保持不变） */
function writeChartPrefs(patch) {
	const store = storage$4();
	if (!store) return;
	try {
		const current = readChartPrefs();
		const next = {
			main: {
				...current.main,
				...patch.main || {}
			},
			extra: { ...current.extra },
			pie: {
				...current.pie,
				...patch.pie || {}
			}
		};
		for (const [id, section] of Object.entries(patch.extra || {})) {
			if (!isPlainObject$1(section)) continue;
			next.extra[id] = {
				...next.extra[id] || {},
				...section
			};
		}
		store.setItem(CHART_PREFS_KEY, JSON.stringify(next));
	} catch {}
}
//#endregion
//#region src/ui/chart-config.ts
/** Token 三段配色（命中 / 未命中 / 输出，浅 → 深蓝，取自设计稿图例）：全站图表统一引用 */
var TOKEN_SERIES_COLORS = {
	hit: "#A0DCFD",
	miss: "#60B3FE",
	output: "#0C70F3"
};
/** 堆叠柱自下而上的叠放次序：输出最深压底，命中最浅置顶（与「上浅下深」的读图习惯一致） */
var TOKEN_STACK_RANK = {
	output_token: 0,
	input_miss_token: 1,
	input_hit_token: 2
};
/**
* 调整 Token 三段的绘制顺序：ECharts 堆叠按 series 数组顺序自下而上叠放，
* 因此把命中最浅的一段放到数组末尾（最上层）、输出最深的一段放到最前（最底层）。
* 只重排 input_hit_token / input_miss_token / output_token 这三个键，其余系列位置不变。
*/
function tokenStackDrawOrder(series) {
	const slots = [];
	for (let i = 0; i < series.length; i++) {
		const key = series[i]?.key;
		if (key && key in TOKEN_STACK_RANK) slots.push(i);
	}
	if (slots.length < 2) return series;
	const picked = slots.map((i) => series[i]).sort((a, b) => (TOKEN_STACK_RANK[a.key] ?? 9) - (TOKEN_STACK_RANK[b.key] ?? 9));
	const out = series.slice();
	slots.forEach((pos, i) => {
		out[pos] = picked[i];
	});
	return out;
}
/** 悬浮窗条目按 Y 选项顺序（命中 → 未命中 → 输出）排列，稳定排序，未命中的条目保持原相对次序 */
function sortTooltipParams(params) {
	const order = new Map(Y_OPTIONS.map((o, i) => [o.label, i]));
	const rank = (p) => order.get(p?.seriesName || "") ?? 999;
	return params.slice().sort((a, b) => rank(a) - rank(b));
}
var Y_OPTIONS = [
	{
		key: "input_hit_token",
		label: "输入(命中) token",
		unit: "tokens",
		kind: "token",
		agg: "sum",
		group: "token",
		color: TOKEN_SERIES_COLORS.hit
	},
	{
		key: "input_miss_token",
		label: "输入(未命中) token",
		unit: "tokens",
		kind: "token",
		agg: "sum",
		group: "token",
		color: TOKEN_SERIES_COLORS.miss
	},
	{
		key: "output_token",
		label: "输出 token",
		unit: "tokens",
		kind: "token",
		agg: "sum",
		group: "token",
		color: TOKEN_SERIES_COLORS.output
	},
	{
		key: "total_token",
		label: "总 Token",
		unit: "tokens",
		kind: "token",
		agg: "sum",
		group: "token",
		color: "#111827"
	},
	{
		key: "avg_tokens",
		label: "平均每轮 Token",
		unit: "tokens",
		kind: "token",
		agg: "avg",
		group: "token",
		color: "#0EA5E9"
	},
	{
		key: "input_hit_cost",
		label: "输入(命中)费用",
		unit: "CNY",
		kind: "cost",
		agg: "sum",
		group: "cost",
		color: "#10B981"
	},
	{
		key: "input_miss_cost",
		label: "输入(未命中)费用",
		unit: "CNY",
		kind: "cost",
		agg: "sum",
		group: "cost",
		color: "#F59E0B"
	},
	{
		key: "output_cost",
		label: "输出费用",
		unit: "CNY",
		kind: "cost",
		agg: "sum",
		group: "cost",
		color: "#8B5CF6"
	},
	{
		key: "total_cost",
		label: "总费用",
		unit: "CNY",
		kind: "cost",
		agg: "sum",
		group: "cost",
		color: "#FF6A00"
	},
	{
		key: "avg_cost",
		label: "平均每轮成本",
		unit: "CNY",
		kind: "cost",
		agg: "avg",
		group: "cost",
		color: "#EA580C"
	},
	{
		key: "request_count",
		label: "请求数",
		unit: "次",
		kind: "count",
		agg: "sum",
		group: "perf",
		color: "#64748B"
	},
	{
		key: "avg_ttft",
		label: "平均首字延迟",
		unit: "s",
		kind: "duration",
		agg: "avg",
		group: "perf",
		color: "#06B6D4"
	},
	{
		key: "avg_duration",
		label: "平均耗时",
		unit: "s",
		kind: "duration",
		agg: "avg",
		group: "perf",
		color: "#0EA5E9"
	},
	{
		key: "avg_rate",
		label: "平均速率",
		unit: "t/s",
		kind: "rate",
		agg: "avg",
		group: "perf",
		color: "#14B8A6"
	},
	{
		key: "hit_rate",
		label: "缓存命中率",
		unit: "%",
		kind: "percent",
		agg: "ratio",
		group: "ratio",
		color: "#22C55E"
	},
	{
		key: "think_ratio",
		label: "思维链占比",
		unit: "%",
		kind: "percent",
		agg: "ratio",
		group: "ratio",
		color: "#A855F7"
	},
	{
		key: "truncation_rate",
		label: "截断率",
		unit: "%",
		kind: "percent",
		agg: "ratio",
		group: "ratio",
		color: "#EF4444"
	}
];
var Y_GROUPS = [
	{
		key: "token",
		label: "Token"
	},
	{
		key: "cost",
		label: "费用"
	},
	{
		key: "perf",
		label: "请求与性能"
	},
	{
		key: "ratio",
		label: "比率"
	}
];
var X_OPTIONS = [
	{
		key: "round",
		label: "轮次"
	},
	{
		key: "hour",
		label: "每小时"
	},
	{
		key: "day",
		label: "每日"
	},
	{
		key: "week",
		label: "每周"
	},
	{
		key: "month",
		label: "每月"
	}
];
var X_OPTIONS_WITHOUT_ROUND = X_OPTIONS.filter((option) => option.key !== "round");
/** 默认组合：缓存命中/未命中/输出三段 Token + 总费用曲线 + 命中率曲线，一屏内同时看用量、成本与缓存效果 */
var DEFAULT_Y_KEYS = [
	"input_hit_token",
	"input_miss_token",
	"output_token",
	"total_cost",
	"hit_rate"
];
var DEFAULT_X_KEY = "round";
var DEFAULT_CHART_TYPE = "auto";
var DEFAULT_AXIS_LABEL_MODE = "auto";
var ySelected = new Set(DEFAULT_Y_KEYS);
var axisLabelMode = DEFAULT_AXIS_LABEL_MODE;
var xSelected = DEFAULT_X_KEY;
var chartType = DEFAULT_CHART_TYPE;
/** 从 localStorage 恢复上次的配置（刷新后 Y/X/展示方式/轴标签保持不变）；非法值逐项丢弃回退默认 */
function restoreChartPrefs() {
	const { main } = readChartPrefs();
	const y = Array.isArray(main.y) ? main.y.filter((k) => Y_OPTIONS.some((o) => o.key === k)) : [];
	if (y.length) ySelected = new Set(y);
	if (X_OPTIONS.some((o) => o.key === main.x)) xSelected = main.x;
	if (main.type === "bar" || main.type === "line" || main.type === "area" || main.type === "auto") chartType = main.type;
	if (main.axisLabel === "all" || main.axisLabel === "hide" || main.axisLabel === "auto") axisLabelMode = main.axisLabel;
}
restoreChartPrefs();
/** 任一 setter 都要落盘，保证刷新后与界面一致 */
function persistChartPrefs() {
	writeChartPrefs({ main: {
		y: Array.from(ySelected),
		x: xSelected,
		type: chartType,
		axisLabel: axisLabelMode
	} });
}
function getYSelected() {
	return Array.from(ySelected);
}
function getXSelected() {
	return xSelected;
}
function getChartType() {
	return chartType;
}
function setXSelected(k) {
	xSelected = k;
	persistChartPrefs();
}
function setChartType(t) {
	chartType = t === "bar" || t === "line" || t === "area" ? t : "auto";
	persistChartPrefs();
}
function getAxisLabelMode() {
	return axisLabelMode;
}
function setAxisLabelMode(m) {
	axisLabelMode = m === "all" || m === "hide" ? m : "auto";
	persistChartPrefs();
}
function toggleY(key) {
	if (ySelected.has(key)) {
		if (ySelected.size > 1) ySelected.delete(key);
	} else ySelected.add(key);
	persistChartPrefs();
}
function toHourKey(ts) {
	const d = new Date(ts);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:00`;
}
function toWeekKey(ts) {
	const d = new Date(ts);
	const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
	const dayNum = tmp.getUTCDay() || 7;
	tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
	const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
	const weekNo = Math.ceil(((tmp - yearStart) / 864e5 + 1) / 7);
	return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}
function toMonthKey(ts) {
	const d = new Date(ts);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function getBucketKey(e, x, idx) {
	if (x === "round") return `#${idx + 1}`;
	if (x === "hour") return toHourKey(e.timestamp);
	if (x === "day") return localDay(e.timestamp);
	if (x === "week") return toWeekKey(e.timestamp);
	if (x === "month") return toMonthKey(e.timestamp);
	return localDay(e.timestamp);
}
/** 单条记录对应的数值（比率类返回 0-100） */
function getYValue$1(e, y) {
	switch (y) {
		case "input_hit_token": return e.cache_hit_tokens || 0;
		case "input_miss_token": return e.cache_miss_tokens || 0;
		case "output_token": return e.completion_tokens || 0;
		case "total_token": return e.total_tokens || 0;
		case "avg_tokens": return e.total_tokens || 0;
		case "input_hit_cost": {
			const hit = e.cache_hit_tokens || 0, tot = hit + (e.cache_miss_tokens || 0);
			const ic = e.input_cost || 0;
			return tot ? ic * (hit / tot) : 0;
		}
		case "input_miss_cost": {
			const hit = e.cache_hit_tokens || 0, miss = e.cache_miss_tokens || 0, tot = hit + miss;
			const ic = e.input_cost || 0;
			return tot ? ic * (miss / tot) : 0;
		}
		case "output_cost": return e.output_cost || 0;
		case "total_cost": return e.cost || 0;
		case "avg_cost": return e.cost || 0;
		case "request_count": return 1;
		case "avg_ttft": return e.ttft ? e.ttft / 1e3 : 0;
		case "avg_duration": return e.duration ? e.duration / 1e3 : 0;
		case "avg_rate": return e.tokenRate || 0;
		case "hit_rate": {
			const hit = e.cache_hit_tokens || 0;
			const tot = hit + (e.cache_miss_tokens || 0);
			return tot ? hit / tot * 100 : 0;
		}
		case "think_ratio": {
			const out = e.completion_tokens || 0, think = e.thinkTokens || 0;
			return out ? think / out * 100 : 0;
		}
		case "truncation_rate": return e.isTruncated ? 100 : 0;
	}
	return 0;
}
function bucketValue(arr, opt) {
	if (opt.agg === "sum") {
		let sum = 0;
		for (const e of arr) sum += getYValue$1(e, opt.key);
		return sum;
	}
	if (opt.agg === "avg") {
		let sum = 0, n = 0;
		for (const e of arr) {
			const v = getYValue$1(e, opt.key);
			if (v > 0) {
				sum += v;
				n++;
			}
		}
		return n ? sum / n : 0;
	}
	if (opt.key === "hit_rate") {
		let hit = 0, miss = 0;
		for (const e of arr) {
			hit += e.cache_hit_tokens || 0;
			miss += e.cache_miss_tokens || 0;
		}
		const tot = hit + miss;
		return tot ? hit / tot * 100 : 0;
	}
	if (opt.key === "think_ratio") {
		let think = 0, out = 0;
		for (const e of arr) {
			think += e.thinkTokens || 0;
			out += e.completion_tokens || 0;
		}
		return out ? think / out * 100 : 0;
	}
	if (opt.key === "truncation_rate") {
		let n = 0;
		for (const e of arr) if (e.isTruncated) n++;
		return arr.length ? n / arr.length * 100 : 0;
	}
	return 0;
}
function precisionFor(kind) {
	if (kind === "cost") return 4;
	if (kind === "percent" || kind === "duration") return 2;
	if (kind === "rate") return 1;
	return 0;
}
function aggregateForChart(entries, yKeys, xKey) {
	const meta = new Map(Y_OPTIONS.map((o) => [o.key, o]));
	if (!yKeys.length) yKeys = DEFAULT_Y_KEYS;
	const round = xKey === "round";
	const labels = [];
	const tips = [];
	let buckets = null;
	let sortedKeys = [];
	if (round) {
		labels.push(...entries.map((_, i) => `#${i + 1}`));
		tips.push(...entries.map((e, i) => roundTip(i + 1, e?.timestamp)));
	} else {
		buckets = /* @__PURE__ */ new Map();
		for (const e of entries) {
			const key = getBucketKey(e, xKey, 0);
			const ts = Number(e?.timestamp) || 0;
			const bucket = buckets.get(key);
			if (!bucket) buckets.set(key, {
				list: [e],
				first: ts,
				last: ts
			});
			else {
				bucket.list.push(e);
				if (ts && (!bucket.first || ts < bucket.first)) bucket.first = ts;
				if (ts > bucket.last) bucket.last = ts;
			}
		}
		sortedKeys = Array.from(buckets.keys()).sort();
		labels.push(...sortedKeys.map((k) => {
			if (xKey === "hour") return k.slice(5);
			if (xKey === "day") return k.slice(5).replace("-", "/");
			return k;
		}));
		tips.push(...sortedKeys.map((k) => {
			const bucket = buckets.get(k);
			return bucketTip(xKey, bucket.first, bucket.last) || k;
		}));
	}
	return {
		labels,
		series: yKeys.map((k) => {
			const opt = meta.get(k);
			const data = round ? entries.map((e) => Number(getYValue$1(e, k).toFixed(precisionFor(opt.kind)))) : sortedKeys.map((b) => Number(bucketValue(buckets.get(b).list, opt).toFixed(precisionFor(opt.kind))));
			return {
				key: k,
				name: opt.label,
				data,
				kind: opt.kind,
				agg: opt.agg,
				unit: opt.unit,
				group: opt.group,
				color: opt.color
			};
		}),
		tips
	};
}
var CHART_TOOLTIP_SURFACE = {
	/** 与 .ds-card 的 --ds-radius-card 保持一致 */
	borderRadius: 14,
	/** 上/下 8、左/右 12：让 14px 圆角内部留出与卡片相近的呼吸感 */
	padding: [8, 12]
};
function clampNumber(value, min, max) {
	if (!Number.isFinite(value)) return min;
	return value < min ? min : value > max ? max : value;
}
/**
* 悬浮窗在**图表容器坐标系**里的落点（纯几何，单测覆盖）。
*
* 优先级：指针右下 → 翻到指针左上 → 两侧都放不下就以指针为中心；最后整体夹回容器，
* 保证浮层完整落在图表内（因此不会被卡片的 overflow 裁掉，也不会跑出屏幕）。
* 容器比浮层还小时（w > areaWidth）夹取退化为 0，浮层从容器左上开始，配合 CSS 的
* `max-width:100%` 实际不会出现这种尺寸。
*
* @param pointerX 指针在图表容器内的横坐标
* @param pointerY 指针在图表容器内的纵坐标
* @param tipWidth 悬浮窗宽（含内距与描边）
* @param tipHeight 悬浮窗高
* @param areaWidth 图表容器宽（取不到时传 0，表示不夹取）
* @param areaHeight 图表容器高（同上）
*/
function placeChartTooltip(pointerX, pointerY, tipWidth, tipHeight, areaWidth, areaHeight) {
	const width = Math.max(0, Number(tipWidth) || 0);
	const height = Math.max(0, Number(tipHeight) || 0);
	const px = Number.isFinite(pointerX) ? pointerX : 0;
	const py = Number.isFinite(pointerY) ? pointerY : 0;
	const areaW = Number(areaWidth) > 0 ? Number(areaWidth) : Number.POSITIVE_INFINITY;
	const areaH = Number(areaHeight) > 0 ? Number(areaHeight) : Number.POSITIVE_INFINITY;
	const maxX = Math.max(0, areaW - width);
	const maxY = Math.max(0, areaH - height);
	let x = px + 12;
	if (x > maxX) {
		const flipped = px - 12 - width;
		x = flipped >= 0 ? flipped : px - width / 2;
	}
	let y = py + 12;
	if (y > maxY) {
		const flipped = py - 12 - height;
		y = flipped >= 0 ? flipped : py - height / 2;
	}
	return [clampNumber(x, 0, maxX), clampNumber(y, 0, maxY)];
}
/**
* ECharts `position` 回调：入参 `point` 已是图表容器内坐标，返回同坐标系落点。
* 挂载点保持默认（图表容器内），因此这里不涉及任何跨容器坐标换算。
*/
function chartTooltipPosition(point, _params, _dom, _rect, size) {
	const viewSize = size?.viewSize || [0, 0];
	const contentSize = size?.contentSize || [0, 0];
	return placeChartTooltip(Number(point?.[0]) || 0, Number(point?.[1]) || 0, Math.max(0, Number(contentSize[0]) || 0), Math.max(0, Number(contentSize[1]) || 0), Math.max(0, Number(viewSize[0]) || 0), Math.max(0, Number(viewSize[1]) || 0));
}
/**
* 直接摊进 `tooltip` 配置：
* ```ts
* tooltip: { trigger: 'axis', ...CHART_TOOLTIP_CONFIG, formatter: ... }
* ```
*
* `extraCssText` 里 `white-space:normal` 覆盖 ECharts 默认的 `nowrap`：长模型名换行，
* 而不是把浮层撑到容器外面去。
*/
var CHART_TOOLTIP_CONFIG = {
	...CHART_TOOLTIP_SURFACE,
	confine: true,
	position: chartTooltipPosition,
	extraCssText: "max-width:100%;max-height:100%;box-sizing:border-box;white-space:normal;overflow-wrap:break-word;"
};
/** ECharts TooltipHTMLContent 给浮层写的固定 z-index，用来在容器里认出它 */
var TOOLTIP_Z_INDEX = 9999999;
/** 触摸设备上判断「还是原来那个提示」的回看延迟（要晚于 ECharts 处理 click） */
var TAP_TOGGLE_DELAY = 140;
var dismissableCharts = /* @__PURE__ */ new Set();
var dismissListenersInstalled = false;
/** 当前设备是否没有 hover 能力（手机/平板 → 支持「再点一下收起」） */
function prefersTapDismiss() {
	try {
		return typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia("(hover: none)").matches : false;
	} catch {
		return false;
	}
}
function hideTipOf(chart) {
	try {
		chart.dispatchAction?.({ type: "hideTip" });
	} catch {}
}
function pruneDisposed() {
	for (const chart of dismissableCharts) try {
		if (chart.isDisposed?.()) dismissableCharts.delete(chart);
	} catch {
		dismissableCharts.delete(chart);
	}
}
function domOf(chart) {
	try {
		const dom = chart.getDom?.();
		return dom && typeof dom.querySelector === "function" ? dom : null;
	} catch {
		return null;
	}
}
function isInside(chart, target) {
	const dom = domOf(chart);
	if (!dom || !target) return false;
	if (dom === target) return true;
	try {
		return dom.contains(target);
	} catch {
		return false;
	}
}
function tooltipNodeOf(chart) {
	const dom = domOf(chart);
	if (!dom) return null;
	try {
		return dom.querySelector(`[style*="z-index: ${TOOLTIP_Z_INDEX}"]`);
	} catch {
		return null;
	}
}
/** 浮层位置 + 内容快照：变了说明用户点到了另一处数据，没变说明还是同一处 */
function tooltipSnapshot(chart) {
	const node = tooltipNodeOf(chart);
	if (!node || node.style.display === "none") return null;
	return `${node.style.transform}|@{node.textContent || ''}`;
}
/**
* 触摸设备：记下当前浮层快照，稍后比对。
* 没变化 = 用户点的是同一处数据（ECharts 没有重画）→ 收起；
* 变化了 = 点到别处、浮层已跟着移动 → 保持。
*/
function armTapToggle(chart) {
	const before = tooltipSnapshot(chart);
	if (!before) return;
	setTimeout(() => {
		if (tooltipSnapshot(chart) === before) hideTipOf(chart);
	}, TAP_TOGGLE_DELAY)?.unref?.();
}
/** 收起全部图表的悬浮窗（切页、滚页面、Esc 用） */
function hideAllChartTooltips() {
	pruneDisposed();
	for (const chart of dismissableCharts) hideTipOf(chart);
}
/**
* 收起「不属于 target 所在图表」的悬浮窗：
* target 在 A 图表里 → A 的浮层保留（ECharts 随后按新的点击位置重画或移动），收掉其它图表的；
* target 为空（滚动 / 切页 / 面板外点击）→ 全部收起。
*/
function dismissChartTooltipsFor(target) {
	pruneDisposed();
	for (const chart of dismissableCharts) {
		if (isInside(chart, target)) continue;
		hideTipOf(chart);
	}
}
function installDismissListeners() {
	if (dismissListenersInstalled || typeof document === "undefined") return;
	dismissListenersInstalled = true;
	const doc = document;
	const onPress = (event) => {
		const target = event.target;
		dismissChartTooltipsFor(target);
		if (!prefersTapDismiss()) return;
		for (const chart of dismissableCharts) if (isInside(chart, target)) {
			armTapToggle(chart);
			break;
		}
	};
	doc.addEventListener("pointerdown", onPress, true);
	doc.addEventListener("touchstart", onPress, {
		capture: true,
		passive: true
	});
	doc.addEventListener("scroll", () => hideAllChartTooltips(), true);
	doc.addEventListener("keydown", (event) => {
		if (event.key === "Escape") hideAllChartTooltips();
	}, true);
}
/**
* 注册图表，让「点别处 / 再点一下 / 滚页面 / Esc / 切页」能收起它的悬浮窗。
* 同一实例重复注册无副作用；已 dispose 的实例会在下次收尾时自动剔除。
*/
function registerChartTooltipDismiss(chart) {
	if (!chart) return;
	dismissableCharts.add(chart);
	installDismissListeners();
}
//#endregion
//#region src/ui/chart-bar.ts
/**
* 柱状图柱子形状（单一来源）
*
* 圆角口径按参考效果定：**圆角半径 ≈ 柱宽的 1/6**（截图实测柱宽 38px、圆角 6px，比例 0.16）。
* 旧实现写死 `[4,4,0,0]`，柱宽只有 6-8px 时会被夹到半宽，顶部变成"子弹头"，
* 与参考效果的「圆角矩形」手感差很多；改为按估算柱宽等比换算后，
* 宽柱(16-18px)≈3px、窄柱(8px)≈2px，任意密度下都是同一个观感。
* 只给最顶段加圆角，中间段与柱底保持直角（堆叠才无缝）。
*/
var BAR_RADIUS_RATIO = 1 / 6;
/** 堆叠柱的中间段与柱底：直角 */
var BAR_SQUARE = [
	0,
	0,
	0,
	0
];
/** 按柱宽换算顶部圆角 [左上, 右上, 右下, 左下] */
function barTopRadius(barWidthPx) {
	const radius = Math.max(2, Math.min(8, Math.round((Number.isFinite(barWidthPx) ? barWidthPx : 16) * BAR_RADIUS_RATIO)));
	return [
		radius,
		radius,
		0,
		0
	];
}
/**
* 估算单根柱的实际宽度：绘图区宽 ÷ 类目数 × 0.8（ECharts 默认 barCategoryGap 20%），
* 再与 barMaxWidth 取小。用于给 borderRadius 选一个跟视觉柱宽匹配的半径。
*/
function estimateBarWidth(containerWidth, plotReservePx, categoryCount, maxBarWidth) {
	const band = Math.max(120, containerWidth - plotReservePx) / Math.max(1, categoryCount);
	return Math.min(maxBarWidth, Math.max(2, band * .8));
}
//#endregion
//#region src/ui/local-coords.ts
function identityLinear() {
	return {
		a: 1,
		b: 0,
		c: 0,
		d: 1
	};
}
/** 屏幕位移 → 元素本地位移（取线性部分的逆矩阵）；矩阵退化时原样返回 */
function projectLocalDelta(matrix, dx, dy) {
	if (!matrix) return {
		x: dx,
		y: dy
	};
	const det = matrix.a * matrix.d - matrix.b * matrix.c;
	if (!Number.isFinite(det) || Math.abs(det) < 1e-6) return {
		x: dx,
		y: dy
	};
	return {
		x: (matrix.d * dx - matrix.c * dy) / det,
		y: (matrix.a * dy - matrix.b * dx) / det
	};
}
/**
* 沿祖先链累乘 `transform` 矩阵的线性部分（本地 → 屏幕）。
* 拿不到 DOMMatrix（老环境 / 测试替身）时返回 null，调用方按未旋转处理。
*/
function readAncestorLinear(el, win) {
	const view = win || (el && el.ownerDocument ? el.ownerDocument.defaultView : null);
	const Matrix = view ? view.DOMMatrixReadOnly || view.DOMMatrix : null;
	if (!el || !view || typeof Matrix !== "function") return null;
	try {
		let acc = new Matrix();
		let touched = false;
		let node = el;
		while (node && node.nodeType === 1) {
			const raw = view.getComputedStyle(node).transform;
			if (raw && raw !== "none") {
				acc = new Matrix(raw).multiply(acc);
				touched = true;
			}
			node = node.parentElement;
		}
		if (!touched) return identityLinear();
		return {
			a: acc.a,
			b: acc.b,
			c: acc.c,
			d: acc.d
		};
	} catch {
		return null;
	}
}
//#endregion
//#region src/ui/range-zoom.ts
/**
* 自绘 X 轴视窗滑块（长条 + 两端圆点）。
*
* 另外：ECharts 的 inside dataZoom 会把落在绘图区上的滚轮事件无条件 preventDefault
* （RoamController 内部把 zoomOnMouseWheel/moveOnMouseWheel 写死为 true），
* 即使写 zoomOnMouseWheel:false 也会导致「鼠标停在图表上滚不动页面」。
* 所有挂 inside dataZoom 的图表必须同时写 zoomLock: true —— 它把 roam 降级为纯 move，
* 不再注册 wheel 监听，页面滚动恢复正常，同时保留拖动平移。
*
* 为什么不用 ECharts 的 dataZoom.slider：它的手柄只监听 mousedown，
* 触屏设备上抓不住；这里改成 Pointer Events + setPointerCapture，
* 鼠标/触屏/手写笔一套逻辑，且可以自己控制尺寸与命中区域。
*
* 几何约定：拖动位移一律先经 `ui/local-coords.ts#projectLocalDelta` 投影回本地 X 轴。
* 图表全屏在手机上会把整层 rotate(90deg) 转成横向，此时屏幕的上下才是滑块的左右，
* 且 `getBoundingClientRect().width` 会变成滑块的高度（宽高互换）。
*/
var clamp = (value, min, max) => Math.min(max, Math.max(min, value));
function attachRangeZoom(options) {
	const { doc, container, onChange } = options;
	const left = Math.max(0, options.left);
	const right = Math.max(0, options.right);
	const bottom = options.bottom ?? 4;
	const minSpan = Math.max(2, options.minSpan ?? 4);
	try {
		container.style.position = "relative";
	} catch {}
	const existing = container.querySelector("[data-range-zoom=\"1\"]");
	if (existing) existing.remove();
	const root = doc.createElement("div");
	root.className = "aus-range-zoom";
	root.setAttribute("data-range-zoom", "1");
	root.style.left = left + "px";
	root.style.right = right + "px";
	root.style.bottom = bottom + "px";
	const track = doc.createElement("div");
	track.className = "aus-range-zoom-track";
	const win = doc.createElement("div");
	win.className = "aus-range-zoom-window";
	win.setAttribute("data-range-window", "1");
	const handleLeft = doc.createElement("div");
	handleLeft.className = "aus-range-zoom-handle is-left";
	handleLeft.setAttribute("data-range-handle", "left");
	const handleRight = doc.createElement("div");
	handleRight.className = "aus-range-zoom-handle is-right";
	handleRight.setAttribute("data-range-handle", "right");
	win.appendChild(handleLeft);
	win.appendChild(handleRight);
	root.appendChild(track);
	root.appendChild(win);
	container.appendChild(root);
	let start = 0;
	let end = 100;
	let dragging = null;
	let dragStartX = 0;
	let dragStartY = 0;
	/** 拖动开始时读到的祖先变换线性部分（全屏横屏的 rotate(90deg) 会体现在这里） */
	let dragMatrix = null;
	let dragStartValue = 0;
	let dragEndValue = 100;
	let dragWidth = 1;
	const paint = () => {
		win.style.left = start + "%";
		win.style.width = Math.max(0, end - start) + "%";
	};
	paint();
	const width = () => {
		return root.offsetWidth || 1;
	};
	const emit = () => {
		paint();
		onChange(start, end);
	};
	const onPointerDown = (event) => {
		const target = event.target;
		const handle = target?.getAttribute?.("data-range-handle");
		const isWindow = !!target?.getAttribute?.("data-range-window");
		if (!handle && !isWindow) return;
		dragging = handle === "left" ? "left" : handle === "right" ? "right" : "move";
		dragStartX = Number(event.clientX) || 0;
		dragStartY = Number(event.clientY) || 0;
		dragMatrix = readAncestorLinear(root);
		dragStartValue = start;
		dragEndValue = end;
		dragWidth = width();
		root.classList.add("is-dragging");
		try {
			root.setPointerCapture(event.pointerId);
		} catch {}
		try {
			event.preventDefault();
		} catch {}
		try {
			event.stopPropagation();
		} catch {}
	};
	const onPointerMove = (event) => {
		if (!dragging) return;
		const screenDx = (Number(event.clientX) || 0) - dragStartX;
		const screenDy = (Number(event.clientY) || 0) - dragStartY;
		const delta = projectLocalDelta(dragMatrix, screenDx, screenDy).x / dragWidth * 100;
		if (dragging === "move") {
			const span = dragEndValue - dragStartValue;
			start = clamp(dragStartValue + delta, 0, 100 - span);
			end = start + span;
		} else if (dragging === "left") {
			start = clamp(dragStartValue + delta, 0, dragEndValue - minSpan);
			end = dragEndValue;
		} else {
			start = dragStartValue;
			end = clamp(dragEndValue + delta, dragStartValue + minSpan, 100);
		}
		emit();
		try {
			event.preventDefault();
		} catch {}
	};
	const onPointerUp = (event) => {
		if (!dragging) return;
		dragging = null;
		root.classList.remove("is-dragging");
		try {
			root.releasePointerCapture(event.pointerId);
		} catch {}
	};
	root.addEventListener("pointerdown", onPointerDown);
	root.addEventListener("pointermove", onPointerMove);
	root.addEventListener("pointerup", onPointerUp);
	root.addEventListener("pointercancel", onPointerUp);
	root.addEventListener("touchstart", (event) => {
		try {
			event.preventDefault();
		} catch {}
	}, { passive: false });
	return {
		setRange(nextStart, nextEnd) {
			const s = clamp(Number(nextStart) || 0, 0, 100);
			const e = clamp(Number(nextEnd) || 0, 0, 100);
			start = Math.min(s, e);
			end = Math.max(s, e);
			if (end - start < minSpan) end = Math.min(100, start + minSpan);
			paint();
		},
		getRange() {
			return {
				start,
				end
			};
		},
		destroy() {
			root.removeEventListener("pointerdown", onPointerDown);
			root.removeEventListener("pointermove", onPointerMove);
			root.removeEventListener("pointerup", onPointerUp);
			root.removeEventListener("pointercancel", onPointerUp);
			try {
				root.remove();
			} catch {}
		}
	};
}
/** 图表实例 → 滑块句柄（用 WeakMap，实例销毁后自动回收） */
var chartHandles = /* @__PURE__ */ new WeakMap();
/** 各图表的视窗位置记忆（切换页面时保留；时间维度/筛选变化时整体清空） */
var storedRanges = /* @__PURE__ */ new Map();
function getChartRange(key) {
	return storedRanges.get(key) || null;
}
function setChartRange(key, start, end) {
	if (!key) return;
	if (!Number.isFinite(start) || !Number.isFinite(end)) return;
	storedRanges.set(key, {
		start,
		end
	});
}
function clearChartRanges() {
	storedRanges.clear();
}
/**
* 给任意 ECharts 实例挂载视窗滑块，并与 inside dataZoom 双向同步。
* 同一实例重复调用会先清理旧滑块，避免叠加。
*/
function attachChartZoom(options) {
	const { chart, container, enabled = true } = options;
	if (chart) detachChartZoom(chart);
	if (!chart || !enabled) return null;
	const rangeKey = options.rangeKey;
	const handle = attachRangeZoom({
		doc: options.doc,
		container,
		left: options.left,
		right: options.right,
		bottom: options.bottom,
		minSpan: options.minSpan,
		onChange: (start, end) => {
			if (rangeKey) setChartRange(rangeKey, start, end);
			try {
				chart.dispatchAction({
					type: "dataZoom",
					start,
					end
				});
			} catch {}
		}
	});
	chartHandles.set(chart, handle);
	const saved = rangeKey ? getChartRange(rangeKey) : null;
	if (saved) {
		handle.setRange(saved.start, saved.end);
		try {
			chart.dispatchAction({
				type: "dataZoom",
				start: saved.start,
				end: saved.end
			});
		} catch {}
	}
	try {
		chart.off("datazoom");
		chart.on("datazoom", () => {
			try {
				const option = chart.getOption();
				const dataZoom = option && option.dataZoom && option.dataZoom[0];
				if (dataZoom) {
					handle.setRange(Number(dataZoom.start ?? 0), Number(dataZoom.end ?? 100));
					if (rangeKey) setChartRange(rangeKey, Number(dataZoom.start ?? 0), Number(dataZoom.end ?? 100));
				}
			} catch {}
		});
	} catch {}
	return handle;
}
function detachChartZoom(chart) {
	if (!chart) return;
	const handle = chartHandles.get(chart);
	if (!handle) return;
	try {
		handle.destroy();
	} catch {}
	chartHandles.delete(chart);
}
//#endregion
//#region src/ui/chart-fullscreen.ts
/**
* 统计页图表「单图全屏」。
*
* 交互：每张图表卡片标题行右侧有一枚放全屏按钮（chart-picker.ts 统一生成），点它把**同一个卡片节点**
* 搬进铺满面板的层里；再点一次 / Esc / 关面板 / 切页 / 安卓返回都会退出。
*
* 为什么搬原卡片而不是复制一份图表：
*  - 卡片标题行里就是 Y/X 胶囊，搬走整张卡 => 全屏里 Y/X / 展示方式 / 占比口径照常能点；
*  - 图表容器 id 不变，stats-view / extra-charts / model-trends 里那套 getElementById 完全不用改；
*  - 复制会撞 id（全站按 id 取容器），直接排除。
*
* 三个必须守住的坑：
*  ① 全屏层挂在 #aus-panel 直属子级，且用 position:absolute 贴住面板：#aus-panel-body 上有
*     container-type: inline-size，CSS containment 会把 fixed 后代变成「相对它定位」；而面板自身就是
*     position:fixed、高度由 syncViewportHeight() 贴到可视视口，absolute + inset:0 正好等于「整块可见区域」，
*     不会像 fixed 那样跑到移动端浏览器工具栏后面。
*  ② 全屏内布局自己写 @media，不复用 @container ausbody：手机横过来宽度 > 760 会命中面板的桌面分支
*     （侧栏 / 底栏规则全乱），全屏层必须与面板断点解耦。
*  ③ 手机竖握时由本模块把层转 90° 强制横屏（transform 写在样式表里）：iOS Safari 与不少 WebView
*     根本没有横屏锁、原生全屏也会被拒，等系统能力等于「点了没反应」。原生全屏只在不需要旋转的形态
*     （桌面 / 已经横握）请求，且一律 try/catch；两者的尺寸模型互斥，绝不能叠加——否则全屏元素的
*     100% 尺寸会和互换后的宽高打架。
*/
/** 全屏层 id（样式、测试与接线共用这一份） */
var CHART_FS_LAYER_ID = "aus-chart-fs";
/** 搬进全屏层时给卡片加的类名（负责铺满 / 纵向 flex / 图表容器自动撑高） */
var CHART_FS_CARD_CLASS = "is-chart-fs";
/** 按钮上的目标标记：值就是图表容器 id（如 aus-chart-token） */
var CHART_FS_BUTTON_ATTR = "data-chart-full";
/** 原位占位块标记：退出时靠它把卡片放回原处 */
var CHART_FS_PLACEHOLDER_ATTR = "data-chart-fs-placeholder";
/** 强制横屏标记：样式表据此把层转 90°（宽高由 applyOrientation 写 inline） */
var CHART_FS_ROTATE_CLASS = "is-landscape";
var painters = /* @__PURE__ */ new Map();
var installed$4 = false;
var active = null;
var observer$2 = null;
var repaintTimer = null;
var lastSize = {
	w: 0,
	h: 0
};
function getDoc$11() {
	try {
		const parentDoc = globalThis?.window?.parent?.document;
		if (parentDoc) return parentDoc;
	} catch {}
	return document;
}
/** 从按钮取目标图表 id（属性缺失 / 空串返回 ''）——纯逻辑，可直接单测 */
function chartFullscreenTargetId(btn) {
	try {
		return String(btn?.getAttribute?.("data-chart-full") || "").trim();
	} catch {
		return "";
	}
}
/** 注册某张图的重画函数（幂等覆盖；扩展卸载时由 disposeChartFullscreen 清空） */
function registerChartFullscreenPainter(chartId, painter) {
	const id = String(chartId || "");
	if (!id || typeof painter !== "function") return;
	painters.set(id, painter);
}
function ensureLayer(doc) {
	let layer = doc.getElementById(CHART_FS_LAYER_ID);
	if (layer) return layer;
	layer = doc.createElement("div");
	layer.id = CHART_FS_LAYER_ID;
	layer.setAttribute("data-chart-fs-layer", "1");
	layer.setAttribute("aria-label", "图表全屏");
	layer.style.display = "none";
	(doc.getElementById("aus-panel") ?? doc.body)?.appendChild(layer);
	return layer;
}
/** 按钮的图标与文案：全屏中是「退出全屏 + 收拢图标」，平时是「全屏展示 + 展开图标」 */
function paintExpandButton(card, full) {
	const btn = card.querySelector(`[${CHART_FS_BUTTON_ATTR}]`);
	if (!btn) return;
	const label = full ? "退出全屏" : "全屏展示";
	try {
		btn.innerHTML = icon(full ? "minimize" : "maximize", 14);
	} catch {}
	btn.setAttribute("title", label);
	btn.setAttribute("aria-label", label);
	btn.setAttribute("data-chart-full-state", full ? "open" : "closed");
}
function repaint(chartId) {
	const painter = painters.get(chartId);
	if (!painter) return;
	try {
		const ret = painter(chartId);
		if (ret && typeof ret.catch === "function") ret.catch(() => {});
	} catch {}
}
/** 尺寸变化后重画：轴标签密度 / 柱宽 / 轴占位都是按宽度写死的参数，只 resize() 不会重算 */
function scheduleRepaint() {
	if (repaintTimer != null) clearTimeout(repaintTimer);
	repaintTimer = setTimeout(() => {
		repaintTimer = null;
		if (!active) return;
		repaint(active.chartId);
	}, 220);
}
function stopObserveSize() {
	try {
		observer$2?.disconnect();
	} catch {}
	observer$2 = null;
	if (repaintTimer != null) {
		clearTimeout(repaintTimer);
		repaintTimer = null;
	}
}
function observeSize(layer, card) {
	stopObserveSize();
	lastSize = {
		w: card.clientWidth || 0,
		h: card.clientHeight || 0
	};
	const RO = globalThis?.ResizeObserver;
	if (typeof RO !== "function") return;
	try {
		const ro = new RO(() => {
			if (!active) return;
			const w = active.card.clientWidth || 0;
			const h = active.card.clientHeight || 0;
			if (Math.abs(w - lastSize.w) < 4 && Math.abs(h - lastSize.h) < 4) return;
			lastSize = {
				w,
				h
			};
			scheduleRepaint();
		});
		observer$2 = ro;
		ro.observe(layer);
	} catch {
		observer$2 = null;
	}
}
/** 面板的可见尺寸（手机竖握时就是竖屏视口；桌面端是主内容区） */
function panelSize(doc) {
	const panel = doc.getElementById("aus-panel");
	return {
		w: Math.max(0, Math.round(Number(panel?.clientWidth) || 0)),
		h: Math.max(0, Math.round(Number(panel?.clientHeight) || 0))
	};
}
/**
* 只有「移动端 + 竖握」才需要把层转 90°：桌面窗口再窄也有横向空间，已经横握的手机更不用转
* （转了反而侧躺）。拿不到面板尺寸（面板没建好 / 测试替身）一律当作不需要，绝不瞎转。
*/
function shouldForceLandscape(doc) {
	try {
		if (!mobileDeviceHint()) return false;
		const { w, h } = panelSize(doc);
		return w > 0 && h > 0 && h > w;
	} catch {
		return false;
	}
}
/**
* 应用 / 撤销「强制横屏」：宽高互换写 inline（转 90° 后层的宽来自视口高度，横向空间直接翻倍），
* transform 在样式表里（`#aus-panel #aus-chart-fs.is-landscape`）。方向一变就让尺寸缓存失效，
* 下一次 ResizeObserver 必定重画。
*/
function applyOrientation() {
	const a = active;
	if (!a) return;
	const { w, h } = panelSize(a.doc);
	const rotate = shouldForceLandscape(a.doc);
	const was = a.layer.classList.contains(CHART_FS_ROTATE_CLASS);
	if (rotate) {
		a.layer.classList.add(CHART_FS_ROTATE_CLASS);
		a.layer.style.width = h + "px";
		a.layer.style.height = w + "px";
	} else {
		a.layer.classList.remove(CHART_FS_ROTATE_CLASS);
		a.layer.style.width = "";
		a.layer.style.height = "";
	}
	if (was !== rotate) lastSize = {
		w: 0,
		h: 0
	};
}
function onViewportChange() {
	if (!active) return;
	applyOrientation();
	scheduleRepaint();
}
function onKeyDown(ev) {
	if (!active) return;
	if (String(ev?.key || "") !== "Escape") return;
	try {
		ev.preventDefault();
	} catch {}
	try {
		ev.stopPropagation();
	} catch {}
	exitChartFullscreen();
}
function onFullscreenChange() {
	const a = active;
	if (!a) return;
	const doc = a.doc;
	const el = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
	const layer = doc.getElementById(CHART_FS_LAYER_ID);
	if (el && el === layer) return;
	exitChartFullscreen({ nativeExit: true });
}
function requestNativeFullscreen(layer) {
	const el = layer;
	const fn = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen || el.mozRequestFullScreen || el.msRequestFullscreen;
	if (typeof fn !== "function") return;
	try {
		const ret = fn.call(el, { navigationUI: "hide" });
		if (ret && typeof ret.catch === "function") ret.catch(() => {});
	} catch {}
}
function exitNativeFullscreen(doc) {
	const d = doc;
	if (!(d.fullscreenElement ?? d.webkitFullscreenElement ?? null)) return;
	const fn = d.exitFullscreen || d.webkitExitFullscreen || d.webkitCancelFullScreen || d.mozCancelFullScreen || d.msExitFullscreen;
	try {
		const ret = typeof fn === "function" ? fn.call(d) : null;
		if (ret && typeof ret.catch === "function") ret.catch(() => {});
	} catch {}
}
function onDelegateClick(ev) {
	const btn = (ev?.target)?.closest?.(`[${CHART_FS_BUTTON_ATTR}]`);
	if (!btn) return;
	const chartId = chartFullscreenTargetId(btn);
	if (!chartId) return;
	try {
		ev.preventDefault();
	} catch {}
	try {
		ev.stopPropagation();
	} catch {}
	if (active && active.chartId === chartId) exitChartFullscreen();
	else enterChartFullscreen(chartId);
}
/** 进入全屏（同一时刻只允许一张图；换图时先收掉前一张） */
function enterChartFullscreen(chartId) {
	const id = String(chartId || "");
	if (!id) return;
	if (active) {
		if (active.chartId === id) return;
		exitChartFullscreen();
	}
	const doc = getDoc$11();
	const card = doc.getElementById(id)?.closest?.(".aus-chart-card");
	if (!card) return;
	const parent = card.parentNode;
	const layer = ensureLayer(doc);
	const holder = doc.createElement("div");
	holder.setAttribute(CHART_FS_PLACEHOLDER_ATTR, id);
	const rect = card.getBoundingClientRect?.() || { height: 0 };
	holder.style.height = Math.max(1, Math.round(Number(rect.height) || 0)) + "px";
	holder.style.width = "100%";
	holder.style.flex = "0 0 auto";
	const main = doc.getElementById("aus-main");
	const scrollTop = main ? Number(main.scrollTop) || 0 : 0;
	try {
		parent?.insertBefore(holder, card);
	} catch {}
	try {
		layer.appendChild(card);
	} catch {
		try {
			holder.remove();
		} catch {}
		return;
	}
	card.classList.add(CHART_FS_CARD_CLASS);
	paintExpandButton(card, true);
	layer.style.display = "flex";
	active = {
		chartId: id,
		card,
		holder,
		main,
		scrollTop,
		doc,
		layer
	};
	bindActiveListeners(doc);
	applyOrientation();
	observeSize(layer, card);
	repaint(id);
	if (!layer.classList.contains("is-landscape")) requestNativeFullscreen(layer);
}
/** 退出全屏；nativeExit=true 表示浏览器已经把全屏收掉了，不能再反向调 exitFullscreen */
function exitChartFullscreen(opts) {
	const a = active;
	if (!a) return;
	active = null;
	stopObserveSize();
	unbindActiveListeners(a.doc);
	try {
		a.card.classList.remove(CHART_FS_CARD_CLASS);
	} catch {}
	paintExpandButton(a.card, false);
	const layer = a.doc.getElementById(CHART_FS_LAYER_ID);
	const parent = a.holder.parentNode;
	try {
		if (parent) parent.replaceChild(a.card, a.holder);
		else a.card.remove();
	} catch {}
	try {
		a.holder.remove();
	} catch {}
	if (layer) {
		layer.classList.remove(CHART_FS_ROTATE_CLASS);
		layer.style.width = "";
		layer.style.height = "";
		layer.style.display = "none";
		layer.setAttribute("aria-label", "图表全屏");
	}
	if (!opts?.nativeExit) exitNativeFullscreen(a.doc);
	const main = a.main;
	const top = a.scrollTop;
	repaint(a.chartId);
	const win = a.doc.defaultView ?? null;
	const afterReturn = () => {
		try {
			if (main) main.scrollLeft = 0;
		} catch {}
		if (main && top > 0) try {
			main.scrollTop = top;
		} catch {}
		repaint(a.chartId);
		try {
			if (typeof win?.dispatchEvent === "function" && typeof win?.Event === "function") win.dispatchEvent(new win.Event("resize"));
		} catch {}
	};
	try {
		if (typeof win?.requestAnimationFrame === "function") win.requestAnimationFrame(afterReturn);
		else setTimeout(afterReturn, 0);
	} catch {
		setTimeout(afterReturn, 0);
	}
}
function bindActiveListeners(doc) {
	try {
		doc.addEventListener("keydown", onKeyDown, true);
	} catch {}
	try {
		doc.addEventListener("fullscreenchange", onFullscreenChange);
	} catch {}
	try {
		doc.addEventListener("webkitfullscreenchange", onFullscreenChange);
	} catch {}
	const win = doc.defaultView ?? null;
	try {
		win?.addEventListener?.("orientationchange", onViewportChange);
	} catch {}
	try {
		win?.addEventListener?.("resize", onViewportChange);
	} catch {}
}
function unbindActiveListeners(doc) {
	try {
		doc.removeEventListener("keydown", onKeyDown, true);
	} catch {}
	try {
		doc.removeEventListener("fullscreenchange", onFullscreenChange);
	} catch {}
	try {
		doc.removeEventListener("webkitfullscreenchange", onFullscreenChange);
	} catch {}
	const win = doc.defaultView ?? null;
	try {
		win?.removeEventListener?.("orientationchange", onViewportChange);
	} catch {}
	try {
		win?.removeEventListener?.("resize", onViewportChange);
	} catch {}
}
/** 装全屏按钮的点击委托（幂等；扩展重载前必须 dispose，否则旧监听器会留在宿主文档上） */
function installChartFullscreen() {
	if (installed$4) return;
	installed$4 = true;
	const doc = getDoc$11();
	try {
		doc.addEventListener("click", onDelegateClick, true);
	} catch {}
}
/** 卸载：退出全屏 + 摘监听 + 清空重画表（重载后由各模块重新注册） */
function disposeChartFullscreen() {
	try {
		exitChartFullscreen();
	} catch {}
	if (!installed$4) {
		painters.clear();
		return;
	}
	installed$4 = false;
	const doc = getDoc$11();
	try {
		doc.removeEventListener("click", onDelegateClick, true);
	} catch {}
	painters.clear();
}
//#endregion
//#region src/ui/chart-size.ts
/** 容器当前内容盒尺寸；容器还没有尺寸（display:none / 尚未布局）时用兜底值 */
function chartBox(el, fallbackWidth = 320, fallbackHeight = 290) {
	const width = Math.round(Number(el && el.clientWidth) || 0);
	const height = Math.round(Number(el && el.clientHeight) || 0);
	return {
		width: width > 0 ? width : fallbackWidth,
		height: height > 0 ? height : fallbackHeight
	};
}
/** 按容器实际尺寸重算图表（显式传参，绕开 zrender 对 init 尺寸的锁定） */
function resizeChart(chart, el, fallbackWidth = 320, fallbackHeight = 290) {
	if (!chart || typeof chart.resize !== "function") return;
	try {
		chart.resize(chartBox(el, fallbackWidth, fallbackHeight));
	} catch {}
}
//#endregion
//#region src/ui/extra-charts.ts
var CHART_DEFS = {
	token: {
		title: "Token 趋势",
		yOpts: Y_OPTIONS.filter((o) => o.kind === "token"),
		hasX: true
	},
	cost: {
		title: "费用 趋势",
		yOpts: Y_OPTIONS.filter((o) => o.kind === "cost"),
		hasX: true
	},
	hit: {
		title: "缓存命中 趋势",
		yOpts: [{
			key: "hit_rate",
			label: "命中率",
			unit: "%",
			kind: "cost",
			color: "#0BA25E"
		}],
		hasX: true
	},
	req: {
		title: "API请求数 趋势",
		yOpts: [{
			key: "req_count",
			label: "请求数",
			unit: "次",
			kind: "token",
			color: "#6366F1"
		}],
		hasX: true
	},
	dur: {
		title: "耗时与速率 趋势",
		yOpts: [{
			key: "duration",
			label: "耗时",
			unit: "s",
			kind: "token",
			color: "#2563EB"
		}, {
			key: "rate",
			label: "速率",
			unit: "t/s",
			kind: "cost",
			color: "#10B981"
		}],
		hasX: true
	},
	pie: {
		title: "模型用量占比",
		yOpts: [],
		hasX: false
	}
};
var state$1 = {
	token: {
		y: /* @__PURE__ */ new Set([
			"input_hit_token",
			"input_miss_token",
			"output_token"
		]),
		x: "round",
		pieMode: "token"
	},
	cost: {
		y: /* @__PURE__ */ new Set(["total_cost"]),
		x: "round",
		pieMode: "token"
	},
	hit: {
		y: /* @__PURE__ */ new Set(["hit_rate"]),
		x: "round",
		pieMode: "token"
	},
	req: {
		y: /* @__PURE__ */ new Set(["req_count"]),
		x: "day",
		pieMode: "token"
	},
	dur: {
		y: /* @__PURE__ */ new Set(["duration", "rate"]),
		x: "round",
		pieMode: "token"
	},
	pie: {
		y: /* @__PURE__ */ new Set([]),
		x: "day",
		pieMode: "token"
	}
};
/** 从 localStorage 恢复各图上次的 Y/X 与占比模式（刷新后保持不变）；非法键逐项丢弃回退默认 */
function restoreExtraPrefs() {
	const { extra, pie } = readChartPrefs();
	for (const id of Object.keys(state$1)) {
		const saved = extra[id];
		if (!saved) continue;
		if (Array.isArray(saved.y)) {
			const allowed = CHART_DEFS[id].yOpts.map((o) => o.key);
			const y = saved.y.filter((k) => typeof k === "string" && allowed.includes(k));
			if (y.length) state$1[id].y = new Set(y);
		}
		const options = id === "req" ? X_OPTIONS_WITHOUT_ROUND : X_OPTIONS;
		if (typeof saved.x === "string" && options.some((o) => o.key === saved.x)) state$1[id].x = saved.x;
	}
	if (pie.mode === "count" || pie.mode === "token") state$1.pie.pieMode = pie.mode;
}
restoreExtraPrefs();
/** 改动即落盘：按图表 id 分片写入，不会覆盖其他图已保存的配置 */
function persistExtraPrefs(id) {
	if (id === "pie") {
		writeChartPrefs({ pie: { mode: state$1.pie.pieMode } });
		return;
	}
	writeChartPrefs({ extra: { [id]: {
		y: Array.from(state$1[id].y),
		x: state$1[id].x
	} } });
}
function getDoc$10() {
	return window.parent?.document ?? document;
}
function themeColor$3(name, fallback) {
	try {
		const doc = getDoc$10();
		const el = doc.getElementById("aus-panel") || doc.documentElement;
		return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
	} catch {
		return fallback;
	}
}
function bucketKey$1(ts, x, idx) {
	if (x === "round") return `#${idx + 1}`;
	if (x === "hour") {
		const d = new Date(ts);
		return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:00`;
	}
	if (x === "day") return localDay(ts);
	if (x === "week") {
		const d = new Date(ts);
		const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
		const dayNum = tmp.getUTCDay() || 7;
		tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
		const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
		const weekNo = Math.ceil(((tmp - yearStart) / 864e5 + 1) / 7);
		return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
	}
	if (x === "month") {
		const d = new Date(ts);
		return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
	}
	return localDay(ts);
}
function getYValue(e, key) {
	switch (key) {
		case "input_hit_token": return e.cache_hit_tokens || 0;
		case "input_miss_token": return e.cache_miss_tokens || 0;
		case "output_token": return e.completion_tokens || 0;
		case "total_token": return e.total_tokens || 0;
		case "input_hit_cost": {
			const hit = e.cache_hit_tokens || 0, tot = hit + (e.cache_miss_tokens || 0);
			return tot ? (e.input_cost || 0) * (hit / tot) : 0;
		}
		case "input_miss_cost": {
			const hit = e.cache_hit_tokens || 0, miss = e.cache_miss_tokens || 0, tot = hit + miss;
			return tot ? (e.input_cost || 0) * (miss / tot) : 0;
		}
		case "output_cost": return e.output_cost || 0;
		case "total_cost": return e.cost || 0;
		case "hit_rate": {
			const h = e.cache_hit_tokens || 0, tot = h + (e.cache_miss_tokens || 0);
			return tot ? h / tot * 100 : 0;
		}
		case "req_count": return 1;
		case "duration": return (e.duration || 0) / 1e3;
		case "rate": return e.tokenRate || 0;
	}
	return 0;
}
async function getEcharts$1() {
	const ec = await import("./core-fg_o3xmJ.js");
	const { BarChart, LineChart, PieChart } = await import("./charts-BstuNsfd.js");
	const { GridComponent, TooltipComponent, LegendComponent, DataZoomInsideComponent } = await import("./components-CpGqNjDG.js");
	const { CanvasRenderer } = await import("./renderers-DtxFY9_W.js");
	ec.use([
		BarChart,
		LineChart,
		PieChart,
		GridComponent,
		TooltipComponent,
		LegendComponent,
		DataZoomInsideComponent,
		CanvasRenderer
	]);
	return ec;
}
var charts$1 = {};
/**
* 主题重绘：ECharts 实例在跨主题切换时复用，option 中的颜色是绘制时取值的，
* 不会随 CSS 变量自动更新，因此「跟随系统」实时切换后需要主动重绘。
* 仅释放本模块内部持有的实例，实例容器留在 DOM 中，各视图自身的 render 会重新 init 并取新配色。
*/
function resetChartThemeCache() {
	for (const id of Object.keys(charts$1)) {
		try {
			charts$1[id]?.dispose?.();
		} catch {}
		charts$1[id] = null;
	}
}
var lastFiltered$1 = [];
/** 容器被文案覆盖时同步销毁实例，否则下次有数据会往已脱离 DOM 的 canvas 上 setOption（表现为图表空白） */
function dropChart(id) {
	const c = charts$1[id];
	if (!c) return;
	try {
		detachChartZoom(c);
	} catch {}
	try {
		c.dispose();
	} catch {}
	charts$1[id] = null;
}
function renderExtraCharts(filtered) {
	lastFiltered$1 = filtered || [];
	for (const id of Object.keys(CHART_DEFS)) renderOne$1(id, filtered);
}
function shortModelName(name, max = 16) {
	const s = String(name || "");
	return s.length > max ? s.slice(0, max - 1) + "…" : s;
}
async function renderOne$1(id, filtered) {
	try {
		const doc = getDoc$10();
		const el = doc.getElementById(`aus-chart-${id}`);
		if (!el) return;
		if (id === "req" && state$1[id].x === "round") state$1[id].x = "day";
		if (id === "pie") {
			const mode = state$1.pie.pieMode;
			if (!filtered.length) {
				dropChart(id);
				el.innerHTML = "<div style=\"text-align:center;padding:40px;color:var(--ds-text-3);\">暂无数据</div>";
				return;
			}
			const map = {};
			for (const e of filtered) {
				const m = e.model || "unknown";
				const v = mode === "token" ? e.total_tokens || 0 : 1;
				map[m] = (map[m] || 0) + v;
			}
			const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]);
			const narrow = (el.clientWidth || doc.documentElement.clientWidth || 320) < 560;
			const maxSlices = narrow ? 5 : 8;
			let others = [];
			let data = sorted.map(([name, value]) => ({
				name,
				value
			}));
			if (sorted.length > maxSlices + 1) {
				const rest = sorted.slice(maxSlices);
				others = rest.map(([n]) => n);
				data = sorted.slice(0, maxSlices).map(([name, value]) => ({
					name,
					value
				}));
				data.push({
					name: `其他 ${rest.length} 个模型`,
					value: rest.reduce((s, [, v]) => s + v, 0)
				});
			}
			const ec = await getEcharts$1();
			let c = charts$1[id];
			if (!c || c.isDisposed?.()) {
				el.innerHTML = "";
				el.style.height = "260px";
				c = charts$1[id] = ec.init(el, void 0, chartBox(el, 320, 260));
				registerChartTooltipDismiss(c);
			}
			c.setOption({
				backgroundColor: "transparent",
				tooltip: {
					trigger: "item",
					...CHART_TOOLTIP_CONFIG,
					backgroundColor: themeColor$3("--ds-card-inner", "#FFFFFF"),
					borderColor: themeColor$3("--ds-border", "#E5E7EB"),
					textStyle: {
						fontSize: 12,
						color: themeColor$3("--ds-text", "#111827")
					},
					formatter: (p) => {
						const range = rangeTip(filtered);
						const val = mode === "token" ? formatToken(Number(p.value), tokenUnitOf(state$2.settings)) + " tokens" : Number(p.value).toLocaleString() + " 次请求";
						const pct = Number(p.percent || 0).toFixed(1);
						let html = `<div style="display:flex;align-items:center;gap:6px;font-weight:600;margin-bottom:4px;">${p.marker || ""}${p.name}</div>`;
						html += `<div style="display:flex;gap:16px;"><span>用量</span><span style="margin-left:auto;font-weight:600;">${val}</span></div>`;
						html += `<div style="display:flex;gap:16px;"><span>占比</span><span style="margin-left:auto;font-weight:600;">${pct} %</span></div>`;
						if (others.length && String(p.name || "").startsWith("其他")) html += `<div style="margin-top:4px;font-size:11px;color:${themeColor$3("--ds-text-3", "#9CA3AF")};max-width:220px;white-space:normal;">含 ${others.map((n) => esc$3(n)).join("、")}</div>`;
						if (range) html += `<div style="margin-top:4px;font-size:11px;color:#9CA3AF;">时间范围 ${range}</div>`;
						return `<div style="padding:2px 2px;min-width:170px;">${html}</div>`;
					}
				},
				legend: {
					type: "scroll",
					bottom: 0,
					icon: "circle",
					itemWidth: 8,
					itemHeight: 8,
					itemGap: narrow ? 8 : 12,
					textStyle: {
						fontSize: 12,
						color: themeColor$3("--ds-text-2", "#6B7280")
					},
					pageIconSize: 10,
					pageTextStyle: {
						fontSize: 11,
						color: themeColor$3("--ds-text-3", "#9CA3AF")
					},
					formatter: (name) => shortModelName(name, narrow ? 12 : 18)
				},
				series: [{
					type: "pie",
					radius: narrow ? ["30%", "54%"] : ["38%", "64%"],
					center: ["50%", narrow ? "45%" : "43%"],
					avoidLabelOverlap: true,
					itemStyle: {
						borderRadius: 6,
						borderColor: themeColor$3("--ds-card-inner", "#FFFFFF"),
						borderWidth: 2
					},
					label: narrow ? { show: false } : {
						show: true,
						fontSize: 12,
						color: themeColor$3("--ds-text-2", "#6B7280"),
						formatter: (p) => shortModelName(String(p?.name || ""), 14)
					},
					labelLine: narrow ? { show: false } : {
						show: true,
						length: 8,
						length2: 10,
						lineStyle: { color: themeColor$3("--ds-border", "#E5E7EB") }
					},
					data
				}]
			}, true);
			resizeChart(c, el, 320, 260);
			setTimeout(() => {
				resizeChart(c, el, 320, 260);
			}, 60);
			return;
		}
		const yKeys = Array.from(state$1[id].y);
		const xKey = state$1[id].x;
		if (!yKeys.length) {
			dropChart(id);
			el.innerHTML = "<div style=\"text-align:center;padding:30px;color:var(--ds-text-3);font-size:var(--aus-fs-sm);\">请选择 Y 轴</div>";
			return;
		}
		if (xKey === "round") {
			const labels = filtered.map((_, i) => `#${i + 1}`);
			const tips = filtered.map((e, i) => roundTip(i + 1, e?.timestamp));
			const yMeta = new Map(CHART_DEFS[id].yOpts.map((o) => [o.key, o]));
			await drawBarLine(el, id, labels, yKeys.map((k) => {
				const meta = yMeta.get(k) || Y_OPTIONS.find((o) => o.key === k) || {
					label: k,
					color: "var(--ds-text-2)"
				};
				const data = filtered.map((e) => {
					const v = getYValue(e, k);
					return Number(v.toFixed(k.includes("cost") || k === "hit_rate" ? 2 : 0));
				});
				return {
					key: k,
					name: meta.label,
					data,
					color: meta.color,
					kind: meta.kind || "token"
				};
			}), tips);
			return;
		}
		const buckets = /* @__PURE__ */ new Map();
		filtered.forEach((e) => {
			const key = bucketKey$1(e.timestamp, xKey, 0);
			const ts = Number(e?.timestamp) || 0;
			const bucket = buckets.get(key);
			if (!bucket) buckets.set(key, {
				list: [e],
				first: ts,
				last: ts
			});
			else {
				bucket.list.push(e);
				if (ts && (!bucket.first || ts < bucket.first)) bucket.first = ts;
				if (ts > bucket.last) bucket.last = ts;
			}
		});
		const sortedKeys = Array.from(buckets.keys()).sort();
		const labels = sortedKeys.map((k) => xKey === "day" ? k.slice(5).replace("-", "/") : xKey === "hour" ? k.slice(5) : k);
		const tips = sortedKeys.map((k) => {
			const bucket = buckets.get(k);
			return bucketTip(xKey, bucket.first, bucket.last) || k;
		});
		new Map(CHART_DEFS[id].yOpts.map((o) => [o.key, o]));
		const fullMap = new Map([...Y_OPTIONS, ...CHART_DEFS[id].yOpts].map((o) => [o.key, o]));
		await drawBarLine(el, id, labels, yKeys.map((k) => {
			const meta = fullMap.get(k) || {
				label: k,
				color: "var(--ds-text-2)",
				kind: "token"
			};
			let data;
			if (k === "hit_rate") data = sortedKeys.map((key) => {
				const arr = buckets.get(key).list;
				let hit = 0, tot = 0;
				for (const e of arr) {
					hit += e.cache_hit_tokens || 0;
					tot += (e.cache_hit_tokens || 0) + (e.cache_miss_tokens || 0);
				}
				return tot ? Number((hit / tot * 100).toFixed(1)) : 0;
			});
			else if (k === "duration") data = sortedKeys.map((key) => {
				const arr = buckets.get(key).list;
				const avg = arr.reduce((a, c) => a + (c.duration || 0), 0) / arr.length / 1e3;
				return Number(avg.toFixed(1));
			});
			else if (k === "rate") data = sortedKeys.map((key) => {
				const valid = buckets.get(key).list.map((c) => c.tokenRate || 0).filter((v) => v > 0);
				if (!valid.length) return 0;
				const avg = valid.reduce((a, c) => a + c, 0) / valid.length;
				return Math.round(avg);
			});
			else if (k === "req_count") data = sortedKeys.map((key) => buckets.get(key).list.length);
			else data = sortedKeys.map((key) => {
				const arr = buckets.get(key).list;
				let sum = 0;
				for (const e of arr) sum += getYValue(e, k);
				return Number(sum.toFixed(k.includes("cost") ? 2 : 0));
			});
			return {
				key: k,
				name: meta.label,
				data,
				color: meta.color,
				kind: meta.kind || "token"
			};
		}), tips);
	} catch (e) {
		dropChart(id);
		try {
			const el2 = getDoc$10().getElementById(`aus-chart-${id}`);
			if (el2) el2.innerHTML = "<div style=\"text-align:center;padding:20px;color:#DC2626;font-size:var(--aus-fs-sm);\">图表加载失败: " + (e?.message || e) + "</div>";
		} catch {}
		try {
			console.error("[Api-Usage] renderOne failed", id, e);
		} catch {}
	}
}
function calcXInterval(labels, el) {
	const w = el.clientWidth || 320;
	const maxLabels = Math.max(8, Math.floor(w / (w < 500 ? 42 : w < 760 ? 56 : 68)));
	if (labels.length <= maxLabels) return 0;
	return Math.ceil(labels.length / maxLabels) - 1;
}
/** 按系列名判断数值单位，悬浮窗据此显示单位（费用按当前显示币种） */
function seriesUnit(name) {
	const n = String(name || "");
	if (n.includes("费用") || n.includes("成本")) return "cost";
	if (n.includes("率") || n.includes("占比")) return "percent";
	if (n.includes("速率")) return "rate";
	if (n.includes("耗时") || n.includes("延迟")) return "duration";
	if (n.includes("请求")) return "count";
	return "token";
}
async function drawBarLine(el, id, labels, series, tips = []) {
	try {
		const curCur = (() => {
			try {
				return getDisplayCurrency();
			} catch {
				return {
					code: "CNY",
					symbol: "¥",
					rate: 1
				};
			}
		})();
		if (curCur.code === "USD") {
			for (const s of series) if (s.kind === "cost" || s.name.includes("费用") || s.name.toLowerCase().includes("cost")) s.data = s.data.map((v) => Number((Number(v) / curCur.rate).toFixed(4)));
		}
		const ec = await getEcharts$1();
		let c = charts$1[id];
		if (!c || c.isDisposed?.()) {
			el.innerHTML = "";
			el.style.height = "290px";
			c = charts$1[id] = ec.init(el, void 0, chartBox(el, 320, 290));
			registerChartTooltipDismiss(c);
		}
		const isTokenCost = id === "token" || id === "cost";
		const savedZoom = getChartRange("extra-" + id);
		calcXInterval(labels, el);
		const opts = {
			backgroundColor: "transparent",
			tooltip: {
				trigger: "axis",
				...CHART_TOOLTIP_CONFIG,
				backgroundColor: themeColor$3("--ds-card-inner", "#FFFFFF"),
				borderColor: themeColor$3("--ds-border", "#E5E7EB"),
				textStyle: { fontSize: 12 },
				formatter: (params) => {
					const list = Array.isArray(params) ? params : [params];
					if (!list.length) return "";
					let html = `<div style="font-weight:600;margin-bottom:6px;">${tips[list[0].dataIndex] || list[0].axisValueLabel || ""}</div>`;
					for (const p of sortTooltipParams(list)) {
						const unit = seriesUnit(p.seriesName);
						const v = Number(p.value);
						let disp;
						if (unit === "percent") disp = v.toFixed(1) + " %";
						else if (unit === "rate") disp = Math.round(v).toLocaleString() + " t/s";
						else if (unit === "duration") disp = v.toFixed(2) + " s";
						else if (unit === "count") disp = v.toLocaleString() + " 次";
						else disp = formatToken(v, tokenUnitOf(state$2.settings)) + " tokens";
						html += `<div style="display:flex;align-items:center;gap:6px;"><span style="display:inline-block;width:8px;height:8px;background:${p.color};border-radius:2px;"></span>${p.seriesName}<span style="margin-left:auto;font-weight:600;">${disp}</span></div>`;
					}
					return `<div style="padding:4px 2px;min-width:170px;">${html}</div>`;
				}
			},
			grid: {
				left: 40,
				right: 20,
				top: 8,
				bottom: labels.length > 12 ? 62 : 46
			},
			xAxis: {
				type: "category",
				data: labels,
				axisLine: { lineStyle: { color: themeColor$3("--ds-border", "#E5E7EB") } },
				axisLabel: {
					fontSize: 12,
					color: themeColor$3("--ds-text-3", "#9CA3AF"),
					rotate: labels.length > 12 ? 30 : 0,
					interval: "auto",
					hideOverlap: false
				}
			},
			yAxis: {
				type: "value",
				axisLabel: {
					fontSize: 12,
					color: themeColor$3("--ds-text-3", "#9CA3AF")
				},
				splitLine: { lineStyle: { color: themeColor$3("--ds-card", "#F5F6F7") } }
			},
			dataZoom: labels.length > 1 ? [{
				type: "inside",
				xAxisIndex: 0,
				start: savedZoom?.start ?? 0,
				end: savedZoom?.end ?? 100,
				zoomOnMouseWheel: false,
				moveOnMouseMove: true,
				zoomLock: true
			}] : void 0,
			series: (() => {
				const drawSeries = tokenStackDrawOrder(series);
				const barIndices = drawSeries.map((s, i) => ({
					s,
					i
				})).filter(({ s }) => !(isTokenCost && s.name.includes("总"))).map(({ i }) => i);
				const topIdx = barIndices.length ? barIndices[barIndices.length - 1] : -1;
				const BAR_MAX_WIDTH = 16;
				const topRadius = barTopRadius(estimateBarWidth(el?.clientWidth || 320, 60, labels.length, BAR_MAX_WIDTH));
				return drawSeries.map((s, idx) => {
					const isTotal = s.name.includes("总");
					if (isTokenCost && isTotal) return {
						name: s.name,
						type: "line",
						data: s.data,
						smooth: true,
						lineStyle: {
							color: s.color,
							width: 2
						},
						itemStyle: { color: s.color },
						symbolSize: 2
					};
					const isTop = idx === topIdx;
					return {
						name: s.name,
						type: "bar",
						stack: "total",
						data: s.data,
						itemStyle: {
							color: s.color,
							borderRadius: isTop ? topRadius : BAR_SQUARE
						},
						barMaxWidth: BAR_MAX_WIDTH,
						barGap: "-100%"
					};
				});
			})()
		};
		if (id === "cost") {
			opts.yAxis = {
				type: "value",
				axisLabel: {
					fontSize: 12,
					color: themeColor$3("--ds-text-3", "#9CA3AF"),
					formatter: (v) => curCur.symbol + Number(v).toFixed(2)
				},
				splitLine: { lineStyle: { color: themeColor$3("--ds-card", "#F5F6F7") } }
			};
			opts.tooltip = {
				trigger: "axis",
				...CHART_TOOLTIP_CONFIG,
				backgroundColor: themeColor$3("--ds-card-inner", "#FFFFFF"),
				borderColor: themeColor$3("--ds-border", "#E5E7EB"),
				textStyle: { fontSize: 12 },
				formatter: (params) => {
					let html = `<div style="font-weight:600;margin-bottom:6px;">${tips[params[0]?.dataIndex ?? 0] || params[0]?.axisValueLabel || ""}</div>`;
					for (const p of sortTooltipParams(Array.isArray(params) ? params : [params])) html += `<div style="display:flex;align-items:center;gap:6px;"><span style="display:inline-block;width:8px;height:8px;background:${p.color};border-radius:2px;"></span>${p.seriesName}<span style="margin-left:auto;font-weight:600;">${curCur.symbol}${Number(p.value).toFixed(4)} ${curCur.code}</span></div>`;
					return `<div style="padding:4px 2px;min-width:160px;">${html}</div>`;
				}
			};
		}
		if (id === "hit") {
			opts.series = [{
				name: "命中率",
				type: "line",
				data: series[0].data,
				areaStyle: {
					opacity: .12,
					color: series[0].color
				},
				lineStyle: { color: series[0].color },
				itemStyle: { color: series[0].color },
				smooth: true
			}];
			opts.yAxis = {
				max: 100,
				axisLabel: { formatter: (v) => v + "%" }
			};
		}
		if (id === "dur") {
			opts.yAxis = [{
				type: "value",
				name: "耗时 s",
				position: "left",
				axisLabel: {
					fontSize: 12,
					color: themeColor$3("--ds-text-3", "#9CA3AF")
				},
				splitLine: { lineStyle: { color: themeColor$3("--ds-card", "#F5F6F7") } }
			}, {
				type: "value",
				name: "速率 t/s",
				position: "right",
				axisLabel: {
					fontSize: 12,
					color: themeColor$3("--ds-text-3", "#9CA3AF")
				},
				splitLine: { show: false }
			}];
			opts.series = series.map((s) => ({
				name: s.name,
				type: "line",
				yAxisIndex: s.name.includes("速率") || s.name.toLowerCase().includes("rate") ? 1 : 0,
				data: s.data,
				smooth: true,
				symbolSize: 4,
				lineStyle: {
					color: s.color,
					width: 2
				},
				itemStyle: { color: s.color },
				areaStyle: s.name.includes("耗时") ? {
					opacity: .08,
					color: s.color
				} : void 0
			}));
		}
		c.setOption(opts, true);
		resizeChart(c, el, 320, 290);
		attachChartZoom({
			doc: getDoc$10(),
			chart: c,
			container: el,
			left: 40,
			right: 20,
			bottom: 2,
			enabled: labels.length > 1,
			rangeKey: "extra-" + id
		});
		setTimeout(() => {
			resizeChart(c, el, 320, 290);
		}, 60);
	} catch (e) {
		dropChart(id);
		try {
			el.innerHTML = "<div style=\"text-align:center;padding:20px;color:#DC2626;font-size:var(--aus-fs-sm);\">图表渲染失败</div>";
		} catch {}
		try {
			console.error("[Api-Usage] drawBarLine failed", id, e);
		} catch {}
	}
}
function initExtraCharts() {
	const doc = getDoc$10();
	for (const id of Object.keys(CHART_DEFS)) registerChartFullscreenPainter(`aus-chart-${id}`, () => renderOne$1(id, lastFiltered$1));
	for (const id of Object.keys(CHART_DEFS)) {
		if (!CHART_DEFS[id].hasX) continue;
		renderExtraY(id);
		renderExtraX(id);
	}
	for (const id of Object.keys(CHART_DEFS)) {
		if (!CHART_DEFS[id].hasX) continue;
		const yBtn = doc.getElementById(`aus-extra-y-btn-${id}`);
		const yDrop = doc.getElementById(`aus-extra-y-drop-${id}`);
		const xBtn = doc.getElementById(`aus-extra-x-btn-${id}`);
		const xDrop = doc.getElementById(`aus-extra-x-drop-${id}`);
		if (yBtn && yDrop) yBtn.onclick = () => {
			const willOpen = yDrop.style.display !== "block";
			yDrop.style.display = willOpen ? "block" : "none";
			if (willOpen) {
				if (xDrop) xDrop.style.display = "none";
				renderExtraY(id);
			}
		};
		if (xBtn && xDrop) xBtn.onclick = () => {
			const willOpen = xDrop.style.display !== "block";
			xDrop.style.display = willOpen ? "block" : "none";
			if (willOpen) {
				if (yDrop) yDrop.style.display = "none";
				renderExtraX(id);
			}
		};
	}
	const pieToggle = doc.getElementById("aus-pie-toggle");
	const pieToggleVal = doc.getElementById("aus-pie-toggle-val");
	if (pieToggle) {
		const paintPieToggle = () => {
			if (pieToggleVal) pieToggleVal.textContent = state$1.pie.pieMode === "token" ? "Token" : "次数";
		};
		paintPieToggle();
		pieToggle.onclick = () => {
			state$1.pie.pieMode = state$1.pie.pieMode === "token" ? "count" : "token";
			paintPieToggle();
			persistExtraPrefs("pie");
			renderOne$1("pie", lastFiltered$1);
		};
	}
	doc.addEventListener("click", (e) => {
		const t = e.target;
		for (const id of Object.keys(CHART_DEFS)) {
			if (!CHART_DEFS[id].hasX) continue;
			const yDrop = doc.getElementById(`aus-extra-y-drop-${id}`);
			const yBtn = doc.getElementById(`aus-extra-y-btn-${id}`);
			const xDrop = doc.getElementById(`aus-extra-x-drop-${id}`);
			const xBtn = doc.getElementById(`aus-extra-x-btn-${id}`);
			if (yDrop && yBtn && !t.closest(`#aus-extra-y-drop-${id}`) && !t.closest(`#aus-extra-y-btn-${id}`)) yDrop.style.display = "none";
			if (xDrop && xBtn && !t.closest(`#aus-extra-x-drop-${id}`) && !t.closest(`#aus-extra-x-btn-${id}`)) xDrop.style.display = "none";
		}
	});
}
function renderExtraY(id) {
	const doc = getDoc$10();
	const drop = doc.getElementById(`aus-extra-y-drop-${id}`);
	const label = doc.getElementById(`aus-extra-y-label-${id}`);
	if (!drop) return;
	const opts = CHART_DEFS[id].yOpts;
	const sel = state$1[id].y;
	if (label) label.textContent = sel.size ? `${sel.size} 项` : "选择";
	drop.innerHTML = opts.map((o) => {
		const checked = sel.has(o.key);
		return `<label style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;cursor:pointer;font-size:var(--aus-fs-sm);${checked ? "background:var(--ds-card);" : ""}"><input type="checkbox" data-y="${o.key}" data-chart="${id}" ${checked ? "checked" : ""} class="aus-checkbox" /><span style="display:inline-block;width:8px;height:8px;background:${o.color};border-radius:2px;"></span>${o.label}<span style="margin-left:auto;color:var(--ds-text-3);font-size:var(--aus-fs-sm);">${o.unit}</span></label>`;
	}).join("");
	drop.querySelectorAll("input[data-y]").forEach((el) => {
		el.onchange = () => {
			const k = el.getAttribute("data-y"), cid = el.getAttribute("data-chart");
			if (el.checked) state$1[cid].y.add(k);
			else if (state$1[cid].y.size > 1) state$1[cid].y.delete(k);
			else el.checked = true;
			persistExtraPrefs(cid);
			renderExtraY(cid);
			afterNextPaint(() => renderOne$1(cid, lastFiltered$1));
		};
	});
}
function renderExtraX(id) {
	const doc = getDoc$10();
	const drop = doc.getElementById(`aus-extra-x-drop-${id}`);
	const label = doc.getElementById(`aus-extra-x-label-${id}`);
	if (!drop) return;
	const options = id === "req" ? X_OPTIONS_WITHOUT_ROUND : X_OPTIONS;
	const cur = state$1[id].x;
	if (label) label.textContent = options.find((o) => o.key === cur)?.label || cur;
	drop.innerHTML = options.map((o) => {
		const active = o.key === cur;
		return `<div data-x="${o.key}" data-chart="${id}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active ? "background:var(--ds-card);font-weight:600;" : ""}">${o.label}</div>`;
	}).join("");
	drop.querySelectorAll("[data-x]").forEach((el) => {
		el.onclick = () => {
			const k = el.getAttribute("data-x"), cid = el.getAttribute("data-chart");
			state$1[cid].x = k;
			persistExtraPrefs(cid);
			closeDropdownThenPaint(drop, () => {
				renderExtraX(cid);
				renderOne$1(cid, lastFiltered$1);
			});
		};
	});
}
//#endregion
//#region src/ui/model-trends.ts
var MODEL_COLORS = [
	"#0BA25E",
	"#6366F1",
	"#FF6A00",
	"#10B981",
	"#F59E0B",
	"#8B5CF6",
	"#EF4444",
	"#06B6D4",
	"#84CC16",
	"#E11D48",
	"#0EA5E9",
	"#F97316",
	"#14B8A6",
	"#A855F7",
	"#EAB308",
	"#22C55E"
];
var state = {
	token: { x: "day" },
	req: { x: "day" }
};
function getDoc$9() {
	return window.parent?.document ?? document;
}
function themeColor$2(name, fallback) {
	try {
		const doc = getDoc$9();
		const el = doc.getElementById("aus-panel") || doc.documentElement;
		return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
	} catch {
		return fallback;
	}
}
function bucketKey(ts, x, idx) {
	if (x === "round") return `#${idx + 1}`;
	if (x === "hour") {
		const d = new Date(ts);
		return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:00`;
	}
	if (x === "day") return localDay(ts);
	if (x === "week") {
		const d = new Date(ts);
		const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
		const dayNum = tmp.getUTCDay() || 7;
		tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
		const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
		const weekNo = Math.ceil(((tmp - yearStart) / 864e5 + 1) / 7);
		return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
	}
	if (x === "month") {
		const d = new Date(ts);
		return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
	}
	return localDay(ts);
}
async function getEcharts() {
	const ec = await import("./core-fg_o3xmJ.js");
	const { LineChart } = await import("./charts-BstuNsfd.js");
	const { GridComponent, TooltipComponent, LegendComponent, DataZoomInsideComponent } = await import("./components-CpGqNjDG.js");
	const { CanvasRenderer } = await import("./renderers-DtxFY9_W.js");
	ec.use([
		LineChart,
		GridComponent,
		TooltipComponent,
		LegendComponent,
		DataZoomInsideComponent,
		CanvasRenderer
	]);
	return ec;
}
var charts = {};
var lastFiltered = [];
function renderModelTrends(filtered) {
	lastFiltered = filtered || [];
	renderOne("token", filtered);
	renderOne("req", filtered);
}
async function renderOne(id, filtered) {
	try {
		const doc = getDoc$9();
		const el = doc.getElementById(`aus-chart-model-${id}`);
		if (!el) return;
		const xKey = state[id].x;
		if (!filtered.length) {
			if (charts[id]) {
				try {
					detachChartZoom(charts[id]);
				} catch {}
				try {
					charts[id].dispose();
				} catch {}
			}
			charts[id] = null;
			el.innerHTML = "<div style=\"text-align:center;padding:40px;color:var(--ds-text-3);font-size:var(--aus-fs-sm);\">暂无数据</div>";
			return;
		}
		const modelSet = /* @__PURE__ */ new Set();
		for (const e of filtered) modelSet.add(e.model || "unknown");
		const models = Array.from(modelSet).sort();
		const colorMap = /* @__PURE__ */ new Map();
		models.forEach((m, i) => colorMap.set(m, MODEL_COLORS[i % MODEL_COLORS.length]));
		let labels = [];
		let seriesData = [];
		if (xKey === "round") {
			labels = filtered.map((_, i) => `#${i + 1}`);
			seriesData = models.map((m) => {
				const col = colorMap.get(m);
				return {
					name: m,
					data: filtered.map((e) => {
						if ((e.model || "unknown") !== m) return 0;
						return id === "token" ? e.total_tokens || 0 : 1;
					}),
					color: col
				};
			});
		} else {
			const buckets = /* @__PURE__ */ new Map();
			filtered.forEach((_, idx) => {
				const e = filtered[idx];
				const key = bucketKey(e.timestamp, xKey, idx);
				if (!buckets.has(key)) buckets.set(key, []);
				buckets.get(key).push(e);
			});
			const sortedKeys = Array.from(buckets.keys()).sort();
			labels = sortedKeys.map((k) => xKey === "day" ? k.slice(5).replace("-", "/") : xKey === "hour" ? k.slice(5) : k);
			seriesData = models.map((m) => {
				const col = colorMap.get(m);
				return {
					name: m,
					data: sortedKeys.map((key) => {
						const arr = buckets.get(key);
						let sum = 0;
						for (const e of arr) if ((e.model || "unknown") === m) sum += id === "token" ? e.total_tokens || 0 : 1;
						return sum;
					}),
					color: col
				};
			});
		}
		const w = el.clientWidth;
		const h = el.clientHeight;
		if (w === 0 || h === 0) {
			const statsView = doc.querySelector("[data-view=\"stats\"]");
			if (statsView ? statsView.style.display === "none" || statsView.offsetParent === null : false) return;
			const tries = renderOne._retryCount || 0;
			if (tries >= 20) {
				el.innerHTML = "<div style=\"text-align:center;padding:20px;color:var(--ds-text-3);font-size:var(--aus-fs-sm);\">图表容器未就绪</div>";
				return;
			}
			renderOne._retryCount = tries + 1;
			setTimeout(() => renderOne(id, filtered), 120);
			return;
		}
		renderOne._retryCount = 0;
		const ec = await getEcharts();
		let c = charts[id];
		if (!c || c.isDisposed?.()) {
			el.innerHTML = "";
			el.style.height = "250px";
			c = charts[id] = ec.init(el, void 0, chartBox(el, 320, 250));
			registerChartTooltipDismiss(c);
		}
		const cBorder = themeColor$2("--ds-border", "#E5E7EB");
		const cCard = themeColor$2("--ds-card", "#F5F6F7");
		const cText3 = themeColor$2("--ds-text-3", "#9CA3AF");
		const cCardInner = themeColor$2("--ds-card-inner", "#FFFFFF");
		const cText = themeColor$2("--ds-text", "#111827");
		const cw = w || 320;
		const maxLabels = Math.max(8, Math.floor(cw / (cw < 500 ? 42 : cw < 760 ? 56 : 68)));
		labels.length <= maxLabels || Math.ceil(labels.length / maxLabels) - 1;
		const savedZoom = getChartRange("trend-" + id);
		const legendTop = models.length > 4 ? 2 : 0;
		c.setOption({
			backgroundColor: "transparent",
			tooltip: {
				trigger: "axis",
				backgroundColor: cCardInner,
				borderColor: cBorder,
				borderWidth: 1,
				...CHART_TOOLTIP_CONFIG,
				textStyle: {
					color: cText,
					fontSize: 12
				},
				formatter: (params) => {
					if (!params?.length) return "";
					const idx = params[0].dataIndex;
					const label = labels[idx];
					let sum = 0;
					for (const p of params) sum += Number(p.value || 0);
					let html = `<div style="font-weight:600;margin-bottom:6px;">${esc$3(label)}<span style="margin-left:8px;color:var(--ds-text-2);font-weight:400;">合计 ${id === "token" ? formatToken(sum, tokenUnitOf(state$2.settings)) + " tokens" : sum + " 次"}</span></div>`;
					for (const p of params) {
						if (Number(p.value) === 0) continue;
						html += `<div style="display:flex;align-items:center;gap:6px;"><span style="display:inline-block;width:8px;height:8px;background:${p.color};border-radius:2px;"></span>${esc$3(p.seriesName)}<span style="margin-left:auto;font-weight:600;">${id === "token" ? formatToken(Number(p.value), tokenUnitOf(state$2.settings)) + " tokens" : p.value + " 次"}</span></div>`;
					}
					if (!params.some((p) => Number(p.value) > 0)) html += `<div style="color:var(--ds-text-3);font-size:var(--aus-fs-sm);">本${xKey === "day" ? "日" : xKey === "hour" ? "时段" : xKey === "week" ? "周" : xKey === "month" ? "月" : "轮次"}无数据</div>`;
					return `<div style="padding:4px 2px;min-width:180px;max-width:280px;">${html}</div>`;
				}
			},
			legend: {
				top: legendTop,
				type: "scroll",
				textStyle: {
					fontSize: 12,
					color: cText3
				},
				pageIconColor: cText3,
				pageTextStyle: { color: cText3 },
				itemWidth: 10,
				itemHeight: 6
			},
			grid: {
				left: 42,
				right: 16,
				top: 22 + (models.length > 4 ? 8 : 0),
				bottom: labels.length > 12 ? 62 : 46
			},
			dataZoom: labels.length > 1 ? [{
				type: "inside",
				xAxisIndex: 0,
				start: savedZoom?.start ?? 0,
				end: savedZoom?.end ?? 100,
				zoomOnMouseWheel: false,
				moveOnMouseMove: true,
				zoomLock: true
			}] : void 0,
			xAxis: {
				type: "category",
				data: labels,
				boundaryGap: false,
				axisLine: { lineStyle: { color: cBorder } },
				axisLabel: {
					color: cText3,
					fontSize: 12,
					interval: "auto",
					rotate: labels.length > 12 ? 30 : 0,
					hideOverlap: false
				}
			},
			yAxis: {
				type: "value",
				axisLabel: {
					color: cText3,
					fontSize: 12,
					formatter: (v) => id === "token" ? v >= 1e3 ? (v / 1e3).toFixed(0) + "k" : String(v) : String(v)
				},
				splitLine: { lineStyle: { color: cCard } }
			},
			series: seriesData.map((s) => ({
				name: s.name,
				type: "line",
				smooth: true,
				symbol: "none",
				lineStyle: {
					width: 1.5,
					color: s.color
				},
				itemStyle: { color: s.color },
				areaStyle: {
					color: s.color,
					opacity: .18
				},
				emphasis: { focus: "series" },
				data: s.data
			}))
		}, true);
		resizeChart(c, el, 320, 250);
		attachChartZoom({
			doc,
			chart: c,
			container: el,
			left: 42,
			right: 16,
			bottom: 2,
			enabled: labels.length > 1,
			rangeKey: "trend-" + id
		});
		setTimeout(() => {
			resizeChart(c, el, 320, 250);
		}, 60);
	} catch (e) {
		if (charts[id]) {
			try {
				detachChartZoom(charts[id]);
			} catch {}
			try {
				charts[id].dispose();
			} catch {}
			charts[id] = null;
		}
		try {
			const el2 = getDoc$9().getElementById(`aus-chart-model-${id}`);
			if (el2) el2.innerHTML = "<div style=\"text-align:center;padding:20px;color:#DC2626;font-size:var(--aus-fs-sm);\">图表加载失败</div>";
		} catch {}
		try {
			console.error("[Api-Usage] renderModelTrends failed", id, e);
		} catch {}
	}
}
function initModelTrends() {
	const doc = getDoc$9();
	for (const id of ["token", "req"]) registerChartFullscreenPainter(`aus-chart-model-${id}`, () => renderOne(id, lastFiltered));
	for (const id of ["token", "req"]) {
		const btn = doc.getElementById(`aus-modeltrends-x-btn-${id}`);
		const drop = doc.getElementById(`aus-modeltrends-x-drop-${id}`);
		if (btn && drop) btn.onclick = () => {
			drop.style.display = drop.style.display === "block" ? "none" : "block";
			if (drop.style.display === "block") renderXDrop(id);
		};
	}
	doc.addEventListener("click", (e) => {
		const t = e.target;
		for (const id of ["token", "req"]) {
			const btn = doc.getElementById(`aus-modeltrends-x-btn-${id}`);
			const drop = doc.getElementById(`aus-modeltrends-x-drop-${id}`);
			if (btn && drop && !t.closest(`#aus-modeltrends-x-btn-${id}`) && !t.closest(`#aus-modeltrends-x-drop-${id}`)) drop.style.display = "none";
		}
	});
}
function renderXDrop(id) {
	const doc = getDoc$9();
	const drop = doc.getElementById(`aus-modeltrends-x-drop-${id}`);
	const label = doc.getElementById(`aus-modeltrends-x-label-${id}`);
	if (!drop) return;
	const cur = state[id].x;
	if (label) label.textContent = X_OPTIONS.find((o) => o.key === cur)?.label || cur;
	drop.innerHTML = X_OPTIONS.map((o) => {
		const active = o.key === cur;
		return `<div data-x="${o.key}" data-trend="${id}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active ? "background:var(--ds-card);font-weight:600;" : ""}">${o.label}</div>`;
	}).join("");
	drop.querySelectorAll("[data-x]").forEach((el) => {
		el.onclick = () => {
			const k = el.getAttribute("data-x"), tid = el.getAttribute("data-trend");
			state[tid].x = k;
			closeDropdownThenPaint(drop, () => {
				renderXDrop(tid);
				renderOne(tid, lastFiltered);
			});
		};
	});
}
//#endregion
//#region src/ui/filter-prefs.ts
/**
* 统计页 / 历史记录页筛选状态的持久化（时间维度、请求类型、模型、对话、接入类型、API 密钥）。
*
* 为什么放 localStorage 而不是 settings：与 `chart-prefs.ts`、`aus_forecast_prefs_v1`
* 同一定位——纯展示偏好，不进导出、不参与 WebDAV 同步、不污染 `extensionSettings`。
* 读写全部包在 try/catch 内，宿主禁用存储或隐私模式时静默退化为内存态，
* 页面行为退回到「每次打开都是默认筛选」，不影响功能可用性。
*
* 只做「整段读、按分片合并写」：stats 与 history 各自一片，
* 这样改统计页筛选不会覆盖历史页已保存的筛选。
*/
var FILTER_PREFS_KEY = "aus_filter_prefs_v1";
var STATS_RANGE_KEYS = [
	"today",
	"yesterday",
	"7d",
	"30d",
	"month",
	"lastMonth",
	"custom",
	"all"
];
var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
var HISTORY_KEYS = [
	"requestType",
	"model",
	"chat",
	"endpoint",
	"credential"
];
/** 与 data/computed.ts#STATS_FILTER_ALL 同一哨兵值；「全部」是默认态，不必落盘 */
var FILTER_ALL = "__all__";
function isPlainObject(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function storage$3() {
	try {
		const store = globalThis.localStorage;
		return store && typeof store.getItem === "function" && typeof store.setItem === "function" ? store : null;
	} catch {
		return null;
	}
}
/** 时间维度白名单校验；非法值返回 undefined（调用方保留默认值） */
function normalizeRange(value) {
	return typeof value === "string" && STATS_RANGE_KEYS.includes(value) ? value : void 0;
}
/** 自定义日期校验：空串合法（未填写），非空必须 YYYY-MM-DD */
function normalizeDate(value) {
	if (typeof value !== "string") return void 0;
	if (value === "") return "";
	return DATE_RE.test(value) ? value : void 0;
}
function normalizeText(value) {
	return typeof value === "string" && value ? value : void 0;
}
/** 请求类型白名单校验：脏值直接丢弃，回落到「全部」 */
function normalizeRequestType(value) {
	if (typeof value !== "string" || !value || value === FILTER_ALL) return void 0;
	return REQUEST_TYPE_KEYS.includes(value) ? value : void 0;
}
function normalizeModels(value) {
	if (!Array.isArray(value)) return void 0;
	const out = [];
	for (const item of value) {
		if (typeof item !== "string" || !item) continue;
		if (!out.includes(item)) out.push(item);
	}
	return out;
}
function normalizeStatsPrefs(value) {
	const out = {};
	if (!isPlainObject(value)) return out;
	const range = normalizeRange(value.range);
	if (range) out.range = range;
	const start = normalizeDate(value.customStart);
	if (start !== void 0) out.customStart = start;
	const end = normalizeDate(value.customEnd);
	if (end !== void 0) out.customEnd = end;
	const models = normalizeModels(value.models);
	if (models) out.models = models;
	const chat = normalizeText(value.chat);
	if (chat) out.chat = chat;
	const endpoint = normalizeText(value.endpoint);
	if (endpoint) out.endpoint = endpoint;
	const credential = normalizeText(value.credential);
	if (credential) out.credential = credential;
	const requestType = normalizeRequestType(value.requestType);
	if (requestType) out.requestType = requestType;
	return out;
}
function normalizeHistoryPrefs(value) {
	const out = {};
	if (!isPlainObject(value)) return out;
	for (const key of HISTORY_KEYS) {
		const text = normalizeText(value[key]);
		if (text) out[key] = text;
	}
	return out;
}
/** 读取全部筛选偏好；损坏数据或不可用存储统一回退为空对象（调用方按默认值处理） */
function readFilterPrefs() {
	const store = storage$3();
	if (store) try {
		const raw = store.getItem(FILTER_PREFS_KEY);
		if (raw) {
			const parsed = JSON.parse(raw);
			if (isPlainObject(parsed)) return {
				stats: normalizeStatsPrefs(parsed.stats),
				history: normalizeHistoryPrefs(parsed.history)
			};
		}
	} catch {}
	return {
		stats: {},
		history: {}
	};
}
/** 按分片合并写入（只覆盖 patch 里出现的字段与分片，其余保持不变；内容无变化时跳过写入） */
function writeFilterPrefs(patch) {
	const store = storage$3();
	if (!store) return;
	try {
		const raw = store.getItem(FILTER_PREFS_KEY);
		const current = readFilterPrefs();
		const next = {
			stats: {
				...current.stats,
				...normalizeStatsPrefs(patch.stats)
			},
			history: {
				...current.history,
				...normalizeHistoryPrefs(patch.history)
			}
		};
		const serialized = JSON.stringify(next);
		if (raw === serialized) return;
		store.setItem(FILTER_PREFS_KEY, serialized);
	} catch {}
}
//#endregion
//#region src/ui/model-visibility.ts
/*!
* 模型显隐偏好（纯展示偏好，localStorage）。
*
* 与 `chat-visibility.ts` 同构：不进 `settings`、不参与导出与 WebDAV 同步，也不改变任何
* 统计口径——隐藏只是让某个模型不出现在某个展示位置，历史记录、统计合计、趋势预测、
* 能耗评分仍按全量历史计算。
*
* 两个互相独立的隐藏集合：
* - `hidden`：统计页「模型汇总」表格里不列出该模型；
* - `hiddenPickers`：统计页 / 历史页 / 趋势预测页的「模型」下拉里不列出该模型
*   （胶囊只是少一个可选项，已选中的模型仍照旧参与计算）。
*
* 存储形态：`{ hidden: string[], hiddenPickers: string[] }`，元素是「模型键」——
* `modelVisibilityKey` 对模型名做 trim，空值统一落 `UNKNOWN_MODEL_KEY`，与统计页模型
* 汇总里 `model || 'unknown'` 的分组口径一致，这样没有模型名的旧记录也能被单独隐藏。
* 旧版只有 `{ hidden }` 的数据照常读取，缺的集合视为空。
*
* 读写全部包 try/catch：宿主禁用存储或隐私模式下静默退化为内存态
* （本次会话有效，刷新后回到全部显示），不影响功能可用性。
*/
var MODEL_VISIBILITY_KEY = "aus_model_visibility_v1";
/** 模型名 → 存储键：trim 后为空统一落到 UNKNOWN_MODEL_KEY */
function modelVisibilityKey(model) {
	return (typeof model === "string" ? model.trim() : String(model ?? "").trim()) || "unknown";
}
/** 校验并去重：只保留非空字符串，非法输入一律丢弃 */
function normalizeHiddenModels(value) {
	if (!Array.isArray(value)) return [];
	const out = [];
	for (const item of value) {
		if (typeof item !== "string") continue;
		const key = item.trim();
		if (!key) continue;
		if (!out.includes(key)) out.push(key);
	}
	return out;
}
/** 校验整份偏好：缺字段、脏字段一律回落为空数组（兼容旧版只有 hidden 的数据） */
function normalizeModelPrefs(value) {
	const raw = value ?? {};
	return {
		hidden: normalizeHiddenModels(raw.hidden),
		hiddenPickers: normalizeHiddenModels(raw.hiddenPickers)
	};
}
function storage$2() {
	try {
		const store = globalThis.localStorage;
		if (!store || typeof store.getItem !== "function" || typeof store.setItem !== "function") return null;
		store.getItem(MODEL_VISIBILITY_KEY);
		return store;
	} catch {
		return null;
	}
}
/** 内存态兜底（localStorage 不可用时本次会话仍可切换） */
var memoryPrefs = null;
/** 读取整份偏好（每次返回新对象，调用方可安全修改） */
function readModelPrefs() {
	const store = storage$2();
	if (!store) return normalizeModelPrefs(memoryPrefs ?? {});
	try {
		const raw = store.getItem(MODEL_VISIBILITY_KEY);
		if (!raw) return {
			hidden: [],
			hiddenPickers: []
		};
		return normalizeModelPrefs(JSON.parse(raw));
	} catch {
		return {
			hidden: [],
			hiddenPickers: []
		};
	}
}
function writeModelPrefs(prefs) {
	const clean = normalizeModelPrefs(prefs);
	memoryPrefs = clean;
	const store = storage$2();
	if (!store) return;
	try {
		store.setItem(MODEL_VISIBILITY_KEY, JSON.stringify(clean));
	} catch {}
}
function listOf(prefs, target) {
	return target === "picker" ? prefs.hiddenPickers : prefs.hidden;
}
function writeList(target, keys) {
	const prefs = readModelPrefs();
	if (target === "picker") prefs.hiddenPickers = normalizeHiddenModels(keys);
	else prefs.hidden = normalizeHiddenModels(keys);
	writeModelPrefs(prefs);
}
/** 读取某个展示位置的隐藏键列表（只读副本） */
function readHiddenModelsFor(target) {
	return listOf(readModelPrefs(), target).slice();
}
/** 该模型在该位置是否被隐藏（入参是存储键） */
function isModelHiddenFor(target, key) {
	return listOf(readModelPrefs(), target).includes(key);
}
/** 设置某个模型键在某位置的显隐 */
function setModelHiddenFor(target, key, hidden) {
	if (!key) return;
	const current = readHiddenModelsFor(target);
	if (hidden === current.includes(key)) return;
	writeList(target, hidden ? current.concat(key) : current.filter((k) => k !== key));
}
/** 一次写入多个键的显隐（「全部隐藏 / 全部显示」用，避免逐条读写存储） */
function setAllModelsHiddenFor(target, keys, hidden) {
	const clean = normalizeHiddenModels(keys);
	const current = readHiddenModelsFor(target);
	if (hidden) {
		const merged = current.slice();
		for (const key of clean) if (!merged.includes(key)) merged.push(key);
		writeList(target, merged);
	} else {
		const drop = new Set(clean);
		writeList(target, current.filter((key) => !drop.has(key)));
	}
}
/** 清空某个展示位置的隐藏项（全部恢复显示） */
function clearHiddenModelsFor(target) {
	writeList(target, []);
}
/** 某个展示位置的隐藏条目数（可能包含已不存在的模型键，故仅用于徽标提示） */
function hiddenModelCountFor(target) {
	return readHiddenModelsFor(target).length;
}
function filterByHidden(rows, hidden, keyOf) {
	if (!hidden.length) return rows.slice();
	const set = new Set(hidden);
	return rows.filter((row) => !set.has(keyOf(row)));
}
/** 行 → 模型键的默认取值：认 `model` 字段，字符串行直接当模型名 */
function defaultModelKey(row) {
	return modelVisibilityKey(row && typeof row === "object" && "model" in row ? row.model : row);
}
/**
* 过滤出应当出现在统计页「模型汇总」表里的行（纯函数，按入参顺序、不改变排序）。
* 传 keyOf 便于测试与复用；默认按行的 `model` 字段取键（汇总行是 `m`，调用方自行传）。
*/
function filterVisibleModelRows(rows, keyOf = defaultModelKey) {
	return filterByHidden(rows, readHiddenModelsFor("table"), keyOf);
}
/**
* 过滤出应当出现在各页「模型」下拉里的选项（纯函数，按入参顺序）。
* 默认按选项的 `model` 字段取键；统计页下拉传的是字符串数组，历史页选项传 `(o) => o.id`。
*/
function filterModelPickerRows(rows, keyOf = defaultModelKey) {
	return filterByHidden(rows, readHiddenModelsFor("picker"), keyOf);
}
//#endregion
//#region src/ui/request-type-filter.ts
var REQUEST_TYPE_OPTIONS = [
	{
		id: "conversation",
		label: "对话",
		title: "酒馆主流程或未识别来源发起的请求（含其中的中断与估算）"
	},
	{
		id: "extension",
		label: "扩展",
		title: "第三方扩展自己直连生成的请求"
	},
	{
		id: "script",
		label: "脚本",
		title: "酒馆助手等 iframe 脚本发起的请求"
	},
	{
		id: "interrupted",
		label: "中断",
		title: "生成被中断（用户停止或上游断开）的记录"
	},
	{
		id: "estimated",
		label: "估算",
		title: "用量由本地估算补记的记录"
	},
	{
		id: "agent",
		label: "Agent",
		title: "TauriTavern 的 Agent 运行发起的记录"
	}
];
var BY_ID = new Map(REQUEST_TYPE_OPTIONS.map((option) => [option.id, option]));
function requestTypeLabel(id) {
	if (!id || id === "__all__") return "全部";
	return BY_ID.get(id)?.label || "全部";
}
function requestTypeTitle(id) {
	if (!id || id === "__all__") return "按请求类型筛选";
	return BY_ID.get(id)?.title || "按请求类型筛选";
}
//#endregion
//#region src/ui/stats-range-limit.ts
/**
* 统计页时间维度的记录数上限（单一来源）。
*
* 「全部」始终可选：历史超过上限时只取最近 STATS_RANGE_ALL_LIMIT 条去画图表，
* 避免把整份历史一次性塞进 17 项 Y × 5 维度；顶部汇总、四小块和模型汇总表
* 仍使用筛选后的全量记录。自定义范围超过上限仍拒绝应用并提示；
* 预设范围（今天 / 昨天 / 近 7 天 / 近 30 天 / 本月 / 上月）天然有界，不设限制。
*/
var STATS_RANGE_ALL_LIMIT = 1e3;
var STATS_RANGE_CUSTOM_LIMIT = 3e3;
/** 与 filterStatsHistory 同口径：按本地日比较闭区间 [start, end] */
function countEntriesInDayRange(entries, start, end) {
	const from = start || "";
	const to = end || "";
	let count = 0;
	for (const entry of entries || []) {
		if (!entry) continue;
		const day = localDay(Number(entry.timestamp) || 0);
		if (from && day < from) continue;
		if (to && day > to) continue;
		count += 1;
	}
	return count;
}
/**
* 「全部」实际参与统计的数据集：按 timestamp 取最近 limit 条（默认 1000）。
* 输入通常已经由仓库按时间倒序维护，先做一次 O(n) 有序检查，避免每次排序；
* 乱序输入也保证选中真正最近的记录，且不修改调用方数组。
*/
function latestEntriesForAllRange(entries, limit = STATS_RANGE_ALL_LIMIT) {
	const max = Math.max(0, Math.floor(Number(limit) || 0));
	if (!max) return [];
	const list = [];
	let ordered = true;
	let previous = null;
	for (const entry of Array.isArray(entries) ? entries : []) {
		if (!entry) continue;
		const timestamp = Number(entry.timestamp) || 0;
		if (previous !== null && timestamp > previous) ordered = false;
		previous = timestamp;
		list.push(entry);
	}
	if (list.length <= max) return list;
	if (ordered) return list.slice(0, max);
	list.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
	return list.slice(0, max);
}
/**
* 按用途拆分统计页所需数据：1000 条上限只约束图表，其余统计与表格保留全量。
* 非「全部」范围不截断，summary 与 chart 共用同一份筛选结果。
*/
function buildStatsRangeDatasets(history, allRange, filter, limit = STATS_RANGE_ALL_LIMIT) {
	const entries = Array.isArray(history) ? history : [];
	const summary = filter(entries);
	return {
		summary,
		chart: allRange ? filter(latestEntriesForAllRange(entries, limit)) : summary
	};
}
/** 自定义范围是否被拒绝：范围内条数超过上限 */
function customRangeBlocked(count) {
	return Number(count) > STATS_RANGE_CUSTOM_LIMIT;
}
//#endregion
//#region src/ui/stats-view.ts
var DEFAULT_RANGE = "30d";
var currentRange = DEFAULT_RANGE;
var customStart = "";
var customEnd = "";
var selectedModels = [];
var selectedChat = STATS_FILTER_ALL;
var selectedEndpoint = STATS_FILTER_ALL;
var selectedCredential = STATS_FILTER_ALL;
var selectedRequestType = STATS_FILTER_ALL;
var lastStatsHistory = [];
var restoredStatsPrefs = readFilterPrefs().stats;
if (restoredStatsPrefs.range) currentRange = restoredStatsPrefs.range;
if (typeof restoredStatsPrefs.customStart === "string") customStart = restoredStatsPrefs.customStart;
if (typeof restoredStatsPrefs.customEnd === "string") customEnd = restoredStatsPrefs.customEnd;
if (restoredStatsPrefs.models) selectedModels = restoredStatsPrefs.models.slice();
if (restoredStatsPrefs.chat) selectedChat = restoredStatsPrefs.chat;
if (restoredStatsPrefs.endpoint) selectedEndpoint = restoredStatsPrefs.endpoint;
if (restoredStatsPrefs.credential) selectedCredential = restoredStatsPrefs.credential;
if (restoredStatsPrefs.requestType) selectedRequestType = restoredStatsPrefs.requestType;
function persistStatsFilters() {
	writeFilterPrefs({ stats: {
		range: currentRange,
		customStart,
		customEnd,
		models: selectedModels.slice(),
		chat: selectedChat,
		endpoint: selectedEndpoint,
		credential: selectedCredential,
		requestType: selectedRequestType
	} });
}
function resetStatsFilters() {
	const doc = getDoc$8();
	currentRange = DEFAULT_RANGE;
	customStart = "";
	customEnd = "";
	selectedModels = [];
	selectedChat = STATS_FILTER_ALL;
	selectedEndpoint = STATS_FILTER_ALL;
	selectedCredential = STATS_FILTER_ALL;
	selectedRequestType = STATS_FILTER_ALL;
	[
		"aus-range-dropdown",
		"aus-model-dropdown",
		"aus-chat-dropdown",
		"aus-endpoint-dropdown",
		"aus-credential-dropdown",
		"aus-type-dropdown"
	].forEach((id) => {
		const el = doc.getElementById(id);
		if (el) el.style.display = "none";
	});
	updatePickerLabel();
	renderStatsView();
}
var summarySort = {
	key: null,
	dir: "desc"
};
var lastSummaryFiltered = null;
function updateSummarySortHeader() {
	paintSortHeader(getDoc$8(), "aus-model-summary", summarySort);
}
function bindSummarySort() {
	bindSortableHeaders(getDoc$8(), "aus-model-summary", summarySort, () => {
		if (lastSummaryFiltered) renderModelSummary(lastSummaryFiltered);
	});
}
function getDoc$8() {
	return window.parent?.document ?? document;
}
function themeColor$1(name, fallback) {
	try {
		const doc = getDoc$8();
		const el = doc.getElementById("aus-panel") || doc.documentElement;
		return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
	} catch {
		return fallback;
	}
}
function getRangeDates() {
	const today = localDay(Date.now());
	const d = /* @__PURE__ */ new Date(today + "T00:00:00");
	const fmt = (x) => localDay(x.getTime());
	switch (currentRange) {
		case "today": return {
			start: today,
			end: today
		};
		case "yesterday": {
			const y = new Date(d);
			y.setDate(y.getDate() - 1);
			const s = fmt(y);
			return {
				start: s,
				end: s
			};
		}
		case "7d": {
			const s = new Date(d);
			s.setDate(s.getDate() - 6);
			return {
				start: fmt(s),
				end: today
			};
		}
		case "30d": {
			const s = new Date(d);
			s.setDate(s.getDate() - 29);
			return {
				start: fmt(s),
				end: today
			};
		}
		case "month": return {
			start: fmt(new Date(d.getFullYear(), d.getMonth(), 1)),
			end: today
		};
		case "lastMonth": {
			const s = new Date(d.getFullYear(), d.getMonth() - 1, 1);
			const e = new Date(d.getFullYear(), d.getMonth(), 0);
			return {
				start: fmt(s),
				end: fmt(e)
			};
		}
		case "custom": return {
			start: customStart || today,
			end: customEnd || today
		};
		case "all": return {
			start: "2020-01-01",
			end: today
		};
	}
	return {
		start: today,
		end: today
	};
}
function getRecordedModels(history) {
	const set = /* @__PURE__ */ new Set();
	for (const h of history || []) if (h?.model) set.add(h.model);
	return Array.from(set).sort();
}
function getRecordedChatsFrom(list) {
	const map = /* @__PURE__ */ new Map();
	for (const h of list || []) {
		const cid = h.chatId ?? null;
		const cname = h.chatName ?? null;
		const key = cid ?? "__null__";
		const timestamp = Number(h?.timestamp) || 0;
		if (!map.has(key)) map.set(key, {
			chatId: cid,
			chatName: cname,
			lastSeen: timestamp,
			count: 1
		});
		else {
			const current = map.get(key);
			current.count += 1;
			if (timestamp >= current.lastSeen && cname) current.chatName = cname;
			if (timestamp > current.lastSeen) current.lastSeen = timestamp;
		}
	}
	return Array.from(map.values()).sort((a, b) => b.lastSeen - a.lastSeen).map((v) => {
		let display = v.chatName || "";
		if (!display) {
			if (v.chatId) display = v.chatId.length > 18 ? v.chatId.slice(0, 8) + "…" + v.chatId.slice(-4) : v.chatId;
			else display = "未分组/旧数据";
		}
		return {
			chatId: v.chatId,
			chatName: v.chatName,
			displayName: display,
			count: v.count
		};
	});
}
function currentStatsFilter() {
	const { start, end } = getRangeDates();
	return {
		start,
		end,
		model: selectedModels.length ? selectedModels : STATS_FILTER_ALL,
		chat: selectedChat,
		endpoint: selectedEndpoint,
		credential: selectedCredential,
		requestType: selectedRequestType
	};
}
function updateRangeHighlight() {
	const doc = getDoc$8();
	doc.querySelectorAll("[data-range]").forEach((el) => {
		if (el.getAttribute("data-range") === currentRange) {
			el.style.background = "var(--ds-card)";
			el.style.fontWeight = "600";
		} else {
			el.style.background = "";
			el.style.fontWeight = "";
		}
	});
	const calWrap = doc.getElementById("aus-date-calendar");
	if (calWrap) calWrap.style.display = currentRange === "custom" ? "block" : "none";
	const rangeDrop = doc.getElementById("aus-range-dropdown");
	if (rangeDrop) rangeDrop.classList.toggle("aus-range-custom", currentRange === "custom");
}
/** 「全部」始终可选；记录超过上限时只用 title 说明图表最多展示最近多少条。 */
function paintRangeOptions(history) {
	const el = getDoc$8().querySelector("#aus-range-dropdown [data-range=\"all\"]");
	if (!el) return;
	const total = (history || lastStatsHistory || []).length;
	el.title = total > 1e3 ? `共 ${total} 条记录，图表最多展示最近 ${STATS_RANGE_ALL_LIMIT} 条` : "";
}
function renderCalendar() {
	const doc = getDoc$8();
	const cal = doc.getElementById("aus-date-calendar");
	if (!cal) return;
	updateRangeHighlight();
	if (currentRange !== "custom") return;
	const todayStr = localDay(Date.now());
	if (!customStart) customStart = todayStr;
	if (!customEnd) customEnd = todayStr;
	const initialCount = lastStatsHistory.length ? countEntriesInDayRange(lastStatsHistory, customStart, customEnd) : 0;
	cal.innerHTML = `<div class="aus-range-calendar-body">
    <div><div class="aus-range-caption">开始日期</div><input type="date" id="aus-custom-start" class="aus-range-date" value="${customStart}" max="${todayStr}"></div>
    <div><div class="aus-range-caption">结束日期</div><input type="date" id="aus-custom-end" class="aus-range-date" value="${customEnd}" max="${todayStr}"></div>
    <button id="aus-custom-apply" class="aus-range-apply">应用</button>
    <div id="aus-custom-hint" class="aus-range-hint">范围内 ${initialCount} 条记录</div>
  </div>`;
	const startEl = doc.getElementById("aus-custom-start");
	const endEl = doc.getElementById("aus-custom-end");
	const applyBtn = doc.getElementById("aus-custom-apply");
	const apply = async () => {
		let start = startEl ? startEl.value || todayStr : todayStr;
		let end = endEl ? endEl.value || todayStr : todayStr;
		if (start > end) {
			const t = start;
			start = end;
			end = t;
			if (startEl) startEl.value = start;
			if (endEl) endEl.value = end;
		}
		const count = countEntriesInDayRange(lastStatsHistory.length ? lastStatsHistory : await getHistoryForStats(), start, end);
		const hint = doc.getElementById("aus-custom-hint");
		if (customRangeBlocked(count)) {
			if (hint) {
				hint.textContent = `该范围共 ${count} 条记录，超过 ${STATS_RANGE_CUSTOM_LIMIT} 条上限，请缩小范围`;
				hint.style.color = "var(--ds-red)";
			}
			toast("warning", `该日期范围共 ${count} 条记录，超过 ${STATS_RANGE_CUSTOM_LIMIT} 条上限，请缩小日期范围`);
			return;
		}
		customStart = start;
		customEnd = end;
		if (hint) {
			hint.textContent = `范围内 ${count} 条记录`;
			hint.style.color = "var(--ds-text-2)";
		}
		updatePickerLabel();
		updateRangeHighlight();
		renderStatsView();
	};
	if (startEl) startEl.onchange = () => {
		apply();
	};
	if (endEl) endEl.onchange = () => {
		apply();
	};
	if (applyBtn) applyBtn.onclick = () => {
		apply();
	};
}
function updatePickerLabel() {
	const label = getDoc$8().getElementById("aus-range-label");
	if (!label) return;
	const map = {
		all: "全部",
		today: "今天",
		yesterday: "昨天",
		"7d": "近 7 天",
		"30d": "近 30 天",
		month: "本月",
		lastMonth: "上月",
		custom: "自定义"
	};
	if (currentRange === "custom" && customStart && customEnd) label.textContent = customStart === customEnd ? customStart : `${customStart} ~ ${customEnd}`;
	else label.textContent = map[currentRange] || "近 30 天";
	updateRangeHighlight();
}
function renderModelPicker(modelsHist) {
	const doc = getDoc$8();
	const dropdown = doc.getElementById("aus-model-dropdown");
	const label = doc.getElementById("aus-model-label");
	if (!dropdown || !label) return;
	const models = getRecordedModels(modelsHist);
	const validModels = new Set(models);
	selectedModels = selectedModels.filter((model) => validModels.has(model));
	const visibleModels = filterModelPickerRows(models);
	const allSelected = selectedModels.length === 0;
	label.textContent = allSelected ? "全部" : selectedModels.length === 1 ? selectedModels[0] : `已选 ${selectedModels.length} 项`;
	label.title = allSelected ? "全部模型" : selectedModels.join("、");
	let html = `<label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${allSelected ? "background:var(--ds-card);font-weight:600;" : ""}"><input type="checkbox" data-model-all ${allSelected ? "checked" : ""} class="aus-checkbox" /><span>全部模型</span></label>`;
	for (const m of visibleModels) {
		const checked = selectedModels.includes(m);
		html += `<label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${checked ? "background:var(--ds-card);font-weight:600;" : ""}"><input type="checkbox" data-model="${esc$3(m)}" ${checked ? "checked" : ""} class="aus-checkbox" /><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc$3(m)}</span></label>`;
	}
	if (!visibleModels.length) html += "<div style=\"padding:8px 10px;color:var(--ds-text-3);font-size:var(--aus-fs-base);\">" + (models.length ? "模型已全部隐藏（可在「模型展示管理」中恢复）" : "暂无模型") + "</div>";
	const keepScroll = isDropOpen(dropdown);
	const dropdownScrollTop = keepScroll ? dropdown.scrollTop : 0;
	dropdown.innerHTML = html;
	if (keepScroll) dropdown.scrollTop = dropdownScrollTop;
	const allInput = dropdown.querySelector("[data-model-all]");
	if (allInput) allInput.onchange = () => {
		selectedModels = [];
		renderModelPicker(lastStatsHistory);
		afterNextPaint(() => {
			renderStatsView();
		});
	};
	dropdown.querySelectorAll("input[data-model]").forEach((el) => {
		el.onchange = () => {
			const model = el.getAttribute("data-model") || "";
			if (!model) return;
			if (el.checked) {
				if (!selectedModels.includes(model)) selectedModels.push(model);
			} else selectedModels = selectedModels.filter((item) => item !== model);
			renderModelPicker(lastStatsHistory);
			afterNextPaint(() => {
				renderStatsView();
			});
		};
	});
}
function renderChatPicker(chatHist) {
	const doc = getDoc$8();
	const dropdown = doc.getElementById("aus-chat-dropdown");
	const label = doc.getElementById("aus-chat-label");
	if (!dropdown || !label) return;
	const fullList = chatHist ? getRecordedChatsFrom(chatHist) : getRecordedChatsFrom(getSelectedSave()?.history || []);
	const list = filterPickerRows(fullList);
	const currentChatId = getCurrentChatIdForStore();
	const isCurrentChat = selectedChat === STATS_FILTER_CURRENT_CHAT;
	const currentOption = currentChatId ? fullList.find((c) => c.chatId === currentChatId) : void 0;
	const find = fullList.find((c) => (c.chatId ?? "__null__") === selectedChat);
	label.textContent = selectedChat === "__all__" ? "全部" : isCurrentChat ? "当前对话" : find?.displayName || selectedChat;
	label.title = isCurrentChat ? currentChatId || "当前没有打开的对话" : find?.chatId || find?.displayName || "";
	let html = `<div data-chat="${STATS_FILTER_ALL}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${selectedChat === "__all__" ? "background:var(--ds-card);font-weight:600;" : ""}">全部</div>`;
	html += `<div data-chat="${STATS_FILTER_CURRENT_CHAT}" title="${esc$3(currentChatId ? `按当前对话筛选：${currentOption?.displayName || currentChatId}` : "当前没有打开的对话")}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${isCurrentChat ? "background:var(--ds-card);font-weight:600;" : ""}">当前对话</div>`;
	for (const c of list) {
		const key = c.chatId ?? "__null__";
		const active = key === selectedChat ? "background:var(--ds-card);font-weight:600;" : "";
		html += `<div data-chat="${esc$3(key)}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active}" title="${esc$3(c.chatId || "")}">${esc$3(c.displayName)}</div>`;
	}
	if (!list.length) html += "<div style=\"padding:8px 10px;color:var(--ds-text-3);font-size:var(--aus-fs-base);\">" + (fullList.length ? "对话已全部隐藏（可在「对话展示管理」中恢复）" : "暂无对话") + "</div>";
	dropdown.innerHTML = html;
	dropdown.querySelectorAll("[data-chat]").forEach((el) => {
		el.onclick = () => {
			selectedChat = el.getAttribute("data-chat") || "__all__";
			closeDropdownThenPaint(dropdown, () => {
				renderChatPicker(chatHist);
				renderStatsView();
			});
		};
	});
}
function renderEndpointPicker(history) {
	const doc = getDoc$8();
	const dropdown = doc.getElementById("aus-endpoint-dropdown");
	const label = doc.getElementById("aus-endpoint-label");
	if (!dropdown || !label) return;
	const options = getEndpointFilterOptions(history || []);
	const current = options.find((option) => option.id === selectedEndpoint);
	label.textContent = selectedEndpoint === "__all__" ? "全部" : selectedEndpoint === "__unknown__" ? "未记录接入" : current?.label || selectedEndpoint;
	label.title = label.textContent;
	const optionHtml = (id, text, title) => {
		const active = id === selectedEndpoint ? "background:var(--ds-card);font-weight:600;" : "";
		return `<div data-endpoint="${esc$3(id)}" title="${esc$3(title)}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active}">${esc$3(text)}</div>`;
	};
	let html = optionHtml(STATS_FILTER_ALL, "全部", "全部");
	for (const option of options) html += optionHtml(option.id, option.label, option.label);
	if (!options.length) html += "<div style=\"padding:8px 10px;color:var(--ds-text-3);font-size:var(--aus-fs-base);\">暂无接入记录</div>";
	dropdown.innerHTML = html;
	dropdown.querySelectorAll("[data-endpoint]").forEach((el) => {
		el.onclick = () => {
			selectedEndpoint = el.getAttribute("data-endpoint") || "__all__";
			selectedCredential = STATS_FILTER_ALL;
			closeDropdownThenPaint(dropdown, () => renderStatsView());
		};
	});
}
function renderCredentialPicker$1(history, endpoint = selectedEndpoint) {
	const doc = getDoc$8();
	const dropdown = doc.getElementById("aus-credential-dropdown");
	const label = doc.getElementById("aus-credential-label");
	if (!dropdown || !label) return;
	const options = getCredentialFilterOptions(history || [], endpoint);
	const current = options.find((option) => option.id === selectedCredential);
	label.textContent = selectedCredential === "__all__" ? "全部" : selectedCredential === "__unknown__" ? "未识别密钥" : current?.label || selectedCredential;
	label.title = label.textContent;
	const optionHtml = (id, text, title) => {
		const active = id === selectedCredential ? "background:var(--ds-card);font-weight:600;" : "";
		return `<div data-credential="${esc$3(id)}" title="${esc$3(title)}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active}">${esc$3(text)}</div>`;
	};
	let html = optionHtml(STATS_FILTER_ALL, "全部", "全部");
	for (const option of options) html += optionHtml(option.id, option.label, option.label);
	if (!options.length) html += "<div style=\"padding:8px 10px;color:var(--ds-text-3);font-size:var(--aus-fs-base);\">暂无密钥记录</div>";
	dropdown.innerHTML = html;
	dropdown.querySelectorAll("[data-credential]").forEach((el) => {
		el.onclick = () => {
			selectedCredential = el.getAttribute("data-credential") || "__all__";
			closeDropdownThenPaint(dropdown, () => renderStatsView());
		};
	});
}
function renderTypePicker() {
	const doc = getDoc$8();
	const dropdown = doc.getElementById("aus-type-dropdown");
	const label = doc.getElementById("aus-type-label");
	if (!dropdown || !label) return;
	label.textContent = requestTypeLabel(selectedRequestType);
	label.title = requestTypeTitle(selectedRequestType);
	const optionHtml = (id, text, title) => {
		const active = id === selectedRequestType ? "background:var(--ds-card);font-weight:600;" : "";
		return `<div data-request-type="${esc$3(id)}" title="${esc$3(title)}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active}">${esc$3(text)}</div>`;
	};
	let html = optionHtml(STATS_FILTER_ALL, "全部", "按请求类型筛选");
	for (const option of REQUEST_TYPE_OPTIONS) html += optionHtml(option.id, option.label, option.title);
	dropdown.innerHTML = html;
	dropdown.querySelectorAll("[data-request-type]").forEach((el) => {
		el.onclick = () => {
			selectedRequestType = el.getAttribute("data-request-type") || "__all__";
			closeDropdownThenPaint(dropdown, () => renderStatsView());
		};
	});
}
function positionFilterDropdown(btn, dropdown) {
	try {
		const panel = getDoc$8().getElementById("aus-panel");
		if (!panel) return;
		const panelRect = panel.getBoundingClientRect();
		const btnRect = btn.getBoundingClientRect();
		const available = Math.max(160, panelRect.width - 16);
		dropdown.style.maxWidth = `${available}px`;
		dropdown.style.boxSizing = "border-box";
		const width = Math.min(dropdown.offsetWidth || 220, available);
		const buttonLeft = btnRect.left - panelRect.left;
		const desiredLeft = Math.max(8, Math.min(buttonLeft, panelRect.width - width - 8));
		dropdown.style.left = `${desiredLeft - buttonLeft}px`;
		dropdown.style.right = "auto";
	} catch {}
}
/** 下拉是否展开：只认 DOM 的 inline display（range 用 flex，其余用 block），不另存模块变量。 */
function isDropOpen(drop) {
	if (!drop) return false;
	const display = drop.style.display;
	return display === "block" || display === "flex";
}
function closeFilterDropdowns(except) {
	const doc = getDoc$8();
	if (except !== "range") {
		const el = doc.getElementById("aus-range-dropdown");
		if (el) el.style.display = "none";
	}
	if (except !== "model") {
		const el = doc.getElementById("aus-model-dropdown");
		if (el) el.style.display = "none";
	}
	if (except !== "chat") {
		const el = doc.getElementById("aus-chat-dropdown");
		if (el) el.style.display = "none";
	}
	if (except !== "endpoint") {
		const el = doc.getElementById("aus-endpoint-dropdown");
		if (el) el.style.display = "none";
	}
	if (except !== "credential") {
		const el = doc.getElementById("aus-credential-dropdown");
		if (el) el.style.display = "none";
	}
	if (except !== "type") {
		const el = doc.getElementById("aus-type-dropdown");
		if (el) el.style.display = "none";
	}
}
function bindPicker() {
	const doc = getDoc$8();
	const btn = doc.getElementById("aus-range-btn");
	const dropdown = doc.getElementById("aus-range-dropdown");
	if (btn && dropdown) {
		btn.onclick = () => {
			const willOpen = !isDropOpen(dropdown);
			closeFilterDropdowns("range");
			dropdown.style.display = willOpen ? "flex" : "none";
			if (willOpen) {
				renderCalendar();
				positionFilterDropdown(btn, dropdown);
			}
		};
		doc.querySelectorAll("[data-range]").forEach((el) => {
			el.onclick = () => {
				const r = el.getAttribute("data-range");
				currentRange = r;
				if (r !== "custom") {
					customStart = "";
					customEnd = "";
					updatePickerLabel();
					closeDropdownThenPaint(dropdown, () => renderStatsView());
					return;
				}
				renderCalendar();
				updatePickerLabel();
				positionFilterDropdown(btn, dropdown);
				afterNextPaint(() => {
					renderStatsView();
				});
			};
		});
	}
	const mBtn = doc.getElementById("aus-model-btn");
	const mDropdown = doc.getElementById("aus-model-dropdown");
	if (mBtn && mDropdown) mBtn.onclick = () => {
		const willOpen = !isDropOpen(mDropdown);
		closeFilterDropdowns("model");
		mDropdown.style.display = willOpen ? "block" : "none";
		if (willOpen) {
			renderModelPicker(lastStatsHistory);
			positionFilterDropdown(mBtn, mDropdown);
		}
	};
	const cBtn = doc.getElementById("aus-chat-btn");
	const cDropdown = doc.getElementById("aus-chat-dropdown");
	if (cBtn && cDropdown) cBtn.onclick = () => {
		const willOpen = !isDropOpen(cDropdown);
		closeFilterDropdowns("chat");
		cDropdown.style.display = willOpen ? "block" : "none";
		if (willOpen) (async () => {
			try {
				renderChatPicker(await getHistoryForStats());
			} catch {
				renderChatPicker();
			}
			positionFilterDropdown(cBtn, cDropdown);
		})();
	};
	const eBtn = doc.getElementById("aus-endpoint-btn");
	const eDropdown = doc.getElementById("aus-endpoint-dropdown");
	if (eBtn && eDropdown) eBtn.onclick = () => {
		const willOpen = !isDropOpen(eDropdown);
		closeFilterDropdowns("endpoint");
		eDropdown.style.display = willOpen ? "block" : "none";
		if (willOpen) {
			renderEndpointPicker(lastStatsHistory);
			positionFilterDropdown(eBtn, eDropdown);
		}
	};
	const kBtn = doc.getElementById("aus-credential-btn");
	const kDropdown = doc.getElementById("aus-credential-dropdown");
	if (kBtn && kDropdown) kBtn.onclick = () => {
		const willOpen = !isDropOpen(kDropdown);
		closeFilterDropdowns("credential");
		kDropdown.style.display = willOpen ? "block" : "none";
		if (willOpen) {
			renderCredentialPicker$1(lastStatsHistory);
			positionFilterDropdown(kBtn, kDropdown);
		}
	};
	const tBtn = doc.getElementById("aus-type-btn");
	const tDropdown = doc.getElementById("aus-type-dropdown");
	if (tBtn && tDropdown) tBtn.onclick = () => {
		const willOpen = !isDropOpen(tDropdown);
		closeFilterDropdowns("type");
		tDropdown.style.display = willOpen ? "block" : "none";
		if (willOpen) {
			renderTypePicker();
			positionFilterDropdown(tBtn, tDropdown);
		}
	};
	const statsResetBtn = doc.getElementById("aus-stats-filter-reset");
	if (statsResetBtn) statsResetBtn.onclick = () => {
		resetStatsFilters();
	};
	const dropPairs = [
		["aus-range-dropdown", "aus-range-btn"],
		["aus-model-dropdown", "aus-model-btn"],
		["aus-chat-dropdown", "aus-chat-btn"],
		["aus-endpoint-dropdown", "aus-endpoint-btn"],
		["aus-credential-dropdown", "aus-credential-btn"],
		["aus-type-dropdown", "aus-type-btn"]
	];
	doc.addEventListener("click", (e) => {
		const t = e.target;
		for (const [dropId, btnId] of dropPairs) {
			const d = doc.getElementById(dropId);
			if (!isDropOpen(d)) continue;
			if (t.closest("#" + dropId) || t.closest("#" + btnId)) continue;
			d.style.display = "none";
		}
	});
}
function renderChartSelectors() {
	const doc = getDoc$8();
	const yBtn = doc.getElementById("aus-chart-y-btn");
	const xBtn = doc.getElementById("aus-chart-x-btn");
	const yDrop = doc.getElementById("aus-chart-y-dropdown");
	const xDrop = doc.getElementById("aus-chart-x-dropdown");
	const yLabel = doc.getElementById("aus-chart-y-label");
	const xLabel = doc.getElementById("aus-chart-x-label");
	if (!yBtn || !xBtn || !yDrop || !xDrop) return;
	const ySel = getYSelected();
	if (yLabel) yLabel.textContent = ySel.length ? `${ySel.length} 项` : "选择";
	let yHtml = "";
	for (const group of Y_GROUPS) {
		const opts = Y_OPTIONS.filter((o) => o.group === group.key);
		if (!opts.length) continue;
		yHtml += `<div style="padding:6px 8px 2px;font-size:var(--aus-fs-xs);color:var(--ds-text-3);font-weight:600;">${group.label}</div>`;
		for (const opt of opts) {
			const checked = ySel.includes(opt.key);
			yHtml += `<label style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;cursor:pointer;font-size:var(--aus-fs-sm);${checked ? "background:var(--ds-card);" : ""}"><input type="checkbox" data-ykey="${opt.key}" ${checked ? "checked" : ""} class="aus-checkbox" /><span style="display:inline-block;width:8px;height:8px;background:${opt.color};border-radius:2px;"></span>${opt.label}<span style="margin-left:auto;color:var(--ds-text-3);font-size:var(--aus-fs-sm);">${opt.unit}</span></label>`;
		}
	}
	const typeSel = getChartType();
	const typeOpts = [
		{
			v: "auto",
			l: "自动"
		},
		{
			v: "bar",
			l: "柱状"
		},
		{
			v: "line",
			l: "曲线"
		},
		{
			v: "area",
			l: "面积"
		}
	];
	yHtml += `<div style="margin-top:4px;border-top:1px solid var(--ds-border);padding:6px 8px 2px;font-size:var(--aus-fs-xs);color:var(--ds-text-3);font-weight:600;">展示方式</div>`;
	yHtml += `<div style="display:flex;gap:4px;flex-wrap:wrap;padding:2px 6px 6px;">${typeOpts.map((t) => `<div data-chart-type="${t.v}" style="padding:4px 9px;border-radius:999px;border:1px solid var(--ds-border);font-size:var(--aus-fs-sm);cursor:pointer;${typeSel === t.v ? "background:var(--ds-card);font-weight:600;" : ""}">${t.l}</div>`).join("")}</div>`;
	const axisSel = getAxisLabelMode();
	const axisOpts = [
		{
			v: "auto",
			l: "自动"
		},
		{
			v: "all",
			l: "全部"
		},
		{
			v: "hide",
			l: "隐藏"
		}
	];
	yHtml += `<div style="padding:2px 8px 2px;font-size:var(--aus-fs-xs);color:var(--ds-text-3);font-weight:600;">轴标签</div>`;
	yHtml += `<div style="display:flex;gap:4px;flex-wrap:wrap;padding:2px 6px 8px;align-items:center;"><span style="font-size:var(--aus-fs-xs);color:var(--ds-text-3);">左右轴合计 &gt; 2 时默认隐藏叠加</span>${axisOpts.map((a) => `<div data-axis-label="${a.v}" style="padding:4px 9px;border-radius:999px;border:1px solid var(--ds-border);font-size:var(--aus-fs-sm);cursor:pointer;${axisSel === a.v ? "background:var(--ds-card);font-weight:600;" : ""}">${a.l}</div>`).join("")}</div>`;
	const keepYScroll = isDropOpen(yDrop);
	const yScrollTop = keepYScroll ? yDrop.scrollTop : 0;
	yDrop.innerHTML = yHtml;
	if (keepYScroll) yDrop.scrollTop = yScrollTop;
	yDrop.querySelectorAll("input[data-ykey]").forEach((el) => {
		el.onchange = () => {
			const key = el.getAttribute("data-ykey");
			toggleY(key);
			const on = getYSelected().includes(key);
			el.checked = on;
			const row = el.closest("label");
			if (row) row.style.background = on ? "var(--ds-card)" : "";
			const count = getYSelected().length;
			if (yLabel) yLabel.textContent = count ? count + " 项" : "选择";
			afterNextPaint(() => {
				renderStatsView();
			});
		};
	});
	yDrop.querySelectorAll("[data-chart-type]").forEach((el) => {
		el.onclick = () => {
			setChartType(el.getAttribute("data-chart-type"));
			closeDropdownThenPaint(yDrop, () => {
				renderChartSelectors();
				renderStatsView();
			});
		};
	});
	yDrop.querySelectorAll("[data-axis-label]").forEach((el) => {
		el.onclick = () => {
			setAxisLabelMode(el.getAttribute("data-axis-label"));
			closeDropdownThenPaint(yDrop, () => {
				renderChartSelectors();
				renderStatsView();
			});
		};
	});
	const xSel = getXSelected();
	const xMap = {
		round: "轮次",
		hour: "每小时",
		day: "每日",
		week: "每周",
		month: "每月"
	};
	if (xLabel) xLabel.textContent = xMap[xSel] || xSel;
	let xHtml = "";
	for (const opt of X_OPTIONS) {
		const active = opt.key === xSel;
		xHtml += `<div data-xkey="${opt.key}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active ? "background:var(--ds-card);font-weight:600;" : ""}">${opt.label}</div>`;
	}
	xDrop.innerHTML = xHtml;
	xDrop.querySelectorAll("[data-xkey]").forEach((el) => {
		el.onclick = () => {
			setXSelected(el.getAttribute("data-xkey"));
			closeDropdownThenPaint(xDrop, () => {
				renderChartSelectors();
				renderStatsView();
			});
		};
	});
}
function bindChartSelectors() {
	const doc = getDoc$8();
	const yBtn = doc.getElementById("aus-chart-y-btn");
	const yDrop = doc.getElementById("aus-chart-y-dropdown");
	const xBtn = doc.getElementById("aus-chart-x-btn");
	const xDrop = doc.getElementById("aus-chart-x-dropdown");
	if (yBtn && yDrop) yBtn.onclick = () => {
		const willOpen = !isDropOpen(yDrop);
		yDrop.style.display = willOpen ? "block" : "none";
		if (willOpen) {
			const xD = doc.getElementById("aus-chart-x-dropdown");
			if (xD) xD.style.display = "none";
			renderChartSelectors();
		}
	};
	if (xBtn && xDrop) xBtn.onclick = () => {
		const willOpen = !isDropOpen(xDrop);
		xDrop.style.display = willOpen ? "block" : "none";
		if (willOpen) {
			const yD = doc.getElementById("aus-chart-y-dropdown");
			if (yD) yD.style.display = "none";
			renderChartSelectors();
		}
	};
	doc.addEventListener("click", (e) => {
		const t = e.target;
		const yD = doc.getElementById("aus-chart-y-dropdown");
		if (isDropOpen(yD) && !t.closest("#aus-chart-y-dropdown") && !t.closest("#aus-chart-y-btn")) yD.style.display = "none";
		const xD = doc.getElementById("aus-chart-x-dropdown");
		if (isDropOpen(xD) && !t.closest("#aus-chart-x-dropdown") && !t.closest("#aus-chart-x-btn")) xD.style.display = "none";
	});
	renderChartSelectors();
}
var chart = null;
var rangeZoom = null;
async function renderChart(filteredRaw) {
	const doc = getDoc$8();
	const el = doc.getElementById("aus-stats-chart");
	if (!el) return;
	const { labels, series, tips } = aggregateForChart(filteredRaw, getYSelected(), getXSelected());
	if (!labels.length) {
		if (chart) {
			try {
				chart.dispose();
			} catch {}
			chart = null;
		}
		if (chart) try {
			detachChartZoom(chart);
		} catch {}
		if (rangeZoom) {
			try {
				rangeZoom.destroy();
			} catch {}
			rangeZoom = null;
		}
		el.innerHTML = "<div style=\"text-align:center;padding:40px;color:var(--ds-text-3);font-size:var(--aus-fs-base);\">该筛选无数据（历史 " + filteredRaw.length + " 条）</div>";
		return;
	}
	const w = el.clientWidth, h = el.clientHeight;
	if (w === 0 || h === 0) {
		const statsView = doc.querySelector("[data-view=\"stats\"]");
		if (statsView ? statsView.style.display === "none" || statsView.offsetParent === null : false) {
			try {
				const { log } = await import("./logger-8RGXnvfI.js").then((n) => n.n);
				log.debug("renderChart 容器隐藏，等待切换");
			} catch {}
			return;
		}
		const tries = renderChart._retryCount || 0;
		if (tries >= 80) {
			el.innerHTML = "<div style=\"text-align:center;padding:20px;color:var(--ds-text-3);font-size:var(--aus-fs-sm);\">图表容器未就绪，请切换视图重试</div>";
			return;
		}
		renderChart._retryCount = tries + 1;
		setTimeout(() => renderChart(filteredRaw), 120);
		return;
	}
	renderChart._retryCount = 0;
	let echarts;
	try {
		echarts = await import("./core-fg_o3xmJ.js").then(async (ec) => {
			const { BarChart, LineChart } = await import("./charts-BstuNsfd.js");
			const { GridComponent, TooltipComponent, DataZoomInsideComponent } = await import("./components-CpGqNjDG.js");
			const { CanvasRenderer } = await import("./renderers-DtxFY9_W.js");
			ec.use([
				BarChart,
				LineChart,
				GridComponent,
				TooltipComponent,
				DataZoomInsideComponent,
				CanvasRenderer
			]);
			return ec;
		});
	} catch (e) {
		el.innerHTML = "<div style=\"text-align:center;padding:20px;color:#DC2626;font-size:var(--aus-fs-base);\">图表加载失败，请检查网络后重试</div>";
		console.error("[Api-Usage] echarts load failed", e);
		return;
	}
	if (!chart) {
		chart = echarts.init(el);
		registerChartTooltipDismiss(chart);
	} else resizeChart(chart, el);
	const kinds = new Set(series.map((s) => s.kind));
	const hasToken = kinds.has("token");
	const hasCost = kinds.has("cost");
	const hasCount = kinds.has("count");
	const hasDuration = kinds.has("duration");
	const hasRate = kinds.has("rate");
	const hasPercent = kinds.has("percent");
	const chartType = getChartType();
	const cBorder = themeColor$1("--ds-border", "#E5E7EB");
	const cCard = themeColor$1("--ds-card", "#F5F6F7");
	const cText3 = themeColor$1("--ds-text-3", "#9CA3AF");
	const curCur = (() => {
		try {
			return getDisplayCurrency();
		} catch {
			return {
				code: "CNY",
				symbol: "¥",
				rate: 1
			};
		}
	})();
	if (hasCost) {
		for (const s of series) if (s.kind === "cost") s.data = s.data.map((v) => curCur.code === "USD" ? Number((Number(v) / curCur.rate).toFixed(4)) : v);
	}
	const narrow = w < 560;
	const labelSize = narrow ? 10 : 12;
	const axisGap = narrow ? 40 : 46;
	const compactNum = (v) => {
		const n = Number(v);
		if (!isFinite(n)) return "0";
		if (Math.abs(n) >= 1e4) return (n / 1e4).toFixed(Math.abs(n) % 1e4 ? 1 : 0) + "万";
		if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(Math.abs(n) % 1e3 ? 1 : 0) + "k";
		return String(Math.round(n));
	};
	const yAxis = [];
	const axisIndex = {};
	let rightOffset = 0;
	const labelStyle = {
		color: cText3,
		fontSize: labelSize
	};
	const addAxis = (key, cfg, left = false, gap = axisGap) => {
		const axis = {
			type: "value",
			...cfg
		};
		if (left) axis.position = "left";
		else {
			axis.position = "right";
			axis.offset = rightOffset;
			rightOffset += gap;
		}
		axisIndex[key] = yAxis.length;
		yAxis.push(axis);
	};
	if (hasToken) addAxis("token", {
		name: narrow ? "" : "tokens",
		axisLine: { show: false },
		splitLine: { lineStyle: { color: cCard } },
		axisLabel: {
			...labelStyle,
			formatter: compactNum
		}
	}, true);
	if (hasCount) addAxis("count", {
		name: narrow ? "" : "次",
		minInterval: 1,
		axisLine: { show: false },
		splitLine: { show: false },
		axisLabel: narrow ? { show: false } : labelStyle
	}, !hasToken, narrow ? 12 : axisGap);
	if (hasCost) addAxis("cost", {
		name: narrow ? "" : curCur.code,
		axisLine: { show: false },
		splitLine: { show: false },
		axisLabel: {
			...labelStyle,
			formatter: (v) => curCur.symbol + Number(v).toFixed(narrow ? 3 : 4)
		}
	});
	if (hasDuration) addAxis("duration", {
		name: narrow ? "" : "耗时 s",
		axisLine: { show: false },
		splitLine: { show: false },
		axisLabel: {
			...labelStyle,
			formatter: (v) => Number(v).toFixed(1)
		}
	});
	if (hasRate) addAxis("rate", {
		name: narrow ? "" : "速率 t/s",
		axisLine: { show: false },
		splitLine: { show: false },
		axisLabel: {
			...labelStyle,
			formatter: (v) => Math.round(v)
		}
	});
	if (hasPercent) addAxis("percent", {
		name: narrow ? "" : "%",
		min: 0,
		max: 100,
		axisLine: { show: false },
		splitLine: { show: false },
		axisLabel: {
			...labelStyle,
			formatter: (v) => v + "%"
		}
	});
	const axisMode = getAxisLabelMode();
	const totalAxisCount = yAxis.length;
	if (axisMode === "hide" || axisMode === "auto" && totalAxisCount > 2) {
		for (const axis of yAxis) {
			if (axis.position !== "right") continue;
			axis.name = "";
			axis.axisLabel = {
				...axis.axisLabel || {},
				show: false
			};
			axis.axisLine = { show: false };
			axis.axisTick = { show: false };
			axis.offset = 0;
		}
		rightOffset = 0;
	}
	const BAR_MAX_WIDTH = 18;
	const barWidth = estimateBarWidth(w || 320, narrow ? 70 : 104, labels.length, BAR_MAX_WIDTH);
	const drawSeries = tokenStackDrawOrder(series);
	const tokenSeries = drawSeries.filter((s) => s.kind === "token");
	const lastTokenIdx = tokenSeries.length ? drawSeries.indexOf(tokenSeries[tokenSeries.length - 1]) : -1;
	const seriesOpt = drawSeries.map((s, idx) => {
		const kind = s.kind;
		let type;
		if (chartType === "bar") type = "bar";
		else if (chartType === "line" || chartType === "area") type = "line";
		else type = kind === "token" || kind === "count" ? "bar" : "line";
		const isStack = kind === "token" && type === "bar";
		const isTop = idx === lastTokenIdx;
		let col = s.color;
		if (col === "#111827" || typeof col === "string" && col.indexOf("var(") === 0) col = themeColor$1("--ds-text", "#111827");
		const base = {
			name: s.name,
			type,
			yAxisIndex: axisIndex[kind] ?? 0,
			data: s.data,
			emphasis: { focus: "series" },
			itemStyle: { color: col }
		};
		if (type === "bar") {
			base.barMaxWidth = BAR_MAX_WIDTH;
			if (isStack) {
				base.stack = "token";
				base.barGap = "-100%";
			}
			const radius = barTopRadius(barWidth);
			base.itemStyle.borderRadius = isStack ? isTop ? radius : BAR_SQUARE : radius;
		} else {
			base.smooth = true;
			base.symbol = "circle";
			base.symbolSize = 4;
			base.lineStyle = {
				color: col,
				width: kind === "percent" ? 1.6 : 2,
				type: kind === "percent" ? "dashed" : "solid"
			};
			if (chartType === "area" || chartType === "auto" && kind === "percent") base.areaStyle = {
				color: col,
				opacity: .08
			};
		}
		return base;
	});
	const cCardInner = themeColor$1("--ds-card-inner", "#FFFFFF");
	const cText = themeColor$1("--ds-text", "#111827");
	const cw = w || 320;
	const maxLabels = Math.max(8, Math.floor(cw / (cw < 500 ? 42 : cw < 760 ? 56 : 68)));
	const xInterval = labels.length <= maxLabels ? 0 : Math.ceil(labels.length / maxLabels) - 1;
	const showZoom = labels.length > 1;
	const savedZoom = getChartRange("stats-main");
	const gridLeft = narrow ? 40 : 50;
	const gridRight = 12 + rightOffset;
	chart.setOption({
		backgroundColor: "transparent",
		tooltip: {
			trigger: "axis",
			backgroundColor: cCardInner,
			borderColor: cBorder,
			borderWidth: 1,
			...CHART_TOOLTIP_CONFIG,
			textStyle: {
				color: cText,
				fontSize: 12
			},
			formatter: (params) => {
				if (!params?.length) return "";
				const idx = params[0].dataIndex;
				const label = tips[idx] || labels[idx];
				let html = `<div style="font-weight:600;margin-bottom:6px;">${esc$3(label)}</div>`;
				for (const p of sortTooltipParams(params)) {
					const v = p.value;
					const meta = Y_OPTIONS.find((o) => o.label === p.seriesName);
					const kind = meta?.kind;
					let disp;
					if (kind === "cost") disp = curCur.symbol + Number(v).toFixed(4) + " " + curCur.code;
					else if (kind === "percent") disp = Number(v).toFixed(1) + " %";
					else if (kind === "duration") disp = Number(v).toFixed(2) + " s";
					else if (kind === "rate") disp = Math.round(Number(v)) + " t/s";
					else if (kind === "count") disp = Number(v).toLocaleString() + " 次";
					else disp = formatToken(Number(v), tokenUnitOf(state$2.settings)) + " " + (meta?.unit || "");
					html += `<div style="display:flex;align-items:center;gap:6px;"><span style="display:inline-block;width:8px;height:8px;background:${p.color};border-radius:2px;"></span>${esc$3(p.seriesName)}<span style="margin-left:auto;font-weight:600;">${disp}</span></div>`;
				}
				return `<div style="padding:4px 2px;min-width:180px;">${html}</div>`;
			}
		},
		grid: {
			left: gridLeft,
			right: gridRight,
			top: 8,
			bottom: showZoom ? narrow ? 50 : 54 : 28
		},
		dataZoom: showZoom ? [{
			type: "inside",
			xAxisIndex: 0,
			start: savedZoom?.start ?? 0,
			end: savedZoom?.end ?? 100,
			zoomOnMouseWheel: false,
			moveOnMouseMove: true,
			zoomLock: true
		}] : void 0,
		xAxis: {
			type: "category",
			data: labels,
			axisLine: { lineStyle: { color: cBorder } },
			axisLabel: {
				color: cText3,
				fontSize: 12,
				interval: showZoom ? "auto" : xInterval,
				rotate: labels.length > 12 ? 30 : 0,
				hideOverlap: false
			}
		},
		yAxis: yAxis.length ? yAxis : {
			type: "value",
			axisLabel: {
				color: cText3,
				fontSize: 12
			}
		},
		series: seriesOpt
	}, true);
	rangeZoom = attachChartZoom({
		doc,
		chart,
		container: el,
		left: gridLeft,
		right: gridRight,
		bottom: narrow ? 2 : 4,
		enabled: showZoom,
		rangeKey: "stats-main"
	});
	setTimeout(() => {
		resizeChart(chart, el);
	}, 60);
}
function renderModelSummary(filtered) {
	const doc = getDoc$8();
	const tbody = doc.getElementById("aus-summary-tbody");
	if (!tbody) return;
	lastSummaryFiltered = filtered;
	try {
		bindSummarySort();
	} catch {}
	try {
		updateSummarySortHeader();
	} catch {}
	if (!filtered.length) {
		tbody.innerHTML = "<tr><td colspan=\"10\" style=\"text-align:center;padding:16px;color:var(--ds-text-3);\">暂无数据</td></tr>";
		return;
	}
	const map = {};
	for (const h of filtered) {
		const m = h.model || "unknown";
		if (!map[m]) map[m] = {
			count: 0,
			hit: 0,
			miss: 0,
			out: 0,
			total: 0,
			cost: 0,
			dur: 0,
			rate: 0,
			rateCnt: 0
		};
		const e = map[m];
		e.count++;
		e.hit += h.cache_hit_tokens || 0;
		e.miss += h.cache_miss_tokens || 0;
		e.out += h.completion_tokens || 0;
		e.total += h.total_tokens || 0;
		e.cost += h.cost || 0;
		if (h.duration) e.dur += h.duration;
		if (h.tokenRate) {
			e.rate += h.tokenRate;
			e.rateCnt++;
		}
	}
	let list = Object.keys(map).map((m) => {
		const e = map[m];
		const avgCost = e.count ? e.cost / e.count : 0;
		const avgDurVal = e.count && e.dur ? e.dur / e.count : -1;
		const avgDurStr = e.count && e.dur ? (e.dur / e.count / 1e3).toFixed(1) + "s" : "—";
		const avgRateVal = e.rateCnt ? e.rate / e.rateCnt : -1;
		const avgRateStr = e.rateCnt ? Math.round(e.rate / e.rateCnt) + " t/s" : "—";
		return {
			m,
			count: e.count,
			hit: e.hit,
			miss: e.miss,
			out: e.out,
			total: e.total,
			cost: e.cost,
			avgCost,
			avgDurVal,
			avgRateVal,
			avgDurStr,
			avgRateStr
		};
	});
	const totalModels = list.length;
	list = filterVisibleModelRows(list, (row) => row.m);
	try {
		const badge = doc.getElementById("aus-model-manage-count");
		if (badge) {
			const hiddenCount = hiddenModelCountFor("table");
			badge.textContent = hiddenCount ? "已隐藏 " + hiddenCount + " 个" : "";
			badge.style.display = hiddenCount ? "" : "none";
		}
	} catch {}
	const sortKey = summarySort.key;
	if (sortKey) {
		const dir = summarySort.dir === "asc" ? 1 : -1;
		const getVal = (r) => {
			switch (sortKey) {
				case "count": return r.count;
				case "hit": return r.hit;
				case "miss": return r.miss;
				case "out": return r.out;
				case "total": return r.total;
				case "cost": return r.cost;
				case "avgCost": return r.avgCost;
				case "avgDur": return r.avgDurVal;
				case "avgRate": return r.avgRateVal;
				default: return 0;
			}
		};
		list.sort((a, b) => {
			const av = getVal(a), bv = getVal(b);
			if (av === bv) return a.m.localeCompare(b.m);
			return (av - bv) * dir;
		});
	} else list.sort((a, b) => a.m.localeCompare(b.m));
	if (!list.length) {
		tbody.innerHTML = "<tr><td colspan=\"10\" style=\"text-align:center;padding:16px;color:var(--ds-text-3);\">" + (totalModels ? "全部模型都已隐藏 · 点击右上角「管理模型」恢复显示" : "暂无数据") + "</td></tr>";
		return;
	}
	const fmtC = (v) => {
		try {
			return formatMoney(v || 0, 4);
		} catch {
			return "¥" + (v || 0).toFixed(4) + " CNY";
		}
	};
	const tokCell = (v) => {
		const unit = tokenUnitOf(state$2.settings);
		const full = tokenTitle(v, unit);
		return full ? "<span title=\"" + full + " tokens\">" + formatToken(v, unit) + "</span>" : formatToken(v, unit);
	};
	tbody.innerHTML = list.map((r) => {
		return `<tr style="border-bottom:1px solid var(--ds-card);"><td style="padding:6px 8px;text-align:left;color:var(--ds-text);font-weight:500;max-width:140px;overflow:hidden;text-overflow:ellipsis;">${esc$3(r.m)}</td><td style="padding:6px 8px;text-align:right;">${r.count}</td><td style="padding:6px 8px;text-align:right;color:#0BA25E;">${tokCell(r.hit)}</td><td style="padding:6px 8px;text-align:right;color:#DC2626;">${tokCell(r.miss)}</td><td style="padding:6px 8px;text-align:right;color:var(--aus-token-output);">${tokCell(r.out)}</td><td style="padding:6px 8px;text-align:right;font-weight:600;">${tokCell(r.total)}</td><td style="padding:6px 8px;text-align:right;color:var(--ds-text);">${fmtC(r.cost)}</td><td style="padding:6px 8px;text-align:right;">${fmtC(r.avgCost)}</td><td style="padding:6px 8px;text-align:right;color:var(--ds-text-2);">${r.avgDurStr}</td><td style="padding:6px 8px;text-align:right;color:#0BA25E;">${r.avgRateStr}</td></tr>`;
	}).join("");
}
var cachedAllHistory = null;
var cachedHistoryKeys = null;
var allHistoryPromise = null;
function invalidateStatsCache() {
	cachedAllHistory = null;
	cachedHistoryKeys = null;
	lastStatsHistory = [];
}
try {
	on(DataEvents.HISTORY_ADDED, invalidateStatsCache);
	on(DataEvents.UPDATED, invalidateStatsCache);
} catch {}
async function getHistoryForStats() {
	const hot = getSelectedSave()?.history || [];
	if (cachedAllHistory) {
		const keyOf = historyRecordKey;
		const seen = cachedHistoryKeys || (cachedHistoryKeys = new Set(cachedAllHistory.map(keyOf)));
		const fresh = hot.filter((h) => !seen.has(keyOf(h)));
		if (fresh.length) {
			for (const h of fresh) seen.add(keyOf(h));
			cachedAllHistory = [...fresh, ...cachedAllHistory].sort((a, b) => b.timestamp - a.timestamp);
		}
		return cachedAllHistory;
	}
	if (allHistoryPromise) return allHistoryPromise;
	allHistoryPromise = (async () => {
		try {
			const result = await repository.getAllHistoryLite() || hot;
			cachedAllHistory = result;
			return result;
		} catch {} finally {
			allHistoryPromise = null;
		}
		cachedAllHistory = hot;
		return hot;
	})();
	return allHistoryPromise;
}
/** 视窗记忆签名：时间维度/筛选/X/Y/图表类型变化时重置为全量，仅页面切换时保留 */
var lastZoomSignature = "";
function currentZoomSignature() {
	const filter = currentStatsFilter();
	let chartType = "";
	try {
		chartType = getChartType();
	} catch {}
	return [
		currentRange,
		filter.start || "",
		filter.end || "",
		Array.isArray(filter.model) ? filter.model.join(",") : String(filter.model || ""),
		String(filter.chat || ""),
		String(filter.endpoint || ""),
		String(filter.credential || ""),
		String(getXSelected() || ""),
		getYSelected().join(","),
		chartType
	].join("|");
}
async function renderStatsView() {
	const doc = getDoc$8();
	if (!getSelectedSave()) return;
	const allHistory = await getHistoryForStats();
	lastStatsHistory = allHistory;
	if (currentRange === "custom" && customStart && customEnd) {
		const { start, end } = getRangeDates();
		const customCount = countEntriesInDayRange(allHistory, start, end);
		if (customRangeBlocked(customCount)) {
			currentRange = DEFAULT_RANGE;
			customStart = "";
			customEnd = "";
			toast("warning", `自定义范围共 ${customCount} 条记录，超过 ${STATS_RANGE_CUSTOM_LIMIT} 条上限，已切换为近 30 天`);
			updatePickerLabel();
		}
	}
	const zoomSignature = currentZoomSignature();
	if (zoomSignature !== lastZoomSignature) {
		lastZoomSignature = zoomSignature;
		clearChartRanges();
	}
	const endpointOptions = getEndpointFilterOptions(allHistory);
	if (!(/* @__PURE__ */ new Set(["__all__", ...endpointOptions.map((option) => option.id)])).has(selectedEndpoint)) {
		selectedEndpoint = STATS_FILTER_ALL;
		selectedCredential = STATS_FILTER_ALL;
	}
	const credentialOptions = getCredentialFilterOptions(allHistory, selectedEndpoint);
	if (!(/* @__PURE__ */ new Set(["__all__", ...credentialOptions.map((option) => option.id)])).has(selectedCredential)) selectedCredential = STATS_FILTER_ALL;
	const datasets = buildStatsRangeDatasets(allHistory, currentRange === "all", (entries) => filterStatsHistory(entries, currentStatsFilter()));
	const summaryFiltered = datasets.summary;
	const chartFiltered = datasets.chart;
	let totalCost = 0, totalReq = summaryFiltered.length, totalTok = 0;
	for (const e of summaryFiltered) {
		totalCost += e.cost || 0;
		totalTok += e.total_tokens || 0;
	}
	const costEl = doc.getElementById("aus-stats-cost");
	if (costEl) try {
		costEl.textContent = formatMoney(totalCost, 2);
	} catch {
		costEl.textContent = "¥" + totalCost.toFixed(2) + " CNY";
	}
	const reqEl = doc.getElementById("aus-stats-req");
	if (reqEl) reqEl.textContent = String(totalReq);
	const tokEl = doc.getElementById("aus-stats-tok");
	if (tokEl) {
		const tokUnit = tokenUnitOf(state$2.settings);
		tokEl.textContent = formatToken(totalTok, tokUnit);
		const fullTok = tokenTitle(totalTok, tokUnit);
		if (fullTok) tokEl.title = fullTok + " tokens";
		else tokEl.removeAttribute("title");
	}
	renderStatsFour(summaryFiltered);
	renderModelSummary(summaryFiltered);
	renderModelPicker(allHistory);
	renderChatPicker(allHistory);
	renderEndpointPicker(allHistory);
	renderCredentialPicker$1(allHistory);
	renderTypePicker();
	paintRangeOptions(allHistory);
	renderChartSelectors();
	const statsViewEl = doc.querySelector("[data-view=\"stats\"]");
	if (!(statsViewEl ? statsViewEl.style.display === "none" || statsViewEl.offsetParent === null : false)) {
		renderChart(chartFiltered);
		renderExtraCharts(chartFiltered);
		renderModelTrends(chartFiltered);
	} else try {
		const { log } = await import("./logger-8RGXnvfI.js").then((n) => n.n);
		log.debug("stats 隐藏，跳过图表初始化");
	} catch {}
	persistStatsFilters();
}
function ensureStatsFour() {
	const def = [
		"avg_cost",
		"avg_tokens",
		"avg_think_ratio",
		"truncation_rate"
	];
	let cur = state$2.settings.statsFour;
	const valid = new Set(FOUR_OPTIONS.map((o) => o.key));
	if (!Array.isArray(cur) || cur.length !== 4 || cur.some((k) => !valid.has(k))) {
		cur = def.slice();
		state$2.settings.statsFour = cur;
		try {
			saveHot({ settings: state$2.settings });
		} catch {}
		return cur;
	}
	return cur;
}
var statsFourBound = false;
function bindStatsFour() {
	if (statsFourBound) return;
	statsFourBound = true;
	const doc = getDoc$8();
	doc.addEventListener("click", (e) => {
		const t = e.target;
		for (let i = 0; i < 4; i++) {
			const drop = doc.getElementById(`aus-stats-four-drop-${i}`);
			const btn = doc.getElementById(`aus-stats-four-btn-${i}`);
			if (drop && btn && !t.closest(`#aus-stats-four-drop-${i}`) && !t.closest(`#aus-stats-four-btn-${i}`)) drop.style.display = "none";
		}
	});
}
function openStatsFourDrop(idx, v) {
	const drop = getDoc$8().getElementById(`aus-stats-four-drop-${idx}`);
	if (!drop) return;
	const cur = ensureStatsFour()[idx];
	drop.innerHTML = FOUR_OPTIONS.map((o) => {
		const active = o.key === cur;
		return `<div data-sfour="${idx}" data-key="${o.key}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-sm);${active ? "background:var(--ds-card);font-weight:600;color:var(--ds-text);" : ""}">${o.label}</div>`;
	}).join("");
	drop.querySelectorAll("[data-sfour]").forEach((el) => {
		el.onclick = () => {
			const key = el.getAttribute("data-key");
			const at = Number(el.getAttribute("data-sfour"));
			const arr = ensureStatsFour().slice();
			arr[at] = key;
			state$2.settings.statsFour = arr;
			try {
				saveHot({ settings: state$2.settings });
			} catch {}
			closeDropdownThenPaint(drop, () => renderStatsView());
		};
	});
	drop.style.display = drop.style.display === "block" ? "none" : "block";
}
function renderStatsFour(filtered) {
	const doc = getDoc$8();
	const host = doc.getElementById("aus-stats-four");
	if (!host) return;
	const v = computeStatsFour(filtered || []);
	const keys = ensureStatsFour();
	bindStatsFour();
	host.innerHTML = keys.map((k, i) => {
		const d = getFourDisplay(k, v);
		const isRate = k === "avg_rate";
		const valColor = isRate ? "var(--ds-green)" : "var(--ds-text)";
		return `<div class="ds-card" style="padding:14px;position:relative;overflow:visible;"${isRate ? " title=\"速率为平均值：包含非流式/首字缺失记录的估算值（历史页对应记录标 ≈）\"" : ""}>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <div style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${d.title}</div>
        <button id="aus-stats-four-btn-${i}" title="切换指标" style="flex-shrink:0;padding:4px 7px;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card-inner);color:var(--ds-text-2);font-size:var(--aus-fs-sm);cursor:pointer;line-height:1;">${icon("chevron-down", 14)}</button>
        <div id="aus-stats-four-drop-${i}" style="display:none;position:absolute;top:38px;right:8px;z-index:6;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.12);padding:6px;min-width:180px;max-height:260px;overflow:auto;"></div>
      </div>
      <div style="font-size:18px;font-weight:600;color:${valColor};margin-top:6px;word-break:break-all;">${d.html}</div>
    </div>`;
	}).join("");
	keys.forEach((_, i) => {
		const btn = doc.getElementById(`aus-stats-four-btn-${i}`);
		if (btn) btn.onclick = () => openStatsFourDrop(i, v);
	});
}
function initStatsView() {
	bindPicker();
	bindChartSelectors();
	try {
		bindSummarySort();
	} catch {}
	try {
		initModelTrends();
	} catch {}
	try {
		installChartFullscreen();
	} catch {}
	try {
		registerChartFullscreenPainter("aus-stats-chart", () => {
			const { chart } = buildStatsRangeDatasets(lastStatsHistory, currentRange === "all", (entries) => filterStatsHistory(entries, currentStatsFilter()));
			return renderChart(chart);
		});
	} catch {}
	updatePickerLabel();
	renderStatsView();
}
//#endregion
//#region src/stats/forecast.ts
function ewma(arr, alpha = .3) {
	if (!arr.length) return 0;
	let v = arr[arr.length - 1];
	for (let i = arr.length - 2; i >= 0; i--) v = alpha * arr[i] + (1 - alpha) * v;
	return v;
}
/** 检测回落点：prompt 骤降 >=30% 则分段，只用最后一段 */
function segmentByDrop(sorted) {
	if (sorted.length < 2) return {
		seg: sorted,
		segStart: 0
	};
	let cut = 0;
	for (let i = 1; i < sorted.length; i++) {
		const prev = sorted[i - 1].prompt_tokens ?? (sorted[i - 1].cache_hit_tokens || 0) + (sorted[i - 1].cache_miss_tokens || 0);
		const cur = sorted[i].prompt_tokens ?? (sorted[i].cache_hit_tokens || 0) + (sorted[i].cache_miss_tokens || 0);
		if (prev > 0 && cur / prev <= .7) cut = i;
	}
	return {
		seg: sorted.slice(cut),
		segStart: cut
	};
}
function linearFit(y) {
	const n = y.length;
	if (n < 3) {
		const deltas = [];
		for (let i = 1; i < n; i++) deltas.push(y[i] - y[i - 1]);
		const delta = deltas.length ? deltas.reduce((a, b) => a + b, 0) / deltas.length : 0;
		return {
			C0: n ? y[0] : 0,
			delta,
			sigma: 0,
			r2: 0
		};
	}
	let sx = 0, sy = 0, sxx = 0, sxy = 0;
	for (let i = 0; i < n; i++) {
		sx += i;
		sy += y[i];
		sxx += i * i;
		sxy += i * y[i];
	}
	const denom = n * sxx - sx * sx;
	const delta = denom ? (n * sxy - sx * sy) / denom : 0;
	const C0 = (sy - delta * sx) / n;
	let rss = 0, tss = 0;
	const mean = sy / n;
	for (let i = 0; i < n; i++) {
		const pred = C0 + delta * i;
		rss += (y[i] - pred) ** 2;
		tss += (y[i] - mean) ** 2;
	}
	return {
		C0,
		delta,
		sigma: Math.sqrt(rss / n),
		r2: tss ? 1 - rss / tss : 0
	};
}
function logFit(y) {
	const n = y.length;
	if (n < 6) return {
		C0: y[0] || 0,
		delta: 0,
		sigma: 0,
		r2: -1,
		a: 0,
		b: y[0] || 0
	};
	const xs = y.map((_, i) => Math.log(i + 1));
	let sx = 0, sy = 0, sxx = 0, sxy = 0;
	for (let i = 0; i < n; i++) {
		sx += xs[i];
		sy += y[i];
		sxx += xs[i] * xs[i];
		sxy += xs[i] * y[i];
	}
	const denom = n * sxx - sx * sx;
	const a = denom ? (n * sxy - sx * sy) / denom : 0;
	const b = (sy - a * sx) / n;
	let rss = 0, tss = 0;
	const mean = sy / n;
	for (let i = 0; i < n; i++) {
		const pred = a * xs[i] + b;
		rss += (y[i] - pred) ** 2;
		tss += (y[i] - mean) ** 2;
	}
	return {
		C0: b,
		delta: a,
		sigma: Math.sqrt(rss / n),
		r2: tss ? 1 - rss / tss : 0,
		a,
		b
	};
}
function fitSegments(history, chatId) {
	const filtered = chatId ? history.filter((h) => (h.chatId ?? null) === chatId) : history.slice();
	if (filtered.length < 1) return null;
	const sorted = [...filtered].sort((a, b) => a.timestamp - b.timestamp);
	const promptOf = (h) => h.prompt_tokens ?? (h.cache_hit_tokens || 0) + (h.cache_miss_tokens || 0);
	const { seg, segStart } = segmentByDrop(sorted);
	const y = seg.map(promptOf);
	if (y.length < 6) {
		const C0 = y[0] || 0;
		const delta = y.length >= 2 ? (y[y.length - 1] - y[0]) / (y.length - 1) : 0;
		const mean = y.reduce((a, b) => a + b, 0) / y.length;
		return finalize(seg, sorted, C0, delta, Math.sqrt(y.reduce((a, b) => a + (b - mean) ** 2, 0) / y.length), 0, "recent-mean", segStart);
	}
	const lf = linearFit(y);
	const gf = logFit(y);
	if (gf.r2 > lf.r2 && gf.r2 > .5) {
		const approxDelta = y.length >= 2 ? y[y.length - 1] - y[y.length - 2] : 0;
		return finalize(seg, sorted, gf.b, approxDelta, gf.sigma, gf.r2, "log", segStart, {
			C0: gf.b,
			delta: approxDelta,
			sigma: gf.sigma,
			r2: gf.r2
		});
	}
	return finalize(seg, sorted, lf.C0, lf.delta, lf.sigma, lf.r2, "linear", segStart);
}
function finalize(seg, sorted, C0, delta, sigma, r2, model, segStart, extra) {
	const hitRates = seg.map((h) => {
		const ch = h.cache_hit_tokens || 0, tot = ch + (h.cache_miss_tokens || 0);
		return tot ? ch / tot : 0;
	});
	const outTokens = seg.map((h) => h.completion_tokens || 0);
	const hitEwma = ewma(hitRates.slice(-5));
	const outEwma = ewma(outTokens.slice(-5));
	let avgIntervalMs = 0;
	if (sorted.length >= 2) {
		const diffs = [];
		for (let i = 1; i < sorted.length; i++) diffs.push(sorted[i].timestamp - sorted[i - 1].timestamp);
		avgIntervalMs = diffs.reduce((a, b) => a + b, 0) / diffs.length;
	}
	return {
		chatId: seg[0]?.chatId ?? null,
		C0: Math.max(0, C0),
		delta: Math.max(0, delta),
		sigma: Math.max(0, sigma),
		r2,
		segStart,
		segLen: seg.length,
		model,
		hitEwma,
		outEwma,
		avgIntervalMs
	};
}
function ctxLimitForModel(model, configuredLimit) {
	if (configuredLimit != null && Number.isFinite(configuredLimit) && configuredLimit > 0) return Math.round(configuredLimit);
	const m = (model || "").toLowerCase();
	if (m.includes("128k")) return 128e3;
	if (m.includes("64k")) return 64e3;
	if (m.includes("32k")) return 32e3;
	return DEFAULT_CONTEXT_LIMIT;
}
//#endregion
//#region src/stats/energyScore.ts
/**
* Q4 RP 能耗效率评分 — 基于 6 指标加权分档 A-G
*/
function percentileAbs(value, thresholds, reverse) {
	const n = thresholds.length;
	for (let i = 0; i < n; i++) if (value <= thresholds[i]) {
		const score = 100 - i / n * 100;
		return reverse ? 100 - score : score;
	}
	return reverse ? 100 : 0;
}
var ABS_THRESHOLDS = {
	delta: [
		800,
		1500,
		3e3,
		5e3,
		8e3,
		12e3
	],
	out: [
		600,
		900,
		1300,
		1800,
		2400,
		3200
	],
	efficiency: [
		.4,
		.3,
		.25,
		.2,
		.15,
		.1
	],
	hitRate: [
		.9,
		.8,
		.65,
		.5,
		.35,
		.2
	],
	truncRate: [
		.01,
		.03,
		.06,
		.1,
		.15,
		.25
	],
	thinkRatio: [
		.1,
		.2,
		.3,
		.4,
		.5,
		.6
	]
};
var WEIGHTS = {
	delta: .25,
	out: .2,
	efficiency: .2,
	hitRate: .15,
	truncRate: .1,
	thinkRatio: .1
};
function computeMetricsForChat(history, chatId) {
	const filtered = chatId ? history.filter((h) => (h.chatId ?? null) === chatId) : history.slice();
	if (!filtered.length) return {
		delta: 0,
		out: 0,
		efficiency: 0,
		hitRate: .5,
		truncRate: 0,
		thinkRatio: 0
	};
	const fit = fitSegments(history, chatId);
	const delta = fit?.delta ?? 0;
	const out = fit?.outEwma ?? filtered.reduce((a, b) => a + (b.completion_tokens || 0), 0) / filtered.length;
	const totalTok = filtered.reduce((a, b) => a + (b.total_tokens || 0), 0);
	const sumOut = filtered.reduce((a, b) => a + (b.completion_tokens || 0), 0);
	const efficiency = totalTok ? sumOut / totalTok : 0;
	const hitRates = filtered.filter((h) => isReliableCacheSample(h)).map((h) => {
		const ch = h.cache_hit_tokens || 0, tot = ch + (h.cache_miss_tokens || 0);
		return tot ? ch / tot : .5;
	});
	const hitRate = hitRates.length ? hitRates.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, hitRates.length) : .5;
	const truncSamples = filtered.filter((h) => !isEstimatedEntry(h));
	return {
		delta,
		out,
		efficiency,
		hitRate,
		truncRate: truncSamples.length ? truncSamples.filter((h) => isTruncatedOf(h)).length / truncSamples.length : 0,
		thinkRatio: (() => {
			const sOut = filtered.reduce((a, b) => a + (b.completion_tokens || 0), 0);
			const sThink = filtered.reduce((a, b) => a + (b.thinkTokens || 0), 0);
			return sOut ? sThink / sOut : 0;
		})()
	};
}
function scoreFromMetrics(m) {
	const sDelta = percentileAbs(m.delta, ABS_THRESHOLDS.delta, false);
	const sOut = percentileAbs(m.out, ABS_THRESHOLDS.out, false);
	100 - percentileAbs(m.efficiency, [
		.1,
		.15,
		.2,
		.25,
		.3,
		.4
	].reverse(), false);
	100 - percentileAbs(m.hitRate, [
		.2,
		.35,
		.5,
		.65,
		.8,
		.9
	], false);
	const sTrunc = percentileAbs(m.truncRate, ABS_THRESHOLDS.truncRate, false);
	const sThink = percentileAbs(m.thinkRatio, ABS_THRESHOLDS.thinkRatio, false);
	100 - percentileAbs(m.hitRate, [
		.2,
		.35,
		.5,
		.65,
		.8,
		.9
	], false);
	function scoreLargerBetter(v, thr) {
		for (let i = thr.length - 1; i >= 0; i--) if (v >= thr[i]) return (i + 1) / thr.length * 100;
		return 0;
	}
	const effScore = scoreLargerBetter(m.efficiency, [
		.1,
		.15,
		.2,
		.25,
		.3,
		.4
	]);
	const hitScore2 = scoreLargerBetter(m.hitRate, [
		.2,
		.35,
		.5,
		.65,
		.8,
		.9
	]);
	return WEIGHTS.delta * sDelta + WEIGHTS.out * sOut + WEIGHTS.efficiency * effScore + WEIGHTS.hitRate * hitScore2 + WEIGHTS.truncRate * sTrunc + WEIGHTS.thinkRatio * sThink;
}
function gradeFromScore(score) {
	if (score >= 85) return "A";
	if (score >= 75) return "B";
	if (score >= 65) return "C";
	if (score >= 55) return "D";
	if (score >= 45) return "E";
	if (score >= 35) return "F";
	return "G";
}
function energyScore(history, chatId) {
	const metrics = computeMetricsForChat(history, chatId);
	const score = scoreFromMetrics(metrics);
	return {
		metrics,
		score,
		grade: gradeFromScore(score)
	};
}
function topPowerChats(history, limit = 10) {
	const list = Array.from(new Set(history.map((h) => h.chatId ?? null))).map((id) => {
		const r = energyScore(history, id);
		return {
			chatId: id,
			grade: r.grade,
			score: r.score,
			delta: r.metrics.delta
		};
	});
	list.sort((a, b) => b.delta - a.delta);
	return list.slice(0, limit);
}
//#endregion
//#region src/ui/forecast-chart.ts
var instances = {};
var echartsPromise = null;
var resizeObserver = null;
var resizeBound = false;
function getDoc$7() {
	return window.parent?.document ?? document;
}
function themeColor(name, fallback) {
	try {
		const doc = getDoc$7();
		const el = doc.getElementById("aus-panel") || doc.documentElement;
		return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
	} catch {
		return fallback;
	}
}
async function loadECharts() {
	if (!echartsPromise) echartsPromise = (async () => {
		const echarts = await import("./core-fg_o3xmJ.js");
		const { LineChart, ScatterChart } = await import("./charts-BstuNsfd.js");
		const { GridComponent, TooltipComponent, LegendComponent, MarkLineComponent, MarkPointComponent, GraphicComponent } = await import("./components-CpGqNjDG.js");
		const { CanvasRenderer } = await import("./renderers-DtxFY9_W.js");
		echarts.use([
			LineChart,
			ScatterChart,
			GridComponent,
			TooltipComponent,
			LegendComponent,
			MarkLineComponent,
			MarkPointComponent,
			GraphicComponent,
			CanvasRenderer
		]);
		return echarts;
	})();
	return echartsPromise;
}
function compactNumber(value) {
	const n = Number(value) || 0;
	if (Math.abs(n) >= 1e8) return (n / 1e8).toFixed(2) + "亿";
	if (Math.abs(n) >= 1e4) return (n / 1e4).toFixed(1) + "万";
	return Math.round(n).toLocaleString("zh-CN");
}
function axisMoney(currency, cnyValue) {
	const n = currency.code === "USD" ? (Number(cnyValue) || 0) / (currency.rate || 1) : Number(cnyValue) || 0;
	if (currency.code === "USD") {
		if (Math.abs(n) >= 1) return currency.symbol + n.toFixed(2);
		if (Math.abs(n) >= .01) return currency.symbol + n.toFixed(4);
		return currency.symbol + n.toFixed(5);
	}
	if (Math.abs(n) >= 1) return currency.symbol + n.toFixed(2);
	return currency.symbol + n.toFixed(4);
}
async function initChart(id, echarts) {
	const el = getDoc$7().getElementById(id);
	if (!el) return null;
	if (!el.clientWidth || !el.clientHeight) return null;
	if (instances[id]) {
		try {
			instances[id].dispose();
		} catch {}
		delete instances[id];
	}
	try {
		const existing = echarts.getInstanceByDom?.(el);
		if (existing) existing.dispose();
	} catch {}
	el.innerHTML = "";
	const chart = echarts.init(el);
	instances[id] = chart;
	registerChartTooltipDismiss(chart);
	return chart;
}
function ensureResizeObserver() {
	if (resizeObserver || typeof ResizeObserver === "undefined") return;
	const doc = getDoc$7();
	const targets = [
		"aus-forecast-main-chart",
		"aus-forecast-hit-chart",
		"aus-forecast-cost-chart"
	];
	const observed = [];
	for (const id of targets) {
		const el = doc.getElementById(id);
		if (el) observed.push(el);
	}
	if (!observed.length) return;
	resizeObserver = new ResizeObserver(() => {
		try {
			resizeForecastCharts();
		} catch {}
	});
	observed.forEach((el) => resizeObserver.observe(el));
	if (!resizeBound) {
		resizeBound = true;
		try {
			window.addEventListener("resize", () => {
				try {
					resizeForecastCharts();
				} catch {}
			});
			const parentWindow = window.parent;
			if (parentWindow && parentWindow !== window && parentWindow.addEventListener) parentWindow.addEventListener("resize", () => {
				try {
					resizeForecastCharts();
				} catch {}
			});
		} catch {}
	}
}
function resizeForecastCharts() {
	for (const id of Object.keys(instances)) try {
		instances[id]?.resize();
	} catch {}
}
function disposeForecastCharts() {
	for (const id of Object.keys(instances)) {
		try {
			instances[id]?.dispose();
		} catch {}
		delete instances[id];
	}
	if (resizeObserver) {
		try {
			resizeObserver.disconnect();
		} catch {}
		resizeObserver = null;
	}
}
/** 历史轮次的中位间隔（ms），用于给预测轮次估个大致时刻 */
function medianInterval(history) {
	const diffs = [];
	for (let i = 1; i < history.length; i += 1) {
		const prev = Number(history[i - 1]?.timestamp) || 0;
		const cur = Number(history[i]?.timestamp) || 0;
		const diff = cur - prev;
		if (prev > 0 && cur > 0 && diff > 0) diffs.push(diff);
	}
	if (!diffs.length) return 0;
	diffs.sort((a, b) => a - b);
	return diffs[Math.floor(diffs.length / 2)];
}
/**
* X 轴标签保持 #N 紧凑，tips 给出悬浮窗标题：
* 历史轮次用真实时间戳，预测轮次按中位间隔推算「预计」时刻。
*/
function buildLabels(series) {
	const labels = [...series.history.map((point) => `#${point.round}`), ...series.future.map((point) => `+${point.round - series.currentRound}`)];
	const interval = medianInterval(series.history);
	const lastTs = Number(series.history[series.history.length - 1]?.timestamp) || 0;
	const historyTips = series.history.map((point) => {
		const time = chartDateTime(Number(point.timestamp) || 0);
		return time ? `第 ${point.round} 轮 · ${time}` : `第 ${point.round} 轮`;
	});
	const futureTips = series.future.map((point, index) => {
		const estimated = lastTs && interval ? chartDateTime(lastTs + interval * (index + 1)) : "";
		const head = `第 ${point.round} 轮（预测）`;
		return estimated ? `${head} · 预计 ${estimated}` : head;
	});
	return {
		labels,
		tips: [...historyTips, ...futureTips],
		historyLength: series.history.length,
		futureLength: series.future.length
	};
}
function futureOnlySeries(historyLength, futureValues, connection) {
	const result = new Array(historyLength + futureValues.length).fill(null);
	if (historyLength > 0 && connection != null) result[historyLength - 1] = connection;
	for (let i = 0; i < futureValues.length; i += 1) result[historyLength + i] = futureValues[i];
	return result;
}
function baseAxisStyle(border, text3) {
	return {
		axisLine: { lineStyle: { color: border } },
		axisTick: { show: false },
		axisLabel: {
			color: text3,
			fontSize: 12,
			hideOverlap: true
		}
	};
}
function compactionTooltip(point) {
	if (!point) return "";
	const unit = tokenUnitOf(state$2.settings);
	return `<div style="font-size:11px;color:#9CA3AF;">压缩前 ${formatToken(point.before, unit)} → 后 ${formatToken(point.after, unit)}（降 ${Math.round(point.dropPct * 100)}%）</div>`;
}
async function renderMainChart(echarts, options) {
	const chart = await initChart("aus-forecast-main-chart", echarts);
	if (!chart) return;
	const { series, ctxLimit, currency, formatCost } = options;
	const { labels, tips, historyLength } = buildLabels(series);
	if (!labels.length) return;
	const border = themeColor("--ds-border", "#E5E7EB");
	const text3 = themeColor("--ds-text-3", "#9CA3AF");
	const text = themeColor("--ds-text", "#111827");
	const cardInner = themeColor("--ds-card-inner", "#FFFFFF");
	const hasCacheData = series.hit.hasData;
	const hasUnknownInput = series.history.some((point) => point.hitRate == null);
	const historyUnknown = series.history.map((point) => point.hitRate == null ? point.input : 0);
	const historyHit = series.history.map((point) => point.hitRate == null ? 0 : point.hit);
	const historyMiss = series.history.map((point) => point.hitRate == null ? 0 : point.miss);
	const historyInput = series.history.map((point) => point.input);
	const historyOutput = series.history.map((point) => point.output);
	const historyCost = series.history.map((point) => point.cost);
	const futureInput = series.future.map((point) => point.input);
	const futureOutput = series.future.map((point) => point.output);
	const futureCost = series.future.map((point) => point.cost ?? 0);
	const lastInput = historyLength ? historyInput[historyLength - 1] : null;
	const lastOutput = historyLength ? historyOutput[historyLength - 1] : null;
	const lastCost = historyLength ? historyCost[historyLength - 1] : null;
	const predInput = futureOnlySeries(historyLength, futureInput, lastInput);
	const predOutput = futureOnlySeries(historyLength, futureOutput, lastOutput);
	const predCost = series.future.some((point) => point.cost != null) ? futureOnlySeries(historyLength, futureCost, lastCost) : null;
	const bandLow = futureOnlySeries(historyLength, series.future.map((point) => point.inputLow), lastInput);
	const bandHigh = futureOnlySeries(historyLength, series.future.map((point) => Math.max(0, point.inputHigh - point.inputLow)), 0);
	const historyCompactions = series.history.filter((point) => point.compaction).map((point) => {
		const detail = series.compactions.find((item) => item.round === point.round);
		return {
			value: [`#${point.round}`, point.input],
			compaction: detail
		};
	});
	const futureCompactions = series.future.filter((point) => point.compaction).map((point) => ({
		value: [`+${point.round - series.currentRound}`, point.input],
		compaction: null
	}));
	const markLineData = [];
	for (const compaction of series.compactions) markLineData.push({
		xAxis: `#${compaction.round}`,
		lineStyle: {
			color: "#F59E0B",
			width: 1,
			type: "dashed",
			opacity: .45
		},
		label: { show: false }
	});
	for (const point of series.future.filter((item) => item.compaction)) markLineData.push({
		xAxis: `+${point.round - series.currentRound}`,
		lineStyle: {
			color: "#F59E0B",
			width: 1,
			type: "dotted",
			opacity: .6
		},
		label: { show: false }
	});
	if (ctxLimit != null) markLineData.push({
		yAxis: ctxLimit,
		lineStyle: {
			color: "#DC2626",
			width: 1,
			type: "dashed",
			opacity: .75
		},
		label: {
			show: true,
			position: "insideEndTop",
			formatter: `参考上限 ${compactNumber(ctxLimit)}`,
			color: "#DC2626",
			fontSize: 10
		}
	});
	const markArea = historyLength && series.future.length ? {
		silent: true,
		itemStyle: { color: "rgba(16, 185, 129, 0.06)" },
		label: { show: false },
		data: [[{ xAxis: labels[historyLength - 1] }, { xAxis: labels[labels.length - 1] }]]
	} : void 0;
	const legendData = [
		...hasCacheData ? ["历史输入(命中)", "历史输入(未命中)"] : [],
		...hasUnknownInput ? ["历史输入(命中未知)"] : [],
		"历史输出",
		...series.future.length ? ["预测输入", "预测输出"] : [],
		...predCost ? ["历史成本", "预测成本"] : [],
		...historyCompactions.length ? ["历史压缩"] : [],
		...futureCompactions.length ? ["预测压缩"] : []
	];
	const hasCost = predCost != null;
	const yAxis = [{
		type: "value",
		name: "tokens",
		position: "left",
		nameTextStyle: {
			color: text3,
			fontSize: 11
		},
		axisLine: { show: false },
		splitLine: { lineStyle: { color: border } },
		axisLabel: {
			color: text3,
			fontSize: 12,
			formatter: (value) => compactNumber(value)
		}
	}];
	if (hasCost) yAxis.push({
		type: "value",
		name: currency.code,
		position: "right",
		nameTextStyle: {
			color: text3,
			fontSize: 11
		},
		axisLine: { show: false },
		splitLine: { show: false },
		axisLabel: {
			color: text3,
			fontSize: 12,
			formatter: (value) => axisMoney(currency, value)
		}
	});
	const markLineOption = markLineData.length ? {
		silent: true,
		symbol: "none",
		data: markLineData
	} : void 0;
	const missSeries = {
		name: "历史输入(未命中)",
		type: "line",
		stack: "input",
		data: historyMiss,
		smooth: false,
		showSymbol: false,
		lineStyle: {
			width: 1,
			color: TOKEN_SERIES_COLORS.miss
		},
		itemStyle: { color: TOKEN_SERIES_COLORS.miss },
		areaStyle: { color: "rgba(96, 179, 254, 0.32)" },
		sampling: "lttb"
	};
	const unknownSeries = {
		name: "历史输入(命中未知)",
		type: "line",
		stack: "input",
		data: historyUnknown,
		smooth: false,
		showSymbol: false,
		lineStyle: {
			width: 1,
			color: "#9CA3AF"
		},
		itemStyle: { color: "#9CA3AF" },
		areaStyle: { color: "rgba(156, 163, 175, 0.28)" },
		sampling: "lttb"
	};
	const hitSeries = {
		name: "历史输入(命中)",
		type: "line",
		stack: "input",
		data: historyHit,
		smooth: false,
		showSymbol: false,
		lineStyle: {
			width: 1,
			color: TOKEN_SERIES_COLORS.hit
		},
		itemStyle: { color: TOKEN_SERIES_COLORS.hit },
		areaStyle: { color: "rgba(160, 220, 253, 0.38)" },
		sampling: "lttb"
	};
	const seriesOption = [];
	if (hasCacheData) {
		seriesOption.push(missSeries);
		if (hasUnknownInput) seriesOption.push(unknownSeries);
		seriesOption.push({
			...hitSeries,
			markLine: markLineOption,
			markArea
		});
	} else seriesOption.push({
		...unknownSeries,
		markLine: markLineOption,
		markArea
	});
	seriesOption.push({
		name: "历史输出",
		type: "line",
		data: historyOutput,
		smooth: false,
		showSymbol: false,
		lineStyle: {
			width: 1.6,
			color: TOKEN_SERIES_COLORS.output
		},
		itemStyle: { color: TOKEN_SERIES_COLORS.output },
		sampling: "lttb"
	});
	if (series.future.length) seriesOption.push({
		name: "预测输入",
		type: "line",
		data: predInput,
		smooth: false,
		showSymbol: false,
		lineStyle: {
			width: 1.8,
			color: TOKEN_SERIES_COLORS.hit,
			type: "dashed"
		},
		itemStyle: { color: TOKEN_SERIES_COLORS.hit }
	}, {
		name: "预测输出",
		type: "line",
		data: predOutput,
		smooth: false,
		showSymbol: false,
		lineStyle: {
			width: 1.4,
			color: TOKEN_SERIES_COLORS.output,
			type: "dashed"
		},
		itemStyle: { color: TOKEN_SERIES_COLORS.output }
	}, {
		name: "__bandLow",
		type: "line",
		stack: "band",
		data: bandLow,
		showSymbol: false,
		lineStyle: { opacity: 0 },
		areaStyle: { opacity: 0 },
		silent: true,
		tooltip: { show: false }
	}, {
		name: "__bandHigh",
		type: "line",
		stack: "band",
		data: bandHigh,
		showSymbol: false,
		lineStyle: { opacity: 0 },
		areaStyle: { color: "rgba(11, 162, 94, 0.12)" },
		silent: true,
		tooltip: { show: false }
	});
	if (predCost) seriesOption.push({
		name: "历史成本",
		type: "line",
		yAxisIndex: 1,
		data: historyCost,
		smooth: false,
		showSymbol: false,
		lineStyle: {
			width: 1.8,
			color: "#FF6A00"
		},
		itemStyle: { color: "#FF6A00" },
		sampling: "lttb"
	}, {
		name: "预测成本",
		type: "line",
		yAxisIndex: 1,
		data: predCost,
		smooth: false,
		showSymbol: false,
		lineStyle: {
			width: 1.8,
			color: "#FF6A00",
			type: "dashed"
		},
		itemStyle: { color: "#FF6A00" }
	});
	if (historyCompactions.length) seriesOption.push({
		name: "历史压缩",
		type: "scatter",
		data: historyCompactions,
		symbol: "triangle",
		symbolSize: 9,
		itemStyle: { color: "#F59E0B" },
		z: 8
	});
	if (futureCompactions.length) seriesOption.push({
		name: "预测压缩",
		type: "scatter",
		data: futureCompactions,
		symbol: "diamond",
		symbolSize: 8,
		itemStyle: {
			color: "#F59E0B",
			opacity: .8
		},
		z: 8
	});
	const maxLabels = 12;
	const interval = labels.length <= maxLabels ? 0 : Math.ceil(labels.length / maxLabels) - 1;
	chart.setOption({
		animation: false,
		backgroundColor: "transparent",
		legend: {
			type: "scroll",
			top: 0,
			left: 0,
			right: 0,
			data: legendData,
			textStyle: {
				color: text3,
				fontSize: 11
			},
			itemWidth: 14,
			itemHeight: 8,
			pageIconColor: text3,
			pageIconInactiveColor: border,
			pageTextStyle: {
				color: text3,
				fontSize: 11
			}
		},
		tooltip: {
			trigger: "axis",
			backgroundColor: cardInner,
			borderColor: border,
			borderWidth: 1,
			...CHART_TOOLTIP_CONFIG,
			textStyle: {
				color: text,
				fontSize: 12
			},
			axisPointer: {
				type: "line",
				lineStyle: { color: border }
			},
			formatter: (params) => {
				if (!Array.isArray(params) || !params.length) return "";
				const index = params[0].dataIndex;
				const label = labels[index] || "";
				const isFuture = index >= historyLength;
				const roundNumber = isFuture ? series.currentRound + (index - historyLength) + 1 : index + 1;
				let html = `<div style="font-weight:600;margin-bottom:6px;">${tips[index] || `第 ${roundNumber} 轮${isFuture ? "（预测）" : ""}`}</div>`;
				for (const param of params) {
					if (!param || String(param.seriesName).startsWith("__")) continue;
					if (param.seriesName === "历史压缩" || param.seriesName === "预测压缩") continue;
					const value = Array.isArray(param.value) ? param.value[1] : param.value;
					if (value == null || !Number.isFinite(Number(value))) continue;
					const display = param.seriesName.includes("成本") ? formatCost(Number(value), 4) : formatToken(Number(value), tokenUnitOf(state$2.settings)) + " tok";
					html += `<div style="display:flex;align-items:center;gap:6px;line-height:1.7;"><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${param.color};"></span><span>${param.seriesName}</span><span style="margin-left:auto;font-weight:600;">${display}</span></div>`;
				}
				const hitPoint = historyCompactions.find((point) => point.value[0] === label);
				if (hitPoint?.compaction) html += compactionTooltip(hitPoint.compaction);
				if (futureCompactions.find((point) => point.value[0] === label)) html += "<div style=\"font-size:11px;color:#F59E0B;\">预测压缩点（按历史压缩节奏）</div>";
				return `<div style="padding:2px 4px;min-width:190px;">${html}</div>`;
			}
		},
		grid: {
			left: 52,
			right: hasCost ? 58 : 20,
			top: 42,
			bottom: 30
		},
		xAxis: {
			type: "category",
			data: labels,
			boundaryGap: false,
			...baseAxisStyle(border, text3),
			axisLabel: {
				color: text3,
				fontSize: 12,
				interval,
				hideOverlap: true
			}
		},
		yAxis,
		series: seriesOption
	}, true);
}
async function renderHitChart(echarts, options) {
	if (!options.series.hit.hasData) {
		disposeChart("aus-forecast-hit-chart");
		return;
	}
	const chart = await initChart("aus-forecast-hit-chart", echarts);
	if (!chart) return;
	const { series } = options;
	const { labels, tips, historyLength } = buildLabels(series);
	if (!labels.length) return;
	const border = themeColor("--ds-border", "#E5E7EB");
	const text3 = themeColor("--ds-text-3", "#9CA3AF");
	const text = themeColor("--ds-text", "#111827");
	const cardInner = themeColor("--ds-card-inner", "#FFFFFF");
	const historyRate = series.history.map((point) => point.hitRate == null ? null : point.hitRate * 100);
	const lastRate = historyLength ? historyRate[historyLength - 1] : null;
	const futureRate = futureOnlySeries(historyLength, series.future.map((point) => point.hitRate * 100), lastRate);
	const fallbackLine = !series.hit.hasData ? [{
		yAxis: series.hit.rate * 100,
		lineStyle: {
			color: "#0BA25E",
			width: 1,
			type: "dashed",
			opacity: .7
		},
		label: {
			show: true,
			position: "insideEndTop",
			formatter: `回退命中率 ${Math.round(series.hit.rate * 100)}%`,
			color: "#0BA25E",
			fontSize: 10
		}
	}] : [];
	const compactionLines = series.compactions.map((point) => ({
		xAxis: `#${point.round}`,
		lineStyle: {
			color: "#F59E0B",
			width: 1,
			type: "dashed",
			opacity: .35
		},
		label: { show: false }
	}));
	const interval = labels.length <= 12 ? 0 : Math.ceil(labels.length / 12) - 1;
	chart.setOption({
		animation: false,
		backgroundColor: "transparent",
		tooltip: {
			trigger: "axis",
			backgroundColor: cardInner,
			borderColor: border,
			borderWidth: 1,
			...CHART_TOOLTIP_CONFIG,
			textStyle: {
				color: text,
				fontSize: 12
			},
			formatter: (params) => {
				if (!Array.isArray(params) || !params.length) return "";
				const index = params[0].dataIndex;
				labels[index];
				const isFuture = index >= historyLength;
				let html = `<div style="font-weight:600;margin-bottom:4px;">${tips[index] || `第 ${isFuture ? series.currentRound + (index - historyLength) + 1 : index + 1} 轮${isFuture ? "（预测）" : ""}`}</div>`;
				for (const param of params) {
					if (!param || String(param.seriesName).startsWith("__")) continue;
					const value = Array.isArray(param.value) ? param.value[1] : param.value;
					if (value == null || !Number.isFinite(Number(value))) continue;
					html += `<div style="display:flex;align-items:center;gap:6px;"><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${param.color};"></span><span>${param.seriesName}</span><span style="margin-left:auto;font-weight:600;">${Number(value).toFixed(1)}%</span></div>`;
				}
				return `<div style="padding:2px 4px;min-width:160px;">${html}</div>`;
			}
		},
		grid: {
			left: 42,
			right: 18,
			top: 18,
			bottom: 26
		},
		xAxis: {
			type: "category",
			data: labels,
			boundaryGap: false,
			...baseAxisStyle(border, text3),
			axisLabel: {
				color: text3,
				fontSize: 12,
				interval,
				hideOverlap: true
			}
		},
		yAxis: {
			type: "value",
			min: 0,
			max: 100,
			axisLine: { show: false },
			splitLine: { lineStyle: { color: border } },
			axisLabel: {
				color: text3,
				fontSize: 12,
				formatter: (value) => `${value}%`
			}
		},
		series: [{
			name: "缓存命中率",
			type: "line",
			data: historyRate,
			showSymbol: false,
			connectNulls: false,
			lineStyle: {
				width: 1.8,
				color: "#0BA25E"
			},
			itemStyle: { color: "#0BA25E" },
			markLine: {
				silent: true,
				symbol: "none",
				data: [...compactionLines, ...fallbackLine]
			}
		}, ...series.future.length ? [{
			name: "预测命中率",
			type: "line",
			data: futureRate,
			showSymbol: false,
			lineStyle: {
				width: 1.8,
				color: "#0BA25E",
				type: "dashed"
			},
			itemStyle: { color: "#0BA25E" }
		}] : []]
	}, true);
}
function disposeChart(id) {
	const chart = instances[id];
	if (chart) {
		try {
			chart.dispose();
		} catch {}
		delete instances[id];
	}
	const el = getDoc$7().getElementById(id);
	if (el) el.innerHTML = "";
}
async function renderCostChart(echarts, options) {
	const chart = await initChart("aus-forecast-cost-chart", echarts);
	if (!chart) return;
	const { series, currency, formatCost } = options;
	const { labels, tips, historyLength } = buildLabels(series);
	if (!labels.length) return;
	const border = themeColor("--ds-border", "#E5E7EB");
	const text3 = themeColor("--ds-text-3", "#9CA3AF");
	const text = themeColor("--ds-text", "#111827");
	const cardInner = themeColor("--ds-card-inner", "#FFFFFF");
	if (!series.future.some((point) => point.cost != null)) {
		chart.setOption({
			animation: false,
			backgroundColor: "transparent",
			graphic: [{
				type: "text",
				left: "center",
				top: "middle",
				style: {
					text: "未配置价格，无法估算成本",
					fill: text3,
					fontSize: 12
				}
			}],
			xAxis: {
				type: "category",
				data: labels,
				show: false
			},
			yAxis: {
				type: "value",
				show: false
			},
			series: []
		}, true);
		return;
	}
	const historyCumulative = series.history.map((point) => point.cumulativeCost);
	const lastCumulative = historyLength ? historyCumulative[historyLength - 1] : 0;
	const futureCumulative = futureOnlySeries(historyLength, series.future.map((point) => point.cumulativeCost ?? lastCumulative), lastCumulative);
	const futureTotal = series.future.reduce((sum, point) => sum + (point.cost ?? 0), 0);
	const interval = labels.length <= 12 ? 0 : Math.ceil(labels.length / 12) - 1;
	chart.setOption({
		animation: false,
		backgroundColor: "transparent",
		tooltip: {
			trigger: "axis",
			backgroundColor: cardInner,
			borderColor: border,
			borderWidth: 1,
			...CHART_TOOLTIP_CONFIG,
			textStyle: {
				color: text,
				fontSize: 12
			},
			formatter: (params) => {
				if (!Array.isArray(params) || !params.length) return "";
				const index = params[0].dataIndex;
				const isFuture = index >= historyLength;
				let html = `<div style="font-weight:600;margin-bottom:4px;">${tips[index] || `第 ${isFuture ? series.currentRound + (index - historyLength) + 1 : index + 1} 轮${isFuture ? "（预测）" : ""}`}</div>`;
				for (const param of params) {
					const value = Array.isArray(param.value) ? param.value[1] : param.value;
					if (value == null || !Number.isFinite(Number(value))) continue;
					html += `<div style="display:flex;align-items:center;gap:6px;"><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${param.color};"></span><span>${param.seriesName}</span><span style="margin-left:auto;font-weight:600;">${formatCost(Number(value), 4)}</span></div>`;
				}
				return `<div style="padding:2px 4px;min-width:170px;">${html}</div>`;
			}
		},
		graphic: futureTotal > 0 ? [{
			type: "text",
			right: 10,
			top: 0,
			style: {
				text: `未来 ${series.future.length} 轮 ≈ ${formatCost(futureTotal, 4)}`,
				fill: text3,
				fontSize: 11
			}
		}] : void 0,
		grid: {
			left: 58,
			right: 22,
			top: 28,
			bottom: 26
		},
		xAxis: {
			type: "category",
			data: labels,
			boundaryGap: false,
			...baseAxisStyle(border, text3),
			axisLabel: {
				color: text3,
				fontSize: 12,
				interval,
				hideOverlap: true
			}
		},
		yAxis: {
			type: "value",
			axisLine: { show: false },
			splitLine: { lineStyle: { color: border } },
			axisLabel: {
				color: text3,
				fontSize: 12,
				formatter: (value) => axisMoney(currency, value)
			}
		},
		series: [{
			name: "累计成本",
			type: "line",
			data: historyCumulative,
			showSymbol: false,
			smooth: false,
			lineStyle: {
				width: 1.8,
				color: "#FF6A00"
			},
			itemStyle: { color: "#FF6A00" },
			areaStyle: { color: "rgba(255, 106, 0, 0.12)" },
			sampling: "lttb"
		}, {
			name: "预测累计成本",
			type: "line",
			data: futureCumulative,
			showSymbol: false,
			lineStyle: {
				width: 1.8,
				color: "#FF6A00",
				type: "dashed"
			},
			itemStyle: { color: "#FF6A00" }
		}]
	}, true);
}
async function renderForecastCharts(options) {
	let echarts;
	try {
		echarts = await loadECharts();
	} catch (error) {
		console.error("[Api-Usage] 预测图表加载失败", error);
		return;
	}
	ensureResizeObserver();
	await Promise.all([
		renderMainChart(echarts, options),
		renderHitChart(echarts, options),
		renderCostChart(echarts, options)
	]);
}
//#endregion
//#region src/ui/forecast-view.ts
var PREFS_KEY = "aus_forecast_prefs_v1";
var HORIZONS = [
	5,
	10,
	20,
	50,
	100
];
var selectedForecastKey = "__current__";
var selectedForecastModel = null;
var horizon = 10;
var hitMode = "global";
var manualHitRate = 50;
var compactionEnabled = true;
var efficiencyScope = "all";
var showTop = false;
var openDropdown = null;
var renderToken$2 = 0;
var globalCloseBound = false;
var hitRefreshTimer = null;
var lastFullHistory = [];
var lastEffectiveHistory = [];
var lastEfficiencyHistory = [];
var lastEfficiencyLabel = "全部历史";
var efficiencySort = null;
function getDoc$6() {
	return window.parent?.document ?? document;
}
function currentChatId() {
	try {
		return (globalThis.SillyTavern?.getContext?.())?.getCurrentChatId?.() || null;
	} catch {
		return null;
	}
}
function loadPreferences() {
	try {
		const raw = localStorage.getItem(PREFS_KEY);
		if (!raw) return;
		const parsed = JSON.parse(raw);
		if (HORIZONS.includes(Number(parsed.horizon))) horizon = Number(parsed.horizon);
		if (parsed.hitMode === "global" || parsed.hitMode === "model" || parsed.hitMode === "manual") hitMode = parsed.hitMode;
		const manual = Number(parsed.manualHit);
		if (Number.isFinite(manual)) manualHitRate = Math.max(0, Math.min(100, manual));
		if (typeof parsed.compaction === "boolean") compactionEnabled = parsed.compaction;
		if (parsed.scope === "all" || parsed.scope === "chat") efficiencyScope = parsed.scope;
		if (typeof parsed.showTop === "boolean") showTop = parsed.showTop;
	} catch {}
}
function savePreferences() {
	try {
		const prefs = {
			horizon,
			hitMode,
			manualHit: manualHitRate,
			compaction: compactionEnabled,
			scope: efficiencyScope,
			showTop
		};
		localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
	} catch {}
}
function balanceNum() {
	const ignored = new Set(state$2.walletIgnored || []);
	const selected = String(state$2.settings.overviewWalletId || "all");
	const wallets = (state$2.wallets || []).filter((wallet) => !ignored.has(wallet.id));
	const target = selected === "all" ? wallets : wallets.filter((wallet) => wallet.id === selected);
	let total = null;
	for (const wallet of target) {
		const value = walletBalanceToCny(wallet, getWalletExchangeRate());
		if (value == null) continue;
		total = (total ?? 0) + value;
	}
	if (total == null) {
		const fallback = state$2.customBalance || state$2.balance?.balance;
		if (fallback == null || fallback === "") return null;
		const value = parseFloat(String(fallback));
		if (Number.isFinite(value)) total = value;
	}
	return total;
}
function getRecordedChatsForForecast(list) {
	const map = /* @__PURE__ */ new Map();
	for (const entry of list || []) {
		const chatId = entry.chatId ?? null;
		const chatName = entry.chatName ?? null;
		const key = chatId ?? "__null__";
		const timestamp = Number(entry?.timestamp) || 0;
		if (!map.has(key)) map.set(key, {
			chatId,
			chatName,
			lastSeen: timestamp,
			count: 1
		});
		else {
			const current = map.get(key);
			current.count += 1;
			if (timestamp >= current.lastSeen && chatName) current.chatName = chatName;
			if (timestamp > current.lastSeen) current.lastSeen = timestamp;
		}
	}
	return Array.from(map.values()).sort((a, b) => b.lastSeen - a.lastSeen).map((value) => {
		let display = value.chatName || "";
		if (!display) {
			if (value.chatId) display = value.chatId.length > 18 ? value.chatId.slice(0, 8) + "…" + value.chatId.slice(-4) : value.chatId;
			else display = "未分组/旧数据";
		}
		return {
			chatId: value.chatId,
			chatName: value.chatName,
			displayName: display,
			count: value.count
		};
	});
}
function getEffectiveHist(fullHist) {
	if (selectedForecastKey === "__all__") return fullHist.slice();
	if (selectedForecastKey === "__current__") return getCurrentChatHist(fullHist);
	if (selectedForecastKey === "__null__") return fullHist.filter((entry) => !entry.chatId);
	return fullHist.filter((entry) => (entry.chatId ?? null) === selectedForecastKey);
}
function getCurrentChatHist(fullHist) {
	const current = currentChatId();
	if (!current) return [];
	return fullHist.filter((entry) => (entry.chatId ?? null) === current);
}
function getForecastLabel(fullHist) {
	if (selectedForecastKey === "__current__") return currentChatId() ? "当前对话" : "当前对话（未打开）";
	if (selectedForecastKey === "__all__") return "全部";
	if (selectedForecastKey === "__null__") return "未分组/旧数据";
	return getRecordedChatsForForecast(fullHist).find((chat) => (chat.chatId ?? "__null__") === selectedForecastKey)?.displayName || selectedForecastKey;
}
function getModelOptions(history) {
	const map = /* @__PURE__ */ new Map();
	for (const entry of history || []) {
		const model = entry?.model;
		if (!model) continue;
		const timestamp = Number(entry?.timestamp) || 0;
		const current = map.get(model);
		if (current) {
			current.count += 1;
			if (timestamp > current.lastSeen) current.lastSeen = timestamp;
		} else map.set(model, {
			model,
			count: 1,
			lastSeen: timestamp
		});
	}
	return Array.from(map.values()).sort((a, b) => b.lastSeen - a.lastSeen);
}
function latestEntryForModel(history, model) {
	if (!history.length) return null;
	if (!model) return [...history].sort((a, b) => (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0)).slice(-1)[0] || null;
	const filtered = history.filter((entry) => entry.model === model);
	if (!filtered.length) return null;
	return [...filtered].sort((a, b) => (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0)).slice(-1)[0] || null;
}
function averageIntervalMs(history) {
	if (history.length < 2) return 0;
	const sorted = [...history].sort((a, b) => (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0)).slice(-21);
	const diffs = [];
	for (let i = 1; i < sorted.length; i += 1) {
		const diff = (Number(sorted[i].timestamp) || 0) - (Number(sorted[i - 1].timestamp) || 0);
		if (diff > 0) diffs.push(diff);
	}
	return diffs.length ? diffs.reduce((a, b) => a + b, 0) / diffs.length : 0;
}
function resolvePriceContext(history, model) {
	if (!model) return null;
	const latest = latestEntryForModel(history, model);
	if (!latest && !history.length) return null;
	const wallet = findWalletForHistory(state$2.wallets || [], latest || history[history.length - 1] || {});
	const walletModel = findWalletModel(wallet, model);
	const pricing = getPricing(model, state$2.settings, wallet);
	const pending = pricing?.pending === true;
	const avgInterval = averageIntervalMs(history);
	const nextTs = latest?.timestamp ? Number(latest.timestamp) + avgInterval : Date.now();
	const usePeak = pricing?.usePeakPricing !== false && (wallet ? isWalletPeakHour(nextTs, wallet, state$2.settings) : isPeakHour(nextTs, state$2.settings));
	const tier = usePeak ? pricing?.peak : pricing?.offpeak;
	const trio = pending || !tier ? null : {
		hit: Number(tier.hit) || 0,
		miss: Number(tier.miss) || 0,
		output: Number(tier.output) || 0
	};
	return {
		model,
		wallet,
		walletModel,
		pricing,
		trio,
		known: !pending && trio != null,
		usePeak,
		label: pending ? "未配置价格" : pricing?.usePeakPricing === false ? "固定价" : usePeak ? "高峰价" : "低谷价",
		walletLabel: wallet?.name || "未归属钱包",
		nextTs
	};
}
function formatCost(value, digits = 4) {
	try {
		return formatMoney(value || 0, digits);
	} catch {
		return "¥" + (value || 0).toFixed(digits) + " CNY";
	}
}
function compactTok(value) {
	return formatToken(Number(value) || 0, tokenUnitOf(state$2.settings));
}
function pct(value, digits = 1) {
	return (Number(value) * 100).toFixed(digits) + "%";
}
function currencyInfo() {
	const currency = getDisplayCurrency();
	return {
		code: currency.code,
		symbol: currency.symbol,
		rate: currency.rate
	};
}
function hitSourceText(series) {
	switch (series.hit.source) {
		case "data": return series.hit.segmentSamples > 0 ? `自动测算 · 当前段 ${series.hit.segmentSamples} 条记录` : "自动测算 · 对话历史有效样本";
		case "global": return "无缓存数据 · 全站平均";
		case "model": return "无缓存数据 · 同模型平均";
		case "manual": return "无缓存数据 · 手动假设";
		default: return "无缓存数据 · 按 0% 保守估算";
	}
}
function closeAllDropdowns() {
	const doc = getDoc$6();
	for (const name of [
		"chat",
		"model",
		"horizon",
		"hit",
		"scope"
	]) {
		const dropdown = doc.getElementById(`aus-forecast-${name}-dropdown`);
		if (dropdown) dropdown.style.display = "none";
	}
	openDropdown = null;
}
/** 选中某一项后要整页重绘时用：先把五个浮层全部瞬时关掉，重绘留到下一帧。 */
function closeAllDropdownsInstant() {
	const doc = getDoc$6();
	for (const name of [
		"chat",
		"model",
		"horizon",
		"hit",
		"scope"
	]) closeDropdownInstant(doc.getElementById(`aus-forecast-${name}-dropdown`));
	openDropdown = null;
}
function toggleDropdown(name) {
	const doc = getDoc$6();
	if (openDropdown === name) {
		closeAllDropdowns();
		return;
	}
	closeAllDropdowns();
	const dropdown = doc.getElementById(`aus-forecast-${name}-dropdown`);
	if (!dropdown) return;
	dropdown.style.display = "block";
	openDropdown = name;
}
function bindGlobalClose() {
	if (globalCloseBound) return;
	globalCloseBound = true;
	try {
		getDoc$6().addEventListener("click", () => closeAllDropdowns());
	} catch {}
}
function dropdownItem(attr, value, label, active, meta = "") {
	return `<div class="aus-forecast-dropdown-item${active ? " is-active" : ""}" ${attr}="${esc$3(value)}" title="${esc$3(label)}">
    <span class="aus-forecast-dropdown-label">${esc$3(label)}</span>
    ${meta ? `<span class="aus-forecast-dropdown-meta">${esc$3(meta)}</span>` : ""}
  </div>`;
}
function renderChatDropdown(fullHist) {
	const dropdown = getDoc$6().getElementById("aus-forecast-chat-dropdown");
	if (!dropdown) return;
	const allChats = getRecordedChatsForForecast(fullHist);
	const chats = filterPickerRows(allChats);
	let html = dropdownItem("data-fchat", "__current__", "当前对话", selectedForecastKey === "__current__");
	html += dropdownItem("data-fchat", "__all__", "全部", selectedForecastKey === "__all__");
	for (const chat of chats) {
		const key = chat.chatId ?? "__null__";
		html += dropdownItem("data-fchat", key, chat.displayName, selectedForecastKey === key, chat.chatId ? "" : "旧数据");
	}
	if (!chats.length) html += "<div class=\"aus-forecast-dropdown-empty\">" + (allChats.length ? "对话已全部隐藏（可在「对话展示管理」中恢复）" : "暂无对话") + "</div>";
	dropdown.innerHTML = html;
	dropdown.querySelectorAll("[data-fchat]").forEach((el) => {
		el.onclick = (event) => {
			event.stopPropagation();
			selectedForecastKey = el.getAttribute("data-fchat") || "__current__";
			selectedForecastModel = null;
			closeAllDropdownsInstant();
			afterNextPaint(() => renderForecastView());
		};
	});
}
function renderModelDropdown(options) {
	const dropdown = getDoc$6().getElementById("aus-forecast-model-dropdown");
	if (!dropdown) return;
	const visible = filterModelPickerRows(options, (item) => item.model);
	const shown = visible.length ? visible : options;
	const hiddenNote = visible.length && visible.length < options.length ? "<div class=\"aus-forecast-dropdown-empty\">其余 " + (options.length - visible.length) + " 个模型已隐藏（可在「模型展示管理」中恢复）</div>" : "";
	dropdown.innerHTML = (shown.map((item) => dropdownItem("data-fmodel", item.model, item.model, selectedForecastModel === item.model, `${item.count} 轮`)).join("") || "<div class=\"aus-forecast-dropdown-empty\">暂无模型</div>") + hiddenNote;
	dropdown.querySelectorAll("[data-fmodel]").forEach((el) => {
		el.onclick = (event) => {
			event.stopPropagation();
			selectedForecastModel = el.getAttribute("data-fmodel") || null;
			closeAllDropdownsInstant();
			afterNextPaint(() => renderForecastView());
		};
	});
}
function renderHorizonDropdown() {
	const dropdown = getDoc$6().getElementById("aus-forecast-horizon-dropdown");
	if (!dropdown) return;
	dropdown.innerHTML = HORIZONS.map((value) => dropdownItem("data-fhorizon", String(value), `${value} 轮`, horizon === value, value === 10 ? "默认" : "")).join("");
	dropdown.querySelectorAll("[data-fhorizon]").forEach((el) => {
		el.onclick = (event) => {
			event.stopPropagation();
			const value = Number(el.getAttribute("data-fhorizon"));
			if (HORIZONS.includes(value)) horizon = value;
			savePreferences();
			closeAllDropdownsInstant();
			afterNextPaint(() => renderForecastView());
		};
	});
}
function hitModeLabel(mode, globalRate, modelRate) {
	if (mode === "manual") return `手动 ${Math.round(manualHitRate)}%`;
	if (mode === "model") return modelRate == null ? "同模型平均 —" : `同模型平均 ${pct(modelRate)}`;
	return globalRate == null ? "全站平均 —" : `全站平均 ${pct(globalRate)}`;
}
function renderHitControl(fullHist, model, series, globalRate, modelRate) {
	const doc = getDoc$6();
	const host = doc.getElementById("aus-forecast-hit-control");
	if (!host) return;
	if (selectedForecastKey === "__all__" || !model || !series || !series.hit.hasData) {
		host.innerHTML = "";
		return;
	}
	if (series?.hit.hasData) {
		host.innerHTML = `<span class="aus-forecast-badge" title="命中率来自当前对话的缓存命中 token，不提供手动设置">自动测算 · ${pct(series.hit.rate)}</span>`;
		return;
	}
	host.innerHTML = `
    <div class="aus-forecast-picker" style="position:relative;">
      <div id="aus-forecast-hit-btn" class="aus-forecast-pill" title="该对话没有缓存命中数据，可选择平均命中率">
        <span class="aus-forecast-pill-label">平均命中率</span>
        <span class="aus-forecast-pill-value">${esc$3(hitModeLabel(hitMode, globalRate, modelRate))}</span>
        ${icon("chevron-down", 14)}
      </div>
      <div id="aus-forecast-hit-dropdown" class="aus-forecast-dropdown"></div>
    </div>
    ${hitMode === "manual" ? `<div class="aus-forecast-hit-range">
      <input id="aus-forecast-hit-range" type="range" min="0" max="100" value="${Math.round(manualHitRate)}">
      <span id="aus-forecast-hit-range-val">${Math.round(manualHitRate)}%</span>
    </div>` : ""}
  `;
	const button = doc.getElementById("aus-forecast-hit-btn");
	const dropdown = doc.getElementById("aus-forecast-hit-dropdown");
	if (button) button.onclick = (event) => {
		event.stopPropagation();
		toggleDropdown("hit");
	};
	if (dropdown) {
		dropdown.innerHTML = [
			dropdownItem("data-fhit", "global", "全站平均", hitMode === "global", globalRate == null ? "无样本" : pct(globalRate)),
			dropdownItem("data-fhit", "model", "同模型平均", hitMode === "model", modelRate == null ? "无样本" : pct(modelRate)),
			dropdownItem("data-fhit", "manual", "手动假设", hitMode === "manual", `${Math.round(manualHitRate)}%`)
		].join("");
		dropdown.querySelectorAll("[data-fhit]").forEach((el) => {
			el.onclick = (event) => {
				event.stopPropagation();
				const mode = el.getAttribute("data-fhit");
				if (mode === "global" || mode === "model" || mode === "manual") hitMode = mode;
				savePreferences();
				closeAllDropdownsInstant();
				afterNextPaint(() => renderForecastView());
			};
		});
	}
	const range = doc.getElementById("aus-forecast-hit-range");
	const valueLabel = doc.getElementById("aus-forecast-hit-range-val");
	if (range) {
		range.oninput = (event) => {
			event.stopPropagation();
			manualHitRate = Math.max(0, Math.min(100, Number(range.value) || 0));
			if (valueLabel) valueLabel.textContent = `${Math.round(manualHitRate)}%`;
			if (hitRefreshTimer) clearTimeout(hitRefreshTimer);
			hitRefreshTimer = setTimeout(() => {
				savePreferences();
				renderForecastView();
			}, 180);
		};
		range.onchange = () => savePreferences();
	}
}
function renderToolbar(fullHist, effective, modelOptions, model, priceContext, series, globalRate, modelRate) {
	const doc = getDoc$6();
	bindGlobalClose();
	const chatLabel = doc.getElementById("aus-forecast-chat-label");
	if (chatLabel) chatLabel.textContent = getForecastLabel(fullHist);
	renderChatDropdown(fullHist);
	const chatButton = doc.getElementById("aus-forecast-chat-btn");
	if (chatButton) chatButton.onclick = (event) => {
		event.stopPropagation();
		toggleDropdown("chat");
	};
	const modelWrap = doc.getElementById("aus-forecast-model-wrap");
	if (modelWrap) modelWrap.style.display = modelOptions.length > 1 && selectedForecastKey !== "__all__" ? "flex" : "none";
	const modelLabel = doc.getElementById("aus-forecast-model-label");
	if (modelLabel) modelLabel.textContent = model || "—";
	renderModelDropdown(modelOptions);
	const modelButton = doc.getElementById("aus-forecast-model-btn");
	if (modelButton) modelButton.onclick = (event) => {
		event.stopPropagation();
		toggleDropdown("model");
	};
	const horizonLabel = doc.getElementById("aus-forecast-horizon-label");
	if (horizonLabel) horizonLabel.textContent = `${horizon} 轮`;
	renderHorizonDropdown();
	const horizonButton = doc.getElementById("aus-forecast-horizon-btn");
	if (horizonButton) horizonButton.onclick = (event) => {
		event.stopPropagation();
		toggleDropdown("horizon");
	};
	renderHitControl(fullHist, model, series, globalRate, modelRate);
	const compactionToggle = doc.getElementById("aus-forecast-compaction-toggle");
	const compactionLabel = doc.getElementById("aus-forecast-compaction-label");
	if (compactionToggle) {
		compactionToggle.checked = compactionEnabled;
		compactionToggle.onchange = () => {
			compactionEnabled = compactionToggle.checked;
			savePreferences();
			renderForecastView();
		};
	}
	if (compactionLabel) compactionLabel.textContent = series?.compactionForecast.detected ? `压缩情景（检测到 ${series?.compactionForecast.count} 次）` : "压缩情景（未检测到）";
	const sub = doc.getElementById("aus-forecast-sub");
	if (sub) {
		const parts = [];
		if (selectedForecastKey === "__all__") parts.push(`全部历史 ${fullHist.length} 条`, "逐轮预测需选择单个对话");
		else {
			parts.push(`样本 ${effective.length} 轮`);
			if (series) {
				const estimatedRounds = series.prepared.filter((item) => item.estimated).length;
				if (estimatedRounds) parts.push(`含估算 ${estimatedRounds} 轮`);
				parts.push(`当前段 ${series.fit.n} 轮`);
				if (series.compactionForecast.detected) parts.push(`最近压缩第 ${series.compactionForecast.lastRound} 轮`);
			}
			if (priceContext?.known) parts.push(`计价 ${priceContext.walletLabel} · ${model || "—"} · ${priceContext.label}`);
			else parts.push("未配置价格，成本类不可用");
		}
		sub.textContent = parts.join(" · ");
	}
}
function kpiCard(label, value, sub, tone = "default", title = "") {
	return `<div class="ds-card aus-forecast-kpi aus-forecast-kpi-${tone}"${title ? ` title="${esc$3(title)}"` : ""}>
    <div class="aus-forecast-kpi-label">${esc$3(label)}</div>
    <div class="aus-forecast-kpi-value">${value}</div>
    <div class="aus-forecast-kpi-sub">${sub}</div>
  </div>`;
}
function renderKpis(series, priceContext, ctxLimit, options, balance) {
	const host = getDoc$6().getElementById("aus-forecast-kpis");
	if (!host) return;
	const remaining = balance != null ? simulateRemainingRounds(balance, series, options) : null;
	const ctxRounds = contextRoundsFor(series, ctxLimit, options.compaction);
	const futureCost = series.future.reduce((sum, point) => sum + (point.cost ?? 0), 0);
	const futureInput = series.future.reduce((sum, point) => sum + point.input, 0);
	const pricingKnown = priceContext?.known === true;
	const costValue = series.next.cost == null || !pricingKnown ? "—" : formatCost(series.next.cost, 4);
	const costSub = series.next.cost == null || !pricingKnown ? "未配置价格，成本类不可用" : series.next.costLow != null && series.next.costHigh != null ? `区间 ${formatCost(series.next.costLow, 4)} – ${formatCost(series.next.costHigh, 4)}` : "按当前模型与时段价格";
	const ctxCompaction = options.compaction && series.compactionForecast.detected;
	const promptOverLimit = ctxLimit != null && series.currentPrompt > ctxLimit;
	const ctxValue = ctxCompaction ? series.compactionForecast.roundsUntilNext != null ? `距下次压缩 ${series.compactionForecast.roundsUntilNext} 轮` : "距下次压缩 —" : ctxRounds != null ? `${ctxRounds} 轮` : ctxLimit != null && series.fit.delta <= 0 ? "可维持" : "—";
	const ctxSub = ctxCompaction ? `预计第 ${series.compactionForecast.nextRound ?? "—"} 轮 · 本次压缩前 ${series.compactionForecast.period ?? "—"} 轮` : ctxLimit != null ? promptOverLimit ? `当前输入 ${compactTok(series.currentPrompt)} 已超过参考上限 ${compactTok(ctxLimit)} tok` : series.fit.delta <= 0 ? "Δ≈0，上下文不再增长" : `上下文上限 ${compactTok(ctxLimit)} tok` : "上下文上限未知";
	const remainingValue = remaining == null ? "—" : `${remaining.R} 轮`;
	const remainingSub = balance == null ? "未设置余额，可在钱包页填写" : !pricingKnown ? "未配置价格，无法估算" : `区间 ${remaining?.low ?? 0} – ${remaining?.high ?? 0} 轮${remaining?.ctxLimited ? " · 受上下文上限限制" : ""}`;
	const cards = [
		kpiCard("下一轮输入", `${compactTok(series.next.input)} tok`, `区间 ${compactTok(series.next.inputLow)} – ${compactTok(series.next.inputHigh)}`, "default", "基于当前段增长拟合，95% 预测区间"),
		kpiCard("下一轮输出", `${compactTok(series.next.output)} tok`, `非截断样本 ${series.output.samples} 条`, "default", "已剔除截断/异常输出样本"),
		kpiCard("下一轮成本", costValue, costSub, "orange", "按当前计价模型、钱包与下一轮预计时段价格")
	];
	if (series.hit.hasData) cards.push(kpiCard("命中率", pct(series.hit.rate), hitSourceText(series), "green", "有缓存数据时自动测算"));
	cards.push(kpiCard("每轮增量 Δ", `${compactTok(series.fit.delta)} tok/轮`, `当前段 ${series.fit.n} 轮 · ${series.fit.model === "linear" ? "线性拟合" : "近期均值"}`, "default", "当前压缩后段的平均每轮新增"), kpiCard("余额可撑", remainingValue, remainingSub, remaining != null && remaining.R <= 0 ? "red" : "default", "按预测成本逐轮累加，直到余额不足"), kpiCard("上下文可撑", ctxValue, ctxSub, ctxCompaction ? "green" : "default", "未启用压缩预测时按当前 Δ 线性外推"), kpiCard("未来 N 轮总成本", pricingKnown ? formatCost(futureCost, 4) : "—", pricingKnown ? `未来 ${series.future.length} 轮 · 输入 ${compactTok(futureInput)} tok` : "未配置价格，成本类不可用", "orange", "按当前视界累加预测成本"));
	host.innerHTML = cards.join("");
}
function renderHealth(history, model) {
	const host = getDoc$6().getElementById("aus-forecast-health");
	if (!host) return;
	if (!history.length) {
		host.innerHTML = "<div class=\"aus-forecast-empty\">暂无数据</div>";
		return;
	}
	const result = energyScore([...history].sort((a, b) => (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0)), null);
	const colors = {
		A: "#16a34a",
		B: "#22c55e",
		C: "#84cc16",
		D: "#eab308",
		E: "#f97316",
		F: "#ef4444",
		G: "#dc2626"
	};
	const grades = [
		"A",
		"B",
		"C",
		"D",
		"E",
		"F",
		"G"
	];
	const metrics = result.metrics;
	const hasCacheSample = history.some((h) => isReliableCacheSample(h));
	const hasTruncSample = history.some((h) => !isEstimatedEntry(h));
	host.innerHTML = `
    <div class="aus-forecast-health-grades">
      ${grades.map((grade) => `<span class="aus-forecast-grade${grade === result.grade ? " is-current" : ""}" style="background:${colors[grade]};">${grade}</span>`).join("")}
    </div>
    <div class="aus-forecast-health-score">
      <span class="aus-forecast-health-score-value" style="color:${colors[result.grade]};">${result.score.toFixed(0)}</span>
      <span class="aus-forecast-health-score-label">综合评分 · ${result.grade} 级</span>
    </div>
    <div class="aus-forecast-health-metrics">
      <div><span>增速 Δ</span><b>${compactTok(metrics.delta)} tok/轮</b></div>
      <div><span>输出</span><b>${compactTok(metrics.out)} tok/轮</b></div>
      <div><span>效率</span><b>${pct(metrics.efficiency)}</b></div>
      <div><span>命中</span><b>${hasCacheSample ? pct(metrics.hitRate) : "—"}</b></div>
      <div><span>截断</span><b>${hasTruncSample ? pct(metrics.truncRate) : "—"}</b></div>
      <div><span>思维链</span><b>${pct(metrics.thinkRatio)}</b></div>
    </div>
    <div class="aus-forecast-health-foot">样本 ${history.length} 轮 · ${esc$3(model || "—")} · ${esc$3(getForecastLabel(lastFullHistory))}</div>
  `;
}
function renderCompaction(series, options) {
	const host = getDoc$6().getElementById("aus-forecast-compaction");
	if (!host) return;
	const forecast = series.compactionForecast;
	if (!forecast.detected) {
		host.innerHTML = `<div class="aus-forecast-empty">
      未检测到上下文压缩。判定规则：prompt 环比回落 ≥20% 且绝对降幅 ≥1500 tok；若酒馆使用总结/隐藏楼层，压缩点会在这里自动标记。
    </div>`;
		return;
	}
	const list = series.compactions.slice(-3).reverse().map((point) => {
		const gapLabel = point.gapRounds === point.round ? `累计 ${point.gapRounds} 轮` : `间隔 ${point.gapRounds} 轮`;
		return `<div class="aus-forecast-compaction-row">
    <span class="aus-forecast-compaction-round">第 ${point.round} 轮</span>
    <span class="aus-forecast-compaction-change">${compactTok(point.before)} → ${compactTok(point.after)}</span>
    <span class="aus-forecast-compaction-drop">-${Math.round(point.dropPct * 100)}%</span>
    <span class="aus-forecast-compaction-gap">${gapLabel}</span>
  </div>`;
	}).join("");
	host.innerHTML = `
    <div class="aus-forecast-compaction-grid">
      <div><span>本次压缩前</span><b>${forecast.period ?? "—"} 轮</b></div>
      <div><span>压缩后保留</span><b>${forecast.retention != null ? Math.round(forecast.retention * 100) + "%" : "—"}</b></div>
      <div><span>当前段已持续</span><b>${forecast.segmentAge} 轮</b></div>
      <div><span>预计下次压缩</span><b>${forecast.nextRound != null ? `第 ${forecast.nextRound} 轮` : "—"}</b></div>
    </div>
    <div class="aus-forecast-compaction-note">
      ${options.compaction ? `按最近一次压缩前 ${forecast.period ?? "—"} 轮推算，约 ${forecast.roundsUntilNext ?? "—"} 轮后触发。` : "压缩情景已关闭，当前预测按线性外推。"}
      ${forecast.postHitRate != null ? ` 压缩后首轮命中率 ${pct(forecast.postHitRate)}。` : ""}
      ${forecast.medianGap != null ? ` 历史间隔中位 ${forecast.medianGap} 轮。` : ""}
    </div>
    <div class="aus-forecast-compaction-list">${list}</div>
    <div class="aus-forecast-compaction-foot">样本较少时压缩周期仅供参考；预测压缩点会在主图中以橙色虚线标出。</div>
  `;
}
function sortEfficiencyRows(rows) {
	if (!efficiencySort) return rows;
	const { key, dir } = efficiencySort;
	const sign = dir === "asc" ? 1 : -1;
	return [...rows].sort((a, b) => {
		const left = a[key];
		const right = b[key];
		if (left == null && right == null) return 0;
		if (left == null) return 1;
		if (right == null) return -1;
		if (typeof left === "string") return String(left).localeCompare(String(right)) * sign;
		return (Number(left) - Number(right)) * sign;
	});
}
function renderEfficiency(history, scopeLabel) {
	const doc = getDoc$6();
	const host = doc.getElementById("aus-forecast-efficiency");
	const sub = doc.getElementById("aus-forecast-efficiency-sub");
	const scopeButton = doc.getElementById("aus-forecast-scope-btn");
	if (scopeButton) {
		scopeButton.innerHTML = `<span class="aus-forecast-pill-label">范围</span><span class="aus-forecast-pill-value">${scopeLabel}</span>${icon("chevron-down", 14)}`;
		scopeButton.onclick = (event) => {
			event.stopPropagation();
			toggleDropdown("scope");
		};
	}
	const scopeDropdown = doc.getElementById("aus-forecast-scope-dropdown");
	if (scopeDropdown) {
		scopeDropdown.innerHTML = [dropdownItem("data-fscope", "all", "全部历史", efficiencyScope === "all", `${lastFullHistory.length} 条`), dropdownItem("data-fscope", "chat", "当前对话", efficiencyScope === "chat", `${getCurrentChatHist(lastFullHistory).length} 条`)].join("");
		scopeDropdown.querySelectorAll("[data-fscope]").forEach((el) => {
			el.onclick = (event) => {
				event.stopPropagation();
				const value = el.getAttribute("data-fscope");
				if (value === "all" || value === "chat") efficiencyScope = value;
				savePreferences();
				closeAllDropdownsInstant();
				afterNextPaint(() => renderForecastView());
			};
		});
	}
	if (!host) return;
	const rows = computeModelEfficiency(history, { priceForModel: (model) => resolvePriceContext(history, model)?.trio ?? null });
	lastEfficiencyHistory = history;
	lastEfficiencyLabel = scopeLabel;
	if (!rows.length) {
		host.innerHTML = "<div class=\"aus-forecast-empty\">暂无模型效率数据</div>";
		if (sub) sub.textContent = `范围：${scopeLabel} · 暂无记录`;
		return;
	}
	const sorted = sortEfficiencyRows(rows);
	const selectableModels = new Set(getModelOptions(lastEffectiveHistory).map((option) => option.model));
	const pricedCosts = sorted.map((row) => row.costPer1kOutput).filter((value) => value != null && value > 0);
	const maxCost = pricedCosts.length ? Math.max(...pricedCosts) : 0;
	const sortArrow = (key) => {
		if (!efficiencySort || efficiencySort.key !== key) return "<span class=\"aus-forecast-sort-arrow\">↕</span>";
		return `<span class="aus-forecast-sort-arrow is-active">${efficiencySort.dir === "asc" ? "↑" : "↓"}</span>`;
	};
	const header = (key, label) => `<th class="aus-forecast-eff-th" data-sort="${key}">${label}${sortArrow(key)}</th>`;
	const firstPriced = sorted.find((row) => row.costPer1kOutput != null);
	const body = sorted.map((row) => {
		const isBest = firstPriced === row;
		const cost = row.costPer1kOutput == null ? "—" : formatCost(row.costPer1kOutput, 4);
		const width = row.costPer1kOutput != null && maxCost > 0 ? Math.max(3, Math.min(100, row.costPer1kOutput / maxCost * 100)) : 0;
		const hit = row.hitRate == null ? "—" : pct(row.hitRate);
		const saving = row.cacheSaving == null ? "—" : pct(row.cacheSaving);
		const avg = row.avgCost == null ? "—" : formatCost(row.avgCost, 4);
		const ratio = row.ioRatio == null ? "—" : `${row.ioRatio.toFixed(1)} : 1`;
		const selectable = selectableModels.has(row.model);
		return `<tr class="aus-forecast-eff-row${row.model === selectedForecastModel ? " is-selected" : ""}" data-eff-model="${esc$3(row.model)}" title="${selectable ? "点击切换为计价模型" : "该模型不在当前对话中，仅作全量对比"}">
      <td><div class="aus-forecast-eff-model"><span>${esc$3(row.model)}</span>${isBest ? "<span class=\"aus-forecast-eff-best\">最省</span>" : ""}</div></td>
      <td>${row.rounds}</td>
      <td>${ratio}</td>
      <td><div class="aus-forecast-eff-cost"><span>${cost}</span><span class="aus-forecast-eff-bar"><i style="width:${width}%"></i></span></div></td>
      <td>${hit}</td>
      <td>${saving}</td>
      <td>${avg}</td>
    </tr>`;
	}).join("");
	host.innerHTML = `<div class="aus-forecast-eff-wrap">
    <table class="aus-forecast-eff-table">
      <thead><tr>
        <th class="aus-forecast-eff-th" data-sort="model">模型${sortArrow("model")}</th>
        ${header("rounds", "轮次")}
        ${header("ioRatio", "输入/输出")}
        ${header("costPer1kOutput", "每 1k 输出成本")}
        ${header("hitRate", "命中率")}
        ${header("cacheSaving", "缓存节省")}
        ${header("avgCost", "平均每轮")}
      </tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>`;
	if (sub) sub.textContent = `范围：${scopeLabel}（${history.length} 条）· 按每 1k 输出成本升序 · 点击行可切换计价模型`;
	host.querySelectorAll("th[data-sort]").forEach((th) => {
		th.onclick = (event) => {
			event.stopPropagation();
			const key = th.getAttribute("data-sort");
			if (!key) return;
			if (efficiencySort && efficiencySort.key === key) efficiencySort = {
				key,
				dir: efficiencySort.dir === "asc" ? "desc" : "asc"
			};
			else efficiencySort = {
				key,
				dir: key === "model" ? "asc" : "asc"
			};
			renderEfficiency(lastEfficiencyHistory, lastEfficiencyLabel);
		};
	});
	host.querySelectorAll("[data-eff-model]").forEach((tr) => {
		tr.onclick = (event) => {
			event.stopPropagation();
			const model = tr.getAttribute("data-eff-model");
			if (!model) return;
			if (!getModelOptions(lastEffectiveHistory).some((option) => option.model === model)) return;
			selectedForecastModel = model;
			closeAllDropdownsInstant();
			afterNextPaint(() => renderForecastView());
		};
	});
}
function chatDisplayNameMap(fullHist) {
	const map = /* @__PURE__ */ new Map();
	for (const chat of getRecordedChatsForForecast(fullHist)) map.set(chat.chatId ?? "__null__", chat.displayName);
	return map;
}
function renderTop(fullHist) {
	const doc = getDoc$6();
	const host = doc.getElementById("aus-forecast-top");
	const toggle = doc.getElementById("aus-forecast-top-toggle");
	if (!host || !toggle) return;
	toggle.textContent = `${showTop ? "▾" : "▸"} 最耗对话 Top`;
	toggle.onclick = (event) => {
		event.stopPropagation();
		showTop = !showTop;
		savePreferences();
		renderTop(fullHist);
	};
	host.style.display = showTop ? "block" : "none";
	if (!showTop) return;
	const list = topPowerChats(fullHist, 8);
	if (!list.length) {
		host.innerHTML = "<div class=\"aus-forecast-empty\">暂无对话</div>";
		return;
	}
	const names = chatDisplayNameMap(fullHist);
	const colors = {
		A: "#16a34a",
		B: "#22c55e",
		C: "#84cc16",
		D: "#eab308",
		E: "#f97316",
		F: "#ef4444",
		G: "#dc2626"
	};
	host.innerHTML = list.map((row) => {
		const key = row.chatId ?? "__null__";
		const name = names.get(key) || row.chatId || "未分组/旧数据";
		const entries = fullHist.filter((entry) => (entry.chatId ?? null) === row.chatId);
		const avgCost = entries.length ? entries.reduce((sum, entry) => sum + (Number(entry.cost) || 0), 0) / entries.length : 0;
		const pctWidth = Math.max(4, Math.min(100, row.delta / Math.max(1, list[0].delta) * 100));
		return `<div class="aus-forecast-top-row">
      <span class="aus-forecast-top-name" title="${esc$3(row.chatId || "未分组/旧数据")}">${esc$3(name)}</span>
      <span class="aus-forecast-grade aus-forecast-grade-sm" style="background:${colors[row.grade] || "#9CA3AF"};">${row.grade}</span>
      <span class="aus-forecast-top-bar"><span style="width:${pctWidth}%"></span></span>
      <span class="aus-forecast-top-delta">${compactTok(row.delta)} tok/轮</span>
      <span class="aus-forecast-top-cost">${formatCost(avgCost, 4)}/轮</span>
    </div>`;
	}).join("");
}
function clearCharts(message) {
	disposeForecastCharts();
	const doc = getDoc$6();
	for (const id of [
		"aus-forecast-main-chart",
		"aus-forecast-hit-chart",
		"aus-forecast-cost-chart"
	]) {
		const el = doc.getElementById(id);
		if (el) el.innerHTML = `<div class="aus-forecast-chart-empty">${esc$3(message)}</div>`;
	}
}
function renderNoticeCards(message) {
	const doc = getDoc$6();
	const kpis = doc.getElementById("aus-forecast-kpis");
	if (kpis) kpis.innerHTML = `<div class="ds-card aus-forecast-notice">${esc$3(message)}</div>`;
	const health = doc.getElementById("aus-forecast-health");
	if (health) health.innerHTML = "<div class=\"aus-forecast-empty\">需要单个对话的逐轮数据</div>";
	const compaction = doc.getElementById("aus-forecast-compaction");
	if (compaction) compaction.innerHTML = "<div class=\"aus-forecast-empty\">需要单个对话的逐轮数据</div>";
}
function renderAllNotice() {
	setHitCardVisible(false);
	renderNoticeCards("当前选择“全部”历史。逐轮预测、压缩与健康度需要单个对话的时间序列；请从上方对话胶囊选择具体对话。下方模型效率对比仍可查看。");
	clearCharts("请选择单个对话以查看逐轮预测");
	const mainSub = getDoc$6().getElementById("aus-forecast-main-sub");
	if (mainSub) mainSub.textContent = "逐轮预测需要指定单个对话";
}
function renderNoSeries(message) {
	setHitCardVisible(false);
	renderNoticeCards(message);
	clearCharts(message);
	const mainSub = getDoc$6().getElementById("aus-forecast-main-sub");
	if (mainSub) mainSub.textContent = message;
}
/** 没有真实缓存样本时隐藏「缓存命中率趋势」卡片，并让成本图占满整行 */
function setHitCardVisible(visible) {
	const card = getDoc$6().getElementById("aus-forecast-hit-card");
	if (card) card.style.display = visible ? "" : "none";
	const grid = card?.parentElement;
	if (grid) grid.classList.toggle("is-single", !visible);
}
function renderMainSub(series, ctxLimit) {
	const mainSub = getDoc$6().getElementById("aus-forecast-main-sub");
	if (!mainSub) return;
	const future = series.future.length;
	const parts = [
		`历史 ${series.history.length} 轮`,
		future ? `未来 ${future} 轮` : "未来预测受上下文上限限制",
		"虚线为预测 · 阴影为 95% 区间"
	];
	if (series.compactionForecast.detected) parts.push("橙色标记为压缩点");
	if (ctxLimit != null && series.history.some((point) => point.input > ctxLimit)) parts.push("历史输入已超过参考上限，参考线按当前计价模型估算");
	mainSub.textContent = parts.join(" · ");
}
async function renderForecastView() {
	const token = ++renderToken$2;
	let fullHist = [];
	try {
		fullHist = await repository.getAllHistoryLite();
	} catch {
		fullHist = state$2.history || [];
	}
	if (token !== renderToken$2) return;
	fullHist = (fullHist || []).filter(isConversationEntry);
	lastFullHistory = fullHist;
	bindGlobalClose();
	const effective = getEffectiveHist(fullHist);
	lastEffectiveHistory = effective;
	const modelOptions = getModelOptions(effective);
	if (!selectedForecastModel || !modelOptions.some((option) => option.model === selectedForecastModel)) selectedForecastModel = modelOptions[0]?.model || null;
	const model = selectedForecastModel;
	const priceContext = model ? resolvePriceContext(effective, model) : null;
	const ctxLimit = model ? ctxLimitForModel(model, (priceContext?.walletModel)?.contextLimit) : null;
	const globalRate = computeGlobalHitRate(fullHist);
	const modelRate = model ? computeModelHitRate(fullHist, model) : null;
	const hitFallback = {
		mode: hitMode,
		globalRate,
		modelRate,
		manualRate: manualHitRate / 100
	};
	const options = {
		horizon,
		pricing: priceContext?.known && priceContext.trio ? priceContext.trio : null,
		ctxLimit,
		hitFallback,
		compaction: compactionEnabled
	};
	const series = selectedForecastKey !== "__all__" && effective.length ? buildForecastSeries(effective, options) : null;
	renderToolbar(fullHist, effective, modelOptions, model, priceContext, series, globalRate, modelRate);
	if (!fullHist.length) {
		renderNoSeries("暂无数据，发起一次对话后自动统计");
		renderEfficiency(fullHist, "全部历史");
		renderTop(fullHist);
		return;
	}
	if (selectedForecastKey === "__all__") {
		renderAllNotice();
		renderEfficiency(efficiencyScope === "all" ? fullHist : getCurrentChatHist(fullHist), efficiencyScope === "all" ? "全部历史" : "当前对话");
		renderTop(fullHist);
		return;
	}
	if (!series) {
		renderNoSeries(selectedForecastKey === "__current__" && !currentChatId() ? "未打开对话。请先进入一个聊天，或从上方选择一个具体对话。" : "当前对话暂无可用于预测的记录，继续对话后自动启用。");
		renderEfficiency(efficiencyScope === "all" ? fullHist : effective, efficiencyScope === "all" ? "全部历史" : "当前对话");
		renderTop(fullHist);
		return;
	}
	renderMainSub(series, ctxLimit);
	setHitCardVisible(series.hit.hasData);
	renderKpis(series, priceContext, ctxLimit, options, balanceNum());
	renderHealth(effective, model);
	renderCompaction(series, options);
	renderEfficiency(efficiencyScope === "all" ? fullHist : effective, efficiencyScope === "all" ? "全部历史" : "当前对话");
	renderTop(fullHist);
	try {
		await renderForecastCharts({
			series,
			ctxLimit,
			currency: currencyInfo(),
			formatCost: (value, digits) => formatCost(value, digits ?? 4)
		});
	} catch (error) {
		console.error("[Api-Usage] 趋势预测图表渲染失败", error);
	}
}
function initForecastView() {
	loadPreferences();
	bindGlobalClose();
}
//#endregion
//#region src/ui/wallet-sync-preview.ts
var OVERLAY_ID = "aus-wallet-sync-overlay";
var MODE_LABELS = [
	{
		id: "add-missing",
		label: "只补未定价"
	},
	{
		id: "overwrite-unlocked",
		label: "覆盖未锁定"
	},
	{
		id: "overwrite-all",
		label: "全部覆盖"
	}
];
function getDoc$5() {
	return window.parent?.document ?? document;
}
function money$1(value) {
	if (value == null) return "—";
	try {
		return formatMoney(value, 6);
	} catch {
		return String(value);
	}
}
function scoreLabel(row) {
	if (row.action === "unmatched") return "<span style=\"color:var(--ds-text-3);\">未匹配</span>";
	const percent = Math.round(row.score * 100);
	const exact = row.reason === "exact" || row.reason === "normalized" || row.reason === "alias";
	const color = exact ? "var(--ds-green)" : row.ambiguous ? "var(--ds-red)" : "var(--ds-orange)";
	const text = exact ? "精确" : row.ambiguous ? "歧义 " + percent + "%" : "模糊 " + percent + "%";
	return "<span style=\"color:" + color + ";font-weight:600;\">" + text + "</span>";
}
function actionLabel(row) {
	if (row.action === "write") return "<span style=\"color:var(--ds-red);\">待写入</span>";
	if (row.action === "update") return "<span style=\"color:var(--ds-orange);\">将更新</span>";
	if (row.action === "skip-locked") return "<span style=\"color:var(--ds-text-3);\">已锁定</span>";
	if (row.action === "skip-same") return "<span style=\"color:var(--ds-text-3);\">无变化</span>";
	return "<span style=\"color:var(--ds-text-3);\">—</span>";
}
function tierText(row) {
	if (!row.next) return "—";
	const before = row.current ? money$1(row.current.hit) + " / " + money$1(row.current.miss) + " / " + money$1(row.current.output) : "未定价";
	const after = money$1(row.next.hit) + " / " + money$1(row.next.miss) + " / " + money$1(row.next.output);
	if (!row.current) return "<span style=\"color:var(--ds-red);\">" + after + "</span>";
	if (row.current.hit === row.next.hit && row.current.miss === row.next.miss && row.current.output === row.next.output) return "<span style=\"color:var(--ds-text-3);\">" + after + "</span>";
	return "<span style=\"color:var(--ds-text-3);text-decoration:line-through;\">" + before + "</span> → <b>" + after + "</b>";
}
async function openWalletSyncPreview(options = {}) {
	const doc = getDoc$5();
	const existing = doc.getElementById(OVERLAY_ID);
	if (existing) existing.remove();
	const overlay = doc.createElement("div");
	overlay.id = OVERLAY_ID;
	overlay.style.cssText = "position:absolute;inset:0;z-index:400;background:rgba(15,20,25,0.32);display:flex;align-items:center;justify-content:center;padding:16px;";
	overlay.innerHTML = "<div style=\"width:min(880px,100%);max-height:86%;display:flex;flex-direction:column;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:14px;overflow:hidden;\"><div style=\"display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid var(--ds-border);\"><div style=\"font-weight:600;color:var(--ds-text);\">价格同步预览</div><button data-sync-close=\"1\" style=\"display:flex;align-items:center;gap:4px;padding:5px 9px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;\">" + icon("close", 14) + " 关闭</button></div><div data-sync-body=\"1\" style=\"padding:12px 14px;overflow:auto;display:grid;gap:10px;\"></div></div>";
	(doc.getElementById("aus-panel") || doc.getElementById("aus-main") || doc.body).appendChild(overlay);
	const close = () => {
		overlay.remove();
		doc.removeEventListener("keydown", onKey);
	};
	const onKey = (event) => {
		if (event?.key === "Escape") close();
	};
	doc.addEventListener("keydown", onKey);
	overlay.addEventListener("click", (event) => {
		if (event.target === overlay) close();
	});
	overlay.querySelector("[data-sync-close]")?.addEventListener("click", close);
	const body = overlay.querySelector("[data-sync-body]");
	body.innerHTML = "<div style=\"font-size:var(--aus-fs-sm);color:var(--ds-text-2);\">正在拉取价格目录（首次约 6 MB，之后走浏览器缓存）…</div>";
	const walletId = options.walletId;
	const wallet = walletId ? repository.getWallet(walletId) : null;
	if (walletId && !wallet) {
		body.textContent = "钱包不存在";
		return;
	}
	let catalog = null;
	try {
		catalog = await fetchModelsDevCatalog();
	} catch (error) {
		body.innerHTML = "<div style=\"font-size:var(--aus-fs-sm);color:var(--ds-red);\">价格目录拉取失败：" + esc$3(error?.message || error) + "</div>";
		return;
	}
	let mode = "add-missing";
	let onlyChanged = true;
	let keyword = "";
	let plan = buildSyncPlan(catalog, {
		walletIds: walletId ? [walletId] : void 0,
		mode
	});
	const selected = new Set(plan.rows.filter((row) => row.changed && !row.ambiguous).map((row) => row.key));
	const render = () => {
		const rows = plan.rows.filter((row) => {
			if (onlyChanged && !row.changed) return false;
			if (!keyword) return true;
			return (row.localModel + " " + (row.catalogModel || "")).toLowerCase().includes(keyword.toLowerCase());
		});
		const actionable = plan.rows.filter((row) => row.changed && !row.ambiguous);
		const head = "<div style=\"display:flex;flex-wrap:wrap;align-items:center;gap:8px;\"><div style=\"display:flex;align-items:center;gap:6px;font-size:var(--aus-fs-sm);color:var(--ds-text-2);\"><b style=\"color:var(--ds-text);\">全部厂商目录</b><span style=\"color:var(--ds-text-3);\">· 共 " + plan.catalogProviders.length + " 家 · 同名模型取官方直营价</span></div><div style=\"display:flex;gap:4px;margin-left:auto;\">" + MODE_LABELS.map((item) => "<button data-sync-mode=\"" + item.id + "\" style=\"padding:5px 10px;border:1px solid " + (mode === item.id ? "var(--ds-black)" : "var(--ds-border)") + ";border-radius:999px;background:" + (mode === item.id ? "var(--ds-black)" : "var(--ds-card)") + ";color:" + (mode === item.id ? "var(--ds-black-text)" : "var(--ds-text)") + ";font-size:var(--aus-fs-sm);cursor:pointer;\">" + item.label + "</button>").join("") + "</div></div><div style=\"display:flex;flex-wrap:wrap;align-items:center;gap:8px;\"><input data-sync-search=\"1\" value=\"" + esc$3(keyword) + "\" placeholder=\"搜索模型\" style=\"flex:1;min-width:140px;padding:6px 9px;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card);color:var(--ds-text);font-size:var(--aus-fs-sm);\" /><label style=\"display:flex;align-items:center;gap:5px;font-size:var(--aus-fs-sm);color:var(--ds-text-2);cursor:pointer;\"><input type=\"checkbox\" class=\"aus-checkbox\" data-sync-only-changed=\"1\" " + (onlyChanged ? "checked" : "") + " /> 仅看变化</label></div><div style=\"font-size:var(--aus-fs-sm);color:var(--ds-text-3);line-height:1.7;\">按钱包里已识别的模型名，在全部厂商目录中模糊匹配后写入该模型（不会新增模型）；同一个模型多家都有时取清单里优先级最高的一家（官方直营优先，云平台托管垫底）。 匹配 " + plan.summary.matched + " · 精确 " + plan.summary.exact + " · 模糊 " + plan.summary.fuzzy + (plan.summary.ambiguous ? " · 歧义 " + plan.summary.ambiguous : "") + " · 未匹配 " + plan.summary.unmatched + " · 单位 " + getDisplayCurrency().code + "/百万 tokens</div>";
		const table = rows.length ? "<div style=\"width:100%;overflow:auto;border-radius:10px;\"><table style=\"width:100%;min-width:720px;border-collapse:collapse;font-size:var(--aus-fs-sm);\"><thead><tr style=\"text-align:left;color:var(--ds-text-2);background:var(--ds-card);\"><th style=\"padding:6px;\">选</th><th style=\"padding:6px;\">钱包模型</th><th style=\"padding:6px;\">匹配</th><th style=\"padding:6px;\">目录模型</th><th style=\"padding:6px;\">价格（命中/未命中/输出）</th><th style=\"padding:6px;\">动作</th></tr></thead><tbody>" + rows.map((row) => {
			const checked = selected.has(row.key);
			return "<tr style=\"border-top:1px solid var(--ds-border);\"><td style=\"padding:6px;\"><input type=\"checkbox\" class=\"aus-checkbox\" data-sync-row=\"" + esc$3(row.key) + "\" " + (checked ? "checked" : "") + " " + (row.changed ? "" : "disabled") + " /></td><td style=\"padding:6px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;\" title=\"" + esc$3(row.localModel) + "\">" + esc$3(row.localModel) + "</td><td style=\"padding:6px;white-space:nowrap;\">" + scoreLabel(row) + "</td><td style=\"padding:6px;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ds-text-2);\" title=\"" + esc$3(row.catalogModel ? row.catalogModel + " · " + catalogProviderLabel(row.provider) : "") + "\">" + esc$3(row.catalogModel || "—") + (row.catalogModel ? "<span style=\"margin-left:5px;color:var(--ds-text-3);font-size:var(--aus-fs-xs);\">" + esc$3(catalogProviderLabel(row.provider)) + "</span>" : "") + "</td><td style=\"padding:6px;white-space:nowrap;\">" + tierText(row) + "</td><td style=\"padding:6px;white-space:nowrap;\">" + actionLabel(row) + "</td></tr>";
		}).join("") + "</tbody></table></div>" : "<div style=\"padding:14px;text-align:center;color:var(--ds-text-3);font-size:var(--aus-fs-sm);\">" + (onlyChanged ? "没有需要变化的价格（可关闭「仅看变化」查看全部）" : "没有可展示的模型") + "</div>";
		const footer = "<div style=\"display:flex;flex-wrap:wrap;align-items:center;gap:8px;\"><div style=\"font-size:var(--aus-fs-sm);color:var(--ds-text-3);\">已选 " + selected.size + " / 可写入 " + actionable.length + "</div><div style=\"margin-left:auto;display:flex;gap:8px;\"><button data-sync-cancel=\"1\" style=\"padding:6px 12px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;\">取消</button><button data-sync-apply=\"1\" style=\"padding:6px 14px;border:1px solid var(--ds-black);border-radius:999px;background:var(--ds-black);color:var(--ds-black-text);font-size:var(--aus-fs-sm);cursor:pointer;\">应用所选</button></div></div>";
		body.innerHTML = head + table + footer;
		body.querySelectorAll("[data-sync-mode]").forEach((button) => {
			button.onclick = () => {
				mode = button.getAttribute("data-sync-mode");
				plan = buildSyncPlan(catalog, {
					walletIds: walletId ? [walletId] : void 0,
					mode
				});
				selected.clear();
				plan.rows.filter((row) => row.changed && !row.ambiguous).forEach((row) => selected.add(row.key));
				render();
			};
		});
		const search = body.querySelector("[data-sync-search]");
		if (search) search.oninput = () => {
			keyword = search.value;
			const pos = search.selectionStart;
			render();
			const next = body.querySelector("[data-sync-search]");
			if (next) {
				next.focus();
				try {
					next.setSelectionRange(pos ?? 0, pos ?? 0);
				} catch {}
			}
		};
		const onlyChangedEl = body.querySelector("[data-sync-only-changed]");
		if (onlyChangedEl) onlyChangedEl.onchange = () => {
			onlyChanged = onlyChangedEl.checked;
			render();
		};
		body.querySelectorAll("[data-sync-row]").forEach((input) => {
			input.onchange = () => {
				const key = input.getAttribute("data-sync-row");
				if (!key) return;
				if (input.checked) selected.add(key);
				else selected.delete(key);
				render();
			};
		});
		body.querySelector("[data-sync-cancel]")?.addEventListener("click", close);
		body.querySelector("[data-sync-apply]")?.addEventListener("click", async () => {
			if (!selected.size) {
				toast("warning", "没有选中任何条目");
				return;
			}
			const button = body.querySelector("[data-sync-apply]");
			if (button) {
				button.disabled = true;
				button.textContent = "写入中…";
			}
			const result = await applySyncPlan(plan, { selectedKeys: Array.from(selected) });
			close();
			toast(result.applied ? "success" : "warning", result.applied ? "已写入 " + result.applied + " 个模型价格" : "没有价格被写入");
			options.onDone?.();
			try {
				globalThis.ApiUsageStat?.refreshUI?.();
			} catch {}
		});
	};
	render();
}
//#endregion
//#region src/services/plan-quota.ts
var HOUR = 36e5;
var DAY = 24 * HOUR;
/** 窗口起点（滚动窗口回溯，自然月按本地时间月初） */
function planWindowStart(window, now) {
	if (window.resetMode === "calendar") {
		const date = new Date(now);
		date.setDate(1);
		date.setHours(0, 0, 0, 0);
		return date.getTime();
	}
	if (window.id === "5h") return now - 5 * HOUR;
	if (window.id === "7d") return now - 7 * DAY;
	if (window.id === "1m") return now - 30 * DAY;
	return now - (Number.isFinite(window.hours) && window.hours > 0 ? window.hours : 5) * HOUR;
}
/** 窗口周期（毫秒） */
function planWindowSpan(window) {
	if (window.id === "5h") return 5 * HOUR;
	if (window.id === "7d") return 7 * DAY;
	if (window.id === "1m") return 30 * DAY;
	return (Number.isFinite(window.hours) && window.hours > 0 ? window.hours : 5) * HOUR;
}
/** 整体重置时刻：只有自然月窗口才有（滚动窗口随记录滑出逐步恢复） */
function planWindowResetAt(window, now) {
	if (window.resetMode !== "calendar") return null;
	const date = new Date(now);
	date.setMonth(date.getMonth() + 1, 1);
	date.setHours(0, 0, 0, 0);
	return date.getTime();
}
function entryTokens(entry) {
	const value = entry.total_tokens ?? entry.totalTokens;
	return Number.isFinite(Number(value)) ? Number(value) : 0;
}
function entryCost(entry) {
	const value = entry.cost ?? entry.total_cost;
	return Number.isFinite(Number(value)) ? Number(value) : 0;
}
function computePlanWindowUsage(window, entries, walletId, now = Date.now()) {
	const startAt = planWindowStart(window, now);
	const resetAt = planWindowResetAt(window, now);
	let used = 0;
	for (const entry of entries) {
		if (!entry) continue;
		if (entry.walletId !== walletId) continue;
		const ts = Number(entry.timestamp);
		if (!Number.isFinite(ts) || ts < startAt) continue;
		if (window.unit === "token") used += entryTokens(entry);
		else if (window.unit === "cost") used += entryCost(entry);
		else used += 1;
	}
	const limit = Number.isFinite(window.limit) && window.limit > 0 ? window.limit : 0;
	const remaining = limit > 0 ? Math.max(0, limit - used) : 0;
	const ratio = limit > 0 ? Math.min(1, used / limit) : 0;
	return {
		window,
		used,
		limit,
		remaining,
		ratio,
		startAt,
		resetAt,
		unit: window.unit
	};
}
function computeAllPlanUsage(windows, entries, walletId, now = Date.now()) {
	return (windows || []).map((window) => computePlanWindowUsage(window, entries, walletId, now));
}
/** 按近期速率估算耗尽时刻；数据不足返回 null */
function estimateExhaustion(usage, now = Date.now()) {
	if (!usage.limit || usage.remaining <= 0 || usage.used <= 0) return null;
	const elapsed = Math.max(1, now - usage.startAt);
	const rate = usage.used / elapsed;
	if (!Number.isFinite(rate) || rate <= 0) return null;
	const eta = now + usage.remaining / rate;
	if (eta <= now) return null;
	if (usage.resetAt != null && eta > usage.resetAt) return null;
	return eta;
}
function formatPlanUnit(value, unit) {
	if (!Number.isFinite(value)) return "—";
	if (unit === "cost") return value.toFixed(2);
	if (unit === "percent") return Math.round(value) + "%";
	if (value >= 1e4) return (value / 1e4).toFixed(1) + " 万";
	return String(Math.round(value));
}
/**
* 按适配器给出默认窗口：只按该供应商实际存在的额度窗口生成，
* 不再让用户在多个供应商预设里挑。
*/
function planWindowsForAdapter(adapterId) {
	const id = String(adapterId || "").trim();
	if (id === "zhipu") return [{
		id: "5h",
		label: "5 小时额度",
		unit: "token",
		limit: 0,
		resetMode: "rolling"
	}, {
		id: "7d",
		label: "每周额度",
		unit: "token",
		limit: 0,
		resetMode: "rolling"
	}];
	if (id === "minimax") return [{
		id: "5h",
		label: "5 小时额度",
		unit: "request",
		limit: 0,
		resetMode: "rolling"
	}, {
		id: "7d",
		label: "每周额度",
		unit: "request",
		limit: 0,
		resetMode: "rolling"
	}];
	if (id === "new-api") return [{
		id: "1m",
		label: "订阅额度",
		unit: "cost",
		limit: 0,
		resetMode: "calendar"
	}];
	return [];
}
/** 展示用：窗口标题（含周期说明） */
function describePlanWindow(window) {
	if (window.label) return window.label;
	if (window.id === "5h") return "5 小时额度";
	if (window.id === "7d") return "每周额度";
	if (window.id === "1m") return window.resetMode === "calendar" ? "本月额度" : "30 天额度";
	return (Number.isFinite(window.hours) ? window.hours : 5) + " 小时额度";
}
var PLAN_UNIT_LABEL = {
	token: "tokens",
	cost: "金额",
	request: "次请求"
};
//#endregion
//#region src/ui/wallet-plan.ts
/** 该钱包是否具备「可查询套餐额度」能力（无则整块不显示） */
function hasPlanCapability(wallet) {
	return resolveBalanceAdapter(wallet)?.supports.plan === true;
}
function bar(ratio, color) {
	return "<div style=\"height:6px;border-radius:999px;background:var(--ds-border);overflow:hidden;\"><div style=\"height:100%;width:" + Math.max(0, Math.min(100, Math.round(ratio * 100))) + "%;background:" + color + ";\"></div></div>";
}
function ratioColor(ratio) {
	if (ratio >= .85) return "var(--ds-red)";
	if (ratio >= .6) return "var(--ds-orange)";
	return "var(--ds-green)";
}
function relativeTime(timestamp) {
	if (!timestamp) return "—";
	const diff = timestamp - Date.now();
	if (!Number.isFinite(diff)) return "—";
	if (diff <= 0) return "已重置";
	const minutes = Math.round(diff / 6e4);
	if (minutes < 60) return minutes + " 分钟后";
	const hours = Math.round(minutes / 60);
	if (hours < 36) return hours + " 小时后";
	return Math.round(hours / 24) + " 天后";
}
function resetLabel(window, resetAt) {
	if (!resetAt) {
		const hours = Math.round(planWindowSpan(window) / 36e5);
		return "滚动窗口（" + (hours >= 24 ? Math.round(hours / 24) + " 天" : hours + " 小时") + "）";
	}
	return "重置 " + relativeTime(resetAt);
}
/** 远端真值：查到哪个展示哪个 */
function renderRemote(wallet) {
	const remote = wallet.plan?.remote || [];
	if (!remote.length) return "";
	return "<div class=\"aus-wallet-plan-rows\">" + remote.map((item) => {
		const ratio = item.used != null && item.limit ? Math.min(1, item.used / item.limit) : 0;
		const percent = Math.round(ratio * 100);
		const left = item.remaining != null ? formatPlanUnit(item.remaining, item.unit === "percent" ? "percent" : item.unit === "count" ? "count" : item.unit) : formatPlanUnit(Math.max(0, 100 - percent), "percent");
		return "<div style=\"display:grid;gap:4px;\"><div style=\"display:flex;justify-content:space-between;gap:8px;font-size:var(--aus-fs-sm);\"><span style=\"color:var(--ds-text-2);\">" + esc$3(item.label) + "</span><span style=\"color:" + ratioColor(ratio) + ";font-weight:600;\">已用 " + percent + "% · 剩余 " + esc$3(left) + "</span></div>" + bar(ratio, ratioColor(ratio)) + "<div style=\"font-size:var(--aus-fs-xs,11px);color:var(--ds-text-3);\">厂商返回 · " + esc$3(resetLabel({
			id: "custom",
			label: item.label,
			unit: "token",
			limit: 0,
			resetMode: item.resetAt ? "calendar" : "rolling"
		}, item.resetAt)) + " · 查询于 " + esc$3(item.checkedAt ? new Date(item.checkedAt).toLocaleTimeString("zh-CN") : "—") + "</div></div>";
	}).join("") + "</div>";
}
/** 本地估算（可选，仅作补充） */
function renderLocal(wallet, history) {
	const plan = wallet.plan;
	if (!plan || !plan.windows.length) return "";
	return computeAllPlanUsage(plan.windows, history, wallet.id).map((usage, index) => {
		const window = usage.window;
		const eta = estimateExhaustion(usage);
		const hasLimit = usage.limit > 0;
		return "<div style=\"display:grid;gap:4px;\"><div style=\"display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:space-between;\"><span style=\"font-size:var(--aus-fs-sm);color:var(--ds-text-2);\">" + esc$3(describePlanWindow(window)) + "</span><span style=\"display:flex;align-items:center;gap:4px;font-size:var(--aus-fs-sm);\"><input type=\"number\" min=\"0\" step=\"1000\" data-plan-limit=\"" + index + "\" value=\"" + (window.limit || "") + "\" placeholder=\"额度\" style=\"width:96px;padding:3px 6px;border:1px solid var(--ds-border);border-radius:6px;background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-sm);\" /><span style=\"color:var(--ds-text-3);\">" + esc$3(PLAN_UNIT_LABEL[window.unit]) + "</span><button data-plan-reset=\"" + index + "\" title=\"切换重置方式：滚动窗口 / 自然月\" style=\"padding:2px 7px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card);color:var(--ds-text-2);font-size:var(--aus-fs-sm);cursor:pointer;\">" + (window.resetMode === "calendar" ? "自然月" : "滚动") + "</button><button data-plan-remove=\"" + index + "\" title=\"移除该窗口\" style=\"padding:2px 6px;border:1px solid var(--ds-red-border);border-radius:999px;background:var(--ds-red-bg);color:var(--ds-red);font-size:var(--aus-fs-sm);cursor:pointer;\">" + icon("close", 12) + "</button></span></div>" + (hasLimit ? bar(usage.ratio, ratioColor(usage.ratio)) : "<div style=\"height:6px;border-radius:999px;background:var(--ds-border);\"></div>") + "<div style=\"font-size:var(--aus-fs-xs,11px);color:var(--ds-text-3);\">本地估算 · 已用 " + esc$3(formatPlanUnit(usage.used, window.unit)) + (hasLimit ? " / " + esc$3(formatPlanUnit(usage.limit, window.unit)) + "（" + Math.round(usage.ratio * 100) + "%）· 剩余 " + esc$3(formatPlanUnit(usage.remaining, window.unit)) : "（填额度后显示比例）") + " · " + resetLabel(window, usage.resetAt) + (eta ? " · 预计 " + esc$3(relativeTime(eta)) + "耗尽" : "") + "</div></div>";
	}).join("");
}
function renderPlanBlock(wallet, history) {
	const adapter = resolveBalanceAdapter(wallet);
	if (!adapter?.supports.plan) return "";
	const plan = wallet.plan;
	plan?.remote;
	const localEnabled = plan?.enabled === true && (plan?.windows || []).length > 0;
	const hasKey = !!getWalletApiKey(wallet.id);
	const header = "<div style=\"display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;\"><div><div style=\"font-size:var(--aus-fs-sm);font-weight:600;color:var(--ds-text);\">套餐额度</div><div style=\"font-size:var(--aus-fs-sm);color:var(--ds-text-3);\">" + esc$3(adapter.label) + " · 仅供展示参考，不参与计费与导出</div></div><div style=\"display:flex;gap:6px;flex-wrap:wrap;\"><button data-plan-query=\"1\" style=\"padding:6px 11px;border:1px solid var(--ds-black);border-radius:999px;background:var(--ds-black);color:var(--ds-black-text);font-size:var(--aus-fs-sm);cursor:pointer;display:inline-flex;align-items:center;gap:4px;\">" + icon("refresh", 13) + " 查询额度</button>" + (localEnabled ? "<button data-plan-disable=\"1\" style=\"padding:6px 10px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card-inner);color:var(--ds-text-2);font-size:var(--aus-fs-sm);cursor:pointer;\">关闭本地估算</button>" : "<button data-plan-enable=\"1\" style=\"padding:6px 10px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;\">启用本地估算</button>") + "</div></div>";
	const error = plan?.remoteError ? "<div style=\"font-size:var(--aus-fs-sm);color:var(--ds-red);\">查询失败：" + esc$3(plan.remoteError) + "</div>" : "";
	const remoteHtml = renderRemote(wallet);
	const localHtml = localEnabled ? renderLocal(wallet, history) : "";
	const empty = !remoteHtml && !localHtml ? "<div style=\"font-size:var(--aus-fs-sm);color:var(--ds-text-3);\">" + (hasKey ? "点击「查询额度」获取厂商返回的额度与剩余。" : "先在下方填写查询密钥，再点「查询额度」。") + "</div>" : "";
	const localTools = localEnabled && !remoteHtml ? "<div style=\"display:flex;gap:6px;\"><button data-plan-add=\"1\" style=\"padding:5px 9px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;\">+ 添加本地窗口</button></div>" : "";
	return "<div class=\"aus-wallet-plan\">" + header + error + empty + (remoteHtml ? "<div style=\"display:grid;gap:8px;\">" + remoteHtml + "</div>" : "") + (localHtml ? "<div style=\"display:grid;gap:8px;\">" + localHtml + "</div>" : "") + localTools + "</div>";
}
function bindPlanBlock(doc, walletId, onChange) {
	const host = doc.querySelector("[data-wallet-card=\"" + walletId + "\"]");
	if (!host) return;
	const updatePlan = (mutate) => {
		repository.updateWallet(walletId, (wallet) => {
			const plan = wallet.plan || {
				enabled: false,
				windows: []
			};
			mutate(plan);
			wallet.plan = plan;
		});
		onChange();
	};
	host.querySelectorAll("[data-plan-query]").forEach((button) => {
		button.onclick = async (event) => {
			event.stopPropagation();
			const wallet = repository.getWallet(walletId);
			if (!resolveBalanceAdapter(wallet)?.supports.plan) return;
			if (!getWalletApiKey(walletId)) {
				toast("warning", "请先在该钱包填写查询密钥");
				return;
			}
			button.textContent = "查询中…";
			await queryWalletBalance(walletId, false);
			onChange();
		};
	});
	host.querySelectorAll("[data-plan-enable]").forEach((button) => {
		button.onclick = (event) => {
			event.stopPropagation();
			const adapter = resolveBalanceAdapter(repository.getWallet(walletId));
			updatePlan((plan) => {
				plan.enabled = true;
				if (!plan.windows.length) plan.windows = planWindowsForAdapter(adapter?.id);
			});
		};
	});
	host.querySelectorAll("[data-plan-disable]").forEach((button) => {
		button.onclick = (event) => {
			event.stopPropagation();
			updatePlan((plan) => {
				plan.enabled = false;
			});
		};
	});
	host.querySelectorAll("[data-plan-limit]").forEach((input) => {
		input.onchange = () => {
			const index = parseInt(input.getAttribute("data-plan-limit") || "-1", 10);
			const value = parseFloat(String(input.value || ""));
			updatePlan((plan) => {
				const window = plan.windows[index];
				if (!window) return;
				window.limit = Number.isFinite(value) && value > 0 ? value : 0;
			});
		};
	});
	host.querySelectorAll("[data-plan-reset]").forEach((button) => {
		button.onclick = () => {
			const index = parseInt(button.getAttribute("data-plan-reset") || "-1", 10);
			updatePlan((plan) => {
				const window = plan.windows[index];
				if (!window) return;
				window.resetMode = window.resetMode === "calendar" ? "rolling" : "calendar";
			});
		};
	});
	host.querySelectorAll("[data-plan-remove]").forEach((button) => {
		button.onclick = () => {
			const index = parseInt(button.getAttribute("data-plan-remove") || "-1", 10);
			updatePlan((plan) => {
				plan.windows.splice(index, 1);
			});
		};
	});
	host.querySelectorAll("[data-plan-add]").forEach((button) => {
		button.onclick = () => {
			const adapter = resolveBalanceAdapter(repository.getWallet(walletId));
			updatePlan((plan) => {
				plan.windows.push({
					id: "custom",
					label: "",
					unit: plan.windows[0]?.unit || "token",
					limit: 0,
					resetMode: "rolling",
					hours: 5
				});
				if (adapter) plan.label = adapter.label;
			});
		};
	});
}
//#endregion
//#region src/ui/vendor-icons.ts
/**
* 厂商官方图标（内联 SVG path，24×24 视框，fill: currentColor）。
*
* 路径数据取自 simple-icons（其 SVG 数据以 CC0 发布，免费用于个人与商业项目）；
* 各品牌名称与图形商标归各自所有者，本扩展仅用于标识接入来源，不代表任何关联、合作或背书。
* 没有收录的厂商（如 Cohere、Groq、Z.AI、硅基流动、阶跃、Novita、讯飞等）自动回退为字标。
*/
var VENDOR_ICON_PATHS = {
	deepseek: "M23.748 4.651c-.254-.124-.364.113-.512.233-.051.04-.094.09-.137.137-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.155-.708-.311-.955-.65-.172-.24-.219-.509-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.094.172.187.129.323-.082.28-.18.553-.266.833-.055.179-.137.218-.328.14a5.5 5.5 0 0 1-1.737-1.179c-.857-.828-1.631-1.743-2.597-2.46a12 12 0 0 0-.689-.47c-.985-.957.13-1.743.387-1.836.27-.098.094-.433-.778-.428-.872.003-1.67.295-2.687.685a3 3 0 0 1-.465.136 9.6 9.6 0 0 0-2.883-.101c-1.885.21-3.39 1.1-4.497 2.622C.082 8.776-.231 10.854.152 13.02c.403 2.284 1.568 4.175 3.36 5.653 1.857 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.132-.284 4.994-1.86.47.234.962.328 1.78.398.629.058 1.235-.031 1.705-.129.735-.155.684-.836.418-.961-2.155-1.004-1.682-.595-2.112-.926 1.095-1.295 2.768-3.598 3.284-6.733.05-.346.115-.834.108-1.114-.004-.171.035-.238.23-.257a4.2 4.2 0 0 0 1.545-.475c1.397-.763 1.96-2.016 2.093-3.517.02-.23-.004-.467-.247-.588M11.58 18.168c-2.088-1.642-3.101-2.183-3.52-2.16-.39.024-.32.472-.234.763.09.288.207.487.371.74.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.168-1.361-.801-2.5-1.86-3.301-3.306-.775-1.393-1.225-2.888-1.299-4.482-.02-.385.094-.522.477-.592a4.7 4.7 0 0 1 1.53-.038c2.131.311 3.946 1.264 5.467 2.774.868.86 1.525 1.887 2.202 2.89.72 1.066 1.494 2.082 2.48 2.915.348.291.626.513.892.677-.802.09-2.14.109-3.055-.615zm1.001-6.44a.306.306 0 0 1 .415-.287.3.3 0 0 1 .113.074.3.3 0 0 1 .086.214c0 .17-.136.307-.308.307a.303.303 0 0 1-.306-.307m3.11 1.596c-.2.081-.4.151-.591.16a1.25 1.25 0 0 1-.798-.254c-.274-.23-.47-.358-.551-.758a1.7 1.7 0 0 1 .015-.588c.07-.327-.007-.537-.238-.727-.188-.156-.426-.199-.689-.199a.6.6 0 0 1-.254-.078.253.253 0 0 1-.114-.358 1 1 0 0 1 .192-.21c.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.392.451.462.576.685.915.176.264.336.536.446.848.066.194-.02.353-.25.45",
	anthropic: "M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z",
	google: "M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81",
	xai: "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
	mistral: "M17.143 3.429v3.428h-3.429v3.429h-3.428V6.857H6.857V3.43H3.43v13.714H0v3.428h10.286v-3.428H6.857v-3.429h3.429v3.429h3.429v-3.429h3.428v3.429h-3.428v3.428H24v-3.428h-3.43V3.429z",
	openrouter: "M16.778 1.844v1.919q-.569-.026-1.138-.032-.708-.008-1.415.037c-1.93.126-4.023.728-6.149 2.237-2.911 2.066-2.731 1.95-4.14 2.75-.396.223-1.342.574-2.185.798-.841.225-1.753.333-1.751.333v4.229s.768.108 1.61.333c.842.224 1.789.575 2.185.799 1.41.798 1.228.683 4.14 2.75 2.126 1.509 4.22 2.11 6.148 2.236.88.058 1.716.041 2.555.005v1.918l7.222-4.168-7.222-4.17v2.176c-.86.038-1.611.065-2.278.021-1.364-.09-2.417-.357-3.979-1.465-2.244-1.593-2.866-2.027-3.68-2.508.889-.518 1.449-.906 3.822-2.59 1.56-1.109 2.614-1.377 3.978-1.466.667-.044 1.418-.017 2.278.02v2.176L24 6.014Z",
	minimax: "M11.43 3.92a.86.86 0 1 0-1.718 0v14.236a1.999 1.999 0 0 1-3.997 0V9.022a.86.86 0 1 0-1.718 0v3.87a1.999 1.999 0 0 1-3.997 0V11.49a.57.57 0 0 1 1.139 0v1.404a.86.86 0 0 0 1.719 0V9.022a1.999 1.999 0 0 1 3.997 0v9.134a.86.86 0 0 0 1.719 0V3.92a1.998 1.998 0 1 1 3.996 0v11.788a.57.57 0 1 1-1.139 0zm10.572 3.105a2 2 0 0 0-1.999 1.997v7.63a.86.86 0 0 1-1.718 0V3.923a1.999 1.999 0 0 0-3.997 0v16.16a.86.86 0 0 1-1.719 0V18.08a.57.57 0 1 0-1.138 0v2a1.998 1.998 0 0 0 3.996 0V3.92a.86.86 0 0 1 1.719 0v12.73a1.999 1.999 0 0 0 3.996 0V9.023a.86.86 0 1 1 1.72 0v6.686a.57.57 0 0 0 1.138 0V9.022a2 2 0 0 0-1.998-1.997",
	moonshot: "m1.053 16.91 9.538 2.55a21 20.981 0 0 0 .06 2.031l5.956 1.592a12 11.99 0 0 1-15.554-6.172m-1.02-5.79 11.352 3.035a21 20.981 0 0 0-.469 2.01l10.817 2.89a12 11.99 0 0 1-1.845 2.004L.658 15.918a12 11.99 0 0 1-.625-4.796m1.593-5.146L13.573 9.17a21 20.981 0 0 0-1.01 1.874l11.297 3.02a21 20.981 0 0 1-.67 2.362l-11.55-3.087L.125 10.26a12 11.99 0 0 1 1.499-4.285ZM6.067 1.58l11.285 3.016a21 20.981 0 0 0-1.688 1.719l7.824 2.091a21 20.981 0 0 1 .513 2.664L2.107 5.218a12 11.99 0 0 1 3.96-3.638M21.68 4.866 7.222 1.003A12 11.99 0 0 1 21.68 4.866",
	dashscope: "M23.919 14.545 20.817 9.17l1.47-2.544a.56.56 0 0 0 0-.566l-1.633-2.83a.57.57 0 0 0-.49-.283h-6.207L12.487.402a.57.57 0 0 0-.49-.284H8.732a.56.56 0 0 0-.49.284L5.139 5.775h-2.94a.56.56 0 0 0-.49.284L.077 8.887a.56.56 0 0 0 0 .567L3.18 14.83l-1.47 2.545a.56.56 0 0 0 0 .566l1.634 2.83a.57.57 0 0 0 .49.283h6.205l1.47 2.545a.57.57 0 0 0 .49.284h3.266a.57.57 0 0 0 .49-.284l3.104-5.375h2.94a.57.57 0 0 0 .49-.283l1.634-2.828a.55.55 0 0 0-.004-.568M8.733.686l1.634 2.828-1.634 2.828H21.8L20.164 9.17H7.425L5.63 6.06Zm1.306 19.801-6.205-.002 1.634-2.83h3.265L2.201 6.344h3.267q3.182 5.517 6.367 11.032zm10.124-5.66L18.53 12l-6.532 11.315-1.634-2.83c2.129-3.673 4.25-7.351 6.373-11.028h3.592l3.102 5.374z",
	baidu: "M9.154 0C7.71 0 6.54 1.658 6.54 3.707c0 2.051 1.171 3.71 2.615 3.71 1.446 0 2.614-1.659 2.614-3.71C11.768 1.658 10.6 0 9.154 0zm7.025.594C14.86.58 13.347 2.589 13.2 3.927c-.187 1.745.25 3.487 2.179 3.735 1.933.25 3.175-1.806 3.422-3.364.252-1.555-.995-3.364-2.362-3.674a1.218 1.218 0 0 0-.261-.03zM3.582 5.535a2.811 2.811 0 0 0-.156.008c-2.118.19-2.428 3.24-2.428 3.24-.287 1.41.686 4.425 3.297 3.864 2.617-.561 2.262-3.68 2.183-4.362-.125-1.018-1.292-2.773-2.896-2.75zm16.534 1.753c-2.308 0-2.617 2.119-2.617 3.616 0 1.43.121 3.425 2.988 3.362 2.867-.063 2.553-3.238 2.553-3.988 0-.745-.62-2.99-2.924-2.99zm-8.264 2.478c-1.424.014-2.708.925-3.323 1.947-1.118 1.868-2.863 3.05-3.112 3.363-.25.309-3.61 2.116-2.864 5.42.746 3.301 3.365 3.237 3.365 3.237s1.93.19 4.171-.31c2.24-.495 4.17.123 4.17.123s5.233 1.748 6.665-1.616c1.43-3.364-.808-5.109-.808-5.109s-2.99-2.306-4.736-4.798c-1.072-1.665-2.348-2.268-3.528-2.257zm-2.234 3.84l1.542.024v8.197H7.758c-1.47-.291-2.055-1.292-2.13-1.462-.072-.173-.488-.976-.268-2.343.635-2.049 2.447-2.196 2.447-2.196h1.81zm3.964 2.39v3.881c.096.413.612.488.612.488h1.614v-4.343h1.689v5.782h-3.915c-1.517-.39-1.59-1.465-1.59-1.465v-4.317zm-5.458 1.147c-.66.197-.978.708-1.05.928-.076.22-.247.78-.1 1.269.294 1.095 1.248 1.144 1.248 1.144h1.37v-3.34z",
	github: "M23.922 16.997C23.061 18.492 18.063 22.02 12 22.02 5.937 22.02.939 18.492.078 16.997A.641.641 0 0 1 0 16.741v-2.869a.883.883 0 0 1 .053-.22c.372-.935 1.347-2.292 2.605-2.656.167-.429.414-1.055.644-1.517a10.098 10.098 0 0 1-.052-1.086c0-1.331.282-2.499 1.132-3.368.397-.406.89-.717 1.474-.952C7.255 2.937 9.248 1.98 11.978 1.98c2.731 0 4.767.957 6.166 2.093.584.235 1.077.546 1.474.952.85.869 1.132 2.037 1.132 3.368 0 .368-.014.733-.052 1.086.23.462.477 1.088.644 1.517 1.258.364 2.233 1.721 2.605 2.656a.841.841 0 0 1 .053.22v2.869a.641.641 0 0 1-.078.256Zm-11.75-5.992h-.344a4.359 4.359 0 0 1-.355.508c-.77.947-1.918 1.492-3.508 1.492-1.725 0-2.989-.359-3.782-1.259a2.137 2.137 0 0 1-.085-.104L4 11.746v6.585c1.435.779 4.514 2.179 8 2.179 3.486 0 6.565-1.4 8-2.179v-6.585l-.098-.104s-.033.045-.085.104c-.793.9-2.057 1.259-3.782 1.259-1.59 0-2.738-.545-3.508-1.492a4.359 4.359 0 0 1-.355-.508Zm2.328 3.25c.549 0 1 .451 1 1v2c0 .549-.451 1-1 1-.549 0-1-.451-1-1v-2c0-.549.451-1 1-1Zm-5 0c.549 0 1 .451 1 1v2c0 .549-.451 1-1 1-.549 0-1-.451-1-1v-2c0-.549.451-1 1-1Zm3.313-6.185c.136 1.057.403 1.913.878 2.497.442.544 1.134.938 2.344.938 1.573 0 2.292-.337 2.657-.751.384-.435.558-1.15.558-2.361 0-1.14-.243-1.847-.705-2.319-.477-.488-1.319-.862-2.824-1.025-1.487-.161-2.192.138-2.533.529-.269.307-.437.808-.438 1.578v.021c0 .265.021.562.063.893Zm-1.626 0c.042-.331.063-.628.063-.894v-.02c-.001-.77-.169-1.271-.438-1.578-.341-.391-1.046-.69-2.533-.529-1.505.163-2.347.537-2.824 1.025-.462.472-.705 1.179-.705 2.319 0 1.211.175 1.926.558 2.361.365.414 1.084.751 2.657.751 1.21 0 1.902-.394 2.344-.938.475-.584.742-1.44.878-2.497Z",
	cursor: "M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23",
	openai: "M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z",
	tencent: "M21.395 15.035a40 40 0 0 0-.803-2.264l-1.079-2.695c.001-.032.014-.562.014-.836C19.526 4.632 17.351 0 12 0S4.474 4.632 4.474 9.241c0 .274.013.804.014.836l-1.08 2.695a39 39 0 0 0-.802 2.264c-1.021 3.283-.69 4.643-.438 4.673.54.065 2.103-2.472 2.103-2.472 0 1.469.756 3.387 2.394 4.771-.612.188-1.363.479-1.845.835-.434.32-.379.646-.301.778.343.578 5.883.369 7.482.189 1.6.18 7.14.389 7.483-.189.078-.132.132-.458-.301-.778-.483-.356-1.233-.646-1.846-.836 1.637-1.384 2.393-3.302 2.393-4.771 0 0 1.563 2.537 2.103 2.472.251-.03.581-1.39-.438-4.673"
};
/** 生成内联 SVG；该厂商没有官方图标时返回 null（调用方回退字标） */
function vendorIconSvg(id, size = 20) {
	const path = VENDOR_ICON_PATHS[String(id || "").trim().toLowerCase()];
	if (!path) return null;
	return "<svg viewBox=\"0 0 24 24\" width=\"" + size + "\" height=\"" + size + "\" fill=\"currentColor\" aria-hidden=\"true\" focusable=\"false\" style=\"display:block;\"><path d=\"" + path + "\"/></svg>";
}
//#endregion
//#region src/ui/wallet-view.ts
var billingOpenWallets = /* @__PURE__ */ new Set();
var keyOpenWallets = /* @__PURE__ */ new Set();
var TIER_LABEL = {
	offpeak: "非峰",
	peak: "高峰"
};
var PRICE_KEY_LABEL = {
	hit: "命中",
	miss: "未命中",
	output: "输出"
};
function getDoc$4() {
	return window.parent?.document ?? document;
}
function money(cny, digits = 4) {
	try {
		return formatMoney(cny, digits);
	} catch {
		return `¥${cny.toFixed(digits)} CNY`;
	}
}
function walletBalanceText(wallet) {
	const amount = wallet.balance.amount == null || wallet.balance.amount === "" ? NaN : parseFloat(String(wallet.balance.amount));
	if (!Number.isFinite(amount)) return "未设置";
	return `${wallet.balance.currency === "USD" ? "$" : "¥"}${amount.toFixed(2)} ${wallet.balance.currency}`;
}
function displayToCny(value) {
	const number = typeof value === "number" ? value : parseFloat(String(value));
	if (!Number.isFinite(number)) return 0;
	const currency = getDisplayCurrency();
	return currency.code === "USD" ? number * currency.rate : number;
}
function cnyToDisplay(value) {
	const number = typeof value === "number" ? value : parseFloat(String(value));
	if (!Number.isFinite(number)) return "0";
	const currency = getDisplayCurrency();
	const result = currency.code === "USD" ? number / currency.rate : number;
	return String(Math.round(result * 1e6) / 1e6);
}
function closeDropdowns() {
	getDoc$4().querySelectorAll("[data-wallet-dropdown]").forEach((el) => {
		el.style.display = "none";
	});
}
/** 选中某一项后要重建钱包页时用：先瞬时收掉全部浮层，重绘留到下一帧。 */
function closeDropdownsInstant() {
	getDoc$4().querySelectorAll("[data-wallet-dropdown]").forEach((el) => {
		closeDropdownInstant(el);
	});
}
function closeOtherDropdowns(id) {
	getDoc$4().querySelectorAll("[data-wallet-dropdown]").forEach((el) => {
		if (el.id !== id) el.style.display = "none";
	});
}
function dropdownHtml(walletId, kind, options) {
	return options.map((option) => "<div class=\"aus-wallet-drop-opt" + (option.active ? " is-active" : "") + "\" data-wallet-select=\"" + esc$3(kind) + "\" data-wallet-id=\"" + esc$3(walletId) + "\" data-value=\"" + esc$3(option.id) + "\">" + esc$3(option.label) + "</div>").join("");
}
/** 浮层外壳：样式全在 CSS，只有 display 是动态值。 */
function dropPanelHTML(id, body, opt = {}) {
	const cls = "aus-wallet-drop is-" + (opt.align || "left") + (opt.wide ? " is-wide" : "");
	return "<div id=\"" + esc$3(id) + "\" data-wallet-dropdown=\"1\" class=\"" + cls + "\" style=\"display:none;\">" + body + "</div>";
}
function sourceLabel(model) {
	if (model.source === "builtin") return "内置";
	if (model.source === "sync") return "同步";
	if (model.source === "manual") return "自定义";
	return "待定价";
}
function priceField(walletId, modelId, tier, key, value, pending = false) {
	return "<input type=\"number\" step=\"0.000001\" min=\"0\" inputmode=\"decimal\" class=\"aus-field aus-field-num aus-wallet-price" + (pending ? " is-pending" : "") + "\" data-wallet-price=\"1\" data-wallet-id=\"" + esc$3(walletId) + "\" data-model-id=\"" + esc$3(modelId) + "\" data-tier=\"" + tier + "\" data-key=\"" + key + "\" value=\"" + esc$3(cnyToDisplay(value)) + "\" aria-label=\"" + TIER_LABEL[tier] + PRICE_KEY_LABEL[key] + "\" />";
}
/** 已识别密钥压缩成一行摘要：`2 个 · 末位 aad/9f3`，不再把每个标签铺成一行。 */
function credentialSummary(wallet) {
	const list = wallet.credentials || [];
	if (!list.length) return "未识别";
	const tails = Array.from(new Set(list.map((item) => String(item.label || "").trim().slice(-4) || "—")));
	return list.length + " 个 · 末位 " + tails.join("/");
}
function peaksHTML(wallet) {
	return [
		"<div class=\"aus-wallet-peaks\">",
		wallet.peakHours.length ? wallet.peakHours.map((item, index) => [
			"<div class=\"aus-wallet-peak-chip\">",
			"  <input type=\"time\" class=\"aus-field aus-wallet-peak-time\" data-wallet-peak=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" data-peak-index=\"" + index + "\" data-peak-field=\"start\" value=\"" + esc$3(item.start) + "\" aria-label=\"高峰开始\" />",
			"  <span class=\"aus-wallet-peak-dash\">–</span>",
			"  <input type=\"time\" class=\"aus-field aus-wallet-peak-time\" data-wallet-peak=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" data-peak-index=\"" + index + "\" data-peak-field=\"end\" value=\"" + esc$3(item.end) + "\" aria-label=\"高峰结束\" />",
			"  <button type=\"button\" class=\"aus-wallet-chip-x\" data-wallet-peak-delete=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" data-peak-index=\"" + index + "\" aria-label=\"删除该时段\">" + icon("close", 12) + "</button>",
			"</div>"
		].join("")).join("") : "<span class=\"aus-wallet-hint\">暂无高峰时段</span>",
		"  <button type=\"button\" class=\"aus-wallet-chip-add\" data-wallet-add-peak=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\">+ 添加时段</button>",
		"</div>"
	].join("");
}
/** 整卡重画会把浮层重建为 display:none；从菜单里切换开关后按 modelId 再打开一次。 */
function reopenModelMenu(doc, modelId) {
	if (!modelId) return;
	const dropdown = doc.getElementById("aus-wallet-model-drop-" + modelId);
	if (dropdown) dropdown.style.display = "block";
}
/** 忽略钱包的二次确认窗口：第一次点只切确认态，超时自动还原。 */
var IGNORE_CONFIRM_MS = 5e3;
var pendingIgnoreId = null;
var pendingIgnoreTimer = null;
function resetIgnoreConfirm() {
	pendingIgnoreId = null;
	if (pendingIgnoreTimer) {
		clearTimeout(pendingIgnoreTimer);
		pendingIgnoreTimer = null;
	}
}
/** 红色 ✕ 一次误触就会把钱包从视图里抹掉，故先换成「确认」再点一次才执行。 */
function paintIgnoreConfirm(button, confirming) {
	if (!button) return;
	if (confirming) {
		button.classList.add("is-confirming");
		button.innerHTML = icon("close", 14) + "<span>确认</span>";
		button.title = "再点一次确认忽略该钱包";
		button.setAttribute("aria-label", "再点一次确认忽略该钱包");
	} else {
		button.classList.remove("is-confirming");
		button.innerHTML = icon("close", 16);
		button.title = "忽略该钱包（历史与统计保留）";
		button.setAttribute("aria-label", "忽略钱包");
	}
}
function modelRowHTML(wallet, model) {
	const pending = !model.price.priceConfigured;
	const canDelete = model.source !== "builtin";
	const peakOn = model.price.usePeakPricing;
	const meta = esc$3(model.sourceModel) + (model.aliases.length ? " · 别名 " + esc$3(model.aliases.join("、")) : "") + (model.hidden === true ? " · 已隐藏" : "");
	const matchLine = model.priceMatch ? "<div class=\"aus-wallet-mmeta\" title=\"来源：" + esc$3(model.priceMatch.provider + " / " + model.priceMatch.catalogModel) + "\">↳ " + esc$3(model.priceMatch.catalogModel) + " · " + Math.round(model.priceMatch.score * 100) + "%</div>" : "";
	const tierHTML = (tier) => {
		const parts = [
			"hit",
			"miss",
			"output"
		].map((key) => "<label class=\"aus-wallet-pf\"><span>" + PRICE_KEY_LABEL[key] + "</span>" + priceField(wallet.id, model.id, tier, key, model.price[tier][key], pending) + "</label>");
		const hidden = tier === "peak" && !peakOn;
		return [
			"<div class=\"aus-wallet-mtier\" data-tier=\"" + tier + "\"" + (hidden ? " data-peak-hidden=\"1\"" : "") + ">",
			"  <div class=\"aus-wallet-mtier-label\">" + (peakOn ? TIER_LABEL[tier] : "价格") + "</div>",
			"  <div class=\"aus-wallet-pricegrid\">" + parts.join("") + "</div>",
			"</div>"
		].join("");
	};
	const switchRow = (label, html) => "<div class=\"aus-wallet-menu-row\"><span class=\"aus-wallet-menu-label\">" + label + "</span>" + html + "</div>";
	const menu = "<div id=\"aus-wallet-model-drop-" + esc$3(model.id) + "\" data-wallet-dropdown=\"1\" class=\"aus-wallet-drop is-right is-wide\" style=\"display:none;\">" + switchRow("峰谷计价", switchHTML("aus-wallet-peak-" + model.id, {
		checked: peakOn,
		ariaLabel: "峰谷计价",
		data: {
			"data-wallet-model-peak": "1",
			"data-wallet-id": wallet.id,
			"data-model-id": model.id
		}
	})) + "<div class=\"aus-wallet-menu-note\">打开后多出一组高峰价；关掉只是不显示，已填的高峰价仍留在本地。</div>" + switchRow("锁定价格", switchHTML("aus-wallet-lock-" + model.id, {
		checked: model.locked === true,
		ariaLabel: "锁定价格",
		data: {
			"data-wallet-model-lock": "1",
			"data-wallet-id": wallet.id,
			"data-model-id": model.id
		}
	})) + "<label class=\"aus-wallet-menu-row\"><span class=\"aus-wallet-menu-label\">上下文上限</span><input type=\"number\" min=\"1\" step=\"1000\" class=\"aus-field aus-field-num aus-wallet-ctx\" data-wallet-context-limit=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" data-model-id=\"" + esc$3(model.id) + "\" value=\"" + (model.contextLimit ?? "") + "\" placeholder=\"未知\" aria-label=\"上下文上限\" /></label><div class=\"aus-wallet-menu-sep\"></div>" + (canDelete ? "<button type=\"button\" class=\"aus-wallet-menu-item is-danger\" data-wallet-model-delete=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" data-model-id=\"" + esc$3(model.id) + "\">删除模型</button>" : "<div class=\"aus-wallet-menu-note\">内置模型不可删除</div>") + "</div>";
	return [
		"<div class=\"aus-wallet-mrow\" data-wallet-model-row=\"" + esc$3(model.id) + "\"" + (model.hidden === true ? " data-hidden=\"1\"" : "") + (pending ? " data-pending=\"1\"" : "") + ">",
		"  <div class=\"aus-wallet-mname\">",
		"    <input class=\"aus-field aus-wallet-model-name\" data-wallet-model-name=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" data-model-id=\"" + esc$3(model.id) + "\" value=\"" + esc$3(model.model) + "\" aria-label=\"模型名\" />",
		"    <div class=\"aus-wallet-mname-foot\">",
		"      <div class=\"aus-wallet-mmeta\">" + meta + "</div>",
		"    </div>",
		matchLine,
		"  </div>",
		"  <div class=\"aus-wallet-prices" + (peakOn ? " is-split" : "") + "\">",
		tierHTML("offpeak"),
		tierHTML("peak"),
		"  </div>",
		"  <div class=\"aus-wallet-mops\">",
		"    <span class=\"aus-wallet-src" + (pending ? " is-pending" : model.source === "sync" ? " is-sync" : "") + "\">" + sourceLabel(model) + "</span>",
		"    <button type=\"button\" class=\"aus-wallet-more-btn\" data-wallet-more-btn=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" data-model-id=\"" + esc$3(model.id) + "\" aria-label=\"更多操作\" aria-haspopup=\"true\">" + icon("menu", 16) + "</button>",
		menu,
		"  </div>",
		"</div>"
	].join("\n");
}
function renderModelRows(wallet, showHidden = false) {
	const models = wallet.models.filter((model) => showHidden || model.hidden !== true).sort((a, b) => {
		return Number(!a.price.priceConfigured) - Number(!b.price.priceConfigured) || a.model.localeCompare(b.model, "zh-CN");
	});
	if (!models.length) return "<div class=\"aus-wallet-empty\">尚未识别到模型，可手动添加或等待请求接入</div>";
	return models.map((model) => modelRowHTML(wallet, model)).join("");
}
function renderCredentialPicker(wallet) {
	const current = wallet.credentials.find((item) => item.id === wallet.balance.primaryCredentialId);
	return "<div class=\"aus-wallet-rel aus-wallet-inline\"><button type=\"button\" data-wallet-credential-btn=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" class=\"aus-pill aus-pill-sm aus-wallet-pill\" title=\"选择用于查询余额的主密钥\"><span class=\"aus-wallet-pill-label\">主密钥</span><span class=\"aus-wallet-pill-value\">" + esc$3(current?.label || "未指定") + "</span>" + icon("chevron-down", 14) + "</button>" + dropPanelHTML("aus-wallet-credential-drop-" + wallet.id, dropdownHtml(wallet.id, "credential", [{
		id: "",
		label: "无（使用钱包内校准密钥）",
		active: !wallet.balance.primaryCredentialId
	}, ...wallet.credentials.map((item) => ({
		id: item.id,
		label: item.label,
		active: item.id === wallet.balance.primaryCredentialId
	}))]), { wide: true }) + "</div>";
}
function renderAdapterPicker(wallet) {
	const current = BALANCE_ADAPTERS.find((item) => item.id === wallet.balance.adapter);
	return "<div class=\"aus-wallet-rel aus-wallet-adapter-row\"><button type=\"button\" data-wallet-adapter-btn=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" class=\"aus-pill aus-pill-sm aus-wallet-pill\" title=\"选择余额查询适配器\"><span class=\"aus-wallet-pill-label\">查询适配器</span><span class=\"aus-wallet-pill-value\">" + esc$3(current?.label || "自动识别") + "</span>" + icon("chevron-down", 14) + "</button><input class=\"aus-field aus-wallet-adapter-id\" data-wallet-adapter-user-id=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" value=\"" + esc$3(wallet.balance.userId || "") + "\" placeholder=\"用户 ID（new-api 需要）\" aria-label=\"用户 ID\" />" + dropPanelHTML("aus-wallet-adapter-drop-" + wallet.id, dropdownHtml(wallet.id, "adapter", [{
		id: "",
		label: "自动识别",
		active: !wallet.balance.adapter
	}, ...BALANCE_ADAPTERS.map((item) => ({
		id: item.id,
		label: item.label + (item.experimental ? "（实验）" : ""),
		active: item.id === wallet.balance.adapter
	}))]), { wide: true }) + "</div>";
}
function renderWalletCard(wallet, history) {
	const balanceAdapter = resolveBalanceAdapter(wallet);
	const supportsAuto = !!balanceAdapter && (balanceAdapter.supports.balance || balanceAdapter.supports.plan);
	const visibleModels = wallet.models.filter((model) => model.hidden !== true);
	const hiddenCount = wallet.models.length - visibleModels.length;
	const vendor = resolveVendor({
		sourceType: wallet.sourceType,
		endpointDisplay: wallet.endpointDisplay,
		endpointLabel: wallet.endpointLabel,
		endpointId: wallet.endpointId,
		models: visibleModels.map((model) => model.model)
	});
	const avatarLetter = vendorInitialFallback(wallet.name || wallet.endpointDisplay || wallet.endpointLabel || "");
	let showHidden = false;
	try {
		showHidden = window.parent?.localStorage?.getItem("aus_wallet_show_hidden_v1") === "1";
	} catch {}
	const pending = walletPendingModelCount(wallet);
	const isOfficial = wallet.id === DEEPSEEK_WALLET_ID;
	const selectedCredential = wallet.credentials.find((item) => item.id === wallet.balance.primaryCredentialId);
	const collapsed = wallet.collapsed !== false;
	const billingOpen = billingOpenWallets.has(wallet.id);
	const keyOpen = keyOpenWallets.has(wallet.id);
	const hasSavedKey = !!getWalletApiKey(wallet.id);
	const peakCount = wallet.peakHours.length;
	const peakSummary = (peakCount ? peakCount + " 个高峰时段" : "未设置高峰时段") + (wallet.weekendOffpeak ? " · 周末全天低谷" : "");
	const currencyCode = getDisplayCurrency().code;
	const vendorSvg = vendor ? vendorIconSvg(vendor.id, 22) : null;
	const avatarHTML = vendor ? "<div class=\"aus-wallet-avatar\" title=\"" + esc$3(vendor.label) + "\" style=\"--aus-wallet-avatar-bg:" + esc$3(vendor.color) + "\"" + (vendorSvg ? " data-has-icon=\"1\"" : vendor.mark.length > 1 ? " data-mark=\"multi\"" : "") + ">" + (vendorSvg || esc$3(vendor.mark)) + "</div>" : "<div class=\"aus-wallet-avatar\" title=\"" + esc$3(wallet.name) + "\">" + esc$3(avatarLetter) + "</div>";
	const autoSwitch = switchHTML("aus-wallet-auto-" + wallet.id, {
		checked: wallet.balance.mode === "auto",
		disabled: !supportsAuto,
		ariaLabel: "自动校准余额",
		data: {
			"data-wallet-auto-balance": "1",
			"data-wallet-id": wallet.id
		}
	});
	const weekendSwitch = switchHTML("aus-wallet-weekend-" + wallet.id, {
		checked: wallet.weekendOffpeak === true,
		ariaLabel: "周末全天按低谷计价",
		data: {
			"data-wallet-weekend": "1",
			"data-wallet-id": wallet.id
		}
	});
	const currencyPicker = "<div class=\"aus-wallet-rel aus-wallet-inline\"><button type=\"button\" data-wallet-currency-btn=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" class=\"aus-pill aus-pill-sm aus-wallet-pill\" title=\"余额币种\">" + esc$3(wallet.balance.currency) + icon("chevron-down", 14) + "</button>" + dropPanelHTML("aus-wallet-currency-drop-" + wallet.id, dropdownHtml(wallet.id, "currency", [{
		id: "CNY",
		label: "CNY",
		active: wallet.balance.currency === "CNY"
	}, {
		id: "USD",
		label: "USD",
		active: wallet.balance.currency === "USD"
	}]), { align: "right" }) + "</div>";
	const header = [
		"<div class=\"aus-wallet-header\">",
		avatarHTML,
		"  <div class=\"aus-wallet-identity\">",
		"    <div class=\"aus-wallet-name-row\">",
		"      <input data-wallet-name=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" class=\"aus-wallet-name-input\" value=\"" + esc$3(wallet.name) + "\" aria-label=\"钱包名称\" />",
		"      <span class=\"aus-wallet-badge " + (isOfficial ? "aus-wallet-badge-official" : "aus-wallet-badge-relay") + "\">" + (isOfficial ? "DeepSeek 官方" : esc$3(vendor?.label || "中转/自定义")) + "</span>",
		pending ? "      <span class=\"aus-wallet-badge is-warn\">" + pending + " 个待定价</span>" : "",
		"    </div>",
		"    <div class=\"aus-wallet-sub\">" + esc$3(wallet.endpointDisplay || wallet.endpointLabel || "本机官方接口") + " · " + esc$3(wallet.sourceType || "未识别") + "</div>",
		"  </div>",
		"  <div class=\"aus-wallet-metrics\"><div class=\"aus-wallet-metric\" title=\"" + esc$3(walletBalanceText(wallet)) + "\"><div class=\"aus-wallet-metric-label\">余额</div><div class=\"aus-wallet-metric-value\">" + esc$3(walletBalanceText(wallet)) + "</div></div></div>",
		"  <div class=\"aus-wallet-actions\">",
		"    <button type=\"button\" class=\"aus-wallet-icon-btn\" data-wallet-toggle=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" title=\"" + (collapsed ? "展开钱包详情" : "收起钱包详情") + "\" aria-label=\"" + (collapsed ? "展开钱包详情" : "收起钱包详情") + "\">" + (collapsed ? icon("chevron-down", 16) : icon("chevron-up", 16)) + "</button>",
		isOfficial ? "" : "    <button type=\"button\" class=\"aus-wallet-icon-btn is-danger\" data-wallet-ignore=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" title=\"忽略该钱包（历史与统计保留）\" aria-label=\"忽略钱包\">" + icon("close", 16) + "</button>",
		"  </div>",
		"</div>"
	].join("\n");
	const keyRow = keyOpen ? "<div class=\"aus-wallet-key-row\"><input type=\"password\" class=\"aus-field aus-field-grow\" data-wallet-api-key=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" value=\"\" placeholder=\"" + (hasSavedKey ? "已保存钱包校准密钥（留空不修改）" : "填写钱包校准密钥") + "\" aria-label=\"钱包校准密钥\" /><button type=\"button\" class=\"aus-btn-ghost\" data-wallet-save-key=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\">保存密钥</button></div>" : "<div class=\"aus-wallet-key-row\"><button type=\"button\" class=\"aus-wallet-linkbtn\" data-wallet-key-toggle=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\">" + (hasSavedKey ? "已保存校准密钥 · 修改" : "设置校准密钥") + "</button></div>";
	const calib = supportsAuto ? [
		"<div class=\"aus-wallet-calib-row\">",
		renderCredentialPicker(wallet),
		"  <button type=\"button\" class=\"aus-btn-primary\" data-wallet-calibrate=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\">立即校准</button>",
		"</div>",
		keyRow,
		"<div class=\"aus-wallet-calib-row\">" + renderAdapterPicker(wallet) + "</div>",
		"<div class=\"aus-wallet-hint\">查询方式：" + esc$3(balanceAdapter?.label || "无") + (balanceAdapter?.note ? "（" + esc$3(balanceAdapter.note) + "）" : "") + "；勾选「自动校准」后按设置页的校准间隔轮询；主密钥：" + esc$3(selectedCredential?.label || "未指定") + "</div>"
	].join("\n") : ["<div class=\"aus-wallet-hint\">该接入暂无可用查询适配器，可直接手工维护余额；中转站可在下方「查询适配器」中选择 new-api 并填写系统访问令牌与用户 ID。</div>", "<div class=\"aus-wallet-calib-row\">" + renderAdapterPicker(wallet) + "</div>"].join("\n");
	const balanceSection = [
		"<section class=\"aus-wallet-sec\">",
		"  <div class=\"aus-wallet-sec-head\">",
		"    <h4 class=\"aus-wallet-sec-title\">余额与校准</h4>",
		"    <label class=\"aus-wallet-switch-row\" title=\"按设置页的校准间隔自动查询余额\">自动校准" + autoSwitch + "</label>",
		"  </div>",
		"  <div class=\"aus-wallet-balance-grid\">",
		"    <div class=\"aus-wallet-balance-col\">",
		"      <div class=\"aus-wallet-balance-row\">",
		"        <span class=\"aus-wallet-balance-label\">手工余额</span>",
		"        <input data-wallet-balance-amount=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" class=\"aus-field aus-field-num aus-wallet-balance-input\" value=\"" + esc$3(wallet.balance.amount ?? "") + "\" placeholder=\"手工余额\" aria-label=\"手工余额\" />",
		currencyPicker,
		"      </div>",
		"      <div class=\"aus-wallet-hint\">已识别密钥：" + esc$3(credentialSummary(wallet)) + "</div>",
		"      <div class=\"aus-wallet-hint\">" + (wallet.balance.lastCalibrated ? "上次校准：" + esc$3(localDay(wallet.balance.lastCalibrated) + " " + localTimeHM(wallet.balance.lastCalibrated)) : "尚未校准过余额") + "</div>",
		"    </div>",
		"    <div class=\"aus-wallet-calib-col\">",
		calib,
		"    </div>",
		"  </div>",
		"</section>"
	].join("\n");
	const status = walletSyncStatus(wallet);
	const noteText = status.pending ? status.pending + " 个待匹配" : "";
	const modelSection = [
		"<section class=\"aus-wallet-sec\">",
		"  <div class=\"aus-wallet-sec-head is-actions\">",
		"    <h4 class=\"aus-wallet-sec-title\">模型与价格<span class=\"aus-wallet-sec-note\">单位 " + esc$3(currencyCode) + "/百万 tokens</span></h4>",
		"    <div class=\"aus-wallet-sec-actions\">",
		noteText ? "<div class=\"aus-wallet-pill-note is-warn\" title=\"" + esc$3(status.label) + "\">" + esc$3(noteText) + "</div>" : "",
		"      <button type=\"button\" class=\"aus-btn-ghost\" data-wallet-sync=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" title=\"按全部厂商目录匹配并写入价格（先预览再确认）\">" + icon("refresh", 14) + "同步价格</button>",
		"      <button type=\"button\" class=\"aus-btn-ghost\" data-wallet-toggle-hidden=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" style=\"display:" + (hiddenCount ? "inline-flex" : "none") + ";\">" + (showHidden ? "隐藏" : "显示") + " " + hiddenCount + " 个隐藏条目</button>",
		"      <button type=\"button\" class=\"aus-btn-ghost\" data-wallet-add-model=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\">+ 添加模型</button>",
		"    </div>",
		"  </div>",
		"  <div class=\"aus-wallet-rows\">" + renderModelRows(wallet, showHidden) + "</div>",
		"</section>"
	].join("\n");
	const billingSection = [
		"<section class=\"aus-wallet-sec aus-wallet-sec-billing\">",
		"  <button type=\"button\" class=\"aus-wallet-billing-toggle\" data-wallet-billing-toggle=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\" aria-expanded=\"" + (billingOpen ? "true" : "false") + "\">",
		"    <span class=\"aus-wallet-sec-title\">峰谷规则</span>",
		"    <span class=\"aus-wallet-billing-summary\">" + esc$3(peakSummary) + "</span>",
		icon(billingOpen ? "chevron-up" : "chevron-down", 14),
		"  </button>",
		billingOpen ? "<div class=\"aus-wallet-billing-body\">" + peaksHTML(wallet) + "<label class=\"aus-wallet-switch-row\">" + weekendSwitch + "周末全天按低谷</label>" + (isOfficial ? "<div class=\"aus-wallet-hint\">官方接口按 DeepSeek 规则计费：中国法定节假日全天空闲（内置数据覆盖 " + esc$3(CN_HOLIDAY_COVERAGE_LABEL) + "），调休上班的周末同样按空闲计价，可在设置中补充额外空闲日期。</div>" : "") + "</div>" : "",
		"</section>"
	].join("\n");
	const body = [
		"<div class=\"aus-wallet-body\" data-wallet-body=\"1\" style=\"display:" + (collapsed ? "none" : "grid") + ";\">",
		balanceSection,
		modelSection,
		hasPlanCapability(wallet) ? "<section class=\"aus-wallet-sec\">" + renderPlanBlock(wallet, history) + "</section>" : "",
		billingSection,
		"</div>"
	].join("\n");
	return "<section class=\"ds-card aus-wallet-card\" data-wallet-card=\"" + esc$3(wallet.id) + "\">" + header + body + "</section>";
}
function renderIgnoredWallets(ignored, wallets) {
	return ignored.map((id) => {
		const wallet = wallets.find((item) => item.id === id);
		if (!wallet) return "";
		return "<div class=\"aus-wallet-ignored-row\"><div class=\"aus-wallet-ignored-main\"><div class=\"aus-wallet-ignored-name\">" + esc$3(wallet.name) + "</div><div class=\"aus-wallet-hint\">" + esc$3(wallet.endpointDisplay || wallet.endpointLabel || "") + "</div></div><button type=\"button\" class=\"aus-btn-ghost\" data-wallet-restore=\"1\" data-wallet-id=\"" + esc$3(wallet.id) + "\">恢复显示</button></div>";
	}).filter(Boolean).join("") || "<div class=\"aus-wallet-hint\">暂无已忽略接入</div>";
}
var walletRenderToken = 0;
async function renderWalletView() {
	const doc = getDoc$4();
	const host = doc.getElementById("aus-wallet");
	if (!host) return;
	const token = ++walletRenderToken;
	const history = await repository.getAllHistoryLite();
	if (token !== walletRenderToken || !host.isConnected) return;
	const wallets = repository.getWallets();
	const ignored = repository.getIgnoredWalletIds();
	const ignoredSet = new Set(ignored);
	const active = wallets.filter((wallet) => !ignoredSet.has(wallet.id));
	const planCapable = active.filter((wallet) => resolveBalanceAdapter(wallet)?.supports.plan === true);
	const planRemoteCount = planCapable.filter((wallet) => (wallet.plan?.remote || []).length > 0).length;
	let walletFilter = "all";
	let walletQuery = "";
	try {
		walletFilter = window.parent?.localStorage?.getItem("aus_wallet_filter_v1") || "all";
		walletQuery = window.parent?.localStorage?.getItem("aus_wallet_query_v1") || "";
	} catch {}
	const filters = [
		{
			id: "all",
			label: "全部",
			count: active.length
		},
		{
			id: "pending",
			label: "有待定价",
			count: active.filter((wallet) => walletPendingModelCount(wallet) > 0).length
		},
		{
			id: "plan",
			label: "可查套餐",
			count: planCapable.length
		}
	];
	if (!filters.some((item) => item.id === walletFilter)) walletFilter = "all";
	const matchesFilter = (wallet) => {
		if (walletFilter === "pending") return walletPendingModelCount(wallet) > 0;
		if (walletFilter === "plan") return resolveBalanceAdapter(wallet)?.supports.plan === true;
		return true;
	};
	const anyCollapsed = active.some((wallet) => wallet.collapsed);
	const toolbar = [
		"<div class=\"ds-card aus-wallet-toolbar\">",
		"  <input class=\"aus-field aus-wallet-search\" data-wallet-search=\"1\" value=\"" + esc$3(walletQuery) + "\" placeholder=\"搜索钱包 / 地址 / 模型\" aria-label=\"搜索钱包\" />",
		"  <div class=\"aus-wallet-filters\">",
		filters.map((item) => "<button type=\"button\" class=\"aus-wallet-filter" + (walletFilter === item.id ? " is-active" : "") + "\" data-wallet-filter=\"" + item.id + "\">" + esc$3(item.label) + (item.count != null ? " <span>" + item.count + "</span>" : "") + "</button>").join(""),
		"  </div>",
		"  <button type=\"button\" class=\"aus-wallet-filter\" data-wallet-toggle-all=\"" + (anyCollapsed ? "expand" : "collapse") + "\">" + (anyCollapsed ? "展开全部" : "收起全部") + "</button>",
		"</div>"
	].join("\n");
	const visibleWallets = active.filter(matchesFilter);
	let balanceCny = 0;
	let balanceCount = 0;
	let pending = 0;
	for (const wallet of active) {
		const value = walletBalanceToCny(wallet, getWalletExchangeRate());
		if (value != null) {
			balanceCny += value;
			balanceCount++;
		}
		pending += walletPendingModelCount(wallet);
	}
	host.innerHTML = [
		"<div class=\"aus-wallet-list\">",
		"<div class=\"ds-card aus-wallet-summary\" id=\"aus-wallet-summary\">" + [
			{
				label: "钱包余额合计",
				value: money(balanceCny, 2),
				note: balanceCount + " 个钱包已设置余额",
				tone: ""
			},
			{
				label: "钱包数量",
				value: String(active.length),
				note: "已忽略 " + ignored.length + " 个",
				tone: ""
			},
			{
				label: "待定价模型",
				value: String(pending),
				note: "保存价格后自动重算",
				tone: pending ? " is-warn" : " is-ok"
			},
			{
				label: "可查套餐",
				value: String(planCapable.length),
				note: planRemoteCount ? "已查到 " + planRemoteCount + " 个" : "仅展示可查询的厂商",
				tone: ""
			}
		].map((item) => "<div class=\"aus-wallet-summary-item\"><div class=\"aus-wallet-summary-label\">" + esc$3(item.label) + "</div><div class=\"aus-wallet-summary-value" + item.tone + "\">" + item.value + "</div><div class=\"aus-wallet-summary-note\">" + esc$3(item.note) + "</div></div>").join("") + "</div>",
		toolbar,
		visibleWallets.length ? visibleWallets.map((wallet) => renderWalletCard(wallet, history)).join("") : "<div class=\"ds-card aus-wallet-empty\">没有符合筛选条件的钱包</div>",
		"<div class=\"ds-card aus-wallet-ignored\">",
		"  <div class=\"aus-wallet-sec-title\">已忽略接入</div>",
		renderIgnoredWallets(ignored, wallets),
		"</div>",
		"</div>"
	].join("\n");
	bindWalletView(doc);
}
function readModelPrices(row) {
	const result = {
		offpeak: {
			hit: 0,
			miss: 0,
			output: 0
		},
		peak: {
			hit: 0,
			miss: 0,
			output: 0
		}
	};
	row.querySelectorAll("input[data-wallet-price]").forEach((input) => {
		const tier = input.getAttribute("data-tier");
		const key = input.getAttribute("data-key");
		if ((tier === "offpeak" || tier === "peak") && (key === "hit" || key === "miss" || key === "output")) result[tier][key] = displayToCny(input.value);
	});
	return result;
}
/**
* 价格输入框改动后就地更新，**绝不整卡重画**。
* 移动端浏览器在 pointerdown 那一刻就定下焦点归属：用户点另一个价格框时，先触发旧框的 change，
* 若这里重画整卡，被点的 input 已被换成新节点，焦点落回已脱离文档的旧节点，输入法随即被收起。
* 所以只改这一行的状态类与卡头计数文案，其余数字等下次进入钱包页等正常渲染刷新。
*/
function paintPricedRow(row) {
	row.removeAttribute("data-pending");
	row.querySelectorAll("input[data-wallet-price]").forEach((input) => input.classList.remove("is-pending"));
	const source = row.querySelector(".aus-wallet-src");
	if (source) {
		source.classList.remove("is-pending", "is-sync");
		source.textContent = "自定义";
	}
}
/** 卡头「N 个待定价」徽标、「N 个待匹配」灰字与「有待定价」筛选计数只改文案，不重建节点。 */
function refreshWalletPendingHints(doc, walletId) {
	const wallet = repository.getWallets().find((item) => item.id === walletId);
	if (!wallet) return;
	const card = Array.from(doc.querySelectorAll("[data-wallet-card]")).find((node) => node.getAttribute("data-wallet-card") === walletId);
	if (!card) return;
	const pending = walletPendingModelCount(wallet);
	const badge = card.querySelector(".aus-wallet-name-row .aus-wallet-badge.is-warn");
	if (badge) {
		if (pending > 0) badge.textContent = pending + " 个待定价";
		else badge.remove();
	}
	const status = walletSyncStatus(wallet);
	const note = card.querySelector(".aus-wallet-pill-note");
	if (note) {
		if (status.pending > 0) {
			note.textContent = status.pending + " 个待匹配";
			note.setAttribute("title", status.label);
		} else note.remove();
	}
	const ignored = repository.getIgnoredWalletIds();
	const filterCount = doc.querySelector("[data-wallet-filter=\"pending\"] span");
	if (filterCount) filterCount.textContent = String(repository.getWallets().filter((item) => !ignored.includes(item.id)).filter((item) => walletPendingModelCount(item) > 0).length);
}
function bindWalletView(doc) {
	doc.querySelectorAll("[data-wallet-toggle]").forEach((button) => {
		button.onclick = () => {
			const walletId = button.getAttribute("data-wallet-id");
			if (!walletId) return;
			repository.updateWallet(walletId, (wallet) => {
				wallet.collapsed = wallet.collapsed === false;
			});
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-name]").forEach((input) => {
		input.onchange = () => {
			const walletId = input.getAttribute("data-wallet-id");
			const name = String(input.value || "").trim();
			if (!walletId || !name) return renderWalletView();
			repository.updateWallet(walletId, (wallet) => {
				wallet.name = name;
			});
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-balance-amount]").forEach((input) => {
		input.onchange = () => {
			const walletId = input.getAttribute("data-wallet-id");
			if (!walletId) return;
			repository.updateWallet(walletId, (wallet) => {
				wallet.balance.amount = String(input.value || "").trim() || null;
				wallet.balance.mode = wallet.balance.mode === "auto" ? "auto" : "manual";
			});
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-auto-balance]").forEach((input) => {
		input.onchange = () => {
			const walletId = input.getAttribute("data-wallet-id");
			if (!walletId) return;
			repository.updateWallet(walletId, (wallet) => {
				wallet.balance.mode = input.checked ? "auto" : "manual";
			});
			try {
				import("./balance-B4KF8BRM.js").then((n) => n.t).then((mod) => mod.restartBalanceTimer?.());
			} catch {}
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-weekend]").forEach((input) => {
		input.onchange = () => {
			const walletId = input.getAttribute("data-wallet-id");
			if (!walletId) return;
			repository.updateWallet(walletId, (wallet) => {
				wallet.weekendOffpeak = !!input.checked;
			});
			repository.recalcWallet(walletId).catch(() => {});
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-save-key]").forEach((button) => {
		button.onclick = () => {
			const walletId = button.getAttribute("data-wallet-id");
			const input = doc.querySelector(`[data-wallet-api-key][data-wallet-id="${walletId}"]`);
			if (!walletId || !input) return;
			saveWalletApiKey(walletId, input.value.trim());
			toast("success", input.value.trim() ? "钱包校准密钥已保存" : "钱包校准密钥已清除");
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-calibrate]").forEach((button) => {
		button.onclick = async () => {
			const walletId = button.getAttribute("data-wallet-id");
			if (!walletId) return;
			button.textContent = "校准中…";
			await queryWalletBalance(walletId, false);
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-sync]").forEach((button) => {
		button.onclick = (event) => {
			event.stopPropagation();
			openWalletSyncPreview({
				walletId: button.getAttribute("data-wallet-id") || void 0,
				onDone: () => {
					renderWalletView();
				}
			}).catch(() => {});
		};
	});
	doc.querySelectorAll("[data-wallet-toggle-hidden]").forEach((button) => {
		button.onclick = (event) => {
			event.stopPropagation();
			try {
				const storage = window.parent?.localStorage ?? null;
				const current = storage?.getItem("aus_wallet_show_hidden_v1") === "1";
				storage?.setItem("aus_wallet_show_hidden_v1", current ? "0" : "1");
			} catch {}
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-ignore]").forEach((button) => {
		const walletId = button.getAttribute("data-wallet-id");
		if (walletId && pendingIgnoreId === walletId) paintIgnoreConfirm(button, true);
		button.onclick = () => {
			if (!walletId) return;
			if (pendingIgnoreId === walletId) {
				resetIgnoreConfirm();
				repository.setWalletIgnored(walletId, true);
				renderWalletView();
				return;
			}
			pendingIgnoreId = walletId;
			if (pendingIgnoreTimer) clearTimeout(pendingIgnoreTimer);
			pendingIgnoreTimer = setTimeout(() => {
				const targetId = pendingIgnoreId;
				resetIgnoreConfirm();
				paintIgnoreConfirm(targetId ? doc.querySelector("[data-wallet-ignore=\"1\"][data-wallet-id=\"" + targetId + "\"]") : null, false);
			}, IGNORE_CONFIRM_MS);
			paintIgnoreConfirm(button, true);
			toast("info", "再点一次确认忽略该钱包");
		};
	});
	doc.querySelectorAll("[data-wallet-restore]").forEach((button) => {
		button.onclick = () => {
			const walletId = button.getAttribute("data-wallet-id");
			if (!walletId) return;
			repository.setWalletIgnored(walletId, false);
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-add-peak]").forEach((button) => {
		button.onclick = () => {
			const walletId = button.getAttribute("data-wallet-id");
			if (!walletId) return;
			repository.updateWallet(walletId, (wallet) => {
				wallet.peakHours.push({
					start: "09:00",
					end: "12:00"
				});
			});
			repository.recalcWallet(walletId).catch(() => {});
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-peak]").forEach((input) => {
		input.onchange = () => {
			const walletId = input.getAttribute("data-wallet-id");
			const index = parseInt(input.getAttribute("data-peak-index") || "-1", 10);
			const field = input.getAttribute("data-peak-field");
			if (!walletId || index < 0 || field !== "start" && field !== "end") return;
			repository.updateWallet(walletId, (wallet) => {
				const item = wallet.peakHours[index];
				if (!item) return;
				if (field === "start") item.start = input.value;
				else item.end = input.value;
			});
			repository.recalcWallet(walletId).catch(() => {});
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-peak-delete]").forEach((button) => {
		button.onclick = () => {
			const walletId = button.getAttribute("data-wallet-id");
			const index = parseInt(button.getAttribute("data-peak-index") || "-1", 10);
			if (!walletId || index < 0) return;
			repository.updateWallet(walletId, (wallet) => {
				if (wallet.peakHours.length <= 1) return;
				wallet.peakHours.splice(index, 1);
			});
			repository.recalcWallet(walletId).catch(() => {});
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-add-model]").forEach((button) => {
		button.onclick = () => {
			const walletId = button.getAttribute("data-wallet-id");
			if (!walletId) return;
			const modelName = window.prompt("输入模型名");
			if (!modelName || !modelName.trim()) return;
			const name = modelName.trim();
			repository.updateWallet(walletId, (wallet) => {
				if (wallet.models.some((item) => item.model === name)) return;
				const now = Date.now();
				wallet.models.push({
					id: `manual:${now}:${Math.random().toString(36).slice(2, 8)}`,
					sourceModel: name,
					model: name,
					aliases: [],
					price: {
						usePeakPricing: wallet.kind === "official",
						offpeak: {
							hit: 0,
							miss: 0,
							output: 0
						},
						peak: {
							hit: 0,
							miss: 0,
							output: 0
						},
						priceConfigured: false
					},
					source: "discovered",
					locked: false,
					discoveredAt: now,
					lastSeen: now,
					updatedAt: now
				});
			});
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-model-name]").forEach((input) => {
		input.onchange = () => {
			const walletId = input.getAttribute("data-wallet-id");
			const modelId = input.getAttribute("data-model-id");
			const nextName = String(input.value || "").trim();
			if (!walletId || !modelId || !nextName) return renderWalletView();
			repository.updateWallet(walletId, (wallet) => {
				const model = wallet.models.find((item) => item.id === modelId);
				if (!model || model.model === nextName) return;
				if (model.model && !model.aliases.includes(model.model)) model.aliases.push(model.model);
				model.model = nextName;
				model.source = model.source === "builtin" ? "manual" : model.source;
				model.updatedAt = Date.now();
			});
			repository.recalcWallet(walletId).catch(() => {});
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-context-limit]").forEach((input) => {
		input.onchange = () => {
			const walletId = input.getAttribute("data-wallet-id");
			const modelId = input.getAttribute("data-model-id");
			if (!walletId || !modelId) return;
			const value = parseFloat(String(input.value || ""));
			const contextLimit = Number.isFinite(value) && value > 0 ? Math.round(value) : null;
			repository.updateWallet(walletId, (wallet) => {
				const model = wallet.models.find((item) => item.id === modelId);
				if (model) {
					model.contextLimit = contextLimit ?? defaultContextLimitForModel(model.sourceModel);
					model.contextLimitManual = contextLimit != null;
				}
			});
			const docOf = input.ownerDocument || doc;
			renderWalletView().then(() => reopenModelMenu(docOf, modelId)).catch(() => {});
		};
	});
	doc.querySelectorAll("input[data-wallet-price]").forEach((input) => {
		input.onchange = () => {
			const row = input.closest("[data-wallet-model-row]");
			const walletId = input.getAttribute("data-wallet-id");
			const modelId = input.getAttribute("data-model-id");
			if (!row || !walletId || !modelId) return;
			const prices = readModelPrices(row);
			repository.updateWallet(walletId, (wallet) => {
				const model = wallet.models.find((item) => item.id === modelId);
				if (!model) return;
				model.price.offpeak = prices.offpeak;
				model.price.peak = prices.peak;
				model.price.priceConfigured = true;
				model.source = "manual";
				model.updatedAt = Date.now();
			});
			repository.recalcWallet(walletId).catch(() => {});
			paintPricedRow(row);
			refreshWalletPendingHints(input.ownerDocument || doc, walletId);
		};
	});
	doc.querySelectorAll("[data-wallet-model-peak]").forEach((input) => {
		input.onchange = () => {
			const walletId = input.getAttribute("data-wallet-id");
			const modelId = input.getAttribute("data-model-id");
			if (!walletId || !modelId) return;
			repository.updateWallet(walletId, (wallet) => {
				const model = wallet.models.find((item) => item.id === modelId);
				if (!model) return;
				model.price.usePeakPricing = !!input.checked;
				model.updatedAt = Date.now();
			});
			repository.recalcWallet(walletId).catch(() => {});
			const docOf = input.ownerDocument || doc;
			renderWalletView().then(() => reopenModelMenu(docOf, modelId)).catch(() => {});
		};
	});
	doc.querySelectorAll("[data-wallet-model-lock]").forEach((input) => {
		input.onchange = () => {
			const walletId = input.getAttribute("data-wallet-id");
			const modelId = input.getAttribute("data-model-id");
			if (!walletId || !modelId) return;
			repository.updateWallet(walletId, (wallet) => {
				const model = wallet.models.find((item) => item.id === modelId);
				if (model) model.locked = !!input.checked;
			});
		};
	});
	doc.querySelectorAll("[data-wallet-model-delete]").forEach((button) => {
		button.onclick = () => {
			const walletId = button.getAttribute("data-wallet-id");
			const modelId = button.getAttribute("data-model-id");
			if (!walletId || !modelId) return;
			repository.updateWallet(walletId, (wallet) => {
				wallet.models = wallet.models.filter((item) => item.id !== modelId || item.source === "builtin");
			});
			repository.recalcWallet(walletId).catch(() => {});
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-currency-btn]").forEach((button) => {
		button.onclick = (event) => {
			event.stopPropagation();
			const walletId = button.getAttribute("data-wallet-id");
			const dropdown = doc.getElementById(`aus-wallet-currency-drop-${walletId}`);
			if (!dropdown) return;
			closeOtherDropdowns(dropdown.id);
			dropdown.style.display = dropdown.style.display === "block" ? "none" : "block";
		};
	});
	doc.querySelectorAll("[data-wallet-adapter-btn]").forEach((button) => {
		button.onclick = (event) => {
			event.stopPropagation();
			const walletId = button.getAttribute("data-wallet-id");
			const dropdown = doc.getElementById("aus-wallet-adapter-drop-" + walletId);
			if (!dropdown) return;
			closeOtherDropdowns(dropdown.id);
			dropdown.style.display = dropdown.style.display === "block" ? "none" : "block";
		};
	});
	doc.querySelectorAll("[data-wallet-adapter-user-id]").forEach((input) => {
		input.onchange = () => {
			const walletId = input.getAttribute("data-wallet-id");
			const value = String(input.value || "").trim();
			if (!walletId) return;
			repository.updateWallet(walletId, (wallet) => {
				wallet.balance.userId = value || null;
			});
		};
	});
	doc.querySelectorAll("[data-wallet-credential-btn]").forEach((button) => {
		button.onclick = (event) => {
			event.stopPropagation();
			const walletId = button.getAttribute("data-wallet-id");
			const dropdown = doc.getElementById(`aus-wallet-credential-drop-${walletId}`);
			if (!dropdown) return;
			closeOtherDropdowns(dropdown.id);
			dropdown.style.display = dropdown.style.display === "block" ? "none" : "block";
		};
	});
	doc.querySelectorAll("[data-wallet-select]").forEach((item) => {
		item.onclick = (event) => {
			event.stopPropagation();
			const walletId = item.getAttribute("data-wallet-id");
			const kind = item.getAttribute("data-wallet-select");
			const value = item.getAttribute("data-value") || "";
			if (!walletId) return;
			if (kind === "currency") repository.updateWallet(walletId, (wallet) => {
				wallet.balance.currency = value;
			});
			else if (kind === "adapter") repository.updateWallet(walletId, (wallet) => {
				wallet.balance.adapter = value || null;
			});
			else if (kind === "credential") repository.updateWallet(walletId, (wallet) => {
				wallet.balance.primaryCredentialId = value || null;
			});
			closeDropdownsInstant();
			afterNextPaint(() => renderWalletView());
		};
	});
	const searchInput = doc.querySelector("[data-wallet-search]");
	if (searchInput) {
		const applySearch = () => {
			const keyword = String(searchInput.value || "").trim().toLowerCase();
			try {
				window.parent?.localStorage?.setItem("aus_wallet_query_v1", keyword);
			} catch {}
			doc.querySelectorAll("[data-wallet-card]").forEach((card) => {
				const walletId = card.getAttribute("data-wallet-card");
				const wallet = repository.getWallet(walletId);
				if (!wallet) return;
				const hay = [
					wallet.name,
					wallet.endpointDisplay,
					wallet.endpointLabel,
					...wallet.models.map((model) => model.model)
				].filter(Boolean).join(" ").toLowerCase();
				card.style.display = !keyword || hay.includes(keyword) ? "" : "none";
			});
		};
		searchInput.oninput = applySearch;
		if (String(searchInput.value || "").trim()) applySearch();
	}
	doc.querySelectorAll("[data-wallet-filter]").forEach((button) => {
		button.onclick = () => {
			try {
				window.parent?.localStorage?.setItem("aus_wallet_filter_v1", button.getAttribute("data-wallet-filter") || "all");
			} catch {}
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-toggle-all]").forEach((button) => {
		button.onclick = () => {
			const expand = button.getAttribute("data-wallet-toggle-all") === "expand";
			const next = repository.getWallets().map((wallet) => cloneWallet(wallet));
			next.forEach((wallet) => {
				wallet.collapsed = !expand;
			});
			repository.replaceWallets(next);
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-billing-toggle]").forEach((button) => {
		button.onclick = () => {
			const walletId = button.getAttribute("data-wallet-id");
			if (!walletId) return;
			if (billingOpenWallets.has(walletId)) billingOpenWallets.delete(walletId);
			else billingOpenWallets.add(walletId);
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-key-toggle]").forEach((button) => {
		button.onclick = () => {
			const walletId = button.getAttribute("data-wallet-id");
			if (!walletId) return;
			if (keyOpenWallets.has(walletId)) keyOpenWallets.delete(walletId);
			else keyOpenWallets.add(walletId);
			renderWalletView();
		};
	});
	doc.querySelectorAll("[data-wallet-more-btn]").forEach((button) => {
		button.onclick = (event) => {
			event.stopPropagation();
			const modelId = button.getAttribute("data-model-id");
			const dropdown = doc.getElementById("aus-wallet-model-drop-" + modelId);
			if (!dropdown) return;
			closeOtherDropdowns(dropdown.id);
			dropdown.style.display = dropdown.style.display === "block" ? "none" : "block";
		};
	});
	for (const wallet of repository.getWallets()) bindPlanBlock(doc, wallet.id, () => {
		renderWalletView();
	});
	if (!bindWalletView._outsideBound) {
		bindWalletView._outsideBound = true;
		doc.addEventListener("click", (event) => {
			const target = event.target;
			if (!target?.closest?.("[data-wallet-dropdown]") && !target?.closest?.("[data-wallet-currency-btn]") && !target?.closest?.("[data-wallet-credential-btn]") && !target?.closest?.("[data-wallet-adapter-btn]") && !target?.closest?.("[data-wallet-more-btn]")) closeDropdowns();
		});
	}
}
//#endregion
//#region src/ui/back-button.ts
/**
* 二级页「返回」按钮的唯一来源。
*
* 对话展示管理 / 请求日志 / 其他请求三页各有一处返回按钮，回到哪一页统一由
* `panel.ts#returnFromChild()` 决定 —— 按钮本身不写目标页名，否则来源一变文案
* 就说错话（例如从设置进日志、再从日志进其他请求，实际是回日志页）。
*
* 外观与位置统一交给 style.css 的 `.aus-back-btn`：三页同一副样子，且一律
* `margin-left:auto` 贴工具行最右端。**不要复用** `.aus-pill` / `.aus-log-link` /
* `.aus-chat-manage-btn`：它们都被同排其它动作按钮共用，改观感会连带改一片。
*/
function backButtonHTML(opts = {}) {
	const attrs = [];
	if (opts.id) attrs.push("id=\"" + esc$3(opts.id) + "\"");
	attrs.push("type=\"button\"");
	attrs.push("class=\"aus-back-btn\"");
	attrs.push("data-aus-back=\"1\"");
	attrs.push("aria-label=\"返回上一页\"");
	attrs.push("title=\"" + esc$3(opts.title || "返回上一页") + "\"");
	for (const [key, value] of Object.entries(opts.data || {})) attrs.push(esc$3(key) + "=\"" + esc$3(value) + "\"");
	return "<button " + attrs.join(" ") + ">" + icon("chevron-left", 14) + "返回</button>";
}
//#endregion
//#region src/ui/chat-manage.ts
/**
* 对话展示管理页（`data-view="chat-manage"`）。
*
* 入口三处，都进同一个页面：概览「按对话统计」标题右侧、趋势预测页顶部、
* 设置页的「对话展示」设置项。页面本身是扁平同级视图，不挂在任何导航 tab 下，
* 底栏布局下由 `nav-model.ts#CHILD_PARENT` 归到「概览」tab（底栏高亮与顶栏返回
* 都回到进入前的来源页，来源由 `panel.ts` 记录并注入 `initChatManageView`）。
*
* 页面管两件事，两套独立的隐藏集合（`chat-visibility.ts`）：
* - 「表格展示」：该对话是否出现在概览「按对话统计」表里；
* - 「下拉选项」：该对话是否出现在统计页/历史页/趋势预测页的「对话」下拉胶囊里。
* 两者都只改展示，不删数据、不参与任何统计口径——热力图、统计、历史、趋势预测、
* 能耗评分依旧按全量历史计算，与用户要求「不影响数据统计展示」一致。
*/
var navigator$2 = null;
/** 切页导航回调由 panel.ts 注册（避免 chat-manage 反向 import panel 造成循环依赖） */
function initChatManageView(opts) {
	navigator$2 = opts;
}
function getDoc$3() {
	return window.parent?.document ?? document;
}
/** 搜索关键词（只在本页内过滤显示，不进存储） */
var keyword$1 = "";
/** 最近一次聚合结果，供搜索、模式切换与重绘复用 */
var rows$1 = [];
/** 当前管理模式：表格展示 / 下拉选项（只在本次会话内记忆） */
var mode$1 = "table";
/** 渲染令牌：热数据先画、冷数据补全，快速切页时丢弃过期结果 */
var renderToken$1 = 0;
var MODES$1 = [{
	key: "table",
	label: "表格展示",
	title: "控制哪些对话出现在概览「按对话统计」表格",
	desc: "只控制「按对话统计」表格里是否列出该对话：隐藏不会删除任何数据，热力图、用量统计、历史记录与趋势预测仍按全部历史计算。"
}, {
	key: "picker",
	label: "下拉选项",
	title: "控制哪些对话出现在各页「对话」下拉胶囊",
	desc: "只控制统计页、历史页与趋势预测页的「对话」下拉胶囊里是否列出该对话：隐藏不会删除任何数据，各页统计口径不变。"
}];
function modeInfo$1() {
	return MODES$1.find((m) => m.key === mode$1) || MODES$1[0];
}
/** 两个模式共用的默认规则说明（只写一处，两个 tab 都带上） */
var DEFAULT_HIDE_HINT = " · 轮数 ≤ 5 的对话默认不展示（试聊、废聊自动收起），想看得单独打开；轮数涨过 5 轮会自动恢复。";
function shellHTML$1() {
	const info = modeInfo$1();
	return [
		"<div id=\"aus-chat-manage-head\">",
		"<div class=\"aus-chat-manage-lead\">",
		"<div class=\"aus-chat-manage-title\">对话展示管理</div>",
		"<div class=\"aus-chat-manage-desc\" id=\"aus-chat-manage-desc\">" + esc$3(info.desc + DEFAULT_HIDE_HINT) + "</div>",
		"</div>",
		"<div id=\"aus-chat-manage-tools\">",
		"<input id=\"aus-chat-manage-search\" type=\"text\" placeholder=\"搜索对话\" value=\"" + esc$3(keyword$1) + "\" />",
		"<button id=\"aus-chat-manage-reset\" type=\"button\" class=\"aus-chat-manage-btn\">全部显示</button>",
		"<button id=\"aus-chat-manage-hide-all\" type=\"button\" class=\"aus-chat-manage-btn\">全部隐藏</button>",
		backButtonHTML({
			id: "aus-chat-manage-back",
			title: "回到进入本页之前的页面"
		}),
		"</div>",
		"</div>",
		"<div id=\"aus-chat-manage-modes\" data-mode=\"" + mode$1 + "\" role=\"tablist\" aria-label=\"管理模式\">",
		"<span class=\"aus-chat-manage-mode-thumb\" aria-hidden=\"true\"></span>",
		MODES$1.map((m) => "<button type=\"button\" class=\"aus-chat-manage-mode\" role=\"tab\" data-manage-mode=\"" + m.key + "\" data-active=\"" + (m.key === mode$1 ? "1" : "0") + "\" aria-selected=\"" + (m.key === mode$1 ? "true" : "false") + "\" title=\"" + esc$3(m.title) + "\">" + esc$3(m.label) + "</button>").join(""),
		"</div>",
		"<div class=\"ds-card aus-chat-manage-card\">",
		"<div id=\"aus-chat-manage-list\"></div>",
		"</div>",
		"<div id=\"aus-chat-manage-foot\"></div>"
	].join("");
}
function rowHTML$1(row, index) {
	const key = chatVisibilityKey(row.chatId);
	const hidden = isHiddenFor(mode$1, key, row.count);
	let costTxt = "¥" + row.cost.toFixed(4);
	try {
		costTxt = formatMoney(row.cost, 4);
	} catch {}
	const meta = row.count + " 轮 · " + formatToken(row.total, tokenUnitOf(state$2.settings)) + " tokens · " + costTxt;
	const aria = row.displayName + "：" + (mode$1 === "picker" ? "在「对话」下拉胶囊中展示" : "在按对话统计中展示");
	return [
		"<div class=\"aus-chat-manage-row\" data-chat-row=\"" + esc$3(key) + "\" data-chat-rounds=\"" + row.count + "\" data-chat-name=\"" + esc$3(row.displayName.toLowerCase()) + "\" data-hidden=\"" + (hidden ? "1" : "0") + "\">",
		"<div class=\"aus-chat-manage-main\">",
		"<div class=\"aus-chat-manage-name\" title=\"" + esc$3(row.chatId || row.displayName) + "\">" + esc$3(row.displayName) + "</div>",
		"<div class=\"aus-chat-manage-meta\">" + meta + "</div>",
		"</div>",
		"<span class=\"aus-chat-manage-state\" data-state>" + (hidden ? "已隐藏" : "展示中") + "</span>",
		switchHTML("aus-chat-sw-" + index, {
			checked: !hidden,
			ariaLabel: aria
		}),
		"</div>"
	].join("");
}
function applyKeywordFilter$1(doc) {
	const list = doc.getElementById("aus-chat-manage-list");
	if (!list) return;
	const kw = keyword$1.trim().toLowerCase();
	list.querySelectorAll("[data-chat-row]").forEach((el) => {
		const name = el.getAttribute("data-chat-name") || "";
		el.style.display = !kw || name.includes(kw) ? "" : "none";
	});
}
function paintFoot$1(doc) {
	const foot = doc.getElementById("aus-chat-manage-foot");
	if (!foot) return;
	const total = rows$1.length;
	const hidden = countHiddenFor(mode$1, rows$1);
	const where = mode$1 === "picker" ? "「对话」下拉胶囊" : "「按对话统计」表";
	foot.textContent = total ? "共 " + total + " 个对话 · 已隐藏 " + hidden + " 个" + (hidden ? "（隐藏项不会出现在" + where + "中）" : "") : "暂无对话数据";
}
/** 重画列表（数据、模式或显隐变更后调用） */
function paintList$1(doc) {
	const list = doc.getElementById("aus-chat-manage-list");
	if (!list) return;
	if (!rows$1.length) {
		list.innerHTML = "<div style=\"padding:20px 16px;text-align:center;color:var(--ds-text-3);font-size:var(--aus-fs-sm);\">暂无可管理的对话，产生用量记录后即可在此设置</div>";
		paintFoot$1(doc);
		return;
	}
	list.innerHTML = rows$1.map((row, i) => rowHTML$1(row, i)).join("");
	applyKeywordFilter$1(doc);
	paintFoot$1(doc);
	try {
		paintChatManageBadge(doc);
	} catch {}
}
/**
* 滑块定位：按当前选中按钮的实测几何写入 position/size（与底栏指示胶囊同一套思路）。
* 不假设两项等宽、也不写死 50%，改文案、换字号、改内距都不会错位；首次定位关过渡，避免从左侧飞过来。
*/
function paintModeThumb$1(doc) {
	const wrap = doc.getElementById("aus-chat-manage-modes");
	if (!wrap) return;
	const btn = wrap.querySelector("[data-manage-mode=\"" + mode$1 + "\"]");
	const thumb = wrap.querySelector(".aus-chat-manage-mode-thumb");
	if (!btn || !thumb) return;
	const wr = wrap.getBoundingClientRect();
	const br = btn.getBoundingClientRect();
	if (!wr.width || !br.width) {
		thumb.style.opacity = "0";
		return;
	}
	thumb.style.opacity = "1";
	thumb.style.width = Math.round(br.width) + "px";
	thumb.style.height = Math.round(br.height) + "px";
	const next = "translate3d(" + Math.round(br.left - wr.left) + "px," + Math.round(br.top - wr.top) + "px,0)";
	if (wrap.getAttribute("data-ready") !== "1") {
		const prev = thumb.style.transition;
		thumb.style.transition = "none";
		thumb.style.transform = next;
		thumb.offsetWidth;
		thumb.style.transition = prev;
		wrap.setAttribute("data-ready", "1");
	} else thumb.style.transform = next;
}
/** 窗口尺寸变化（含窄屏断点切换内距）后重新贴合；同一容器只绑一次 */
function bindModeThumbResize$1(doc) {
	const wrap = doc.getElementById("aus-chat-manage-modes");
	if (!wrap || wrap.getAttribute("data-thumb-resize") === "1") return;
	wrap.setAttribute("data-thumb-resize", "1");
	try {
		doc.defaultView?.addEventListener("resize", () => {
			try {
				paintModeThumb$1(doc);
			} catch {}
		});
	} catch {}
}
/** 切换管理模式：重画描述、滑块与其选中态，再重画整张列表 */
function paintMode$1(doc) {
	const desc = doc.getElementById("aus-chat-manage-desc");
	if (desc) desc.textContent = modeInfo$1().desc + DEFAULT_HIDE_HINT;
	const wrap = doc.getElementById("aus-chat-manage-modes");
	if (wrap) wrap.setAttribute("data-mode", mode$1);
	doc.querySelectorAll("[data-manage-mode]").forEach((el) => {
		const on = el.getAttribute("data-manage-mode") === mode$1;
		el.setAttribute("data-active", on ? "1" : "0");
		el.setAttribute("aria-selected", on ? "true" : "false");
	});
	try {
		paintModeThumb$1(doc);
	} catch {}
	paintList$1(doc);
}
/** 绑定 shell 内的按钮与列表事件（幂等：只在首次构建 shell 时绑定一次） */
function bindShell$1(doc) {
	const list = doc.getElementById("aus-chat-manage-list");
	list?.addEventListener("change", (e) => {
		const input = e.target;
		if (!input || input.type !== "checkbox") return;
		const rowEl = input.closest("[data-chat-row]");
		const key = rowEl?.getAttribute("data-chat-row") || "";
		if (!key) return;
		const rounds = Number(rowEl?.getAttribute("data-chat-rounds") || 0) || 0;
		setHiddenFor(mode$1, key, !input.checked, rounds);
		if (rowEl) {
			rowEl.setAttribute("data-hidden", input.checked ? "0" : "1");
			const stateEl = rowEl.querySelector("[data-state]");
			if (stateEl) stateEl.textContent = input.checked ? "展示中" : "已隐藏";
		}
		paintFoot$1(doc);
		try {
			paintChatManageBadge(doc);
		} catch {}
	});
	list?.addEventListener("click", (e) => {
		const target = e.target;
		if (!target || target.closest("label.aus-switch")) return;
		const rowEl = target.closest("[data-chat-row]");
		if (!rowEl) return;
		const input = rowEl.querySelector("input[type=\"checkbox\"]");
		if (!input) return;
		input.checked = !input.checked;
		input.dispatchEvent(new doc.defaultView.Event("change", { bubbles: true }));
	});
	const search = doc.getElementById("aus-chat-manage-search");
	search?.addEventListener("input", () => {
		keyword$1 = search.value || "";
		applyKeywordFilter$1(doc);
	});
	doc.getElementById("aus-chat-manage-reset")?.addEventListener("click", () => {
		revealAllFor(mode$1, rows$1.map((row) => ({
			key: chatVisibilityKey(row.chatId),
			rounds: row.count
		})));
		paintList$1(doc);
	});
	doc.getElementById("aus-chat-manage-hide-all")?.addEventListener("click", () => {
		setAllHiddenFor(mode$1, rows$1.map((row) => chatVisibilityKey(row.chatId)), true);
		paintList$1(doc);
	});
	doc.getElementById("aus-chat-manage-back")?.addEventListener("click", () => {
		try {
			navigator$2?.go();
		} catch {}
	});
	doc.querySelectorAll("[data-manage-mode]").forEach((el) => {
		el.addEventListener("click", () => {
			const next = el.getAttribute("data-manage-mode");
			if (next !== "table" && next !== "picker") return;
			if (next === mode$1) return;
			mode$1 = next;
			paintMode$1(doc);
		});
	});
}
/**
* 渲染管理页：先用热数据（热区最近 2000 条）立即出图，再异步用冷存储全量补全，
* 避免打开页面时空白等待 IndexedDB（与概览「按对话统计」同一套补全思路）。
*/
async function renderChatManageView() {
	const doc = getDoc$3();
	const host = doc.getElementById("aus-chat-manage-body");
	if (!host) return;
	if (!host.firstChild) {
		host.innerHTML = shellHTML$1();
		try {
			bindShell$1(doc);
		} catch {}
		try {
			bindModeThumbResize$1(doc);
		} catch {}
		try {
			paintModeThumb$1(doc);
		} catch {}
	} else paintMode$1(doc);
	const token = ++renderToken$1;
	const hot = state$2.history || [];
	rows$1 = computeChatStats(hot);
	paintList$1(doc);
	try {
		const all = await repository.getAllHistoryLite();
		if (token !== renderToken$1) return;
		if (!all || !all.length || all.length <= hot.length) return;
		rows$1 = computeChatStats(all);
		paintList$1(doc);
	} catch {}
}
//#endregion
//#region src/ui/model-manage.ts
/**
* 模型展示管理页（`data-view="model-manage"`）。
*
* 入口两处，都进同一个页面：统计页「模型汇总」标题右侧、设置页「模型展示」设置项。
* 页面本身是扁平同级视图，底栏布局下由 `nav-model.ts#CHILD_PARENT` 归到「统计」tab
* （`panel.ts` 记录进入前的来源页并注入 `initModelManageView`，页内返回 / 顶栏返回箭头
* / 底栏 pop-root 都回到来源页）。
*
* 页面管两件事，两套独立的隐藏集合（`model-visibility.ts`）：
* - 「表格展示」：该模型是否出现在统计页「模型汇总」表里；
* - 「下拉选项」：该模型是否出现在统计页 / 历史页 / 趋势预测页的「模型」下拉里。
* 两者都只改展示，不删数据、不参与任何统计口径——历史记录、统计合计、预测与能耗评分
* 依旧按全量历史计算。
*/
var navigator$1 = null;
/** 切页导航回调由 panel.ts 注册（避免 model-manage 反向 import panel 造成循环依赖） */
function initModelManageView(opts) {
	navigator$1 = opts;
}
function getDoc$2() {
	return window.parent?.document ?? document;
}
/**
* 汇总历史里的模型用量（纯函数，便于单测）。只统计出现过的模型，按轮次倒序、同轮次按名字排序；
* 空模型名归到 `unknown` 一行，与统计页「模型汇总」的分组口径一致，这样那一行也能单独隐藏。
*/
function modelUsageRows(history) {
	const map = /* @__PURE__ */ new Map();
	for (const entry of history || []) {
		const key = modelVisibilityKey(entry?.model);
		const row = map.get(key);
		const total = Number(entry?.total_tokens) || 0;
		const cost = Number(entry?.cost) || 0;
		if (row) {
			row.count += 1;
			row.total += total;
			row.cost += cost;
		} else map.set(key, {
			model: key,
			count: 1,
			total,
			cost
		});
	}
	return Array.from(map.values()).sort((a, b) => b.count - a.count || a.model.localeCompare(b.model, "zh-CN"));
}
/** 搜索关键词（只在本页内过滤显示，不进存储） */
var keyword = "";
/** 最近一次聚合结果，供搜索、模式切换与重绘复用 */
var rows = [];
/** 当前管理模式：表格展示 / 下拉选项（只在本次会话内记忆） */
var mode = "table";
/** 渲染令牌：热数据先画、冷数据补全，快速切页时丢弃过期结果 */
var renderToken = 0;
var MODES = [{
	key: "table",
	label: "表格展示",
	title: "控制哪些模型出现在统计页「模型汇总」表格",
	desc: "只控制「模型汇总」表格里是否列出该模型：隐藏不会删除任何数据，概览、统计合计、历史记录与趋势预测仍按全部历史计算。"
}, {
	key: "picker",
	label: "下拉选项",
	title: "控制哪些模型出现在各页「模型」下拉",
	desc: "只控制统计页、历史页与趋势预测页的「模型」下拉里是否列出该模型：隐藏不会删除任何数据，已选中的模型仍照旧参与计算。"
}];
function modeInfo() {
	return MODES.find((m) => m.key === mode) || MODES[0];
}
function shellHTML() {
	const info = modeInfo();
	return [
		"<div id=\"aus-model-manage-head\">",
		"<div class=\"aus-model-manage-lead\">",
		"<div class=\"aus-model-manage-title\">模型展示管理</div>",
		"<div class=\"aus-model-manage-desc\" id=\"aus-model-manage-desc\">" + esc$3(info.desc) + "</div>",
		"</div>",
		"<div id=\"aus-model-manage-tools\">",
		"<input id=\"aus-model-manage-search\" type=\"text\" placeholder=\"搜索模型\" value=\"" + esc$3(keyword) + "\" />",
		"<button id=\"aus-model-manage-reset\" type=\"button\" class=\"aus-model-manage-btn\">全部显示</button>",
		"<button id=\"aus-model-manage-hide-all\" type=\"button\" class=\"aus-model-manage-btn\">全部隐藏</button>",
		backButtonHTML({
			id: "aus-model-manage-back",
			title: "回到进入本页之前的页面"
		}),
		"</div>",
		"</div>",
		"<div id=\"aus-model-manage-modes\" data-mode=\"" + mode + "\" role=\"tablist\" aria-label=\"管理模式\">",
		"<span class=\"aus-model-manage-mode-thumb\" aria-hidden=\"true\"></span>",
		MODES.map((m) => "<button type=\"button\" class=\"aus-model-manage-mode\" role=\"tab\" data-manage-mode=\"" + m.key + "\" data-active=\"" + (m.key === mode ? "1" : "0") + "\" aria-selected=\"" + (m.key === mode ? "true" : "false") + "\" title=\"" + esc$3(m.title) + "\">" + esc$3(m.label) + "</button>").join(""),
		"</div>",
		"<div class=\"ds-card aus-model-manage-card\">",
		"<div id=\"aus-model-manage-list\"></div>",
		"</div>",
		"<div id=\"aus-model-manage-foot\"></div>"
	].join("");
}
function rowHTML(row, index) {
	const key = modelVisibilityKey(row.model);
	const hidden = isModelHiddenFor(mode, key);
	let costTxt = "¥" + row.cost.toFixed(4);
	try {
		costTxt = formatMoney(row.cost, 4);
	} catch {}
	const meta = row.count + " 轮 · " + formatToken(row.total, tokenUnitOf(state$2.settings)) + " tokens · " + costTxt;
	const aria = row.model + "：" + (mode === "picker" ? "在「模型」下拉中展示" : "在模型汇总中展示");
	return [
		"<div class=\"aus-model-manage-row\" data-model-row=\"" + esc$3(key) + "\" data-model-name=\"" + esc$3(row.model.toLowerCase()) + "\" data-hidden=\"" + (hidden ? "1" : "0") + "\">",
		"<div class=\"aus-model-manage-main\">",
		"<div class=\"aus-model-manage-name\" title=\"" + esc$3(row.model) + "\">" + esc$3(row.model) + "</div>",
		"<div class=\"aus-model-manage-meta\">" + meta + "</div>",
		"</div>",
		"<span class=\"aus-model-manage-state\" data-state>" + (hidden ? "已隐藏" : "展示中") + "</span>",
		switchHTML("aus-model-sw-" + index, {
			checked: !hidden,
			ariaLabel: aria
		}),
		"</div>"
	].join("");
}
function applyKeywordFilter(doc) {
	const list = doc.getElementById("aus-model-manage-list");
	if (!list) return;
	const kw = keyword.trim().toLowerCase();
	list.querySelectorAll("[data-model-row]").forEach((el) => {
		const name = el.getAttribute("data-model-name") || "";
		el.style.display = !kw || name.includes(kw) ? "" : "none";
	});
}
function paintFoot(doc) {
	const foot = doc.getElementById("aus-model-manage-foot");
	if (!foot) return;
	const total = rows.length;
	const hidden = rows.filter((r) => isModelHiddenFor(mode, modelVisibilityKey(r.model))).length;
	const where = mode === "picker" ? "「模型」下拉" : "「模型汇总」表";
	foot.textContent = total ? "共 " + total + " 个模型 · 已隐藏 " + hidden + " 个" + (hidden ? "（隐藏项不会出现在" + where + "中）" : "") : "暂无模型数据";
}
/** 重画列表（数据、模式或显隐变更后调用） */
function paintList(doc) {
	const list = doc.getElementById("aus-model-manage-list");
	if (!list) return;
	if (!rows.length) {
		list.innerHTML = "<div style=\"padding:20px 16px;text-align:center;color:var(--ds-text-3);font-size:var(--aus-fs-sm);\">暂无可管理的模型，产生用量记录后即可在此设置</div>";
		paintFoot(doc);
		return;
	}
	list.innerHTML = rows.map((row, i) => rowHTML(row, i)).join("");
	applyKeywordFilter(doc);
	paintFoot(doc);
}
/**
* 滑块定位：按当前选中按钮的实测几何写入 position/size（与底栏指示胶囊同一套思路）。
* 不假设两项等宽、也不写死 50%，改文案、换字号、改内距都不会错位；首次定位关过渡，避免从左侧飞过来。
*/
function paintModeThumb(doc) {
	const wrap = doc.getElementById("aus-model-manage-modes");
	if (!wrap) return;
	const btn = wrap.querySelector("[data-manage-mode=\"" + mode + "\"]");
	const thumb = wrap.querySelector(".aus-model-manage-mode-thumb");
	if (!btn || !thumb) return;
	const wr = wrap.getBoundingClientRect();
	const br = btn.getBoundingClientRect();
	if (!wr.width || !br.width) {
		thumb.style.opacity = "0";
		return;
	}
	thumb.style.opacity = "1";
	thumb.style.width = Math.round(br.width) + "px";
	thumb.style.height = Math.round(br.height) + "px";
	const next = "translate3d(" + Math.round(br.left - wr.left) + "px," + Math.round(br.top - wr.top) + "px,0)";
	if (wrap.getAttribute("data-ready") !== "1") {
		const prev = thumb.style.transition;
		thumb.style.transition = "none";
		thumb.style.transform = next;
		thumb.offsetWidth;
		thumb.style.transition = prev;
		wrap.setAttribute("data-ready", "1");
	} else thumb.style.transform = next;
}
/** 窗口尺寸变化（含窄屏断点切换内距）后重新贴合；同一容器只绑一次 */
function bindModeThumbResize(doc) {
	const wrap = doc.getElementById("aus-model-manage-modes");
	if (!wrap || wrap.getAttribute("data-thumb-resize") === "1") return;
	wrap.setAttribute("data-thumb-resize", "1");
	try {
		doc.defaultView?.addEventListener("resize", () => {
			try {
				paintModeThumb(doc);
			} catch {}
		});
	} catch {}
}
/** 切换管理模式：重画描述、滑块与其选中态，再重画整张列表 */
function paintMode(doc) {
	const desc = doc.getElementById("aus-model-manage-desc");
	if (desc) desc.textContent = modeInfo().desc;
	const wrap = doc.getElementById("aus-model-manage-modes");
	if (wrap) wrap.setAttribute("data-mode", mode);
	wrap?.querySelectorAll("[data-manage-mode]").forEach((el) => {
		const on = el.getAttribute("data-manage-mode") === mode;
		el.setAttribute("data-active", on ? "1" : "0");
		el.setAttribute("aria-selected", on ? "true" : "false");
	});
	try {
		paintModeThumb(doc);
	} catch {}
	paintList(doc);
}
/** 绑定 shell 内的按钮与列表事件（幂等：只在首次构建 shell 时绑定一次） */
function bindShell(doc) {
	const list = doc.getElementById("aus-model-manage-list");
	list?.addEventListener("change", (e) => {
		const input = e.target;
		if (!input || input.type !== "checkbox") return;
		const rowEl = input.closest("[data-model-row]");
		const key = rowEl?.getAttribute("data-model-row") || "";
		if (!key) return;
		setModelHiddenFor(mode, key, !input.checked);
		if (rowEl) {
			rowEl.setAttribute("data-hidden", input.checked ? "0" : "1");
			const stateEl = rowEl.querySelector("[data-state]");
			if (stateEl) stateEl.textContent = input.checked ? "展示中" : "已隐藏";
		}
		paintFoot(doc);
	});
	list?.addEventListener("click", (e) => {
		const target = e.target;
		if (!target || target.closest("label.aus-switch")) return;
		const rowEl = target.closest("[data-model-row]");
		if (!rowEl) return;
		const input = rowEl.querySelector("input[type=\"checkbox\"]");
		if (!input) return;
		input.checked = !input.checked;
		input.dispatchEvent(new doc.defaultView.Event("change", { bubbles: true }));
	});
	const search = doc.getElementById("aus-model-manage-search");
	search?.addEventListener("input", () => {
		keyword = search.value || "";
		applyKeywordFilter(doc);
	});
	doc.getElementById("aus-model-manage-reset")?.addEventListener("click", () => {
		clearHiddenModelsFor(mode);
		paintList(doc);
	});
	doc.getElementById("aus-model-manage-hide-all")?.addEventListener("click", () => {
		setAllModelsHiddenFor(mode, rows.map((row) => modelVisibilityKey(row.model)), true);
		paintList(doc);
	});
	doc.getElementById("aus-model-manage-back")?.addEventListener("click", () => {
		try {
			navigator$1?.go();
		} catch {}
	});
	doc.getElementById("aus-model-manage-modes")?.querySelectorAll("[data-manage-mode]").forEach((el) => {
		el.addEventListener("click", () => {
			const next = el.getAttribute("data-manage-mode");
			if (next !== "table" && next !== "picker") return;
			if (next === mode) return;
			mode = next;
			paintMode(doc);
		});
	});
}
/**
* 渲染管理页：先用热数据（热区最近 2000 条）立即出图，再异步用冷存储全量补全，
* 避免打开页面时空白等待 IndexedDB（与对话展示管理同一套补全思路）。
*/
async function renderModelManageView() {
	const doc = getDoc$2();
	const host = doc.getElementById("aus-model-manage-body");
	if (!host) return;
	if (!host.firstChild) {
		host.innerHTML = shellHTML();
		try {
			bindShell(doc);
		} catch {}
		try {
			bindModeThumbResize(doc);
		} catch {}
		try {
			paintModeThumb(doc);
		} catch {}
	} else paintMode(doc);
	const token = ++renderToken;
	const hot = state$2.history || [];
	rows = modelUsageRows(hot);
	paintList(doc);
	try {
		const all = await repository.getAllHistoryLite();
		if (token !== renderToken) return;
		if (!all || !all.length || all.length <= hot.length) return;
		rows = modelUsageRows(all);
		paintList(doc);
	} catch {}
}
//#endregion
//#region src/ui/tap-view.ts
/**
* 其他请求（技术验证页）
*
* 定位：只把探针采到的请求「摆出来给人看」，回答一个问题 ——
* 酒馆里那些不走常规对话链路的请求长什么样、来自谁、和对账结果是否一致。
* 这里读的数据全部来自 localStorage['aus_tap_log_v1']，不参与概览/统计/历史/趋势的任何计算，
* 也不写回 state.history。页面本身不进底栏 tab，入口在「问题反馈 / 请求日志」页工具栏，从那里进入、返回也回那里。
*/
var filter = "orphan";
var pendingClear = false;
var bound = false;
var go = null;
var subscribing = false;
var renderQueued = false;
/** 面板初始化时注入切页函数（与 chat-manage 的 init 同款） */
function initTapView(deps) {
	go = deps.go;
	if (subscribing) return;
	subscribing = true;
	try {
		subscribeTap(() => {
			if (renderQueued) return;
			renderQueued = true;
			const flush = () => {
				renderQueued = false;
				const root = document.getElementById("aus-tap-root");
				const host = root?.closest("[data-view]");
				if (!root || !host || host.style.display === "none") return;
				renderTapView();
			};
			if (typeof requestAnimationFrame === "function") requestAnimationFrame(flush);
			else setTimeout(flush, 60);
		});
	} catch {}
}
function num$1(n) {
	return formatToken(Number(n) || 0, tokenUnitOf(state$2.settings));
}
function tokensOf(records) {
	let sum = 0;
	for (const r of records) sum += Number(r.usage?.total) || 0;
	return sum;
}
function stateText(r) {
	if (r.state === "settled") return "已入账";
	if (r.state === "orphan") return "未入账";
	return "待对账";
}
function cardOf(key, rows) {
	const label = rows[0]?.purposeLabel || "未分类";
	const tokens = tokensOf(rows);
	const latest = rows.reduce((max, r) => Math.max(max, r.at), 0);
	const shown = rows.slice(0, 8);
	const rest = rows.length - shown.length;
	const items = shown.map((r) => {
		const usage = r.usage ? "入 " + num$1(r.usage.prompt) + " · 出 " + num$1(r.usage.completion) : "无 usage（该接口未返回用量）";
		const actor = r.actorLabel || "未知来源";
		const meta = [
			r.endpoint === "chat" ? "chat" : r.endpoint === "text" ? "text" : "其他",
			r.model || "未标模型",
			r.stream ? "流式" : "非流式"
		].filter(Boolean).join(" · ");
		return "<div class=\"aus-tap-row\"><div class=\"aus-tap-row-top\"><span class=\"aus-tap-time\">" + esc$3(localDay(r.at) + " " + localTimeHM(r.at)) + "</span><span class=\"aus-tap-actor\" title=\"" + esc$3(r.actorId || "") + "\">" + esc$3(actor) + "</span><span class=\"aus-tap-state\" data-state=\"" + esc$3(r.state) + "\">" + esc$3(stateText(r)) + "</span></div><div class=\"aus-tap-row-meta\">" + esc$3(meta) + "</div><div class=\"aus-tap-row-usage\">" + esc$3(usage) + (r.durationMs ? "<span class=\"aus-tap-dur\">" + esc$3((r.durationMs / 1e3).toFixed(1) + "s") + "</span>" : "") + "</div>" + (r.promptHint ? "<div class=\"aus-tap-hint\">" + esc$3(r.promptHint) + "</div>" : "") + "</div>";
	}).join("");
	return "<div class=\"ds-card aus-tap-group\" data-key=\"" + esc$3(key) + "\"><div class=\"aus-tap-group-head\"><span class=\"aus-tap-group-label\">" + esc$3(label) + "</span><span class=\"aus-tap-group-meta\">" + rows.length + " 次 · " + num$1(tokens) + " tokens · 最近 " + esc$3(localDay(latest) + " " + localTimeHM(latest)) + "</span></div>" + items + (rest > 0 ? "<div class=\"aus-tap-more\">其余 " + rest + " 条已省略</div>" : "") + "</div>";
}
/** 纯函数：给定记录与筛选，产出整页 HTML（无 DOM 依赖，可直接单测） */
function tapViewHTML(input) {
	const all = input.records;
	const orphans = all.filter((r) => r.state === "orphan");
	const settled = all.filter((r) => r.state === "settled");
	const pending = all.filter((r) => r.state === "pending");
	const noUsage = all.filter((r) => r.usageMissing).length;
	const diag = input.diag;
	const rows = input.filter === "orphan" ? orphans : input.filter === "settled" ? settled : all;
	const groups = /* @__PURE__ */ new Map();
	for (const r of rows) {
		const key = r.purposeKey || "unknown";
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key).push(r);
	}
	const ordered = Array.from(groups.entries()).map(([key, list]) => ({
		key,
		list: list.slice().sort((a, b) => b.at - a.at)
	})).sort((a, b) => b.list.length - a.list.length || a.key.localeCompare(b.key));
	const block = (label, value, sub) => "<div class=\"aus-tap-block\"><div class=\"aus-tap-block-label\">" + esc$3(label) + "</div><div class=\"aus-tap-block-value\">" + esc$3(value) + "</div>" + (sub ? "<div class=\"aus-tap-block-sub\">" + esc$3(sub) + "</div>" : "") + "</div>";
	const pill = (key, text) => "<button type=\"button\" class=\"aus-pill aus-pill-sm\" data-tap-filter=\"" + key + "\"" + (input.filter === key ? " data-on=\"1\"" : "") + ">" + esc$3(text) + "</button>";
	return "<div class=\"aus-tap-note\">技术验证页：这里只做原理验证 —— 旁路记录酒馆发出的后端请求，再用「现有逻辑有没有为它写过一条历史记录」判断哪些属于非常规对话请求。<b>数据只存在本机 localStorage（<code>" + esc$3("aus_tap_log_v1") + "</code>），完全不进入概览、统计、历史、趋势的任何计算</b>，可随时一键清空。上限 500 条；已采集 " + all.length + " 条，账本 " + diag.settlements + " 条。</div><div class=\"aus-tap-sum\">" + block("采集到的后端请求", String(all.length), "端点命中 /api/backends/*/generate") + block("未入账（疑似非常规）", String(orphans.length), "现有逻辑没写过记录") + block("已入账（常规对话）", String(settled.length), "与历史记录一一对上") + block("待对账 / 无用量", pending.length + " / " + noUsage, "结束后 12 秒判定") + "</div><div class=\"aus-tap-tools\">" + pill("orphan", "未入账 " + orphans.length) + pill("settled", "已入账 " + settled.length) + pill("all", "全部 " + all.length) + "<span class=\"aus-tap-tools-gap\"></span><button type=\"button\" class=\"aus-pill aus-pill-sm\" id=\"aus-tap-export\">导出 JSON</button><button type=\"button\" class=\"aus-pill aus-pill-sm\" id=\"aus-tap-clear\"" + (input.pendingClear ? " data-danger=\"1\"" : "") + ">" + (input.pendingClear ? "确认清空？" : "清空") + "</button>" + backButtonHTML({ id: "aus-tap-back" }) + "</div>" + (ordered.length ? "<div class=\"aus-tap-groups\">" + ordered.map((g) => cardOf(g.key, g.list)).join("") + "</div>" : "<div class=\"ds-card aus-tap-empty\">还没有符合条件的记录 —— 触发几次插件请求（比如 MVU 变量更新、填表）再回来看。</div>");
}
function renderTapView() {
	const root = document.getElementById("aus-tap-root");
	if (!root) return;
	root.innerHTML = tapViewHTML({
		records: listTapRecords(),
		filter,
		pendingClear,
		diag: tapDiagnostics()
	});
	bindOnce(root);
}
function bindOnce(root) {
	if (bound) return;
	bound = true;
	root.addEventListener("click", (e) => {
		const t = e.target;
		if (!t) return;
		const filterBtn = t.closest("[data-tap-filter]");
		if (filterBtn) {
			filter = filterBtn.getAttribute("data-tap-filter") || "all";
			pendingClear = false;
			renderTapView();
			return;
		}
		if (t.closest("#aus-tap-export")) {
			exportAll();
			return;
		}
		if (t.closest("#aus-tap-clear")) {
			if (!pendingClear) {
				pendingClear = true;
				renderTapView();
				return;
			}
			pendingClear = false;
			try {
				clearTapRecords();
			} catch {}
			renderTapView();
			return;
		}
		if (t.closest("#aus-tap-back")) try {
			go?.();
		} catch {}
	});
}
function exportAll() {
	try {
		const data = JSON.stringify(listTapRecords(), null, 2);
		const blob = new Blob([data], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = "aus-tap-" + Date.now() + ".json";
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => {
			try {
				URL.revokeObjectURL(url);
			} catch {}
		}, 4e3);
	} catch {}
}
//#endregion
//#region src/services/log-sanitize.ts
/**
* 上传前的二次脱敏：把请求日志里可能的密钥、令牌、口令抹掉。
*
* 为什么要有这一层：存储层（request-log.ts）只对「请求头里的已知敏感头」打码，
* 正文是原样保存的（排查问题需要看真实 body）。而正文里可能出现
* custom_include_body 注入的密钥、预设里写死的 token、URL 查询串里的 key 等，
* 所以真正上传的那一刻必须再扫一遍，把能识别的密钥抹掉。
*
* 原则：宁可多抹不可漏抹——只保留排查所需的模型名、消息结构、参数名，
* 值一旦像密钥就替换成 ***。
*/
/** 键名命中即整体抹除（归一化后比较：去分隔符、转小写） */
var SENSITIVE_KEY_PATTERNS = [
	"authorization",
	"proxyauthorization",
	"cookie",
	"setcookie",
	"apikey",
	"xapikey",
	"token",
	"accesstoken",
	"refreshtoken",
	"idtoken",
	"authtoken",
	"sessionkey",
	"sessionid",
	"secret",
	"clientsecret",
	"password",
	"passwd",
	"pwd",
	"proxypassword",
	"credential",
	"credentials",
	"privatekey",
	"accesskey",
	"secretkey"
];
/** 值里出现这些字样，后面的内容按密钥处理 */
var INLINE_SECRET_PATTERNS = [
	[/\b(sk-[A-Za-z0-9_-]{6,})/g, "sk-***"],
	[/\b(gh[pousr]_[A-Za-z0-9]{10,})/g, "ghp_***"],
	[/\b(Bearer\s+)([A-Za-z0-9._~+/=-]{8,})/gi, "$1***"],
	[/\b(Basic\s+)([A-Za-z0-9+/=]{8,})/gi, "$1***"],
	[/\b(x-api-key\s*[:=]\s*)(\S{6,})/gi, "$1***"]
];
/**  api_key=xxx / "token": "xxx" / password: xxx 这类键值对（允许键名被引号包住） */
var INLINE_KV_PATTERN = /\b(api[_-]?key|apikey|access[_-]?token|refresh[_-]?token|auth[_-]?token|token|secret|client[_-]?secret|password|passwd|pwd|proxy[_-]?password)\b(["']?)(\s*[:=]\s*)(["']?)([^\s"',;}\]\[]+)/gi;
/** 键名归一化：去掉分隔符与大小写差异，便于命中集合 */
function normalizeKey(key) {
	return String(key || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}
function isSensitiveKey(key) {
	const norm = normalizeKey(key);
	if (!norm) return false;
	if (SENSITIVE_KEY_PATTERNS.includes(norm)) return true;
	return /(?:apikey|token|secret|password|passwd|credential|authorization|cookie)$/.test(norm);
}
/** 一段文本里的密钥抹除 */
function sanitizeText(text) {
	let out = String(text ?? "");
	if (!out) return out;
	for (const [pattern, replacement] of INLINE_SECRET_PATTERNS) out = out.replace(pattern, replacement);
	out = out.replace(INLINE_KV_PATTERN, (_match, key, closeQuote, sep, quote) => key + closeQuote + sep + quote + "***");
	return out;
}
/** URL 查询串里的密钥参数抹除 */
function sanitizeUrl(url) {
	const raw = String(url ?? "");
	if (!raw) return raw;
	const masked = sanitizeText(raw);
	try {
		const parsed = new URL(raw);
		let touched = false;
		const keys = [];
		parsed.searchParams.forEach((_value, key) => keys.push(key));
		for (const key of keys) if (isSensitiveKey(key)) {
			parsed.searchParams.set(key, "***");
			touched = true;
		}
		return touched ? parsed.toString() : masked;
	} catch {
		return masked;
	}
}
/** 任意 JSON 值递归清洗（返回新对象，不改原值） */
function sanitizeJson(value, depth = 0) {
	if (depth > 12) return value;
	if (value === null || value === void 0) return value;
	if (typeof value === "string") return sanitizeText(value);
	if (typeof value === "number" || typeof value === "boolean") return value;
	if (Array.isArray(value)) return value.map((item) => sanitizeJson(item, depth + 1));
	if (typeof value === "object") {
		const out = {};
		for (const [key, item] of Object.entries(value)) {
			if (isSensitiveKey(key)) {
				out[key] = "***";
				continue;
			}
			out[key] = sanitizeJson(item, depth + 1);
		}
		return out;
	}
	return value;
}
/** 正文：JSON 就按结构洗，否则按文本洗 */
function sanitizeBody(body) {
	const raw = String(body ?? "");
	if (!raw.trim()) return raw;
	try {
		const parsed = JSON.parse(raw);
		return JSON.stringify(sanitizeJson(parsed));
	} catch {
		return sanitizeText(raw);
	}
}
/** 标头统一成二元数组：支持 Headers、[name, value] 数组与普通对象三种形态 */
function headerPairs(input) {
	if (!input) return [];
	if (Array.isArray(input)) return input.filter((item) => Array.isArray(item) && item.length >= 2).map((item) => [String(item[0]), String(item[1] ?? "")]);
	if (typeof Headers !== "undefined" && input instanceof Headers) {
		const out = [];
		input.forEach((value, name) => out.push([name, value]));
		return out;
	}
	if (typeof input === "object") return Object.entries(input).map(([name, value]) => [name, value == null ? "" : String(value)]);
	return [];
}
/** 标头：敏感键整体替换，其余值过一遍文本清洗 */
function sanitizeHeaders(pairs) {
	return headerPairs(pairs).map(([name, value]) => [name, isSensitiveKey(name) ? "***" : sanitizeText(value)]);
}
/**
* 上传前的整体清洗：URL、请求头、正文、响应头全部过一遍。
* 其余字段（状态码、耗时、usage、模型名等）原样保留。
*/
function sanitizeLogForUpload(record) {
	const next = { ...record };
	if (typeof next.url === "string") next.url = sanitizeUrl(next.url);
	next.requestHeaders = sanitizeHeaders(next.requestHeaders);
	if (typeof next.requestBody === "string") next.requestBody = sanitizeBody(next.requestBody);
	if (next.response && typeof next.response === "object") next.response = {
		...next.response,
		headers: sanitizeHeaders(next.response.headers)
	};
	return next;
}
var ring$1 = [];
var installed$3 = false;
/** 把任意参数安全地转成一行文本 */
function stringifyConsoleArgs(args) {
	const parts = [];
	for (const arg of args) {
		if (arg instanceof Error) {
			parts.push(String(arg.stack || arg.message || arg));
			continue;
		}
		if (typeof arg === "string") {
			parts.push(arg);
			continue;
		}
		try {
			parts.push(JSON.stringify(arg));
		} catch {
			parts.push(String(arg));
		}
	}
	const text = parts.join(" ");
	return text.length <= 600 ? text : text.slice(0, 600) + "…";
}
function noteConsole(level, args, at = Date.now()) {
	try {
		ring$1.push({
			at,
			level,
			text: stringifyConsoleArgs(args)
		});
		if (ring$1.length > 80) ring$1 = ring$1.slice(-80);
	} catch {}
}
/** 最近若干条（按时间升序，方便按发生顺序读） */
function listConsoleEntries(limit = 80) {
	if (!(limit > 0)) return [];
	return ring$1.slice(-limit);
}
/** 幂等安装：包一层 console.error / warn，并监听未捕获错误 */
function installConsoleRing() {
	if (installed$3) return;
	installed$3 = true;
	try {
		const con = globalThis.console;
		if (con) for (const level of ["error", "warn"]) {
			const original = con[level];
			if (typeof original !== "function") continue;
			con[level] = function patchedConsole(...args) {
				try {
					original.apply(con, args);
				} catch {}
				noteConsole(level, args);
			};
		}
	} catch {}
	try {
		const win = globalThis.window;
		win?.addEventListener?.("error", (event) => {
			noteConsole("uncaught", [event?.message || "error", event?.filename ? String(event.filename).slice(-120) + ":" + event?.lineno : ""]);
		});
		win?.addEventListener?.("unhandledrejection", (event) => {
			const reason = event?.reason;
			noteConsole("uncaught", ["unhandledrejection", reason instanceof Error ? reason.stack || reason.message : reason]);
		});
	} catch {}
}
//#endregion
//#region src/services/feedback-pack.ts
/**
* 反馈诊断包：用户遇到「对话没被记录」或「记录数据不对」时，上传的不只是一条请求日志，
* 而是一份能让开发者还原现场的最小诊断材料。
*
* 三条上传链路：
* - 历史记录页健康提示点「上传这一条」：report.scope=single，report.target 指名道姓那一轮；
* - 历史记录页点「上传反馈日志」：report.scope=all，report.targets 把提示条里列出的每一条都逐条点名
*   （等价于把每条「上传这一条」并成一份包，最多 FEEDBACK_TARGET_LIMIT 条）；
* - 设置页 / 请求日志页点「上传反馈」：report.scope=recent，上传最近一轮请求的详细数据 + 其他数据。
* 只要带目标，evidence 里就为每条目标准备「记录 + 前后各一条历史」「探针 + 同簇几条」「±2 分钟控制台」。
*
* 收集范围（只挑与排查有关的）：
* - record：请求日志页当前那条记录，含请求正文（已脱敏）；
* - report：问题类型 + 目标信号 + 用户自己的文字描述（最先看这个）；
* - diagnostics：最近历史记录摘要、探针「其他请求」摘要、控制台最近报错、扩展清单、
*   设置与环境摘要、当前对话与角色名、最近三轮对话摘要（正文可关）。
*
* 不收集：钱包密钥、API Key、extensionSettings 原文、图片附件、脚本源码、Discord 身份。
*/
/** 用户描述上限 */
var FEEDBACK_NOTE_LIMIT = 2e3;
/** 控制台证据的时间窗（前后各 2 分钟） */
var EVIDENCE_CONSOLE_WINDOW_MS = 12e4;
var FEEDBACK_PROBLEMS = [
	{
		id: "not-recorded",
		label: "对话没有被记录",
		hint: "酒馆里回复成功了，历史记录和统计里却没有这一轮"
	},
	{
		id: "wrong-data",
		label: "记录的数据不对",
		hint: "有记录，但 token、费用或命中率明显不对"
	},
	{
		id: "other",
		label: "其他问题",
		hint: "上面都不符合，我在下面说明"
	}
];
function isFeedbackProblem(value) {
	return value === "not-recorded" || value === "wrong-data" || value === "other";
}
function clip(value, limit) {
	const text = String(value ?? "");
	return text.length <= limit ? text : text.slice(0, limit);
}
function num(value, fallback = 0) {
	const n = Number(value);
	return Number.isFinite(n) ? n : fallback;
}
function bool(value) {
	return value === true;
}
/** 最近若干条历史记录的摘要：只给排查要用的数字与标签，不含消息正文 */
function historyDigest(limit = 10) {
	let list = [];
	try {
		list = Array.isArray(state$2.history) ? state$2.history : [];
	} catch {
		return [];
	}
	return list.slice().sort((a, b) => num(b?.timestamp) - num(a?.timestamp)).slice(0, limit).map((entry) => entryDigest(entry));
}
function usageNumbersOf(raw) {
	if (!raw || typeof raw !== "object") return null;
	const out = {};
	let count = 0;
	for (const [key, value] of Object.entries(raw)) {
		if (count >= 24) break;
		const n = Number(value);
		if (!Number.isFinite(n)) continue;
		out[clip(key, 40)] = n;
		count += 1;
	}
	return count ? out : null;
}
/**
* 单条历史记录的详细摘要：除常规数字外，还带本轮「记录状态」相关字段
* （估算 / 中断 / 模型名兜底 / 估算方法），这是排查记录问题的核心证据。
*/
/**
* 请求来源摘要。历史角标与详情里的「请求来源」都来自这个字段，
* 不带它就没法从上传的日志验证「这条到底被判成扩展 / 脚本 / 对话」。
*/
function originDigest(origin) {
	if (!origin || typeof origin !== "object") return null;
	const kind = clip(origin.kind, 20);
	if (!kind) return null;
	return {
		kind,
		id: clip(origin.id, 240),
		label: clip(origin.label, 80)
	};
}
function entryDigest(entry) {
	return {
		timestamp: num(entry?.timestamp),
		model: clip(entry?.model, 120),
		rawModel: clip(entry?.rawModel, 120),
		prompt_tokens: num(entry?.prompt_tokens),
		cache_hit_tokens: num(entry?.cache_hit_tokens),
		cache_miss_tokens: num(entry?.cache_miss_tokens),
		completion_tokens: num(entry?.completion_tokens),
		total_tokens: num(entry?.total_tokens),
		cost: num(entry?.cost),
		duration: num(entry?.duration),
		tokenRate: num(entry?.tokenRate),
		rateEstimated: entry?.rateEstimated === "prefill" || entry?.rateEstimated === "duration" ? entry.rateEstimated : null,
		ttft: num(entry?.ttft),
		thinkTime: num(entry?.thinkTime),
		thinkTokens: num(entry?.thinkTokens),
		streamed: entry?.streamed === null || entry?.streamed === void 0 ? null : bool(entry.streamed),
		finishReason: clip(entry?.finishReason, 60) || null,
		isTruncated: bool(entry?.isTruncated),
		chatId: clip(entry?.chatId, 120),
		sourceType: clip(entry?.sourceType, 40),
		endpointLabel: clip(entry?.endpointLabel, 120),
		credentialLabel: clip(entry?.credentialLabel, 80),
		pricingSource: clip(entry?.pricingSource, 40),
		usageSource: clip(entry?.usageSource, 20) || null,
		requestId: clip(entry?.requestId, 120) || null,
		requestOrigin: originDigest(entry?.requestOrigin),
		interrupted: clip(entry?.interrupted, 20) || null,
		interruptReason: clip(entry?.interruptReason, 200) || null,
		modelFallback: bool(entry?.modelFallback) || void 0,
		estimateMethod: clip(entry?.estimateMethod, 60) || null,
		estimateVersion: entry?.estimateVersion == null ? null : num(entry.estimateVersion),
		promptChars: entry?.promptChars == null ? null : num(entry.promptChars),
		outputChars: entry?.outputChars == null ? null : num(entry.outputChars),
		estimateCacheUnknown: bool(entry?.estimateCacheUnknown) || void 0,
		costEstimated: bool(entry?.costEstimated) || void 0,
		raw_usage: usageNumbersOf(entry?.raw_usage)
	};
}
/** 在热历史里定位目标记录：优先 historyTimestamp，其次时间戳最接近的 ±5 秒内一条 */
function findTargetEntry(target) {
	let list = [];
	try {
		list = Array.isArray(state$2.history) ? state$2.history : [];
	} catch {
		return null;
	}
	if (!list.length) return null;
	if (target?.historyTimestamp) {
		const hit = list.findIndex((entry) => num(entry?.timestamp) === num(target.historyTimestamp));
		if (hit >= 0) return {
			entry: list[hit],
			index: hit
		};
	}
	if (target?.at) {
		let best = -1;
		let bestGap = Number.POSITIVE_INFINITY;
		for (let i = 0; i < list.length; i += 1) {
			const gap = Math.abs(num(list[i]?.timestamp) - num(target.at));
			if (gap < bestGap) {
				bestGap = gap;
				best = i;
			}
		}
		if (best >= 0 && bestGap <= 5e3) return {
			entry: list[best],
			index: best
		};
	}
	return null;
}
/** 目标记录 + 前后各一条（判断是否单点问题，还是整段都记错） */
function historyEvidence(target) {
	const hit = findTargetEntry(target);
	if (!hit) return {
		target: null,
		before: null,
		after: null
	};
	const list = state$2.history;
	return {
		target: entryDigest(hit.entry),
		before: hit.index > 0 ? entryDigest(list[hit.index - 1]) : null,
		after: hit.index + 1 < list.length ? entryDigest(list[hit.index + 1]) : null
	};
}
/**
* 探针记录 → 上传用摘要。
* tapDigest（诊断清单）与 evidence.tap.cluster（同簇现场）必须共用这一份字段：
* 之前 cluster 只带了 id/at/settledBy/usage，线上日志里 model/endpoint/status 全是空，
* 看包的人无法判断这几条到底是不是同一类请求。
*/
function tapRowDigest(rec) {
	const transport = rec?.transport === "fetch" || rec?.transport === "xhr" ? rec.transport : "unknown";
	const attribution = rec?.attribution === "A" || rec?.attribution === "B" || rec?.attribution === "C" ? rec.attribution : "";
	return {
		id: clip(rec?.id, 60),
		at: num(rec?.at),
		endedAt: num(rec?.endedAt),
		purposeKey: clip(rec?.purposeKey, 80),
		promptChars: num(rec?.promptChars),
		usageMissing: bool(rec?.usageMissing),
		endpoint: clip(rec?.endpoint, 200),
		model: clip(rec?.model, 120),
		requestType: clip(rec?.requestType, 40),
		actorKind: clip(rec?.actorKind, 20),
		actorLabel: clip(rec?.actorLabel, 120),
		url: clip(rec?.url, 300),
		stackTop: clip(rec?.stackTop, 300),
		attribution,
		stream: typeof rec?.stream === "boolean" ? rec.stream : null,
		transport,
		state: clip(rec?.state, 20),
		settledBy: clip(rec?.settledBy, 60),
		status: num(rec?.status),
		error: clip(rec?.error, 300),
		durationMs: num(rec?.durationMs),
		messageCount: num(rec?.messageCount),
		usage: rec?.usage ? {
			prompt: num(rec.usage.prompt),
			completion: num(rec.usage.completion),
			total: num(rec.usage.total),
			hit: num(rec.usage.hit),
			miss: num(rec.usage.miss)
		} : null
	};
}
/** 目标探针 + 同簇（同 purposeKey/actorLabel）几条：判断「整类请求都没记账」 */
function tapEvidence(target) {
	let list = [];
	try {
		list = listTapRecords();
	} catch {
		return {
			target: null,
			cluster: []
		};
	}
	if (!list.length) return {
		target: null,
		cluster: []
	};
	let hit = null;
	if (target?.tapId) hit = list.find((rec) => rec?.id === target.tapId) || null;
	if (!hit && target?.at) {
		let best = null;
		let bestGap = Number.POSITIVE_INFINITY;
		for (const rec of list) {
			const gap = Math.abs(num(rec?.at) - num(target.at));
			if (gap < bestGap) {
				bestGap = gap;
				best = rec;
			}
		}
		if (best && bestGap <= 6e4) hit = best;
	}
	const clusterKey = hit ? clip(hit.purposeKey, 80) + "|" + clip(hit.actorLabel, 80) : "";
	const cluster = clusterKey ? list.filter((rec) => clip(rec?.purposeKey, 80) + "|" + clip(rec?.actorLabel, 80) === clusterKey).sort((a, b) => num(b?.at) - num(a?.at)).slice(0, 4).map((rec) => tapRowDigest(rec)) : [];
	return {
		target: hit ? tapRowDigest(hit) : null,
		cluster
	};
}
/** 反馈包内单轮请求体上限：完整请求体是体积大头，超了在包里截断并标记 */
var FEEDBACK_BODY_LIMIT = 6e4;
/** 目标时刻前后各 2 分钟的控制台条目（已脱敏） */
function consoleEvidence(centerAt) {
	let list = [];
	try {
		list = listConsoleEntries(80);
	} catch {
		return [];
	}
	const center = num(centerAt) || 0;
	return (center ? list.filter((entry) => Math.abs(num(entry?.at) - center) <= EVIDENCE_CONSOLE_WINDOW_MS) : list).slice(0, 20).map((entry) => ({
		at: num(entry?.at),
		level: clip(entry?.level, 20),
		text: sanitizeText(clip(entry?.text, 600))
	}));
}
/**
* 控制台证据 + 是否用了回退：目标时刻在几小时/几天前时，±2 分钟窗口必然是空的
* （真机反馈包里 evidence.console 就是空数组），这时退回最近几条，至少能看见
* 「当时有没有报过错」，并由 consoleFallback 标注这不是同窗证据。
*/
function consoleEvidenceWithMeta(centerAt) {
	const rows = consoleEvidence(centerAt);
	if (rows.length || !centerAt) return {
		rows,
		fallback: false
	};
	let list = [];
	try {
		list = listConsoleEntries(10);
	} catch {
		return {
			rows: [],
			fallback: false
		};
	}
	const recent = list.slice().sort((a, b) => num(b?.at) - num(a?.at)).slice(0, 5).map((entry) => ({
		at: num(entry?.at),
		level: clip(entry?.level, 20),
		text: sanitizeText(clip(entry?.text, 600))
	}));
	return {
		rows: recent,
		fallback: recent.length > 0
	};
}
/** 最近三轮对话摘要（正文可关）：快速看懂「当时在聊什么」 */
function recentTurnsDigest(includeText) {
	let list = [];
	try {
		list = readRecentTurns();
	} catch {
		return [];
	}
	return list.map((turn) => ({
		at: num(turn?.at),
		role: clip(turn?.role, 20),
		kind: turn?.kind === "prompt-tail" ? "prompt-tail" : "dialogue",
		chars: num(turn?.chars),
		text: includeText ? clip(turn?.text, 400) : ""
	}));
}
/** 探针里最近若干条「其他请求」：orphan（现有逻辑没记过账）最值得看 */
function tapDigest(limit = 20) {
	let list = [];
	try {
		list = listTapRecords();
	} catch {
		return [];
	}
	return list.slice().sort((a, b) => num(b?.at) - num(a?.at)).slice(0, limit).map((rec) => tapRowDigest(rec));
}
/** 探针总数与状态分布：判断是「整轮都没记」还是「个别没记」 */
function tapSummary() {
	let list = [];
	try {
		list = listTapRecords();
	} catch {
		return {
			total: 0,
			orphan: 0,
			settled: 0,
			pending: 0
		};
	}
	let orphan = 0;
	let settled = 0;
	let pending = 0;
	for (const rec of list) if (rec?.state === "orphan") orphan += 1;
	else if (rec?.state === "settled") settled += 1;
	else pending += 1;
	return {
		total: list.length,
		orphan,
		settled,
		pending
	};
}
/** 设置摘要：白名单字段，绝不带出密钥、钱包配置与忽略列表 */
function settingsDigest() {
	let settings = {};
	try {
		settings = state$2.settings || {};
	} catch {}
	let historyCount = 0;
	try {
		historyCount = Array.isArray(state$2.history) ? state$2.history.length : 0;
	} catch {}
	let walletCount = 0;
	try {
		walletCount = Array.isArray(state$2.wallets) ? state$2.wallets.length : 0;
	} catch {}
	return {
		appVersion: clip(APP_VERSION, 40),
		buildNo: clip(BUILD_NO, 20),
		buildTag: clip(APP_BUILD_TAG, 40),
		mobileCompatUi: settings.mobileCompatUi === true,
		theme: clip(settings.theme, 20),
		historyScope: clip(settings.historyScope, 20),
		historyCount,
		walletCount
	};
}
/** 环境摘要：设备与视口，帮开发者判断是不是窄屏/移动端特有 */
function envDigest() {
	const nav = globalThis.navigator || {};
	let timeZone = "";
	try {
		timeZone = String(Intl.DateTimeFormat().resolvedOptions().timeZone || "");
	} catch {}
	const win = globalThis.window || {};
	let mobile = false;
	try {
		mobile = mobileDeviceHint();
	} catch {}
	return {
		userAgent: clip(nav.userAgent, 300),
		platform: clip(nav.platform, 60),
		language: clip(nav.language, 20),
		timeZone,
		mobile,
		screenWidth: num(win.screen?.width),
		screenHeight: num(win.screen?.height),
		viewportWidth: num(win.innerWidth),
		viewportHeight: num(win.innerHeight),
		devicePixelRatio: num(win.devicePixelRatio, 1)
	};
}
/** 当前对话与角色：只取名字，不取聊天内容 */
function conversationDigest() {
	const ctx = globalThis.SillyTavern?.getContext?.();
	let chatId = "";
	let character = "";
	let stVersion = "";
	let characterId = "";
	try {
		chatId = String(ctx?.chatId || ctx?.chatMetadata?.chatId || ctx?.getCurrentChatId?.() || "");
	} catch {}
	try {
		characterId = ctx?.characterId == null ? "" : String(ctx.characterId);
		character = String(ctx?.name2 || "");
		if (!character || character === "SillyTavern System") {
			const fromList = characterId ? ctx?.characters?.[Number(characterId)]?.name : "";
			if (fromList) character = String(fromList);
		}
		if (!character) character = String(ctx?.characters?.[ctx?.characterId]?.name || "");
	} catch {}
	try {
		const v = ctx?.version;
		stVersion = String((v && typeof v === "object" ? v.pkgVersion || v.commit || v.version : v) || "");
	} catch {}
	let extensionKeys = [];
	try {
		extensionKeys = Object.keys(ctx?.extensionSettings || {}).slice(0, 40);
	} catch {}
	return {
		chatId: clip(chatId, 160),
		character: clip(character, 120),
		characterId: clip(characterId, 40),
		isGroup: ctx?.groupId != null || void 0,
		stVersion: clip(stVersion, 40),
		extensionKeys
	};
}
/** 控制台最近报错（已脱敏），排查「没记录」时最直接的线索 */
function consoleDigest(limit = 40) {
	let list = [];
	try {
		list = listConsoleEntries(limit);
	} catch {
		return [];
	}
	return list.map((entry) => ({
		at: num(entry?.at),
		level: clip(entry?.level, 20),
		text: sanitizeText(clip(entry?.text, 600))
	}));
}
/**
* 扩展清单：只取名称 / 版本 / 类型，用来判断是哪个扩展发的请求。
* 走酒馆自己的发现接口，失败（离线、跨域、旧版本）就返回空数组，绝不影响上传。
*/
async function extensionDigest(timeoutMs = 3e3) {
	const ctx = globalThis.SillyTavern?.getContext?.();
	const fetchImpl = globalThis.fetch;
	if (typeof fetchImpl !== "function") return [];
	const controller = typeof AbortController === "function" ? new AbortController() : null;
	const timer = controller ? setTimeout(() => controller.abort(), Math.max(500, timeoutMs)) : null;
	try {
		let headers = {};
		try {
			headers = ctx?.getRequestHeaders?.() || {};
		} catch {}
		const res = await fetchImpl("/api/extensions/discover", {
			method: "GET",
			headers,
			signal: controller ? controller.signal : void 0
		});
		if (!res || !res.ok) return [];
		const data = await res.json();
		const rows = Array.isArray(data) ? data : Array.isArray(data?.extensions) ? data.extensions : [];
		const out = [];
		for (const item of rows.slice(0, 60)) {
			if (typeof item === "string") {
				out.push({
					name: clip(item, 120),
					version: "",
					type: ""
				});
				continue;
			}
			const name = clip(item?.name || item?.display_name || "", 120);
			if (!name) continue;
			out.push({
				name,
				version: clip(item?.version || "", 40),
				type: clip(item?.type || "", 20),
				enabled: item?.enabled === false ? false : true
			});
		}
		return out;
	} catch {
		return [];
	} finally {
		if (timer) clearTimeout(timer);
	}
}
/**
* 组装完整反馈包。record 允许为空（用户还没发过请求，但仍想反馈别的问题）。
* - target：历史提示「上传这一条」指的那一轮；
* - targets：历史提示「上传反馈日志」时提示条里列出的每一条，逐条点名；
* 两者都传时以 targets 为准（target 作为单元素兜底）。
* 所有文本最后统一过一遍 sanitizeJson，防止控制台文本或扩展名里夹带密钥。
*/
async function buildFeedbackPack(input) {
	const now = typeof input.now === "number" ? input.now : Date.now();
	const nav = globalThis.navigator || {};
	let timeZone = "";
	try {
		timeZone = String(Intl.DateTimeFormat().resolvedOptions().timeZone || "");
	} catch {}
	const problem = isFeedbackProblem(input.problem) ? input.problem : "other";
	const note = clip(input.note, FEEDBACK_NOTE_LIMIT);
	const normalized = (Array.isArray(input.targets) && input.targets.length ? input.targets : input.target ? [input.target] : []).map((item) => normalizeTarget(item)).filter((item) => !!item);
	const targetTotal = normalized.length;
	const targets = normalized.slice(0, 8);
	const single = targets.length === 1 ? targets[0] : null;
	const scope = targetTotal > 1 ? "all" : targetTotal === 1 ? "single" : "recent";
	const includeConversation = input.includeConversation !== false;
	const record = input.record ? clipPackRecord(sanitizeLogForUpload(input.record)) : null;
	let extensions = [];
	try {
		extensions = await extensionDigest();
	} catch {}
	const logAt = record ? num(record.at) : 0;
	const requestOf = (item) => {
		if (!item) return {
			requestId: null,
			logAt: logAt || null,
			matched: false
		};
		const at = num(item.at) || num(item.historyTimestamp) || 0;
		const matched = !!(logAt && at && Math.abs(logAt - at) <= 12e4);
		return {
			requestId: item.requestId || null,
			logAt: matched ? logAt : null,
			matched
		};
	};
	const items = targets.map((item) => {
		const consoleMeta = consoleEvidenceWithMeta(item.at || now);
		return {
			signal: item,
			request: requestOf(item),
			history: historyEvidence(item),
			tap: tapEvidence(item),
			console: consoleMeta.rows,
			consoleFallback: consoleMeta.fallback
		};
	});
	const first = items[0] || {
		signal: null,
		request: requestOf(null),
		history: {
			target: null,
			before: null,
			after: null
		},
		tap: {
			target: null,
			cluster: []
		},
		console: consoleEvidence(now),
		consoleFallback: false
	};
	const evidence = {
		scope,
		targetTotal,
		sampleLimit: 8,
		signal: first.signal,
		request: first.request,
		history: first.history,
		tap: first.tap,
		console: first.console,
		consoleFallback: first.consoleFallback,
		items,
		recentTurns: recentTurnsDigest(includeConversation)
	};
	const diagnostics = sanitizeJson({
		history: historyDigest(),
		capture: captureDigest(),
		captureHealth: (() => {
			try {
				const diag = globalThis.__ausCapture?.diagnostics;
				return typeof diag === "function" ? diag() : null;
			} catch {
				return null;
			}
		})(),
		tap: tapDigest(),
		tapSummary: tapSummary(),
		console: consoleDigest(),
		settings: settingsDigest(),
		env: envDigest(),
		conversation: conversationDigest(),
		extensions,
		evidence
	});
	return {
		kind: "aus_request_log",
		schema: 5,
		appVersion: clip(input.appVersion || APP_VERSION, 40),
		uploadedAt: now,
		report: {
			problem,
			note,
			scope,
			target: single,
			targets,
			targetTotal
		},
		client: {
			userAgent: clip(nav.userAgent, 300),
			timeZone,
			language: clip(nav.language, 20)
		},
		record: record || null,
		diagnostics
	};
}
/** 单轮请求体在反馈包里单独限长：完整角色卡 + 全部提示词会让整包逼近接收端 400KB 上限 */
function clipPackRecord(record) {
	const body = String(record?.requestBody || "");
	if (body.length <= 6e4) return record;
	return {
		...record,
		requestBody: body.slice(0, FEEDBACK_BODY_LIMIT),
		requestBodyTruncated: true
	};
}
/** 只保留已知字段并裁掉空值，避免把 DOM 对象或事件对象整包塞进上报体 */
function normalizeTarget(target) {
	if (!target || typeof target !== "object") return null;
	const out = {};
	const put = (key, value, limit) => {
		if (value == null) return;
		const text = clip(value, limit).trim();
		if (!text) return;
		out[key] = text;
	};
	put("signalKey", target.signalKey, 200);
	put("kind", target.kind, 40);
	put("detail", target.detail, 400);
	put("model", target.model, 120);
	put("reason", target.reason, 200);
	put("signature", target.signature, 120);
	put("requestId", target.requestId, 120);
	put("tapId", target.tapId, 60);
	if (Number.isFinite(Number(target.at)) && Number(target.at) > 0) out.at = Number(target.at);
	if (Number.isFinite(Number(target.historyTimestamp)) && Number(target.historyTimestamp) > 0) out.historyTimestamp = Number(target.historyTimestamp);
	return Object.keys(out).length ? out : null;
}
//#endregion
//#region src/services/log-upload.ts
/**
* 请求日志上传：把「请求日志」页的反馈包发到接收端（本项目自带的 Cloudflare Worker）。
*
* 边界：
* - 只有用户在弹窗里点「同意并上传」才发请求，取消什么都不做；
* - 上传体由 services/feedback-pack.ts 组装并脱敏，这里只负责「发出去 + 报结果」；
* - 地址记在 localStorage，用户可改成自己的接收端。
*/
var LOG_UPLOAD_ADDRESS_KEY = "aus_log_upload_address_v1";
/** 默认接收端：项目自带的 Worker（cloudflare/worker.js 的 POST /api/log） */
var LOG_UPLOAD_DEFAULT_ADDRESS = "https://stat.janmk.us.ci/api/log";
var LOG_UPLOAD_TIMEOUT_MS = 2e4;
/** 地址只接受 http/https，其余一律判为不可上传 */
function normalizeUploadAddress(input) {
	const text = String(input ?? "").trim();
	if (!text) return null;
	if (!/^https?:\/\//i.test(text)) return null;
	try {
		const url = new URL(text);
		if (!url.hostname) return null;
		return url.toString();
	} catch {
		return null;
	}
}
function readUploadAddress() {
	try {
		const saved = globalThis.localStorage?.getItem(LOG_UPLOAD_ADDRESS_KEY);
		if (typeof saved === "string" && saved.trim()) return saved.trim();
	} catch {}
	return LOG_UPLOAD_DEFAULT_ADDRESS;
}
function saveUploadAddress(address) {
	try {
		const text = String(address ?? "").trim();
		if (!text) globalThis.localStorage?.removeItem(LOG_UPLOAD_ADDRESS_KEY);
		else globalThis.localStorage?.setItem(LOG_UPLOAD_ADDRESS_KEY, text);
	} catch {}
}
function clipMessage(text, limit = 500) {
	const raw = String(text ?? "").trim();
	return raw.length <= limit ? raw : raw.slice(0, limit) + "…";
}
/** 真正发请求。失败不抛异常，统一用 ok=false 表达，交给界面展示 */
async function uploadLogPayload(address, payload) {
	const target = normalizeUploadAddress(address);
	if (!target) return {
		ok: false,
		status: 0,
		message: "上传地址无效，请填写以 http:// 或 https:// 开头的地址"
	};
	const fetchImpl = globalThis.fetch;
	if (typeof fetchImpl !== "function") return {
		ok: false,
		status: 0,
		message: "当前环境不支持网络请求"
	};
	const controller = typeof AbortController === "function" ? new AbortController() : null;
	const timer = controller ? setTimeout(() => controller.abort(), LOG_UPLOAD_TIMEOUT_MS) : null;
	try {
		const res = await fetchImpl(target, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload),
			signal: controller ? controller.signal : void 0
		});
		let text = "";
		try {
			text = await res.text();
		} catch {}
		return {
			ok: res.ok,
			status: res.status,
			message: clipMessage(text)
		};
	} catch (error) {
		return {
			ok: false,
			status: 0,
			message: error && (error.name === "AbortError" || /abort/i.test(String(error.message || ""))) ? "上传超时，请检查网络后重试" : clipMessage(String(error?.message || error || "网络错误"))
		};
	} finally {
		if (timer) clearTimeout(timer);
	}
}
//#endregion
//#region src/ui/log-upload-dialog.ts
/**
* 「上传反馈日志」弹窗：把当前请求日志 + 诊断摘要发给开发者排查。
*
* 三条链路共用这个弹窗：
* - 历史记录页健康提示点「上传这一条」：带一个 target，弹窗顶部写明「本次反馈指向 X 时 Y 模型的这一轮」；
* - 历史记录页点「上传反馈日志」：带 targets（提示条里列出的每一条），弹窗顶部逐条列出，
*   上传体里 report.scope=all + report.targets + evidence.items 为每条各备一份现场证据；
* - 设置页 / 请求日志页点「上传反馈」：不带 target，report.scope=recent，上传最近一轮请求的详细数据。
*
* 交互口径：
* - 只有点「同意并上传」才发请求，取消/遮罩外点击都不发；
* - 上传前先让用户选问题类型、写补充说明，再说清会上传什么、不收集什么；
* - 最近三轮对话摘要在本地上是「正文前 400 字」，弹窗里给一个默认关闭、需手动勾选的开关；
* - 地址默认填项目自带的接收端，用户可改成自己的；
* - 结果就地显示（成功/失败 + 服务端回复），失败不关窗，方便重试。
*/
var MASK_ID$1 = "aus-up-mask";
function esc$2(text) {
	return String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function timeText$1(at) {
	if (!at) return "";
	try {
		const d = new Date(at);
		const pad = (n) => String(n).padStart(2, "0");
		return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
	} catch {
		return "";
	}
}
/** 健康信号类型 → 人话（只用于弹窗顶部那行目标说明） */
var KIND_TEXT$1 = {
	"missing-usage": "没取到用量",
	"zero-usage": "用量为 0",
	"rate-anomaly": "速率异常",
	"meta-missing": "信息缺失",
	"estimated-usage": "本地估算",
	"plugin-error": "扩展报错"
};
function targetLine(target) {
	if (!target) return "";
	const kind = KIND_TEXT$1[String(target.kind || "")] || "异常记录";
	const model = String(target.model || "").trim();
	const when = timeText$1(Number(target.at) || 0);
	const who = model ? model + " 这一轮" : "这一轮";
	return "本次反馈指向：" + (when ? when + " " : "") + who + "（" + kind + "）";
}
/**
* 目标类型 → 预选问题类型。
* 多条时按「最严重的那类」预选：只要有一条根本没进历史，就是「没有被记录」。
*/
function problemForTargets(targets) {
	const kinds = targets.map((item) => String(item?.kind || ""));
	if (kinds.some((kind) => kind === "missing-usage" || kind === "zero-usage")) return "not-recorded";
	if (kinds.some((kind) => kind === "rate-anomaly" || kind === "meta-missing" || kind === "estimated-usage")) return "wrong-data";
	return "other";
}
/** 单条时一行说明；多条时逐条列出，让用户确认「点名的就是这几条」 */
function targetsHTML(targets) {
	if (!targets.length) return "";
	if (targets.length === 1) return "<div class=\"aus-up-targets\"><p class=\"aus-up-target\">" + esc$2(targetLine(targets[0])) + "</p><p class=\"aus-up-target-hint\">上传成功后，这条提示会自动从历史记录页消失。</p></div>";
	const rows = targets.map((item) => {
		const kind = KIND_TEXT$1[String(item.kind || "")] || "异常记录";
		const when = timeText$1(Number(item.at) || 0) || "--";
		const model = String(item.model || "").trim() || "未知模型";
		return "<li class=\"aus-up-target-item\"><span class=\"aus-up-target-when\">" + esc$2(when) + "</span><span class=\"aus-up-target-main\">" + esc$2(model) + " 这一轮</span><span class=\"aus-up-target-kind\">" + esc$2(kind) + "</span></li>";
	}).join("");
	return "<div class=\"aus-up-targets\"><p class=\"aus-up-target\">本次反馈逐条点名 " + targets.length + " 条异常记录：</p><ol class=\"aus-up-target-list\">" + rows + "</ol><p class=\"aus-up-target-hint\">上传成功后，这几条提示会自动从历史记录页消失。</p></div>";
}
function problemButtons(current) {
	return FEEDBACK_PROBLEMS.map((item) => {
		return "<button type=\"button\" class=\"aus-up-problem" + (item.id === current ? " is-active" : "") + "\" data-up-problem=\"" + item.id + "\"><span class=\"aus-up-problem-label\">" + esc$2(item.label) + "</span><span class=\"aus-up-problem-hint\">" + esc$2(item.hint) + "</span></button>";
	}).join("");
}
function dialogHTML(input) {
	const recordLine = input.hasRecord ? "当前请求日志：有，会一起上传" : "当前请求日志：无（还没有捕获到请求，仅上传下面的诊断摘要）";
	const targetHTML = targetsHTML(input.targets);
	return "<div class=\"aus-up\" role=\"dialog\" aria-modal=\"true\" aria-label=\"上传反馈日志\"><div class=\"aus-up-head\"><div class=\"aus-up-title\">上传反馈日志</div><button type=\"button\" class=\"aus-up-close\" data-up-action=\"cancel\" aria-label=\"关闭\">" + icon("close", 16) + "</button></div><div class=\"aus-up-body\">" + targetHTML + "<p class=\"aus-up-text\">遇到<b>对话没有被记录</b>，或者<b>记录下来的 token、费用明显不对</b>时，可将当前这条请求日志和相关诊断信息发送给开发者，便于定位问题。</p><p class=\"aus-up-text aus-up-muted\">" + esc$2(recordLine) + "</p><div class=\"aus-up-label\">这是什么问题</div><div class=\"aus-up-problems\">" + problemButtons(input.problem) + "</div><div class=\"aus-up-label\">补充说明<span class=\"aus-up-optional\">可选</span></div><textarea class=\"aus-up-note\" id=\"aus-up-note\" rows=\"3\" maxlength=\"" + FEEDBACK_NOTE_LIMIT + "\" placeholder=\"什么时候、哪条对话、哪一轮；那次的模型或接入是什么；和你预期的差别在哪\"></textarea><label class=\"aus-up-check\"><input type=\"checkbox\" id=\"aus-up-include-chat\" /><span>附带最近三轮对话正文（每轮前 400 字，用于还原上下文）</span></label><details class=\"aus-up-details\"><summary>查看会一并上传的内容与隐私说明</summary><div class=\"aus-up-details-body\"><p class=\"aus-up-details-title\">为排查问题，上传内容可能包括</p><ul class=\"aus-up-list\"><li><b>聊天与提示词</b>：当前这一条请求正文里的历史聊天、你的输入、角色设定、世界书与系统提示词。</li><li><b>生成与结构化数据</b>：模型名称、请求端点、是否流式、finish_reason、用量（token 数）以及请求参数。</li><li><b>记录摘要</b>：最近 10 条历史记录的模型、token、费用与接入名称（<b>不含聊天正文</b>），以及「其他请求」探针里最近 20 条请求的模型、状态与错误。</li><li><b>指向证据</b>：从历史提示上传时，会为每一条被点名的异常（最多 8 条）带上那一轮的完整记录字段、前后各一条历史记录、同类请求最多 4 条，以及前后 2 分钟的控制台输出。</li><li><b>最近对话</b>：最近三轮对话的角色、字数与前 400 字（默认不附带，勾选上面才会带上）。</li><li><b>脚本诊断</b>：最近 40 条控制台报错与未处理的 Promise 异常，可能含有酒馆或其他扩展打印的内容。</li><li><b>扩展与运行环境</b>：扩展名称与版本清单、本扩展版本、系统时区、屏幕与视口尺寸、当前对话名与角色名。</li></ul><p class=\"aus-up-details-title\">不会上传</p><ul class=\"aus-up-list\"><li>钱包密钥、API Key、登录凭据：上传前会再把请求头、正文和 URL 里的密钥抹成 <code>***</code>。</li><li>图片与附件内容、扩展源码、酒馆设置原文。</li></ul><p class=\"aus-up-details-title\">脱敏有局限</p><p class=\"aus-up-text\">程序会尝试遮蔽常见密钥、密码和认证头，但不能保证识别聊天正文、脚本输出或自定义字段中的所有敏感信息。请勿把日志视为已经完全脱敏。</p><p class=\"aus-up-details-title\">接收与保存</p><p class=\"aus-up-text\">日志会发送到下面填写的接收地址，接收服务及有权限的收件人可能查看、下载和保存内容；保存期限与删除方式由接收方决定，上传后无法替你撤回。请核对地址，仅向信任的接收方上传。</p></div></details><details class=\"aus-up-details\"><summary>上传地址（高级）</summary><div class=\"aus-up-details-body\"><input type=\"text\" class=\"aus-up-address\" id=\"aus-up-address\" spellcheck=\"false\" value=\"" + esc$2(input.address) + "\" /><p class=\"aus-up-text aus-up-muted\">默认是项目自带的接收端。改成你自己的接收地址时，请确认它愿意接收这些内容。</p></div></details><div class=\"aus-up-result\" id=\"aus-up-result\" hidden></div></div><div class=\"aus-up-foot\"><button type=\"button\" class=\"aus-up-btn\" data-up-action=\"cancel\">取消</button><button type=\"button\" class=\"aus-up-btn is-primary\" data-up-action=\"submit\">同意并上传</button></div></div>";
}
var currentProblem = "not-recorded";
/** 上传成功后的回调（历史提示用它把刚上传的条目从提示条里摘掉） */
var uploadedCallback = null;
/** 本次弹窗点名的目标：设置页/日志页为空，历史提示为一条或多条 */
var currentTargets = [];
/** 默认不附带对话正文：由用户在弹窗里手动勾选后才带上（隐私优先） */
var includeConversation = false;
var uploading = false;
function closeLogUploadDialog() {
	if (typeof document === "undefined") return;
	document.getElementById(MASK_ID$1)?.remove();
	uploading = false;
	uploadedCallback = null;
}
function setResult(mask, kind, text) {
	const box = mask.querySelector("#aus-up-result");
	if (!box) return;
	box.hidden = false;
	box.className = "aus-up-result is-" + kind;
	box.textContent = text;
}
function readInput(mask, selector) {
	const el = mask.querySelector(selector);
	return el ? String(el.value || "") : "";
}
async function submit(mask, appVersion) {
	if (uploading) return;
	const submitBtn = mask.querySelector("[data-up-action=\"submit\"]");
	const address = readInput(mask, "#aus-up-address");
	if (!normalizeUploadAddress(address)) {
		setResult(mask, "bad", "上传地址无效，请填写以 http:// 或 https:// 开头的地址");
		return;
	}
	const note = readInput(mask, "#aus-up-note").slice(0, FEEDBACK_NOTE_LIMIT);
	const chatBox = mask.querySelector("#aus-up-include-chat");
	includeConversation = chatBox ? chatBox.checked : false;
	uploading = true;
	if (submitBtn) {
		submitBtn.disabled = true;
		submitBtn.textContent = "正在上传…";
	}
	setResult(mask, "info", "正在整理并上传…");
	try {
		saveUploadAddress(address);
		const result = await uploadLogPayload(address, await buildFeedbackPack({
			problem: currentProblem,
			note,
			appVersion,
			record: readRequestLog(),
			targets: currentTargets,
			includeConversation
		}));
		if (result.ok) {
			setResult(mask, "ok", "上传成功，感谢反馈。");
			const keys = currentTargets.map((item) => String(item?.signalKey || "")).filter(Boolean);
			const done = uploadedCallback;
			uploadedCallback = null;
			if (keys.length && done) try {
				done(keys);
			} catch {}
			setTimeout(() => closeLogUploadDialog(), 900);
			return;
		}
		setResult(mask, "bad", "上传失败" + (result.status ? "（HTTP " + result.status + "）" : "") + "：" + (result.message || "请稍后重试"));
	} catch (error) {
		setResult(mask, "bad", "上传失败：" + String(error?.message || error || "未知错误"));
	} finally {
		uploading = false;
		if (submitBtn) {
			submitBtn.disabled = false;
			submitBtn.textContent = "同意并上传";
		}
	}
}
function bind$2(mask, appVersion) {
	mask.addEventListener("click", (event) => {
		const target = event.target;
		if (!target) return;
		if (target === mask) {
			closeLogUploadDialog();
			return;
		}
		const problemBtn = target.closest("[data-up-problem]");
		if (problemBtn) {
			const value = problemBtn.getAttribute("data-up-problem");
			if (isFeedbackProblem(value)) currentProblem = value;
			mask.querySelectorAll("[data-up-problem]").forEach((el) => {
				el.classList.toggle("is-active", el.getAttribute("data-up-problem") === currentProblem);
			});
			return;
		}
		const actionBtn = target.closest("[data-up-action]");
		if (!actionBtn) return;
		const action = actionBtn.getAttribute("data-up-action");
		if (action === "cancel") {
			closeLogUploadDialog();
			return;
		}
		if (action === "submit") submit(mask, appVersion);
	});
	const onKey = (event) => {
		if (event.key === "Escape") {
			closeLogUploadDialog();
			document.removeEventListener("keydown", onKey, true);
		}
	};
	document.addEventListener("keydown", onKey, true);
}
/**
* 打开弹窗（单例：重复调用先收掉旧的）
* @param options.targets 历史提示「上传反馈日志」时传提示条里的每一条，逐条点名
* @param options.target 历史提示「上传这一条」时传单条目标（targets 为空时生效）
* 都不传就是「最近一条 + 全量诊断」
*/
function openLogUploadDialog(options = {}) {
	if (typeof document === "undefined") return;
	document.getElementById(MASK_ID$1)?.remove();
	uploading = false;
	const list = Array.isArray(options.targets) ? options.targets.filter((item) => item && typeof item === "object") : [];
	if (!list.length && options.target && typeof options.target === "object") list.push(options.target);
	currentTargets = list;
	uploadedCallback = typeof options.onUploaded === "function" ? options.onUploaded : null;
	currentProblem = problemForTargets(currentTargets);
	includeConversation = false;
	const panel = document.getElementById("aus-panel") || document.body;
	const mask = document.createElement("div");
	mask.id = MASK_ID$1;
	mask.className = "aus-up-mask";
	const hasRecord = !!readRequestLog();
	mask.innerHTML = dialogHTML({
		address: readUploadAddress(),
		hasRecord,
		problem: currentProblem,
		targets: currentTargets
	});
	panel.appendChild(mask);
	bind$2(mask, String(options.appVersion || ""));
}
//#endregion
//#region src/services/health-prefs.ts
/**
* 健康提示的偏好落盘（纯 localStorage，不进 settings、不参与导出）
*
* 两个键：
* - HEALTH_BAR_ENABLED_KEY  提示条总开关
* - HEALTH_IGNORE_KEY       已忽略的问题指纹（v2 结构：带过期时间，默认 7 天）
*
* v1 只存字符串数组，且旧版插件报错的指纹是固定的 plugin-error||console，
* 一旦点过「忽略」就永久静音所有控制台类报错。迁移时直接丢弃这类无归因条目，
* 让用户能重新看到真正有归因的报错。
*/
var HEALTH_BAR_ENABLED_KEY = "aus_health_bar_enabled_v1";
var HEALTH_IGNORE_KEY = "aus_health_ignore_v2";
/** v1 旧键：只在迁移时读一次 */
var HEALTH_IGNORE_LEGACY_KEY = "aus_health_ignore_v1";
/** 忽略有效期：过期后同类问题会重新提示，避免永久静音 */
var HEALTH_IGNORE_TTL_MS = 6048e5;
function readStorage(key) {
	try {
		return globalThis.localStorage?.getItem(key) ?? null;
	} catch {
		return null;
	}
}
function writeStorage(key, value) {
	try {
		if (value == null) globalThis.localStorage?.removeItem(key);
		else globalThis.localStorage?.setItem(key, value);
	} catch {}
}
function normalizeEntry(raw, now) {
	if (!raw || typeof raw !== "object") return null;
	const key = typeof raw.key === "string" ? raw.key.trim() : "";
	if (!key) return null;
	const at = Number(raw.at);
	const expiresAt = Number(raw.expiresAt);
	return {
		key,
		at: Number.isFinite(at) && at > 0 ? at : now,
		expiresAt: Number.isFinite(expiresAt) && expiresAt > 0 ? expiresAt : now + HEALTH_IGNORE_TTL_MS,
		scope: raw.scope === "one" ? "one" : "kind"
	};
}
/** 旧版固定指纹：无归因的插件报错（点一次会静音全部控制台报错） */
function isLegacyBlanketKey(key) {
	const s = String(key || "");
	if (!s.startsWith("plugin-error|")) return false;
	const parts = s.split("|");
	return parts.length >= 3 && !parts[1] && parts[2] === "console";
}
function writeIgnoreEntries(entries, now = Date.now()) {
	const alive = entries.filter((entry) => entry && entry.key && entry.expiresAt > now);
	if (!alive.length) {
		writeStorage(HEALTH_IGNORE_KEY, null);
		return;
	}
	writeStorage(HEALTH_IGNORE_KEY, JSON.stringify(alive.slice(0, 50)));
}
/** 读全部未过期条目（含 v1 迁移） */
function readIgnoreEntries(now = Date.now()) {
	const out = [];
	const seen = /* @__PURE__ */ new Set();
	const raw = readStorage(HEALTH_IGNORE_KEY);
	if (raw) try {
		const parsed = JSON.parse(raw);
		const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.entries) ? parsed.entries : [];
		for (const item of list) {
			const entry = normalizeEntry(item, now);
			if (!entry) continue;
			if (entry.expiresAt <= now) continue;
			if (seen.has(entry.key)) continue;
			seen.add(entry.key);
			out.push(entry);
		}
	} catch {}
	const legacy = readStorage(HEALTH_IGNORE_LEGACY_KEY);
	if (legacy) {
		try {
			const parsed = JSON.parse(legacy);
			const list = Array.isArray(parsed) ? parsed : [];
			for (const item of list) {
				const key = typeof item === "string" ? item : typeof item?.key === "string" ? item.key : "";
				if (!key || isLegacyBlanketKey(key)) continue;
				if (seen.has(key)) continue;
				const at = typeof item?.at === "number" && item.at > 0 ? item.at : now;
				const expiresAt = at + HEALTH_IGNORE_TTL_MS;
				if (expiresAt <= now) continue;
				seen.add(key);
				out.push({
					key,
					at,
					expiresAt,
					scope: "kind"
				});
			}
			writeIgnoreEntries(out, now);
		} catch {}
		writeStorage(HEALTH_IGNORE_LEGACY_KEY, null);
	}
	return out.sort((a, b) => b.at - a.at);
}
function isHealthBarEnabled() {
	return readStorage(HEALTH_BAR_ENABLED_KEY) !== "0";
}
function setHealthBarEnabled(enabled) {
	writeStorage(HEALTH_BAR_ENABLED_KEY, enabled ? "1" : "0");
}
function readIgnoredHealthKeys(now = Date.now()) {
	return readIgnoreEntries(now).map((entry) => entry.key);
}
function ignoredHealthCount(now = Date.now()) {
	return readIgnoreEntries(now).length;
}
/** 追加忽略：同 key 覆盖时间，按写入时间倒序截断 */
function addIgnoredHealthKeys(keys, now = Date.now(), scope = "kind") {
	const incoming = Array.isArray(keys) ? keys.map((key) => String(key || "").trim()).filter(Boolean) : [];
	if (!incoming.length) return;
	const map = /* @__PURE__ */ new Map();
	for (const entry of readIgnoreEntries(now)) map.set(entry.key, entry);
	for (const key of incoming) map.set(key, {
		key,
		at: now,
		expiresAt: now + HEALTH_IGNORE_TTL_MS,
		scope
	});
	writeIgnoreEntries([...map.values()].sort((a, b) => b.at - a.at).slice(0, 50), now);
}
function clearIgnoredHealthKeys() {
	writeStorage(HEALTH_IGNORE_KEY, null);
}
//#endregion
//#region src/ui/log-view.ts
/**
* 问题反馈 / 请求日志页（设置 → 问题反馈 / 请求日志）
*
* 展示最近一轮对话请求的标头、正文与响应元数据，并提供「上传反馈」入口；
* 同时是历史记录页问题提示的开关所在（总开关 + 恢复已忽略的问题），
* 也是「其他请求」探针验证页的入口（原在历史记录页工具栏）。
*
* 只读展示：数据由 services/request-log.ts 在 fetch 捕获层旁路写入，
* 与本页无关——本页只负责渲染，绝不参与统计口径。
*/
function esc$1(text) {
	return String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function pad2(n) {
	return n < 10 ? "0" + n : String(n);
}
/** 毫秒展示：抹掉浮点尾巴（performance.now 差值会带一长串小数） */
function msText(value) {
	if (value == null || !Number.isFinite(value)) return "—";
	return Math.round(value) + "ms";
}
/** 2026-11-15 12:39:44 */
function logTimeText(at) {
	if (!at || !isFinite(at)) return "—";
	const d = new Date(at);
	return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
}
function isOkStatus(status) {
	return status >= 200 && status < 300;
}
/** 字符串值截断（只影响展示） */
function clipValue(text, limit = LOG_VALUE_LIMIT) {
	const raw = String(text ?? "");
	if (raw.length <= limit) return raw;
	return raw.slice(0, limit) + "…（共 " + raw.length + " 字符）";
}
function keyHTML(key, index) {
	if (index != null) return "<span class=\"aus-log-index\">" + index + "</span>";
	if (key == null) return "";
	return "<span class=\"aus-log-key\">" + esc$1(key) + "</span><span class=\"aus-log-colon\">:</span>";
}
/**
* 把任意 JSON 值渲染成可折叠的树（纯函数，便于单测）。
* depth 从 1 开始：顶层展开，第二层起折叠。
*/
function jsonTreeHTML(value, key = null, index = null, depth = 1) {
	const prefix = keyHTML(key, index);
	if (value === null || value === void 0) return "<div class=\"aus-log-leaf\">" + prefix + "<span class=\"aus-log-null\">null</span></div>";
	const type = typeof value;
	if (type === "string") return "<div class=\"aus-log-leaf\">" + prefix + "<span class=\"aus-log-str\">" + esc$1(clipValue(value)) + "</span></div>";
	if (type === "number") return "<div class=\"aus-log-leaf\">" + prefix + "<span class=\"aus-log-num\">" + esc$1(value) + "</span></div>";
	if (type === "boolean") return "<div class=\"aus-log-leaf\">" + prefix + "<span class=\"aus-log-bool\">" + String(value) + "</span></div>";
	if (Array.isArray(value)) {
		if (!value.length) return "<div class=\"aus-log-leaf\">" + prefix + "<span class=\"aus-log-brace\">[]</span></div>";
		const inner = value.map((item, i) => jsonTreeHTML(item, null, i, depth + 1)).join("");
		return "<details class=\"aus-log-node\"" + (depth <= 1 ? " open" : "") + "><summary>" + prefix + "<span class=\"aus-log-brace\">[]</span><span class=\"aus-log-count\">" + value.length + " 项</span></summary><div class=\"aus-log-children\">" + inner + "</div></details>";
	}
	if (type === "object") {
		const entries = Object.entries(value);
		if (!entries.length) return "<div class=\"aus-log-leaf\">" + prefix + "<span class=\"aus-log-brace\">{}</span></div>";
		const inner = entries.map(([k, v]) => jsonTreeHTML(v, k, null, depth + 1)).join("");
		return "<details class=\"aus-log-node\"" + (depth <= 1 ? " open" : "") + "><summary>" + prefix + "<span class=\"aus-log-brace\">{}</span><span class=\"aus-log-count\">" + entries.length + " 项</span></summary><div class=\"aus-log-children\">" + inner + "</div></details>";
	}
	return "<div class=\"aus-log-leaf\">" + prefix + "<span class=\"aus-log-str\">" + esc$1(clipValue(String(value))) + "</span></div>";
}
function kvRows(pairs) {
	if (!pairs.length) return "<div class=\"aus-log-empty-line\">没有记录到标头</div>";
	return pairs.map(([k, v]) => "<div class=\"aus-log-kv-row\"><span class=\"aus-log-kv-k\">" + esc$1(k) + "</span><span class=\"aus-log-kv-v\">" + esc$1(v) + "</span></div>").join("");
}
function usageRows(usage) {
	if (!usage) return "<div class=\"aus-log-empty-line\">上游没有返回 usage</div>";
	const rows = [];
	const push = (label, value) => {
		if (value === void 0 || value === null) return;
		if (typeof value === "object") return;
		rows.push("<div class=\"aus-log-kv-row\"><span class=\"aus-log-kv-k\">" + esc$1(label) + "</span><span class=\"aus-log-kv-v\">" + esc$1(value) + "</span></div>");
	};
	push("prompt_tokens", usage.prompt_tokens);
	push("completion_tokens", usage.completion_tokens);
	push("total_tokens", usage.total_tokens);
	const promptDetails = usage.prompt_tokens_details;
	push("cached_tokens", promptDetails?.cached_tokens);
	const completionDetails = usage.completion_tokens_details;
	push("reasoning_tokens", completionDetails?.reasoning_tokens);
	const known = /* @__PURE__ */ new Set([
		"prompt_tokens",
		"completion_tokens",
		"total_tokens",
		"prompt_tokens_details",
		"completion_tokens_details"
	]);
	for (const [k, v] of Object.entries(usage)) {
		if (known.has(k)) continue;
		if (k.startsWith("__")) continue;
		push(k, v);
	}
	return rows.length ? rows.join("") : "<div class=\"aus-log-empty-line\">上游没有返回 usage</div>";
}
function section(title, meta, body, extraClass = "") {
	return "<section class=\"aus-log-section " + extraClass + "\"><div class=\"aus-log-section-head\"><span class=\"aus-log-section-title\">" + esc$1(title) + "</span>" + (meta ? "<span class=\"aus-log-section-meta\">" + esc$1(meta) + "</span>" : "") + "</div>" + body + "</section>";
}
function bodyBlock(record) {
	const raw = record.requestBody || "";
	let parsed = null;
	let isJson = false;
	try {
		parsed = JSON.parse(raw);
		isJson = true;
	} catch {}
	const tools = "<div class=\"aus-log-section-tools\"><button type=\"button\" class=\"aus-log-link\" data-log-action=\"expand-all\">全部展开</button><button type=\"button\" class=\"aus-log-link\" data-log-action=\"collapse-all\">全部折叠</button><button type=\"button\" class=\"aus-log-link\" data-log-action=\"copy\">复制</button></div>";
	const meta = isJson ? "JSON" : "原文";
	const tree = isJson ? "<div class=\"aus-log-tree\">" + jsonTreeHTML(parsed) + "</div>" : "<pre class=\"aus-log-pre\">" + esc$1(clipValue(raw, 2e4)) + "</pre>";
	return section("请求正文", meta, tools + (record.requestBodyTruncated ? "<div class=\"aus-log-empty-line\">正文过长，已截断保存</div>" : "") + tree, "aus-log-section-body");
}
function logBodyHTML(record) {
	if (!record) return "<div class=\"aus-log-section aus-log-empty\"><div class=\"aus-log-empty-title\">还没有记录到请求</div><div class=\"aus-log-empty-desc\">在酒馆里发一条消息后回到这里，就能看到那一轮对话向模型服务发出的请求标头、正文与响应元数据。<br />只保留最近一轮，不参与任何统计。</div></div>";
	const r = record.response;
	const statusClass = r.status ? isOkStatus(r.status) ? "is-ok" : "is-bad" : "is-pending";
	const statusText = r.status ? String(r.status) + (r.statusText ? " " + r.statusText : "") : "等待响应";
	return "<section class=\"aus-log-summary\"><div class=\"aus-log-summary-top\"><span class=\"aus-log-method\">" + esc$1(record.method) + "</span><span class=\"aus-log-status " + statusClass + "\">" + esc$1(statusText) + "</span><span class=\"aus-log-summary-time\">" + esc$1(logTimeText(record.at)) + "</span></div><div class=\"aus-log-url\">" + esc$1(record.url) + "</div><div class=\"aus-log-metrics\"><span>首字节 " + msText(r.firstByteMs) + "</span><span>总耗时 " + msText(r.durationMs) + "</span><span>流式 " + (r.streamed === true ? "是" : r.streamed === false ? "否" : "未知") + "</span>" + (r.model ? "<span>模型 " + esc$1(r.model) + "</span>" : "") + "</div>" + (r.error ? "<div class=\"aus-log-error\">" + esc$1(r.error) + "</div>" : "") + "</section>" + section("请求标头", record.requestHeaders.length ? record.requestHeaders.length + " 项" : "", "<div class=\"aus-log-kv\">" + kvRows(record.requestHeaders) + "</div>") + bodyBlock(record) + section("响应状态", "", "<div class=\"aus-log-kv\"><div class=\"aus-log-kv-row\"><span class=\"aus-log-kv-k\">status</span><span class=\"aus-log-kv-v\">" + esc$1(r.status ? String(r.status) : "—") + "</span></div><div class=\"aus-log-kv-row\"><span class=\"aus-log-kv-k\">finish_reason</span><span class=\"aus-log-kv-v\">" + esc$1(r.finishReason || "—") + "</span></div><div class=\"aus-log-kv-row\"><span class=\"aus-log-kv-k\">model</span><span class=\"aus-log-kv-v\">" + esc$1(r.model || "—") + "</span></div></div>") + section("用量（usage）", "", "<div class=\"aus-log-kv\">" + usageRows(r.usage) + "</div>") + section("响应标头", r.headers.length ? r.headers.length + " 项" : "", "<div class=\"aus-log-kv\">" + kvRows(r.headers) + "</div>");
}
/** 历史记录页问题提示的偏好区：总开关 + 已忽略数量/恢复入口 */
function healthPrefsHTML() {
	let enabled = true;
	let ignored = 0;
	try {
		enabled = isHealthBarEnabled();
		ignored = ignoredHealthCount();
	} catch {}
	const foot = ignored > 0 ? "<div class=\"aus-log-pref-foot\">已忽略 " + ignored + " 类问题，同类不再提示<button type=\"button\" class=\"aus-log-link\" data-log-action=\"clear-ignored\">全部恢复</button></div>" : "";
	return "<div class=\"aus-log-prefs\"><div class=\"aus-log-pref-main\"><div class=\"aus-log-pref-text\"><span class=\"aus-log-pref-title\">历史记录页的问题提示</span><span class=\"aus-log-pref-hint\">用量为 0、没取到用量、速率异常或扩展报错时，在历史记录页顶部给出提示，可一键上传反馈；关掉后不再显示。</span></div>" + switchHTML("aus-log-health-switch", {
		checked: enabled,
		ariaLabel: "历史记录页问题提示"
	}) + "</div>" + foot + "</div>";
}
var goBack = null;
var goTap = null;
/**
* 顶部工具条（纯函数，便于单测）：说明 / 上传反馈 / 其他请求 / 刷新 / 清空 / 返回。
* 「其他请求」是探针账本的技术验证页，原先挂在历史记录页工具栏，现在并到这一页 ——
* 两者都是「出了问题当场看的现场证据」，放一起比散在两个页面里好找。
* 返回按钮与另外两个二级页同一来源（`backButtonHTML`）、同一位置（组内最右）。
*/
function logTopHTML(summary) {
	return "<div class=\"aus-log-top\"><div class=\"aus-log-desc\">只保留最近一轮对话请求，默认只在当前浏览器本地保存。密钥已打码。<span class=\"aus-log-desc-state\" id=\"aus-log-state\">" + esc$1(summary) + "</span></div><div class=\"aus-log-actions\"><button type=\"button\" class=\"aus-log-link is-upload\" data-log-action=\"upload\">" + icon("menu", 14) + "上传反馈</button><button type=\"button\" class=\"aus-log-link\" data-log-action=\"tap\" title=\"查看探针采到的非常规对话请求（技术验证，数据隔离、不进统计）\">" + icon("chevron-right", 14) + "其他请求</button><button type=\"button\" class=\"aus-log-link\" data-log-action=\"refresh\">" + icon("refresh", 14) + "刷新</button><button type=\"button\" class=\"aus-log-link\" data-log-action=\"clear\">" + icon("close", 14) + "清空</button>" + backButtonHTML({
		id: "aus-log-back",
		data: { "data-log-action": "back" }
	}) + "</div></div>";
}
function renderLogView() {
	if (typeof document === "undefined") return;
	const host = document.getElementById("aus-log-body");
	if (!host) return;
	const record = readRequestLog();
	host.innerHTML = logTopHTML(summarizeRequestLog(record)) + "<div class=\"aus-log-advice\">遇到对话没被记录、token 或费用明显不对时，建议在问题刚复现、还没进行下一轮对话时就点「上传反馈」——日志只保留最近一轮请求，继续聊下去会把出问题的那一轮覆盖掉。</div>" + healthPrefsHTML() + "<div id=\"aus-log-content\">" + logBodyHTML(record) + "</div>";
	bind$1(host);
}
var clearArmed = false;
var clearTimer = null;
function resetClear() {
	clearArmed = false;
	if (clearTimer) {
		clearTimeout(clearTimer);
		clearTimer = null;
	}
}
function bind$1(host) {
	if (host.__ausLogBound) return;
	host.__ausLogBound = true;
	host.addEventListener("click", (event) => {
		const btn = event.target?.closest?.("[data-log-action]");
		if (!btn) return;
		const action = btn.getAttribute("data-log-action");
		if (action === "clear-ignored") {
			clearIgnoredHealthKeys();
			renderLogView();
			return;
		}
		if (action === "back") {
			resetClear();
			if (goBack) goBack();
			return;
		}
		if (action === "tap") {
			resetClear();
			if (goTap) goTap();
			return;
		}
		if (action === "upload") {
			resetClear();
			openLogUploadDialog({ appVersion: APP_VERSION });
			return;
		}
		if (action === "refresh") {
			resetClear();
			renderLogView();
			return;
		}
		if (action === "clear") {
			if (!clearArmed) {
				clearArmed = true;
				btn.textContent = "确认清空";
				clearTimer = window.setTimeout(() => {
					resetClear();
					renderLogView();
				}, 4e3);
				return;
			}
			resetClear();
			clearRequestLog();
			renderLogView();
			return;
		}
		if (action === "expand-all" || action === "collapse-all") {
			const open = action === "expand-all";
			host.querySelectorAll("#aus-log-content details").forEach((el) => {
				el.open = open;
			});
			return;
		}
		if (action === "copy") {
			const text = readRequestLog()?.requestBody || "";
			const clip = globalThis.navigator?.clipboard;
			if (clip?.writeText) clip.writeText(text).then(() => {
				btn.textContent = "已复制";
				setTimeout(() => {
					btn.textContent = "复制";
				}, 1500);
			}).catch(() => {});
			return;
		}
	});
	host.addEventListener("change", (event) => {
		const el = event?.target;
		if (!el || el.id !== "aus-log-health-switch") return;
		try {
			setHealthBarEnabled(!!el.checked);
		} catch {}
	});
}
function initLogView(options) {
	if (options?.go) goBack = options.go;
	if (options?.goTap) goTap = options.goTap;
}
//#endregion
//#region src/services/error-classify.ts
/**
* 网络层失败特征：除 WebView 的英文传输错误外，还包括 TauriTavern 宿主路由的
* 结构化错误码与中文超时文案。这类失败不属于本扩展代码证据。
*/
var NETWORK_TRANSPORT_RE = /Failed to fetch|Load failed|network ?error|net::ERR_|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|EPIPE|socket hang up|fetch failed|network\.timeout|tauritavern\.error\.network|\bcategory["']?\s*[:=]\s*["']?network\b|请求超时|目标服务没有及时响应/i;
/** 明显不代表本扩展功能损坏的来源：网络、汇率、更新、余额、价格同步、同步、上报 */
var MINOR_PATTERNS = [
	{
		re: NETWORK_TRANSPORT_RE,
		label: "网络请求"
	},
	{
		re: /AbortError|aborted|The operation was aborted/i,
		label: "请求被中止"
	},
	{
		re: /\b(429|502|503|504)\b|too many requests|rate limit/i,
		label: "上游限流或网关错误"
	},
	{
		re: /exchange|汇率|open\.er-api|frankfurter|er-api/i,
		label: "汇率更新"
	},
	{
		re: /github|jsdelivr|ghproxy|gh-proxy|gitmirror|update-policy|check-?update|检查更新|一键更新/i,
		label: "检查或更新"
	},
	{
		re: /balance|余额|user\/balance/i,
		label: "余额校准"
	},
	{
		re: /models\.dev|pricing-?sync|价格同步/i,
		label: "价格同步"
	},
	{
		re: /webdav|nextcloud|owncloud/i,
		label: "云同步"
	},
	{
		re: /telemetry|\/collect|上报/i,
		label: "统计上报"
	}
];
/** 指向本扩展自身的证据：模块名、全局名、存储名 */
var MAJOR_PATTERNS = [{
	re: /ApiUsageStat|api-usage-stat|api_usage_stat|aus[-_]|\/api-usage\//i,
	label: "本扩展代码"
}, {
	re: /addEntry|repository|interception|capture-digest|console-ring|health-signals|persist\b|saveHot|cold_history|IndexedDB|deleteDatabase|rebuildAggregates/i,
	label: "本扩展核心链路"
}];
/** 本扩展自身痕迹：URL 段、全局名、存储名，以及透传层文件名 */
var OWN_EVIDENCE_RE = /api-usage|api_usage_stat|ApiUsageStat|interception/i;
/**
* 本扩展业务帧证据：出现这些说明是本扩展自己的逻辑在跑，不做透传降级。
* 刻意不含 interception——它是透传层，任何穿过来的外部请求错误都会带上它。
*/
var BUSINESS_FRAME_RE = /addEntry|repository|saveHot|persist\b|capture-digest|health-signals|rebuildAggregates|deleteDatabase|IndexedDB/i;
/** 折叠空白与数字，让同类错误归到同一签名 */
function normalizeErrorText(text) {
	return String(text ?? "").replace(/\s+/g, " ").replace(/\b\d+\b/g, "#").replace(/0x[0-9a-f]+/gi, "0x#").trim().slice(0, 300);
}
/** 极简 32 位 FNV-1a 哈希，输出 8 位十六进制 */
function errorSignature(text) {
	const raw = normalizeErrorText(text);
	if (!raw) return "";
	let hash = 2166136261;
	for (let i = 0; i < raw.length; i += 1) {
		hash ^= raw.charCodeAt(i);
		hash = hash + ((hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24)) >>> 0;
	}
	return ("00000000" + hash.toString(16)).slice(-8);
}
/** 取错误文案：Error、对象或字符串都能吃 */
function errorTextOf(input) {
	if (!input) return "";
	if (typeof input === "string") return input;
	if (input instanceof Error) return (input.name || "Error") + ": " + input.message;
	if (typeof input === "object") {
		const anyInput = input;
		if (typeof anyInput.message === "string" && anyInput.message) return String(anyInput.message);
		if (typeof anyInput.text === "string" && anyInput.text) return String(anyInput.text);
		try {
			return JSON.stringify(input).slice(0, 300);
		} catch {
			return "";
		}
	}
	return String(input);
}
/**
* 远端仓库 / 镜像 URL 里的仓库名只是网络请求目标，不是本扩展调用栈证据。
* 只在归因时剔除；errorSignature 与详情仍用原文，保持既有信号键连续。
*/
var REMOTE_REPO_URL_RE = /\bhttps?:\/\/(?:[a-z0-9-]+\.)*(?:github\.com|githubusercontent\.com|jsdelivr\.net|jsdmirror\.com|jsd\.onmicrosoft\.cn|ghproxy\.net|gh-proxy\.com|gh-proxy\.org|gitmirror\.com)\/[^\s"'<>()\[\]]*Api-Usage[^\s"'<>()\[\]]*/gi;
function ownEvidenceText(text) {
	return text.replace(REMOTE_REPO_URL_RE, " ");
}
/**
* 分类一条控制台错误。
* 默认判为 minor：宁可漏提示，也不拿无关报错去打扰用户。
* 只有出现指向本扩展的证据时才升为 major。
*/
function classifyErrorText(input) {
	const text = errorTextOf(input);
	if (!text) return {
		severity: "minor",
		signature: "",
		label: "空错误"
	};
	const evidence = ownEvidenceText(text);
	if (OWN_EVIDENCE_RE.test(evidence) && NETWORK_TRANSPORT_RE.test(text) && !BUSINESS_FRAME_RE.test(evidence)) return {
		severity: "minor",
		signature: errorSignature(text),
		label: "网络请求（透传）"
	};
	for (const rule of MAJOR_PATTERNS) if (rule.re.test(evidence)) return {
		severity: "major",
		signature: errorSignature(text),
		label: rule.label
	};
	for (const rule of MINOR_PATTERNS) if (rule.re.test(text)) return {
		severity: "minor",
		signature: errorSignature(text),
		label: rule.label
	};
	return {
		severity: "minor",
		signature: errorSignature(text),
		label: "未归因"
	};
}
//#endregion
//#region src/services/health-signals.ts
/**
* 运行健康信号：历史记录页顶部提示条的数据来源（纯逻辑，无 DOM）
*
* 只在「用户能明显感觉到不对」的情况下给出信号：
* - zero-usage      记下来的用量全 0（费用必然错）
* - estimated-usage 上游没给用量，已按本地估算补记（黄色轻提示，不是故障；同一模型同一估算方法
*                   累计到 ESTIMATED_CLUSTER_MIN 轮才聚成一条，偶发漏回一次不打扰）
* - missing-usage   常规对话的用量没取到、这一轮没进历史（同类连续出现或探针聚簇才提示；
*                   上游错误被宿主包装成 200 而拒绝入库的轮次也归在这里，但原因写成 api-error）
*                   后台静默请求（quiet）同样属于真实用量遗漏，但单独写明，不能冒充正常对话
* - rate-anomaly    速率离谱（极高 / 极低），多半是耗时或流式判定出错
* - meta-missing    模型名或耗时缺失，只能用兜底值
* - plugin-error    本扩展自身功能报错（网络/汇率/更新等无关报错不算）
*
* 这里只做判断与汇总，怎么展示、要不要上传由 UI 决定。
*/
/**
* 信号的「问题指纹」：类型 + 归因 + 细分。
* 用户点「忽略」时按它落盘 —— 同一个模型同一类问题不再反复弹，
* 换了模型、换了问题类型（或速率方向）仍会重新提示。
* 插件报错带上错误签名，因此忽略一条控制台报错不会静音其它报错。
*/
function healthSignalKey(sig) {
	const attribution = sig.model || sig.signature || "-";
	const detail = sig.signature || sig.reason || "";
	return sig.kind + "|" + attribution + "|" + detail;
}
/**
* 从信号里取出「上传反馈时的指向」：把定位字段一并带上，
* 让每条提示都能被指名道姓地指认（历史记录时间戳 / 请求 ID / 探针 ID）。
*/
function healthTargetOf(sig) {
	return {
		signalKey: healthSignalKey(sig),
		kind: sig.kind,
		at: sig.at || null,
		detail: sig.detail || "",
		model: sig.model || "",
		reason: sig.reason || "",
		signature: sig.signature || null,
		requestId: sig.requestId || null,
		tapId: sig.tapId || null,
		historyTimestamp: sig.historyTimestamp || null
	};
}
var KIND_TEXT = {
	"zero-usage": "用量为 0",
	"estimated-usage": "本地估算补记",
	"missing-usage": "没有取到用量",
	"rate-anomaly": "速率异常",
	"meta-missing": "信息缺失",
	"plugin-error": "功能报错"
};
/** 展示优先级：真的问题在前，轻提示在后 */
var HEALTH_KIND_ORDER = [
	"missing-usage",
	"plugin-error",
	"zero-usage",
	"rate-anomaly",
	"meta-missing",
	"estimated-usage"
];
function healthKindText(kind) {
	return KIND_TEXT[kind] || "异常";
}
function clipText(text, max = 120) {
	const s = String(text || "");
	return s.length > max ? s.slice(0, max - 1) + "…" : s;
}
/** 扫历史：估算补记、用量全 0、速率离谱、元信息缺失 */
function scanHistoryHealth(history, limit = 30, now = Date.now()) {
	const out = [];
	if (!Array.isArray(history)) return out;
	const estimates = /* @__PURE__ */ new Map();
	const recent = history.slice().sort((a, b) => (Number(b?.timestamp) || 0) - (Number(a?.timestamp) || 0)).slice(0, Math.max(1, limit));
	for (const entry of recent) {
		if (interruptKindOf(entry) === "user") continue;
		const at = Number(entry?.timestamp) || 0;
		const model = String(entry?.model || "未知模型");
		const prompt = Number(entry?.prompt_tokens) || 0;
		const completion = Number(entry?.completion_tokens) || 0;
		const total = Number(entry?.total_tokens) || 0;
		const loc = {
			historyTimestamp: at || void 0,
			requestId: String(entry?.requestId || "") || void 0
		};
		if (isEstimatedEntry(entry)) {
			const method = String(entry?.estimateMethod || "");
			const key = model + "|" + method;
			const list = estimates.get(key) || [];
			list.push({
				at,
				model,
				method,
				...loc
			});
			estimates.set(key, list);
			continue;
		}
		if (entry?.modelFallback) out.push({
			kind: "meta-missing",
			at,
			model,
			reason: "model-missing",
			severity: "warn",
			...loc,
			detail: clipText(model + " 这一轮没取到模型名，已用兜底值记录")
		});
		if (now - at < 864e5 && total > 0 && !(Number(entry?.duration) > 0) && entry?.streamed !== false) out.push({
			kind: "meta-missing",
			at,
			model,
			reason: "duration-missing",
			severity: "warn",
			...loc,
			detail: clipText(model + " 这一轮没取到总耗时")
		});
		if (prompt === 0 && completion === 0 && total === 0) {
			out.push({
				kind: "zero-usage",
				at,
				model,
				reason: "zero",
				severity: "warn",
				...loc,
				detail: clipText(model + " 这一轮用量全为 0")
			});
			continue;
		}
		if (!isReliablePerformanceSample(entry)) continue;
		const rate = measureTokenRate(entry);
		if (rate == null) continue;
		if (rate > 5e3) out.push({
			kind: "rate-anomaly",
			at,
			model,
			reason: "rate-high",
			severity: "warn",
			...loc,
			detail: clipText(model + " 速率 " + Math.round(rate) + " token/s，明显偏高")
		});
		else if (rate < .5 && completion >= 20) out.push({
			kind: "rate-anomaly",
			at,
			model,
			reason: "rate-low",
			severity: "warn",
			...loc,
			detail: clipText(model + " 速率 " + rate.toFixed(2) + " token/s，明显偏低")
		});
	}
	for (const list of estimates.values()) {
		if (list.length < 5) continue;
		const latest = list.reduce((a, b) => b.at > a.at ? b : a);
		out.push({
			kind: "estimated-usage",
			at: latest.at,
			model: latest.model,
			reason: "estimated",
			signature: latest.method || void 0,
			severity: "info",
			count: list.length,
			historyTimestamp: latest.historyTimestamp,
			requestId: latest.requestId,
			detail: clipText(latest.model + " 有 " + list.length + " 轮上游未返回用量，已按本地估算补记" + (latest.method ? "（" + latest.method + "）" : ""))
		});
	}
	return out;
}
/** 事件层丢弃的 reason 前缀（去重后用于聚簇判断） */
function dropReasonOf(rec) {
	return String(rec?.reason || "missing").split(":")[0] || "missing";
}
/**
* 滑动窗口聚簇：同一条原因在 MISSING_CLUSTER_MS 内出现 MISSING_CLUSTER_MIN 次才算「多次」。
* 偶发一次不打扰用户，返回第一个达标窗口的末条记录。
*/
function firstCluster(list) {
	const sorted = list.slice().sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0));
	let clusterStart = 0;
	for (let i = 0; i < sorted.length; i += 1) {
		while (i - clusterStart + 1 > 1 && (Number(sorted[i].at) || 0) - (Number(sorted[clusterStart].at) || 0) > 18e5) clusterStart += 1;
		if (i - clusterStart + 1 === 2) return { latest: sorted[i] };
	}
	return null;
}
/** entry-rejected 的 reason 形如 api-error-payload:<锚点>:<字符数>:status=<状态码> */
function rejectedPartsOf(rec) {
	const reason = String(rec?.reason || "");
	return {
		marker: reason.split(":")[1] || "unknown",
		status: (reason.match(/status=(\d+)/) || [])[1] || ""
	};
}
/**
* 扫采集链路快照：
* - 事件层丢弃：同类（模型 + 原因）在窗口内出现至少 MISSING_CLUSTER_MIN 次才算「多次未计入」，
*   偶发单次不打扰用户；
* - 上游错误被宿主包装成 200：历史刻意不留记录（那一轮没有模型内容），但同类连续出现
*   要按「上游返回错误」提示，避免用户误以为是扩展把数据弄丢了；
* - 入库失败：功能报错，带错误签名用于「忽略同类」。
* （fetch-parse 的全 0、turn-estimated / turn-interrupted 都会在历史里体现，这里不重复报。）
*/
function scanCaptureHealth(stages = listCaptureStages()) {
	const out = [];
	const settledRequests = /* @__PURE__ */ new Set();
	for (const rec of stages) {
		if (!rec) continue;
		if (rec.stage !== "entry-added" && rec.stage !== "turn-estimated" && rec.stage !== "turn-interrupted") continue;
		const id = String(rec.requestId || "");
		if (id) settledRequests.add(id);
	}
	const drops = /* @__PURE__ */ new Map();
	const rejects = /* @__PURE__ */ new Map();
	for (const rec of stages) {
		if (!rec) continue;
		if (rec.stage === "entry-rejected") {
			const reqId = String(rec.requestId || "");
			if (reqId && settledRequests.has(reqId)) continue;
			const { marker, status } = rejectedPartsOf(rec);
			const key = (rec.model || "") + "|" + status + "|" + marker;
			const list = rejects.get(key) || [];
			list.push(rec);
			rejects.set(key, list);
		} else if (rec.stage === "event-drop") {
			if (dropReasonOf(rec) === "user-stop-no-output") continue;
			const reqId = String(rec.requestId || "");
			if (reqId && settledRequests.has(reqId)) continue;
			const key = (rec.model || "") + "|" + dropReasonOf(rec);
			const list = drops.get(key) || [];
			list.push(rec);
			drops.set(key, list);
		} else if (rec.stage === "entry-error") {
			const reason = String(rec.reason || "未知错误");
			out.push({
				kind: "plugin-error",
				at: rec.at,
				model: rec.model || "",
				reason: "entry-error",
				signature: errorSignature(reason),
				severity: "warn",
				detail: clipText("写入历史失败：" + reason)
			});
		}
	}
	const installFails = stages.filter((rec) => rec && rec.stage === "install-failed");
	if (installFails.length >= 3) {
		const reasons = [...new Set(installFails.map((rec) => String(rec.reason || "unknown").split(":")[0]))].sort();
		const lastAt = installFails.reduce((max, rec) => Math.max(max, Number(rec.at) || 0), 0);
		out.push({
			kind: "plugin-error",
			at: lastAt,
			model: "",
			reason: "install-failed",
			signature: errorSignature(reasons.join(",")),
			severity: "warn",
			detail: clipText("采集包装安装失败 " + installFails.length + " 次（" + reasons.join(" / ") + "），可能出现整段对话没有写入历史")
		});
	}
	for (const [key, list] of drops) {
		const hit = firstCluster(list);
		if (!hit) continue;
		const [model, reason] = key.split("|");
		out.push({
			kind: "missing-usage",
			at: Number(hit.latest.at) || 0,
			model,
			reason: "missing",
			signature: reason,
			severity: "warn",
			detail: clipText((model || "未知模型") + " 连续 2 轮没有取到用量，这些对话未写入历史")
		});
	}
	for (const [key, list] of rejects) {
		const hit = firstCluster(list);
		if (!hit) continue;
		const [model, status, marker] = key.split("|");
		out.push({
			kind: "missing-usage",
			at: Number(hit.latest.at) || 0,
			model,
			reason: "api-error",
			signature: status ? "http-" + status : marker,
			severity: "warn",
			detail: clipText((model || "未知模型") + " 连续 2 轮上游返回错误" + (status ? "（HTTP " + status + "）" : "") + "，这些轮次没有模型内容、未计入历史")
		});
	}
	return out;
}
/** 扫控制台环形缓冲：只收「本扩展功能真的报错」的条目 */
function scanConsoleHealth(entries = listConsoleEntries()) {
	const out = [];
	for (const item of entries) {
		if (!item) continue;
		if (item.level !== "error" && item.level !== "uncaught") continue;
		const classified = classifyErrorText(item.text);
		if (classified.severity !== "major") continue;
		out.push({
			kind: "plugin-error",
			at: item.at || 0,
			reason: "console",
			signature: classified.signature || void 0,
			severity: "warn",
			detail: clipText("功能报错（" + classified.label + "）：" + (item.text || ""))
		});
	}
	return out;
}
/**
* 探针聚簇的展示后缀：用途 + 发起方 + 上下文规模。
* 同一 purposeLabel（例如「结构化输出」）可能来自不同发起方、不同上下文规模，
* 只写用途会让并列的多条提示长得一模一样，用户无法分辨指的是哪一类请求。
*/
function tapClusterLabel(tap) {
	const parts = [];
	const purpose = String(tap?.purposeLabel || "") || "未归类";
	if (!(String(tap?.requestType || "") === "quiet" && purpose.includes("静默请求"))) parts.push(purpose);
	const actor = String(tap?.actorLabel || "");
	if (actor) parts.push(actor);
	const msgs = Number(tap?.messageCount) || 0;
	if (msgs > 0) parts.push(msgs + " 条消息");
	return parts.join(" · ");
}
/**
* 扫请求探针：orphan（发出去但一直没被历史收尾）且达到可信门槛的记录。
* 普通请求与后台静默请求分开措辞（都算真实用量遗漏）；同一归因取最近一个
* 30 分钟窗口的真实条数，并用该窗口最后一条作定位锚点。
*/
function scanTapHealth(taps = []) {
	const out = [];
	if (!Array.isArray(taps)) return out;
	const groups = /* @__PURE__ */ new Map();
	for (const tap of taps) {
		if (!tap || tap.state !== "orphan") continue;
		if (String(tap.endpoint || "") !== "chat") continue;
		if (String(tap.settledBy || "") === "too-short") continue;
		if (String(tap.settledBy || "") === "legacy") continue;
		const durationMs = Number(tap.durationMs) || 0;
		if (durationMs > 0 && durationMs < 500) continue;
		const messageCount = Number(tap.messageCount) || 0;
		const promptChars = Number(tap.promptChars) || 0;
		if (messageCount < 3 || promptChars < 400) continue;
		const status = Number(tap.status) || 0;
		if (status && (status < 200 || status >= 300)) continue;
		const usage = tap.usage;
		if (!usage || typeof usage !== "object") continue;
		const key = String(tap.purposeKey || "") + "|" + String(tap.actorLabel || "");
		const list = groups.get(key) || [];
		list.push(tap);
		groups.set(key, list);
	}
	for (const [key, list] of groups) {
		const sorted = list.slice().sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0));
		let clusterStart = 0;
		let latestCluster = null;
		for (let i = 0; i < sorted.length; i += 1) {
			while (i - clusterStart + 1 > 1 && (Number(sorted[i].at) || 0) - (Number(sorted[clusterStart].at) || 0) > 18e5) clusterStart += 1;
			const count = i - clusterStart + 1;
			if (count >= 2) latestCluster = {
				latest: sorted[i],
				count
			};
		}
		if (!latestCluster) continue;
		const { latest, count } = latestCluster;
		const quiet = String(latest.requestType || "") === "quiet";
		out.push({
			kind: "missing-usage",
			at: Number(latest.at) || 0,
			model: stripModelTag(String(latest.model || "")),
			reason: quiet ? "quiet-missing" : "missing",
			signature: "tap:" + key,
			severity: "warn",
			tapId: String(latest.id || "") || void 0,
			detail: clipText(quiet ? "有 " + count + " 次后台静默请求未入账（" + tapClusterLabel(latest) + "）" : "有 " + count + " 次疑似正常对话的请求没有被记进历史（" + tapClusterLabel(latest) + "）")
		});
	}
	return out;
}
/** 合并 + 按类型/归因/时间去重 + 汇总 */
function buildHealthReport(input = {}) {
	const limit = Math.max(1, input.limit || 40);
	const now = typeof input.now === "number" ? input.now : Date.now();
	let items = [];
	try {
		const stages = input.stages || listCaptureStages();
		items = items.concat(scanHistoryHealth(input.history || [], 30, now)).concat(scanCaptureHealth(stages)).concat(scanTapHealth(input.taps || [])).concat(scanConsoleHealth(input.consoleEntries || listConsoleEntries()));
		items = items.filter((sig) => sig.kind !== "missing-usage" || (Number(sig.at) || 0) >= now - 864e5);
	} catch {
		items = [];
	}
	const sorted = items.slice().sort((a, b) => a.at - b.at);
	const kept = [];
	for (const sig of sorted) {
		const key = healthSignalKey(sig);
		if (!kept.find((k) => healthSignalKey(k) === key && Math.abs(k.at - sig.at) < 9e4)) kept.push(sig);
	}
	const ignoredSet = new Set(input.ignored || []);
	const visible = ignoredSet.size ? kept.filter((sig) => !ignoredSet.has(healthSignalKey(sig))) : kept;
	visible.sort((a, b) => {
		const orderA = HEALTH_KIND_ORDER.indexOf(a.kind);
		const orderB = HEALTH_KIND_ORDER.indexOf(b.kind);
		if (orderA !== orderB) return orderA - orderB;
		return b.at - a.at;
	});
	const counts = {
		"zero-usage": 0,
		"estimated-usage": 0,
		"missing-usage": 0,
		"rate-anomaly": 0,
		"meta-missing": 0,
		"plugin-error": 0
	};
	for (const sig of visible) if (counts[sig.kind] != null) counts[sig.kind] += Math.max(1, Number(sig.count) || 1);
	const shown = visible.slice(0, limit);
	const warnCount = visible.filter((sig) => sig.severity !== "info").length;
	return {
		total: visible.length,
		counts,
		items: shown,
		shouldShow: visible.length > 0,
		infoOnly: visible.length > 0 && warnCount === 0
	};
}
/** 一句话摘要（标题行用） */
function healthSummaryText(report) {
	const parts = [];
	for (const kind of HEALTH_KIND_ORDER) {
		const n = report.counts[kind] || 0;
		if (n > 0) parts.push(healthKindText(kind) + " " + n + " 次");
	}
	return parts.join(" · ");
}
//#endregion
//#region src/ui/history-health-bar.ts
/**
* 历史记录页顶部的运行健康提示条
*
* 只在真的出问题时出现：用量为 0、用量没取到导致没进历史、速率离谱、
* 元信息缺失、重要功能报错；另外有一类「本地估算补记」的轻提示（黄色）。
* 目的是把「用户感觉不对」变成「一键把诊断材料交给开发者」。
*
* 提示条本身不决定「要不要提示」：
* - 总开关（问题反馈 / 请求日志 页）关掉后整条不再出现；
* - 点「忽略」把当前这批问题按指纹记下来（services/health-prefs，逐条指纹、7 天过期），
*   同类问题以后不再弹，换成别的问题仍会提示；
* - 每条明细还能单独「上传这一条」，上传内容会指名道姓指向那条记录；
*   上传成功（HTTP 200）后这几条会按 one 口径落盘并立即从提示条里消失，
*   否则用户会以为「明明传上去了提示还在」。
*/
/** 明细最多列几条，再多就只看汇总 */
var DETAIL_LIMIT = 3;
/** 当前渲染出来的报告：点「忽略」时按它的指纹落盘 */
var currentReport = null;
/** 最近一次渲染用的历史：上传成功后要按同一份数据重算提示条 */
var lastHistory = [];
function esc(text) {
	return String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function timeText(at) {
	try {
		const d = new Date(at || 0);
		if (!at) return "";
		const pad = (n) => String(n).padStart(2, "0");
		return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
	} catch {
		return "";
	}
}
function severityOf(sig) {
	return sig.severity === "info" ? "info" : "warn";
}
function headTitle(report) {
	if (report.infoOnly) return `最近有 ${report.counts["estimated-usage"] || report.total} 次记录是本地估算补记`;
	return `最近有 ${report.total} 次对话记录异常`;
}
function healthBarHTML(report) {
	const items = report.items.slice(0, DETAIL_LIMIT);
	const more = report.total > items.length ? `<div class="aus-health-more">还有 ${report.total - items.length} 条未列出</div>` : "";
	const list = items.map((sig) => {
		const t = timeText(sig.at);
		const key = healthSignalKey(sig);
		return `<div class="aus-health-item is-${severityOf(sig)}" data-health-key="${esc(key)}"><span class="aus-health-dot"></span><span class="aus-health-item-text">${esc(sig.detail)}</span>` + (t ? `<span class="aus-health-item-time">${esc(t)}</span>` : "") + `<button type="button" class="aus-health-item-up" data-health-action="upload" data-health-key="${esc(key)}" title="上传这一条的诊断材料">上传这一条</button></div>`;
	}).join("");
	const tip = report.infoOnly ? "这些记录是上游没有返回用量、由本地估算补记的，只作提示；上传成功后会从提示条消失。" : "「上传反馈日志」会把下面每条异常逐条点名一起上传，上传成功的条目会立即从提示条消失；「上传这一条」只指认它自己（密钥会自动打码）。";
	const ignoreText = report.infoOnly ? "不再提示" : "忽略";
	return `
    <div class="aus-health${report.infoOnly ? " is-info-only" : ""}" role="status">
      <div class="aus-health-head">
        <span class="aus-health-title">${esc(headTitle(report))}</span>
        <span class="aus-health-summary">${esc(healthSummaryText(report))}</span>
      </div>
      <div class="aus-health-body">
        <div class="aus-health-list">${list}${more}</div>
        <div class="aus-health-tip">${esc(tip)}</div>
      </div>
      <div class="aus-health-actions">
        <button type="button" class="aus-health-btn is-primary" data-health-action="upload" title="逐条点名本次列出的 ${report.items.length} 条异常，一起上传">上传反馈日志</button>
        <button type="button" class="aus-health-btn" data-health-action="ignore" title="这些提示 7 天内不再出现">${esc(ignoreText)}</button>
        <button type="button" class="aus-health-close" data-health-action="ignore" aria-label="忽略">${icon("close", 14)}</button>
      </div>
    </div>`;
}
/**
* 上传成功后的收尾：把交出去的条目按 one 口径落盘（7 天后若再犯仍会提示），
* 然后立刻按同一份历史重算提示条——已经报给开发者的问题不该继续挂着。
*/
function dropUploaded(host, keys) {
	const list = (Array.isArray(keys) ? keys : []).filter(Boolean);
	if (list.length) try {
		addIgnoredHealthKeys(list, Date.now(), "one");
	} catch {}
	currentReport = null;
	renderHistoryHealthBar(host, { history: lastHistory });
}
function hide(host) {
	host.innerHTML = "";
	host.style.display = "none";
}
function signalOf(key) {
	const items = currentReport?.items || [];
	for (let i = 0; i < items.length; i += 1) if (healthSignalKey(items[i]) === key) return {
		signal: items[i],
		index: i
	};
	return null;
}
function bind(host) {
	host.addEventListener("click", (event) => {
		const btn = event.target?.closest?.("[data-health-action]");
		if (!btn) return;
		const action = btn.getAttribute("data-health-action");
		const key = btn.getAttribute("data-health-key") || "";
		if (action === "upload") {
			if (key) {
				const hit = signalOf(key);
				openLogUploadDialog({
					appVersion: APP_VERSION,
					targets: hit ? [healthTargetOf(hit.signal)] : [],
					onUploaded: (keys) => dropUploaded(host, keys)
				});
				return;
			}
			const targets = (currentReport?.items || []).map(healthTargetOf);
			openLogUploadDialog({
				appVersion: APP_VERSION,
				targets,
				onUploaded: (keys) => dropUploaded(host, keys)
			});
			return;
		}
		if (action === "ignore") {
			try {
				addIgnoredHealthKeys((currentReport?.items || []).map(healthSignalKey));
			} catch {}
			currentReport = null;
			renderHistoryHealthBar(host);
		}
	});
}
/**
* 渲染提示条（容器由历史页提供；没有异常、总开关关闭、问题已被忽略时清空并隐藏）
* @param input.history 历史记录（取最近若干条判断用量与速率）
*/
function renderHistoryHealthBar(host, input) {
	if (!host) return;
	if (Array.isArray(input?.history)) lastHistory = input.history;
	if (!isHealthBarEnabled()) {
		currentReport = null;
		hide(host);
		return;
	}
	let report;
	try {
		report = buildHealthReport({
			history: input?.history || [],
			taps: listTapRecords(),
			ignored: readIgnoredHealthKeys()
		});
	} catch {
		currentReport = null;
		hide(host);
		return;
	}
	if (!report.shouldShow) {
		currentReport = null;
		hide(host);
		return;
	}
	currentReport = report;
	host.style.display = "block";
	host.innerHTML = healthBarHTML(report);
	if (!host.__ausHealthBound) {
		host.__ausHealthBound = true;
		bind(host);
	}
}
//#endregion
//#region src/ui/cold-read-warn.ts
/**
* 历史记录页顶部的「冷库读取失败」告警条
*
* 更早的记录只存在 IndexedDB 的单键 cold_history 里；这条读不出来时，
* 历史页 / 统计 / 导出的全量合并会退化成热区那 MAX_HISTORY 条，用户看到的
* 是「记录凭空少了一截」。所以失败必须说出来，并给一个能自证的重试入口，
* 绝不能在 catch 里静默吞掉。
*/
var COLD_WARN_HOST_ID = "aus-history-cold";
var COLD_WARN_RETRY_ID = "aus-history-cold-retry";
/**
* 告警条 HTML（纯函数，便于单测）
* @param failure 读取失败信息；为空表示当前没有失败，返回空串
* @param maxHistory 热区上限，用来说明「现在只剩多少条」
*/
function coldReadWarnHTML(failure, maxHistory) {
	if (!failure) return "";
	const limit = Number.isFinite(maxHistory) && maxHistory > 0 ? Math.floor(maxHistory) : 0;
	const detail = String(failure.message ?? "").trim();
	return `<div class="aus-cold-warn" role="alert"><div class="aus-cold-warn-text"><span class="aus-cold-warn-title">更早的历史记录没能读出来</span><span class="aus-cold-warn-desc">浏览器存储（IndexedDB）读取失败，${limit > 0 ? `这里只显示最近 ${limit} 条` : "这里只显示热区的部分记录"}；更早的记录没有被删除，重试即可再读。</span>` + (detail ? `<span class="aus-cold-warn-detail" title="${esc$3(detail)}">失败原因：${esc$3(detail)}</span>` : "") + `</div><button type="button" class="aus-cold-warn-retry" id="${COLD_WARN_RETRY_ID}">${icon("refresh", 14)}<span>重试</span></button></div>`;
}
//#endregion
//#region src/ui/history-badge.ts
var NORMAL = {
	kind: "normal",
	text: "对话",
	background: "var(--ds-card-inner)",
	color: "var(--ds-text-3)"
};
function historyBadgeOf(entry) {
	const interrupted = entry?.interrupted;
	if (interrupted === "user") return {
		kind: "interrupted-user",
		text: "中断",
		background: "var(--ds-yellow-bg)",
		color: "var(--ds-yellow)"
	};
	if (interrupted === "upstream") return {
		kind: "interrupted-upstream",
		text: "中断",
		background: "var(--ds-red-bg)",
		color: "var(--ds-red)"
	};
	if (String(entry?.usageSource || "") === "estimated") return {
		kind: "estimated",
		text: "估算",
		background: "var(--ds-yellow-bg)",
		color: "var(--ds-yellow)"
	};
	if (String(entry?.origin || "") === "agent") return {
		kind: "agent",
		text: "Agent",
		background: "var(--ds-green-bg)",
		color: "var(--ds-green)"
	};
	return { ...NORMAL };
}
/**
* 状态角标是否要渲染。
*
* 「对话」是默认态，本身不传递信息；一旦这一条已经用来源角标说明了「是扩展 / 脚本发出的」，
* 再并排一枚「对话」只会占位。中断 / 估算 / Agent 这类带信息量的照常显示。
*/
function shouldShowStateBadge(badge, hasSourceBadge) {
	if (!badge) return false;
	if (hasSourceBadge && badge.kind === "normal") return false;
	return true;
}
//#endregion
//#region src/ui/source-badge.ts
function sourceBadgeOf(entry) {
	const kind = String(entry?.requestOrigin?.kind || "");
	const label = String(entry?.requestOrigin?.label || "").trim();
	if (kind === "extension") return {
		text: "扩展",
		title: label ? "由扩展「" + label + "」发起（按调用栈定位）" : "由第三方扩展发起",
		background: "var(--ds-blue-bg)",
		color: "var(--ds-blue)"
	};
	if (kind === "script") return {
		text: "脚本",
		title: "由酒馆助手的 iframe 脚本发起：脚本跑在 srcdoc / blob 里，栈帧定位不到具体脚本文件",
		background: "var(--ds-purple-bg)",
		color: "var(--ds-purple)"
	};
	return null;
}
/** 详情里的「请求来源」文案 */
function originTextOf(entry) {
	const kind = String(entry?.requestOrigin?.kind || "");
	const label = String(entry?.requestOrigin?.label || "").trim();
	if (kind === "extension") return label ? "扩展 · " + label : "扩展";
	if (kind === "script") return "脚本 · " + (label || "iframe 脚本");
	if (kind === "tavern") return "酒馆主界面";
	return "未识别";
}
//#endregion
//#region src/ui/rate-text.ts
/** 有效速率（>0 的整数），没有则 0 */
function rateValueOf(entry) {
	const value = Number(entry?.tokenRate);
	if (!Number.isFinite(value) || value <= 0) return 0;
	return Math.round(value);
}
/** 这个速率是不是估算出来的 */
function isEstimatedRate(entry) {
	if (!rateValueOf(entry)) return false;
	return entry?.rateEstimated === "prefill" || entry?.rateEstimated === "duration";
}
/**
* 速率的展示文本。
* @param fallback 没有速率时显示什么（列表用「未测速」，详情非流式用「非流式」）
*/
function rateText(entry, fallback = "未测速") {
	const value = rateValueOf(entry);
	if (!value) return fallback;
	return isEstimatedRate(entry) ? "≈" + value + " t/s" : value + " t/s";
}
/** 速率的悬浮说明：空字符串表示不需要 title */
function rateTitle(entry) {
	if (!rateValueOf(entry)) {
		if (entry?.streamed === false) return "非流式请求没有可测的首字时间，若连耗时都缺失就无法估算";
		return "本轮没有测到输出速率";
	}
	if (!isEstimatedRate(entry)) return "实测速率：输出 Token ÷ 生成窗口（总耗时 − 首字延迟）";
	if (entry?.rateEstimated === "prefill") return "估算速率（旧版本口径）：已按同模型典型首字延迟扣除输入处理时间后计算";
	return "估算速率：输出 Token（含思维链）÷（总耗时 − 首字延迟）；拿不到可信首字时按总耗时计算，分母含排队与输入处理，只能当下限";
}
/** 历史详情里的小标签文本（估算时返回「估算」，否则空串） */
function rateBadgeText(entry) {
	return isEstimatedRate(entry) ? "估算" : "";
}
//#endregion
//#region src/ui/help-view.ts
/** 完整使用文档（线上文档站）与隐私条款锚点，全站单一定义。 */
var HELP_DOC_URL = "https://janmk1453.github.io/Api-Usage/";
var HELP_PRIVACY_URL = "https://janmk1453.github.io/Api-Usage/#privacy";
function guideCard(iconName, title, steps) {
	return `<section class="ds-card aus-help-card">
      <div class="aus-help-card-head"><span class="aus-help-card-icon">${icon(iconName, 16)}</span><span class="aus-help-card-title">${title}</span></div>
      <ol class="aus-help-steps">${steps.map((text) => `<li>${text}</li>`).join("")}</ol>
    </section>`;
}
function legalList(items) {
	return `<ul class="aus-help-legal-list">${items.map((text) => `<li>${text}</li>`).join("")}</ul>`;
}
var PRIVACY_ITEMS = [
	"扩展在酒馆里只能读到密钥条目的<strong>编号、备注与掩码末三位</strong>，仅用于区分请求来源，不会读取、保存或上传完整密钥。",
	"你保存在酒馆里的密钥是安全的，扩展无法获取真实密钥。",
	"你主动填入扩展的<strong>校准密钥</strong>是真实可用的密钥，只用于查询该钱包对应厂商的余额或套餐额度（DeepSeek、Moonshot/Kimi、硅基流动、OpenRouter、阶跃星辰、Novita、智谱 GLM、MiniMax，以及你自填的 new-api 中转），不会额外扣费或消耗。",
	"校准密钥经 XOR 混淆后存放在 SillyTavern，<strong>不进入历史记录、统计、日志、导入导出与 WebDAV</strong>。",
	"查询由浏览器直连厂商接口，不经过第三方代理；未开放跨域（CORS）的厂商会直接失败并提示，扩展不会绕过该限制。",
	"XOR 不是安全加密，请使用权限受限的密钥并自行评估风险。",
	"<strong>请求日志</strong>只存在本机浏览器：只保留最近一轮请求的标头、正文与响应，标头里的密钥会打码，正文里有这一轮的聊天与提示词，可随时在日志页清空，不进历史、统计、导出与云同步。",
	"<strong>详情原文</strong>也只存在本机浏览器：历史记录最近 5 条的完整请求体、打码后的请求头与响应原文，为展开查看而单独存在浏览器 IndexedDB 里，超出 5 条自动删除；不进导入导出、云同步与任何上传，卸载扩展会一并清除。",
	"<strong>公告</strong>：打开面板与进入「关于」页时可能向 GitHub 拉取一份公告文本（静态 JSON，走与检查更新相同的多源镜像），只读取公告内容，不携带任何本地数据；拉不到就静默跳过，不影响其他功能。",
	"<strong>上传反馈</strong>只有你点「同意并上传」才发出：请求正文（含聊天与提示词）、最近报错、设置与环境摘要、对话名与角色名会发到弹窗里显示的地址（默认是本项目自建接收端，可改成你自己的），能识别的密钥会抹成 *** 但不能保证抹净，上传后由接收方保存、无法撤回。",
	"本扩展完整代码公开（MITNC-1.0 许可证，源可用许可），可自行审查。"
];
var DISCLAIMER_ITEMS = [
	"「价格同步」用到 <a href=\"https://models.dev\" target=\"_blank\" rel=\"noreferrer\">models.dev</a> 的数据，其中若出现商业化中转站，扩展不负责也不推荐；数据量太大难以完全筛净，与 models.dev 及任何中转站都没有商业往来，坚定反对商业化。",
	"「套餐额度」中的本地估算基于本扩展记录推算，不含其他设备或其他客户端的消耗，可能与实际有偏差，<strong>仅供展示参考，不参与计费、导出与云同步，不能作为账单依据</strong>；对没有公开接口或未开放跨域的厂商（Claude Code、Codex、OpenCode、GitHub Copilot、Cursor、讯飞星辰等）不提供自动查询，也不会绕过限制。",
	"界面中的厂商图标与名称商标归各自所有者，仅用于标识接入来源，不构成任何关联、合作或背书；图标数据内联自 simple-icons（CC0 发布）。",
	"会尽可能维护扩展的安全与隐私性，但不对因酒馆或本扩展的安全漏洞及间接原因导致的密钥泄露与损失负责。",
	"「上传反馈」的内容请自行核对：请求正文与脚本报错可能含聊天内容或其他敏感信息，脱敏只能尽力而为，上传后的保存与删除由接收方决定，扩展不对主动上传导致的信息暴露负责。"
];
var GUIDES = [
	[
		"brand",
		"开始使用",
		[
			"在酒馆左下角打开魔法棒菜单，点「API用量统计」进入扩展面板。",
			"之后正常对话即可，扩展会自动记录每次请求。",
			"桌面用左侧栏切换页面，手机用底部标签栏切换。"
		]
	],
	[
		"overview",
		"用量概览",
		[
			"顶部两张卡是充值余额与累计消费，余额旁的下拉可切换其它钱包。",
			"8 个数据块、Token 热力图与按对话统计都按全部历史汇总。",
			"「按对话统计」点表头可排序，右上角「管理对话」可隐藏不常看的对话。"
		]
	],
	[
		"stats",
		"用量统计",
		[
			"用时间、模型、对话、接入类型、API 密钥五个胶囊筛选，模型可多选。",
			"三块总量、四个小块、模型汇总表与全部图表都跟随筛选。",
			"图表里可自选 Y 指标与 X 维度，Y 下拉底部可切自动 / 柱状 / 曲线 / 面积；每张图右上角有全屏按钮，手机上点一下直接横屏，底部的视窗滑块照常拖。",
			"筛选结果会记住，点「重置筛选」可回到默认范围。"
		]
	],
	[
		"history",
		"历史记录",
		[
			"列表按时间倒序，每页 30 条，可按模型、对话、接入类型与 API 密钥筛选。",
			"点「详情」查看单条数据：请求参数、完整响应、Raw 用量与消息内容；最近 5 条是完整请求体与响应原文，按 JSON 树展开收起，抽屉窄可点右上「加宽」。",
			"先对较早一条点「旧」、再对较晚一条点「新」，可对比两条消息的差异。",
			"详情窗口在电脑端从右侧打开，手机端从屏幕下方弹出。"
		]
	],
	[
		"forecast",
		"趋势预测",
		[
			"选好对话、计价模型与视界（预测未来几轮），页面给出下一轮预测、余额可撑轮数与三张趋势图。",
			"对话内出现上下文压缩时，打开「压缩情景」可看压缩后的锯齿预测。",
			"页面下方是模型效率表与对话健康评分。",
			"工具栏「管理对话」可决定本页对话胶囊里显示哪些对话。"
		]
	],
	[
		"wallet",
		"钱包",
		[
			"扩展按接入链接自动创建钱包，DeepSeek 官方钱包始终保留。",
			"展开钱包可改名称、余额、模型价格与峰谷规则。",
			"勾选「自动校准」并填好该钱包的校准密钥后，会按设置里的间隔自动查余额。",
			"点忽略后钱包进入「已忽略接入」，不参与合计，可在页面底部恢复显示。"
		]
	],
	[
		"settings",
		"设置与数据",
		[
			"颜色模式、移动端兼容 UI、历史显示范围与匿名统计都在设置页顶部；「数字单位缩写」默认关闭，打开后数字按 K / M / B 显示，小于一万仍是完整数字，图表坐标轴不受影响。",
			"「对话展示」「模型展示」分别管理对话与模型的显示；「按范围删除记录」可按日期、模型、对话删除。",
			"WebDAV 云同步可跨设备同步记录与钱包；「存储占用」里能清理旧版迁移备份。",
			"峰谷规则与「额外空闲日期」决定费用计算，默认按 DeepSeek 官方规则。"
		]
	],
	[
		"menu",
		"对话展示管理",
		[
			"从概览「按对话统计」右上角、趋势预测工具栏或设置页「对话展示」进入，返回时回到进入前的页面。",
			"「表格展示」模式管概览统计表里显示哪些对话。",
			"「下拉选项」模式管统计页、历史页、趋势预测页「对话」下拉里的选项。",
			"支持搜索、全部显示、全部隐藏；轮数 ≤ 5 的对话默认收起（聊天涨过 5 轮会自动恢复，也能单独打开），只影响显示，不删除任何数据。"
		]
	],
	[
		"stats",
		"模型展示管理",
		[
			"从统计页「模型汇总」右上角或设置页「模型展示」进入，返回时回到进入前的页面。",
			"「表格展示」模式管「模型汇总」表里显示哪些模型。",
			"「下拉选项」模式管统计页、历史页、趋势预测页「模型」下拉里的选项。",
			"支持搜索、全部显示、全部隐藏；只影响显示，不改变统计与预测口径。"
		]
	]
];
/** 使用说明页整页 HTML（内容全部静态，交互由 style.css 与原生链接承担）。 */
function helpViewHTML() {
	const guides = GUIDES.map(([iconName, title, steps]) => guideCard(iconName, title, steps)).join("");
	return `
    <div id="aus-help-body">
      <a class="aus-help-hero" href="${HELP_DOC_URL}" target="_blank" rel="noreferrer">
        <span class="aus-help-hero-icon">${icon("help", 20)}</span>
        <span class="aus-help-hero-main">
          <span class="aus-help-hero-title">完整使用文档</span>
          <span class="aus-help-hero-desc">逐页说明筛选、钱包与定价、云同步和常见问题</span>
        </span>
        <span class="aus-help-hero-arrow">${icon("chevron-right", 16)}</span>
      </a>

      <div class="ds-card" id="aus-help-legal">
        <p class="aus-help-legal-notice">安装、启用或使用本扩展，即视为您已阅读、理解并同意本声明的全部内容。如不同意，请立即停止使用并卸载本扩展。</p>
        <section class="aus-help-legal-block" data-kind="privacy">
          <div class="aus-help-legal-head">
            <span class="aus-help-legal-dot"></span>
            <span class="aus-help-legal-title">隐私声明</span>
            <a class="aus-help-legal-link" href="${HELP_PRIVACY_URL}" target="_blank" rel="noreferrer">完整版${icon("chevron-right", 12)}</a>
          </div>
          ${legalList(PRIVACY_ITEMS)}
        </section>
        <section class="aus-help-legal-block" data-kind="disclaimer">
          <div class="aus-help-legal-head">
            <span class="aus-help-legal-dot"></span>
            <span class="aus-help-legal-title">免责声明</span>
            <a class="aus-help-legal-link" href="${HELP_PRIVACY_URL}" target="_blank" rel="noreferrer">完整版${icon("chevron-right", 12)}</a>
          </div>
          ${legalList(DISCLAIMER_ITEMS)}
        </section>
      </div>

      <div id="aus-help-guides">${guides}</div>

      <div class="ds-card" id="aus-help-foot">
        <div class="aus-help-foot-sec">
          <div class="aus-help-foot-title">模型兼容</div>
          <div class="aus-help-foot-text">完全兼容 DeepSeek 官方 API；其它厂商与渠道尽量兼容，部分模型可能没有缓存命中。数据异常时请携带完整请求与响应反馈。</div>
        </div>
        <div class="aus-help-foot-sec">
          <div class="aus-help-foot-title">关于</div>
          <div class="aus-help-foot-text">由原脚本 <a href="https://github.com/janmk1453/deepseek-tavern-script" target="_blank" rel="noreferrer">deepseek-tavern-script</a> 迁移重构 · <span style="color:var(--ds-text);">@janmk</span> · 仓库 <a href="https://github.com/janmk1453/Api-Usage" target="_blank" rel="noreferrer">janmk1453/Api-Usage</a></div>
        </div>
      </div>
    </div>`;
}
//#endregion
//#region src/ui/chart-picker.ts
var ESCAPE = {
	"&": "&amp;",
	"\"": "&quot;",
	"<": "&lt;",
	">": "&gt;"
};
var escText = (value) => String(value).replace(/[&"<>]/g, (ch) => ESCAPE[ch] || ch);
/** 单枚轴设置胶囊；箭头只在真有下拉时出现（箭头永远是最后一个 svg，pill.ts 旋转它） */
function chartPillHTML(pill) {
	const hasDrop = pill.dropdown !== false;
	return `<button type="button" class="aus-chart-pill" id="${escText(pill.btnId)}" data-axis-key="${escText(pill.key)}"><span class="aus-chart-pill-key">${escText(pill.key)}</span><span class="aus-chart-pill-val" id="${escText(pill.labelId)}">${escText(pill.label)}</span>` + (hasDrop ? icon("chevron-down", 14) : "") + "</button>";
}
/** 下拉浮层；data-axis 决定从胶囊左端（Y）还是右端（X）展开 */
function chartDropdownHTML(pill) {
	const axis = pill.key === "X" ? "x" : "y";
	return `<div class="aus-chart-dropdown" id="${escText(pill.dropId)}" data-axis="${axis}" style="display:none;"></div>`;
}
/** 右上角设置区：胶囊并排 + 各自的绝对定位下拉（同一个 relative 容器里，位置随胶囊走） */
function chartAxisPickerHTML(pills) {
	return `<div class="aus-chart-picker">${pills.map(chartPillHTML).join("")}${pills.filter((pill) => pill.dropdown !== false).map(chartDropdownHTML).join("")}</div>`;
}
/** 统计页图表卡片：标题行 + 图表容器 */
function chartCardHTML(spec) {
	const pills = spec.pills && spec.pills.length ? chartAxisPickerHTML(spec.pills) : "";
	const cardId = spec.cardId ? ` id="${escText(spec.cardId)}"` : "";
	const height = spec.height ?? 220;
	const expand = spec.expandable === false ? "" : `<button type="button" class="aus-chart-expand" ${CHART_FS_BUTTON_ATTR}="${escText(spec.chartId)}" title="全屏展示" aria-label="全屏展示">${icon("maximize", 14)}</button>`;
	const tools = pills || expand ? `<div class="aus-chart-card-tools">${pills}${expand}</div>` : "";
	return `<div class="ds-card aus-chart-card"${cardId}><div class="aus-chart-card-head"><span class="aus-chart-card-title">${escText(spec.title)}</span>` + tools + `</div><div id="${escText(spec.chartId)}" style="height:${height}px;"></div></div>`;
}
//#endregion
//#region src/ui/back-debug.ts
/**
* 返回键诊断日志（临时排查用）。
*
* 为什么要有这个文件：安卓返回键在真机上「从二级页返回后再按一次就退出酒馆」的现象
* 没法在桌面无头浏览器里复现（`input keyevent`/`input swipe` 的手势序列与真手指不同），
* 只能把扩展内部的关键事件现场记下来，事后再读。
*
* 记录方式（两条互相独立、互为兜底）：
*   1. `localStorage[aus_back_debug_v1]`：环形缓冲最多 {@link BACK_DEBUG_MAX} 条，
*      页面被卸载/重载后依然能读到（同源持久化）；
*   2. `console.log('[aus-back]', json)`：可用 DevTools / chrome://inspect 实时观察。
*
* 读取方式：`window.__ausBackDebug.dump()` 取全部记录，`clear()` 清空。
* 关闭记录：`localStorage.setItem('aus_back_debug_off', '1')`，刷新后不再写。
*
* 本模块只做记录，不参与任何业务判断；所有操作都包在 try/catch 里，出错绝不外溢。
*/
var BACK_DEBUG_KEY = "aus_back_debug_v1";
var BACK_DEBUG_OFF_KEY = "aus_back_debug_off";
var ring = [];
var loaded = false;
var installed$2 = false;
var flushTimer = null;
var bootTs = Date.now();
function storage$1() {
	try {
		return typeof localStorage !== "undefined" ? localStorage : null;
	} catch {
		return null;
	}
}
function pad(n, w = 2) {
	return String(n).padStart(w, "0");
}
function stamp() {
	const d = /* @__PURE__ */ new Date();
	return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()) + "." + pad(d.getMilliseconds(), 3);
}
function shortState(state) {
	if (state === null || state === void 0) return null;
	try {
		const text = JSON.stringify(state);
		if (typeof text !== "string") return null;
		return text.length > 160 ? text.slice(0, 160) + "…" : text;
	} catch {
		return null;
	}
}
/** 首次调用时把上次会话残留的日志读回环形缓冲（页面重载不丢） */
function loadOnce() {
	if (loaded) return;
	loaded = true;
	const ls = storage$1();
	if (!ls) return;
	try {
		const raw = ls.getItem(BACK_DEBUG_KEY);
		const arr = raw ? JSON.parse(raw) : null;
		if (Array.isArray(arr)) ring = arr.slice(-300);
	} catch {
		ring = [];
	}
}
function flushNow() {
	flushTimer = null;
	const ls = storage$1();
	if (!ls) return;
	try {
		ls.setItem(BACK_DEBUG_KEY, JSON.stringify(ring));
	} catch {}
}
function scheduleFlush() {
	if (flushTimer) return;
	try {
		flushTimer = setTimeout(flushNow, 120);
	} catch {
		flushTimer = null;
	}
}
function debugDisabled() {
	const ls = storage$1();
	if (!ls) return false;
	try {
		return ls.getItem(BACK_DEBUG_OFF_KEY) === "1";
	} catch {
		return false;
	}
}
function snapshot() {
	const out = {};
	try {
		if (typeof history !== "undefined") {
			out.len = history.length;
			out.st = shortState(history.state);
		}
	} catch {}
	try {
		const doc = typeof document !== "undefined" ? document : null;
		const panel = doc?.getElementById("aus-panel");
		if (panel) {
			out.panel = panel.style.display || "shown";
			const view = Array.from(panel.querySelectorAll("[data-view]")).find((el) => {
				try {
					return el.getClientRects().length > 0;
				} catch {
					return false;
				}
			})?.getAttribute("data-view");
			if (view) out.view = view;
		}
		if (doc) out.vis = doc.visibilityState;
	} catch {}
	try {
		out.iframe = typeof window !== "undefined" && window.parent !== window;
	} catch {
		out.iframe = null;
	}
	return out;
}
/** 记一条诊断日志（不出错、不阻塞） */
function backDebug(kind, extra) {
	try {
		if (debugDisabled()) return;
		loadOnce();
		const rec = {
			t: stamp(),
			ms: Date.now() - bootTs,
			k: kind,
			...snapshot(),
			...extra || {}
		};
		ring.push(rec);
		if (ring.length > 300) ring.splice(0, ring.length - 300);
		scheduleFlush();
		try {
			console.log("[aus-back]", JSON.stringify(rec));
		} catch {}
	} catch {}
}
/** 取全部记录（副本） */
function backDebugDump() {
	try {
		loadOnce();
		return ring.slice();
	} catch {
		return [];
	}
}
/** 清空记录（内存 + localStorage） */
function backDebugClear() {
	ring = [];
	loaded = true;
	flushNow();
	return "cleared";
}
/**
* 注册页面级监听并挂出读取入口。幂等；由 index.ts 在入口尽早调用，
* 保证面板还没打开时的返回事件也会被记上。
*/
function installBackDebug(target) {
	if (installed$2) return;
	installed$2 = true;
	loadOnce();
	const w = target || (typeof window !== "undefined" ? window : null);
	if (!w) return;
	try {
		w.__ausBackDebug = {
			dump: backDebugDump,
			clear: backDebugClear,
			log: backDebug,
			key: BACK_DEBUG_KEY
		};
	} catch {}
	try {
		w.addEventListener("popstate", (ev) => {
			backDebug("pop-raw", {
				evSt: shortState(ev?.state),
				evLen: w.history?.length
			});
		});
	} catch {}
	try {
		w.addEventListener("pagehide", () => backDebug("pagehide"));
	} catch {}
	try {
		w.addEventListener("pageshow", () => backDebug("pageshow"));
	} catch {}
	try {
		w.addEventListener("beforeunload", () => backDebug("beforeunload"));
	} catch {}
	try {
		w.addEventListener("unload", () => backDebug("unload"));
	} catch {}
	try {
		w.document?.addEventListener?.("visibilitychange", () => backDebug("visibility", { vis: w.document.visibilityState }));
	} catch {}
	backDebug("init", { href: String(w.location?.href || "") });
}
//#endregion
//#region src/ui/middle-ellipsis.ts
/** 按用户可见字形切分：优先 Intl.Segmenter（组合 emoji 不拆），否则退到码点。 */
function splitGraphemes(text) {
	try {
		const SegmenterCtor = Intl.Segmenter;
		if (typeof SegmenterCtor === "function") {
			const parts = [];
			const iter = new SegmenterCtor(void 0, { granularity: "grapheme" }).segment(text);
			for (const part of iter) parts.push(part.segment);
			if (parts.length && parts.join("") === text) return parts;
		}
	} catch {}
	return Array.from(text);
}
function middleEllipsis(text, maxWidth, measure, ellipsis = "…") {
	if (!text) return "";
	if (!Number.isFinite(maxWidth) || maxWidth <= 0) return "";
	if (measure(text) <= maxWidth) return text;
	const glyphs = splitGraphemes(text);
	const dotsWidth = measure(ellipsis);
	if (dotsWidth > maxWidth) return "";
	if (glyphs.length < 2) return ellipsis;
	const budget = maxWidth - dotsWidth;
	if (!(budget > 0)) return ellipsis;
	const headStr = (n) => glyphs.slice(0, n).join("");
	const tailStr = (n) => glyphs.slice(glyphs.length - n).join("");
	const maxCount = (fits) => {
		let lo = 0;
		let hi = glyphs.length;
		while (lo < hi) {
			const mid = Math.ceil((lo + hi) / 2);
			if (fits(mid)) lo = mid;
			else hi = mid - 1;
		}
		return lo;
	};
	let head = Math.min(maxCount((n) => measure(headStr(n)) <= budget / 2), glyphs.length - 1);
	let headWidth = measure(headStr(head));
	let tail = Math.min(maxCount((n) => headWidth + measure(tailStr(n)) <= budget), glyphs.length - head - 1);
	if ((head === 0 || tail === 0) && glyphs.length >= 2 && measure(headStr(1)) + measure(tailStr(1)) <= budget) {
		head = 1;
		headWidth = measure(headStr(1));
		tail = Math.min(maxCount((n) => headWidth + measure(tailStr(n)) <= budget), glyphs.length - head - 1);
	}
	let grew = true;
	while (grew) {
		grew = false;
		if (head + tail < glyphs.length - 1 && measure(headStr(head + 1)) + measure(tailStr(tail)) <= budget) {
			head++;
			headWidth = measure(headStr(head));
			grew = true;
		}
		if (head + tail < glyphs.length - 1 && headWidth + measure(tailStr(tail + 1)) <= budget) {
			tail++;
			grew = true;
		}
	}
	let shown = headStr(head) + ellipsis + tailStr(tail);
	let guard = 0;
	while (measure(shown) > maxWidth && (head > 0 || tail > 0) && guard < glyphs.length) {
		if (head >= tail) head--;
		else tail--;
		shown = headStr(head) + ellipsis + tailStr(tail);
		guard++;
	}
	return measure(shown) <= maxWidth ? shown : ellipsis;
}
//#endregion
//#region src/ui/history-card-model-fit.ts
/**
* 历史卡模型名的单行中间省略：
* - 模型名与时间是两个独立 flex 子项，时间 flex-shrink:0，始终占着自己的位置；
* - 模型名宽度不够时不再换行，而是按真实可用宽度截成「前段…后段」，保留名称首尾；
* - title 仍是完整模型名，悬停能看全。
*
* CSS 的 text-overflow 只能省略尾部，所以截断必须在这里按实际字宽计算。
*
* 性能：每次切到历史页都会重绘列表，若逐卡挂探针、改一次文本量一次 DOM 宽度，
* 每张卡都会让浏览器重新排版（30 张卡实测约 89 次 Layout，单次 rAF 卡住 190ms）。
* 因此改为「一次批量读布局 → Canvas measureText 算省略 → 批量写文本 → 统一复核溢出」，
* 只有 Canvas 不可用时才退回旧的 DOM 探针测量。
*/
var observedHost = null;
var hostObserver = null;
var pendingDoc = null;
var fitWindow = null;
var fitFrame = null;
var fitTimer = null;
var lastFitHost = null;
var lastFitWidth = -1;
/** 标题行里扣掉角标与时间后，模型名实际能用的宽度。只在批量只读阶段调用。 */
function availableModelWidth(row, model, win) {
	if (row.clientWidth <= 0) return 0;
	const rowStyle = win.getComputedStyle(row);
	if (rowStyle.display === "none" || rowStyle.visibility === "hidden") return 0;
	const padLeft = parseFloat(rowStyle.paddingLeft) || 0;
	const padRight = parseFloat(rowStyle.paddingRight) || 0;
	const gap = parseFloat(rowStyle.columnGap) || parseFloat(rowStyle.gap) || 0;
	let used = 0;
	let sideItems = 0;
	for (const child of Array.from(row.children)) {
		if (child === model) continue;
		const side = child;
		const style = win.getComputedStyle(side);
		if (style.display === "none" || style.visibility === "hidden") continue;
		const width = side.getBoundingClientRect().width;
		if (!(width > 0)) continue;
		used += width;
		sideItems++;
	}
	return row.clientWidth - padLeft - padRight - used - gap * sideItems;
}
/** Canvas 的 font 用标准简写：显式拼出字重 / 字号 / 字体族，避免把 line-height 塞进简写后解析失败。 */
function modelFont(style) {
	const parts = [];
	if (style.fontStyle && style.fontStyle !== "normal") parts.push(style.fontStyle);
	if (style.fontWeight) parts.push(style.fontWeight);
	if (style.fontSize) parts.push(style.fontSize);
	if (style.fontFamily) parts.push(style.fontFamily);
	return parts.join(" ") || "10px sans-serif";
}
function createMeasureContext(doc) {
	try {
		const canvas = doc.createElement("canvas");
		return typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
	} catch {
		return null;
	}
}
function applyCanvasFont(ctx, target) {
	ctx.font = target.font;
	try {
		ctx.letterSpacing = target.letterSpacing === "normal" ? "0px" : target.letterSpacing;
	} catch {}
	try {
		ctx.wordSpacing = target.wordSpacing === "normal" ? "0px" : target.wordSpacing;
	} catch {}
}
/** 拿不到 2D 上下文时的兜底：沿用探针测量，保功能不变。 */
function fitTargetsWithProbe(doc, targets) {
	for (const target of targets) {
		const { model, row, full, available } = target;
		const probe = doc.createElement("span");
		probe.setAttribute("aria-hidden", "true");
		probe.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden;white-space:nowrap;pointer-events:none;";
		row.appendChild(probe);
		try {
			const measure = (text) => {
				probe.textContent = text;
				return probe.getBoundingClientRect().width;
			};
			let budget = Math.max(0, available - 1);
			let shown = middleEllipsis(full, budget, measure);
			model.textContent = shown;
			for (let guard = 0; guard < 4 && model.scrollWidth > model.clientWidth; guard++) {
				budget = Math.max(0, budget - Math.max(1, model.scrollWidth - model.clientWidth));
				shown = middleEllipsis(full, budget, measure);
				model.textContent = shown;
			}
		} finally {
			try {
				probe.remove();
			} catch {
				try {
					row.removeChild(probe);
				} catch {}
			}
		}
	}
}
/** 重绘后、尺寸变化时调用：把所有历史卡的模型名按当前宽度重新拟合一次。 */
function fitHistoryCardModelNames(doc) {
	const win = doc.defaultView;
	if (!win) return;
	const host = doc.getElementById("aus-history");
	lastFitHost = host;
	lastFitWidth = host ? host.clientWidth : -1;
	let models;
	try {
		models = doc.querySelectorAll(".aus-history-card-model");
	} catch {
		return;
	}
	const ctx = createMeasureContext(doc);
	const targets = [];
	const emptyModels = [];
	for (const node of Array.from(models)) try {
		const model = node;
		const row = model.parentElement;
		if (!row || !model.isConnected) continue;
		const full = model.getAttribute("title") || "";
		if (!full) {
			if (model.textContent) emptyModels.push(model);
			continue;
		}
		const available = availableModelWidth(row, model, win);
		if (!(available > 0)) continue;
		const style = win.getComputedStyle(model);
		targets.push({
			model,
			row,
			full,
			available,
			budget: Math.max(0, available - 1),
			font: modelFont(style),
			letterSpacing: style.letterSpacing || "normal",
			wordSpacing: style.wordSpacing || "normal"
		});
	} catch {}
	for (const model of emptyModels) try {
		model.textContent = "";
	} catch {}
	if (!targets.length) return;
	if (!ctx) {
		fitTargetsWithProbe(doc, targets);
		return;
	}
	const widthCache = /* @__PURE__ */ new Map();
	const measureByStyle = /* @__PURE__ */ new Map();
	const measureFor = (target) => {
		const styleKey = target.font + "|" + target.letterSpacing + "|" + target.wordSpacing;
		let measure = measureByStyle.get(styleKey);
		if (!measure) {
			applyCanvasFont(ctx, target);
			measure = (text) => {
				const cacheKey = styleKey + "\0" + text;
				const hit = widthCache.get(cacheKey);
				if (hit !== void 0) return hit;
				const width = ctx.measureText(text).width;
				widthCache.set(cacheKey, width);
				return width;
			};
			measureByStyle.set(styleKey, measure);
		}
		applyCanvasFont(ctx, target);
		return measure;
	};
	const active = [];
	for (const target of targets) try {
		const measure = measureFor(target);
		target.budget = Math.max(0, target.available - 1);
		const shown = middleEllipsis(target.full, target.budget, measure);
		active.push(target);
		if (target.model.textContent !== shown) target.model.textContent = shown;
	} catch {}
	for (let guard = 0; guard < 4; guard++) {
		const overflowing = [];
		for (const target of active) try {
			const overflow = target.model.scrollWidth - target.model.clientWidth;
			if (overflow > 0) overflowing.push({
				target,
				overflow
			});
		} catch {}
		if (!overflowing.length) break;
		for (const { target, overflow } of overflowing) try {
			target.budget = Math.max(0, target.budget - Math.max(1, overflow));
			const shown = middleEllipsis(target.full, target.budget, measureFor(target));
			if (target.model.textContent !== shown) target.model.textContent = shown;
		} catch {}
	}
}
function scheduleHistoryCardModelFit(doc) {
	pendingDoc = doc;
	if (fitFrame != null || fitTimer != null) return;
	const win = doc.defaultView;
	fitWindow = win;
	const raf = win && typeof win.requestAnimationFrame === "function" ? win.requestAnimationFrame.bind(win) : null;
	if (raf) fitFrame = raf(() => {
		fitFrame = null;
		const target = pendingDoc;
		pendingDoc = null;
		if (target) try {
			fitHistoryCardModelNames(target);
		} catch {}
	});
	else fitTimer = setTimeout(() => {
		fitTimer = null;
		const target = pendingDoc;
		pendingDoc = null;
		if (target) try {
			fitHistoryCardModelNames(target);
		} catch {}
	}, 16);
}
/** 渲染完历史列表后调用：观察列表宿主宽度变化（窄屏/抽屉/侧栏折叠），首次拟合延到下一帧。
* 刚写完 innerHTML 同步量 30 行会反复触发布局；延后一帧既不改观感，也把读取集中到同一次布局后。 */
function bindHistoryCardModelFit(doc) {
	const host = doc.getElementById("aus-history");
	if (!host) return;
	if (hostObserver && observedHost !== host) {
		try {
			hostObserver.disconnect();
		} catch {}
		hostObserver = null;
		observedHost = null;
		lastFitHost = null;
		lastFitWidth = -1;
	}
	if (!hostObserver) {
		const RO = typeof ResizeObserver === "function" ? ResizeObserver : doc.defaultView?.ResizeObserver;
		if (typeof RO === "function") try {
			hostObserver = new RO(() => {
				const observed = observedHost;
				try {
					if (observed && observed === lastFitHost && observed.clientWidth === lastFitWidth) return;
				} catch {}
				scheduleHistoryCardModelFit(doc);
			});
			observedHost = host;
			hostObserver.observe(host);
		} catch {
			hostObserver = null;
			observedHost = null;
		}
	}
	scheduleHistoryCardModelFit(doc);
}
/** 扩展卸载/重载时解除观察与待执行帧，避免旧面板宿主被观察器留着。 */
function disposeHistoryCardModelFit() {
	try {
		hostObserver?.disconnect();
	} catch {}
	hostObserver = null;
	observedHost = null;
	if (fitFrame != null) try {
		fitWindow?.cancelAnimationFrame(fitFrame);
	} catch {}
	if (fitTimer != null) try {
		clearTimeout(fitTimer);
	} catch {}
	fitFrame = null;
	fitTimer = null;
	fitWindow = null;
	pendingDoc = null;
	lastFitHost = null;
	lastFitWidth = -1;
}
//#endregion
//#region src/ui/view-enter.ts
/**
* 页面切换入场动画：优先走 Web Animations API。
*
* 旧实现移除并重新添加 CSS class 后读 offsetWidth，靠强制同步排版重启动画；
* 每次切页都会因此在主线程里多做一轮样式/布局。WAAPI 不需要读布局，
* 且同一元素再次切入时取消旧动画即可从头播放。
* 只读 CSS 动画 class 保留给不支持 Element.animate 的旧内核兜底。
*/
var running = /* @__PURE__ */ new WeakMap();
var ENTER_KEYFRAMES = [{
	opacity: 0,
	transform: "translate3d(0, 6px, 0)"
}, {
	opacity: 1,
	transform: "none"
}];
var ENTER_TIMING = {
	duration: 220,
	easing: "cubic-bezier(0.22, 0.61, 0.36, 1)"
};
function playViewEnter(el) {
	if (!el) return;
	const previous = running.get(el);
	if (previous) {
		running.delete(el);
		try {
			previous.cancel?.();
		} catch {}
	}
	try {
		const view = el.ownerDocument?.defaultView;
		if (view && typeof view.matchMedia === "function" && view.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			el.classList.remove("aus-view-in");
			return;
		}
		let animation = null;
		try {
			if (typeof el.animate === "function") animation = el.animate(ENTER_KEYFRAMES, ENTER_TIMING);
		} catch {
			animation = null;
		}
		try {
			el.classList.remove("aus-view-in");
		} catch {}
		if (animation) {
			running.set(el, animation);
			const done = () => {
				if (running.get(el) === animation) running.delete(el);
			};
			try {
				if (animation.finished && typeof animation.finished.then === "function") animation.finished.then(done, done);
			} catch {}
			return;
		}
		el.classList.remove("aus-view-in");
		el.offsetWidth;
		el.classList.add("aus-view-in");
	} catch {}
}
//#endregion
//#region src/ui/back-guard.ts
/**
* 安卓返回键接管用到的纯逻辑 —— 只做状态换算，不碰 DOM 与 history，
* 真正的 pushState / 事件监听留在 `ui/panel.ts`。
*
* 现在的语义很简单：窄屏打开面板时，往酒馆当前记录之上压**一条**哨兵，
* 用户按一次系统返回就关掉面板、留在酒馆页面，不再做「逐层后退」。
*
* 为什么不再压多层、也不再补压（真机日志换来的结论）：
*   ① 在 popstate 里 pushState 补压会被浏览器的「历史操纵干预」吃掉——页面在事件里
*      插入的记录会被忽略，用户下一次手势直接跳过哨兵退进旧文档，表现就是整页重载，
*      也就是用户说的「退出酒馆」；
*   ② 压得越多，关面板后留在历史里的空记录越多，用户回上一页要多按好几次。
* 一条哨兵就够隔开「一次返回」，所以 BACK_GUARD_DEPTH 固定为 1。
*/
/** 哨兵历史记录在 state 上的标记键 */
var AUS_BACK_FLAG = "__ausBackGuard";
/**
* 读取某条历史 state 的哨兵深度（= 它距酒馆自己那条记录的步数）。
* 不是我们压的记录、或值非法一律返回 0（0 表示「就在酒馆页面上」）。
* 旧版本压过 3/6 条，残留标记会被夹到 1，按「一条哨兵」处理。
*/
function readGuardDepth(state) {
	if (!state || typeof state !== "object") return 0;
	const raw = state[AUS_BACK_FLAG];
	const n = typeof raw === "number" ? raw : Number(raw);
	if (!Number.isFinite(n) || n <= 0) return 0;
	return Math.min(Math.floor(n), 1);
}
/** 以 base 为底生成「深度为 depth」的哨兵 state；不修改传入的 base */
function nextGuardState(base, depth) {
	const next = base && typeof base === "object" ? { ...base } : {};
	next[AUS_BACK_FLAG] = Math.max(1, Math.min((Number.isFinite(depth) ? Math.floor(depth) : 0) || 1, 1));
	return next;
}
/** 摘掉哨兵标记（压新哨兵前把当前记录洗成干净基线）；本来就没有标记返回 null，且不修改传入对象 */
function stripGuardState(state) {
	if (!state || typeof state !== "object") return null;
	const prev = state;
	if (!("__ausBackGuard" in prev)) return null;
	const next = { ...prev };
	delete next[AUS_BACK_FLAG];
	return next;
}
//#endregion
//#region src/ui/announcement-card.ts
var ANNOUNCEMENT_CARD_ID = "aus-announcements";
/** 折叠状态：本次会话内记住，不落盘（重开面板即回到展开） */
var cardOpen = true;
/** 当前版本此刻能收到的公告：按版本区间 / until 过滤后倒序 */
function activeAnnouncements(items, ctx) {
	return sortAnnouncements((Array.isArray(items) ? items : []).filter((item) => item && isAnnouncementActive(item, ctx)));
}
function countText(total, unread) {
	if (!total) return "暂无公告";
	return unread > 0 ? total + " 条 · " + unread + " 条未读" : total + " 条";
}
function itemHtml(item, unread, now) {
	const date = item.date ? formatChangelogDate(item.date, now) : "";
	const meta = (unread ? "<span class=\"aus-an-card-unread\">未读</span>" : "") + (date ? "<span class=\"aus-an-item-date\">" + esc$3(date) + "</span>" : "");
	const link = item.linkUrl ? "<a class=\"aus-an-link\" href=\"" + esc$3(item.linkUrl) + "\" target=\"_blank\" rel=\"noopener noreferrer\">" + esc$3(item.linkText || "查看详情") + "</a>" : "";
	return "<section class=\"aus-an-item\" data-level=\"" + esc$3(item.level) + "\"><div class=\"aus-an-item-head\"><span class=\"aus-an-item-title\">" + esc$3(item.title) + "</span>" + (meta ? "<span class=\"aus-an-item-meta\">" + meta + "</span>" : "") + "</div>" + (Array.isArray(item.body) ? item.body : []).map((p) => "<p class=\"aus-an-p\">" + esc$3(p) + "</p>").join("") + link + "</section>";
}
/** 卡片 HTML（纯函数：只吃条目数组，不碰 DOM，测试可直接断言字符串） */
function announcementCardHTML(items, options = {}) {
	const list = sortAnnouncements((Array.isArray(items) ? items : []).filter(Boolean));
	const open = options.open !== false;
	const now = Number(options.now) || Date.now();
	const seen = /* @__PURE__ */ new Set();
	for (const id of options.seenIds || []) seen.add(String(id));
	const unread = list.filter((item) => !seen.has(item.id)).length;
	const body = list.length ? "<div class=\"aus-an-list\">" + list.map((item) => itemHtml(item, !seen.has(item.id), now)).join("") + "</div>" : "<div class=\"aus-an-card-empty\">当前版本没有可展示的公告</div>";
	return "<div class=\"ds-card\" id=\"aus-announcements\"><button type=\"button\" class=\"aus-an-card-head\" data-an-card-toggle aria-expanded=\"" + (open ? "true" : "false") + "\" aria-controls=\"aus-announcements-body\"><span class=\"aus-an-card-title\">公告</span><span class=\"aus-an-card-count\">" + esc$3(countText(list.length, unread)) + "</span><span class=\"aus-an-card-caret\">" + icon("chevron-down", 16) + "</span></button><div class=\"aus-an-card-body\" id=\"aus-announcements-body\" data-open=\"" + (open ? "1" : "0") + "\"><div class=\"aus-an-card-clip\">" + body + "</div></div></div>";
}
/** 本地缓存里当前可用的公告 */
function cachedItems() {
	return activeAnnouncements(readCachedAnnouncements(), { version: APP_VERSION });
}
/** 用本地缓存渲染（关于页模板与刷新都走这里，页面一出现就有内容） */
function renderAnnouncementCard() {
	return announcementCardHTML(cachedItems(), {
		open: cardOpen,
		seenIds: readSeenAnnouncementIds()
	});
}
/** 只换卡片内部，保留 #aus-announcements 本体（事件委托绑在它上面，不能整个替换） */
function paint(doc, items) {
	const root = doc.getElementById(ANNOUNCEMENT_CARD_ID);
	if (!root) return;
	const html = announcementCardHTML(items || cachedItems(), {
		open: cardOpen,
		seenIds: readSeenAnnouncementIds()
	});
	const holder = doc.createElement("div");
	holder.innerHTML = html;
	const fresh = holder.firstElementChild;
	if (fresh) root.innerHTML = fresh.innerHTML;
}
function setOpen(root, open) {
	cardOpen = open;
	const head = root.querySelector("[data-an-card-toggle]");
	const body = root.querySelector(".aus-an-card-body");
	if (head) head.setAttribute("aria-expanded", open ? "true" : "false");
	if (body) body.setAttribute("data-open", open ? "1" : "0");
}
/** 绑定收起展开（事件委托，只绑一次；表头是原生 button，键盘回车 / 空格同样可用） */
function bindAnnouncementCard(doc) {
	const root = doc.getElementById(ANNOUNCEMENT_CARD_ID);
	if (!root || root.getAttribute("data-bound") === "1") return;
	root.setAttribute("data-bound", "1");
	root.addEventListener("click", (ev) => {
		const target = ev.target;
		const head = target && target.closest ? target.closest("[data-an-card-toggle]") : null;
		if (!head || !root.contains(head)) return;
		setOpen(root, head.getAttribute("aria-expanded") !== "true");
	});
}
/**
* 进入关于页时调用：先用缓存重画一次（顺手把上一轮拉到的写进页面），再强制拉一次远端。
* manual 跳过节流：30 分钟内拉过也要再拉——进入关于页就该看到最新公告，节流是给常驻弹窗用的。
* 拉取失败静默保留缓存内容——这块是展示，不该因为网络问题弹错。
*/
async function refreshAnnouncementCard(doc) {
	const target = doc || (window.parent?.document ?? document);
	if (!target) return;
	try {
		paint(target);
	} catch {}
	let fresh = null;
	try {
		fresh = (await fetchAnnouncements({ manual: true })).items;
	} catch {
		fresh = null;
	}
	if (!fresh) return;
	try {
		paint(target, activeAnnouncements(fresh, { version: APP_VERSION }));
	} catch {}
}
//#endregion
//#region src/ui/changelog-dialog.ts
/**
* 「更新了什么」弹窗：版本升级后第一次打开面板时，把最新一版的更新日志弹出来。
*
* 三条口径：
* - 内容与关于页「更新日志」同源（src/constants/changelog.ts），弹窗只渲染**最新一版**，
*   不重复铺整份列表；想看历史版本点「查看全部更新」跳到关于页。
* - 只在「更新后的第一次打开面板」弹一次：已读键记在 localStorage
*   aus_changelog_seen_v1（不进 settings、不参与导出与同步），存的是「版本号|构建号」，
*   因此同一版本号重发修复版也能提示。没有任何已读记录时靠「本扩展是否已有使用痕迹」
*   区分「老用户升级」（补弹一次）与「全新安装」（不弹），免得新用户第一次打开就糊一脸。
* - 关于页标题「API用量统计」连点 10 次可手动唤出（开发者自测），这条路径不写已读版本，
*   以免把真正的升级提示吃掉。
*
* 样式全部走 style.css「更新弹窗」段，条目沿用关于页的 .aus-changelog-* 类，
* 两处观感因此完全一致；窄屏改为底部上滑卡片，与上传反馈弹窗同一套手势。
*/
/** 已读标识（localStorage）：存的是触发弹窗时的「版本号|构建号」（APP_BUILD_TAG） */
var CHANGELOG_SEEN_KEY = "aus_changelog_seen_v1";
var ABOUT_TAP_WINDOW_MS = 8e3;
var MASK_ID = "aus-cl-mask";
function storage() {
	try {
		const store = globalThis.localStorage;
		if (!store || typeof store.getItem !== "function" || typeof store.setItem !== "function") return null;
		store.getItem(CHANGELOG_SEEN_KEY);
		return store;
	} catch {
		return null;
	}
}
function readSeenVersion() {
	const store = storage();
	if (!store) return "";
	try {
		return String(store.getItem("aus_changelog_seen_v1") || "").trim();
	} catch {
		return "";
	}
}
/** 写入已读标识（版本号|构建号） */
function writeSeenVersion(tag) {
	const store = storage();
	if (!store) return;
	try {
		store.setItem(CHANGELOG_SEEN_KEY, String(tag || ""));
	} catch {}
}
/** 最新一版（数组按时间倒序，CHANGELOG[0]）：关于页与开发者手势用它 */
function latestChangelogEntry() {
	const first = Array.isArray(CHANGELOG) ? CHANGELOG[0] : null;
	return first && String(first.version || "").trim() ? first : null;
}
/**
* 当前构建对应的更新条目 —— 自动弹窗只认这条。
*
* 规则：条目 buildNo 必须与当前构建号完全相等，一个构建只弹属于它的记录；找不到就
* 返回 null（宁可不弹，也不要拿上一版的内容糊弄用户）。没写 buildNo 的历史条目只留在
* 关于页。
*/
function changelogEntryForBuild(buildNo) {
	const want = String(buildNo ?? "").trim();
	if (!want) return null;
	const list = Array.isArray(CHANGELOG) ? CHANGELOG : [];
	for (let i = 0; i < list.length; i += 1) {
		const entry = list[i];
		if (!entry || !String(entry.version || "").trim()) continue;
		if (entry.buildNo == null) continue;
		if (String(entry.buildNo) === want) return entry;
	}
	return null;
}
/** 老用户判定：localStorage 里已有本扩展写过的键（aus_* 偏好、ds_* 旧键）即视为用过 */
function looksLikeExistingUser(keys) {
	if (!Array.isArray(keys)) return false;
	for (const key of keys) {
		const k = String(key || "");
		if (k.indexOf("aus_") === 0 || k.indexOf("ds_") === 0) return true;
	}
	return false;
}
/**
* 是否弹窗的纯判定（便于测试）。第二个参数是「当前标识」= 版本号|构建号，
* 只要它变了就算更新（同一版本号重发修复版、构建号 +1 也会弹）：
* - 没有条目或没有当前标识 → 不弹；
* - 有已读记录：与当前标识不同才弹（看过旧标识 = 刚更新；相同 = 已弹过）；
* - 没有已读记录：老用户补弹一次，全新安装不弹。
*/
function shouldShowChangelog(seen, buildTag, hasEntry, looksLikeUpgrade) {
	if (!hasEntry) return false;
	const current = String(buildTag || "").trim();
	if (!current) return false;
	const last = String(seen || "").trim();
	if (last) return last !== current;
	return !!looksLikeUpgrade;
}
/** 连点计数器：窗口内点满 limit 次返回 true 并清零（纯函数，便于测试） */
function createTapTracker(limit = 10, windowMs = ABOUT_TAP_WINDOW_MS) {
	let count = 0;
	let startedAt = 0;
	return (now = Date.now()) => {
		const t = Number(now) || 0;
		if (!count || t - startedAt > windowMs) {
			count = 0;
			startedAt = t;
		}
		count += 1;
		if (count >= limit) {
			count = 0;
			startedAt = 0;
			return true;
		}
		return false;
	};
}
/** 弹窗 HTML（纯函数：只吃 ChangelogEntry，不碰 DOM，测试可直接断言字符串） */
function changelogDialogHTML(entry, options = {}) {
	if (!entry) return "";
	const dateText = formatChangelogDate(entry.date, options.now);
	const current = String(options.currentVersion || "").trim();
	const build = String(options.buildNo ?? BUILD_NO ?? "").trim();
	const meta = [dateText ? esc$3(dateText) + " 更新" : "", current ? "当前版本 " + esc$3(current) + (build ? " · 构建 " + esc$3(build) : "") : ""].filter(Boolean).join(" · ");
	return "<div class=\"aus-cl\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"aus-cl-title\"><div class=\"aus-cl-head\"><div class=\"aus-cl-heading\"><span class=\"aus-cl-title\" id=\"aus-cl-title\">更新了什么</span><span class=\"aus-cl-version\">" + esc$3(entry.version) + "</span></div><button type=\"button\" class=\"aus-cl-close\" data-cl=\"close\" aria-label=\"关闭\">" + icon("close", 16) + "</button></div><div class=\"aus-cl-body\">" + (meta ? "<div class=\"aus-cl-meta\">" + meta + "</div>" : "") + "<div class=\"aus-cl-sections\">" + changelogSectionsHTML(entry) + "</div></div><div class=\"aus-cl-foot\">" + (options.showAll ? "<button type=\"button\" class=\"aus-cl-btn\" data-cl=\"all\">查看全部更新</button>" : "") + "<button type=\"button\" class=\"aus-cl-btn is-primary\" data-cl=\"ok\">知道了</button></div></div>";
}
/**
* 打开弹窗；返回是否真的打开了（没有可展示的条目时返回 false）。
* 不传 entry 时用最新一版（开发者手势 / 手动唤出）；自动弹窗必须传 changelogEntryForBuild()
* 的结果，保证「一个构建只弹属于它的记录」。
*/
function openChangelogDialog(options = {}) {
	if (typeof document === "undefined") return false;
	const doc = window.parent?.document ?? document;
	const entry = options.entry || latestChangelogEntry();
	if (!entry) return false;
	const version = String(options.currentVersion || APP_VERSION || "").trim();
	const host = doc.getElementById("aus-panel") || doc.body;
	if (!host) return false;
	try {
		doc.getElementById(MASK_ID)?.remove();
	} catch {}
	const mask = doc.createElement("div");
	mask.id = MASK_ID;
	mask.className = "aus-cl-mask" + (host === doc.body ? " is-page" : "");
	mask.innerHTML = changelogDialogHTML(entry, {
		currentVersion: version,
		showAll: typeof options.onOpenAll === "function"
	});
	host.appendChild(mask);
	if (options.markSeen !== false) writeSeenVersion(APP_BUILD_TAG);
	const close = () => {
		try {
			mask.remove();
		} catch {}
		if (typeof options.onClose === "function") try {
			options.onClose();
		} catch {}
	};
	mask.addEventListener("click", (ev) => {
		const target = ev.target;
		if (!target) return;
		if (target === mask) {
			close();
			return;
		}
		const action = target.closest ? target.closest("[data-cl]")?.getAttribute("data-cl") : null;
		if (!action) return;
		if (action === "all") {
			close();
			try {
				options.onOpenAll?.();
			} catch {}
			return;
		}
		close();
	});
	return true;
}
/**
* 面板打开时调用：只有「更新后的第一次」才弹。
* 已读标识（版本号|构建号）与「有没有使用痕迹」都由 localStorage 判定，不读 settings。
*/
function maybeShowChangelogDialog(options = {}) {
	const entry = changelogEntryForBuild(BUILD_NO);
	const seen = readSeenVersion();
	const store = storage();
	const keys = [];
	try {
		if (store) for (let i = 0; i < store.length; i += 1) keys.push(String(store.key(i) || ""));
	} catch {}
	if (!shouldShowChangelog(seen, APP_BUILD_TAG, !!entry, looksLikeExistingUser(keys))) return false;
	return openChangelogDialog({
		entry,
		currentVersion: APP_VERSION,
		onOpenAll: options.onOpenAll,
		onClose: options.onClose,
		markSeen: true
	});
}
/** 关于页标题「API用量统计」连点十次 → 打开弹窗（开发者自测，不写已读版本） */
function bindAboutBrandTap(doc, onTrigger) {
	const el = doc.getElementById("aus-about-brand");
	if (!el || el.getAttribute("data-bound") === "1") return;
	el.setAttribute("data-bound", "1");
	const tap = createTapTracker();
	el.addEventListener("click", () => {
		if (!tap(Date.now())) return;
		try {
			onTrigger();
		} catch {}
	});
}
//#endregion
//#region src/ui/pill.ts
/**
* 全站胶囊下拉的「打开状态」标记。
*
* 面板里所有下拉胶囊的开关逻辑都是手写 inline `style.display`（`block` / `none`），
* 没有统一的状态类。为了让胶囊能在展开时把箭头转 180°、并在悬停时有一点反馈，
* 这里用 MutationObserver 监听 `#aus-panel` 内的 style 变化，按「下拉当前是否可见」
* 给对应触发器打 `data-aus-open`，视觉全部交给 `style.css`，不干预任何开关逻辑。
*
* 配对规则（与既有命名约定一致，无需逐个登记）：
*  - `aus-xxx-btn`      ↔ `aus-xxx-dropdown`（如 aus-range-btn / aus-chart-y-btn）
*  - `aus-xxx-btn-<后缀>` ↔ `aus-xxx-drop-<后缀>`（如 aus-four-btn-0 / aus-extra-y-btn-token）
*  - 钱包卡触发器 `[data-wallet-<kind>-btn][data-wallet-id]` ↔ `aus-wallet-<kind>-drop-<钱包 id>`
*
* 各页 innerHTML 重绘会换掉按钮节点，所以扫描是幂等的：每次变化都重新标注一遍，
* 找不到下拉的按钮直接跳过，不影响任何现有交互。
*/
var PILL_ATTR = "data-aus-pill";
var OPEN_ATTR = "data-aus-open";
var DROP_OPEN_ATTR = "data-aus-drop-open";
var WALLET_KINDS = [
	"credential",
	"catalog",
	"adapter",
	"currency"
];
var TRIGGER_SELECTOR = [
	"[id$=\"-btn\"]",
	"[id*=\"-btn-\"]",
	...WALLET_KINDS.map((kind) => `[data-wallet-${kind}-btn]`)
].join(", ");
var observer$1 = null;
var observedPanel = null;
function dropdownFor(button, doc) {
	const id = button.id || "";
	if (id.includes("-btn")) {
		const candidates = [id.replace("-btn", "-dropdown"), id.replace("-btn", "-drop")];
		for (const candidate of candidates) {
			const el = doc.getElementById(candidate);
			if (el) return el;
		}
	}
	for (const kind of WALLET_KINDS) {
		if (!button.hasAttribute(`data-wallet-${kind}-btn`)) continue;
		const walletId = button.getAttribute("data-wallet-id") || "";
		const el = doc.getElementById(`aus-wallet-${kind}-drop-${walletId}`);
		if (el) return el;
	}
	return null;
}
/** 下拉是否处于展开状态：先看 inline display（绝大多数），再看计算样式（趋势预测写在 class 里） */
function isOpen(drop) {
	const inline = drop.style.display;
	if (inline === "none") return false;
	if (inline) return true;
	try {
		const view = drop.ownerDocument?.defaultView;
		if (!view) return false;
		return view.getComputedStyle(drop).display !== "none";
	} catch {
		return false;
	}
}
function syncPillState() {
	const panel = observedPanel;
	if (!panel || !panel.isConnected) return;
	const doc = panel.ownerDocument;
	const buttons = Array.from(panel.querySelectorAll(TRIGGER_SELECTOR));
	for (const button of buttons) {
		const drop = dropdownFor(button, doc);
		if (!drop) {
			if (button.hasAttribute(PILL_ATTR)) {
				button.removeAttribute(PILL_ATTR);
				button.removeAttribute(OPEN_ATTR);
			}
			continue;
		}
		if (button.getAttribute(PILL_ATTR) !== "1") button.setAttribute(PILL_ATTR, "1");
		if (isOpen(drop)) {
			if (button.getAttribute(OPEN_ATTR) !== "1") button.setAttribute(OPEN_ATTR, "1");
			if (drop.getAttribute(DROP_OPEN_ATTR) !== "1") drop.setAttribute(DROP_OPEN_ATTR, "1");
		} else {
			if (button.hasAttribute(OPEN_ATTR)) button.removeAttribute(OPEN_ATTR);
			if (drop.hasAttribute(DROP_OPEN_ATTR)) drop.removeAttribute(DROP_OPEN_ATTR);
		}
	}
}
/** 绑定面板（幂等）：同一 panel 重复调用只补一次扫描，换面板则重建监听 */
function initPillState(doc) {
	const panel = doc.getElementById("aus-panel");
	if (!panel) return;
	if (observer$1 && observedPanel === panel) {
		syncPillState();
		return;
	}
	disposePillState();
	observedPanel = panel;
	const View = doc.defaultView || window;
	if (!View || typeof View.MutationObserver !== "function") return;
	try {
		const local = new View.MutationObserver((records) => {
			let need = false;
			for (const record of records) {
				if (record.type === "childList") {
					need = true;
					break;
				}
				const target = record.target;
				if (target && target !== panel) {
					need = true;
					break;
				}
			}
			if (need) syncPillState();
		});
		local.observe(panel, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: ["style"]
		});
		observer$1 = local;
	} catch {
		observer$1 = null;
	}
	syncPillState();
}
function disposePillState() {
	try {
		observer$1?.disconnect();
	} catch {}
	observer$1 = null;
	observedPanel = null;
}
function jsonKindOf(v) {
	if (v === null || v === void 0) return "null";
	if (Array.isArray(v)) return "array";
	const t = typeof v;
	if (t === "object") return "object";
	if (t === "boolean") return "boolean";
	if (t === "number") return "number";
	if (t === "string") return "string";
	return "string";
}
function jsonEntryCount(v) {
	if (Array.isArray(v)) return v.length;
	if (v && typeof v === "object") return Object.keys(v).length;
	return 0;
}
function jsonStringPreview(text, max = 400) {
	const s = typeof text === "string" ? text : String(text ?? "");
	if (s.length <= max) return s;
	return s.slice(0, max) + "…";
}
/** 行内展示用的单行文本：容器给概览，原始值给文本 */
function jsonPreviewText(v, max = 400) {
	const kind = jsonKindOf(v);
	if (kind === "array") return "[ " + jsonEntryCount(v) + " 项 ]";
	if (kind === "object") return "{ " + jsonEntryCount(v) + " 项 }";
	if (v === void 0) return "undefined";
	if (kind === "string") {
		const full = String(v);
		const shown = jsonStringPreview(full, max);
		return shown.length === full.length ? "\"" + full + "\"" : "\"" + shown + "\"（共 " + full.length + " 字）";
	}
	return String(v);
}
/** 安全解析：失败时把原因交回去，调用方负责退回原文展示 */
function jsonParseSafe(text) {
	const raw = typeof text === "string" ? text.trim() : "";
	if (!raw) return {
		ok: false,
		error: "空内容"
	};
	try {
		return {
			ok: true,
			value: JSON.parse(raw)
		};
	} catch (e) {
		return {
			ok: false,
			error: String(e?.message || e)
		};
	}
}
function createJsonTree(doc, value, options = {}) {
	const chunk = Math.max(1, Math.floor(options.chunk ?? 2e3));
	const strMax = Math.max(20, Math.floor(options.stringPreview ?? 400));
	const maxRows = Math.max(chunk, Math.floor(options.maxRows ?? 2e5));
	let expandDepth = Math.max(0, Math.floor(options.expandDepth ?? 1));
	const root = doc.createElement("div");
	root.className = "aus-json";
	const body = doc.createElement("div");
	body.className = "aus-json-body";
	body.setAttribute("role", "tree");
	root.appendChild(body);
	const frames = [];
	let disposed = false;
	const isContainer = (v) => {
		const k = jsonKindOf(v);
		return k === "object" || k === "array";
	};
	const keysOf = (v) => Array.isArray(v) ? null : Object.keys(v);
	const childAt = (f, i) => Array.isArray(f.value) ? f.value[i] : f.value[f.keys[i]];
	function makeNode(label, v, parent, expandNow) {
		if (disposed || frames.length >= maxRows) return null;
		const depth = parent ? parent.depth + 1 : 0;
		const kind = jsonKindOf(v);
		const container = isContainer(v);
		const row = doc.createElement("div");
		row.className = "aus-json-row";
		row.setAttribute("data-kind", kind);
		const idx = frames.length;
		row.setAttribute("data-frame", String(idx));
		let caret = null;
		if (container) {
			const caretBtn = doc.createElement("button");
			caretBtn.type = "button";
			caretBtn.className = "aus-json-caret";
			caretBtn.setAttribute("data-json-act", "toggle");
			caretBtn.setAttribute("data-frame", String(idx));
			caretBtn.setAttribute("aria-expanded", "false");
			caretBtn.setAttribute("aria-label", "展开或收起");
			caretBtn.textContent = "▸";
			caret = caretBtn;
			row.appendChild(caretBtn);
		} else {
			const pad = doc.createElement("span");
			pad.className = "aus-json-caret aus-json-pad";
			row.appendChild(pad);
		}
		if (label !== null) {
			const keyEl = doc.createElement("span");
			keyEl.className = "aus-json-key";
			keyEl.textContent = label;
			row.appendChild(keyEl);
			const sep = doc.createElement("span");
			sep.className = "aus-json-sep";
			sep.textContent = ":";
			row.appendChild(sep);
		}
		const valEl = doc.createElement("span");
		valEl.className = "aus-json-val";
		const longStr = kind === "string" && (kind === "string" ? String(v) : "").length > strMax;
		valEl.textContent = kind === "string" ? jsonPreviewText(v, strMax) : container ? kind === "array" ? "[" : "{" : jsonPreviewText(v, strMax);
		if (longStr) {
			valEl.setAttribute("data-json-act", "expand-string");
			valEl.setAttribute("data-frame", String(idx));
			valEl.setAttribute("title", "点击查看完整字符串");
		}
		row.appendChild(valEl);
		const host = parent && parent.kids ? parent.kids : body;
		host.appendChild(row);
		const frame = {
			row,
			kids: null,
			caret,
			value: v,
			keys: null,
			parent,
			depth,
			index: idx,
			expanded: false,
			built: 0,
			total: 0,
			more: null
		};
		frames.push(frame);
		if (container) {
			frame.keys = keysOf(v);
			frame.total = jsonEntryCount(v);
			const kids = doc.createElement("div");
			kids.className = "aus-json-children";
			kids.setAttribute("hidden", "");
			host.appendChild(kids);
			frame.kids = kids;
			if (frame.total === 0) {
				valEl.textContent = kind === "array" ? "[]" : "{}";
				if (caret) {
					caret.setAttribute("disabled", "");
					caret.textContent = "·";
				}
			} else if (expandNow) setExpanded(frame, true);
			else valEl.textContent = jsonPreviewText(v, strMax);
		}
		return frame;
	}
	function updateMore(f) {
		if (!f.kids) return;
		const rest = f.total - f.built;
		if (rest <= 0) {
			if (f.more) {
				f.more.remove();
				f.more = null;
			}
			return;
		}
		if (!f.more) {
			const btn = doc.createElement("button");
			btn.type = "button";
			btn.className = "aus-json-more";
			btn.setAttribute("data-json-act", "more");
			btn.setAttribute("data-frame", String(f.index));
			f.kids.appendChild(btn);
			f.more = btn;
		}
		f.more.textContent = "还有 " + rest + " 项，继续显示";
	}
	function fillMore(f) {
		if (!f.kids || f.built >= f.total) {
			updateMore(f);
			return;
		}
		const limit = Math.min(f.total, f.built + chunk);
		while (f.built < limit && frames.length < maxRows) {
			const i = f.built;
			if (!makeNode(f.keys ? f.keys[i] : String(i), childAt(f, i), f, f.depth + 1 < expandDepth)) break;
			f.built += 1;
		}
		updateMore(f);
	}
	function setExpanded(f, on) {
		if (!f.kids || f.total === 0) return;
		const valEl = f.row.lastElementChild;
		if (on) {
			if (f.expanded) {
				fillMore(f);
				return;
			}
			f.expanded = true;
			f.kids.removeAttribute("hidden");
			if (f.caret) {
				f.caret.textContent = "▾";
				f.caret.setAttribute("aria-expanded", "true");
			}
			if (valEl && valEl.classList.contains("aus-json-val")) valEl.textContent = jsonKindOf(f.value) === "array" ? "[" : "{";
			fillMore(f);
		} else {
			f.expanded = false;
			f.kids.setAttribute("hidden", "");
			if (f.caret) {
				f.caret.textContent = "▸";
				f.caret.setAttribute("aria-expanded", "false");
			}
			if (valEl && valEl.classList.contains("aus-json-val")) valEl.textContent = jsonPreviewText(f.value, strMax);
		}
	}
	const onClick = (ev) => {
		if (disposed) return;
		const target = ev.target;
		if (!target || typeof target.closest !== "function") return;
		const actEl = target.closest("[data-json-act]");
		if (!actEl) return;
		const idx = Number(actEl.getAttribute("data-frame"));
		const frame = Number.isFinite(idx) ? frames[idx] : null;
		if (!frame) return;
		const act = actEl.getAttribute("data-json-act");
		if (act === "toggle" || act === "more") {
			ev.preventDefault();
			if (act === "more") fillMore(frame);
			else setExpanded(frame, !frame.expanded);
			return;
		}
		if (act === "expand-string") {
			ev.preventDefault();
			actEl.textContent = "\"" + String(frame.value) + "\"";
			actEl.removeAttribute("data-json-act");
			actEl.removeAttribute("title");
			actEl.classList.add("aus-json-str-full");
		}
	};
	body.addEventListener("click", onClick);
	makeNode(null, value, null, expandDepth >= 1);
	return {
		element: root,
		get rowCount() {
			return frames.length;
		},
		expandAll() {
			let budget = maxRows;
			const stack = [frames[0]].filter(Boolean);
			while (stack.length && budget > 0) {
				const f = stack.pop();
				if (!f.kids || f.total === 0) continue;
				setExpanded(f, true);
				while (f.built < f.total && budget > 0) {
					const before = frames.length;
					fillMore(f);
					budget -= Math.max(1, frames.length - before);
				}
				for (let i = frames.length - 1; i >= 0; i -= 1) {
					const child = frames[i];
					if (child.parent === f && child.kids && child.total > 0 && !child.expanded) stack.push(child);
				}
			}
		},
		collapseAll() {
			for (let i = frames.length - 1; i >= 0; i -= 1) setExpanded(frames[i], false);
		},
		setExpandDepth(depth) {
			expandDepth = Math.max(0, Math.floor(depth));
			for (let i = frames.length - 1; i >= 0; i -= 1) {
				const f = frames[i];
				if (f.kids && f.total > 0) setExpanded(f, f.depth < expandDepth);
			}
		},
		rawText() {
			try {
				return JSON.stringify(value, null, 2) ?? String(value);
			} catch {
				return String(value);
			}
		},
		destroy() {
			disposed = true;
			try {
				body.removeEventListener("click", onClick);
			} catch {}
			frames.length = 0;
			try {
				while (root.firstChild) root.removeChild(root.firstChild);
			} catch {}
		}
	};
}
//#endregion
//#region src/ui/panel.ts
var panel_exports = /* @__PURE__ */ __exportAll({
	applyMobileNavMode: () => applyMobileNavMode,
	bindPanel: () => bindPanel,
	closePanel: () => closePanel,
	createPanel: () => createPanel,
	openPanel: () => openPanel,
	refreshTheme: () => refreshTheme,
	refreshUI: () => refreshUI,
	resetPanelState: () => resetPanelState,
	togglePanel: () => togglePanel
});
/** 面板首帧渲染耗时的起点（用于匿名统计里的渲染耗时分桶） */
var panelOpenStartTs = 0;
function nowTs() {
	try {
		return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
	} catch {
		return Date.now();
	}
}
/** 当前扩展版本号（构建时由 manifest.version 注入）：侧栏品牌、设置页「关于」入口与关于页共用 */
function appVersionText() {
	return APP_VERSION;
}
/** 当前构建号（构建时由 manifest.json#build_no 注入）：与版本号并排显性展示，便于对齐反馈 */
function appBuildText() {
	return BUILD_NO;
}
function getDoc$1() {
	return window.parent?.document ?? document;
}
function prettyFullResponse(resp) {
	if (resp == null) return "（原文已清理）";
	if (typeof resp !== "string") try {
		return JSON.stringify(resp, null, 2);
	} catch {
		return String(resp);
	}
	const text = resp.trim();
	if (text.indexOf("data:") === -1) try {
		return JSON.stringify(JSON.parse(text), null, 2);
	} catch {
		return text;
	}
	let id = "", model = "", finish = null, usage = null;
	let content = "", reasoning = "", chunks = 0;
	for (const raw of text.split("\n")) {
		const line = raw.trim();
		if (!line.startsWith("data:")) continue;
		const payload = line.slice(5).trim();
		if (!payload || payload === "[DONE]") continue;
		let chunk;
		try {
			chunk = JSON.parse(payload);
		} catch {
			continue;
		}
		chunks++;
		if (chunk.id) id = chunk.id;
		if (chunk.model) model = chunk.model;
		if (chunk.usage) usage = chunk.usage;
		const ch = Array.isArray(chunk.choices) ? chunk.choices[0] : null;
		if (ch) {
			const d = ch.delta || {};
			if (typeof d.reasoning_content === "string") reasoning += d.reasoning_content;
			else if (typeof d.reasoning === "string") reasoning += d.reasoning;
			if (typeof d.content === "string") content += d.content;
			if (ch.finish_reason) finish = ch.finish_reason;
		}
	}
	const head = [];
	if (id) head.push(`id: ${id}`);
	if (model) head.push(`model: ${model}`);
	head.push(`chunks: ${chunks}`);
	head.push(`finish_reason: ${finish ?? "（无）"}`);
	if (usage) head.push(`usage: ${JSON.stringify(usage)}`);
	const body = [];
	if (reasoning) body.push(`【思维链】\n${reasoning}`);
	body.push(`【正文】\n${content || "（无内容）"}`);
	return `${head.join("\n")}\n\n${body.join("\n\n")}\n\n—— 已合并 SSE 增量并隐藏重复字段 ——`;
}
var panelCreated = false;
var panelOpen = false;
var currentView = "overview";
/** 「对话展示管理」的来源页：进入前记录的视图，页内「返回」与顶栏返回箭头都回到这里 */
var chatManageOrigin = "overview";
/** 「问题反馈 / 请求日志」的来源页：设置页与历史记录页两个入口共用，返回时各回各家 */
var logOrigin = "settings";
/** 「其他请求」的来源页：只从请求日志页进入，返回时回到日志页（再回它自己的来源） */
var tapOrigin = "log";
/** 「模型展示管理」的来源页：统计页「模型汇总」与设置页两处入口共用，返回时各回各家 */
var modelManageOrigin = "stats";
/** 当前导航高亮键：窄屏二级页归到「设置」，桌面为视图本身 */
var currentNavKey = "overview";
var collapsed = false;
/** 只渲染当前页：切页时本来就重画目标页，数据刷新没必要把隐藏的历史 / 图表一起重建。 */
function renderAppView(doc, view) {
	if (view === "overview") renderOverview();
	else if (view === "stats") renderStatsView();
	else if (view === "forecast") Promise.resolve(renderForecastView()).catch(() => {});
	else if (view === "wallet") Promise.resolve(renderWalletView()).catch(() => {});
	else if (view === "history") {
		const s = getSelectedSave();
		if (s) renderHistory(doc, s);
	} else if (view === "chat-manage") Promise.resolve(renderChatManageView()).catch(() => {});
	else if (view === "model-manage") Promise.resolve(renderModelManageView()).catch(() => {});
	else if (view === "tap") renderTapView();
	else if (view === "log") renderLogView();
	else if (view === "annual") renderAnnualReportView();
	else if (view === "about") Promise.resolve(refreshAnnouncementCard(doc)).catch(() => {});
}
function refreshUI() {
	try {
		if (!panelOpen) return;
		const doc = getDoc$1();
		const s = getSelectedSave();
		if (!s) return;
		const bal = state$2.customBalance || state$2.balance?.balance;
		const balEl = doc.getElementById("aus-balance");
		if (balEl) try {
			const v = bal ? parseFloat(String(bal)) : NaN;
			balEl.textContent = !isNaN(v) ? formatMoney(v, 2) : formatMoney(0, 2);
		} catch {
			balEl.textContent = bal ? "¥" + bal + " CNY" : "¥0.00 CNY";
		}
		const totalCostEl = doc.getElementById("aus-total-cost");
		if (totalCostEl) try {
			totalCostEl.textContent = formatMoney(s.total_cost || 0, 4);
		} catch {
			totalCostEl.textContent = "¥" + (s.total_cost || 0).toFixed(4) + " CNY";
		}
		const tokEl = doc.getElementById("aus-total-tokens");
		if (tokEl) {
			const headUnit = tokenUnitOf(state$2.settings);
			tokEl.textContent = formatToken(s.total_tokens || 0, headUnit) + " tokens";
			const headFull = tokenTitle(s.total_tokens || 0, headUnit);
			if (headFull) tokEl.title = headFull + " tokens";
			else tokEl.removeAttribute("title");
		}
		renderAppView(doc, currentView);
	} catch {}
}
/**
* 主题切换后的整体重绘（跟随系统时由 prefers-color-scheme 变化触发）。
* 面板关闭时无需处理：下次打开由 createPanel/refreshUI 重新取色。
*/
function refreshTheme() {
	try {
		if (!panelOpen) return;
		try {
			resetChartThemeCache();
		} catch {}
		try {
			disposeForecastCharts();
		} catch {}
		refreshUI();
	} catch {}
}
var historyPage = 1;
var HISTORY_PAGE_SIZE = 30;
var historyFullCache = null;
var historyCacheScope = "";
var historyLoading = false;
/** 全量加载代际：筛选 / 切对话 / 数据更新后旧请求的结果直接丢弃 */
var historyLoadSeq = 0;
/** 按全量数据数组身份缓存的筛选项索引，切回历史页时不重复遍历与排序 */
var historyFilterIndexCache = null;
/** 当前这次渲染得到的筛选项与标签状态；下拉浮层点击打开时才生成选项 DOM */
var historyFilterMenuState = null;
var invalidateHistoryCache = () => {
	historyFullCache = null;
	historyCacheScope = "";
	historyFilterIndexCache = null;
	historyFilterMenuState = null;
	historyLoadSeq += 1;
	historyLoading = false;
};
var historyFilters = {
	requestType: STATS_FILTER_ALL,
	model: STATS_FILTER_ALL,
	chat: STATS_FILTER_ALL,
	endpoint: STATS_FILTER_ALL,
	credential: STATS_FILTER_ALL
};
var restoredHistoryPrefs = readFilterPrefs().history;
if (restoredHistoryPrefs.model) historyFilters.model = restoredHistoryPrefs.model;
if (restoredHistoryPrefs.chat) historyFilters.chat = restoredHistoryPrefs.chat;
if (restoredHistoryPrefs.endpoint) historyFilters.endpoint = restoredHistoryPrefs.endpoint;
if (restoredHistoryPrefs.credential) historyFilters.credential = restoredHistoryPrefs.credential;
if (restoredHistoryPrefs.requestType) historyFilters.requestType = restoredHistoryPrefs.requestType;
var historyFilterBase = [];
try {
	on(DataEvents.HISTORY_ADDED, invalidateHistoryCache);
	on(DataEvents.UPDATED, invalidateHistoryCache);
} catch {}
var HISTORY_FILTER_ID = {
	requestType: "type",
	model: "model",
	chat: "chat",
	endpoint: "endpoint",
	credential: "credential"
};
var historyFilterId = (kind, part) => `aus-history-${HISTORY_FILTER_ID[kind]}-${part}`;
function resetHistoryFilters() {
	historyFilters.requestType = STATS_FILTER_ALL;
	historyFilters.model = STATS_FILTER_ALL;
	historyFilters.chat = STATS_FILTER_ALL;
	historyFilters.endpoint = STATS_FILTER_ALL;
	historyFilters.credential = STATS_FILTER_ALL;
	historyPage = 1;
}
function getHistoryChatOptions(history) {
	const map = /* @__PURE__ */ new Map();
	for (const entry of history || []) {
		const chatId = entry?.chatId ?? null;
		const id = chatId ?? "__null__";
		const chatName = String(entry?.chatName || "").trim();
		const label = chatName || (chatId ? String(chatId).length > 18 ? `${String(chatId).slice(0, 8)}…${String(chatId).slice(-4)}` : String(chatId) : "未分组/旧数据");
		const timestamp = Number(entry?.timestamp) || 0;
		const current = map.get(id);
		if (!current) map.set(id, {
			id,
			label,
			title: String(chatId || label),
			lastSeen: timestamp,
			count: 1
		});
		else {
			current.count += 1;
			if (timestamp >= current.lastSeen && chatName) {
				current.label = chatName;
				current.title = String(chatId || chatName);
			}
			if (timestamp > current.lastSeen) current.lastSeen = timestamp;
		}
	}
	return Array.from(map.values()).sort((a, b) => b.lastSeen - a.lastSeen || a.label.localeCompare(b.label, "zh-CN")).map(({ id, label, title, count }) => ({
		id,
		label,
		title,
		count
	}));
}
function closeHistoryFilterDropdowns() {
	const doc = getDoc$1();
	for (const kind of [
		"requestType",
		"model",
		"chat",
		"endpoint",
		"credential"
	]) {
		const dropdown = doc.getElementById(historyFilterId(kind, "dropdown"));
		if (dropdown) dropdown.style.display = "none";
	}
}
/** 选中某一项后要重建列表时用：先把五个浮层瞬时收掉，重绘留到下一帧。 */
function closeHistoryFilterDropdownsInstant() {
	const doc = getDoc$1();
	for (const kind of [
		"requestType",
		"model",
		"chat",
		"endpoint",
		"credential"
	]) closeDropdownInstant(doc.getElementById(historyFilterId(kind, "dropdown")));
}
function renderHistoryFilterDropdown(kind, selected, options, emptyText, onSelect, leading = []) {
	const dropdown = getDoc$1().getElementById(historyFilterId(kind, "dropdown"));
	if (!dropdown) return;
	const item = (id, label, title = label) => {
		const active = id === selected ? "background:var(--ds-card);font-weight:600;" : "";
		return `<div data-history-value="${esc$3(id)}" title="${esc$3(title)}" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);${active}">${esc$3(label)}</div>`;
	};
	let html = item(STATS_FILTER_ALL, "全部");
	for (const option of leading) html += item(option.id, option.label, option.title || option.label);
	for (const option of options) html += item(option.id, option.label, option.title || option.label);
	if (!options.length) html += `<div style="padding:8px 10px;color:var(--ds-text-3);font-size:var(--aus-fs-base);">${esc$3(emptyText)}</div>`;
	dropdown.innerHTML = html;
	dropdown.querySelectorAll("[data-history-value]").forEach((element) => {
		element.onclick = () => onSelect(element.getAttribute("data-history-value") || "__all__");
	});
}
function historyFilterIndexFor(history) {
	if (historyFilterIndexCache && historyFilterIndexCache.base === history) return historyFilterIndexCache;
	const base = history || [];
	const index = {
		base,
		models: Array.from(new Set(base.map((entry) => String(entry?.model || "").trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, "zh-CN")).map((id) => ({
			id,
			label: id
		})),
		chatOptions: getHistoryChatOptions(base),
		endpoints: getEndpointFilterOptions(base),
		credentialsByEndpoint: /* @__PURE__ */ new Map()
	};
	historyFilterIndexCache = index;
	return index;
}
/** 把某一维的选项真正写进浮层；只在按钮点开时调用（此前每次列表渲染都要为 5 个隐藏浮层写全量选项并绑定事件）。 */
function paintHistoryFilterDropdown(kind) {
	const state = historyFilterMenuState;
	if (!state) return;
	const onSelect = (value) => selectHistoryFilter(kind, value);
	if (kind === "requestType") {
		renderHistoryFilterDropdown(kind, historyFilters.requestType, REQUEST_TYPE_OPTIONS, "暂无记录", onSelect);
		return;
	}
	if (kind === "model") {
		renderHistoryFilterDropdown(kind, historyFilters.model, state.visibleModels, state.models.length ? "模型已全部隐藏（可在「模型展示管理」中恢复）" : "暂无模型", onSelect);
		return;
	}
	if (kind === "chat") {
		renderHistoryFilterDropdown(kind, historyFilters.chat, state.chats, state.chatOptions.length ? "对话已全部隐藏（可在「对话展示管理」中恢复）" : "暂无对话", onSelect, [{
			id: STATS_FILTER_CURRENT_CHAT,
			label: "当前对话",
			title: state.currentChatId ? `按当前对话筛选：${state.currentChatId}` : "当前没有打开的对话"
		}]);
		return;
	}
	if (kind === "endpoint") {
		renderHistoryFilterDropdown(kind, historyFilters.endpoint, state.endpoints, "暂无接入记录", onSelect);
		return;
	}
	renderHistoryFilterDropdown(kind, historyFilters.credential, state.credentials, "暂无密钥记录", onSelect);
}
function selectHistoryFilter(kind, value) {
	historyFilters[kind] = value;
	if (kind === "endpoint") historyFilters.credential = STATS_FILTER_ALL;
	historyPage = 1;
	closeHistoryFilterDropdownsInstant();
	const doc = getDoc$1();
	afterNextPaint(() => renderHistory(doc, getSelectedSave()));
}
function renderHistoryFilters(history) {
	historyFilterBase = history || [];
	const doc = getDoc$1();
	const index = historyFilterIndexFor(historyFilterBase);
	const models = index.models;
	if (historyFilters.model !== "__all__" && !models.some((option) => option.id === historyFilters.model)) historyFilters.model = STATS_FILTER_ALL;
	const visibleModels = filterModelPickerRows(models, (option) => option.id);
	const chatOptions = index.chatOptions;
	if (historyFilters.chat !== "__all__" && historyFilters.chat !== "__current_chat__" && !chatOptions.some((option) => option.id === historyFilters.chat)) historyFilters.chat = STATS_FILTER_ALL;
	const currentChatId = getCurrentChatIdForStore();
	const chats = filterPickerRows(chatOptions, (option) => option.id);
	const endpoints = index.endpoints;
	if (historyFilters.endpoint !== "__all__" && !endpoints.some((option) => option.id === historyFilters.endpoint)) {
		historyFilters.endpoint = STATS_FILTER_ALL;
		historyFilters.credential = STATS_FILTER_ALL;
	}
	let credentials = index.credentialsByEndpoint.get(historyFilters.endpoint);
	if (!credentials) {
		credentials = getCredentialFilterOptions(historyFilterBase, historyFilters.endpoint);
		index.credentialsByEndpoint.set(historyFilters.endpoint, credentials);
	}
	if (historyFilters.credential !== "__all__" && !credentials.some((option) => option.id === historyFilters.credential)) historyFilters.credential = STATS_FILTER_ALL;
	historyFilterMenuState = {
		models,
		visibleModels,
		chatOptions,
		chats,
		endpoints,
		credentials,
		currentChatId
	};
	const labelMap = {
		requestType: requestTypeLabel(historyFilters.requestType),
		model: historyFilters.model === "__all__" ? "全部" : historyFilters.model,
		chat: historyFilters.chat === "__all__" ? "全部" : historyFilters.chat === "__current_chat__" ? "当前对话" : chatOptions.find((option) => option.id === historyFilters.chat)?.label || historyFilters.chat,
		endpoint: historyFilters.endpoint === "__all__" ? "全部" : historyFilters.endpoint === "__unknown__" ? "未记录接入" : endpoints.find((option) => option.id === historyFilters.endpoint)?.label || historyFilters.endpoint,
		credential: historyFilters.credential === "__all__" ? "全部" : historyFilters.credential === "__unknown__" ? "未识别密钥" : credentials.find((option) => option.id === historyFilters.credential)?.label || historyFilters.credential
	};
	for (const kind of [
		"requestType",
		"model",
		"chat",
		"endpoint",
		"credential"
	]) {
		const label = doc.getElementById(historyFilterId(kind, "label"));
		if (label) {
			label.textContent = labelMap[kind];
			label.title = labelMap[kind];
		}
		const dropdown = doc.getElementById(historyFilterId(kind, "dropdown"));
		if (!dropdown) continue;
		if (dropdown.style.display === "block") paintHistoryFilterDropdown(kind);
		else dropdown.innerHTML = "";
	}
	writeFilterPrefs({ history: {
		requestType: historyFilters.requestType,
		model: historyFilters.model,
		chat: historyFilters.chat,
		endpoint: historyFilters.endpoint,
		credential: historyFilters.credential
	} });
}
function filteredHistoryForDisplay(history) {
	return filterStatsHistory(history, {
		requestType: historyFilters.requestType,
		model: historyFilters.model,
		chat: historyFilters.chat,
		endpoint: historyFilters.endpoint,
		credential: historyFilters.credential
	});
}
/**
* 历史页「重置筛选 / 清除筛选」的唯一实现：五维回全部、关掉下拉、按新条件重画（顺带落盘偏好）。
* 工具栏与空态两枚按钮都调这里，避免两份逻辑漂移。
*/
function applyHistoryFilterReset(doc) {
	resetHistoryFilters();
	closeHistoryFilterDropdowns();
	renderHistory(doc, getSelectedSave());
}
function bindHistoryFilters(doc) {
	for (const [kind, selector] of [
		["requestType", "#aus-history-type-btn"],
		["model", "#aus-history-model-btn"],
		["chat", "#aus-history-chat-btn"],
		["endpoint", "#aus-history-endpoint-btn"],
		["credential", "#aus-history-credential-btn"]
	]) {
		const button = doc.querySelector(selector);
		const dropdown = doc.getElementById(historyFilterId(kind, "dropdown"));
		if (!button || !dropdown) continue;
		button.onclick = () => {
			const willOpen = dropdown.style.display !== "block";
			closeHistoryFilterDropdowns();
			if (!willOpen) return;
			renderHistoryFilters(historyFilterBase);
			paintHistoryFilterDropdown(kind);
			dropdown.style.display = "block";
			positionFilterDropdown(button, dropdown);
		};
	}
	const historyResetBtn = doc.querySelector("#aus-history-filter-host #aus-history-filter-reset");
	if (historyResetBtn) historyResetBtn.onclick = () => applyHistoryFilterReset(doc);
	doc.addEventListener("click", (event) => {
		if (!event.target.closest("#aus-history-filter-host")) closeHistoryFilterDropdowns();
	});
}
var activeHistoryDetailTs = null;
var activeHistoryDetailPanel = null;
var activeHistoryDetailHost = null;
var activeHistoryDetailBtn = null;
var historyDetailClosing = false;
var historyDetailCloseTimer = null;
/**
* 窄屏详情是「二级页」：打开时把列表与筛选栏整体封住（遮罩 + inert），
* 点上方即返回列表。桌面是并排抽屉，列表照常可点，所以只认窄屏；
* inert 拿不到（旧内核）时由遮罩兜底，键盘焦点也不会落进被盖住的区域。
*/
function syncHistoryDetailInteraction(doc) {
	const main = doc.getElementById("aus-main");
	if (!main) return;
	const locked = activeHistoryDetailPanel !== null && isNarrowPanel(doc);
	try {
		if (locked) {
			main.setAttribute("inert", "");
			main.setAttribute("aria-hidden", "true");
		} else {
			main.removeAttribute("inert");
			main.removeAttribute("aria-hidden");
		}
	} catch {}
}
function resetHistoryDetailState(doc, clearBody = false) {
	cancelHistoryDetailClose(doc);
	try {
		const body = doc.getElementById("aus-history-detail-body");
		if (body && clearBody) body.innerHTML = "";
		const drawer = doc.getElementById("aus-history-detail");
		if (drawer) drawer.style.display = "none";
		const content = doc.getElementById("aus-content-body");
		if (content) content.classList.remove("has-history-detail");
	} catch {}
	activeHistoryDetailTs = null;
	activeHistoryDetailPanel = null;
	activeHistoryDetailHost = null;
	activeHistoryDetailBtn = null;
	syncHistoryDetailInteraction(doc);
}
/**
* 撤掉正在播放的收起动画：清兜底定时器、摘掉 is-closing。
* 重新打开 / 立即关闭 / 状态复位都先走这一步，避免半个透明度留在 DOM 上。
*/
function cancelHistoryDetailClose(doc) {
	if (historyDetailCloseTimer) {
		try {
			clearTimeout(historyDetailCloseTimer);
		} catch {}
		historyDetailCloseTimer = null;
	}
	historyDetailClosing = false;
	try {
		doc.getElementById("aus-history-detail")?.classList.remove("is-closing");
		doc.getElementById("aus-content-body")?.classList.remove("is-closing");
	} catch {}
}
/**
* 入口按钮原本的三项内联样式。历史卡上有两枚入口——「详情」是黑底白字、
* 「对比」是白底描边，收起时按原样还回去，不能统一刷成黑底（否则点过一次
* 对比，那枚按钮就永远黑着）。列表重绘会换掉节点，WeakMap 随旧节点一起回收。
*/
var detailEntryStyle = /* @__PURE__ */ new WeakMap();
/** 真正收尾：把面板搬回列表原位、恢复内联样式与按钮文案，再清状态。 */
function finishHistoryDetailClose(doc) {
	cancelHistoryDetailClose(doc);
	const panel = activeHistoryDetailPanel;
	const host = activeHistoryDetailHost;
	if (panel) {
		try {
			if (panel.parentElement && panel.parentElement.id === "aus-history-detail-body" && host) host.appendChild(panel);
		} catch {}
		panel.style.display = "none";
		panel.style.flexDirection = "column";
		panel.style.maxHeight = "min(520px,60vh)";
		panel.style.overflowY = "auto";
		panel.style.overflowX = "hidden";
		panel.style.marginTop = "8px";
		panel.style.borderTop = "1px solid var(--ds-border)";
		panel.style.paddingTop = "8px";
	}
	const btn = activeHistoryDetailBtn;
	if (btn && btn.isConnected) {
		btn.textContent = btn.getAttribute("data-label") || "详情";
		const saved = detailEntryStyle.get(btn);
		if (saved) {
			btn.style.background = saved.background;
			btn.style.color = saved.color;
			btn.style.borderColor = saved.borderColor;
		} else {
			btn.style.background = "var(--ds-black)";
			btn.style.color = "var(--ds-black-text)";
			btn.style.borderColor = "var(--ds-black)";
		}
	}
	resetHistoryDetailState(doc);
}
/**
* 收起历史详情。默认播收起动画（桌面右滑淡出、窄屏下滑退场，遮罩同步淡出）；
* immediate=true 时不播——切页、返回键关面板、重绘前的清理都是「这一下就要干净」的场景。
*/
function closeHistoryDetail(doc, immediate = false) {
	if (!activeHistoryDetailPanel) {
		resetHistoryDetailState(doc);
		return;
	}
	if (immediate) {
		finishHistoryDetailClose(doc);
		return;
	}
	if (historyDetailClosing) return;
	const drawer = doc.getElementById("aus-history-detail");
	if (!(!immediate && !!drawer && drawer.style.display !== "none" && !prefersReducedMotion())) {
		finishHistoryDetailClose(doc);
		return;
	}
	historyDetailClosing = true;
	try {
		drawer.classList.add("is-closing");
		doc.getElementById("aus-content-body")?.classList.add("is-closing");
	} catch {}
	const settle = (ev) => {
		if (ev && ev.target !== drawer) return;
		if (!historyDetailClosing) return;
		try {
			drawer.removeEventListener("animationend", settle);
		} catch {}
		finishHistoryDetailClose(doc);
	};
	try {
		drawer.addEventListener("animationend", settle);
	} catch {}
	try {
		historyDetailCloseTimer = setTimeout(settle, 280);
	} catch {
		settle();
	}
}
/**
* 切换详情 Tab：选中态、内容显隐、惰性填充三件事的唯一实现。
* 打开抽屉时也要能直接落到「对比」，所以不能只写在 Tab 的点击回调里。
*/
function activateDetailTab(doc, root, tab, ts) {
	const name = tab || "req";
	root.querySelectorAll(".aus-tab-btn").forEach((b) => b.removeAttribute("data-active"));
	const active = root.querySelector(".aus-tab-btn[data-tab=\"" + name + "\"]");
	if (active) active.setAttribute("data-active", "1");
	root.querySelectorAll(".aus-tab-content").forEach((c) => {
		c.style.display = "none";
	});
	const target = root.querySelector("[data-content=\"" + name + "-" + ts + "\"]");
	if (target) target.style.display = "block";
	fillDetailTab(doc, root, name, ts);
}
/**
* 按入口定位抽屉的滚动位置，每次打开都重新算，不继承上一次的滚动位置。
* 滚动容器是 #aus-history-detail-body，上半屏全是 16 个字段的卡片：
* 「详情」落在顶部（四块基础信息），其余 Tab（历史卡的「对比」）把 Tab 栏贴到容器顶部。
*/
function positionDetailScroll(doc, panel, tab) {
	const body = doc.getElementById("aus-history-detail-body");
	if (!body) return;
	if (!tab || tab === "req") {
		try {
			body.scrollTop = 0;
		} catch {}
		return;
	}
	const tabs = panel.querySelector(".aus-dt-tabs");
	if (!tabs) return;
	const apply = () => {
		if (!tabs.isConnected) return;
		const delta = tabs.getBoundingClientRect().top - body.getBoundingClientRect().top;
		if (!Number.isFinite(delta)) return;
		const next = Math.max(0, body.scrollTop + delta - 2);
		if (Math.abs(next - body.scrollTop) > 1) body.scrollTop = next;
	};
	try {
		body.scrollTop = 0;
	} catch {}
	apply();
	try {
		if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => requestAnimationFrame(apply));
		else setTimeout(apply, 16);
	} catch {}
	try {
		setTimeout(apply, 260);
	} catch {}
	try {
		if (typeof ResizeObserver === "function") {
			const ro = new ResizeObserver(() => apply());
			ro.observe(panel);
			setTimeout(() => {
				try {
					ro.disconnect();
				} catch {}
			}, 1200);
		}
	} catch {}
}
function openHistoryDetail(doc, panel, btn, tab = "req") {
	const ts = btn.getAttribute("data-ts") || "";
	if (activeHistoryDetailTs === ts && activeHistoryDetailPanel === panel) {
		closeHistoryDetail(doc, true);
		return;
	}
	if (activeHistoryDetailPanel && activeHistoryDetailPanel !== panel) closeHistoryDetail(doc, true);
	cancelHistoryDetailClose(doc);
	const body = doc.getElementById("aus-history-detail-body");
	const drawer = doc.getElementById("aus-history-detail");
	const title = doc.getElementById("aus-history-detail-title");
	if (!body || !drawer) return;
	activeHistoryDetailHost = panel.parentElement;
	activeHistoryDetailTs = ts;
	activeHistoryDetailPanel = panel;
	activeHistoryDetailBtn = btn;
	panel.style.display = "flex";
	panel.style.flexDirection = "column";
	panel.style.maxHeight = "none";
	panel.style.overflow = "visible";
	panel.style.marginTop = "0";
	panel.style.borderTop = "none";
	panel.style.paddingTop = "0";
	try {
		body.appendChild(panel);
	} catch {}
	const sub = doc.getElementById("aus-history-detail-sub");
	const modelName = btn.getAttribute("data-model") || "记录详情";
	const recordTime = btn.getAttribute("data-time") || "";
	if (title) title.textContent = modelName;
	if (sub) {
		sub.textContent = recordTime;
		sub.style.display = recordTime ? "" : "none";
	}
	btn.textContent = "收起";
	if (!detailEntryStyle.has(btn)) detailEntryStyle.set(btn, {
		background: btn.style.background,
		color: btn.style.color,
		borderColor: btn.style.borderColor
	});
	btn.style.background = "var(--ds-card-inner)";
	btn.style.color = "var(--ds-text)";
	btn.style.borderColor = "var(--ds-black)";
	drawer.style.display = "flex";
	const content = doc.getElementById("aus-content-body");
	if (content) content.classList.add("has-history-detail");
	activateDetailTab(doc, panel, tab, ts);
	positionDetailScroll(doc, panel, tab);
	syncHistoryDetailInteraction(doc);
}
/**
* 在重绘列表期间保持 #aus-main 的滚动位置不变：翻页、异步补齐全量数据都只换内容，
* 不允许把页面滚到别处（旧实现用 scrollIntoView 把列表拽回顶部）。
*/
/** 详情原文缓存：键是详情库的 key，重绘历史列表时整体失效 */
var detailBlobCache = /* @__PURE__ */ new Map();
/** 已挂载的 JSON 树句柄：重绘时统一销毁，避免旧节点上的事件委托残留 */
var detailTreeHandles = [];
function releaseDetailTrees() {
	for (const handle of detailTreeHandles) try {
		handle.destroy();
	} catch {}
	detailTreeHandles = [];
}
/** 重绘历史列表前调用：DOM 会被整体替换，树句柄与原文缓存一起作废 */
function clearDetailCache() {
	releaseDetailTrees();
	detailBlobCache.clear();
}
function detailHint(doc, text) {
	const el = doc.createElement("div");
	el.className = "aus-dt-hint";
	el.textContent = text;
	return el;
}
function detailEmpty(doc, text) {
	const el = doc.createElement("div");
	el.className = "aus-dt-empty";
	el.textContent = text;
	return el;
}
/** 一段原文的字数说明；归档时被上限截断的记录要显性说明，不能让人以为是完整数据 */
function detailSideNote(side) {
	if (!side) return "";
	return (Number(side.chars) || (typeof side.body === "string" ? side.body.length : 0)).toLocaleString() + " 字符" + (side.truncated ? "（已达单条上限，尾部未保存）" : "");
}
/** 详情块：一行工具条（标题 + 说明 + 右侧操作）+ 内容区 */
function makeDetailBlock(doc, parent, title, note) {
	const wrap = doc.createElement("div");
	wrap.className = "aus-dt-doc";
	const bar = doc.createElement("div");
	bar.className = "aus-dt-tools";
	if (title) {
		const t = doc.createElement("span");
		t.className = "aus-dt-tools-title";
		t.textContent = title;
		bar.appendChild(t);
	}
	if (note) {
		const n = doc.createElement("span");
		n.className = "aus-dt-tools-note";
		n.textContent = note;
		bar.appendChild(n);
	}
	const gap = doc.createElement("span");
	gap.className = "aus-dt-tools-gap";
	bar.appendChild(gap);
	wrap.appendChild(bar);
	parent.appendChild(wrap);
	return {
		wrap,
		bar
	};
}
function addDetailTool(doc, bar, label, onClick) {
	const btn = doc.createElement("button");
	btn.type = "button";
	btn.className = "aus-dt-tool";
	btn.textContent = label;
	btn.addEventListener("click", onClick);
	bar.appendChild(btn);
	return btn;
}
function addCopyTool(doc, bar, getText) {
	const btn = addDetailTool(doc, bar, "复制", () => {
		const text = getText();
		const clip = globalThis.navigator?.clipboard;
		if (!clip?.writeText) return;
		clip.writeText(text).then(() => {
			btn.textContent = "已复制";
			setTimeout(() => {
				btn.textContent = "复制";
			}, 1500);
		}).catch(() => {});
	});
}
function addDownloadTool(doc, bar, getText, filename) {
	addDetailTool(doc, bar, "下载", () => {
		try {
			const blob = new Blob([getText()], { type: "application/json" });
			const url = URL.createObjectURL(blob);
			const a = doc.createElement("a");
			a.href = url;
			a.download = filename;
			doc.body.appendChild(a);
			a.click();
			a.remove();
			setTimeout(() => {
				try {
					URL.revokeObjectURL(url);
				} catch {}
			}, 4e3);
		} catch {}
	});
}
/** 挂一棵可折叠 JSON 树，配展开 / 收起 / 复制 / 下载 */
function mountDetailJson(doc, parent, value, options = {}) {
	const { bar } = makeDetailBlock(doc, parent, options.title, options.note);
	const ref = { handle: null };
	addDetailTool(doc, bar, "展开全部", () => {
		try {
			ref.handle?.expandAll();
		} catch {}
	});
	addDetailTool(doc, bar, "收起全部", () => {
		try {
			ref.handle?.collapseAll();
		} catch {}
	});
	const textOf = () => {
		if (ref.handle) try {
			return ref.handle.rawText();
		} catch {}
		try {
			return JSON.stringify(value, null, 2);
		} catch {
			return String(value);
		}
	};
	addCopyTool(doc, bar, textOf);
	if (options.filename) addDownloadTool(doc, bar, textOf, options.filename);
	const handle = createJsonTree(doc, value, { expandDepth: 1 });
	ref.handle = handle;
	detailTreeHandles.push(handle);
	parent.appendChild(handle.element);
}
/** 挂一段等宽纯文本（非 JSON 的原文走这里，复制 / 下载仍拿全量） */
function mountDetailText(doc, parent, text, options = {}) {
	const { wrap, bar } = makeDetailBlock(doc, parent, options.title, options.note);
	addCopyTool(doc, bar, () => text);
	if (options.filename) addDownloadTool(doc, bar, () => text, options.filename);
	const pre = doc.createElement("pre");
	pre.className = "aus-dt-pre";
	pre.textContent = text;
	wrap.appendChild(pre);
}
/** 默认收起的折叠块（details 原生折叠，展开时才真正铺开内容） */
function mountDetailFold(doc, parent, title, note, fill) {
	const fold = doc.createElement("details");
	fold.className = "aus-dt-fold";
	const sum = doc.createElement("summary");
	sum.className = "aus-dt-fold-sum";
	sum.textContent = note ? title + " · " + note : title;
	fold.appendChild(sum);
	parent.appendChild(fold);
	const host = doc.createElement("div");
	host.className = "aus-dt-fold-body";
	fold.appendChild(host);
	fill(host);
}
/** 把 SSE 原文逐帧拆成可折叠的 JSON 数组；不是 SSE 就返回 null */
function parseSseFrames(raw) {
	const frames = [];
	let touched = false;
	for (const line of String(raw || "").split("\n")) {
		const t = line.trim();
		if (!t.startsWith("data:")) continue;
		touched = true;
		const payload = t.slice(5).trim();
		if (!payload || payload === "[DONE]") {
			frames.push(payload || "[DONE]");
			continue;
		}
		const parsed = jsonParseSafe(payload);
		frames.push(parsed.ok ? parsed.value : payload);
	}
	return touched ? frames : null;
}
function renderRequestTab(doc, slot, entry, blob) {
	const bodySide = blob?.request || null;
	const headSide = blob?.requestHeaders || null;
	const stamp = String(entry?.timestamp || "");
	if (!bodySide && !headSide) {
		slot.appendChild(detailHint(doc, "这条记录没有归档完整原文（早于本次更新，或已超出最近 5 条的保留窗口），下面是当时保存的摘要。"));
		const legacy = entry?.fullRequest;
		if (legacy) mountDetailJson(doc, slot, legacy, {
			title: "请求参数摘要",
			filename: "request-" + stamp + ".json"
		});
		else if (entry?.raw_usage) mountDetailJson(doc, slot, entry.raw_usage, {
			title: "Raw 用量",
			filename: "usage-" + stamp + ".json"
		});
		else slot.appendChild(detailEmpty(doc, "（原文已清理，仅保留统计）"));
		return;
	}
	if (bodySide) {
		const parsed = jsonParseSafe(bodySide.body);
		if (parsed.ok) mountDetailJson(doc, slot, parsed.value, {
			title: "请求体",
			note: detailSideNote(bodySide),
			filename: "request-" + stamp + ".json"
		});
		else mountDetailText(doc, slot, bodySide.body, {
			title: "请求体（原文，非 JSON）",
			note: detailSideNote(bodySide),
			filename: "request-" + stamp + ".txt"
		});
	} else slot.appendChild(detailHint(doc, "这条记录只归档了请求头，没有请求体。"));
	if (headSide) mountDetailFold(doc, slot, "请求头（密钥已打码）", detailSideNote(headSide), (host) => {
		const parsed = jsonParseSafe(headSide.body);
		if (parsed.ok) mountDetailJson(doc, host, parsed.value, { filename: "request-headers-" + stamp + ".json" });
		else mountDetailText(doc, host, headSide.body, {});
	});
}
function renderResponseTab(doc, slot, entry, blob) {
	const side = blob?.response || null;
	const summary = typeof entry?.fullResponse === "string" ? entry.fullResponse : entry?.fullResponse ? JSON.stringify(entry.fullResponse) : "";
	const raw = side && side.body ? side.body : summary;
	const stamp = String(entry?.timestamp || "");
	if (!raw) {
		slot.appendChild(detailEmpty(doc, "（原文已清理——仅最近 5 条保留，其余仅统计可用）"));
		return;
	}
	if (!side) slot.appendChild(detailHint(doc, "这条记录只有当时保存的响应摘要（可能已截断），完整原文没有归档。"));
	const chars = raw.length.toLocaleString() + " 字符";
	mountDetailText(doc, slot, prettyFullResponse(raw), {
		title: "合并后的响应",
		note: chars,
		filename: "response-merged-" + stamp + ".txt"
	});
	const frames = parseSseFrames(raw);
	if (frames) mountDetailFold(doc, slot, "原始响应帧", frames.length + " 帧", (host) => {
		mountDetailJson(doc, host, frames, {
			note: "逐帧保留上游原字段",
			filename: "response-frames-" + stamp + ".json"
		});
	});
	mountDetailFold(doc, slot, "响应原文", chars, (host) => {
		mountDetailText(doc, host, raw, { filename: "response-raw-" + stamp + ".txt" });
	});
}
function renderUsageTab(doc, slot, entry, blob) {
	const usage = blob && blob.usage !== null && blob.usage !== void 0 ? blob.usage : entry?.raw_usage ?? null;
	if (usage === null || usage === void 0) {
		slot.appendChild(detailEmpty(doc, "（这条记录没有可用的 Raw 用量）"));
		return;
	}
	if (!blob?.usage) slot.appendChild(detailHint(doc, "这条记录没有归档用量原对象，下面是热区里保存的摘要。"));
	mountDetailJson(doc, slot, usage, {
		title: "Raw 用量（上游原对象）",
		filename: "usage-" + String(entry?.timestamp || "") + ".json"
	});
}
function renderMessagesTab(doc, slot, entry, blob) {
	const stamp = String(entry?.timestamp || "");
	let messages = null;
	if (blob?.request?.body) {
		const parsed = jsonParseSafe(blob.request.body);
		if (parsed.ok) {
			const list = parsed.value?.messages;
			if (Array.isArray(list) && list.length) messages = list;
		}
	}
	const fromArchive = messages !== null;
	if (!fromArchive) messages = entry?.messages || null;
	if (messages === null || messages === void 0) {
		slot.appendChild(detailEmpty(doc, "（原文已清理——仅最近 5 条保留，其余仅统计可用）"));
		return;
	}
	const count = Array.isArray(messages) ? messages.length : 0;
	if (fromArchive) mountDetailJson(doc, slot, messages, {
		title: "完整消息列表（来自归档请求体）",
		note: count + " 条",
		filename: "messages-" + stamp + ".json"
	});
	else {
		slot.appendChild(detailHint(doc, "这条记录没有归档请求体，下面是当时保存的截断版本（每条正文最多 600 字）。"));
		mountDetailJson(doc, slot, messages, {
			title: "消息列表（截断摘要）",
			note: count + " 条",
			filename: "messages-" + stamp + ".json"
		});
	}
}
var DETAIL_TAB_RENDERERS = {
	req: renderRequestTab,
	res: renderResponseTab,
	raw: renderUsageTab,
	msg: renderMessagesTab,
	diff: renderCompareTab
};
/** 按 Tab 惰性填充内容：同一个槽只填一次，重复切 Tab 直接复用已有 DOM */
async function fillDetailTab(doc, root, tab, ts) {
	const slot = root.querySelector("[data-content=\"" + tab + "-" + ts + "\"]");
	if (!slot || slot.getAttribute("data-filled") === "1") return;
	slot.setAttribute("data-filled", "1");
	slot.innerHTML = "";
	const loading = detailEmpty(doc, "正在读取完整原文…");
	slot.appendChild(loading);
	let entry = null;
	let blob = null;
	try {
		entry = await repository.getHistoryEntry(ts);
		const key = entry ? String(entry?.detailKey || "") : "";
		if (key) {
			if (detailBlobCache.has(key)) blob = detailBlobCache.get(key) || null;
			else {
				blob = await getDetail(key);
				detailBlobCache.set(key, blob);
			}
		}
	} catch {}
	if (slot.isConnected === false) return;
	if (!entry) {
		loading.textContent = "这条记录已经不存在了（可能刚被删除或超出保留窗口）。";
		return;
	}
	slot.innerHTML = "";
	const render = DETAIL_TAB_RENDERERS[tab] || renderRequestTab;
	try {
		render(doc, slot, entry, blob);
	} catch (error) {
		slot.appendChild(detailEmpty(doc, "原文渲染失败：" + String(error?.message || error)));
	}
}
function keepMainScrollPosition(doc, fn) {
	const scroller = doc.getElementById("aus-main");
	const top = scroller ? scroller.scrollTop : 0;
	const left = scroller ? scroller.scrollLeft : 0;
	fn();
	if (!scroller) return;
	const restore = () => {
		try {
			scroller.scrollTop = top;
			scroller.scrollLeft = left;
		} catch {}
	};
	restore();
	try {
		const view = doc.defaultView;
		if (view && view.requestAnimationFrame) view.requestAnimationFrame(restore);
		else setTimeout(restore, 0);
	} catch {
		setTimeout(restore, 0);
	}
}
/** 单条历史记录的隐藏详情 HTML：只在用户点开「详情 / 对比」时按需构建，切页/重绘列表不再解析 30 份详情。 */
function historyDetailPanelHTML(h) {
	const total = h.total_tokens || 1;
	const hp = (h.cache_hit_tokens || 0) / total * 100;
	const mp = (h.cache_miss_tokens || 0) / total * 100;
	const op = (h.completion_tokens || 0) / total * 100;
	const hps = hp.toFixed(1), mps = mp.toFixed(1), ops = op.toFixed(1);
	const fmtMoney = (v, d = 4) => {
		try {
			return formatMoney(v || 0, d);
		} catch {
			return "¥" + (v || 0).toFixed(d) + " CNY";
		}
	};
	const c6 = fmtMoney(h.cost || 0, 6);
	const in6 = fmtMoney(h.input_cost || 0, 6);
	const out6 = fmtMoney(h.output_cost || 0, 6);
	const tokUnit = tokenUnitOf(state$2.settings);
	const tok = (v) => formatToken(v, tokUnit);
	const badge = historyBadgeOf(h);
	const isEstimated = isEstimatedEntry(h);
	const estTag = isEstimated ? "<span style=\"margin-left:4px;padding:0 4px;border-radius:4px;font-size:10px;font-weight:600;background:var(--ds-yellow-bg);color:var(--ds-yellow);\">估算</span>" : "";
	const recordStateText = badge.kind === "interrupted-user" ? isEstimated ? "用户中断（token 为本地估算）" : "用户中断（已记录输出）" : badge.kind === "interrupted-upstream" ? isEstimated ? "上游中断（token 为本地估算）" : "上游中断（已记录输出）" : isEstimated ? "本地估算（上游未返回用量）" : "正常（上游用量）";
	const recordDate = new Date(h.timestamp);
	const recordDateText = recordDate.toLocaleDateString("zh-CN");
	const recordTimeText = recordDate.toLocaleTimeString("zh-CN", { hour12: false });
	return `
      <div class="aus-detail-panel" data-detail="${h.timestamp}" style="display:none;">
              <div class="aus-dt-row">
                <section class="aus-dt-block">
                  <div class="aus-dt-head">基础信息</div>
                  <div class="aus-dt-grid">
                    <div class="aus-dt-item is-wide"><span class="aus-dt-label">模型</span><span class="aus-dt-val">${esc$3(h.model || "—")}${h.modelFallback ? "<span style=\"margin-left:4px;color:var(--ds-text-3);font-size:var(--aus-fs-xs);\">（请求未带模型名，兜底取值）</span>" : ""}</span></div>
                    <div class="aus-dt-item is-wide"><span class="aus-dt-label">请求来源</span><span class="aus-dt-val">${esc$3(originTextOf(h))}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">记录状态</span><span class="aus-dt-val">${esc$3(recordStateText)}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">时段</span><span class="aus-dt-val">${h.priceType === "new-peak" || h.priceType === "wallet-peak" ? "高峰" : h.priceType === "new-offpeak" || h.priceType === "wallet-offpeak" ? "非高峰" : h.priceType === "unpriced" ? "待定价" : "旧价格"}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">计价来源</span><span class="aus-dt-val">${esc$3(pricingSourceLabel(h.pricingSource))}</span></div>
                    <div class="aus-dt-item is-wide"><span class="aus-dt-label">钱包</span><span class="aus-dt-val">${esc$3(repository.getWallet(String(h.walletId || ""))?.name || h.endpointLabel || "未归属钱包")}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">日期</span><span class="aus-dt-val">${esc$3(recordDateText)}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">时间</span><span class="aus-dt-val">${esc$3(recordTimeText)}</span></div>
                  </div>
                </section>
                <section class="aus-dt-block">
                  <div class="aus-dt-head">性能</div>
                  <div class="aus-dt-grid">
                    <div class="aus-dt-item"><span class="aus-dt-label">耗时</span><span class="aus-dt-val">${((h.duration || 0) / 1e3).toFixed(1)}s</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">首字延迟</span><span class="aus-dt-val">${(h.ttft || 0) > 0 ? ((h.ttft || 0) / 1e3).toFixed(1) + "s" : "—"}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">速率</span><span class="aus-dt-val" style="color:${(h.tokenRate || 0) > 0 ? "var(--ds-green)" : "var(--ds-text-3)"};" title="${esc$3(rateTitle(h))};">${rateText(h, h.streamed === false ? "非流式" : "—")}${rateBadgeText(h) ? `<span style="margin-left:4px;padding:0 4px;border-radius:4px;font-size:10px;font-weight:600;background:var(--ds-card);color:var(--ds-text-2);">${rateBadgeText(h)}</span>` : ""}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">思维链耗时</span><span class="aus-dt-val">${(h.thinkTime || 0) > 0 ? ((h.thinkTime || 0) / 1e3).toFixed(1) + "s" : "—"}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">思维链占比</span><span class="aus-dt-val">${(() => {
		const comp = h.completion_tokens || 0, th = h.thinkTokens || 0;
		if (!comp || !th) return "—";
		return (th / comp * 100).toFixed(1) + "%";
	})()}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">是否截断</span><span class="aus-dt-val" style="color:${isTruncatedOf(h) ? "var(--ds-red)" : "var(--ds-text)"};">${isTruncatedOf(h) ? "是 (" + esc$3(h.finishReason || "length") + ")" : "否"}</span></div>
                  </div>
                </section>
              </div>
              <div class="aus-dt-row">
                <section class="aus-dt-block">
                  <div class="aus-dt-head">Token 消耗</div>
                  <div class="aus-dt-bar" title="命中 ${hps}% · 未命中 ${mps}% · 输出 ${ops}%">
                    <div style="width:${hp}%;background:var(--aus-token-hit);"></div>
                    <div style="width:${mp}%;background:var(--aus-token-miss);"></div>
                    <div style="width:${op}%;background:var(--aus-token-output);"></div>
                  </div>
                  <div class="aus-dt-grid">
                    <div class="aus-dt-item"><span class="aus-dt-label"><span class="aus-token-dot" style="background:var(--aus-token-hit);"></span>缓存命中</span><span class="aus-dt-val">${tok(h.cache_hit_tokens || 0)}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label"><span class="aus-token-dot" style="background:var(--aus-token-miss);"></span>缓存未命中</span><span class="aus-dt-val">${tok(h.cache_miss_tokens || 0)}${estTag}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label"><span class="aus-token-dot" style="background:var(--aus-token-output);"></span>输出 Token</span><span class="aus-dt-val">${tok(h.completion_tokens || 0)}${estTag}</span></div>
                    <div class="aus-dt-item"><span class="aus-dt-label">总 Token</span><span class="aus-dt-val is-strong">${tok(h.total_tokens || 0)}${estTag}</span></div>
                    <div class="aus-dt-item is-wide"><span class="aus-dt-label">思维链 Token</span><span class="aus-dt-val">${tok(h.thinkTokens || 0)}</span></div>
                  </div>
                </section>
                <section class="aus-dt-block">
                  <div class="aus-dt-head">费用明细</div>
                  <div class="aus-dt-cost">
                    <div class="aus-dt-cost-row"><span class="aus-dt-label">输入费用</span><span class="aus-dt-cost-val">${in6}</span></div>
                    <div class="aus-dt-cost-row"><span class="aus-dt-label">输出费用</span><span class="aus-dt-cost-val">${out6}</span></div>
                    <div class="aus-dt-cost-row is-total"><span>总费用</span><span class="aus-dt-cost-val">${c6}</span></div>
                  </div>
                </section>
              </div>
              <div class="aus-dt-tabs" role="tablist">
                <button class="aus-tab-btn" data-tab="req" data-ts="${h.timestamp}" data-active="1" role="tab">请求参数</button>
                <button class="aus-tab-btn" data-tab="res" data-ts="${h.timestamp}" role="tab">完整响应</button>
                <button class="aus-tab-btn" data-tab="raw" data-ts="${h.timestamp}" role="tab">Raw 用量</button>
                <button class="aus-tab-btn" data-tab="msg" data-ts="${h.timestamp}" role="tab">消息内容</button>
                <button class="aus-tab-btn" data-tab="diff" data-ts="${h.timestamp}" role="tab">对比</button>
                <button class="aus-dt-wide-btn" type="button" data-ts="${h.timestamp}" title="把详情抽屉加宽，方便看长 JSON">加宽</button>
              </div>
              <div class="aus-tab-content aus-dt-docs" data-content="req-${h.timestamp}" style="display:block;"></div>
              <div class="aus-tab-content aus-dt-docs" data-content="res-${h.timestamp}" style="display:none;"></div>
              <div class="aus-tab-content aus-dt-docs" data-content="raw-${h.timestamp}" style="display:none;"></div>
              <div class="aus-tab-content aus-dt-docs" data-content="msg-${h.timestamp}" style="display:none;"></div>
              <div class="aus-tab-content aus-dt-docs" data-content="diff-${h.timestamp}" style="display:none;"></div>
      </div>
  `;
}
/** 当前已渲染列表的轻量记录索引：懒创建详情面板时按 timestamp 取回整条记录。 */
var historyRenderedEntries = /* @__PURE__ */ new Map();
function bindHistoryDetailPanel(doc, panel) {
	panel.querySelectorAll(".aus-tab-btn").forEach((btn) => {
		btn.addEventListener("click", () => {
			const el = btn;
			const ts = el.getAttribute("data-ts") || "";
			const tab = el.getAttribute("data-tab") || "req";
			const root = el.closest(".aus-detail-panel");
			if (!root) return;
			activateDetailTab(doc, root, tab, ts);
		});
	});
	panel.querySelectorAll(".aus-dt-wide-btn").forEach((btn) => {
		btn.addEventListener("click", () => {
			const drawer = doc.getElementById("aus-history-detail");
			if (!drawer) return;
			if (drawer.getAttribute("data-wide") === "1") {
				drawer.removeAttribute("data-wide");
				btn.removeAttribute("data-active");
			} else {
				drawer.setAttribute("data-wide", "1");
				btn.setAttribute("data-active", "1");
			}
		});
	});
}
/** 打开详情前才把面板补进对应历史卡；已创建（收起过）的复用同一节点。 */
function ensureHistoryDetailPanel(doc, ts) {
	const host = doc.getElementById("aus-history");
	if (!host) return null;
	const card = host.querySelector(".aus-history-card[data-history-ts=\"" + ts + "\"]");
	if (!card) return null;
	let panel = card.querySelector("[data-detail=\"" + ts + "\"]");
	if (panel) return panel;
	const entry = historyRenderedEntries.get(String(ts));
	if (!entry) return null;
	try {
		card.insertAdjacentHTML("beforeend", historyDetailPanelHTML(entry));
	} catch {
		return null;
	}
	panel = card.querySelector("[data-detail=\"" + ts + "\"]");
	if (panel) bindHistoryDetailPanel(doc, panel);
	return panel;
}
function renderHistoryInner(doc, fullHist) {
	const host = doc.getElementById("aus-history");
	if (!host) return;
	historyRenderedEntries.clear();
	const reopenDetailTs = activeHistoryDetailTs;
	resetHistoryDetailState(doc, true);
	clearDetailCache();
	const total = fullHist.length;
	if (!total) {
		host.innerHTML = `<div style="text-align:center;padding:24px;color:var(--ds-text-3);font-size:var(--aus-fs-base);line-height:1.8;">当前筛选无记录<br/><button id="aus-history-empty-reset" style="margin-top:8px;padding:6px 12px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;">清除筛选</button></div>`;
		const reset = host.querySelector("#aus-history-empty-reset");
		if (reset) reset.onclick = () => applyHistoryFilterReset(doc);
		return;
	}
	const totalPages = Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE));
	if (historyPage > totalPages) historyPage = totalPages;
	if (historyPage < 1) historyPage = 1;
	const start = (historyPage - 1) * HISTORY_PAGE_SIZE;
	const pageHist = fullHist.slice(start, start + HISTORY_PAGE_SIZE);
	const pagerTop = total > HISTORY_PAGE_SIZE ? `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:var(--aus-fs-sm);color:var(--ds-text-2);">
      <span>共 ${total} 条 · 第 ${historyPage}/${totalPages} 页</span>
      <span style="display:flex;gap:6px;">
        <button id="aus-history-prev" ${historyPage <= 1 ? "disabled" : ""} style="padding:4px 10px;border:1px solid var(--ds-border);border-radius:999px;background:${historyPage <= 1 ? "var(--ds-card)" : "var(--ds-card-inner)"};color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:${historyPage <= 1 ? "not-allowed" : "pointer"};opacity:${historyPage <= 1 ? "0.5" : "1"};display:inline-flex;align-items:center;gap:4px;">${icon("chevron-left", 14)} 上一页</button>
        <button id="aus-history-next" ${historyPage >= totalPages ? "disabled" : ""} style="padding:4px 10px;border:1px solid var(--ds-border);border-radius:999px;background:${historyPage >= totalPages ? "var(--ds-card)" : "var(--ds-card-inner)"};color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:${historyPage >= totalPages ? "not-allowed" : "pointer"};opacity:${historyPage >= totalPages ? "0.5" : "1"};display:inline-flex;align-items:center;gap:4px;">下一页 ${icon("chevron-right", 14)}</button>
      </span>
    </div>` : "";
	const pagerBottom = total > HISTORY_PAGE_SIZE ? `<div style="display:flex;justify-content:center;align-items:center;gap:8px;margin-top:10px;font-size:var(--aus-fs-sm);">
      <button id="aus-history-prev-b" ${historyPage <= 1 ? "disabled" : ""} style="padding:4px 12px;border:1px solid var(--ds-border);border-radius:999px;background:${historyPage <= 1 ? "var(--ds-card)" : "var(--ds-card-inner)"};color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:${historyPage <= 1 ? "not-allowed" : "pointer"};opacity:${historyPage <= 1 ? "0.5" : "1"};display:inline-flex;align-items:center;gap:4px;">${icon("chevron-left", 14)} 上一页</button>
      <span style="color:var(--ds-text-2);">第 ${historyPage}/${totalPages} 页</span>
      <button id="aus-history-next-b" ${historyPage >= totalPages ? "disabled" : ""} style="padding:4px 12px;border:1px solid var(--ds-border);border-radius:999px;background:${historyPage >= totalPages ? "var(--ds-card)" : "var(--ds-card-inner)"};color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:${historyPage >= totalPages ? "not-allowed" : "pointer"};opacity:${historyPage >= totalPages ? "0.5" : "1"};display:inline-flex;align-items:center;gap:4px;">下一页 ${icon("chevron-right", 14)}</button>
    </div>` : "";
	host.innerHTML = pagerTop + pageHist.map((h) => {
		const total = h.total_tokens || 1;
		const hp = (h.cache_hit_tokens || 0) / total * 100;
		const mp = (h.cache_miss_tokens || 0) / total * 100;
		const op = (h.completion_tokens || 0) / total * 100;
		const hps = hp.toFixed(1), mps = mp.toFixed(1), ops = op.toFixed(1);
		const fmtMoney = (v, d = 4) => {
			try {
				return formatMoney(v || 0, d);
			} catch {
				return "¥" + (v || 0).toFixed(d) + " CNY";
			}
		};
		const c4 = fmtMoney(h.cost || 0, 4);
		const tokUnit = tokenUnitOf(state$2.settings);
		const tokT = (v) => {
			const full = tokenTitle(v, tokUnit);
			return full ? `<span title="${full} tokens">${formatToken(v, tokUnit)}</span>` : formatToken(v, tokUnit);
		};
		const isAgentRecord = String(h.origin || "") === "agent";
		const agentTurnCount = Number(h.agentModelTurns) || 0;
		const agentStatusKey = String(h.agentStatus || "");
		const agentStatusLabels = {
			completed: "已完成",
			partial_success: "部分完成",
			cancelled: "已取消",
			failed: "失败"
		};
		const badge = historyBadgeOf(h);
		const isEstimated = isEstimatedEntry(h);
		const originTitle = badge.kind === "interrupted-user" ? isEstimated ? "用户中断：上游没给用量，token 为本地估算" : "用户中断：已有输出，按实际输出记录" : badge.kind === "interrupted-upstream" ? isEstimated ? "上游中断：连接异常且未返回用量，token 为本地估算" : "上游中断：连接异常，已记录到中断前的输出" : badge.kind === "estimated" ? "本地估算：上游未返回用量，输入与输出由本地估算得出" : isAgentRecord ? [
			"Agent 模式",
			agentTurnCount > 0 ? agentTurnCount + " 个模型回合" : "",
			agentStatusLabels[agentStatusKey] || ""
		].filter(Boolean).join(" · ") : "常规对话";
		const sourceBadge = sourceBadgeOf(h);
		const sourceBadgeHTML = sourceBadge ? `<span class="aus-source-badge" style="flex-shrink:0;display:inline-block;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:600;line-height:16px;background:${sourceBadge.background};color:${sourceBadge.color};" title="${esc$3(sourceBadge.title)}">${esc$3(sourceBadge.text)}</span>` : "";
		const stateBadgeHTML = shouldShowStateBadge(badge, !!sourceBadge) ? `<span class="aus-origin-badge" title="${esc$3(originTitle)}" style="flex-shrink:0;display:inline-block;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:600;line-height:16px;background:${badge.background};color:${badge.color};">${esc$3(badge.text)}</span>` : "";
		const recordDate = new Date(h.timestamp);
		const recordDateText = recordDate.toLocaleDateString("zh-CN");
		const recordTimeText = recordDate.toLocaleTimeString("zh-CN", { hour12: false });
		historyRenderedEntries.set(String(h.timestamp), h);
		return `
    <div class="aus-history-card" data-history-ts="${h.timestamp}" style="padding:10px 12px;background:var(--ds-card);border-radius:var(--ds-radius-card);margin-bottom:8px;font-size:var(--aus-fs-base);">
      <div class="aus-history-card-head" style="display:flex;justify-content:space-between;align-items:center;">
        <div class="aus-history-card-main" style="min-width:0;flex:1;">
          <div class="aus-history-card-title" style="display:flex;align-items:center;gap:6px;font-weight:600;color:var(--ds-text);white-space:nowrap;overflow:hidden;">${sourceBadgeHTML}${stateBadgeHTML}<span class="aus-history-card-model" title="${esc$3(h.model)}">${esc$3(h.model)}</span><span class="aus-history-card-time">· ${esc$3(localTimeHM(h.timestamp))}</span></div>
          <div style="color:var(--ds-text-2);margin-top:2px;">${tokT(h.prompt_tokens || 0)} in · ${tokT(h.completion_tokens || 0)} out · <span title="${esc$3(rateTitle(h))}">${rateText(h)}</span></div>
        </div>
        <div class="aus-history-card-actions" style="text-align:right;flex-shrink:0;margin-left:8px;display:flex;gap:6px;align-items:center;">
          <div class="aus-history-card-cost">
            <div style="font-weight:700;color:var(--ds-text);">${c4}</div>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="aus-compare-open" data-ts="${h.timestamp}" data-open-tab="diff" data-label="对比" data-model="${esc$3(h.model || "")}" data-time="${esc$3(recordDateText + " " + recordTimeText)}" style="padding:4px 10px;border:1px solid var(--ds-border);border-radius:var(--ds-radius-pill);background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;">对比</button>
            <button class="aus-detail-toggle" data-ts="${h.timestamp}" data-open-tab="req" data-label="详情" data-model="${esc$3(h.model || "")}" data-time="${esc$3(recordDateText + " " + recordTimeText)}" style="padding:4px 10px;border:1px solid var(--ds-black);border-radius:var(--ds-radius-pill);background:var(--ds-black);color:var(--ds-black-text);font-size:var(--aus-fs-sm);cursor:pointer;">详情</button>
          </div>
        </div>
      </div>
      <div style="background:var(--ds-border);border-radius:999px;height:6px;overflow:hidden;margin-top:8px;display:flex;">
        <div style="background:var(--aus-token-hit);width:${hp}%;height:100%;"></div>
        <div style="background:var(--aus-token-miss);width:${mp}%;height:100%;"></div>
        <div style="background:var(--aus-token-output);width:${op}%;height:100%;"></div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:var(--aus-fs-sm);margin-top:4px;">
        <div style="display:flex;gap:10px;align-items:center;color:var(--ds-text-2);">
          <span style="display:inline-flex;align-items:center;gap:4px;"><span class="aus-token-dot" style="background:var(--aus-token-hit);"></span><b style="color:var(--ds-text);font-weight:600;">${hps}%</b> 命中</span>
          <span style="display:inline-flex;align-items:center;gap:4px;"><span class="aus-token-dot" style="background:var(--aus-token-miss);"></span><b style="color:var(--ds-text);font-weight:600;">${mps}%</b> 未命中</span>
          <span style="display:inline-flex;align-items:center;gap:4px;"><span class="aus-token-dot" style="background:var(--aus-token-output);"></span><b style="color:var(--ds-text);font-weight:600;">${ops}%</b> 输出</span>
        </div>
        <span style="color:var(--ds-text-2);">${tokT(total)}t</span>
      </div>
    </div>
  `;
	}).join("") + pagerBottom;
	try {
		bindHistoryCardModelFit(doc);
	} catch {}
	const bindPager = (id) => {
		const b = doc.getElementById(id);
		if (!b) return;
		b.onclick = () => {
			const totalPages = Math.max(1, Math.ceil(fullHist.length / HISTORY_PAGE_SIZE));
			const nextPage = historyPage + (id.includes("prev") ? -1 : 1);
			if (nextPage < 1 || nextPage > totalPages) return;
			historyPage = nextPage;
			keepMainScrollPosition(doc, () => renderHistoryInner(doc, fullHist));
		};
	};
	bindPager("aus-history-prev");
	bindPager("aus-history-next");
	bindPager("aus-history-prev-b");
	bindPager("aus-history-next-b");
	host.querySelectorAll(".aus-detail-toggle, .aus-compare-open").forEach((btn) => {
		btn.addEventListener("click", () => {
			const el = btn;
			const ts = el.getAttribute("data-ts");
			if (activeHistoryDetailBtn === el && activeHistoryDetailPanel) {
				closeHistoryDetail(doc);
				return;
			}
			if (activeHistoryDetailPanel) closeHistoryDetail(doc, true);
			const panel = ensureHistoryDetailPanel(doc, ts || "");
			if (!panel) return;
			openHistoryDetail(doc, panel, el, el.getAttribute("data-open-tab") || "req");
		});
	});
	if (reopenDetailTs) {
		const btn = host.querySelector(`.aus-detail-toggle[data-ts="${reopenDetailTs}"]`);
		if (!btn) return;
		const panel = ensureHistoryDetailPanel(doc, reopenDetailTs);
		if (panel) openHistoryDetail(doc, panel, btn);
	}
}
/**
* 冷库读取失败告警条（#aus-history-cold 是独立容器，不受运行健康提示条的总开关影响）。
* 读不出来时列表与统计都只剩热区那 MAX_HISTORY 条，必须说明白并给重试入口。
*/
function renderColdReadWarn(doc) {
	const host = doc.getElementById(COLD_WARN_HOST_ID);
	if (!host) return;
	const failure = getColdReadFailure();
	if (!failure) {
		host.innerHTML = "";
		host.style.display = "none";
		return;
	}
	host.style.display = "block";
	host.innerHTML = coldReadWarnHTML(failure, MAX_HISTORY);
	const retry = doc.getElementById(COLD_WARN_RETRY_ID);
	if (retry) retry.onclick = () => {
		clearColdReadFailure();
		invalidateHistoryCache();
		historyLoading = false;
		try {
			refreshUI();
		} catch {}
	};
}
function renderHistory(doc, s) {
	renderColdReadWarn(doc);
	const host = doc.getElementById("aus-history");
	if (!host) return;
	try {
		renderHistoryHealthBar(doc.getElementById("aus-history-health"), { history: s && s.history || [] });
	} catch {}
	let hist = s.history || [];
	let scope = "all";
	try {
		scope = state$2.settings.historyScope || "all";
		if (scope === "current") hist = getHistoryForDisplay();
	} catch {}
	if (!hist.length) {
		historyPage = 1;
		invalidateHistoryCache();
		host.innerHTML = scope === "current" ? "<div style=\"text-align:center;padding:16px;color:var(--ds-text-3);font-size:var(--aus-fs-base);line-height:1.8;\">当前对话暂无记录<br/><span style=\"font-size:var(--aus-fs-sm);\">已按“当前对话”过滤，旧记录（未关联对话）仅在“全部历史”中可见</span><br/><button id=\"aus-history-scope-switch\" style=\"margin-top:8px;padding:6px 12px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card-inner);font-size:var(--aus-fs-sm);cursor:pointer;\">切换为全部历史</button></div>" : "<div style=\"text-align:center;padding:16px;color:var(--ds-text-3);font-size:var(--aus-fs-base);\">暂无历史记录</div>";
		const btn = doc.getElementById("aus-history-scope-switch");
		if (btn) btn.onclick = () => {
			state$2.settings.historyScope = "all";
			try {
				saveHot({ settings: state$2.settings });
			} catch {}
			historyPage = 1;
			try {
				refreshUI();
			} catch {}
		};
		return;
	}
	let curChatId = null;
	try {
		curChatId = globalThis.SillyTavern?.getContext?.()?.getCurrentChatId?.() || globalThis.SillyTavern?.getContext?.().getCurrentChatId?.call?.(null) || null;
	} catch {}
	try {
		if (!curChatId) curChatId = globalThis.SillyTavern?.getContext?.().getCurrentChatId?.() || null;
	} catch {}
	const scopeKey = scope === "current" ? `current:${curChatId || ""}` : "all";
	if (historyCacheScope !== scopeKey) {
		historyPage = 1;
		historyCacheScope = scopeKey;
		historyFullCache = null;
		historyFilterIndexCache = null;
		historyFilterMenuState = null;
		historyLoadSeq += 1;
		historyLoading = false;
	}
	let fullForRender = hist;
	if (historyFullCache && historyFullCache.length > hist.length) fullForRender = historyFullCache;
	else if (historyFullCache === null) try {
		const snapshot = repository.peekAllHistoryLite();
		if (snapshot) {
			let full = snapshot;
			if (scope === "current" && curChatId) full = snapshot.filter((h) => h.chatId === curChatId);
			historyFullCache = full;
			fullForRender = full;
		}
	} catch {}
	renderHistoryFilters(fullForRender);
	renderHistoryInner(doc, filteredHistoryForDisplay(fullForRender));
	if (historyFullCache !== null && fullForRender === historyFullCache) return;
	if (historyLoading) return;
	if (!(hist.length >= HISTORY_PAGE_SIZE || historyFullCache !== null || fullForRender.length >= HISTORY_PAGE_SIZE) && hist.length < HISTORY_PAGE_SIZE) return;
	const loadSeq = ++historyLoadSeq;
	historyLoading = true;
	(async () => {
		try {
			const all = await repository.getAllHistoryLite();
			if (loadSeq !== historyLoadSeq) return;
			if (!all || !all.length) return;
			let full = all;
			try {
				if (scope === "current" && curChatId) full = all.filter((h) => h.chatId === curChatId);
			} catch {}
			if (full.length <= hist.length) return;
			historyFullCache = full;
			const pn = doc.getElementById("aus-panel");
			if (currentView === "history" && pn && pn.style.display !== "none") keepMainScrollPosition(doc, () => {
				renderHistoryFilters(full);
				renderHistoryInner(doc, filteredHistoryForDisplay(full));
			});
		} catch {
			if (loadSeq === historyLoadSeq) try {
				renderColdReadWarn(doc);
			} catch {}
		} finally {
			if (loadSeq === historyLoadSeq) historyLoading = false;
		}
	})();
}
function syncTopbarState(doc, knownTop) {
	try {
		const main = doc.getElementById("aus-main");
		if (!main) return;
		const on = (typeof knownTop === "number" ? knownTop : main.scrollTop) > 4 ? "1" : "0";
		for (const id of ["aus-page-header", "aus-mobile-header"]) {
			const bar = doc.getElementById(id);
			if (bar && bar.getAttribute("data-scrolled") !== on) bar.setAttribute("data-scrolled", on);
		}
	} catch {}
}
function bindTopbarScroll(doc) {
	try {
		const main = doc.getElementById("aus-main");
		if (!main || main.getAttribute("data-topbar-bound") === "1") return;
		main.setAttribute("data-topbar-bound", "1");
		let raf = 0;
		main.addEventListener("scroll", () => {
			if (raf) return;
			raf = requestAnimationFrame(() => {
				raf = 0;
				syncTopbarState(doc);
			});
		}, { passive: true });
		syncTopbarState(doc);
	} catch {}
}
function bindPressFeedback(doc) {
	try {
		doc.querySelectorAll("#aus-hamburger-btn, #aus-mobile-back, #aus-bottom-nav .aus-bottom-item, #aus-settings-entries .aus-settings-entry").forEach((el) => {
			const node = el;
			if (node.getAttribute("data-press-bound") === "1") return;
			node.setAttribute("data-press-bound", "1");
			const press = (on) => {
				if (on) node.setAttribute("data-pressed", "1");
				else node.removeAttribute("data-pressed");
			};
			node.addEventListener("pointerdown", () => press(true), { passive: true });
			node.addEventListener("pointerup", () => press(false), { passive: true });
			node.addEventListener("pointercancel", () => press(false), { passive: true });
			node.addEventListener("pointerleave", () => press(false), { passive: true });
			node.addEventListener("click", () => press(false));
			node.addEventListener("blur", () => press(false));
		});
	} catch {}
}
/**
* 最近一次由 pointerup 接管处理的底栏点按时间戳。
* 触屏上 click 有两个坑：滑动惯性期间浏览器把这一下点按当成「停止滚动」不再派发 click；
* 手指在按下与抬起之间挪动几个像素，click 也会落到共同祖先上而不再命中 tab。
* 因此底栏改为在 pointerup 里按「位移 + 时长」判定点按并直接切页，click 只作为键盘/读屏兜底。
*/
var lastBottomTapAt = 0;
/**
* 底栏指示胶囊最近一次落位的 x / y（syncBottomNav 写入）。
* 拖动起点直接从这两个数换算，不去解析 transform 字符串，省掉一个易碎的解析步骤。
*/
var bottomPillX = 0;
var bottomPillY = 0;
/**
* 底栏点按 + 拖动选中胶囊接管（幂等）：整条底栏只绑一次，用事件委托覆盖内部所有 tab。
* - 点按：pointerup 里按「位移 + 时长」判定后直接切页，click 只作键盘/读屏兜底；
* - 拖动：按住选中灰底横向拖动，胶囊跟手移动并预览落点，松手用弹性曲线归位并切到最近的 tab
*   （纵向为主的滑动不接管，仍然交给页面滚动）。
*/
function bindBottomNavTap(doc) {
	try {
		const bar = doc.getElementById("aus-bottom-nav");
		if (!bar || bar.getAttribute("data-tap-bound") === "1") return;
		bar.setAttribute("data-tap-bound", "1");
		const TAP_SLOP = 12;
		const TAP_MAX_MS = 800;
		const DRAG_LOCK = 6;
		let item = null;
		let startX = 0;
		let startY = 0;
		let startAt = 0;
		let moved = false;
		let pointerId = null;
		let onPill = false;
		let pill = null;
		let pillW = BOTTOM_PILL_W;
		let trackW = 0;
		let baseX = 0;
		let slots = [];
		let dropEl = null;
		let snapTimer = null;
		const reset = () => {
			item = null;
			moved = false;
			pointerId = null;
			onPill = false;
		};
		/** 量一遍底栏与每个 tab 的中心：只在拖动开始与尺寸变化时做，拖动过程中不再触发布局 */
		const measure = () => {
			const barRect = bar.getBoundingClientRect();
			trackW = barRect.width;
			slots = [];
			bar.querySelectorAll("[data-bottom-nav]").forEach((el) => {
				const node = el;
				const r = node.getBoundingClientRect();
				slots.push({
					el: node,
					cx: r.left - barRect.left + r.width / 2
				});
			});
			return !!(trackW && slots.length);
		};
		/** 落点预览：只给非当前 tab 打标记（当前 tab 本身就是选中态，不必再高亮） */
		const paintDrop = (next) => {
			if (dropEl === next) return;
			const prev = dropEl;
			if (prev) prev.removeAttribute("data-pill-target");
			dropEl = next;
			const cur = dropEl;
			if (cur && !cur.classList.contains("active")) cur.setAttribute("data-pill-target", "1");
		};
		/**
		* 按下点是否落在选中胶囊上。胶囊自身是 pointer-events:none（好让点击穿透到 tab），
		* 所以只能按几何位置判断；留 4px 容差，手指按在边缘也能抓住。拿不到尺寸时判 false。
		*/
		const hitPill = (x, y) => {
			const ind = doc.getElementById("aus-bottom-indicator");
			if (!ind) return false;
			const r = ind.getBoundingClientRect();
			if (!r.width || !r.height) return false;
			const pad = 4;
			return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
		};
		/** 胶囊 x 夹在底栏内，避免拖出边界 */
		const clampX = (x) => Math.max(0, Math.min(Math.max(0, trackW - pillW), x));
		const startDrag = (id) => {
			if (!bottomNavActive(doc)) return false;
			pill = doc.getElementById("aus-bottom-indicator");
			if (!pill || !measure()) {
				pill = null;
				return false;
			}
			pillW = pill.offsetWidth || BOTTOM_PILL_W;
			baseX = bottomPillX;
			if (snapTimer) {
				clearTimeout(snapTimer);
				snapTimer = null;
			}
			pill.classList.remove("is-snapping");
			pill.classList.add("is-dragging");
			try {
				if (bar.setPointerCapture) bar.setPointerCapture(id);
			} catch {}
			return true;
		};
		const moveDrag = (clientX) => {
			if (!pill) return;
			const x = clampX(baseX + (clientX - startX));
			pill.style.transform = "translate3d(" + Math.round(x) + "px," + Math.round(bottomPillY) + "px,0) scale(1.06)";
			const center = x + pillW / 2;
			let best = null;
			let bestGap = Infinity;
			for (const slot of slots) {
				const gap = Math.abs(slot.cx - center);
				if (gap < bestGap) {
					bestGap = gap;
					best = slot.el;
				}
			}
			paintDrop(best);
		};
		const endDrag = (commit) => {
			const p = pill;
			const target = dropEl;
			pill = null;
			paintDrop(null);
			if (pointerId !== null) try {
				if (bar.releasePointerCapture) bar.releasePointerCapture(pointerId);
			} catch {}
			if (!p) return;
			p.classList.remove("is-dragging");
			const slot = target ? slots.find((s) => s.el === target) : void 0;
			const x = clampX(slot ? slot.cx - pillW / 2 : baseX);
			p.classList.add("is-snapping");
			p.style.transform = "translate3d(" + Math.round(x) + "px," + Math.round(bottomPillY) + "px,0)";
			bottomPillX = Math.round(x);
			if (snapTimer) clearTimeout(snapTimer);
			snapTimer = setTimeout(() => {
				snapTimer = null;
				try {
					p.classList.remove("is-snapping");
				} catch {}
			}, 460);
			lastBottomTapAt = Date.now();
			if (!commit || !slot) return;
			const v = slot.el.getAttribute("data-bottom-nav");
			if (v && !slot.el.classList.contains("active")) handleBottomTabTap(v);
		};
		bar.addEventListener("pointerdown", (e) => {
			if (e.pointerType === "mouse" && e.button !== 0) {
				reset();
				return;
			}
			const target = e.target;
			const hit = target && target.closest ? target.closest(".aus-bottom-item") : null;
			if (!hit) {
				reset();
				return;
			}
			item = hit;
			startX = e.clientX;
			startY = e.clientY;
			startAt = Date.now();
			moved = false;
			onPill = hitPill(e.clientX, e.clientY);
			pointerId = typeof e.pointerId === "number" ? e.pointerId : null;
		}, { passive: true });
		bar.addEventListener("pointermove", (e) => {
			if (!item) return;
			const dx = e.clientX - startX;
			const dy = e.clientY - startY;
			if (Math.abs(dx) > TAP_SLOP || Math.abs(dy) > TAP_SLOP) moved = true;
			if (!pill) {
				if (!onPill) return;
				if (!(Math.abs(dx) > DRAG_LOCK && Math.abs(dx) > Math.abs(dy))) return;
				if (!startDrag(pointerId === null ? 0 : pointerId)) return;
			}
			moveDrag(e.clientX);
		}, { passive: true });
		bar.addEventListener("pointercancel", () => {
			if (pill) endDrag(false);
			reset();
		}, { passive: true });
		bar.addEventListener("pointerup", () => {
			if (pill) {
				endDrag(true);
				reset();
				return;
			}
			const hit = item;
			const wasMoved = moved;
			const elapsed = Date.now() - startAt;
			reset();
			if (!hit || wasMoved || elapsed > TAP_MAX_MS) return;
			lastBottomTapAt = Date.now();
			const v = hit.getAttribute("data-bottom-nav");
			if (v) handleBottomTabTap(v);
		}, { passive: true });
	} catch {}
}
function bindPanel(doc) {
	const q = doc.getElementById("aus-btn-query-balance");
	if (q) q.onclick = () => queryBalance();
	try {
		initPillState(doc);
	} catch {}
	bindTopbarScroll(doc);
	bindPressFeedback(doc);
	bindBottomNavTap(doc);
}
/** 「移动端兼容 UI」关闭时窄屏回到改造前的侧栏抽屉（含汉堡按钮与遮罩） */
var mobileOpen = false;
/** 由 createPanel 注入：切换「移动端兼容 UI」后立即按新布局重排导航 */
var applyMobileNavModeImpl = null;
/** 移动端兼容 UI 开关：true（默认）窄屏用底栏；false 回到改造前的侧栏抽屉 */
function mobileNavMode() {
	try {
		return state$2.settings.mobileCompatUi === false ? "sidebar" : "bottom";
	} catch {
		return "bottom";
	}
}
/** 窄屏且开启底栏布局时才走底栏语义（指示胶囊 / 返回箭头 / 重复点 tab / 入场动画） */
function bottomNavActive(doc) {
	return isNarrowPanel(doc) && mobileNavMode() === "bottom";
}
/** 设置页开关调用：把当前选择写到 #aus-panel[data-mobile-nav] 并重排导航，无需刷新页面 */
function applyMobileNavMode() {
	try {
		applyMobileNavModeImpl?.();
	} catch {}
}
/**
* 面板当前是否按窄屏（底栏）布局渲染。
* 用 #aus-panel-body 的实际宽度判定；面板未显示（clientWidth 为 0）时回退到窗口宽度。
*/
function isNarrowPanel(doc) {
	try {
		const body = (doc || getDoc$1()).getElementById("aus-panel-body");
		if (body && body.clientWidth > 0) return body.clientWidth <= 760;
		return (window.parent?.innerWidth ?? window.innerWidth) <= 760;
	} catch {
		return true;
	}
}
function prefersReducedMotion() {
	try {
		return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
	} catch {
		return false;
	}
}
/**
* 底栏指示胶囊的兜底尺寸：实际以 #aus-bottom-indicator 量到的 offsetWidth/Height 为准
* （极短横屏会把胶囊压小），量不到时才回退这两个值，改动须与 style.css 同步。
*/
var BOTTOM_PILL_W = 64;
var BOTTOM_PILL_H = 48;
/**
* 底栏布局下「先让胶囊起跑、再渲染目标页」。
* 切换距离远时（概览 ↔ 设置）目标页要新建几十毫秒的 DOM，若和写 transform 落在同一个任务里，
* 浏览器必须等这轮任务结束才做首次绘制——手感就是「点了先愣一下、胶囊才滑出去」，滑动途中还会被主线程抢帧。
* 做法：第一帧只强制一次样式计算让过渡真正起跑（此时胶囊已是独立合成层，见 style.css 的 will-change），
* 第二帧再渲染内容，只晚约 16ms，肉眼不可见。
*/
function renderAfterPillStart(doc, run) {
	const ind = doc.getElementById("aus-bottom-indicator");
	let done = false;
	const fire = () => {
		if (done) return;
		done = true;
		try {
			run();
		} catch {}
	};
	const raf = typeof requestAnimationFrame === "function" ? (fn) => {
		requestAnimationFrame(fn);
	} : (fn) => {
		setTimeout(fn, 16);
	};
	raf(() => {
		try {
			if (ind) ind.getBoundingClientRect();
		} catch {}
		raf(fire);
	});
	setTimeout(fire, 120);
}
/**
* 底栏指示胶囊跟随当前 tab（切换动画的核心）。
* 首次定位关掉过渡，避免面板一打开胶囊就从最左侧"飞过来"。
*/
function syncBottomNav(doc, animate) {
	try {
		const bar = doc.getElementById("aus-bottom-nav");
		if (!bar) return;
		let activeEl = null;
		bar.querySelectorAll("[data-bottom-nav]").forEach((el) => {
			const on = el.getAttribute("data-bottom-nav") === currentNavKey;
			el.classList.toggle("active", on);
			if (on) activeEl = el;
		});
		const ind = doc.getElementById("aus-bottom-indicator");
		if (!ind) return;
		const target = activeEl;
		if (!target) {
			ind.style.opacity = "0";
			return;
		}
		if (!target.offsetWidth) {
			ind.style.opacity = "0";
			return;
		}
		ind.style.opacity = "1";
		const barRect = bar.getBoundingClientRect();
		const itemRect = target.getBoundingClientRect();
		if (!barRect.height || !itemRect.width) {
			ind.style.opacity = "0";
			return;
		}
		const pillW = ind.offsetWidth || BOTTOM_PILL_W;
		const pillH = ind.offsetHeight || BOTTOM_PILL_H;
		const x = Math.round(itemRect.left - barRect.left + itemRect.width / 2 - pillW / 2);
		const y = Math.round(itemRect.top - barRect.top + itemRect.height / 2 - pillH / 2);
		bottomPillX = x;
		bottomPillY = y;
		const first = bar.getAttribute("data-ready") !== "1";
		const next = "translate3d(" + x + "px," + y + "px,0)";
		if (!animate || first) {
			const prev = ind.style.transition;
			ind.style.transition = "none";
			ind.style.transform = next;
			ind.offsetWidth;
			ind.style.transition = prev;
			bar.setAttribute("data-ready", "1");
		} else ind.style.transform = next;
	} catch {}
}
/**
* 侧栏 / 底栏高亮 + 二级页返回箭头显隐：切页与窗口尺寸变化共用。
* bottom=true 表示当前是底栏布局（窄屏 + 移动端兼容 UI 开启）：二级页的高亮归到「设置」并显示返回箭头；
* bottom=false 是桌面侧栏或「移动端兼容 UI」关闭后的原侧栏抽屉，直接按当前视图高亮，也没有返回箭头。
*/
function paintNavState(doc, bottom, animate) {
	const navSource = viewSourceOf(currentView);
	currentNavKey = bottom || !isSettingsChild(currentView) ? tabOf(currentView) : navSource;
	try {
		doc.querySelectorAll("#aus-sidebar [data-nav]").forEach((el) => {
			const v = el.getAttribute("data-nav");
			el.classList.toggle("active", v === currentNavKey);
		});
	} catch {}
	if (bottom) syncBottomNav(doc, animate);
	const backBtn = doc.getElementById("aus-mobile-back");
	if (backBtn) backBtn.style.display = bottom && isChildView(currentView) ? "flex" : "none";
}
/**
* 底栏 tab 点击语义：
* - 桌面端（底栏不显示）直接切页；
* - 窄屏换 tab → 切到该 tab 的**根页**（不记忆上次停留的二级页）；
* - 窄屏重复点当前 tab → 二级页回根页，已在根页则回到顶部。
*/
function handleBottomTabTap(target) {
	const doc = getDoc$1();
	if (!bottomNavActive(doc)) {
		switchView(target);
		return;
	}
	const currentTab = tabOf(currentView);
	const action = resolveTabTap(target, currentView, isChildView(currentView), currentTab);
	if (action === "switch") {
		switchView(target);
		return;
	}
	if (action === "pop-root") {
		switchView(returnFromChild());
		return;
	}
	try {
		const main = doc.getElementById("aus-main");
		if (main) main.scrollTo({
			top: 0,
			behavior: prefersReducedMotion() ? "auto" : "smooth"
		});
		const contentBody = doc.getElementById("aus-content-body");
		if (contentBody) contentBody.scrollTop = 0;
	} catch {}
}
/**
* 侧栏抽屉显隐（仅「移动端兼容 UI」关闭时的窄屏：原侧栏抽屉 + 汉堡 + 遮罩，与改造前实现一致）。
* 滑动/淡入淡出动画全部由 style.css 提供，这里只管 class 与遮罩可点性。
*/
function syncMobileSidebar(doc) {
	try {
		const sb = doc.getElementById("aus-sidebar");
		if (!sb) return;
		const ov = doc.getElementById("aus-sidebar-overlay");
		if (isNarrowPanel(doc) && mobileNavMode() === "sidebar") {
			sb.classList.toggle("is-open", mobileOpen);
			if (ov) {
				ov.classList.toggle("is-open", mobileOpen);
				ov.style.display = "";
				ov.onclick = mobileOpen ? () => {
					mobileOpen = false;
					syncMobileSidebar(doc);
				} : null;
			}
			const brand = doc.getElementById("aus-brand");
			if (brand) brand.style.removeProperty("display");
			doc.querySelectorAll("#aus-sidebar .aus-nav-label").forEach((el) => {
				el.style.removeProperty("display");
			});
			doc.querySelectorAll("#aus-sidebar .aus-nav-item").forEach((el) => {
				const c = el;
				c.style.removeProperty("justify-content");
				c.style.removeProperty("padding");
			});
			sb.style.removeProperty("width");
			sb.style.removeProperty("min-width");
			sb.style.removeProperty("max-width");
		} else {
			sb.classList.remove("is-open");
			if (ov) {
				ov.classList.remove("is-open");
				ov.style.display = "none";
				ov.onclick = null;
			}
		}
	} catch {}
}
/**
* 视图的真实归属页：没有自己导航项的二级页按进入前的来源页算。
* 「对话展示管理」（概览/趋势/设置三处入口）、「请求日志」（设置/历史两处入口）与
* 「其他请求」（请求日志页一处入口）都走这里；后者的来源是日志页，故归属要再回溯一层（见 tabOf）。
*/
function viewSourceOf(view) {
	if (view === "chat-manage") return chatManageOrigin;
	if (view === "model-manage") return modelManageOrigin;
	if (view === "log") return logOrigin;
	if (view === "tap") return tapOrigin;
	return view;
}
/** 视图最终归属的底栏 tab：按「进入来源链」解析到底（其他请求 ← 请求日志 ← 历史 / 设置） */
function tabOf(view) {
	return tabOfView(view, viewSourceOf);
}
/** 二级页「返回」目标：对话展示管理 / 请求日志 / 其他请求回到进入前的来源页，其余回到自己的父级根页 */
function returnFromChild() {
	if (currentView === "chat-manage") return chatManageOrigin;
	if (currentView === "model-manage") return modelManageOrigin;
	if (currentView === "log") return logOrigin;
	if (currentView === "tap") return tapOrigin;
	return childParentOf(currentView) ?? "settings";
}
/** 进入对话展示管理页并记住来源（概览 / 趋势预测 / 设置三处入口共用） */
function openChatManage(from) {
	chatManageOrigin = from;
	switchView("chat-manage");
}
/** 进入请求日志页并记住来源（设置页「问题反馈 / 请求日志」与历史记录页工具栏两处入口共用） */
function openRequestLog(from) {
	logOrigin = from;
	switchView("log");
}
/** 进入「模型展示管理」页并记住来源（统计页「模型汇总」标题右侧与设置页两处入口共用） */
function openModelManage(from) {
	modelManageOrigin = from;
	switchView("model-manage");
}
/** 进入「其他请求」页并记住来源（请求日志页工具栏唯一入口，返回时回到日志页） */
function openTap(from) {
	tapOrigin = from;
	switchView("tap");
}
function switchView(view, opts) {
	try {
		exitChartFullscreen();
	} catch {}
	try {
		hideAllChartTooltips();
	} catch {}
	const prevView = currentView;
	currentView = view;
	if (prevView === "wallet" && view !== "wallet") try {
		repository.collapseAllWallets();
	} catch {}
	if (opts?.track !== false) try {
		trackPage(view);
	} catch {}
	const doc = getDoc$1();
	const bottom = bottomNavActive(doc);
	if (view !== "history") closeHistoryDetail(doc, true);
	doc.querySelectorAll("[data-view]").forEach((el) => {
		const on = el.getAttribute("data-view") === view;
		el.style.display = on ? "block" : "none";
		if (on) {
			el.style.transition = "none";
			el.style.opacity = "1";
		}
		if (on && view !== prevView) playViewEnter(el);
	});
	try {
		for (const id of ["aus-main", "aus-content-body"]) {
			const scroller = doc.getElementById(id);
			if (!scroller) continue;
			scroller.scrollTop = 0;
			scroller.scrollLeft = 0;
		}
	} catch {}
	syncTopbarState(doc, 0);
	paintNavState(doc, bottom, bottom);
	const titleText = viewTitle(view);
	const titleEl = doc.getElementById("aus-page-title");
	const mobileTitleEl = doc.getElementById("aus-mobile-page-title");
	if (titleEl) titleEl.textContent = titleText;
	if (mobileTitleEl) mobileTitleEl.textContent = titleText;
	const renderTargetView = () => {
		if (currentView !== view) return;
		try {
			renderAppView(doc, view);
		} catch {}
	};
	const animateIn = view !== prevView;
	if (animateIn && bottom) renderAfterPillStart(doc, renderTargetView);
	else if (animateIn) {
		if (typeof requestAnimationFrame === "function") requestAnimationFrame(renderTargetView);
		else renderTargetView();
	} else renderTargetView();
	if (view === "stats" || view === "forecast") requestAnimationFrame(() => {
		try {
			const chartEl = doc.getElementById(view === "stats" ? "aus-stats-chart" : "aus-forecast-main-chart");
			if (chartEl && (chartEl.clientWidth === 0 || chartEl.clientHeight === 0)) {
				if (view === "stats") renderStatsView();
				else Promise.resolve(renderForecastView()).catch(() => {});
			}
		} catch {}
	});
}
/**
* 移动端浏览器的「浏览器工具栏」不占布局视口：Edge（安卓版把地址栏放底部）/ Chrome 的
* 100vh 与 window.innerHeight 取的是「工具栏收起」的大视口，比真正可见的区域高出一个工具栏，
* 于是面板底栏（position:absolute;bottom:0）正好落在工具栏背后——既看不见也点不到。
* visualViewport.height 才是此刻真正可见的高度，面板按它收一下就能贴住可见底部。
* 双指缩放（scale≠1）时不动，避免面板被反复裁切、内容重排。
*/
function visibleViewportHeight() {
	try {
		const vv = getDoc$1().defaultView?.visualViewport;
		if (!vv || !(vv.height > 0)) return null;
		const scale = typeof vv.scale === "number" ? vv.scale : 1;
		if (Math.abs(scale - 1) > .01) return null;
		return vv.height;
	} catch {
		return null;
	}
}
/** 把 #aus-overlay / #aus-panel 的高度贴到当前可视视口（工具栏显隐、键盘弹出都会变） */
function syncViewportHeight() {
	const doc = getDoc$1();
	const h = visibleViewportHeight();
	const supportsDvh = (() => {
		try {
			return !!(window.CSS && CSS.supports && CSS.supports("height", "100dvh"));
		} catch {
			return false;
		}
	})();
	for (const id of ["aus-overlay", "aus-panel"]) {
		const node = doc.getElementById(id);
		if (!node) continue;
		node.style.height = h == null ? supportsDvh ? "100dvh" : "100vh" : `${Math.round(h)}px`;
	}
}
function positionPanel() {
	try {
		syncViewportHeight();
	} catch {}
	try {
		syncHistoryDetailInteraction(getDoc$1());
	} catch {}
	try {
		const doc = getDoc$1();
		for (const id of [
			"aus-stats-chart",
			"aus-chart-token",
			"aus-chart-cost",
			"aus-chart-hit",
			"aus-chart-req",
			"aus-chart-dur",
			"aus-chart-pie",
			"aus-chart-model-token",
			"aus-chart-model-req",
			"aus-forecast-main-chart",
			"aus-forecast-hit-chart",
			"aus-forecast-cost-chart"
		]) {
			const el = doc.getElementById(id);
			const chart = el && el.__echarts_instance;
			const w = el ? Number(el.clientWidth) || 0 : 0;
			const h = el ? Number(el.clientHeight) || 0 : 0;
			if (chart && w > 0 && h > 0) try {
				chart.resize({
					width: w,
					height: h
				});
			} catch {}
		}
	} catch {}
}
function createPanel() {
	if (panelCreated) return;
	const doc = getDoc$1();
	if (doc.getElementById("aus-panel")) {
		panelCreated = true;
		return;
	}
	panelCreated = true;
	const theme = state$2.settings.theme || "light";
	const overlay = doc.createElement("div");
	overlay.id = "aus-overlay";
	overlay.setAttribute("data-extension", "api-usage-stat");
	overlay.setAttribute("data-ds-theme", theme);
	overlay.style.cssText = "position:fixed;top:0;left:0;width:100vw;height:100vh;height:100dvh;background:var(--ds-overlay);z-index:100000;display:none;opacity:0;transition:opacity 0.2s;";
	overlay.addEventListener("click", (e) => {
		if (e.target === overlay) closePanel();
	});
	const panel = doc.createElement("div");
	panel.id = "aus-panel";
	panel.setAttribute("data-extension", "api-usage-stat");
	panel.setAttribute("data-ds-theme", theme);
	panel.setAttribute("data-mobile-nav", mobileNavMode());
	panel.style.cssText = "position:fixed;top:0;left:0;width:100vw;height:100vh;height:100dvh;z-index:100001;background:var(--ds-panel-bg);color:var(--ds-text);font-family:'Microsoft YaHei','微软雅黑',system-ui,-apple-system,sans-serif;display:none;flex-direction:column;overflow:hidden;transform:none;filter:none;will-change:auto;";
	panel.innerHTML = `
    <div id="aus-mobile-header" style="display:none;height:56px;align-items:center;padding:0 16px;flex-shrink:0;">
      <button id="aus-hamburger-btn" title="菜单" style="display:none;width:28px;height:28px;align-items:center;justify-content:center;background:transparent;border:none;cursor:pointer;color:var(--ds-text);padding:0;flex-shrink:0;">${icon("menu", 22)}</button>
      <button id="aus-mobile-back" title="返回" style="display:none;">${icon("chevron-left", 20)}</button>
      <span id="aus-mobile-brand" style="margin-left:12px;font-size:var(--aus-fs-base);font-weight:700;color:var(--ds-text);white-space:nowrap;flex-shrink:0;">API用量统计</span>
      <span id="aus-mobile-page-title" style="margin-left:10px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--aus-fs-base);font-weight:600;color:var(--ds-text-2);">用量概览</span>
      <button id="aus-mobile-panel-close" title="关闭" style="margin-left:auto;width:32px;height:32px;padding:0;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;line-height:1;flex-shrink:0;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card-inner);color:var(--ds-text-2);cursor:pointer;font-size:var(--aus-fs-base);">${icon("close", 16)}</button>
    </div>
    <div id="aus-panel-body" style="flex:1;display:flex;flex-direction:row;overflow:hidden;min-height:0;">
    <div id="aus-sidebar" style="width:260px;flex-shrink:0;background:var(--ds-sidebar-bg);border-right:1px solid var(--ds-border);display:flex;flex-direction:column;overflow:hidden;">
      <div id="aus-brand-row" style="height:56px;display:flex;align-items:flex-start;justify-content:space-between;padding:0 14px;flex-shrink:0;">
        <div style="display:flex;align-items:flex-start;gap:12px;min-width:0;margin-top:18px;" id="aus-brand">
          <span class="aus-brand-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;color:var(--ds-orange);">${icon("brand", 18)}</span>
          <div style="display:flex;flex-direction:column;min-width:0;">
            <span style="font-size:15px;font-weight:700;line-height:20px;color:var(--ds-text);white-space:nowrap;">API用量统计</span>
            <span style="font-size:var(--aus-fs-sm);line-height:16px;color:var(--ds-text-2);white-space:nowrap;">v${appVersionText()}${appBuildText() ? " · b" + appBuildText() : ""}</span>
          </div>
        </div>
        <button id="aus-sidebar-toggle" style="width:30px;height:30px;margin-top:13px;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card-inner);color:var(--ds-text-2);cursor:pointer;flex-shrink:0;font-size:var(--aus-fs-base);padding:0;line-height:1;">${icon("chevron-left", 14)}</button>
      </div>
      <div style="flex:1;overflow:auto;padding:10px;display:flex;flex-direction:column;gap:4px;">
        <div class="aus-nav-group" style="display:flex;flex-direction:column;gap:4px;">
          <div class="aus-nav-item active" data-nav="overview" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon("overview")}</span><span class="aus-nav-label">用量概览</span></div>
          <div class="aus-nav-item" data-nav="stats" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon("stats")}</span><span class="aus-nav-label">用量统计</span></div>
          <div class="aus-nav-item" data-nav="history" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon("history")}</span><span class="aus-nav-label">历史记录</span></div>
          <div class="aus-nav-item" data-nav="forecast" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon("forecast")}</span><span class="aus-nav-label">趋势预测</span></div>
          <div class="aus-nav-item" data-nav="wallet" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon("wallet")}</span><span class="aus-nav-label">钱包</span></div>
        </div>
        <div style="flex:1;"></div>
        <div class="aus-nav-group" style="display:flex;flex-direction:column;gap:4px;border-top:1px solid var(--ds-border);padding-top:10px;">
          <div class="aus-nav-item" data-nav="settings" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon("settings")}</span><span class="aus-nav-label">设置</span></div>
          <div class="aus-nav-item" data-nav="help" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon("help")}</span><span class="aus-nav-label">使用说明</span></div>
          <div class="aus-nav-item" data-nav="about" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;font-size:var(--aus-fs-base);line-height:1.5;"><span class="aus-nav-icon" style="width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;text-align:center;line-height:1;">${icon("about")}</span><span class="aus-nav-label">关于</span><span id="aus-nav-update-badge" data-update-badge="1" data-on="0" title="检测到新版本，点击查看关于页">新版本</span></div>
        </div>
      </div>
    </div>
    <div style="flex:1;display:flex;flex-direction:column;overflow:hidden;background:var(--ds-panel-bg);position:relative;">
      <div id="aus-page-header" style="flex-shrink:0;height:56px;display:flex;align-items:flex-start;justify-content:space-between;padding:0 20px;">
        <span id="aus-page-title" style="font-size:var(--aus-fs-base);font-weight:600;line-height:20px;margin-top:18px;color:var(--ds-text);">用量概览</span>
        <button id="aus-panel-close" style="width:32px;height:32px;margin-top:12px;padding:0;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;line-height:1;border:1px solid var(--ds-border);border-radius:8px;background:var(--ds-card-inner);color:var(--ds-text-2);cursor:pointer;font-size:var(--aus-fs-base);">${icon("close", 16)}</button>
      </div>
      <div id="aus-content-body" style="flex:1;display:flex;flex-direction:row;overflow:hidden;min-height:0;position:relative;">
      <div id="aus-main" style="flex:1;min-width:0;overflow:auto;padding:20px;background:var(--ds-panel-bg);">
        <div style="max-width:1100px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:16px;">
           <div data-view="overview">
             <div id="aus-annual-banner" style="display:none;"></div>
             <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--aus-block-gap, 12px);">
              <div class="ds-card aus-overview-balance-card" style="position:relative;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><div class="ds-card-title">充值余额</div><div id="aus-overview-wallet-btn" class="aus-pill aus-pill-sm"><span style="color:var(--ds-text-2);">余额口径</span><span id="aus-overview-wallet-label" style="font-weight:600;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部钱包合计</span>${icon("chevron-down", 14)}</div><div id="aus-overview-wallet-dropdown" style="display:none;position:absolute;top:44px;right:10px;z-index:20;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.12);padding:6px;min-width:190px;max-height:260px;"></div></div><div class="ds-card-val" id="aus-balance">¥0.00<small>CNY</small></div><div id="aus-balance-remaining" style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);margin-top:6px;min-height:16px;"></div><div style="margin-top:8px;display:flex;gap:6px;"><button id="aus-btn-query-balance" class="ds-btn-pill" style="padding:6px 12px;font-size:var(--aus-fs-sm);">查询余额</button><button id="aus-btn-export" style="padding:6px 10px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;">导出记录</button><button id="aus-btn-import" style="padding:6px 10px;border:1px solid var(--ds-border);border-radius:999px;background:var(--ds-card-inner);color:var(--ds-text);font-size:var(--aus-fs-sm);cursor:pointer;">导入记录</button></div></div>
              <div class="ds-card"><div class="ds-card-title">累计消费</div><div class="ds-card-val" id="aus-total-cost">¥0.0000<small>CNY</small></div><div style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);margin-top:2px;" id="aus-total-tokens">0 tokens</div></div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--aus-block-gap, 12px);margin-top:var(--aus-block-gap, 12px);">
              <div class="ds-card" id="aus-overview-history"></div>
              <div class="ds-card" id="aus-overview-spend"></div>
            </div>
            <div id="aus-overview-four" style="display:grid;grid-template-columns:repeat(4,1fr);gap:var(--aus-block-gap, 12px);margin-top:var(--aus-block-gap, 12px);"></div>
            <div id="aus-heatmap-card-overview" class="ds-card" style="margin-top:var(--aus-block-gap, 12px);width:100%;max-width:100%;overflow:hidden;box-sizing:border-box;">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-wrap:wrap;gap:8px;">
                <div style="font-size:var(--aus-fs-base);font-weight:600;color:var(--ds-text);">Token 使用量热力图</div>
                <div id="aus-heatmap-legend-overview" style="display:flex;align-items:center;gap:3px;font-size:var(--aus-fs-sm);color:var(--ds-text-3);"></div>
              </div>
              <div style="display:flex;gap:0;overflow:hidden;max-width:100%;box-sizing:border-box;">
                <div id="aus-heatmap-labels-overview" style="flex-shrink:0;padding:4px 0"></div>
                <div id="aus-heatmap-scroll-overview" style="overflow-x:auto;overflow-y:hidden;flex:1;min-width:0;max-width:100%;padding:4px 0;cursor:grab;scrollbar-width:thin;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;">
                  <div id="aus-heatmap-container-overview" style="display:inline-block;min-width:max-content;"></div>
                </div>
              </div>
              <div style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);margin-top:6px;display:flex;justify-content:space-between;">
                <span>按日聚合 Token（深绿=高用量，展示近 2 年）</span>
                <span style="color:var(--ds-text-2);">悬停查看日期</span>
              </div>
            </div>
            <div id="aus-chat-summary-overview" class="ds-card" style="margin-top:var(--aus-block-gap, 12px);">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
                <div style="font-size:var(--aus-fs-base);font-weight:600;color:var(--ds-text);">按对话统计</div>
                <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span id="aus-chat-manage-count" style="display:none;font-size:var(--aus-fs-xs);color:var(--ds-text-3);white-space:nowrap;"></span>
                  <button id="aus-chat-manage-btn" type="button" class="aus-manage-chat-btn" title="设置哪些对话出现在按对话统计表与各页「对话」下拉中（不影响数据统计）">${icon("menu", 14)}管理对话</button>
                </div>
              </div>
              <div class="aus-table-scroll" data-scroll-x="1">
                <table style="width:100%;border-collapse:collapse;font-size:var(--aus-fs-sm);white-space:nowrap;min-width:720px;">
                <thead><tr style="color:var(--ds-text-2);border-bottom:1px solid var(--ds-border);text-align:right;"><th style="text-align:left;padding:6px 8px;">对话</th><th data-sort-key="count" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">轮次<span class="aus-sort-ind"></span></th><th data-sort-key="hit" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">命中<span class="aus-sort-ind"></span></th><th data-sort-key="miss" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">未命中<span class="aus-sort-ind"></span></th><th data-sort-key="out" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">输出<span class="aus-sort-ind"></span></th><th data-sort-key="total" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">总 Tokens<span class="aus-sort-ind"></span></th><th data-sort-key="cost" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">总费用<span class="aus-sort-ind"></span></th><th data-sort-key="avgTokens" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">平均 Token/轮<span class="aus-sort-ind"></span></th><th data-sort-key="avgHitRate" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">平均命中率<span class="aus-sort-ind"></span></th></tr></thead>
                <tbody id="aus-chat-summary-tbody"><tr><td colspan="9" style="text-align:center;padding:16px;color:var(--ds-text-3);">暂无数据</td></tr></tbody>
                </table>
              </div>
              <div style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);margin-top:6px;">默认按总 Tokens 倒序，点击表头可切换排序 · 数据来源为全部历史（不受统计页筛选影响）· 点「管理对话」可隐藏不常看的对话</div>
            </div>
            </div>
           <div data-view="chat-manage" style="display:none;">
             <div id="aus-chat-manage-body"></div>
           </div>
           <div data-view="model-manage" style="display:none;">
             <div id="aus-model-manage-body"></div>
           </div>
           <div data-view="tap" style="display:none;">
             <div id="aus-tap-root"></div>
           </div>
          <div data-view="log" style="display:none;">
            <div id="aus-log-body"></div>
          </div>
          <div data-view="stats" style="display:none;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:var(--aus-block-gap, 12px);position:relative;flex-wrap:wrap;">
              <div class="aus-stats-filter">
                <div id="aus-range-btn" class="aus-pill"><span style="color:var(--ds-text-2);">时间维度</span><span id="aus-range-label" style="font-weight:600;color:var(--ds-text);">近 30 天</span>${icon("chevron-down", 14)}</div>
                <div id="aus-range-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);overflow:hidden;flex-direction:row;">
                  <div class="aus-range-menu">
                    <div data-range="all" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">全部</div>
                    <div data-range="today" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">今天</div>
                    <div data-range="yesterday" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">昨天</div>
                    <div data-range="7d" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">近 7 天</div>
                    <div data-range="30d" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">近 30 天</div>
                    <div data-range="month" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">本月</div>
                    <div data-range="lastMonth" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">上月</div>
                    <div data-range="custom" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);color:var(--ds-text);">自定义</div>
                  </div>
                  <div id="aus-date-calendar"></div>
                </div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-type-btn" class="aus-pill"><span style="color:var(--ds-text-2);">请求类型</span><span id="aus-type-label" style="font-weight:600;color:var(--ds-text);">全部</span>${icon("chevron-down", 14)}</div>
                <div id="aus-type-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:150px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-model-btn" class="aus-pill"><span style="color:var(--ds-text-2);">模型</span><span id="aus-model-label" style="font-weight:600;color:var(--ds-text);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon("chevron-down", 14)}</div>
                <div id="aus-model-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:180px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-chat-btn" class="aus-pill"><span style="color:var(--ds-text-2);">对话</span><span id="aus-chat-label" style="font-weight:600;color:var(--ds-text);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon("chevron-down", 14)}</div>
                <div id="aus-chat-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-endpoint-btn" class="aus-pill"><span style="color:var(--ds-text-2);">接入类型</span><span id="aus-endpoint-label" style="font-weight:600;color:var(--ds-text);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon("chevron-down", 14)}</div>
                <div id="aus-endpoint-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-width:320px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-credential-btn" class="aus-pill"><span style="color:var(--ds-text-2);">API 密钥</span><span id="aus-credential-label" style="font-weight:600;color:var(--ds-text);max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon("chevron-down", 14)}</div>
                <div id="aus-credential-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-width:320px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div id="aus-stats-filter-reset" class="aus-filter-reset" title="重置筛选" aria-label="重置筛选" style="display:flex;align-items:center;gap:6px;border:1px solid var(--ds-border);border-radius:999px;background:transparent;color:var(--ds-text-2);cursor:pointer;margin-left:auto;">${icon("refresh", 14)}<span>重置筛选</span></div>
            </div>
            <div id="aus-stats-three" style="display:grid;grid-template-columns:repeat(3,1fr);gap:var(--aus-block-gap, 12px);">
              <div class="ds-card"><div style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);">消费金额</div><div id="aus-stats-cost" style="font-size:22px;font-weight:700;color:var(--ds-text);margin-top:6px;">¥0.00 CNY</div></div>
              <div class="ds-card"><div style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);">API 请求次数</div><div id="aus-stats-req" style="font-size:22px;font-weight:700;color:var(--ds-text);margin-top:6px;">0</div></div>
              <div class="ds-card"><div style="font-size:var(--aus-fs-sm);color:var(--ds-text-2);">Tokens</div><div id="aus-stats-tok" style="font-size:22px;font-weight:700;color:var(--ds-text);margin-top:6px;">0</div></div>
            </div>
            <div id="aus-stats-four" style="display:grid;grid-template-columns:repeat(4,1fr);gap:var(--aus-block-gap, 12px);margin-top:var(--aus-block-gap, 12px);"></div>
            <div id="aus-model-summary" class="ds-card" style="margin-top:var(--aus-block-gap, 12px);">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
                <div style="font-size:var(--aus-fs-base);font-weight:600;color:var(--ds-text);">模型汇总</div>
                <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span id="aus-model-manage-count" style="display:none;font-size:var(--aus-fs-xs);color:var(--ds-text-3);white-space:nowrap;"></span>
                  <button id="aus-model-manage-btn" type="button" class="aus-manage-chat-btn" title="设置哪些模型出现在模型汇总表与各页「模型」下拉中（不影响数据统计）">${icon("menu", 14)}管理模型</button>
                </div>
              </div>
              <div class="aus-table-scroll" data-scroll-x="1">
                <table style="width:100%;border-collapse:collapse;font-size:var(--aus-fs-sm);white-space:nowrap;">
                <thead><tr style="color:var(--ds-text-2);border-bottom:1px solid var(--ds-border);text-align:right;"><th style="text-align:left;padding:6px 8px;">模型</th><th data-sort-key="count" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">调用次数<span class="aus-sort-ind"></span></th><th data-sort-key="hit" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">输入(命中)<span class="aus-sort-ind"></span></th><th data-sort-key="miss" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">输入(未命中)<span class="aus-sort-ind"></span></th><th data-sort-key="out" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">输出<span class="aus-sort-ind"></span></th><th data-sort-key="total" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">总 Tokens<span class="aus-sort-ind"></span></th><th data-sort-key="cost" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">总成本<span class="aus-sort-ind"></span></th><th data-sort-key="avgCost" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">平均成本<span class="aus-sort-ind"></span></th><th data-sort-key="avgDur" title="点击排序" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">平均耗时<span class="aus-sort-ind"></span></th><th data-sort-key="avgRate" title="点击排序 · 含非流式/首字缺失记录的估算值" style="padding:6px 8px;cursor:pointer;user-select:none;white-space:nowrap;">平均速率<span class="aus-sort-ind"></span></th></tr></thead>
                <tbody id="aus-summary-tbody"><tr><td colspan="10" style="text-align:center;padding:16px;color:var(--ds-text-3);">暂无数据</td></tr></tbody>
                </table>
              </div>
            </div>
            <div style="margin-top:var(--aus-block-gap, 12px);">
              ${chartCardHTML({
		title: "自定义图表",
		chartId: "aus-stats-chart",
		height: 300,
		pills: [{
			key: "Y",
			btnId: "aus-chart-y-btn",
			labelId: "aus-chart-y-label",
			dropId: "aus-chart-y-dropdown",
			label: "5 项"
		}, {
			key: "X",
			btnId: "aus-chart-x-btn",
			labelId: "aus-chart-x-label",
			dropId: "aus-chart-x-dropdown",
			label: "轮次"
		}]
	})}
            </div>
            <div id="aus-extra-charts" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--aus-block-gap, 12px);margin-top:var(--aus-block-gap, 12px);">
              ${chartCardHTML({
		title: "Token 趋势",
		chartId: "aus-chart-token",
		pills: [{
			key: "Y",
			btnId: "aus-extra-y-btn-token",
			labelId: "aus-extra-y-label-token",
			dropId: "aus-extra-y-drop-token",
			label: "3 项"
		}, {
			key: "X",
			btnId: "aus-extra-x-btn-token",
			labelId: "aus-extra-x-label-token",
			dropId: "aus-extra-x-drop-token",
			label: "轮次"
		}]
	})}
              ${chartCardHTML({
		title: "费用 趋势",
		chartId: "aus-chart-cost",
		pills: [{
			key: "Y",
			btnId: "aus-extra-y-btn-cost",
			labelId: "aus-extra-y-label-cost",
			dropId: "aus-extra-y-drop-cost",
			label: "1 项"
		}, {
			key: "X",
			btnId: "aus-extra-x-btn-cost",
			labelId: "aus-extra-x-label-cost",
			dropId: "aus-extra-x-drop-cost",
			label: "轮次"
		}]
	})}
              ${chartCardHTML({
		title: "缓存命中 趋势",
		chartId: "aus-chart-hit",
		pills: [{
			key: "X",
			btnId: "aus-extra-x-btn-hit",
			labelId: "aus-extra-x-label-hit",
			dropId: "aus-extra-x-drop-hit",
			label: "轮次"
		}]
	})}
              ${chartCardHTML({
		title: "API请求数 趋势",
		chartId: "aus-chart-req",
		pills: [{
			key: "X",
			btnId: "aus-extra-x-btn-req",
			labelId: "aus-extra-x-label-req",
			dropId: "aus-extra-x-drop-req",
			label: "每日"
		}]
	})}
              ${chartCardHTML({
		title: "耗时与速率 趋势",
		chartId: "aus-chart-dur",
		pills: [{
			key: "X",
			btnId: "aus-extra-x-btn-dur",
			labelId: "aus-extra-x-label-dur",
			dropId: "aus-extra-x-drop-dur",
			label: "轮次"
		}]
	})}
              ${chartCardHTML({
		title: "模型用量占比",
		chartId: "aus-chart-pie",
		pills: [{
			key: "口径",
			btnId: "aus-pie-toggle",
			labelId: "aus-pie-toggle-val",
			dropId: "",
			label: "Token",
			dropdown: false
		}]
	})}
            </div>
            <div id="aus-model-trends" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--aus-block-gap, 12px);margin-top:var(--aus-block-gap, 12px);">
              ${chartCardHTML({
		title: "模型 Token 趋势",
		chartId: "aus-chart-model-token",
		pills: [{
			key: "X",
			btnId: "aus-modeltrends-x-btn-token",
			labelId: "aus-modeltrends-x-label-token",
			dropId: "aus-modeltrends-x-drop-token",
			label: "每日"
		}]
	})}
              ${chartCardHTML({
		title: "模型调用次数趋势",
		chartId: "aus-chart-model-req",
		pills: [{
			key: "X",
			btnId: "aus-modeltrends-x-btn-req",
			labelId: "aus-modeltrends-x-label-req",
			dropId: "aus-modeltrends-x-drop-req",
			label: "每日"
		}]
	})}
            </div>
          </div>
          <div data-view="forecast" style="display:none;">
            <div id="aus-forecast-root" class="aus-forecast-root">
              <div class="aus-forecast-toolbar">
                <div class="aus-forecast-toolbar-main">
                  <div class="aus-forecast-picker">
                    <div id="aus-forecast-chat-btn" class="aus-forecast-pill" title="选择要预测的对话">
                      <span class="aus-forecast-pill-label">对话</span><span id="aus-forecast-chat-label" class="aus-forecast-pill-value">当前对话</span>${icon("chevron-down", 14)}
                    </div>
                    <div id="aus-forecast-chat-dropdown" class="aus-forecast-dropdown"></div>
                  </div>
                  <div id="aus-forecast-model-wrap" class="aus-forecast-picker" style="display:none;">
                    <div id="aus-forecast-model-btn" class="aus-forecast-pill" title="选择计价模型">
                      <span class="aus-forecast-pill-label">计价模型</span><span id="aus-forecast-model-label" class="aus-forecast-pill-value">—</span>${icon("chevron-down", 14)}
                    </div>
                    <div id="aus-forecast-model-dropdown" class="aus-forecast-dropdown"></div>
                  </div>
                  <div class="aus-forecast-picker">
                    <div id="aus-forecast-horizon-btn" class="aus-forecast-pill" title="选择未来预测轮数">
                      <span class="aus-forecast-pill-label">视界</span><span id="aus-forecast-horizon-label" class="aus-forecast-pill-value">10 轮</span>${icon("chevron-down", 14)}
                    </div>
                    <div id="aus-forecast-horizon-dropdown" class="aus-forecast-dropdown"></div>
                  </div>
                  <div id="aus-forecast-hit-control" class="aus-forecast-hit-control"></div>
                  <label class="aus-forecast-toggle">
                    <input id="aus-forecast-compaction-toggle" type="checkbox" checked>
                    <span class="aus-forecast-checkbox" aria-hidden="true"></span>
                    <span id="aus-forecast-compaction-label">压缩情景</span>
                  </label>
                  <button id="aus-forecast-chat-manage-btn" type="button" class="aus-manage-chat-btn" title="设置哪些对话出现在「对话」下拉中（不影响数据统计）">${icon("menu", 14)}管理对话</button>
                </div>
                <div id="aus-forecast-sub" class="aus-forecast-sub"></div>
              </div>
              <div id="aus-forecast-kpis" class="aus-forecast-kpis"></div>
              <div class="ds-card aus-forecast-chart-card">
                <div class="aus-forecast-card-head">
                  <div>
                    <div class="aus-forecast-card-title">轮次趋势与预测</div>
                    <div id="aus-forecast-main-sub" class="aus-forecast-card-sub"></div>
                  </div>
                </div>
                <div id="aus-forecast-main-chart" class="aus-forecast-chart" style="height:300px;"></div>
              </div>
              <div class="aus-forecast-chart-grid">
                <div id="aus-forecast-hit-card" class="ds-card aus-forecast-chart-card">
                  <div class="aus-forecast-card-title">缓存命中率趋势</div>
                  <div id="aus-forecast-hit-chart" class="aus-forecast-chart" style="height:220px;"></div>
                </div>
                <div class="ds-card aus-forecast-chart-card">
                  <div class="aus-forecast-card-title">累计成本趋势</div>
                  <div id="aus-forecast-cost-chart" class="aus-forecast-chart" style="height:220px;"></div>
                </div>
              </div>
              <div class="aus-forecast-two-col">
                <div class="ds-card">
                  <div class="aus-forecast-card-title">对话健康</div>
                  <div id="aus-forecast-health"></div>
                </div>
                <div class="ds-card">
                  <div class="aus-forecast-card-title">上下文压缩</div>
                  <div id="aus-forecast-compaction"></div>
                </div>
              </div>
              <div class="ds-card" id="aus-forecast-efficiency-card">
                <div class="aus-forecast-card-head">
                  <div>
                    <div class="aus-forecast-card-title">模型效率对比</div>
                    <div id="aus-forecast-efficiency-sub" class="aus-forecast-card-sub"></div>
                  </div>
                  <div class="aus-forecast-picker">
                    <div id="aus-forecast-scope-btn" class="aus-forecast-pill">
                      <span class="aus-forecast-pill-label">范围</span><span class="aus-forecast-pill-value">全部历史</span>${icon("chevron-down", 14)}
                    </div>
                    <div id="aus-forecast-scope-dropdown" class="aus-forecast-dropdown"></div>
                  </div>
                </div>
                <div id="aus-forecast-efficiency"></div>
              </div>
              <div class="ds-card">
                <button id="aus-forecast-top-toggle" class="aus-forecast-top-toggle" type="button">▸ 最耗对话 Top</button>
                <div id="aus-forecast-top" style="display:none;"></div>
              </div>
            </div>
          </div>
          <div data-view="wallet" style="display:none;">
            <div id="aus-wallet"></div>
          </div>
          <div data-view="history" style="display:none;">
            <div id="${COLD_WARN_HOST_ID}" style="display:none;"></div>
            <div id="aus-history-health" style="display:none;"></div>
            <div id="aus-history-filter-host" style="display:flex;align-items:center;gap:8px;margin-bottom:var(--aus-block-gap, 12px);position:relative;flex-wrap:wrap;">
              <div class="aus-stats-filter">
                <div id="aus-history-type-btn" class="aus-pill"><span style="color:var(--ds-text-2);">请求类型</span><span id="aus-history-type-label" style="font-weight:600;color:var(--ds-text);">全部</span>${icon("chevron-down", 14)}</div>
                <div id="aus-history-type-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:150px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-history-model-btn" class="aus-pill"><span style="color:var(--ds-text-2);">模型</span><span id="aus-history-model-label" style="font-weight:600;color:var(--ds-text);max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon("chevron-down", 14)}</div>
                <div id="aus-history-model-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:180px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-history-chat-btn" class="aus-pill"><span style="color:var(--ds-text-2);">对话</span><span id="aus-history-chat-label" style="font-weight:600;color:var(--ds-text);max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon("chevron-down", 14)}</div>
                <div id="aus-history-chat-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-history-endpoint-btn" class="aus-pill"><span style="color:var(--ds-text-2);">接入类型</span><span id="aus-history-endpoint-label" style="font-weight:600;color:var(--ds-text);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon("chevron-down", 14)}</div>
                <div id="aus-history-endpoint-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-width:320px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div class="aus-stats-filter">
                <div id="aus-history-credential-btn" class="aus-pill"><span style="color:var(--ds-text-2);">API 密钥</span><span id="aus-history-credential-label" style="font-weight:600;color:var(--ds-text);max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">全部</span>${icon("chevron-down", 14)}</div>
                <div id="aus-history-credential-dropdown" style="display:none;position:absolute;top:40px;left:0;z-index:10;background:var(--ds-card-inner);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.12);min-width:200px;max-width:320px;max-height:260px;overflow:auto;padding:8px;"></div>
              </div>
              <div id="aus-history-filter-reset" class="aus-filter-reset" title="重置筛选" aria-label="重置筛选" style="display:flex;align-items:center;gap:6px;border:1px solid var(--ds-border);border-radius:999px;background:transparent;color:var(--ds-text-2);cursor:pointer;margin-left:auto;">${icon("refresh", 14)}<span>重置筛选</span></div>
              <button id="aus-history-log-btn" type="button" class="aus-pill" title="问题反馈：查看最近一轮请求的标头、正文与响应元数据（与设置页「问题反馈」是同一页）">反馈</button>
            </div>
            <div id="aus-history"></div>
          </div>
          <div data-view="settings" style="display:none;">
            <div id="aus-settings-entries" style="display:none;grid-template-columns:1fr;gap:var(--aus-block-gap, 12px);margin-bottom:var(--aus-block-gap, 12px);">${SETTINGS_ENTRIES.map((e) => {
		const version = e.view === "about" && appVersionText() ? "<span class=\"aus-settings-entry-version\" title=\"当前版本与构建号\">v" + appVersionText() + (appBuildText() ? " · b" + appBuildText() : "") + "</span>" : "";
		return `
              <div class="aus-settings-entry" data-settings-entry="${e.view}" role="button" tabindex="0">
                <span class="aus-settings-entry-icon">${icon(e.icon, 20)}</span>
                <span class="aus-settings-entry-text">
                  <span class="aus-settings-entry-label">${e.label}${version}</span>
                  <span class="aus-settings-entry-desc">${e.desc}</span>
                </span>
                ${e.view === "about" ? "<span class=\"aus-entry-badge\" data-update-badge=\"1\" data-on=\"0\">新版本</span>" : ""}
                <span class="aus-settings-entry-arrow">${icon("chevron-right", 16)}</span>
              </div>`;
	}).join("")}
            </div>
            <div id="aus-settings"></div>
          </div>
          <div data-view="help" style="display:none;">${helpViewHTML()}</div>
          <div data-view="about" style="display:none;">
            <div style="display:grid;gap:var(--aus-block-gap, 12px);">
              <div class="ds-card" style="line-height:1.7;font-size:var(--aus-fs-base);color:var(--ds-text);">
                <div id="aus-about-brand" style="font-size:var(--aus-fs-base);font-weight:600;cursor:default;user-select:none;">关于<br/>API用量统计</div>
                <div style="margin-top:6px;font-size:var(--aus-fs-sm);color:var(--ds-text-3);">v${appVersionText()}${appBuildText() ? " · 构建 " + appBuildText() : ""}</div>
                <div style="margin-top:8px;color:var(--ds-text-2);">致力于实现最全面的用量可视化统计<br/><br/>仓库：<a href="https://github.com/janmk1453/Api-Usage" target="_blank" style="color:var(--ds-text);">janmk1453/Api-Usage</a></div>
              </div>
              <div class="ds-card" style="display:grid;gap:8px;">
                <div style="font-size:var(--aus-fs-base);font-weight:600;color:var(--ds-text);">检查更新</div>
                <div id="aus-update-banner" style="display:none;padding:8px 10px;border-radius:8px;background:var(--ds-yellow-bg);border:1px solid var(--ds-yellow-border);font-size:var(--aus-fs-sm);color:var(--ds-text);"></div>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  <div style="position:relative;z-index:5;">
                    <button id="aus-update-branch-btn" class="ds-btn-pill" style="padding:6px 14px;font-size:var(--aus-fs-sm);">更新分支：<span id="aus-update-branch-label">main</span></button>
                    <div id="aus-update-branch-dropdown" style="display:none;position:absolute;top:calc(100% + 6px);left:0;min-width:150px;padding:6px;background:var(--ds-bg);border:1px solid var(--ds-border);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.12);z-index:60;flex-direction:column;gap:4px;">
                      <div data-update-branch="main" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);">main（稳定）</div>
                      <div data-update-branch="dev" style="padding:8px 10px;border-radius:8px;cursor:pointer;font-size:var(--aus-fs-base);">dev（测试）</div>
                    </div>
                  </div>
                  <button id="aus-check-update" class="ds-btn-pill" style="padding:6px 14px;font-size:var(--aus-fs-sm);">检查更新</button>
                  <button id="aus-run-update" class="ds-btn-pill" style="display:none;padding:6px 14px;font-size:var(--aus-fs-sm);">更新并刷新</button>
                </div>
                <div style="font-size:var(--aus-fs-sm);color:var(--ds-text-3);">可选择 main（稳定）或 dev（测试）分支获取更新，默认 main；更新完成后自动刷新网页。</div>
              </div>
              ${renderAnnouncementCard()}
              ${renderChangelogCard()}
            </div>
          </div>
        </div>
      </div>
      <div id="aus-history-detail-scrim" aria-hidden="true"></div>
      <aside id="aus-history-detail" style="display:none;">
        <div id="aus-history-detail-head">
          <span id="aus-history-detail-grip" aria-hidden="true"></span>
          <div id="aus-history-detail-heading">
            <span id="aus-history-detail-title">记录详情</span>
            <span id="aus-history-detail-sub"></span>
          </div>
          <button id="aus-history-detail-close" title="关闭" aria-label="关闭详情">${icon("close", 16)}</button>
        </div>
        <div id="aus-history-detail-body"></div>
      </aside>
    </div>
    </div>
    </div>
    <div id="aus-bottom-nav" style="display:none;">
      <div id="aus-bottom-indicator" aria-hidden="true"></div>
      ${MOBILE_TABS.map((t) => `
        <div class="aus-bottom-item" data-bottom-nav="${t.view}" role="tab" title="${t.label}">
          <span class="aus-bottom-icon">${icon(t.icon, 22)}</span>
          <span class="aus-bottom-label">${t.label}</span>
          ${t.view === "settings" ? "<span class=\"aus-bottom-badge\" data-update-badge=\"1\" data-on=\"0\" title=\"检测到新版本，去「设置 → 关于」查看\">新版本</span>" : ""}
        </div>`).join("")}
    </div>
    <!-- 年度报告：面板直属全屏层，不走 #aus-main（避免 container-type 的包含块把 fixed/absolute 层困住） -->
    <div data-view="annual" class="aus-ar-view" style="display:none;">
      <div id="aus-annual-root"></div>
      <!-- 分享卡工作室：与报告同层，跟随年度视图一起显隐 -->
      <div id="aus-annual-share" class="aus-share-layer" hidden></div>
    </div>
  `;
	const sbOverlay = doc.createElement("div");
	sbOverlay.id = "aus-sidebar-overlay";
	sbOverlay.style.cssText = "display:none;";
	panel.appendChild(sbOverlay);
	doc.body.appendChild(overlay);
	doc.body.appendChild(panel);
	try {
		import("./update-6bdeY3a2.js").then((n) => n.n).then((mod) => mod.syncUpdateIndicators?.());
	} catch {}
	try {
		applyTheme(theme);
	} catch {}
	try {
		(window.parent || window).addEventListener("resize", positionPanel, { passive: true });
	} catch {}
	doc.getElementById("aus-panel-close")?.addEventListener("click", closePanel);
	doc.getElementById("aus-mobile-panel-close")?.addEventListener("click", closePanel);
	doc.getElementById("aus-history-detail-close")?.addEventListener("click", () => closeHistoryDetail(doc));
	doc.getElementById("aus-history-detail-scrim")?.addEventListener("click", () => closeHistoryDetail(doc));
	doc.querySelectorAll("#aus-sidebar [data-nav]").forEach((el) => {
		el.addEventListener("click", () => {
			const v = el.getAttribute("data-nav");
			if (v) switchView(v);
			if (mobileOpen) {
				mobileOpen = false;
				syncMobileSidebar(doc);
			}
		});
	});
	doc.querySelectorAll("#aus-bottom-nav [data-bottom-nav]").forEach((el) => {
		el.addEventListener("click", () => {
			if (Date.now() - lastBottomTapAt < 600) return;
			const v = el.getAttribute("data-bottom-nav");
			if (v) handleBottomTabTap(v);
		});
	});
	doc.querySelectorAll("#aus-settings-entries [data-settings-entry]").forEach((el) => {
		el.addEventListener("click", () => {
			const v = el.getAttribute("data-settings-entry");
			if (v) switchView(v);
		});
		el.addEventListener("keydown", (e) => {
			if (e.key !== "Enter" && e.key !== " ") return;
			e.preventDefault();
			const v = el.getAttribute("data-settings-entry");
			if (v) switchView(v);
		});
	});
	doc.getElementById("aus-mobile-back")?.addEventListener("click", () => switchView(returnFromChild()));
	doc.getElementById("aus-chat-manage-btn")?.addEventListener("click", () => openChatManage("overview"));
	doc.getElementById("aus-forecast-chat-manage-btn")?.addEventListener("click", () => openChatManage("forecast"));
	doc.getElementById("aus-panel")?.addEventListener("click", (e) => {
		const target = e.target;
		if (target?.closest?.("#aus-settings-chat-manage")) openChatManage("settings");
		if (target?.closest?.("#aus-settings-model-manage")) openModelManage("settings");
		if (target?.closest?.("#aus-settings-request-log")) openRequestLog("settings");
		if (target?.closest?.("#aus-annual-banner")) {
			resetAnnualReport();
			switchView("annual");
		}
	});
	initChatManageView({ go: () => switchView(chatManageOrigin) });
	doc.getElementById("aus-model-manage-btn")?.addEventListener("click", () => openModelManage("stats"));
	initModelManageView({ go: () => switchView(modelManageOrigin) });
	doc.getElementById("aus-history-log-btn")?.addEventListener("click", () => openRequestLog("history"));
	initTapView({ go: () => switchView(returnFromChild()) });
	initLogView({
		go: () => switchView(returnFromChild()),
		goTap: () => openTap("log")
	});
	initAnnualReportView({ go: () => switchView(returnFromChild()) });
	const applyCollapsed = (v) => {
		collapsed = v;
		const sb = doc.getElementById("aus-sidebar");
		const brand = doc.getElementById("aus-brand");
		const btn = doc.getElementById("aus-sidebar-toggle");
		if (!sb) return;
		if (isNarrowPanel(doc)) {
			if (mobileNavMode() === "sidebar") syncMobileSidebar(doc);
			return;
		}
		sb.setAttribute("data-collapsed", collapsed ? "1" : "0");
		sb.style.setProperty("width", collapsed ? "60px" : "260px", "important");
		sb.style.setProperty("min-width", collapsed ? "60px" : "260px", "important");
		sb.style.setProperty("max-width", collapsed ? "60px" : "260px", "important");
		if (brand) brand.style.setProperty("display", collapsed ? "none" : "flex", "important");
		if (btn) btn.innerHTML = collapsed ? icon("chevron-right", 14) : icon("chevron-left", 14);
		doc.querySelectorAll("#aus-sidebar .aus-nav-label").forEach((el) => {
			el.style.setProperty("display", collapsed ? "none" : "inline", "important");
		});
		doc.querySelectorAll("#aus-sidebar .aus-nav-item").forEach((el) => {
			el.style.justifyContent = collapsed ? "center" : "flex-start";
		});
		doc.querySelectorAll("#aus-sidebar .aus-nav-item").forEach((el) => {
			el.style.padding = collapsed ? "10px 0" : "10px 12px";
		});
	};
	doc.getElementById("aus-sidebar-toggle")?.addEventListener("click", () => applyCollapsed(!collapsed));
	doc.getElementById("aus-hamburger-btn")?.addEventListener("click", () => {
		mobileOpen = !mobileOpen;
		syncMobileSidebar(doc);
	});
	/**
	* 把「移动端兼容 UI」开关状态写到 #aus-panel[data-mobile-nav]（CSS 靠这个属性二选一），
	* 并立刻按新布局重排：关掉抽屉、必要时恢复宽屏折叠、重算底栏高亮与返回箭头。
	*/
	const applyMobileNavModeLocal = () => {
		const pn = doc.getElementById("aus-panel");
		if (pn) pn.setAttribute("data-mobile-nav", mobileNavMode());
		mobileOpen = false;
		syncMobileSidebar(doc);
		if (!isNarrowPanel(doc)) applyCollapsed(collapsed);
		paintNavState(doc, bottomNavActive(doc), false);
	};
	applyMobileNavModeImpl = applyMobileNavModeLocal;
	applyMobileNavModeLocal();
	try {
		let rzT = null;
		const onResize = () => {
			if (rzT) return;
			rzT = setTimeout(() => {
				rzT = null;
				if (!isNarrowPanel(doc)) {
					mobileOpen = false;
					syncMobileSidebar(doc);
					applyCollapsed(collapsed);
				} else syncMobileSidebar(doc);
				paintNavState(doc, bottomNavActive(doc), false);
				try {
					positionPanel();
				} catch {}
			}, 150);
		};
		window.parent?.addEventListener("resize", onResize);
		window.addEventListener("resize", onResize);
	} catch {}
	try {
		const vv = window.visualViewport;
		let vvRaf = null;
		const onViewportChange = () => {
			try {
				syncViewportHeight();
			} catch {}
			if (vvRaf) return;
			vvRaf = (typeof requestAnimationFrame === "function" ? requestAnimationFrame : (fn) => setTimeout(fn, 16))(() => {
				vvRaf = null;
				try {
					syncViewportHeight();
				} catch {}
				try {
					paintNavState(doc, bottomNavActive(doc), false);
				} catch {}
				try {
					positionPanel();
				} catch {}
			});
		};
		vv?.addEventListener?.("resize", onViewportChange, { passive: true });
		vv?.addEventListener?.("scroll", onViewportChange, { passive: true });
	} catch {}
	bindPanel(doc);
	bindHistoryFilters(doc);
	bindImportExport(doc);
	renderSettings(doc);
	bindHistoryCompare();
	bindChangelog(doc);
	bindAnnouncementCard(doc);
	bindAboutBrandTap(doc, () => {
		openChangelogDialog({
			currentVersion: APP_VERSION,
			onOpenAll: () => switchView("about"),
			markSeen: false
		});
	});
	initStatsView();
	initExtraCharts();
	try {
		initForecastView();
	} catch {}
	try {
		import("./update-6bdeY3a2.js").then((n) => n.n).then((m) => {
			const branchBtn = doc.getElementById("aus-update-branch-btn");
			const branchLabel = doc.getElementById("aus-update-branch-label");
			const branchDrop = doc.getElementById("aus-update-branch-dropdown");
			if (!branchBtn || !branchLabel || !branchDrop) return;
			const renderBranch = () => {
				const branch = m.getUpdateBranch();
				branchLabel.textContent = branch;
				branchDrop.querySelectorAll("[data-update-branch]").forEach((el) => {
					const active = el.getAttribute("data-update-branch") === branch;
					el.style.background = active ? "var(--ds-card)" : "transparent";
					el.style.fontWeight = active ? "600" : "400";
				});
			};
			renderBranch();
			branchBtn.onclick = (e) => {
				e.stopPropagation();
				branchDrop.style.display = branchDrop.style.display === "flex" ? "none" : "flex";
			};
			branchDrop.querySelectorAll("[data-update-branch]").forEach((el) => {
				el.onclick = () => {
					const branch = el.getAttribute("data-update-branch");
					if (branch !== "main" && branch !== "dev") return;
					m.setUpdateBranch(branch);
					renderBranch();
					closeDropdownInstant(branchDrop);
					m.checkUpdate(true);
				};
			});
			doc.addEventListener("click", (ev) => {
				const drop = doc.getElementById("aus-update-branch-dropdown");
				if (!drop) return;
				if (!ev?.target?.closest?.("#aus-update-branch-dropdown") && !ev?.target?.closest?.("#aus-update-branch-btn")) drop.style.display = "none";
			});
		}).catch(() => {});
		const updBtn = doc.getElementById("aus-check-update");
		if (updBtn) updBtn.onclick = () => {
			updBtn.textContent = "检查中…";
			updBtn.setAttribute("disabled", "");
			import("./update-6bdeY3a2.js").then((n) => n.n).then((m) => m.checkUpdate(true).finally(() => {
				updBtn.textContent = "检查更新";
				updBtn.removeAttribute("disabled");
			}));
		};
		const runUpdBtn = doc.getElementById("aus-run-update");
		if (runUpdBtn) runUpdBtn.onclick = () => {
			if (runUpdBtn.hasAttribute("disabled")) return;
			runUpdBtn.textContent = "更新中…";
			runUpdBtn.setAttribute("disabled", "");
			import("./update-6bdeY3a2.js").then((n) => n.n).then((m) => m.updateSelf()).then((res) => {
				if (res.ok && res.changed) {
					const bannerEl = doc.getElementById("aus-update-banner");
					if (bannerEl) {
						bannerEl.style.display = "block";
						bannerEl.style.background = "var(--ds-green-bg)";
						bannerEl.style.borderColor = "var(--ds-green)";
						bannerEl.textContent = `已更新到 ${res.branch} 分支，正在刷新页面…`;
					}
					runUpdBtn.textContent = "即将刷新…";
					setTimeout(() => {
						try {
							window.parent?.location?.reload?.();
						} catch {
							try {
								location.reload();
							} catch {}
						}
					}, 1500);
					return;
				}
				runUpdBtn.textContent = "更新并刷新";
				runUpdBtn.removeAttribute("disabled");
				if (res.ok && !res.changed) {
					const bannerEl = doc.getElementById("aus-update-banner");
					if (bannerEl) {
						bannerEl.style.display = "block";
						bannerEl.style.background = "var(--ds-green-bg)";
						bannerEl.style.borderColor = "var(--ds-green)";
						bannerEl.textContent = `已是最新版本（${res.branch}），无需更新` + (res.commit ? "（" + res.commit + "）" : "");
					}
					runUpdBtn.style.display = "none";
				}
			}).catch(() => {
				runUpdBtn.textContent = "更新并刷新";
				runUpdBtn.removeAttribute("disabled");
			});
		};
	} catch {}
	switchView("overview", { track: false });
	refreshUI();
}
var NARROW_VIEWPORT_MAX = 760;
var backGuardPushed = false;
var backGuardWin = null;
/** 历史记录属于宿主窗口（扩展通常跑在 iframe 里），跨源时回退到自身窗口 */
function backGuardHost() {
	try {
		const w = window.parent;
		if (w && w !== window && w.history) return w;
	} catch {}
	return window;
}
/**
* 是否该接管返回键：窄屏（手机竖屏 / 小窗）或本身就是移动设备
* （平板横屏、折叠屏展开后宽度会超过 760，但返回键行为与手机一致）。
*/
function isNarrowViewport() {
	try {
		const w = backGuardHost();
		const width = Number(w?.innerWidth || window.innerWidth || 0);
		if (width > 0 && width <= NARROW_VIEWPORT_MAX) return true;
		return mobileDeviceHint();
	} catch {
		return false;
	}
}
/** 关掉面板内最上面的一层浮层（展开的胶囊下拉 / 历史详情窗口），关掉了返回 true */
function closeTopOverlay() {
	const doc = getDoc$1();
	try {
		const open = Array.from(doc.querySelectorAll("[data-aus-drop-open=\"1\"]"));
		if (open.length) {
			for (const el of open) closeDropdownInstant(el);
			return true;
		}
	} catch {}
	if (activeHistoryDetailTs !== null) try {
		closeHistoryDetail(doc, true);
		return true;
	} catch {}
	return false;
}
/**
* 打开面板时压入唯一一条哨兵：把「系统返回」从「退出酒馆」改成「关掉面板」。
* 桌面端不接管，保持「后退 = 回上一页」的原生语义。
*/
function armBackGuard() {
	if (backGuardPushed) return;
	if (!isNarrowViewport()) {
		backDebug("arm-skip-wide");
		return;
	}
	const w = backGuardHost();
	try {
		if (!w?.history?.pushState) return;
		backGuardWin = w;
		backGuardPushed = true;
		w.addEventListener("popstate", onBackGuardPop);
		const base = stripGuardState(w.history.state);
		if (base) w.history.replaceState(base, "");
		w.history.pushState(nextGuardState(base ?? w.history.state, 1), "");
		backDebug("arm", {
			depth: 1,
			len: w.history.length
		});
	} catch (e) {
		backDebug("arm-error", { msg: String(e) });
		backGuardPushed = false;
		backGuardWin = null;
	}
}
/**
* 系统返回：直接把面板关掉，回到酒馆页面。
* 这里**不做任何历史操作**（约束①）——用户这一下已经退回酒馆那条记录了，
* 剩下的收尾只是关 DOM，历史一动就可能在下次手势里被吃掉。
*/
function onBackGuardPop(ev) {
	backDebug("pop-enter", {
		evDepth: readGuardDepth(ev?.state),
		open: panelOpen
	});
	if (!panelOpen) {
		releaseBackGuard(false);
		return;
	}
	const w = backGuardWin;
	backGuardWin = null;
	backGuardPushed = false;
	if (w) try {
		w.removeEventListener("popstate", onBackGuardPop);
	} catch {}
	backDebug("pop-close-panel");
	try {
		closeTopOverlay();
	} catch {}
	try {
		closePanel();
	} catch {}
}
/**
* 解除接管。
* stepBack=true（点关闭按钮 / 按 Esc）时把还压在上面的那条哨兵退回去，
* 否则它会留在历史里，让「关掉面板后按返回」第一下什么都不发生；
* 由返回键触发时传 false——那时用户这一下已经退到酒馆记录上了，绝不能再去 go。
*/
function releaseBackGuard(stepBack = true) {
	const w = backGuardWin;
	const pushed = backGuardPushed;
	backGuardWin = null;
	backGuardPushed = false;
	backDebug("release", {
		stepBack,
		pushed
	});
	if (!w) return;
	try {
		w.removeEventListener("popstate", onBackGuardPop);
	} catch {}
	if (!stepBack || !pushed) return;
	let depth = 0;
	try {
		depth = readGuardDepth(w.history?.state);
	} catch {}
	if (depth <= 0) return;
	setTimeout(() => {
		let left = 0;
		try {
			left = readGuardDepth(w.history?.state);
		} catch {}
		if (left <= 0) return;
		try {
			w.history.go(-left);
		} catch {}
	}, 250);
}
function resetPanelState() {
	try {
		disposeChartFullscreen();
	} catch {}
	try {
		disposeHistoryCardModelFit();
	} catch {}
	panelCreated = false;
	panelOpen = false;
	try {
		releaseBackGuard();
	} catch {}
}
/** 打开面板时试弹未读公告（异步、失败静默；判定见 announcement-dialog.ts） */
function maybeShowAnnouncements() {
	try {
		import("./announcement-dialog-BMJ8BsDW.js").then((m) => m.maybeShowAnnouncementDialog()).catch(() => {});
	} catch {}
}
function openPanel() {
	const doc = getDoc$1();
	panelOpenStartTs = nowTs();
	try {
		trackOpen();
	} catch {}
	let ov = doc.getElementById("aus-overlay");
	let pn = doc.getElementById("aus-panel");
	if (!ov || !pn) {
		createPanel();
		ov = doc.getElementById("aus-overlay");
		pn = doc.getElementById("aus-panel");
		if (!ov || !pn) return;
	}
	try {
		trackPage(currentView);
	} catch {}
	ov.style.display = "block";
	pn.style.display = "flex";
	try {
		applyMobileNavModeImpl?.();
	} catch {}
	positionPanel();
	requestAnimationFrame(() => {
		ov.style.opacity = "1";
		positionPanel();
		try {
			if (panelOpenStartTs) trackRender(nowTs() - panelOpenStartTs);
		} catch {}
	});
	panelOpen = true;
	backDebug("open-panel");
	try {
		armBackGuard();
	} catch {}
	refreshUI();
	try {
		import("./collector-ChTHgpMk.js").then((m) => m.reconcileOnPanelOpen()).catch(() => {});
	} catch {}
	try {
		import("./update-6bdeY3a2.js").then((n) => n.n).then((m) => {
			m.syncUpdateIndicators?.();
			m.maybeAutoCheck();
		});
	} catch {}
	try {
		setTimeout(() => {
			let changelogShown = false;
			try {
				changelogShown = maybeShowChangelogDialog({
					onOpenAll: () => switchView("about"),
					onClose: () => setTimeout(maybeShowAnnouncements, 300)
				});
			} catch {}
			if (changelogShown) return;
			maybeShowAnnouncements();
		}, 320);
	} catch {}
}
function closePanel() {
	const doc = getDoc$1();
	try {
		exitChartFullscreen();
	} catch {}
	try {
		hideAllChartTooltips();
	} catch {}
	const ov = doc.getElementById("aus-overlay");
	const pn = doc.getElementById("aus-panel");
	if (ov) {
		ov.style.opacity = "0";
		setTimeout(() => {
			ov.style.display = "none";
		}, 200);
	}
	if (pn) pn.style.display = "none";
	mobileOpen = false;
	syncMobileSidebar(doc);
	panelOpen = false;
	backDebug("close-panel");
	try {
		releaseBackGuard();
	} catch {}
	try {
		flushTelemetry("close");
	} catch {}
}
function togglePanel() {
	if (panelOpen) closePanel();
	else openPanel();
}
//#endregion
//#region src/ui/peak-dot.ts
function isPeak(ts) {
	const hours = state$2.settings.peakHours || [];
	return isPeakHour$1(ts, hours, state$2.settings.extraOffDays);
}
function getPeakStatus(now = Date.now()) {
	const extraOffDays = state$2.settings.extraOffDays;
	if (isWeekendDay(now)) return {
		color: "#22c55e",
		label: "周末全天低谷"
	};
	if (isChinaHoliday(now)) return {
		color: "#22c55e",
		label: "法定节假日全天低谷"
	};
	if (isExtraOffDay(now, extraOffDays)) return {
		color: "#22c55e",
		label: "自定义空闲日全天低谷"
	};
	if (isPeak(now)) return {
		color: "#ef4444",
		label: "高峰时段"
	};
	const d = new Date(now);
	const mins = d.getHours() * 60 + d.getMinutes();
	let nearest = 1440;
	for (const h of state$2.settings.peakHours || []) {
		let diff = parseInt(h.start.split(":")[0]) * 60 + parseInt(h.start.split(":")[1] || "0") - mins;
		if (diff < 0) diff += 1440;
		if (diff < nearest) nearest = diff;
	}
	if (nearest <= 10) return {
		color: "#eab308",
		label: `距高峰 ${nearest} 分`
	};
	return {
		color: "#22c55e",
		label: "非高峰"
	};
}
function updatePeakDot() {
	const dot = (window.parent?.document ?? document).getElementById("aus-peak-dot-indicator");
	if (!dot) return;
	if (state$2.settings.peakDot === false) {
		dot.style.display = "none";
		return;
	}
	dot.style.display = "block";
	const st = getPeakStatus();
	dot.style.background = st.color;
	dot.style.boxShadow = `0 0 8px ${st.color}`;
	dot.title = `API用量统计 · ${st.label}`;
}
var peakTimer = null;
function clampPos(left, top) {
	const w = window.parent?.innerWidth ?? window.innerWidth;
	const h = window.parent?.innerHeight ?? window.innerHeight;
	return {
		left: Math.min(Math.max(left, 0), w - 40),
		top: Math.min(Math.max(top, 0), h - 40)
	};
}
function stopPeakDot() {
	if (peakTimer) {
		try {
			clearInterval(peakTimer);
		} catch {}
		peakTimer = null;
	}
	try {
		(window.parent?.document ?? document).getElementById("aus-peak-dot-indicator")?.remove();
	} catch {}
}
function createPeakDot() {
	const doc = window.parent?.document ?? document;
	if (doc.getElementById("aus-peak-dot-indicator")) return;
	const dot = doc.createElement("div");
	dot.id = "aus-peak-dot-indicator";
	dot.style.cssText = "position:fixed;width:18px;height:18px;border-radius:50%;z-index:3000;cursor:grab;opacity:0.85;border:2px solid rgba(0,0,0,0.25);transition:opacity 0.2s;user-select:none;touch-action:none;";
	let saved = null;
	try {
		const v = localStorage.getItem("ds_ds_peak_dot_pos");
		if (v) saved = JSON.parse(v);
	} catch {}
	if (saved && typeof saved.left === "number" && typeof saved.top === "number") {
		const c = clampPos(saved.left, saved.top);
		dot.style.left = c.left + "px";
		dot.style.top = c.top + "px";
	} else {
		dot.style.right = "16px";
		dot.style.top = "60px";
	}
	doc.body.appendChild(dot);
	updatePeakDot();
	peakTimer = setInterval(updatePeakDot, 3e4);
	dot.addEventListener("pointerdown", (e) => {
		e.preventDefault();
		try {
			dot.setPointerCapture(e.pointerId);
		} catch {}
		dot.style.cursor = "grabbing";
		const rect = dot.getBoundingClientRect();
		const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
		const onMove = (ev) => {
			dot.style.right = "auto";
			dot.style.left = ev.clientX - sx + "px";
			dot.style.top = ev.clientY - sy + "px";
		};
		const onUp = (ev) => {
			dot.style.cursor = "grab";
			dot.removeEventListener("pointermove", onMove);
			dot.removeEventListener("pointerup", onUp);
			try {
				dot.releasePointerCapture(ev.pointerId);
			} catch {}
			const c = clampPos(parseInt(dot.style.left) || 0, parseInt(dot.style.top) || 0);
			dot.style.left = c.left + "px";
			dot.style.top = c.top + "px";
			try {
				localStorage.setItem("ds_ds_peak_dot_pos", JSON.stringify({
					left: c.left,
					top: c.top
				}));
			} catch {}
		};
		dot.addEventListener("pointermove", onMove);
		dot.addEventListener("pointerup", onUp);
	});
}
//#endregion
//#region src/services/message-cost/render.ts
/**
* 消息头元信息渲染（DOM 侧）
*
* 只在消息头部插入 <small class="aus-mes-meta">，**绝不写 message.extra / chat 数据**——
* 那会随聊天落盘、进导出与 WebDAV，用户换个扩展就脏了。
*
* 环境分叉：
*  - TauriTavern 内核已自带「首字延迟 / 生成速度 / 缓存命中率」三块（.mes_generation_ttft 等），
*    扩展只补一个价格，避免两份数字并排；
*  - SillyTavern 内核只有 token 计数、没有这几项，扩展把四项全画出来。
*/
/** 注入节点类名：刷新时先按它删旧节点再重画，避免重复堆叠 */
var MESSAGE_META_CLASS = "aus-mes-meta";
/** 内核是否已自带这三块（TauriTavern 的开关就挂在设置页上，是最稳的探针） */
function hasNativeGenerationInfo() {
	try {
		return !!document.getElementById("messageFirstTokenEnabled");
	} catch {
		return false;
	}
}
/** 价格文本：与面板同口径（4 位小数），但不带币种码，免得消息头太长 */
function moneyText(cny) {
	const cur = getDisplayCurrency();
	const v = cnyToDisplay$1(Number.isFinite(cny) ? cny : 0);
	return `${cur.symbol}${v.toFixed(4)}`;
}
function tokenText(n) {
	return Math.round(Number.isFinite(n) ? n : 0).toLocaleString("zh-CN");
}
/**
* 从酒馆消息里取配对锚点。swipe_info[swipe_id] 是那一条分支自己的起止与 extra，
* 切 swipe 后必须用它，否则会拿主字段（最后一次生成）错配。
*/
function anchorOfMessage(message, chatId) {
	const msg = message || {};
	const swipeId = Number(msg.swipe_id);
	const swipes = Array.isArray(msg.swipe_info) ? msg.swipe_info : [];
	const swipe = Number.isInteger(swipeId) && swipeId >= 0 ? swipes[swipeId] : null;
	const genStarted = swipe?.gen_started ?? msg.gen_started;
	const genFinished = swipe?.gen_finished ?? msg.gen_finished;
	const extra = swipe?.extra && typeof swipe.extra === "object" ? swipe.extra : msg.extra;
	const cache = extra && typeof extra === "object" ? extra.prompt_cache : null;
	return {
		chatId,
		genStarted,
		genFinished,
		promptCache: cache && typeof cache === "object" ? {
			input_tokens: cache.input_tokens,
			cached_tokens: cache.cached_tokens
		} : null,
		model: extra && typeof extra === "object" ? extra.model : null
	};
}
/** 组装消息头要显示的片段；返回空数组表示无需插入任何节点 */
function buildMessageMetaParts(usage, options, native) {
	if (!usage) return [];
	const parts = [];
	const title = [
		usage.model || "未知模型",
		`命中 ${tokenText(usage.cacheHitTokens)} · 未命中 ${tokenText(usage.cacheMissTokens)} · 输出 ${tokenText(usage.completionTokens)}`,
		pricingSourceLabel(usage.pricingSource)
	].filter(Boolean).join("｜");
	if (!native && options.ttft && usage.ttft > 0) parts.push({
		kind: "ttft",
		text: `TTFT ${(usage.ttft / 1e3).toFixed(1)}s`,
		title: `首字延迟 ${Math.round(usage.ttft)}ms｜${title}`
	});
	if (!native && options.rate && usage.tokenRate > 0) parts.push({
		kind: "rate",
		text: `${usage.tokenRate.toFixed(1)} token/s`,
		title: `生成速度（输出 Token ÷ 生成耗时）｜${title}`
	});
	if (!native && options.cache && usage.promptTokens > 0) parts.push({
		kind: "cache",
		text: `Cache hit ${usage.cacheHitRate.toFixed(0)}%`,
		title: `缓存命中率 ${usage.cacheHitRate.toFixed(1)}%｜${title}`
	});
	if (options.cost) {
		const text = usage.pricingSource === "unpriced" ? "待定价" : `${usage.costEstimated ? "≈" : ""}${moneyText(usage.cost)}`;
		parts.push({
			kind: "cost",
			text,
			title: `本条对话费用｜${title}`
		});
	}
	return parts;
}
/** 把片段画进消息头；没有片段就把旧节点清掉 */
function paintMessageMeta(mesEl, parts) {
	if (!mesEl) return;
	const host = mesEl.querySelector(".mes_header_info .alignItemsBaseline") || mesEl.querySelector(".ch_name .alignItemsBaseline") || mesEl.querySelector(".ch_name") || mesEl;
	host.querySelectorAll(`.${MESSAGE_META_CLASS}`).forEach((node) => node.remove());
	if (!parts.length) return;
	for (const part of parts) {
		const el = document.createElement("small");
		el.className = `mes_generation_info ${MESSAGE_META_CLASS}`;
		el.dataset.kind = part.kind;
		el.textContent = part.text;
		if (part.title) el.title = part.title;
		host.appendChild(el);
	}
}
//#endregion
//#region src/services/message-cost/settings-row.ts
/**
* 在宿主「用户设置 → 消息显示」一栏里注入 API 用量统计自己的开关。
*
* 为什么不写进宿主 power_user 设置：那些字段会随酒馆的设置导出、跨设备同步，
* 我们把状态留在扩展自己的 settings 里，卸载/重装互不影响；这里只借用宿主的 checkbox 样式。
*/
/** 注入行的类名，卸载时按它整体删除 */
var SETTING_ROW_CLASS = "aus-mes-cost-row";
/** 价格一项两套内核都有；另外三项 TauriTavern 内核自带，不需要重复注入 */
var ROWS = [
	{
		key: "messageCost",
		id: "aus_message_cost_enabled",
		label: "消息费用",
		title: "在每条回复旁显示这一轮对话的费用"
	},
	{
		key: "messageTtft",
		id: "aus_message_ttft_enabled",
		label: "首字延迟",
		title: "在每条回复旁显示首字延迟"
	},
	{
		key: "messageRate",
		id: "aus_message_rate_enabled",
		label: "生成速度",
		title: "在每条回复旁显示生成速度（输出 Token ÷ 生成耗时）"
	},
	{
		key: "messageCache",
		id: "aus_message_cache_enabled",
		label: "缓存命中率",
		title: "在每条回复旁显示缓存命中率"
	}
];
function rowsToInstall() {
	return hasNativeGenerationInfo() ? ROWS.filter((row) => row.key === "messageCost") : ROWS;
}
function anchorLabel() {
	const id = hasNativeGenerationInfo() ? "messageCacheEnabled" : "messageTokensEnabled";
	return (document.getElementById(id) || document.getElementById("messageTokensEnabled"))?.closest("label") || null;
}
function removeMessageCostRows() {
	document.querySelectorAll(`.${SETTING_ROW_CLASS}`).forEach((node) => node.remove());
}
/**
* 注入开关行。onChange 在用户勾选后回调，由调用方决定何时重画消息头
* （用回调而不是直接 import，避免 settings-row ↔ index 循环依赖）。
*/
function installMessageCostRows(onChange) {
	removeMessageCostRows();
	const anchor = anchorLabel();
	if (!anchor || !anchor.parentElement) return;
	let cursor = anchor;
	for (const row of rowsToInstall()) {
		const label = document.createElement("label");
		label.className = `checkbox_label ${SETTING_ROW_CLASS}`;
		label.setAttribute("for", row.id);
		label.title = row.title;
		const input = document.createElement("input");
		input.type = "checkbox";
		input.id = row.id;
		input.checked = !!state$2.settings?.[row.key];
		const small = document.createElement("small");
		small.textContent = row.label;
		label.appendChild(input);
		label.appendChild(small);
		input.addEventListener("change", () => {
			state$2.settings[row.key] = input.checked;
			saveHot({ settings: state$2.settings });
			onChange();
		});
		cursor.insertAdjacentElement("afterend", label);
		cursor = label;
	}
}
/** 内核把 gen_started/gen_finished 写成 Date，structuredClone 后仍是 Date；老数据可能是数字或字符串 */
function toMs(value) {
	if (value == null) return null;
	if (typeof value === "number") return Number.isFinite(value) ? value : null;
	if (value instanceof Date) {
		const t = value.getTime();
		return Number.isFinite(t) ? t : null;
	}
	if (typeof value === "string") {
		const t = Date.parse(value);
		return Number.isFinite(t) ? t : null;
	}
	const getTime = value?.getTime;
	if (typeof getTime === "function") {
		const t = Number(getTime.call(value));
		return Number.isFinite(t) ? t : null;
	}
	return null;
}
function finiteNumber(value) {
	if (typeof value === "number") return Number.isFinite(value) ? value : null;
	if (typeof value === "string" && value.trim() !== "") {
		const n = parseFloat(value);
		return Number.isFinite(n) ? n : null;
	}
	return null;
}
/** 只认「酒馆主流程」的记录：旧记录没有 requestOrigin，按空来源放行 */
function isTavernEntry(entry) {
	const kind = entry?.requestOrigin?.kind;
	return kind == null || kind === "tavern" || kind === "unknown";
}
function toUsage(entry, confidence) {
	const promptTokens = finiteNumber(entry?.prompt_tokens) ?? 0;
	const cacheHitTokens = finiteNumber(entry?.cache_hit_tokens) ?? 0;
	const cacheMissTokens = finiteNumber(entry?.cache_miss_tokens) ?? Math.max(0, promptTokens - cacheHitTokens);
	const hitRate = finiteNumber(entry?.cache_hit_rate) ?? (promptTokens > 0 ? cacheHitTokens / promptTokens * 100 : 0);
	return {
		timestamp: finiteNumber(entry?.timestamp) ?? 0,
		model: String(entry?.model || ""),
		cost: finiteNumber(entry?.cost) ?? 0,
		costEstimated: entry?.costEstimated === true || entry?.usageSource === "estimated",
		pricingSource: String(entry?.pricingSource || ""),
		promptTokens,
		cacheHitTokens,
		cacheMissTokens,
		completionTokens: finiteNumber(entry?.completion_tokens) ?? 0,
		ttft: finiteNumber(entry?.ttft) ?? 0,
		tokenRate: finiteNumber(entry?.tokenRate) ?? 0,
		cacheHitRate: hitRate,
		confidence
	};
}
/**
* 在 entries（通常是 state.history，最近的在前）里找出这条消息对应的记录。
* 认不出返回 null —— 调用方不显示任何东西，绝不猜一条。
*/
function matchMessageUsage(anchor, entries) {
	if (!anchor || !Array.isArray(entries) || !entries.length) return null;
	const start = toMs(anchor.genStarted);
	const end = toMs(anchor.genFinished);
	const chatId = anchor.chatId ? String(anchor.chatId) : null;
	const wantInput = finiteNumber(anchor.promptCache?.input_tokens);
	const wantCached = finiteNumber(anchor.promptCache?.cached_tokens);
	const inWindow = [];
	for (const entry of entries) {
		const ts = finiteNumber(entry?.timestamp);
		if (ts == null) continue;
		if (chatId && entry.chatId && String(entry.chatId) !== chatId) continue;
		if (start != null && ts < start - 1500) continue;
		if (end != null) {
			if (ts > end + 5e3) continue;
		} else if (start != null && ts < start) continue;
		inWindow.push(entry);
	}
	if (!inWindow.length) return null;
	if (wantInput != null && wantCached != null) {
		const byFingerprint = inWindow.filter((entry) => finiteNumber(entry.prompt_tokens) === wantInput && (finiteNumber(entry.cache_hit_tokens) ?? 0) === wantCached);
		if (byFingerprint.length) {
			const best = pickNearest(byFingerprint, end ?? start);
			if (best) return toUsage(best, "fingerprint");
		}
	}
	const tavern = inWindow.filter(isTavernEntry);
	if (!tavern.length) return null;
	const ref = end ?? start;
	const ranked = ref == null ? tavern.slice().sort((a, b) => (finiteNumber(b.timestamp) ?? 0) - (finiteNumber(a.timestamp) ?? 0)) : pickNearest(tavern, ref) ? sortByDistance(tavern, ref) : tavern.slice();
	const chosen = ranked[0];
	if (!chosen) return null;
	if (end != null && ranked.length > 1) {
		const d0 = Math.abs((finiteNumber(ranked[0].timestamp) ?? 0) - end);
		const d1 = Math.abs((finiteNumber(ranked[1].timestamp) ?? 0) - end);
		if (Math.abs(d1 - d0) < 300 && !(finiteNumber(ranked[0].prompt_tokens) === finiteNumber(ranked[1].prompt_tokens) && finiteNumber(ranked[0].completion_tokens) === finiteNumber(ranked[1].completion_tokens))) return null;
	}
	return toUsage(chosen, end != null ? "time" : ranked.length === 1 ? "loose" : "time");
}
function sortByDistance(entries, ref) {
	return entries.slice().sort((a, b) => {
		return Math.abs((finiteNumber(a.timestamp) ?? 0) - ref) - Math.abs((finiteNumber(b.timestamp) ?? 0) - ref);
	});
}
function pickNearest(entries, ref) {
	if (!entries.length) return null;
	if (ref == null) return entries[0] || null;
	return sortByDistance(entries, ref)[0] || null;
}
//#endregion
//#region src/services/message-cost/index.ts
/**
* 消息费用 / 首字延迟 / 生成速度 / 缓存命中率：面板外的一层展示
*
* 数据全部取自 Api-Usage 自己的历史记录（state.history，即热区最近 2000 条，不读冷库），
* 这里只做「消息 ↔ 记录」配对与 DOM 绘制，不改采集链路，也不写聊天数据。
*/
var REFRESH_DEBOUNCE_MS = 250;
/** 生成结束后记录可能还没入库，稍等再画一次 */
var SETTLE_DELAY_MS = 400;
var installed$1 = false;
var observer = null;
var timer = null;
var painting = false;
var stopDataEvents = [];
function ctx() {
	try {
		return globalThis.SillyTavern?.getContext?.() || null;
	} catch {
		return null;
	}
}
function optionsOf() {
	const s = state$2.settings || {};
	return {
		cost: s.messageCost === true,
		ttft: s.messageTtft === true,
		rate: s.messageRate === true,
		cache: s.messageCache === true
	};
}
function isOwnNode(node) {
	if (!node) return false;
	if (node.nodeType === Node.TEXT_NODE) return isOwnNode(node.parentNode);
	if (node.nodeType !== Node.ELEMENT_NODE) return true;
	const el = node;
	return el.classList.contains("aus-mes-meta") || !!el.querySelector?.(`.aus-mes-meta`);
}
function clearMeta(mesEl) {
	mesEl.querySelectorAll(`.${MESSAGE_META_CLASS}`).forEach((node) => node.remove());
}
function paintAll() {
	const opts = optionsOf();
	const native = hasNativeGenerationInfo();
	const anyOn = opts.cost || !native && (opts.ttft || opts.rate || opts.cache);
	const c = ctx();
	const chat = Array.isArray(c?.chat) ? c.chat : [];
	const chatId = (() => {
		try {
			const id = c?.getCurrentChatId?.();
			return id == null || id === "" ? null : String(id);
		} catch {
			return null;
		}
	})();
	const nodes = document.querySelectorAll("#chat .mes");
	painting = true;
	try {
		if (!anyOn) {
			nodes.forEach((node) => clearMeta(node));
			return;
		}
		nodes.forEach((node) => {
			const mesid = Number(node.getAttribute("mesid"));
			const message = Number.isInteger(mesid) ? chat[mesid] : null;
			if (!message || message.is_user || message.is_system) {
				clearMeta(node);
				return;
			}
			paintMessageMeta(node, buildMessageMetaParts(matchMessageUsage(anchorOfMessage(message, chatId), state$2.history), opts, native));
		});
	} finally {
		setTimeout(() => {
			painting = false;
		}, 0);
	}
}
function schedule(delay = 0) {
	if (!installed$1) return;
	if (timer) clearTimeout(timer);
	timer = setTimeout(() => {
		timer = null;
		try {
			paintAll();
		} catch (err) {
			console.warn("[Api-Usage] 消息费用渲染失败", err);
		}
	}, Math.max(0, delay));
}
/** 外部可调用：数据变化后重画（index.ts 的 ApiUsageStat 门面会暴露它） */
function refreshMessageCost(delay = 0) {
	schedule(delay);
}
function installMessageCost() {
	if (installed$1) return;
	installed$1 = true;
	stopDataEvents = [on(DataEvents.UPDATED, () => schedule(0)), on(DataEvents.HISTORY_ADDED, () => schedule(0))];
	installMessageCostRows(() => schedule(0));
	const es = ctx()?.eventSource;
	const et = ctx()?.event_types;
	if (es?.on && et) {
		const bind = (name, delay) => {
			const type = et[name];
			if (!type) return;
			try {
				es.on(type, () => schedule(delay));
			} catch {}
		};
		bind("CHARACTER_MESSAGE_RENDERED", 0);
		bind("MESSAGE_UPDATED", 300);
		bind("MESSAGE_SWIPED", 0);
		bind("CHAT_CHANGED", 100);
		bind("GENERATION_ENDED", SETTLE_DELAY_MS);
		bind("MESSAGE_RECEIVED", SETTLE_DELAY_MS);
		bind("GENERATION_ENDED", SETTLE_DELAY_MS * 3);
	}
	try {
		const chatEl = document.getElementById("chat");
		if (chatEl && typeof MutationObserver !== "undefined") {
			observer = new MutationObserver((records) => {
				if (painting) return;
				if (records.some((record) => {
					if (record.type !== "childList") return false;
					return [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)].some((node) => !isOwnNode(node));
				})) schedule(REFRESH_DEBOUNCE_MS);
			});
			observer.observe(chatEl, {
				childList: true,
				subtree: true
			});
		}
	} catch {}
	schedule(0);
}
function uninstallMessageCost() {
	installed$1 = false;
	for (const stop of stopDataEvents) try {
		stop();
	} catch {}
	stopDataEvents = [];
	if (timer) {
		clearTimeout(timer);
		timer = null;
	}
	observer?.disconnect();
	observer = null;
	removeMessageCostRows();
	try {
		document.querySelectorAll(`#chat .mes .${MESSAGE_META_CLASS}`).forEach((node) => node.remove());
	} catch {}
}
//#endregion
//#region src/services/slash-commands.ts
/**
* 斜杠命令：/aus（别名 /use、/usage）打开「API 用量统计」面板。
*
* 只做「打开面板」一件事：
* - 面板是全屏覆盖层，命令的价值是省掉翻魔法棒菜单这一步（窄屏尤其明显）；
* - 取数、口径与钱包规则仍归 data 层与面板，命令不新增任何数据通路；
* - 与「让模型自己查用量」（函数工具）是两回事，各自独立，都不影响采集。
*
* 兼容性：addCommandObject 与 SlashCommand.fromProps 不是所有酒馆版本都有，
* 一律能力检测，缺一样就静默不注册（面板、采集、统计完全不受影响）。
*/
var COMMAND_NAME = "aus";
/**
* use 是很常见的动词，可能已被别的扩展占用：注册前逐个别名检查，
* 被占的别名直接跳过——绝不覆盖别人的命令（酒馆的重复注册是静默覆盖）。
*/
var PREFERRED_ALIASES = ["use", "usage"];
var installed = false;
var registered = null;
function hasOwn(obj, key) {
	return !!obj && Object.prototype.hasOwnProperty.call(obj, key);
}
function readContext() {
	try {
		const st = globalThis.SillyTavern;
		if (typeof st?.getContext === "function") return st.getContext();
	} catch {}
	return null;
}
/** 打开面板：优先走入口挂的门面，拿不到再直接取面板模块（两者都失败才返回 false） */
async function openStatPanel() {
	const api = globalThis.ApiUsageStat;
	if (typeof api?.openPanel === "function") try {
		api.openPanel();
		return true;
	} catch {}
	try {
		const mod = await Promise.resolve().then(() => panel_exports);
		if (typeof mod?.openPanel === "function") {
			mod.openPanel();
			return true;
		}
	} catch {}
	return false;
}
/**
* 注册斜杠命令（幂等）。返回当前是否已注册成功；
* 酒馆版本不支持或主名被占时返回 false，且不抛错、不改别人的命令。
*/
function installSlashCommands() {
	if (installed) return true;
	const ctx = readContext();
	const parser = ctx?.SlashCommandParser;
	const SlashCommand = ctx?.SlashCommand;
	if (typeof parser?.addCommandObject !== "function" || typeof SlashCommand?.fromProps !== "function") return false;
	const commands = parser.commands || {};
	if (hasOwn(commands, COMMAND_NAME)) return false;
	const aliases = PREFERRED_ALIASES.filter((name) => !hasOwn(commands, name));
	try {
		const command = SlashCommand.fromProps({
			name: COMMAND_NAME,
			aliases,
			callback: async () => await openStatPanel() ? "已打开 API 用量统计面板" : "没打开：酒馆上下文还没就绪，稍后再试 /aus",
			returns: "打开结果提示（配合 /echo 才会显示）",
			helpString: "<div>打开「API 用量统计」面板，和自己点魔法棒菜单里的入口一样。</div><div>直接敲 <code>/aus</code> 即可" + (aliases.length ? "；也支持 " + aliases.map((a) => "<code>/" + a + "</code>").join("、") : "") + "。</div><div>想看到提示文字，写成 <code>/aus | /echo</code>。</div>"
		});
		parser.addCommandObject(command);
		registered = command;
		installed = true;
		log.debug("斜杠命令已注册 /aus", aliases);
		return true;
	} catch (err) {
		log.debug("斜杠命令注册失败", err);
		return false;
	}
}
/** 卸载时只摘掉自己注册的那一条（含自己的别名），不动别人的命令 */
function uninstallSlashCommands() {
	const command = registered;
	installed = false;
	registered = null;
	if (!command) return;
	try {
		const commands = readContext()?.SlashCommandParser?.commands;
		if (!commands) return;
		const name = String(command.name || "");
		if (name && commands[name] === command) delete commands[name];
		const aliases = Array.isArray(command.aliases) ? command.aliases : [];
		for (const alias of aliases) if (commands[alias] === command) delete commands[alias];
	} catch {}
}
//#endregion
//#region src/index.ts
/**
* API用量统计 — 全屏独立面板 + 魔法棒入口
* 入口：酒馆左下角魔法棒（#extensionsMenu） → 点击打开全屏用量页
* 面板：独立于酒馆的 #aus-overlay + #aus-panel 全屏页面，DeepSeek 浅色风格
*/
try {
	installBackDebug();
} catch {}
try {
	installConsoleRing();
} catch {}
try {
	registerRequestOriginSelf(import.meta.url);
} catch {}
var MODULE = "api_usage_stat";
var wandRetryTimer = null;
var mountRetryTimer = null;
var interceptionRetryTimer = null;
function onEscapeKey(e) {
	if (e.key === "Escape") closePanel();
}
function onPageHide() {
	try {
		import("./persistence-kHMQTzyt.js").then((n) => n.g).then((m) => m.flushSaveHot()).catch(() => {});
	} catch {}
}
function cleanupRuntimeBindings() {
	if (wandRetryTimer) {
		try {
			clearInterval(wandRetryTimer);
		} catch {}
		wandRetryTimer = null;
	}
	if (mountRetryTimer) {
		try {
			clearTimeout(mountRetryTimer);
		} catch {}
		mountRetryTimer = null;
	}
	if (interceptionRetryTimer) {
		try {
			clearInterval(interceptionRetryTimer);
		} catch {}
		interceptionRetryTimer = null;
	}
	try {
		const ctx = globalThis.SillyTavern?.getContext?.();
		if (ctx?.eventSource?.off) {
			ctx.eventSource.off(ctx.event_types?.APP_READY, onAppReady);
			ctx.eventSource.off(ctx.event_types?.APP_INITIALIZED, onAppInitialized);
			ctx.eventSource.off(ctx.event_types?.CHAT_CHANGED, onChatChanged);
		}
	} catch {}
	try {
		getDoc().removeEventListener("keydown", onEscapeKey);
	} catch {}
	try {
		window.removeEventListener("pagehide", onPageHide);
	} catch {}
}
function onAppReady() {
	try {
		createPanel();
	} catch {}
	try {
		ensureWandEntry();
	} catch {}
	try {
		installSlashCommands();
	} catch {}
	try {
		refreshUI();
	} catch {}
	try {
		import("./interception-CVvGsutw.js").then((n) => n.n).then((m) => m.installInterception()).catch(() => {});
	} catch {}
	try {
		import("./collector-ChTHgpMk.js").then((m) => m.initAgentUsage()).catch(() => {});
	} catch {}
	try {
		import("./request-tap-CSgHdY4V.js").then((n) => n.t).then((m) => m.installRequestTap()).catch(() => {});
	} catch {}
	try {
		import("./tap-backfill-CSWOQ-eZ.js").then((m) => m.installTapBackfill()).catch(() => {});
	} catch {}
	try {
		installMessageCost();
	} catch {}
}
function onAppInitialized() {
	try {
		ensureWandEntry();
	} catch {}
	try {
		installSlashCommands();
	} catch {}
	try {
		import("./interception-CVvGsutw.js").then((n) => n.n).then((m) => m.installInterception()).catch(() => {});
	} catch {}
	try {
		import("./collector-ChTHgpMk.js").then((m) => m.initAgentUsage()).catch(() => {});
	} catch {}
	try {
		import("./request-tap-CSgHdY4V.js").then((n) => n.t).then((m) => m.installRequestTap()).catch(() => {});
	} catch {}
	try {
		import("./tap-backfill-CSWOQ-eZ.js").then((m) => m.installTapBackfill()).catch(() => {});
	} catch {}
	try {
		installMessageCost();
	} catch {}
}
function onChatChanged() {
	try {
		if (state$2.settings.historyScope === "current") refreshUI();
	} catch {}
}
function getDoc() {
	return window.parent?.document ?? document;
}
function ensureStyleScope() {
	try {
		document.documentElement.removeAttribute("data-extension");
		document.documentElement.removeAttribute("data-ds-theme");
		const doc = getDoc();
		doc.documentElement.removeAttribute("data-ds-theme");
		if (doc.documentElement.getAttribute("data-extension") === "api-usage-stat" && doc.getElementById("aus-panel")) doc.documentElement.removeAttribute("data-extension");
	} catch {}
}
async function initStore() {
	await repository.hydrate();
}
function injectWandEntry() {
	const doc = getDoc();
	const menu = doc.getElementById("extensionsMenu") || doc.getElementById("extensions_menu") || doc.querySelector("#extensionsMenu") || doc.querySelector("#extensions_menu") || doc.querySelector(".extensionsMenu") || doc.getElementById("extensions_settings") || doc.querySelector("#rm_extensions_block");
	if (!menu) return false;
	if (doc.getElementById("aus_wand_container")) return true;
	const container = doc.createElement("div");
	container.id = "aus_wand_container";
	container.className = "extension_container";
	container.innerHTML = "<div id=\"aus_wand_entry\" class=\"list-group-item flex-container flexGap5\" style=\"cursor:pointer;\"><div class=\"fa-solid fa-chart-column extensionsMenuExtensionButton\"></div>API用量统计</div>";
	try {
		menu.appendChild(container);
	} catch {
		return false;
	}
	const btn = doc.getElementById("aus_wand_entry");
	if (btn) btn.addEventListener("click", () => togglePanel());
	log.debug("魔法棒入口已注入");
	return true;
}
function ensureWandEntry() {
	if (injectWandEntry()) {
		if (wandRetryTimer) {
			clearInterval(wandRetryTimer);
			wandRetryTimer = null;
		}
		return;
	}
	if (wandRetryTimer) clearInterval(wandRetryTimer);
	let tries = 0;
	wandRetryTimer = setInterval(() => {
		tries++;
		if (injectWandEntry() || tries > 20) {
			clearInterval(wandRetryTimer);
			wandRetryTimer = null;
		}
	}, 500);
}
/** 运行时收尾：卸载拦截器与采集、拆掉面板 DOM、停全部定时器与事件监听（数据一律不动） */
async function teardownRuntime() {
	try {
		uninstallMessageCost();
	} catch {}
	try {
		uninstallSlashCommands();
	} catch {}
	try {
		import("./interception-CVvGsutw.js").then((n) => n.n).then((m) => m.uninstallInterception?.());
	} catch {}
	try {
		import("./collector-ChTHgpMk.js").then((m) => m.uninstallAgentUsage?.()).catch(() => {});
	} catch {}
	try {
		const doc = getDoc();
		doc.getElementById("aus-overlay")?.remove();
		doc.getElementById("aus-panel")?.remove();
		doc.getElementById("aus_wand_container")?.remove();
		doc.getElementById("aus-peak-dot-indicator")?.remove();
	} catch {}
	try {
		resetPanelState();
	} catch {}
	try {
		stopPeakDot();
	} catch {}
	try {
		(await import("./balance-B4KF8BRM.js").then((n) => n.t)).stopBalanceTimer?.();
	} catch {}
	try {
		(await import("./currency-DshRS2Oj.js").then((n) => n.n)).stopRateTimer?.();
	} catch {}
	try {
		(await import("./pricing-sync-CNwNQZfl.js").then((n) => n.o)).stopPricingSyncTimer?.();
	} catch {}
	cleanupRuntimeBindings();
}
async function onInstall() {
	log.debug("installed");
	try {
		const { loadHot } = await import("./persistence-kHMQTzyt.js").then((n) => n.g);
		await loadHot();
	} catch {}
}
async function onUpdate() {
	log.debug("updated");
}
async function onDelete() {
	log.debug("deleted");
	try {
		const { flushSaveHot } = await import("./persistence-kHMQTzyt.js").then((n) => n.g);
		flushSaveHot();
	} catch {}
	await teardownRuntime();
	try {
		delete globalThis.ApiUsageStat;
		delete globalThis.ApiUsageStatInterceptor;
	} catch {}
}
/**
* 卸载前彻底清除本扩展留下的数据（memory/settings/IndexedDB/localStorage 全清）。
* 触发条件：酒馆 > 扩展管理 > 删除扩展时勾选「同时清理扩展数据」，
* 或点该扩展的「清理数据」按钮；两者都由酒馆前端在删目录前调用本钩子。
* 注意：这是不可恢复的操作，酒馆给钩子的超时是 5 秒。
*/
async function onClean() {
	log.debug("cleaning");
	try {
		const { flushSaveHot } = await import("./persistence-kHMQTzyt.js").then((n) => n.g);
		flushSaveHot();
	} catch {}
	await teardownRuntime();
	try {
		const { wipeAllExtensionData } = await import("./wipe-data-BgBrpjdy.js");
		const report = await wipeAllExtensionData();
		log.debug("cleaned", report);
	} catch (err) {
		log.debug("clean failed", err);
	}
}
function onEnable() {
	log.debug("enabled");
	try {
		installMessageCost();
	} catch {}
	try {
		import("./interception-CVvGsutw.js").then((n) => n.n).then((m) => m.installInterception());
	} catch {}
	try {
		import("./collector-ChTHgpMk.js").then((m) => m.initAgentUsage()).catch(() => {});
	} catch {}
	try {
		import("./balance-B4KF8BRM.js").then((n) => n.t).then((m) => m.restartBalanceTimer?.());
	} catch {}
	try {
		import("./currency-DshRS2Oj.js").then((n) => n.n).then((m) => m.restartRateTimer?.());
	} catch {}
	try {
		import("./pricing-sync-CNwNQZfl.js").then((n) => n.o).then((m) => m.restartPricingSyncTimer?.());
	} catch {}
}
async function onDisable() {
	log.debug("disabled");
	try {
		const { flushSaveHot } = await import("./persistence-kHMQTzyt.js").then((n) => n.g);
		flushSaveHot();
	} catch {}
	await teardownRuntime();
	try {
		unwatchSystemTheme();
	} catch {}
}
async function onActivate() {
	ensureStyleScope();
	try {
		injectWandEntry();
		ensureWandEntry();
	} catch {}
	try {
		installSlashCommands();
	} catch {}
	try {
		installInterception();
	} catch {}
}
async function init() {
	ensureStyleScope();
	try {
		setTimeout(() => {
			import("./update-6bdeY3a2.js").then((n) => n.n).then((m) => m.probeForcedUpdateAtStartup()).catch(() => {});
		}, 3e3);
	} catch {}
	try {
		applyTheme(state$2.settings.theme);
	} catch {}
	try {
		await initStore();
	} catch (e) {
		console.error("[API用量统计] initStore 失败", e);
	}
	try {
		initTelemetry();
	} catch {}
	try {
		(await import("./balance-B4KF8BRM.js").then((n) => n.t)).restartBalanceTimer?.();
	} catch {}
	try {
		(await import("./currency-DshRS2Oj.js").then((n) => n.n)).restartRateTimer?.();
	} catch {}
	try {
		(await import("./pricing-sync-CNwNQZfl.js").then((n) => n.o)).restartPricingSyncTimer?.();
	} catch {}
	try {
		installInterception();
	} catch {}
	try {
		import("./collector-ChTHgpMk.js").then((m) => m.initAgentUsage()).catch(() => {});
	} catch {}
	const mount = () => {
		try {
			applyTheme(state$2.settings.theme);
		} catch {}
		try {
			watchSystemTheme();
		} catch {}
		try {
			createPanel();
		} catch {}
		try {
			ensureWandEntry();
		} catch {}
		try {
			installSlashCommands();
		} catch {}
		try {
			createPeakDot();
		} catch {}
		try {
			refreshUI();
		} catch {}
		try {
			installMessageCost();
		} catch {}
		try {
			import("./pricing-sync-CNwNQZfl.js").then((n) => n.o).then((m) => m.markLegacySyncedModels?.()).catch(() => {});
		} catch {}
	};
	if (globalThis.SillyTavern?.getContext) mount();
	else mountRetryTimer = window.setTimeout(mount, 1500);
	try {
		const ctx = globalThis.SillyTavern?.getContext?.();
		ctx?.eventSource?.on?.(ctx?.event_types?.APP_READY, onAppReady);
		ctx?.eventSource?.on?.(ctx?.event_types?.APP_INITIALIZED, onAppInitialized);
		ctx?.eventSource?.on?.(ctx?.event_types?.CHAT_CHANGED, onChatChanged);
		let retry = 0;
		interceptionRetryTimer = setInterval(() => {
			retry++;
			try {
				if (globalThis.SillyTavern?.getContext?.()?.eventSource) try {
					if (installInterception()) {
						clearInterval(interceptionRetryTimer);
						interceptionRetryTimer = null;
					}
				} catch {}
			} catch {}
			if (retry > 6 && interceptionRetryTimer) {
				clearInterval(interceptionRetryTimer);
				interceptionRetryTimer = null;
			}
		}, 1500);
	} catch {}
	try {
		getDoc().addEventListener("keydown", onEscapeKey);
	} catch {}
	try {
		window.addEventListener("pagehide", onPageHide);
	} catch {}
	globalThis.ApiUsageStat = {
		MODULE,
		refreshUI,
		refreshTheme,
		updatePeakDot,
		openPanel,
		closePanel,
		togglePanel,
		state: state$2,
		injectWandEntry: ensureWandEntry,
		refreshMessageCost
	};
}
init();
//#endregion
export { onActivate, onClean, onDelete, onDisable, onEnable, onInstall, onUpdate, panel_exports as t };
