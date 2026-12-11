import { pn as __exportAll } from "./graphic-BAx7jeh4.js";
import { S as DEFAULT_EXCHANGE_RATE, w as EXCHANGE_RATE_FETCH_INTERVAL, y as saveHot } from "./persistence-Bnhe42XK.js";
import "./detail-store-whGOHIql.js";
//#region src/utils/device.ts
/**
* 设备类型判定（只回答一个问题：这台设备是不是「手指优先」的移动端）。
*
* 用途：「移动端兼容 UI」的默认值只按设备类型决定一次——移动端默认开启底栏，
* 桌面端保持原样（原侧栏抽屉）。判定刻意不看窗口宽度：桌面端把窗口拖窄不该被当成移动端。
* 入口与设置归一化都走 mobileDeviceHint()，结果在本次会话内缓存；
* 一旦用户（或上一版扩展）把开关写进设置，后续版本就不会再碰它。
*/
var hint = null;
/**
* 现场探测：UA 里的移动端关键字 + 粗指针（触屏）与多点触控。
* 拿不到任何线索时按桌面端处理——桌面端保持原样是更保守的选择，
* 也不会把窄窗口误判成手机。
*/
function detectMobileDevice() {
	try {
		const nav = typeof navigator === "undefined" ? null : navigator;
		const win = typeof window === "undefined" ? null : window;
		const ua = String(nav?.userAgent || "");
		const touchPoints = Number(nav?.maxTouchPoints || 0);
		const uaMobile = /Android|iPhone|iPod|iPad|Mobile|Windows Phone|HarmonyOS|OpenHarmony/i.test(ua);
		const iPadDesktopMode = /Macintosh/i.test(ua) && touchPoints > 1;
		if (uaMobile || iPadDesktopMode) return true;
		return !!(win && typeof win.matchMedia === "function" && win.matchMedia("(pointer: coarse)").matches) && touchPoints > 0;
	} catch {
		return false;
	}
}
/** 本次会话的设备判定结果：已注入就用注入值，否则现场探测一次并缓存 */
function mobileDeviceHint() {
	if (hint === null) hint = detectMobileDevice();
	return hint;
}
//#endregion
//#region src/types/settings.ts
var defaultSettings = () => ({
	theme: "light",
	overviewWalletId: "wallet:deepseek-official",
	overviewWalletManuallySet: false,
	balanceInterval: 10,
	debug: false,
	debugHit: 1e4,
	debugMiss: 5e3,
	debugOutput: 2e3,
	debugModel: "deepseek-v4-flash",
	debugDateStart: "",
	debugDateEnd: "",
	debugBatchCount: 30,
	customModels: [],
	peakHours: [{
		start: "09:00",
		end: "12:00"
	}, {
		start: "14:00",
		end: "18:00"
	}],
	extraOffDays: [],
	peakDot: false,
	telemetryEnabled: true,
	mobileCompatUi: mobileDeviceHint(),
	webdav: {
		url: "https://dav.jianguoyun.com/dav/",
		username: "",
		path: "",
		proxy: ""
	},
	historyScope: "all",
	tokenUnitCompact: false,
	overviewFour: [
		"avg_cost",
		"avg_tokens",
		"avg_duration",
		"avg_rate",
		"avg_input_tokens",
		"avg_output_tokens",
		"avg_hit_rate",
		"max_total"
	],
	statsFour: [
		"avg_cost",
		"avg_tokens",
		"avg_think_ratio",
		"truncation_rate"
	],
	modelsPricingCollapsed: true,
	messageCost: false,
	messageTtft: false,
	messageRate: false,
	messageCache: false,
	pricingSync: {
		mode: "add-missing",
		exchangeRate: 7.2,
		useLiveRate: true,
		autoIntervalHours: 0,
		lastSync: null,
		lastRateFetch: null,
		showSyncedModels: false,
		syncedMarkVersion: 0
	}
});
//#endregion
//#region src/store/index.ts
var state = {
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
	startTime: Date.now(),
	lastUsage: null,
	settings: defaultSettings(),
	balance: null,
	customBalance: null,
	wallets: [],
	walletIgnored: [],
	messageCount: 0
};
function getSelectedSave() {
	return {
		history: state.history,
		total_tokens: state.total_tokens,
		total_cost: state.total_cost,
		input_tokens: state.input_tokens,
		output_tokens: state.output_tokens,
		cache_hit_tokens: state.cache_hit_tokens,
		cache_miss_tokens: state.cache_miss_tokens,
		input_cost: state.input_cost,
		output_cost: state.output_cost,
		rounds: state.rounds,
		startTime: state.startTime
	};
}
function getCurrentChatIdForStore() {
	try {
		const ctx = globalThis.SillyTavern?.getContext?.();
		if (ctx?.getCurrentChatId) {
			const v = ctx.getCurrentChatId();
			if (typeof v === "string" && v) return v;
		}
		const chid = globalThis.this_chid;
		const chars = globalThis.characters;
		if (typeof chid === "number" && Array.isArray(chars) && chars[chid]) {
			const c = chars[chid].chat;
			if (typeof c === "string" && c) return c;
		}
	} catch {}
	return null;
}
function getHistoryForDisplay() {
	if ((state.settings.historyScope || "all") !== "current") return state.history || [];
	const cur = getCurrentChatIdForStore();
	if (!cur) return state.history || [];
	return (state.history || []).filter((h) => h.chatId === cur);
}
//#endregion
//#region src/services/currency.ts
var currency_exports = /* @__PURE__ */ __exportAll({
	cnyToDisplay: () => cnyToDisplay,
	fetchLiveRate: () => fetchLiveRate,
	formatMoney: () => formatMoney,
	getDisplayCurrency: () => getDisplayCurrency,
	getEffectiveRate: () => getEffectiveRate,
	getWalletExchangeRate: () => getWalletExchangeRate,
	restartRateTimer: () => restartRateTimer,
	stopRateTimer: () => stopRateTimer,
	walletDrivenCurrency: () => walletDrivenCurrency
});
/**
* 显示币种由钱包驱动：未忽略钱包**全部**为 USD 时全站按美元展示，否则一律按 CNY。
* 内部计价单位始终是 CNY，这里只决定展示换算方式；已移除全局币种开关。
*/
function walletDrivenCurrency() {
	const ignored = new Set(state.walletIgnored || []);
	const wallets = (state.wallets || []).filter((wallet) => wallet && !ignored.has(wallet.id));
	if (!wallets.length) return "CNY";
	return wallets.every((wallet) => String(wallet?.balance?.currency || "CNY").toUpperCase() === "USD") ? "USD" : "CNY";
}
/** USD→CNY 汇率（配置值，兜底 7.2）：用于钱包余额换算与 models.dev 价格换算 */
function getEffectiveRate() {
	const ps = state.settings?.pricingSync;
	const r = parseFloat(String(ps?.exchangeRate));
	if (!isFinite(r) || r <= 0) return DEFAULT_EXCHANGE_RATE;
	return r;
}
/** 钱包余额汇总使用固定配置汇率，不随展示币种开关关闭而退回 1。 */
function getWalletExchangeRate() {
	const ps = state.settings?.pricingSync;
	const r = parseFloat(String(ps?.exchangeRate));
	return isFinite(r) && r > 0 ? r : DEFAULT_EXCHANGE_RATE;
}
function getDisplayCurrency() {
	if (walletDrivenCurrency() === "USD") return {
		code: "USD",
		symbol: "$",
		rate: getEffectiveRate()
	};
	return {
		code: "CNY",
		symbol: "¥",
		rate: 1
	};
}
function cnyToDisplay(cny) {
	const cur = getDisplayCurrency();
	if (cur.code === "USD") return cny / cur.rate;
	return cny;
}
function formatMoney(cny, digits = 4) {
	const cur = getDisplayCurrency();
	const v = cnyToDisplay(cny);
	return `${cur.symbol}${v.toFixed(digits)} ${cur.code}`;
}
var rateInFlight = false;
async function fetchLiveRate(force = false) {
	const ps = state.settings?.pricingSync;
	if (!ps) return null;
	if (!force && ps.lastRateFetch && Date.now() - ps.lastRateFetch < 864e5) return ps.exchangeRate;
	if (rateInFlight) return null;
	rateInFlight = true;
	for (const u of ["https://open.er-api.com/v6/latest/USD", "https://api.exchangerate-api.com/v4/latest/USD"]) try {
		const ctrl = new AbortController();
		const to = setTimeout(() => ctrl.abort(), 6e3);
		const r = await fetch(u, { signal: ctrl.signal });
		clearTimeout(to);
		if (!r.ok) continue;
		const j = await r.json();
		const rate = j?.rates?.CNY ?? j?.rates?.["CNY"] ?? j?.conversion_rates?.CNY;
		const v = parseFloat(String(rate));
		if (isFinite(v) && v > 0) {
			ps.exchangeRate = Math.round(v * 1e4) / 1e4;
			ps.lastRateFetch = Date.now();
			saveHot({ settings: state.settings });
			rateInFlight = false;
			return ps.exchangeRate;
		}
	} catch {}
	rateInFlight = false;
	return null;
}
var rateTimer = null;
function restartRateTimer() {
	if (rateTimer) {
		try {
			clearInterval(rateTimer);
		} catch {}
		rateTimer = null;
	}
	const ps = state.settings?.pricingSync;
	if (!ps?.useLiveRate) return;
	rateTimer = setInterval(() => {
		fetchLiveRate(false).catch(() => {});
	}, EXCHANGE_RATE_FETCH_INTERVAL);
	if (!ps.lastRateFetch || Date.now() - ps.lastRateFetch >= 864e5) fetchLiveRate(false).catch(() => {});
}
function stopRateTimer() {
	if (rateTimer) {
		try {
			clearInterval(rateTimer);
		} catch {}
		rateTimer = null;
	}
}
//#endregion
export { getDisplayCurrency as a, getHistoryForDisplay as c, defaultSettings as d, mobileDeviceHint as f, formatMoney as i, getSelectedSave as l, currency_exports as n, getWalletExchangeRate as o, fetchLiveRate as r, getCurrentChatIdForStore as s, cnyToDisplay as t, state as u };
