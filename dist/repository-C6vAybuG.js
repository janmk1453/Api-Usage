import { pn as __exportAll } from "./graphic-BAx7jeh4.js";
import { d as defaultSettings, f as mobileDeviceHint, l as getSelectedSave, o as getWalletExchangeRate, u as state } from "./currency-DshRS2Oj.js";
import { C as DEFAULT_PEAK_HOURS, D as MAX_HISTORY, O as PRICE_HISTORY, T as HIDDEN_PRICING_MODELS, _ as saveExtensionSettings, b as historyRecordKey, f as getExtensionSettings, h as loadHot, k as PRICING, m as loadHistoryCold, o as clearHistoryCold, r as appendHistoryCold, u as getAllHistory, v as saveHistoryCold, x as DEFAULT_CONTEXT_LIMIT, y as saveHot } from "./persistence-kHMQTzyt.js";
import { r as toast, t as log } from "./logger-8RGXnvfI.js";
import { a as deleteDetail, r as clearDetailStore } from "./detail-store-BHnwe589.js";
import { a as isUnsafeKey, c as localDay$1, i as isPeakHour$1, n as isChinaHoliday, o as isValidDayKey, r as isExtraOffDay, s as isWeekendDay } from "./date-Dsu8hrMO.js";
import { n as emit, t as DataEvents } from "./events-BD2MbRMW.js";
import { _ as readAllRecords, c as getAllStatsRows, d as getRecord, f as getRecordsByAgentRunId, g as putEntries, h as isHistoryStoreAvailable, i as clearAllRecords, l as getMeta, m as getRecordsByTimestamp, o as countRecords, p as getRecordsByIds, s as deleteByIds, u as getRecentRecords, v as setMeta } from "./history-store-BiDJ5qRP.js";
//#region src/types/wallet.ts
var DEEPSEEK_WALLET_ID = "wallet:deepseek-official";
/**
* 价格同步的模型目录清单：models.dev 里**厂商自营**的那些目录（不含 OpenRouter / Groq /
* SiliconFlow 这类聚合渠道）。**数组顺序就是同名模型跨厂商出现时的取价优先级**——
* 官方直营目录在前、国内站先于海外站、云平台托管目录垫底，这样 `glm-5.4` 取的是智谱官方价，
* 而不是阿里云 / 腾讯云 / 华为云转售的同一模型价格。
*/
var WALLET_CATALOG_PROVIDERS = [
	{
		id: "deepseek",
		label: "DeepSeek"
	},
	{
		id: "openai",
		label: "OpenAI"
	},
	{
		id: "anthropic",
		label: "Anthropic"
	},
	{
		id: "google",
		label: "Google"
	},
	{
		id: "xai",
		label: "xAI"
	},
	{
		id: "mistral",
		label: "Mistral"
	},
	{
		id: "moonshotai-cn",
		label: "Kimi（月之暗面）"
	},
	{
		id: "moonshotai",
		label: "Moonshot AI"
	},
	{
		id: "zhipuai",
		label: "智谱 AI"
	},
	{
		id: "zai",
		label: "Z.AI"
	},
	{
		id: "minimax-cn",
		label: "MiniMax（国内）"
	},
	{
		id: "minimax",
		label: "MiniMax"
	},
	{
		id: "xiaomi",
		label: "小米 MiMo"
	},
	{
		id: "longcat",
		label: "美团 LongCat"
	},
	{
		id: "bailing",
		label: "蚂蚁百灵"
	},
	{
		id: "stepfun",
		label: "阶跃星辰"
	},
	{
		id: "stepfun-ai",
		label: "StepFun"
	},
	{
		id: "inception",
		label: "Inception"
	},
	{
		id: "liquid",
		label: "Liquid AI"
	},
	{
		id: "arcee",
		label: "Arcee"
	},
	{
		id: "meta",
		label: "Meta"
	},
	{
		id: "upstage",
		label: "Upstage"
	},
	{
		id: "cohere",
		label: "Cohere"
	},
	{
		id: "alibaba-cn",
		label: "阿里云百炼（千问）"
	},
	{
		id: "alibaba",
		label: "Alibaba"
	},
	{
		id: "volcengine",
		label: "火山方舟（豆包）"
	},
	{
		id: "byteplus",
		label: "BytePlus"
	},
	{
		id: "tencent-tokenhub",
		label: "腾讯混元"
	},
	{
		id: "huawei-maas",
		label: "华为盘古"
	}
];
function isFirstPartyCatalogProvider(value) {
	const id = String(value || "").trim().toLowerCase();
	return WALLET_CATALOG_PROVIDERS.some((provider) => provider.id === id);
}
function defaultCatalogProvider(sourceType) {
	return {
		deepseek: "deepseek",
		openai: "openai",
		claude: "anthropic",
		makersuite: "google",
		vertexai: "google",
		mistralai: "mistral",
		xai: "xai",
		moonshot: "moonshotai",
		zai: "zai",
		minimax: "minimax",
		cohere: "cohere"
	}[String(sourceType || "").trim().toLowerCase()] || null;
}
function walletCurrencyOrDefault(value) {
	return String(value || "").trim().toUpperCase() === "USD" ? "USD" : "CNY";
}
function emptyWalletPriceRule() {
	return {
		usePeakPricing: false,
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
	};
}
//#endregion
//#region src/services/connection-identity.ts
var FALLBACK_SECRET_KEYS = {
	OPENAI: "api_key_openai",
	CLAUDE: "api_key_claude",
	OPENROUTER: "api_key_openrouter",
	AI21: "api_key_ai21",
	MAKERSUITE: "api_key_makersuite",
	VERTEXAI: "api_key_vertexai",
	MISTRALAI: "api_key_mistralai",
	CUSTOM: "api_key_custom",
	COHERE: "api_key_cohere",
	PERPLEXITY: "api_key_perplexity",
	GROQ: "api_key_groq",
	ELECTRONHUB: "api_key_electronhub",
	NANOGPT: "api_key_nanogpt",
	DEEPSEEK: "api_key_deepseek",
	AIMLAPI: "api_key_aimlapi",
	XAI: "api_key_xai",
	MOONSHOT: "api_key_moonshot",
	FIREWORKS: "api_key_fireworks",
	COMETAPI: "api_key_cometapi",
	AZURE_OPENAI: "api_key_azure_openai",
	ZAI: "api_key_zai",
	SILICONFLOW: "api_key_siliconflow",
	CHUTES: "api_key_chutes",
	POLLINATIONS: "api_key_pollinations",
	WORKERS_AI: "api_key_workers_ai",
	MINIMAX: "api_key_minimax"
};
var SOURCE_SECRET_KEYS = {
	openai: "OPENAI",
	claude: "CLAUDE",
	openrouter: "OPENROUTER",
	ai21: "AI21",
	makersuite: "MAKERSUITE",
	vertexai: "VERTEXAI",
	mistralai: "MISTRALAI",
	custom: "CUSTOM",
	cohere: "COHERE",
	perplexity: "PERPLEXITY",
	groq: "GROQ",
	electronhub: "ELECTRONHUB",
	nanogpt: "NANOGPT",
	deepseek: "DEEPSEEK",
	aimlapi: "AIMLAPI",
	xai: "XAI",
	moonshot: "MOONSHOT",
	fireworks: "FIREWORKS",
	cometapi: "COMETAPI",
	azure_openai: "AZURE_OPENAI",
	zai: "ZAI",
	siliconflow: "SILICONFLOW",
	chutes: "CHUTES",
	pollinations: "POLLINATIONS",
	workers_ai: "WORKERS_AI",
	minimax: "MINIMAX"
};
var OFFICIAL_LABELS = {
	deepseek: "DeepSeek 官方",
	openai: "OpenAI 官方",
	claude: "Claude 官方",
	openrouter: "OpenRouter 官方",
	groq: "Groq 官方",
	mistralai: "Mistral 官方",
	makersuite: "Google AI Studio 官方",
	vertexai: "Vertex AI 官方",
	cohere: "Cohere 官方",
	siliconflow: "SiliconFlow 官方",
	fireworks: "Fireworks 官方",
	chutes: "Chutes 官方",
	minimax: "MiniMax 官方",
	xai: "xAI 官方",
	zai: "Z.AI 官方",
	moonshot: "Moonshot 官方",
	custom: "自定义接口"
};
var secretsModulePromise = null;
var secretsModule = null;
function initConnectionIdentity() {
	if (!secretsModulePromise) secretsModulePromise = import(
		/* @vite-ignore */
		"/scripts/secrets.js"
).then((mod) => {
		secretsModule = mod;
		try {
			(mod.readSecretState?.())?.catch?.(() => {});
		} catch {}
		return mod;
	}).catch(() => null);
	return secretsModulePromise.then(() => void 0);
}
function hash32(text, seed) {
	let h = seed >>> 0;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 1540483477);
		h ^= h >>> 15;
	}
	h = Math.imul(h ^ h >>> 16, 2246822507);
	h = Math.imul(h ^ h >>> 13, 3266489909);
	return (h ^ h >>> 16) >>> 0;
}
function shortHash(text) {
	return hash32(text, 2166136261).toString(16).padStart(8, "0") + hash32(text, 2654435769).toString(16).padStart(8, "0");
}
function officialEndpointId(sourceType) {
	return shortHash(`${sourceType}|official:${sourceType}`);
}
function isDeepSeekOfficialEndpoint(value) {
	const text = String(value ?? "").trim();
	if (!text) return false;
	const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : "https://" + text;
	try {
		return new URL(candidate).hostname.replace(/\.$/, "").toLowerCase() === "api.deepseek.com";
	} catch {
		return false;
	}
}
function normalizeEndpoint(raw) {
	const value = String(raw || "").trim();
	if (!value) return null;
	const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : "https://" + value;
	try {
		const url = new URL(candidate);
		const host = url.host;
		return {
			canonical: `${url.protocol}//${host}`,
			label: host
		};
	} catch {
		const fallback = value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/\/+$/, "");
		return fallback ? {
			canonical: fallback,
			label: fallback
		} : null;
	}
}
function buildEndpointIdentity(sourceType, rawEndpoint) {
	const endpoint = rawEndpoint ? normalizeEndpoint(rawEndpoint) : null;
	const sourceIsOfficial = String(sourceType || "").trim().toLowerCase() === "deepseek" && !endpoint;
	const endpointIsOfficial = isDeepSeekOfficialEndpoint(endpoint?.canonical) || isDeepSeekOfficialEndpoint(endpoint?.label);
	const isOfficial = sourceIsOfficial || endpointIsOfficial;
	return {
		sourceType,
		endpointId: isOfficial ? officialEndpointId("deepseek") : endpoint ? shortHash(`endpoint|${endpoint.canonical}`) : sourceType ? officialEndpointId(sourceType) : null,
		endpointLabel: isOfficial ? "DeepSeek 官方" : endpoint?.label || (sourceType ? OFFICIAL_LABELS[sourceType] || `${sourceType} 接口` : null)
	};
}
function normalizeConnectionEndpoint(connection) {
	if (!connection) return null;
	const sourceType = connection.sourceType ?? null;
	const endpointLabel = String(connection.endpointLabel || "").trim();
	if (endpointLabel === "DeepSeek 官方") return {
		...connection,
		sourceType,
		endpointId: officialEndpointId("deepseek"),
		endpointLabel: "DeepSeek 官方"
	};
	if (!endpointLabel) return {
		...connection,
		sourceType
	};
	const identity = buildEndpointIdentity(sourceType, endpointLabel);
	return {
		...connection,
		sourceType,
		endpointId: identity.endpointId,
		endpointLabel: identity.endpointLabel
	};
}
function resolveSecretKey(sourceType, secretKeys) {
	if (!sourceType) return null;
	const keyName = SOURCE_SECRET_KEYS[sourceType];
	if (!keyName) return null;
	return secretKeys?.[keyName] || FALLBACK_SECRET_KEYS[keyName] || null;
}
function findSecret(state, preferredKey, id) {
	if (!state || typeof state !== "object") return null;
	const search = (key) => {
		const list = state[key];
		if (!Array.isArray(list)) return null;
		const entry = id ? list.find((item) => item?.id === id) : list.find((item) => item?.active);
		return entry?.id ? {
			ownerKey: key,
			entry
		} : null;
	};
	if (preferredKey) {
		const found = search(preferredKey);
		if (found) return found;
	}
	if (id) for (const key of Object.keys(state)) {
		const found = search(key);
		if (found) return found;
	}
	return null;
}
function credentialLabel(entry) {
	const id = String(entry.id || "");
	const base = String(entry.label || "").trim() || `密钥 ${id.slice(0, 6).toUpperCase()}`;
	const tail = String(entry.value || "").replace(/[^a-zA-Z0-9]/g, "").slice(-3);
	return tail ? `${base} •••${tail}` : base;
}
function buildEndpointContext(body) {
	return buildEndpointIdentity(typeof body?.chat_completion_source === "string" && body.chat_completion_source.trim() ? body.chat_completion_source.trim() : null, typeof body?.custom_url === "string" && body.custom_url.trim() ? body.custom_url.trim() : typeof body?.reverse_proxy === "string" ? body.reverse_proxy.trim() : "");
}
function buildConnectionContext(body, secretState, secretKeys) {
	const endpoint = buildEndpointContext(body);
	if (typeof body?.reverse_proxy === "string" ? body.reverse_proxy.trim() : "") return {
		...endpoint,
		credentialId: null,
		credentialLabel: null
	};
	const secretId = typeof body?.secret_id === "string" && body.secret_id.trim() ? body.secret_id.trim() : null;
	const preferredKey = resolveSecretKey(endpoint.sourceType, secretKeys);
	const found = findSecret(secretState || {}, preferredKey, secretId);
	if (!found) return {
		...endpoint,
		credentialId: null,
		credentialLabel: null
	};
	return {
		...endpoint,
		credentialId: `secret:${found.ownerKey}:${found.entry.id}`,
		credentialLabel: credentialLabel(found.entry)
	};
}
function resolveRuntimeConnectionContext(body) {
	initConnectionIdentity();
	return buildConnectionContext(body, secretsModule?.secret_state || null, secretsModule?.SECRET_KEYS);
}
//#endregion
//#region src/data/wallets.ts
var DEEPSEEK_OFFICIAL_ENDPOINT_ID = officialEndpointId("deepseek");
function cleanText(value) {
	return String(value == null ? "" : value).trim();
}
function finiteNumber(value, fallback = 0) {
	const n = typeof value === "number" ? value : parseFloat(String(value));
	return Number.isFinite(n) ? n : fallback;
}
function positiveNumberOrNull(value) {
	const n = typeof value === "number" ? value : parseFloat(String(value));
	return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}
function builtinContextLimit(model) {
	const key = String(model || "").toLowerCase();
	if (key.includes("128k")) return 128e3;
	if (key.includes("64k")) return 64e3;
	if (key.includes("32k")) return 32e3;
	if (key.includes("deepseek")) return DEFAULT_CONTEXT_LIMIT;
	return null;
}
/** 钱包页清空手动上限后恢复的自动推断值 */
function defaultContextLimitForModel(model) {
	return builtinContextLimit(model);
}
function safeId(s) {
	return s.replace(/[^a-zA-Z0-9:_-]/g, "-").slice(0, 100);
}
function walletIdForEndpoint(endpointId) {
	const id = cleanText(endpointId);
	return id ? `wallet:${safeId(id)}` : null;
}
function isDeepSeekOfficialConnection(connection) {
	if (!connection) return false;
	const sourceType = cleanText(connection.sourceType).toLowerCase();
	const endpointId = cleanText(connection.endpointId);
	const endpointLabel = cleanText(connection.endpointLabel);
	if (endpointId === DEEPSEEK_OFFICIAL_ENDPOINT_ID || isDeepSeekOfficialEndpoint(endpointId) || isDeepSeekOfficialEndpoint(endpointLabel) || endpointLabel === "DeepSeek 官方") return true;
	return sourceType === "deepseek" && !endpointId;
}
/** 从接入标签里取出可比对的主机名；「DeepSeek 官方」这类中文标签返回空串 */
function hostOfEndpointLabel(value) {
	const text = cleanText(value).toLowerCase();
	if (!text) return "";
	const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
	try {
		const host = new URL(candidate).host.toLowerCase().replace(/\.$/, "");
		return host.includes(".") ? host : "";
	} catch {
		return "";
	}
}
/** 钱包与接入的匹配方式；endpoint 是地址身份严格相等，host 是同一域名兜底 */
function walletMatchKind(wallet, connection) {
	if (!wallet || !connection) return null;
	if (wallet.id === "wallet:deepseek-official") return isDeepSeekOfficialConnection(connection) ? "endpoint" : null;
	if (wallet.endpointId && connection.endpointId) {
		if (wallet.endpointId === connection.endpointId) return "endpoint";
		const walletHost = hostOfEndpointLabel(wallet.endpointLabel) || hostOfEndpointLabel(wallet.endpointDisplay);
		const connectionHost = hostOfEndpointLabel(connection.endpointLabel);
		return walletHost && connectionHost && walletHost === connectionHost ? "host" : null;
	}
	if (wallet.sourceType && connection.sourceType) return wallet.sourceType === connection.sourceType && !wallet.endpointId && !connection.endpointId ? "source" : null;
	return null;
}
function walletMatchesConnection(wallet, connection) {
	return walletMatchKind(wallet, connection) !== null;
}
function findWalletForConnection(wallets, connection) {
	if (!connection) return null;
	for (const wallet of wallets || []) if (walletMatchesConnection(wallet, connection)) return wallet;
	return null;
}
function findWalletForHistory(wallets, history) {
	if (!history) return null;
	if (history.walletId) {
		const exact = (wallets || []).find((wallet) => wallet.id === history.walletId);
		if (exact) return exact;
	}
	if (history.endpointId) {
		const byEndpoint = (wallets || []).find((wallet) => wallet.endpointId === history.endpointId);
		if (byEndpoint) return byEndpoint;
	}
	if (cleanText(history.sourceType).toLowerCase() === "deepseek") return (wallets || []).find((wallet) => wallet.id === "wallet:deepseek-official") || null;
	return null;
}
function clonePriceTier(tier, fallback) {
	const src = tier && typeof tier === "object" ? tier : {};
	return {
		hit: finiteNumber(src.hit, finiteNumber(fallback?.hit, 0)),
		miss: finiteNumber(src.miss, finiteNumber(fallback?.miss, 0)),
		output: finiteNumber(src.output, finiteNumber(fallback?.output, 0))
	};
}
function normalizeWalletPriceRule(raw) {
	const src = raw && typeof raw === "object" ? raw : {};
	const configured = src.priceConfigured === true;
	return {
		usePeakPricing: src.usePeakPricing !== false,
		offpeak: clonePriceTier(src.offpeak),
		peak: clonePriceTier(src.peak),
		priceConfigured: configured
	};
}
function cloneWalletPriceRule(rule) {
	return {
		usePeakPricing: rule.usePeakPricing !== false,
		offpeak: { ...rule.offpeak },
		peak: { ...rule.peak },
		priceConfigured: rule.priceConfigured === true
	};
}
function normalizeAliases(raw, current) {
	if (!Array.isArray(raw)) return [];
	const seen = /* @__PURE__ */ new Set();
	const out = [];
	for (const value of raw) {
		const item = cleanText(value);
		if (!item || item === current || seen.has(item)) continue;
		seen.add(item);
		out.push(item);
	}
	return out;
}
function normalizePriceMatch(raw) {
	if (!raw || typeof raw !== "object") return null;
	const catalogModel = cleanText(raw.catalogModel);
	const provider = cleanText(raw.provider);
	if (!catalogModel || !provider) return null;
	return {
		provider,
		catalogModel,
		score: finiteNumber(raw.score, 0),
		matchedAt: finiteNumber(raw.matchedAt, 0)
	};
}
function normalizeWalletModel(raw, now = Date.now()) {
	if (!raw || typeof raw !== "object") return null;
	const sourceModel = cleanText(raw.sourceModel || raw.model);
	if (!sourceModel) return null;
	const model = cleanText(raw.model || sourceModel);
	const source = [
		"builtin",
		"manual",
		"sync",
		"discovered"
	].includes(raw.source) ? raw.source : "discovered";
	const discoveredAt = finiteNumber(raw.discoveredAt, now);
	const contextLimitManual = raw.contextLimitManual === true;
	const rawContextLimit = positiveNumberOrNull(raw.contextLimit);
	const legacyDeepseekAuto = !contextLimitManual && rawContextLimit === 128e3 && sourceModel.toLowerCase().includes("deepseek");
	return {
		id: cleanText(raw.id) || `${sourceModel}:${discoveredAt}`,
		sourceModel,
		model,
		aliases: normalizeAliases(raw.aliases, model),
		contextLimit: contextLimitManual ? rawContextLimit : legacyDeepseekAuto ? DEFAULT_CONTEXT_LIMIT : rawContextLimit ?? builtinContextLimit(sourceModel),
		contextLimitManual,
		price: normalizeWalletPriceRule(raw.price),
		source,
		locked: raw.locked === true,
		priceMatch: normalizePriceMatch(raw.priceMatch),
		hidden: raw.hidden === true,
		discoveredAt,
		lastSeen: finiteNumber(raw.lastSeen, discoveredAt),
		updatedAt: finiteNumber(raw.updatedAt, discoveredAt)
	};
}
function normalizeCredential(raw) {
	if (!raw || typeof raw !== "object") return null;
	const id = cleanText(raw.id);
	if (!id) return null;
	return {
		id,
		label: cleanText(raw.label) || "未命名密钥",
		lastSeen: finiteNumber(raw.lastSeen, 0)
	};
}
function normalizePeakHours(raw, fallback) {
	const list = Array.isArray(raw) ? raw : fallback;
	const out = [];
	for (const item of list || []) {
		if (!item || typeof item !== "object") continue;
		const start = cleanText(item.start);
		const end = cleanText(item.end);
		if (/^\d{2}:\d{2}$/.test(start) && /^\d{2}:\d{2}$/.test(end)) out.push({
			start,
			end
		});
	}
	return out.length ? out : fallback.map((item) => ({ ...item }));
}
function normalizePlan(raw) {
	if (!raw || typeof raw !== "object") return void 0;
	const windows = Array.isArray(raw.windows) ? raw.windows.map((item) => {
		if (!item || typeof item !== "object") return null;
		const id = [
			"5h",
			"7d",
			"1m",
			"custom"
		].includes(item.id) ? item.id : "5h";
		const unit = [
			"token",
			"cost",
			"request"
		].includes(item.unit) ? item.unit : "token";
		const resetMode = item.resetMode === "calendar" ? "calendar" : "rolling";
		const limit = finiteNumber(item.limit, 0);
		return {
			id,
			label: cleanText(item.label) || "",
			unit,
			limit: limit > 0 ? limit : 0,
			resetMode,
			hours: item.hours == null ? void 0 : Math.max(1, finiteNumber(item.hours, 5))
		};
	}).filter(Boolean) : [];
	const remote = Array.isArray(raw.remote) ? raw.remote.map((item) => {
		if (!item || typeof item !== "object") return null;
		const id = cleanText(item.id);
		if (!id) return null;
		const num = (value) => value == null || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
		return {
			id,
			label: cleanText(item.label) || id,
			unit: [
				"percent",
				"count",
				"cost",
				"token"
			].includes(item.unit) ? item.unit : "percent",
			used: num(item.used),
			limit: num(item.limit),
			remaining: num(item.remaining),
			resetAt: num(item.resetAt),
			source: "remote",
			checkedAt: finiteNumber(item.checkedAt, 0)
		};
	}).filter(Boolean) : [];
	return {
		enabled: raw.enabled === true,
		label: cleanText(raw.label) || void 0,
		windows,
		remote: remote && remote.length ? remote : void 0,
		remoteAt: raw.remoteAt == null ? null : finiteNumber(raw.remoteAt, 0),
		remoteError: cleanText(raw.remoteError) || null
	};
}
function normalizeWallet(raw, settings, now = Date.now()) {
	if (!raw || typeof raw !== "object") return null;
	const id = cleanText(raw.id);
	if (!id) return null;
	for (const key of Object.keys(raw)) if (isUnsafeKey(key)) delete raw[key];
	const endpointId = cleanText(raw.endpointId) || null;
	const sourceType = cleanText(raw.sourceType) || null;
	const kind = id === "wallet:deepseek-official" ? "official" : raw.kind === "official" ? "official" : "relay";
	const name = cleanText(raw.name) || cleanText(raw.endpointLabel) || (kind === "official" ? "官方接口" : "未命名钱包");
	const balanceRaw = raw.balance && typeof raw.balance === "object" ? raw.balance : {};
	const models = Array.isArray(raw.models) ? raw.models.map((item) => normalizeWalletModel(item, now)).filter(Boolean) : [];
	const credentials = Array.isArray(raw.credentials) ? raw.credentials.map((item) => normalizeCredential(item)).filter(Boolean) : [];
	const modelMap = /* @__PURE__ */ new Map();
	for (const model of models) {
		const key = model.id || `${model.sourceModel}:${model.discoveredAt}`;
		if (!modelMap.has(key)) modelMap.set(key, model);
	}
	const credentialMap = /* @__PURE__ */ new Map();
	for (const credential of credentials) credentialMap.set(credential.id, credential);
	const createdAt = finiteNumber(raw.createdAt, now);
	const rawCatalogProvider = cleanText(raw.catalogProvider) || defaultCatalogProvider(sourceType);
	return {
		id,
		name,
		kind,
		sourceType,
		endpointId,
		endpointLabel: cleanText(raw.endpointLabel) || null,
		endpointDisplay: cleanText(raw.endpointDisplay || raw.endpointLabel) || null,
		catalogProvider: isFirstPartyCatalogProvider(rawCatalogProvider) ? rawCatalogProvider : null,
		balance: {
			adapter: cleanText(balanceRaw.adapter) || null,
			userId: cleanText(balanceRaw.userId) || null,
			mode: balanceRaw.mode === "auto" ? "auto" : "manual",
			amount: balanceRaw.amount == null || balanceRaw.amount === "" ? null : String(balanceRaw.amount),
			currency: walletCurrencyOrDefault(balanceRaw.currency),
			primaryCredentialId: cleanText(balanceRaw.primaryCredentialId) || null,
			lastCalibrated: balanceRaw.lastCalibrated == null ? null : finiteNumber(balanceRaw.lastCalibrated, 0)
		},
		plan: normalizePlan(raw.plan),
		peakHours: normalizePeakHours(raw.peakHours, settings.peakHours?.length ? settings.peakHours : DEFAULT_PEAK_HOURS),
		weekendOffpeak: raw.weekendOffpeak !== false,
		credentials: Array.from(credentialMap.values()),
		models: Array.from(modelMap.values()),
		collapsed: raw.collapsed !== false,
		createdAt,
		updatedAt: finiteNumber(raw.updatedAt, createdAt),
		lastUsedAt: raw.lastUsedAt == null ? null : finiteNumber(raw.lastUsedAt, 0),
		legacyPricingImported: raw.legacyPricingImported === true
	};
}
function visibleBuiltinModels() {
	return Object.keys(PRICING).filter((model) => HIDDEN_PRICING_MODELS.indexOf(model) === -1);
}
function currentBuiltinPrice(model, now) {
	const segments = PRICE_HISTORY[model];
	let segment = null;
	for (const item of segments || []) if (item && now >= item.since) segment = item;
	else break;
	const fallback = PRICING[model] || PRICING["deepseek-flash"];
	const price = segment || fallback;
	return {
		usePeakPricing: price?.usePeakPricing !== false,
		offpeak: clonePriceTier(price?.offpeak, fallback?.offpeak),
		peak: clonePriceTier(price?.peak, fallback?.peak),
		priceConfigured: true
	};
}
function createDeepSeekWallet(settings, now = Date.now()) {
	const models = visibleBuiltinModels().map((model) => ({
		id: `builtin:${model}`,
		sourceModel: model,
		model,
		aliases: [],
		contextLimit: builtinContextLimit(model),
		contextLimitManual: false,
		price: currentBuiltinPrice(model, now),
		source: "builtin",
		locked: false,
		discoveredAt: now,
		lastSeen: now,
		updatedAt: now
	}));
	return {
		id: DEEPSEEK_WALLET_ID,
		name: "DeepSeek 官方",
		kind: "official",
		sourceType: "deepseek",
		endpointId: DEEPSEEK_OFFICIAL_ENDPOINT_ID,
		endpointLabel: "DeepSeek 官方 API",
		endpointDisplay: "DeepSeek 官方 API",
		catalogProvider: "deepseek",
		balance: {
			mode: "manual",
			amount: null,
			currency: "CNY",
			primaryCredentialId: null,
			lastCalibrated: null
		},
		peakHours: (settings.peakHours?.length ? settings.peakHours : DEFAULT_PEAK_HOURS).map((item) => ({ ...item })),
		weekendOffpeak: true,
		credentials: [],
		models,
		collapsed: true,
		createdAt: now,
		updatedAt: now,
		lastUsedAt: null,
		legacyPricingImported: false
	};
}
function createWalletFromConnection(connection, settings, now = Date.now()) {
	if (!connection || !connection.endpointId) return null;
	if (isDeepSeekOfficialConnection(connection)) return createDeepSeekWallet(settings, now);
	const sourceType = cleanText(connection.sourceType) || null;
	const label = cleanText(connection.endpointLabel) || (sourceType ? `${sourceType} 接口` : "未命名接入");
	const id = walletIdForEndpoint(connection.endpointId);
	if (!id) return null;
	return {
		id,
		name: label,
		kind: "relay",
		sourceType,
		endpointId: connection.endpointId,
		endpointLabel: label,
		endpointDisplay: label,
		catalogProvider: defaultCatalogProvider(sourceType),
		balance: {
			mode: "manual",
			amount: null,
			currency: "CNY",
			primaryCredentialId: null,
			lastCalibrated: null
		},
		peakHours: (settings.peakHours?.length ? settings.peakHours : DEFAULT_PEAK_HOURS).map((item) => ({ ...item })),
		weekendOffpeak: false,
		credentials: [],
		models: [],
		collapsed: true,
		createdAt: now,
		updatedAt: now,
		lastUsedAt: null,
		legacyPricingImported: true
	};
}
function ensureDeepSeekWallet(wallets, settings, now = Date.now()) {
	const list = Array.isArray(wallets) ? wallets : [];
	if (!list.find((wallet) => wallet.id === "wallet:deepseek-official")) return [createDeepSeekWallet(settings, now), ...list];
	return list;
}
function normalizeWallets(raw, settings, now = Date.now()) {
	const list = Array.isArray(raw) ? raw.map((item) => normalizeWallet(item, settings, now)).filter(Boolean) : [];
	const map = /* @__PURE__ */ new Map();
	for (const wallet of list) map.set(wallet.id, wallet);
	return ensureDeepSeekWallet(Array.from(map.values()), settings, now);
}
function cloneWallet(wallet) {
	return {
		...wallet,
		balance: { ...wallet.balance },
		peakHours: wallet.peakHours.map((item) => ({ ...item })),
		credentials: wallet.credentials.map((item) => ({ ...item })),
		models: wallet.models.map((item) => ({
			...item,
			aliases: [...item.aliases],
			price: cloneWalletPriceRule(item.price),
			priceMatch: item.priceMatch ? { ...item.priceMatch } : item.priceMatch ?? null
		}))
	};
}
function observeCredential(wallet, credentialId, credentialLabel, now = Date.now()) {
	const id = cleanText(credentialId);
	if (!id) return false;
	const label = cleanText(credentialLabel) || "未命名密钥";
	const current = wallet.credentials.find((item) => item.id === id);
	if (!current) {
		wallet.credentials.push({
			id,
			label,
			lastSeen: now
		});
		return true;
	}
	let changed = false;
	if (label && current.label !== label) {
		current.label = label;
		changed = true;
	}
	if (now > current.lastSeen) {
		current.lastSeen = now;
		changed = true;
	}
	return changed;
}
var normalizedModelKeyCache = /* @__PURE__ */ new Map();
function normalizeModelKey(value) {
	const raw = value == null ? "" : String(value);
	const cached = normalizedModelKeyCache.get(raw);
	if (cached !== void 0) return cached;
	let key = raw.trim().replace(/^\[[^\]]+\]/, "").trim().toLowerCase();
	if (key === "deepseek-v4.1-flash") key = "deepseek-flash";
	else if (key === "deepseek-v4-flash-vision") key = "deepseek-v4-flash-vision-exp";
	if (normalizedModelKeyCache.size >= 512) normalizedModelKeyCache.clear();
	normalizedModelKeyCache.set(raw, key);
	return key;
}
function walletModelMatches(model, requested) {
	const target = normalizeModelKey(requested);
	if (!target) return false;
	return [
		model.model,
		model.sourceModel,
		...model.aliases || []
	].some((candidate) => normalizeModelKey(candidate) === target);
}
function findWalletModel(wallet, model) {
	if (!wallet || !model) return null;
	for (const item of wallet.models || []) if (walletModelMatches(item, model)) return item;
	return null;
}
function observeModel(wallet, modelName, now = Date.now()) {
	const name = cleanText(modelName);
	if (!name) return {
		changed: false,
		model: null
	};
	const existing = findWalletModel(wallet, name);
	if (existing) {
		let changed = false;
		if (now > existing.lastSeen) {
			existing.lastSeen = now;
			changed = true;
		}
		return {
			changed,
			model: existing
		};
	}
	const created = {
		id: `model:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
		sourceModel: name,
		model: name,
		aliases: [],
		contextLimit: builtinContextLimit(name),
		contextLimitManual: false,
		price: emptyWalletPriceRule(),
		source: "discovered",
		locked: false,
		discoveredAt: now,
		lastSeen: now,
		updatedAt: now
	};
	wallet.models.push(created);
	return {
		changed: true,
		model: created
	};
}
function walletBalanceToCny(wallet, exchangeRate) {
	const amount = wallet.balance.amount == null || wallet.balance.amount === "" ? NaN : parseFloat(String(wallet.balance.amount));
	if (!Number.isFinite(amount)) return null;
	const rate = Number.isFinite(exchangeRate) && exchangeRate > 0 ? exchangeRate : 1;
	return wallet.balance.currency === "USD" ? amount * rate : amount;
}
function walletPendingModelCount(wallet) {
	return (wallet.models || []).filter((model) => {
		if (model.hidden === true) return false;
		if (wallet.id === "wallet:deepseek-official" && model.source === "builtin") return false;
		return model.price.priceConfigured !== true;
	}).length;
}
/** 仅用于旧数据回填：按完整模型名查找已启用计价的模型，不做别名或归一化匹配。 */
function findExactPricedModelMatch(wallets, model, ignoredWalletIds = []) {
	const requested = String(model || "");
	if (!requested) return null;
	const ignored = new Set(ignoredWalletIds);
	const candidates = [];
	for (const wallet of wallets || []) {
		if (ignored.has(wallet.id)) continue;
		for (const item of wallet.models || []) {
			if (!item.price.priceConfigured || item.model !== requested) continue;
			candidates.push({
				walletId: wallet.id,
				model: item.model,
				official: wallet.id === "wallet:deepseek-official" ? 1 : 0,
				updatedAt: item.updatedAt || 0
			});
		}
	}
	const official = (wallets || []).find((wallet) => wallet.id === DEEPSEEK_WALLET_ID);
	if (official && !ignored.has(official.id) && PRICING[requested]) candidates.push({
		walletId: official.id,
		model: requested,
		official: 1,
		updatedAt: Number.MAX_SAFE_INTEGER
	});
	candidates.sort((a, b) => b.official - a.official || b.updatedAt - a.updatedAt);
	if (!candidates.length) return null;
	return {
		walletId: candidates[0].walletId,
		model: candidates[0].model
	};
}
function mergeWalletCollections(local, remote) {
	const map = /* @__PURE__ */ new Map();
	for (const wallet of normalizeWallets(local, { peakHours: DEFAULT_PEAK_HOURS })) map.set(wallet.id, wallet);
	for (const incoming of remote || []) {
		const current = map.get(incoming.id);
		if (!current || incoming.updatedAt > current.updatedAt) {
			const next = cloneWallet(incoming);
			if (current) {
				const credentialMap = new Map(next.credentials.map((item) => [item.id, item]));
				for (const item of current.credentials) {
					const existing = credentialMap.get(item.id);
					if (!existing || item.lastSeen > existing.lastSeen) credentialMap.set(item.id, { ...item });
				}
				next.credentials = Array.from(credentialMap.values());
				const modelMap = new Map(next.models.map((item) => [item.sourceModel.toLowerCase(), item]));
				for (const item of current.models) {
					const key = item.sourceModel.toLowerCase();
					const existing = modelMap.get(key);
					if (!existing || item.updatedAt > existing.updatedAt) modelMap.set(key, {
						...item,
						aliases: [...item.aliases]
					});
				}
				next.models = Array.from(modelMap.values());
			}
			map.set(incoming.id, next);
			continue;
		}
		const credentialMap = new Map(current.credentials.map((item) => [item.id, item]));
		for (const item of incoming.credentials) {
			const existing = credentialMap.get(item.id);
			if (!existing || item.lastSeen > existing.lastSeen) credentialMap.set(item.id, { ...item });
		}
		current.credentials = Array.from(credentialMap.values());
		const modelMap = new Map(current.models.map((item) => [item.sourceModel.toLowerCase(), item]));
		for (const item of incoming.models) {
			const key = item.sourceModel.toLowerCase();
			const existing = modelMap.get(key);
			if (!existing || item.updatedAt > existing.updatedAt) modelMap.set(key, {
				...item,
				aliases: [...item.aliases]
			});
		}
		current.models = Array.from(modelMap.values());
	}
	return Array.from(map.values());
}
//#endregion
//#region src/services/pricing.ts
var LEGACY_PEAK_PRICING_DATE = (/* @__PURE__ */ new Date("2026-08-17T00:00:00+08:00")).getTime();
function mergePrices(base, custom) {
	if (!custom) return base;
	return {
		hit: custom.hit !== void 0 && custom.hit !== "" ? parseFloat(custom.hit) : base.hit,
		miss: custom.miss !== void 0 && custom.miss !== "" ? parseFloat(custom.miss) : base.miss,
		output: custom.output !== void 0 && custom.output !== "" ? parseFloat(custom.output) : base.output
	};
}
function normalizeWalletTier(tier) {
	return {
		hit: Number.isFinite(Number(tier?.hit)) ? Number(tier?.hit) : 0,
		miss: Number.isFinite(Number(tier?.miss)) ? Number(tier?.miss) : 0,
		output: Number.isFinite(Number(tier?.output)) ? Number(tier?.output) : 0
	};
}
function walletPricing(rule) {
	return {
		usePeakPricing: rule.price.usePeakPricing !== false,
		offpeak: normalizeWalletTier(rule.price.offpeak),
		peak: normalizeWalletTier(rule.price.peak)
	};
}
var MODEL_ALIASES = {
	"deepseek-v4-flash-vision": "deepseek-v4-flash-vision-exp",
	"deepseek-v4.1-flash": "deepseek-flash"
};
var normalizedModelCache = /* @__PURE__ */ new Map();
function normalizeModel(model) {
	if (!model) return "deepseek-v4-flash";
	const raw = String(model);
	const cached = normalizedModelCache.get(raw);
	if (cached !== void 0) return cached;
	const m = raw.trim().replace(/^\[[^\]]+\]/, "").trim();
	const low = m.toLowerCase();
	let normalized;
	if (MODEL_ALIASES[low]) normalized = MODEL_ALIASES[low];
	else if (low === "deepseek-flash") normalized = "deepseek-flash";
	else if (low === "deepseek-v4-flash") normalized = "deepseek-v4-flash";
	else if (low === "deepseek-v4-pro") normalized = "deepseek-v4-pro";
	else if (low === "deepseek-v4-flash-vision-exp") normalized = "deepseek-v4-flash-vision-exp";
	else normalized = m;
	if (normalizedModelCache.size >= 256) normalizedModelCache.clear();
	normalizedModelCache.set(raw, normalized);
	return normalized;
}
function matchCustom(cm, m, raw) {
	if (!cm || !cm.model) return false;
	if (raw && cm.model === raw) return true;
	if (cm.model === m) return true;
	return normalizeModel(cm.model) === m;
}
function getPricing(model, settings, wallet) {
	const raw = model || "deepseek-v4-flash";
	const m = normalizeModel(raw);
	const base = PRICING[m] || PRICING["deepseek-v4-flash"];
	const walletRule = wallet ? findWalletModel(wallet, raw) : null;
	if (walletRule) {
		if (walletRule.source === "builtin" && wallet?.id === "wallet:deepseek-official") {
			const seg = findSegment(m, Date.now());
			if (seg) return {
				usePeakPricing: seg.usePeakPricing !== false,
				offpeak: seg.offpeak,
				peak: seg.peak
			};
			return base;
		}
		if (walletRule.price.priceConfigured) return walletPricing(walletRule);
		if (wallet?.id === "wallet:deepseek-official" && PRICING[m]) {
			const seg = findSegment(m, Date.now());
			if (seg) return {
				usePeakPricing: seg.usePeakPricing !== false,
				offpeak: seg.offpeak,
				peak: seg.peak
			};
			return base;
		}
		return {
			usePeakPricing: true,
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
			pending: true
		};
	}
	if (wallet && wallet.id !== "wallet:deepseek-official") return {
		usePeakPricing: true,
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
		pending: true
	};
	for (const cm of settings.customModels || []) if (matchCustom(cm, m, raw)) return {
		usePeakPricing: cm.usePeakPricing !== false,
		offpeak: mergePrices(base.offpeak, cm.offpeak),
		peak: mergePrices(base.peak, cm.peak)
	};
	const seg = findSegment(m, Date.now());
	if (seg) return {
		usePeakPricing: seg.usePeakPricing !== false,
		offpeak: seg.offpeak,
		peak: seg.peak
	};
	return base;
}
function hasPriceForModel(model, settings, wallet) {
	const raw = model || "deepseek-v4-flash";
	const m = normalizeModel(raw);
	if (wallet) {
		const rule = findWalletModel(wallet, raw);
		if (rule) {
			if (rule.source === "builtin" && wallet.id === "wallet:deepseek-official") return !!PRICING[m];
			return rule.price.priceConfigured === true || wallet.id === "wallet:deepseek-official" && !!PRICING[m];
		}
		if (wallet.id === "wallet:deepseek-official") return !!PRICING[m];
		return false;
	}
	if (PRICING[m]) return true;
	for (const cm of settings.customModels || []) if (matchCustom(cm, m, raw)) return true;
	return false;
}
function isDeepSeekOfficialModel(m) {
	if (typeof m !== "string") return false;
	return normalizeModel(m).toLowerCase().indexOf("deepseek") === 0 || String(m).toLowerCase().includes("deepseek");
}
function isPeakHour(timestamp, settings) {
	const hours = settings && settings.peakHours || DEFAULT_PEAK_HOURS;
	return isPeakHour$1(timestamp, hours, settings?.extraOffDays);
}
function isWithinPeakHours(timestamp, peakHours) {
	const d = new Date(timestamp);
	const totalMinutes = d.getHours() * 60 + d.getMinutes();
	for (const h of peakHours || []) {
		if (!h || !h.start || !h.end) continue;
		const p = h.start.split(":");
		const q = h.end.split(":");
		const sp = parseInt(p[0]) * 60 + parseInt(p[1] || "0");
		const ep = parseInt(q[0]) * 60 + parseInt(q[1] || "0");
		if (sp < ep) {
			if (totalMinutes >= sp && totalMinutes < ep) return true;
		} else if (totalMinutes >= sp || totalMinutes < ep) return true;
	}
	return false;
}
function isOfficialPricingWallet(wallet) {
	return wallet.id === "wallet:deepseek-official" || wallet.kind === "official";
}
function isWalletPeakHour(timestamp, wallet, settings) {
	if (wallet.weekendOffpeak !== false && isWeekendDay(timestamp)) return false;
	if (isOfficialPricingWallet(wallet) && isChinaHoliday(timestamp)) return false;
	if (isExtraOffDay(timestamp, settings?.extraOffDays)) return false;
	return isWithinPeakHours(timestamp, wallet.peakHours?.length ? wallet.peakHours : DEFAULT_PEAK_HOURS);
}
function findSegment(normalizedModel, uTs) {
	const segs = PRICE_HISTORY[normalizedModel];
	if (!segs || !segs.length) return null;
	let hit = null;
	for (const s of segs) if (uTs >= s.since) hit = s;
	else break;
	return hit;
}
function peakHoursFor(seg, settings) {
	if (seg?.peakHours?.length) return seg.peakHours;
	return settings && settings.peakHours || DEFAULT_PEAK_HOURS;
}
function hasCustomForModel(model, settings) {
	const raw = model || "deepseek-v4-flash";
	const m = normalizeModel(raw);
	for (const cm of settings.customModels || []) if (matchCustom(cm, m, raw)) return true;
	return false;
}
function effectivePricingFor(model, uTs, settings, base) {
	const m = normalizeModel(model || "deepseek-v4-flash");
	if (hasCustomForModel(model, settings)) return base;
	const seg = findSegment(m, uTs);
	if (seg) return {
		usePeakPricing: seg.usePeakPricing !== false,
		offpeak: seg.offpeak,
		peak: seg.peak
	};
	return base;
}
/** 计价来源的中文文案：历史详情与消息头提示共用一处，避免两套说法分叉 */
function pricingSourceLabel(source) {
	switch (source) {
		case "wallet": return "钱包规则";
		case "builtin": return "DeepSeek 内置";
		case "unpriced": return "待定价";
		case "legacy-match": return "旧数据同名价";
		case "legacy": return "旧全局规则";
		default: return "旧记录兜底";
	}
}
function calcCost(u, settings, wallet) {
	const model = u.model || "deepseek-v4-flash";
	const walletRule = wallet ? findWalletModel(wallet, model) : null;
	const useWalletRule = !!walletRule && walletRule.price.priceConfigured && walletRule.source !== "builtin";
	if (!wallet && !hasPriceForModel(model, settings)) return {
		input: 0,
		output: 0,
		total: 0,
		priceType: "old",
		source: "legacy-unassigned"
	};
	if (wallet && !hasPriceForModel(model, settings, wallet)) return {
		input: 0,
		output: 0,
		total: 0,
		priceType: "unpriced",
		source: "unpriced"
	};
	if (useWalletRule && wallet) {
		const pricing = walletPricing(walletRule);
		const usePeak = pricing.usePeakPricing !== false && isWalletPeakHour(u.timestamp, wallet, settings);
		const p = usePeak ? pricing.peak : pricing.offpeak;
		const ih = u.prompt_cache_hit_tokens / 1e6 * p.hit;
		const im = u.prompt_cache_miss_tokens / 1e6 * p.miss;
		const o = u.completion_tokens / 1e6 * p.output;
		return {
			input: ih + im,
			output: o,
			total: ih + im + o,
			priceType: usePeak ? "wallet-peak" : "wallet-offpeak",
			source: "wallet"
		};
	}
	const basePricing = getPricing(model, settings, wallet);
	const pricing = effectivePricingFor(model, u.timestamp, settings, basePricing);
	const hours = peakHoursFor(hasCustomForModel(model, settings) ? null : findSegment(normalizeModel(model), u.timestamp), settings);
	const useNewPricing = u.timestamp >= LEGACY_PEAK_PRICING_DATE;
	let p;
	let priceType;
	if (useNewPricing && pricing.usePeakPricing !== false && isDeepSeekOfficialModel(model)) {
		const isPeak = isPeakHour$1(u.timestamp, hours, settings?.extraOffDays);
		p = isPeak ? pricing.peak : pricing.offpeak;
		priceType = isPeak ? "new-peak" : "new-offpeak";
	} else {
		p = pricing.offpeak;
		priceType = useNewPricing ? "new-offpeak" : "old";
	}
	const ih = u.prompt_cache_hit_tokens / 1e6 * p.hit;
	const im = u.prompt_cache_miss_tokens / 1e6 * p.miss;
	const o = u.completion_tokens / 1e6 * p.output;
	return {
		input: ih + im,
		output: o,
		total: ih + im + o,
		priceType,
		source: wallet ? wallet.id === "wallet:deepseek-official" ? "builtin" : "unpriced" : hasCustomForModel(model, settings) ? "legacy" : "legacy-unassigned"
	};
}
function calcSavings(u, settings, wallet) {
	const model = u.model || "deepseek-v4-flash";
	const walletRule = wallet ? findWalletModel(wallet, model) : null;
	const useWalletRule = !!walletRule && walletRule.price.priceConfigured && walletRule.source !== "builtin";
	if (!hasPriceForModel(model, settings, wallet)) return 0;
	if (useWalletRule && wallet) {
		const pricing = walletPricing(walletRule);
		const p = pricing.usePeakPricing !== false && isWalletPeakHour(u.timestamp, wallet, settings) ? pricing.peak : pricing.offpeak;
		return (u.prompt_cache_hit_tokens || 0) / 1e6 * (p.miss - p.hit);
	}
	const basePricing = getPricing(model, settings, wallet);
	const pricing = effectivePricingFor(model, u.timestamp, settings, basePricing);
	const hours = peakHoursFor(hasCustomForModel(model, settings) ? null : findSegment(normalizeModel(model), u.timestamp), settings);
	const useNewPricing = u.timestamp >= LEGACY_PEAK_PRICING_DATE;
	let p;
	if (useNewPricing && pricing.usePeakPricing !== false && isDeepSeekOfficialModel(model)) p = isPeakHour$1(u.timestamp, hours, settings?.extraOffDays) ? pricing.peak : pricing.offpeak;
	else p = pricing.offpeak;
	return (u.prompt_cache_hit_tokens || 0) / 1e6 * (p.miss - p.hit);
}
//#endregion
//#region src/utils/finish.ts
var NORMAL_FINISH = /* @__PURE__ */ new Set([
	"stop",
	"eos",
	"end_turn",
	"stop_sequence",
	"tool_calls",
	"function_call",
	"tool_use"
]);
function isTruncatedFinish(fr) {
	if (!fr) return false;
	return !NORMAL_FINISH.has(String(fr).toLowerCase());
}
/** 用户自己点了停止：这一轮本来就该停在这里，不是模型侧截断 */
function isUserStoppedFinish(entry) {
	return String(entry?.interrupted || "") === "user";
}
/**
* 单条记录是否算「截断」的唯一口径。
* 除了 finish_reason 白名单，还要看中断来源：用户手动停止不计入截断（否则详情会显示
* 「是 (interrupted)」、截断率与能耗评分也会把用户自己的操作算成模型的问题）。
* 上游断流、达 max_tokens、安全策略拦截仍然算截断。
* 展示与统计一律走这里，不要各自拼 isTruncatedFinish(h.finishReason) || h.isTruncated。
*/
function isTruncatedOf(entry) {
	if (!entry) return false;
	if (isUserStoppedFinish(entry)) return false;
	return entry.isTruncated === true || isTruncatedFinish(entry.finishReason);
}
//#endregion
//#region src/data/fingerprint.ts
/**
* 一轮对话的去重指纹（两级）
*
* 为什么不再把 token 数算进指纹：
* 估算记录与随后到达的真实 usage 的 token 数必然不同，含 token 的指纹会让两者都写进历史。
* - 有 requestId：它就是同一请求的幂等键；
* - 无 requestId：退化为「模型 + 接入身份 + 请求起始秒」，同一秒同一接入的同模型请求视为同一轮。
*/
function turnFingerprint(input) {
	const requestId = String(input.requestId || "").trim();
	if (requestId) return "req:" + requestId;
	const startTime = Number(input.startTime);
	const now = Number(input.now);
	const base = Number.isFinite(startTime) && startTime > 0 ? startTime : Number.isFinite(now) && now > 0 ? now : Date.now();
	return [
		"turn",
		String(input.model || ""),
		input.connection?.endpointId || "",
		input.connection?.credentialId || "",
		Math.round(base / 1e3)
	].join("|");
}
/**
* 请求内容的摘要指纹（FNV-1a 32 位，只为「是不是同一份请求体」服务，不做安全用途）。
*
* 用途：多层 fetch 包装各自解析同一个响应时，requestId 各不相同、起始时间也差几毫秒，
* 唯一稳定可比的现场就是「这一轮发出的 messages」。两次真实请求即使 token 数完全一致，
* 请求体也几乎不可能相同，所以拿它做内容去重的判据比「请求起始秒」稳得多。
* 任何异常都退化成空串（调用方据此跳过这层去重，绝不因为摘要失败而丢记录）。
*/
/**
* 长文本抽样：整段上下文可能有几十万字符，逐字哈希没必要——
* 同一份请求体抽样结果必然一致，不同请求体在头尾各一段上也几乎不可能撞。
*/
function sampleText(text) {
	const s = String(text || "");
	if (s.length <= 4e3) return s;
	return s.slice(0, 2e3) + "#" + s.length + "#" + s.slice(-1500);
}
function messageDigest(messages) {
	if (!Array.isArray(messages) || messages.length === 0) return "";
	let hash = 2166136261;
	const feed = (s) => {
		for (let i = 0; i < s.length; i += 1) {
			hash ^= s.charCodeAt(i);
			hash = hash + ((hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24)) >>> 0;
		}
		hash ^= 31;
		hash = hash >>> 0;
	};
	for (const m of messages) try {
		if (!m || typeof m !== "object") {
			feed(String(m ?? ""));
			continue;
		}
		feed(String(m.role || ""));
		const c = m.content;
		if (typeof c === "string") feed(sampleText(c));
		else if (c == null) feed("");
		else feed(sampleText(JSON.stringify(c)));
	} catch {
		feed("");
	}
	return messages.length + ":" + (hash >>> 0).toString(36);
}
function usageFingerprint(model, total, hit, miss, completion, connection, requestId) {
	return [
		requestId || "",
		model,
		total,
		hit,
		miss,
		completion,
		connection?.endpointId || "",
		connection?.credentialId || ""
	].join("|");
}
//#endregion
//#region src/data/token-rate.ts
/**
* 输出速率口径（单一来源）
*
* 速率 = 输出 Token / 生成阶段耗时（duration - ttft）。
* 非流式或假流式请求（上游一次性返回全文）会让 duration - ttft 塌缩到几百毫秒，
* 从而算出上千 t/s 的假速率，因此这里统一做两道防护：
*   1. streamed === false 直接判定不可测，速率与 TTFT 均不参与统计；
*   2. 数值兜底：生成阶段窗口过短，或结果超过 MAX_PLAUSIBLE_RATE，一律归 0。
*/
/** 速率上限（t/s）；超过视为异常数据 */
var MAX_PLAUSIBLE_RATE = 1e3;
/**
* 清洗历史遗留的速率：非有限值或超过上限一律归 0。
* 用于 hydrate 迁移与导入数据清洗。
*/
function sanitizeRate(rate) {
	const value = typeof rate === "number" ? rate : parseFloat(String(rate));
	if (!Number.isFinite(value) || value < 0) return 0;
	if (value > 1e3) return 0;
	return Math.round(value);
}
/**
* 测量输出速率（t/s），不可测时返回 null。
*
* 与 computeTokenRate 同源同口径，区别只在「不可测」怎么表达：
* - computeTokenRate 面向入库，不可测与超上限都写成 0；
* - 这里保留未取整、未截断的真实测量值，供健康扫描判断「耗时/流式判定是不是坏了」——
*   真离谱的速率要能被看见，不能在入库那一步就被抹平。
* 不可测的判定：非流式 / 无输出 / 无耗时 / TTFT 缺失 / TTFT≈总耗时 / 生成窗口过短。
*/
function measureTokenRate(sample) {
	if (!sample) return null;
	if (sample.streamed === false) return null;
	const dur = Number(sample.duration);
	const first = Number(sample.ttft);
	const comp = Number(sample.completion_tokens);
	if (!Number.isFinite(dur) || dur <= 0) return null;
	if (!Number.isFinite(comp) || comp <= 0) return null;
	if (!Number.isFinite(first) || first <= 0) return null;
	if (first >= dur * .98) return null;
	const window = dur - first;
	if (window < 200) return null;
	const rate = comp / window * 1e3;
	if (!Number.isFinite(rate) || rate < 0) return null;
	return rate;
}
/**
* 首字延迟归一：拿不到可信首字时一律记 0。
*
* 不可信包括：非正值、没有耗时、首字与总耗时几乎重合（假流式 / 上游一次性返回，
* 此时 ttft 实际是「收完正文的耗时」而不是首字延迟）。
* 入库、速率估算与迁移清洗共用这一口径，保证「界面不显示首字延迟」与「速率分母」一致。
*/
function normalizeTtft(duration, ttft) {
	const first = Number(ttft);
	const dur = Number(duration);
	if (!Number.isFinite(first) || first <= 0) return 0;
	if (!Number.isFinite(dur) || dur <= 0) return 0;
	if (first >= dur * .98) return 0;
	return first;
}
/**
* 估算输出速率（t/s），只用于「测不出真实速率」的记录：
* 非流式、上游一次性返回全文（假流式）、首字时间缺失或与总耗时重合。
*
* 口径与实测一致：输出 Token（含思维链）÷（总耗时 − 首字延迟）；
* 首字不可信时按 0 处理，退化成「输出 Token ÷ 总耗时」——
* 分母含排队与输入处理，只能当保守下限，UI 必须标「估算」。
* 与真实速率一样按 MAX_PLAUSIBLE_RATE 封顶，避免短耗时刷出离谱读数。
*/
function estimateTokenRate(opts) {
	const dur = Number(opts.duration);
	const comp = Number(opts.completionTokens);
	if (!Number.isFinite(dur) || dur <= 0) return null;
	if (!Number.isFinite(comp) || comp <= 0) return null;
	const cap = (rate) => Math.min(MAX_PLAUSIBLE_RATE, Math.round(rate));
	const window = dur - normalizeTtft(dur, opts.ttft);
	if (window >= 200) return {
		rate: cap(comp / window * 1e3),
		source: "duration"
	};
	return {
		rate: cap(comp / dur * 1e3),
		source: "duration"
	};
}
/**
* 迁移清洗：把一次性返回造成的异常速率与失真 TTFT 归零。
* @returns 是否有条目被修改
*/
function sanitizeHistoryTiming(entry) {
	if (!entry || typeof entry !== "object") return false;
	let changed = false;
	const rate = entry.tokenRate;
	if (typeof rate === "number" && Number.isFinite(rate) && (rate > 1e3 || rate < 0)) {
		entry.tokenRate = 0;
		changed = true;
	}
	const dur = typeof entry.duration === "number" ? entry.duration : 0;
	const first = typeof entry.ttft === "number" ? entry.ttft : 0;
	if (dur > 0 && first > 0 && first >= dur * .98) {
		entry.ttft = 0;
		entry.tokenRate = 0;
		if (entry.rateEstimated) entry.rateEstimated = null;
		changed = true;
	}
	return changed;
}
//#endregion
//#region src/utils/crypto.ts
var XOR_KEY = "ds-stats-v1-xor-key!@#$%^&*";
function encryptKey(plaintext) {
	if (!plaintext) return "";
	try {
		const utf8 = unescape(encodeURIComponent(plaintext));
		let result = "";
		for (let i = 0; i < utf8.length; i++) result += String.fromCharCode(utf8.charCodeAt(i) ^ XOR_KEY.charCodeAt(i % 27));
		return btoa(result);
	} catch {
		let result = "";
		for (let i = 0; i < plaintext.length; i++) result += String.fromCharCode(plaintext.charCodeAt(i) ^ XOR_KEY.charCodeAt(i % 27));
		try {
			return btoa(result);
		} catch {
			return "";
		}
	}
}
function decryptKey(ciphertext) {
	if (!ciphertext) return "";
	try {
		const decoded = atob(ciphertext);
		let result = "";
		for (let i = 0; i < decoded.length; i++) result += String.fromCharCode(decoded.charCodeAt(i) ^ XOR_KEY.charCodeAt(i % 27));
		try {
			return decodeURIComponent(escape(result));
		} catch {
			return result;
		}
	} catch {
		return ciphertext;
	}
}
//#endregion
//#region src/services/wallet-secrets.ts
var SECRETS_KEY = "walletSecrets";
function readMap() {
	try {
		const value = (getExtensionSettings() || {})[SECRETS_KEY];
		return value && typeof value === "object" ? { ...value } : {};
	} catch {
		return {};
	}
}
function getWalletApiKey(walletId) {
	if (!walletId) return "";
	try {
		const encrypted = readMap()[walletId];
		return encrypted ? decryptKey(encrypted) : "";
	} catch {
		return "";
	}
}
function saveWalletApiKey(walletId, key) {
	if (!walletId) return;
	const settings = getExtensionSettings() || {};
	const map = readMap();
	const value = String(key || "").trim();
	if (value) map[walletId] = encryptKey(value);
	else delete map[walletId];
	saveExtensionSettings({
		...settings,
		[SECRETS_KEY]: map,
		_updated: Date.now()
	});
}
function migrateLegacyWalletApiKey(walletId = DEEPSEEK_WALLET_ID) {
	if (!walletId || getWalletApiKey(walletId)) return;
	try {
		const encrypted = (getExtensionSettings() || {}).apiKey;
		if (!encrypted) return;
		const plain = decryptKey(encrypted);
		if (plain) {
			saveWalletApiKey(walletId, plain);
			const latest = getExtensionSettings() || {};
			delete latest.apiKey;
			saveExtensionSettings({
				...latest,
				_updated: Date.now()
			});
		}
	} catch {}
}
//#endregion
//#region src/data/sample-quality.ts
function isEstimatedEntry(entry) {
	return String(entry?.usageSource || "") === "estimated";
}
function isInterruptedEntry(entry) {
	const value = entry?.interrupted;
	return value === "user" || value === "upstream";
}
function interruptKindOf(entry) {
	const value = entry?.interrupted;
	return value === "user" || value === "upstream" ? value : null;
}
/** 速度/TTFT/平均耗时类指标是否可用 */
function isReliablePerformanceSample(entry) {
	if (!entry) return false;
	if (isInterruptedEntry(entry)) return false;
	if (isEstimatedEntry(entry)) return false;
	return (Number(entry.duration) || 0) > 0;
}
/** 命中率类指标是否可用 */
function isReliableCacheSample(entry) {
	if (!entry) return false;
	if (isInterruptedEntry(entry)) return false;
	if (isEstimatedEntry(entry)) return false;
	if (entry.estimateCacheUnknown === true) return false;
	return true;
}
/**
* 趋势预测的序列样本是否可用：中断记录（耗时/输出被截断）剔除；
* 估算记录保留参与输入/输出拟合（缓存命中未知，由 prepareEntries 标为不可用）。
*/
function isReliableForecastSample(entry) {
	if (!entry) return false;
	if (isInterruptedEntry(entry)) return false;
	return true;
}
/**
* 是否「对话本身」发起的请求。
*
* 趋势预测看的是同一串上下文怎么长、每轮花多少：只有酒馆主流程的对话请求共享这条上下文。
* 扩展 / 脚本直连的请求（摘要、向量、翻译、脚本调用……）各自独立、随时并发，
* 塞进序列会把上下文增长曲线、压缩点和每轮成本全算歪，所以一律不进趋势统计。
*
* 旧记录没有 requestOrigin（null / undefined / kind:'unknown'）按对话放行——
* 否则升级后历史数据会凭空消失。
*/
function isConversationEntry(entry) {
	if (!entry) return false;
	const kind = entry?.requestOrigin?.kind;
	return kind !== "extension" && kind !== "script";
}
var REQUEST_TYPE_KEYS = [
	"conversation",
	"extension",
	"script",
	"interrupted",
	"estimated",
	"agent"
];
/**
* 一条记录命中的请求类型。
*
* 这里并存两条正交的轴：
* - 来源轴：对话（酒馆主流程或未识别）/ 扩展 / 脚本；
* - 状态轴：中断 / 估算 / Agent。
* 所以一条记录可能同时命中多个键——筛选时用「包含」而非互斥，
* 选「扩展」也能看到那几条被中断的扩展请求，选「中断」也能看到中断的对话请求。
*/
function requestTypeKeysOf(entry) {
	if (!entry) return [];
	const keys = [];
	const kind = String(entry?.requestOrigin?.kind || "");
	if (kind === "extension") keys.push("extension");
	else if (kind === "script") keys.push("script");
	else keys.push("conversation");
	if (isInterruptedEntry(entry)) keys.push("interrupted");
	if (isEstimatedEntry(entry)) keys.push("estimated");
	if (String(entry?.origin || "") === "agent") keys.push("agent");
	return keys;
}
/** 是否属于某个请求类型（调用方负责先把「全部」这种哨兵值排除掉） */
function matchesRequestType(entry, type) {
	if (!type) return true;
	return requestTypeKeysOf(entry).includes(type);
}
//#endregion
//#region src/data/history-stats.ts
/**
* 历史统计投影与内存查询。
*
* 完整记录（含 messages/fullRequest/fullResponse/raw_usage）只在详情与导出时读取；
* 列表、统计、概览、预测、钱包、对话管理统一使用这里的轻量行，避免把 10 万条大对象塞进内存。
*/
/** 不进入统计投影的大字段：它们只服务详情抽屉与导出 */
var STATS_HEAVY_KEYS = [
	"messages",
	"fullRequest",
	"fullResponse",
	"raw_usage"
];
var REQUEST_TYPE_BITS = {
	conversation: 1,
	extension: 2,
	script: 4,
	interrupted: 8,
	estimated: 16,
	agent: 32
};
/** 把请求类型键压成位掩码，方便未来在 stats 索引上做粗筛；判定仍以 requestTypeKeysOf 为唯一口径 */
function requestTypeMaskOf(entry) {
	let mask = 0;
	for (const key of requestTypeKeysOf(entry || {})) mask |= REQUEST_TYPE_BITS[key] || 0;
	return mask;
}
/** 生成轻量统计行：浅拷贝去掉大字段，保留所有统计/筛选/列表要用的字段 */
function toStatsRow(entry) {
	const row = {
		id: String(entry?.id || ""),
		timestamp: Number(entry?.timestamp) || 0
	};
	if (entry && typeof entry === "object") for (const key of Object.keys(entry)) {
		if (key === "id" || key === "timestamp") continue;
		if (STATS_HEAVY_KEYS.includes(key)) continue;
		row[key] = entry[key];
	}
	row.requestTypeMask = requestTypeMaskOf(row);
	return row;
}
/** 与 repository.aggregateHistory 同口径：由全量轻量行累加 */
function aggregateStatsRows(rows) {
	const result = {
		total_tokens: 0,
		total_cost: 0,
		input_tokens: 0,
		output_tokens: 0,
		cache_hit_tokens: 0,
		cache_miss_tokens: 0,
		input_cost: 0,
		output_cost: 0,
		rounds: 0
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
function localDay(ts) {
	const d = new Date(Number(ts) || 0);
	const pad = (n) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function filterStatsRows(rows, filter = {}) {
	const start = filter.start || "";
	const end = filter.end || "";
	const model = String(filter.model || "").trim();
	const chat = String(filter.chat || "").trim();
	const endpoint = String(filter.endpoint || "").trim();
	const credential = String(filter.credential || "").trim();
	const requestType = String(filter.requestType || "").trim();
	const keyword = String(filter.keyword || "").trim().toLowerCase();
	return (rows || []).filter((entry) => {
		if (!entry) return false;
		if (start || end) {
			const day = localDay(entry.timestamp);
			if (start && day < start) return false;
			if (end && day > end) return false;
		}
		if (model && String(entry.model || "") !== model) return false;
		if (chat) {
			const chatId = String(entry.chatId || "");
			const chatName = String(entry.chatName || "");
			if (chatId !== chat && chatName !== chat) return false;
		}
		if (endpoint && String(entry.endpointId || "") !== endpoint) return false;
		if (credential && String(entry.credentialId || "") !== credential) return false;
		if (requestType && requestType !== "__all__" && !matchesRequestType(entry, requestType)) return false;
		if (keyword) {
			if (![
				entry.model,
				entry.chatName,
				entry.endpointLabel,
				entry.credentialLabel
			].map((v) => String(v || "").toLowerCase()).join("\n").includes(keyword)) return false;
		}
		return true;
	});
}
function sortStatsRows(rows, key = "timestamp", desc = true) {
	const list = (rows || []).slice();
	const dir = desc ? -1 : 1;
	list.sort((a, b) => {
		const av = Number(a?.[key]) || 0;
		const bv = Number(b?.[key]) || 0;
		if (av === bv) return (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0);
		return (av - bv) * dir;
	});
	return list;
}
/** 从全量轻量行聚合某个维度（model/chat/endpoint/credential），供筛选下拉使用 */
function facetValues(rows, kind) {
	const map = /* @__PURE__ */ new Map();
	for (const row of rows || []) {
		let value = "";
		let label = "";
		if (kind === "model") {
			value = String(row.model || "");
			label = value;
		} else if (kind === "chat") {
			value = String(row.chatId || "");
			label = String(row.chatName || value);
		} else if (kind === "endpoint") {
			value = String(row.endpointId || "");
			label = String(row.endpointLabel || value);
		} else {
			value = String(row.credentialId || "");
			label = String(row.credentialLabel || value);
		}
		if (!value) continue;
		const hit = map.get(value);
		if (hit) hit.count += 1;
		else map.set(value, {
			value,
			label: label || value,
			count: 1
		});
	}
	return Array.from(map.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
//#endregion
//#region src/data/history-migration.ts
function fnv1a32(text) {
	let hash = 2166136261;
	for (let i = 0; i < text.length; i++) {
		hash ^= text.charCodeAt(i);
		hash = Math.imul(hash, 16777619) >>> 0;
	}
	return hash >>> 0;
}
/**
* 稳定 id：优先 Agent Run（一次 Run 一条记录，必须幂等 upsert），其次 requestId，
* 最后用「记录指纹 + 时间戳」的 FNV-1a 32 位散列。
* 同一份旧数据重复迁移会得到同一个 id，便于校验与去重。
*/
function makeHistoryId(entry) {
	const agentRunId = String(entry?.agentRunId || "").trim();
	if (agentRunId) return "a_" + agentRunId.slice(0, 120);
	const requestId = String(entry?.requestId || "").trim();
	if (requestId) return "r_" + requestId.slice(0, 120);
	const ts = Number(entry?.timestamp) || 0;
	const key = historyRecordKey(entry || {});
	return "h_" + ts + "_" + fnv1a32(key).toString(16).padStart(8, "0");
}
/** 给记录补 id；已有 id 时原样保留（导入数据可能自带） */
function ensureHistoryId(entry, used) {
	let id = String(entry?.id || "").trim();
	if (!id) id = makeHistoryId(entry);
	if (used) {
		if (!used.has(id)) {
			used.add(id);
			return id;
		}
		let n = 2;
		while (used.has(id + "_" + n)) n += 1;
		id = id + "_" + n;
		used.add(id);
	}
	return id;
}
function yieldToMain() {
	return new Promise((resolve) => {
		try {
			setTimeout(resolve, 0);
		} catch {
			resolve();
		}
	});
}
function isEntry(value) {
	return !!value && typeof value === "object" && !Array.isArray(value) && Number.isFinite(Number(value.timestamp));
}
/**
* 把旧热区 + 旧冷库合并迁移到 v2。调用方必须确保 hot 已由 loadHot() 触发过旧多存档合并。
* 抛错时 v2 库可能已有半批数据；下次启动会重新 clear 后重跑。
*/
async function migrateLegacyToV2(hot, cold, options = {}) {
	const source = [...Array.isArray(hot) ? hot : [], ...Array.isArray(cold) ? cold : []].filter(isEntry);
	options.onProgress?.({
		done: 0,
		total: source.length,
		phase: "dedupe"
	});
	const seen = /* @__PURE__ */ new Set();
	const dedup = [];
	let duplicated = 0;
	for (const entry of source) {
		const key = historyRecordKey(entry);
		if (seen.has(key)) {
			duplicated += 1;
			continue;
		}
		seen.add(key);
		dedup.push(entry);
	}
	dedup.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
	await clearAllRecords();
	const used = /* @__PURE__ */ new Set();
	const entries = [];
	const rows = [];
	for (let offset = 0; offset < dedup.length; offset += 500) {
		const chunk = dedup.slice(offset, offset + 500);
		const chunkEntries = [];
		const chunkRows = [];
		for (const sourceEntry of chunk) {
			const id = ensureHistoryId(sourceEntry, used);
			const entry = {
				...sourceEntry,
				id
			};
			chunkEntries.push(entry);
			chunkRows.push(toStatsRow(entry));
		}
		await putEntries(chunkEntries, chunkRows);
		entries.push(...chunkEntries);
		rows.push(...chunkRows);
		options.onProgress?.({
			done: Math.min(offset + chunk.length, dedup.length),
			total: dedup.length,
			phase: "write"
		});
		await yieldToMain();
	}
	options.onProgress?.({
		done: dedup.length,
		total: dedup.length,
		phase: "verify"
	});
	const storedCount = await countRecords();
	if (storedCount !== entries.length) throw new Error(`历史迁移校验失败：应写入 ${entries.length} 条，实际 ${storedCount} 条`);
	const sampleStep = Math.max(1, Math.floor(entries.length / 20));
	for (let i = 0; i < entries.length; i += sampleStep) {
		const expect = entries[i];
		const expectId = String(expect.id || "");
		const actual = await getRecord(expectId);
		if (!actual) throw new Error(`历史迁移校验失败：抽样记录 ${expectId} 不存在`);
		if (Number(actual.timestamp) !== Number(expect.timestamp)) throw new Error(`历史迁移校验失败：抽样记录 ${expectId} 时间戳不一致`);
		if (historyRecordKey(actual) !== historyRecordKey(expect)) throw new Error(`历史迁移校验失败：抽样记录 ${expectId} 指纹不一致`);
	}
	await setMeta({
		schemaVersion: 2,
		engine: "idb",
		migratedAt: Date.now(),
		sourceCount: source.length,
		recordCount: entries.length
	});
	return {
		entries,
		rows,
		sourceCount: source.length,
		duplicated
	};
}
//#endregion
//#region src/data/repository.ts
/**
* 统一仓库 — 单一历史的唯一 储存/调用/修改 入口
* 已废弃多存档，所有数据归一至 state.history + 聚合字段
*/
var repository_exports = /* @__PURE__ */ __exportAll({
	backfillEntryDuration: () => backfillEntryDuration,
	dropDuplicateTurns: () => dropDuplicateTurns,
	normalizeSettings: () => normalizeSettings,
	repository: () => repository
});
/** v2 模式下状态里保留的完整记录条数（同时也是旧版降级可读的热区镜像） */
var HOT_MIRROR_KEEP = 200;
var historyEngine = "legacy";
var statsRows = [];
var statsById = /* @__PURE__ */ new Map();
var historyWriteChain = Promise.resolve();
function enqueueHistoryWrite(task) {
	const run = historyWriteChain.then(task, task);
	historyWriteChain = run.catch(() => {});
	return run;
}
function applyStatsRows(rows) {
	statsRows = (rows || []).slice().sort((a, b) => (Number(b?.timestamp) || 0) - (Number(a?.timestamp) || 0));
	statsById = new Map(statsRows.map((row) => [String(row?.id || ""), row]));
}
function applyTotalsFromStats() {
	const next = aggregateStatsRows(statsRows);
	state.total_tokens = next.total_tokens;
	state.total_cost = next.total_cost;
	state.input_tokens = next.input_tokens;
	state.output_tokens = next.output_tokens;
	state.cache_hit_tokens = next.cache_hit_tokens;
	state.cache_miss_tokens = next.cache_miss_tokens;
	state.input_cost = next.input_cost;
	state.output_cost = next.output_cost;
	state.rounds = next.rounds;
}
/**
* 按 timestamp 倒序把一条记录插进内存列表（statsRows 或 state.history 镜像）。
* 新写入的记录不一定是最新的——Agent Run 的 timestamp 取 run 的 createdAt，可能比现有记录都早；
* 无条件 unshift 会把它顶到历史页第一条，这里二分找到它真正该在的位置。
*/
function insertByTimestampDesc(list, entry) {
	const ts = Number(entry?.timestamp) || 0;
	if (!list.length || ts <= (Number(list[list.length - 1]?.timestamp) || 0)) {
		list.push(entry);
		return;
	}
	if (ts >= (Number(list[0]?.timestamp) || 0)) {
		list.unshift(entry);
		return;
	}
	let lo = 0;
	let hi = list.length;
	while (lo < hi) {
		const mid = lo + hi >> 1;
		if ((Number(list[mid]?.timestamp) || 0) > ts) lo = mid + 1;
		else hi = mid;
	}
	list.splice(lo, 0, entry);
}
/** 把单条记录同步进 stats 内存与 v2 库；调用方负责 state.history / 聚合字段 */
function syncEntryToStore(entry) {
	if (historyEngine !== "v2" || !entry || !entry.id) return;
	const row = toStatsRow(entry);
	const index = statsRows.findIndex((item) => item.id === entry.id);
	if (index >= 0) statsRows[index] = row;
	else insertByTimestampDesc(statsRows, row);
	statsById.set(entry.id, row);
	enqueueHistoryWrite(() => putEntries([entry], [row]).catch(notifyStorageFailure));
}
function removeStatsIds(ids) {
	if (!ids.length) return;
	const doomed = new Set(ids);
	statsRows = statsRows.filter((row) => !doomed.has(row.id));
	for (const id of ids) statsById.delete(id);
}
/** v2 下 state.history 只留最近 HOT_MIRROR_KEEP 条完整记录 */
function trimHotMirror() {
	if (historyEngine !== "v2") return;
	if (state.history.length > HOT_MIRROR_KEEP) state.history = state.history.slice(0, HOT_MIRROR_KEEP);
}
function getCurrentChatId() {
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
function getCurrentChatName() {
	const id = getCurrentChatId();
	return id ? String(id) : null;
}
var recentUsageFingerprints = /* @__PURE__ */ new Map();
/**
* 第二代去重：按「模型 + 四元 token + 接入」算内容指纹。
*
* 轮次指纹认的是 requestId，前提是「一次请求只会被解析一次」。当宿主把 fetch 换成多层包装、
* 每一层都解析同一个响应时，每层都会生成自己的 requestId，轮次指纹各不相同（3.2.3 出现过
* 一次请求写 12 条历史）。此时唯一还能对上号的就是用量本身，所以这里再做一层内容去重兜底。
*/
var recentContentFingerprints = /* @__PURE__ */ new Map();
/** 去重窗口：fetch 侧与 GENERATION_ENDED 可能相隔十几秒（尤其慢速流式），按 15s 计 */
var TURN_DEDUPE_WINDOW_MS = 15e3;
/**
* 内容去重窗口：只覆盖「同一次响应被多层包装各解析一遍」这种毫秒级重复。
*
* 不能复用 15s：内容指纹抹掉了 requestId 与起始时间，窗口越长，越容易把两次真实请求并成一条。
* 多层包装的重复总是在同一次响应解析后紧挨着发生（实测相邻两条相隔 15ms），给 3s 足够宽。
*/
var CONTENT_DEDUPE_WINDOW_MS = 3e3;
/** 指纹表保留时长：只需覆盖去重窗口，超出即回收 */
var TURN_FINGERPRINT_TTL_MS = 6e4;
var storageFailureNotified = false;
/**
* 一轮记录的速率取值（单一来源）：能测就测，测不出（非流式 / 假流式 / 首字缺失）
* 才用估算，并记下估算口径，UI 据此加「估算」标注。
* 估算口径与实测一致：输出 Token（含思维链）÷（总耗时 − 首字延迟），首字不可信时首字记 0。
*/
function resolveTokenRate(params) {
	const measured = measureTokenRate({
		duration: params.duration,
		ttft: params.ttft,
		completion_tokens: params.completionTokens,
		streamed: params.streamed
	});
	if (measured != null) return {
		rate: sanitizeRate(measured),
		estimated: null
	};
	const estimate = estimateTokenRate({
		duration: params.duration,
		completionTokens: params.completionTokens,
		ttft: params.ttft
	});
	if (!estimate) return {
		rate: 0,
		estimated: null
	};
	return {
		rate: estimate.rate,
		estimated: estimate.source
	};
}
/** 把重算结果写回条目（r 为 null 表示这项已不可估算，保留原值） */
function applyRateTo(target, r) {
	if (!target) return false;
	let changed = false;
	if (Number(target.tokenRate) !== r.rate) {
		target.tokenRate = r.rate;
		changed = true;
	}
	if (r.estimated) {
		if (target.rateEstimated !== r.estimated) {
			target.rateEstimated = r.estimated;
			changed = true;
		}
	} else if (target.rateEstimated !== void 0) {
		delete target.rateEstimated;
		changed = true;
	}
	return changed;
}
/**
* 迁移：给「测不到真实速率」的历史条目补估算值 —— 明确非流式的记录，
* 以及流式但首字延迟缺失/被清洗成 0 的记录（假流式、旧数据）。
*
* 旧版本把这类记录的速率一律写成 0，升级后它们应显示估算速率（UI 标「估算」）。
* 幂等：已有速率或已标过估算口径的条目一律跳过，避免反复改写历史。
*/
function backfillEstimatedRates(list) {
	let changed = false;
	for (const h of list || []) {
		if (!h || typeof h !== "object") continue;
		if (Number(h.tokenRate) > 0) continue;
		if (h.rateEstimated) continue;
		if (h.origin === "agent") continue;
		const ttft = Number(h.ttft);
		if (h.streamed !== false && Number.isFinite(ttft) && ttft > 0) continue;
		const duration = Number(h.duration) || 0;
		const comp = Number(h.completion_tokens) || 0;
		if (duration <= 0 || comp <= 0) continue;
		const estimate = estimateTokenRate({
			duration,
			completionTokens: comp,
			ttft
		});
		if (!estimate) continue;
		h.tokenRate = estimate.rate;
		h.rateEstimated = estimate.source;
		changed = true;
	}
	return changed;
}
/** 同轮重复落库的判定窗口：多层包装各解析一次时，落库时间通常只差几毫秒 */
var DEDUPE_TURN_WINDOW_MS = 1500;
/** 重复条目备份键：清理是破坏性操作，先留一份可回溯的副本 */
var DEDUPE_BACKUP_KEY = "aus_dedupe_backup_v1";
function backupDroppedTurns(rows) {
	if (!rows.length) return;
	try {
		const prev = JSON.parse(localStorage.getItem(DEDUPE_BACKUP_KEY) || "[]");
		const list = Array.isArray(prev) ? prev : [];
		localStorage.setItem(DEDUPE_BACKUP_KEY, JSON.stringify(list.concat(rows).slice(-200)));
	} catch {}
}
/**
* 迁移：删掉「一次请求被多层 fetch 包装各写一遍」时期留下的同轮重复条目。
*
* 判据是「同一对话 + 同一模型 + 三段 Token 与缓存命中数完全相同 + 落库时间相差 <1.5s」——
* 真实的两轮请求不可能连缓存命中数都分毫不差，所以这个组合足够安全；
* 重复组里保留先遍历到的那条，其余进备份。
*/
function dropDuplicateTurns(list) {
	const kept = [];
	const removed = [];
	const seen = /* @__PURE__ */ new Map();
	for (const h of list || []) {
		if (!h || typeof h !== "object") {
			kept.push(h);
			continue;
		}
		const ts = Number(h.timestamp) || 0;
		const total = Number(h.total_tokens) || 0;
		if (ts > 0 && total > 0) {
			const hit = Number(h.cache_hit_tokens ?? h.prompt_cache_hit_tokens) || 0;
			const key = [
				String(h.chatId || ""),
				String(h.model || ""),
				Number(h.prompt_tokens) || 0,
				hit,
				Number(h.completion_tokens) || 0,
				total
			].join("|");
			const prev = seen.get(key);
			if (prev !== void 0 && Math.abs(ts - prev) <= DEDUPE_TURN_WINDOW_MS) {
				removed.push(h);
				continue;
			}
			seen.set(key, ts);
		}
		kept.push(h);
	}
	return {
		kept,
		removed
	};
}
/** 只把已定义的元信息字段写到条目上，避免到处出现 undefined 键 */
function applyEntryMeta(target, meta) {
	if (!target || !meta || typeof meta !== "object") return;
	for (const key of [
		"usageSource",
		"interrupted",
		"interruptReason",
		"modelFallback",
		"estimateMethod",
		"estimateVersion",
		"promptChars",
		"outputChars",
		"estimateCacheUnknown",
		"costEstimated",
		"requestOrigin"
	]) {
		const value = meta[key];
		if (value !== void 0) target[key] = value;
	}
}
/**
* 估算条目升级为真实用量：token 与费用都要换掉，聚合值与钱包余额按差额修正。
* 只由去重命中时调用，调用方负责 persist()。
*/
function replaceEstimatedEntry(head, params) {
	try {
		if (!head) return false;
		const prevTotal = Number(head.total_tokens) || 0;
		const prevHit = Number(head.cache_hit_tokens) || 0;
		const prevMiss = Number(head.cache_miss_tokens) || 0;
		const prevComp = Number(head.completion_tokens) || 0;
		const prevCost = Number(head.cost) || 0;
		const prevInputCost = Number(head.input_cost) || 0;
		const prevOutputCost = Number(head.output_cost) || 0;
		const cost = calcCost({
			timestamp: Number(head.timestamp) || Date.now(),
			model: params.model,
			prompt_cache_hit_tokens: params.hit,
			prompt_cache_miss_tokens: params.miss,
			completion_tokens: params.comp
		}, state.settings, params.wallet);
		head.prompt_tokens = params.hit + params.miss;
		head.cache_hit_tokens = params.hit;
		head.cache_miss_tokens = params.miss;
		head.completion_tokens = params.comp;
		head.total_tokens = params.total;
		head.cache_hit_rate = params.hit + params.miss > 0 ? params.hit / (params.hit + params.miss) * 100 : 0;
		head.cost = cost.total;
		head.input_cost = cost.input;
		head.output_cost = cost.output;
		head.priceType = cost.priceType;
		head.pricingSource = cost.source;
		head.usageSource = "upstream";
		head.estimateMethod = null;
		head.estimateVersion = null;
		head.estimateCacheUnknown = false;
		head.costEstimated = false;
		if (params.usage) head.raw_usage = params.usage;
		if (params.fr) {
			head.finishReason = params.fr;
			head.isTruncated = isTruncatedOf({
				finishReason: params.fr,
				interrupted: head.interrupted
			});
		}
		if (params.wallet && !head.walletId) head.walletId = params.wallet.id;
		state.total_tokens += params.total - prevTotal;
		state.input_tokens += params.hit + params.miss - (prevHit + prevMiss);
		state.output_tokens += params.comp - prevComp;
		state.cache_hit_tokens += params.hit - prevHit;
		state.cache_miss_tokens += params.miss - prevMiss;
		state.total_cost += cost.total - prevCost;
		state.input_cost += cost.input - prevInputCost;
		state.output_cost += cost.output - prevOutputCost;
		try {
			const wallet = params.wallet;
			if (wallet) {
				const current = wallet.balance.amount == null || wallet.balance.amount === "" ? NaN : parseFloat(String(wallet.balance.amount));
				if (Number.isFinite(current)) {
					const diff = prevCost - cost.total;
					const delta = wallet.balance.currency === "USD" ? diff / getWalletExchangeRate() : diff;
					wallet.balance.amount = (current + delta).toFixed(4);
					wallet.updatedAt = Date.now();
				}
			}
		} catch {}
		return true;
	} catch {
		return false;
	}
}
/**
* 同一轮被写了两次时补回耗时：先写的那条可能没拿到本轮起点（duration 落成 0），
* 后到的写者知道真实起点，就把它补上并按同一口径重算速率 —— 否则这条记录会永久显示
* 耗时 0 秒、速率 0，还会在历史页被当成「没记录到耗时」提示出来。
*/
function backfillEntryDuration(head, startTime, now = Date.now()) {
	if (!head || !startTime) return false;
	if (Number(head.duration) > 0) return false;
	const measured = now - startTime;
	if (!(measured > 0)) return false;
	head.duration = measured;
	applyRateTo(head, resolveTokenRate({
		duration: measured,
		ttft: normalizeTtft(measured, head.ttft),
		completionTokens: Number(head.completion_tokens) || 0,
		streamed: head.streamed ?? null
	}));
	return true;
}
function notifyStorageFailure(error) {
	log.error("冷历史写入失败", error);
	if (storageFailureNotified) return;
	storageFailureNotified = true;
	toast("warning", "冷历史写入失败，统计可能不完整；请检查浏览器存储空间");
}
/** 冷库读取失败的提示节流：一次故障会被多个页面同时触发，别刷屏 */
var COLD_READ_NOTIFY_INTERVAL_MS = 6e5;
var coldReadNotifiedAt = 0;
/**
* 冷库（IndexedDB）读不出来时的兜底提示。
* 失败会被上层 catch（概览 / 统计 / 导出各自有 fallback），所以这里先主动说一句，
* 否则用户只会看到「更早的记录不见了」却没有任何解释；历史页另有常驻告警条与重试入口。
*/
function notifyColdReadFailure(error) {
	log.error("全量历史读取失败（含冷库）", error);
	const now = Date.now();
	if (coldReadNotifiedAt && now - coldReadNotifiedAt < COLD_READ_NOTIFY_INTERVAL_MS) return;
	coldReadNotifiedAt = now;
	toast("warning", `更早的历史记录没能读出来：列表与统计只含最近 ${MAX_HISTORY} 条，可在历史记录页重试`);
}
function numericPrice(value, fallback) {
	const n = typeof value === "number" ? value : parseFloat(String(value));
	return Number.isFinite(n) ? n : fallback;
}
function legacyCustomPriceRule(custom) {
	const normalized = normalizeModel(String(custom?.model || ""));
	const base = PRICING[normalized] || PRICING["deepseek-flash"];
	return normalizeWalletPriceRule({
		usePeakPricing: custom?.usePeakPricing !== false,
		offpeak: {
			hit: numericPrice(custom?.offpeak?.hit, base.offpeak.hit),
			miss: numericPrice(custom?.offpeak?.miss, base.offpeak.miss),
			output: numericPrice(custom?.offpeak?.output, base.offpeak.output)
		},
		peak: {
			hit: numericPrice(custom?.peak?.hit, base.peak.hit),
			miss: numericPrice(custom?.peak?.miss, base.peak.miss),
			output: numericPrice(custom?.peak?.output, base.peak.output)
		},
		priceConfigured: true
	});
}
function migrateLegacyPricing(wallet, customModels) {
	if (wallet.legacyPricingImported) return false;
	const now = Date.now();
	for (const custom of customModels || []) {
		const sourceModel = String(custom?.model || "").trim();
		if (!sourceModel) continue;
		const existing = findWalletModel(wallet, sourceModel);
		const source = custom?.synced === true ? "sync" : "manual";
		if (existing) {
			existing.price = legacyCustomPriceRule(custom);
			existing.source = source;
			existing.locked = false;
			existing.updatedAt = now;
		} else wallet.models.push({
			id: `legacy:${sourceModel}`,
			sourceModel,
			model: sourceModel,
			aliases: [],
			price: legacyCustomPriceRule(custom),
			source,
			locked: false,
			discoveredAt: now,
			lastSeen: now,
			updatedAt: now
		});
	}
	wallet.legacyPricingImported = true;
	wallet.updatedAt = now;
	return true;
}
function migrateLegacyBalance(wallet) {
	if (wallet.balance.amount != null && String(wallet.balance.amount).trim() !== "") return false;
	const custom = state.customBalance != null && String(state.customBalance).trim() !== "" ? String(state.customBalance) : state.balance?.balance != null ? String(state.balance.balance) : "";
	if (!custom) return false;
	wallet.balance.amount = custom;
	wallet.balance.currency = String(state.balance?.currency || "").toUpperCase() === "USD" ? "USD" : "CNY";
	wallet.balance.mode = "manual";
	wallet.balance.lastCalibrated = Number(state.balance?.timestamp) || null;
	wallet.updatedAt = Date.now();
	return true;
}
function historyConnection(entry) {
	if (!entry || !entry.endpointId && !entry.sourceType) return null;
	return normalizeConnectionEndpoint({
		sourceType: entry.sourceType ?? null,
		endpointId: entry.endpointId ?? null,
		endpointLabel: entry.endpointLabel ?? null,
		credentialId: entry.credentialId ?? null,
		credentialLabel: entry.credentialLabel ?? null
	});
}
function ensureWalletForConnection(wallets, ignored, connection, now = Date.now()) {
	if (!connection || !connection.endpointId) return {
		wallet: null,
		changed: false
	};
	let wallet = findWalletForConnection(wallets, connection);
	let changed = false;
	if (!wallet) {
		const id = isDeepSeekOfficialConnection(connection) ? DEEPSEEK_WALLET_ID : walletIdForEndpoint(connection.endpointId);
		if (!id || ignored.has(id)) return {
			wallet: null,
			changed: false
		};
		const created = isDeepSeekOfficialConnection(connection) ? createDeepSeekWallet(state.settings, now) : createWalletFromConnection(connection, state.settings, now);
		if (!created) return {
			wallet: null,
			changed: false
		};
		wallets.push(created);
		wallet = created;
		changed = true;
	}
	if (connection.endpointId && !wallet.endpointId && wallet.id !== "wallet:deepseek-official") {
		wallet.endpointId = connection.endpointId;
		wallet.updatedAt = now;
		changed = true;
	}
	if (connection.endpointLabel) {
		const label = String(connection.endpointLabel).trim();
		if (label && (!wallet.endpointLabel || wallet.endpointLabel !== label)) {
			wallet.endpointLabel = label;
			wallet.endpointDisplay = label;
			if (!wallet.legacyPricingImported || wallet.name === wallet.endpointLabel) wallet.name = label;
			wallet.updatedAt = now;
			changed = true;
		}
	}
	if (observeCredential(wallet, connection.credentialId, connection.credentialLabel, now)) {
		wallet.updatedAt = now;
		changed = true;
	}
	return {
		wallet,
		changed
	};
}
function refreshBuiltinWalletModels(wallet, now = Date.now()) {
	if (wallet.id !== "wallet:deepseek-official") return false;
	let changed = false;
	const defaults = createDeepSeekWallet(state.settings, wallet.createdAt || now);
	for (const builtin of defaults.models) {
		const existing = wallet.models.find((item) => item.sourceModel === builtin.sourceModel);
		if (!existing) {
			wallet.models.push(builtin);
			changed = true;
			continue;
		}
		if (existing.source !== "builtin" || existing.locked) continue;
		if (JSON.stringify(existing.price) !== JSON.stringify(builtin.price)) {
			existing.price = builtin.price;
			existing.updatedAt = now;
			changed = true;
		}
	}
	return changed;
}
function migrateHistoryModels(entries) {
	let changed = false;
	for (const entry of entries || []) {
		if (!entry || typeof entry.model !== "string") continue;
		const normalized = normalizeModel(entry.model);
		if (normalized === entry.model) continue;
		if (entry.rawModel == null) entry.rawModel = entry.model;
		entry.model = normalized;
		changed = true;
	}
	return changed;
}
function mergeWalletConfiguration(duplicate, target, now = Date.now()) {
	let changed = false;
	if ((target.balance.amount == null || String(target.balance.amount).trim() === "") && duplicate.balance.amount != null && String(duplicate.balance.amount).trim() !== "") {
		target.balance.amount = duplicate.balance.amount;
		target.balance.currency = duplicate.balance.currency;
		target.balance.mode = duplicate.balance.mode;
		target.balance.lastCalibrated = duplicate.balance.lastCalibrated;
		changed = true;
	}
	if (!target.balance.primaryCredentialId && duplicate.balance.primaryCredentialId) {
		target.balance.primaryCredentialId = duplicate.balance.primaryCredentialId;
		changed = true;
	}
	for (const credential of duplicate.credentials || []) if (observeCredential(target, credential.id, credential.label, credential.lastSeen || now)) changed = true;
	for (const model of duplicate.models || []) {
		if (!model.price?.priceConfigured || model.source !== "manual" && model.source !== "sync") continue;
		const existing = findWalletModel(target, model.sourceModel) || findWalletModel(target, model.model);
		if (!existing) {
			target.models.push({
				...model,
				id: `legacy-official:${model.id}`,
				aliases: [...model.aliases || []],
				price: cloneWalletPriceRule(model.price)
			});
			changed = true;
			continue;
		}
		if (existing.source !== "manual" || model.source === "manual") {
			existing.price = cloneWalletPriceRule(model.price);
			existing.source = model.source;
			existing.locked = model.locked === true;
			existing.aliases = Array.from(/* @__PURE__ */ new Set([...existing.aliases || [], ...model.aliases || []]));
			existing.updatedAt = now;
			changed = true;
		}
	}
	if (!target.catalogProvider && duplicate.catalogProvider) {
		target.catalogProvider = duplicate.catalogProvider;
		changed = true;
	}
	if (!target.lastUsedAt || (duplicate.lastUsedAt || 0) > target.lastUsedAt) {
		target.lastUsedAt = duplicate.lastUsedAt || target.lastUsedAt;
		changed = true;
	}
	if (changed) target.updatedAt = now;
	return changed;
}
function migrateWalletEndpoints(ignored, now = Date.now()) {
	const byEndpoint = /* @__PURE__ */ new Map();
	const next = [];
	const duplicateIds = /* @__PURE__ */ new Set();
	let changed = false;
	for (const wallet of state.wallets) {
		if (wallet.id === "wallet:deepseek-official") {
			next.push(wallet);
			if (wallet.endpointId) byEndpoint.set(wallet.endpointId, wallet);
			continue;
		}
		const oldEndpointLabel = wallet.endpointLabel;
		const oldEndpointDisplay = wallet.endpointDisplay;
		const normalized = normalizeConnectionEndpoint({
			sourceType: wallet.sourceType,
			endpointId: wallet.endpointId,
			endpointLabel: wallet.endpointLabel,
			credentialId: null,
			credentialLabel: null
		});
		if (!normalized?.endpointId) {
			next.push(wallet);
			continue;
		}
		if (wallet.endpointId !== normalized.endpointId || wallet.endpointLabel !== normalized.endpointLabel) {
			wallet.endpointId = normalized.endpointId;
			wallet.endpointLabel = normalized.endpointLabel ?? null;
			wallet.endpointDisplay = normalized.endpointLabel ?? null;
			if (wallet.name === oldEndpointLabel || wallet.name === oldEndpointDisplay) wallet.name = normalized.endpointLabel || wallet.name;
			wallet.updatedAt = now;
			changed = true;
		}
		const existing = byEndpoint.get(wallet.endpointId);
		if (!existing) {
			byEndpoint.set(wallet.endpointId, wallet);
			next.push(wallet);
			continue;
		}
		const preferCurrent = ignored.has(existing.id) && !ignored.has(wallet.id);
		const target = preferCurrent ? wallet : existing;
		const duplicate = preferCurrent ? existing : wallet;
		if (preferCurrent) {
			const index = next.indexOf(existing);
			if (index >= 0) next[index] = wallet;
			byEndpoint.set(wallet.endpointId, wallet);
		}
		if (mergeWalletConfiguration(duplicate, target, now)) changed = true;
		duplicateIds.add(duplicate.id);
		changed = true;
	}
	state.wallets = next;
	if (duplicateIds.size) {
		state.walletIgnored = state.walletIgnored.filter((id) => !duplicateIds.has(id));
		for (const id of duplicateIds) ignored.delete(id);
	}
	return changed;
}
/**
* 把历史条目的接入身份与钱包归属归一：
* - endpointId / endpointLabel 按当前算法重算（旧版本掺过 sourceType，同一域名会有两个 id）；
* - 找不到钱包时按接入自动补一个，条目钱包 id 跟着钱包走。
* 幂等：已是目标状态时逐条不动。hydrate 的接入身份迁移与 migrateWallets 共用这一份。
*/
function migrateHistoryWalletLinks(allHistory, ignored, now = Date.now()) {
	let changed = false;
	for (const entry of allHistory || []) {
		const connection = historyConnection(entry);
		if (!connection) continue;
		if (entry.endpointId !== connection.endpointId || entry.endpointLabel !== connection.endpointLabel) {
			entry.endpointId = connection.endpointId;
			entry.endpointLabel = connection.endpointLabel;
			changed = true;
		}
		const observed = ensureWalletForConnection(state.wallets, ignored, connection, Number(entry.timestamp) || now);
		if (observed.changed) changed = true;
		if (!observed.wallet) continue;
		if (observed.wallet.id !== entry.walletId) {
			entry.walletId = observed.wallet.id;
			changed = true;
		}
		if (shouldTrackWalletModel(observed.wallet, String(entry.model || ""))) {
			const model = observeModel(observed.wallet, String(entry.model || ""), Number(entry.timestamp) || now);
			if (model.model && model.model.price.priceConfigured !== true) {
				const legacy = (state.settings.customModels || []).find((custom) => {
					try {
						return normalizeModel(String(custom?.model || "")) === normalizeModel(String(entry.model || "")) || String(custom?.model || "") === String(entry.model || "");
					} catch {
						return false;
					}
				});
				if (legacy) {
					model.model.price = legacyCustomPriceRule(legacy);
					model.model.source = legacy.synced === true ? "sync" : "manual";
					model.model.updatedAt = Number(entry.timestamp) || now;
					model.changed = true;
				}
			}
			if (model.changed) {
				observed.wallet.updatedAt = now;
				changed = true;
			}
		}
		if (!observed.wallet.lastUsedAt || Number(entry.timestamp) > observed.wallet.lastUsedAt) {
			observed.wallet.lastUsedAt = Number(entry.timestamp) || now;
			changed = true;
		}
	}
	return changed;
}
function migrateWallets(hot, cold = []) {
	const now = Date.now();
	const normalized = normalizeWallets(state.wallets, state.settings, now);
	let changed = normalized !== state.wallets;
	state.wallets = normalized;
	state.walletIgnored = Array.isArray(state.walletIgnored) ? Array.from(new Set(state.walletIgnored.map((id) => String(id || "").trim()).filter(Boolean))) : [];
	const ignored = new Set(state.walletIgnored);
	const official = state.wallets.find((wallet) => wallet.id === "wallet:deepseek-official") || createDeepSeekWallet(state.settings, now);
	if (!state.wallets.some((wallet) => wallet.id === official.id)) state.wallets.unshift(official);
	changed = migrateLegacyPricing(official, state.settings.customModels || []) || changed;
	changed = migrateLegacyBalance(official) || changed;
	changed = refreshBuiltinWalletModels(official, now) || changed;
	migrateLegacyWalletApiKey(official.id);
	changed = migrateWalletEndpoints(ignored, now) || changed;
	const allHistory = [...cold || [], ...state.history || []];
	changed = migrateHistoryModels(allHistory) || changed;
	changed = migrateHistoryWalletLinks(allHistory, ignored, now) || changed;
	if (!(Number(hot?._walletPricingBackfillVersion || 0) >= WALLET_PRICING_BACKFILL_VERSION)) {
		changed = backfillLegacyExactPricing(allHistory) || changed;
		if (hot && typeof hot === "object") hot._walletPricingBackfillVersion = WALLET_PRICING_BACKFILL_VERSION;
		changed = true;
	}
	if (hot && Array.isArray(hot.wallets) && state.wallets.length === 0) {
		state.wallets = normalizeWallets(hot.wallets, state.settings, now);
		changed = true;
	}
	return changed;
}
var WALLET_PRICING_BACKFILL_VERSION = 1;
/**
* 接入身份算法版本：1 = 旧算法（endpointId 掺了 sourceType），2 = 只由接入地址决定。
* 旧数据里同一个供应商会因 chat_completion_source 不同被拆成两个接入、两个钱包，
* 扩展/脚本自己拼请求体触发的那次还会落到没配价的新钱包上，费用记 0。
* 升级时借这个版本号强制走一次完整迁移（钱包合并 + 历史归位 + 整库重算），跑完落版本号。
*/
var ENDPOINT_IDENTITY_VERSION = 2;
var ENDPOINT_IDENTITY_KEY = "_endpointIdentityVersion";
/**
* Agent 模式条目的重算：一次 Run 可能跨多个钱包、多个时段，
* 因此按 raw_usage.agent.walletBreakdown 逐项计价后求和。
* 返回 null 表示不是 Agent 条目（或缺少分项），调用方继续走原有单钱包逻辑。
*/
function recalcAgentRunCost(entry) {
	if (!entry || entry.origin !== "agent") return null;
	const shares = entry?.raw_usage?.agent?.walletBreakdown;
	if (!Array.isArray(shares) || !shares.length) return null;
	let input = 0;
	let output = 0;
	let priceType = "";
	let source = "unpriced";
	for (const share of shares) {
		const shareWallet = share?.walletId ? (state.wallets || []).find((item) => item.id === share.walletId) || null : null;
		const c = calcCost({
			timestamp: Number(share?.timestamp) || entry.timestamp,
			model: typeof share?.model === "string" && share.model ? share.model : entry.model,
			prompt_cache_hit_tokens: Number(share?.hit) || 0,
			prompt_cache_miss_tokens: Number(share?.miss) || 0,
			completion_tokens: Number(share?.comp) || 0
		}, state.settings, shareWallet);
		input += c.input;
		output += c.output;
		if (shares.length === 1) {
			priceType = c.priceType;
			source = c.source;
		}
	}
	return {
		input,
		output,
		total: input + output,
		priceType: priceType || entry.priceType || "old",
		source
	};
}
function recalcEntryCost(entry, wallet) {
	const agentCost = recalcAgentRunCost(entry);
	if (agentCost) return agentCost;
	const legacyWallet = entry?.legacyPricingWalletId ? state.wallets.find((item) => item.id === entry.legacyPricingWalletId) || null : null;
	return calcCost({
		timestamp: entry.timestamp,
		model: entry.model,
		prompt_cache_hit_tokens: entry.cache_hit_tokens || 0,
		prompt_cache_miss_tokens: entry.cache_miss_tokens || 0,
		completion_tokens: entry.completion_tokens || 0
	}, state.settings, legacyWallet || wallet);
}
/** 钱包余额增减（sign=-1 为回滚）；只调整已填写余额的钱包，与 addEntry 的预扣口径一致 */
function adjustWalletBalance(walletId, cost, sign) {
	if (!walletId) return;
	const amount = Number(cost);
	if (!Number.isFinite(amount) || amount === 0) return;
	const wallet = (state.wallets || []).find((item) => item.id === walletId);
	if (!wallet) return;
	const current = wallet.balance.amount == null || wallet.balance.amount === "" ? NaN : parseFloat(String(wallet.balance.amount));
	if (!Number.isFinite(current)) return;
	const delta = wallet.balance.currency === "USD" ? amount / getWalletExchangeRate() : amount;
	wallet.balance.amount = (current - sign * delta).toFixed(4);
	wallet.updatedAt = Date.now();
}
/** 回滚一条 Agent 历史对聚合、轮次与钱包余额的贡献（用于同 Run 重采 upsert） */
function rollbackAgentRunEntry(entry) {
	if (!entry) return;
	state.total_tokens -= Number(entry.total_tokens) || 0;
	state.total_cost -= Number(entry.cost) || 0;
	state.input_tokens -= Number(entry.prompt_tokens) || 0;
	state.output_tokens -= Number(entry.completion_tokens) || 0;
	state.cache_hit_tokens -= Number(entry.cache_hit_tokens) || 0;
	state.cache_miss_tokens -= Number(entry.cache_miss_tokens) || 0;
	state.input_cost -= Number(entry.input_cost) || 0;
	state.output_cost -= Number(entry.output_cost) || 0;
	const shares = entry?.raw_usage?.agent?.walletBreakdown;
	if (Array.isArray(shares) && shares.length) for (const share of shares) adjustWalletBalance(share?.walletId ?? null, Number(share?.cost) || 0, -1);
	else adjustWalletBalance(entry.walletId ?? null, Number(entry.cost) || 0, -1);
	if (isDeepSeekOfficialModel(entry.model) && state.rounds > 0) state.rounds -= 1;
}
function applyCostPatch(entry, cost) {
	entry.input_cost = cost.input;
	entry.output_cost = cost.output;
	entry.cost = cost.total;
	entry.priceType = cost.priceType;
	entry.pricingSource = entry.legacyPricingWalletId ? "legacy-match" : cost.source;
}
/** 命中率（%）口径统一，热/冷重算共用 */
function hitRateOf(entry) {
	const hit = Number(entry?.cache_hit_tokens) || 0;
	const miss = Number(entry?.cache_miss_tokens) || 0;
	return hit + miss > 0 ? hit / (hit + miss) * 100 : 0;
}
/** 计价结果与记录现值是否有差异：无差异就不必回写整份冷库 */
function costPatchDiffers(entry, cost) {
	const source = entry?.legacyPricingWalletId ? "legacy-match" : cost.source;
	return (Number(entry?.input_cost) || 0) !== (cost.input || 0) || (Number(entry?.output_cost) || 0) !== (cost.output || 0) || (Number(entry?.cost) || 0) !== (cost.total || 0) || entry?.priceType !== cost.priceType || entry?.pricingSource !== source;
}
function applyTotalDelta(previous, next) {
	state.input_cost += (next.input || 0) - (previous.input || 0);
	state.output_cost += (next.output || 0) - (previous.output || 0);
	state.total_cost += (next.total || 0) - (previous.total || 0);
}
function aggregateHistory(entries) {
	const result = {
		total_tokens: 0,
		total_cost: 0,
		input_tokens: 0,
		output_tokens: 0,
		cache_hit_tokens: 0,
		cache_miss_tokens: 0,
		input_cost: 0,
		output_cost: 0,
		rounds: 0
	};
	for (const entry of entries || []) {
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
function applyAggregate(next) {
	state.total_tokens = next.total_tokens;
	state.total_cost = next.total_cost;
	state.input_tokens = next.input_tokens;
	state.output_tokens = next.output_tokens;
	state.cache_hit_tokens = next.cache_hit_tokens;
	state.cache_miss_tokens = next.cache_miss_tokens;
	state.input_cost = next.input_cost;
	state.output_cost = next.output_cost;
	state.rounds = next.rounds;
}
/**
* 启动重算指纹：只把「会改变历史计价结果」的输入压成短串——扩展版本号、钱包规则与
* 忽略列表、峰谷/额外空闲日/旧自定义价。这些一变，历史金额就必须重算；一变不变，
* 上次数值依然成立。刻意不包含历史条目本身，避免日常只是多了几条记录就整库重算。
*/
var CALC_FINGERPRINT_KEY = "_calcFingerprint";
function fnv1a(hash, text) {
	let h = hash >>> 0;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 16777619) >>> 0;
	}
	return h >>> 0;
}
function safeAppVersion() {
	try {
		return "3.2.8";
	} catch {
		return "";
	}
}
function computeCalcFingerprint() {
	let h = 2166136261;
	h = fnv1a(h, "v1|" + safeAppVersion());
	try {
		h = fnv1a(h, "|w|" + JSON.stringify(state.wallets || []));
		h = fnv1a(h, "|i|" + JSON.stringify(state.walletIgnored || []));
	} catch {
		h = fnv1a(h, "|w!");
	}
	try {
		const s = state.settings || {};
		h = fnv1a(h, "|p|" + JSON.stringify(s.peakHours || null) + "|" + JSON.stringify(s.extraOffDays || null) + "|" + JSON.stringify(s.customModels || null));
	} catch {
		h = fnv1a(h, "|p!");
	}
	return h.toString(36);
}
/** 把当前计价输入写入热设置，供下次启动比对（失败静默，下次启动只会多算一次） */
function refreshCalcFingerprint() {
	try {
		saveHot({ [CALC_FINGERPRINT_KEY]: computeCalcFingerprint() });
	} catch {}
}
async function rebuildAggregates(preloadedCold) {
	const cold = Array.isArray(preloadedCold) ? preloadedCold : await loadHistoryCold();
	const merged = [...state.history || [], ...cold].sort((a, b) => b.timestamp - a.timestamp);
	const keyOf = historyRecordKey;
	const seen = /* @__PURE__ */ new Set();
	const unique = [];
	for (const entry of merged) {
		const key = keyOf(entry);
		if (seen.has(key)) continue;
		seen.add(key);
		unique.push(entry);
	}
	applyAggregate(aggregateHistory(unique));
}
function shouldTrackWalletModel(wallet, model) {
	if (wallet.id !== "wallet:deepseek-official") return true;
	try {
		return !PRICING[normalizeModel(model)];
	} catch {
		return true;
	}
}
function backfillLegacyExactPricing(allHistory) {
	let changed = false;
	const ignored = new Set(state.walletIgnored || []);
	for (const entry of allHistory || []) {
		if (!entry || entry.legacyPricingWalletId) continue;
		const sourceWallet = findWalletForHistory(state.wallets, entry);
		if (!sourceWallet) continue;
		if (calcCost({
			timestamp: entry.timestamp,
			model: entry.model,
			prompt_cache_hit_tokens: entry.cache_hit_tokens || 0,
			prompt_cache_miss_tokens: entry.cache_miss_tokens || 0,
			completion_tokens: entry.completion_tokens || 0
		}, state.settings, sourceWallet).source !== "unpriced") continue;
		const match = findExactPricedModelMatch(state.wallets, String(entry.model || ""), ignored);
		if (!match || match.walletId === sourceWallet.id) continue;
		entry.legacyPricingWalletId = match.walletId;
		entry.legacyPricingModel = match.model;
		const previous = {
			input: Number(entry.input_cost) || 0,
			output: Number(entry.output_cost) || 0,
			total: Number(entry.cost) || 0
		};
		const cost = recalcEntryCost(entry, state.wallets.find((wallet) => wallet.id === match.walletId) || null);
		applyCostPatch(entry, cost);
		applyTotalDelta(previous, cost);
		changed = true;
	}
	return changed;
}
function normalizeSettings(incoming) {
	const def = defaultSettings();
	const src = incoming && typeof incoming === "object" ? incoming : {};
	const merged = { ...def };
	for (const k of Object.keys(def)) if (src[k] !== void 0) merged[k] = src[k];
	merged.webdav = {
		...def.webdav,
		...src.webdav || {}
	};
	merged.pricingSync = {
		...def.pricingSync,
		...src.pricingSync || {}
	};
	if (!isFinite(parseFloat(String(merged.pricingSync.exchangeRate))) || parseFloat(String(merged.pricingSync.exchangeRate)) <= 0) merged.pricingSync.exchangeRate = 7.2;
	if (typeof merged.pricingSync.showSyncedModels !== "boolean") merged.pricingSync.showSyncedModels = false;
	if ("enabled" in merged.pricingSync) delete merged.pricingSync.enabled;
	if (!isFinite(parseFloat(String(merged.pricingSync.syncedMarkVersion)))) merged.pricingSync.syncedMarkVersion = 0;
	if (!Array.isArray(merged.peakHours) || !merged.peakHours.length) merged.peakHours = def.peakHours;
	merged.extraOffDays = Array.isArray(merged.extraOffDays) ? Array.from(new Set(merged.extraOffDays.filter((day) => isValidDayKey(day)))).sort() : def.extraOffDays;
	if (!Array.isArray(merged.customModels)) merged.customModels = def.customModels;
	if (!merged.historyScope) merged.historyScope = def.historyScope;
	if (typeof merged.tokenUnitCompact !== "boolean") merged.tokenUnitCompact = false;
	if (!merged.theme) merged.theme = def.theme;
	if (typeof merged.modelsPricingCollapsed !== "boolean") merged.modelsPricingCollapsed = true;
	if (typeof merged.mobileCompatUi !== "boolean") merged.mobileCompatUi = mobileDeviceHint();
	if (src.peakDot === void 0 && Object.keys(src).length > 0) merged.peakDot = true;
	if (!Array.isArray(merged.overviewFour) || merged.overviewFour.length !== 8 && merged.overviewFour.length !== 4) merged.overviewFour = def.overviewFour;
	if (Array.isArray(merged.overviewFour) && merged.overviewFour.length === 4) merged.overviewFour = [...merged.overviewFour, ...def.overviewFour.slice(4)];
	try {
		const valid = /* @__PURE__ */ new Set([
			"avg_cost",
			"avg_tokens",
			"avg_duration",
			"avg_rate",
			"avg_ttft",
			"avg_input_cost",
			"avg_input_tokens",
			"avg_output_cost",
			"avg_output_tokens",
			"avg_think_time",
			"avg_think_tokens",
			"avg_hit_rate",
			"latest_hit_rate",
			"max_output",
			"max_input",
			"max_total",
			"avg_think_ratio",
			"truncation_rate"
		]);
		if (Array.isArray(merged.overviewFour)) merged.overviewFour = merged.overviewFour.map((k) => valid.has(k) ? k : "avg_cost");
		if (merged.overviewFour.length !== 8) merged.overviewFour = def.overviewFour;
		if (!Array.isArray(merged.statsFour) || merged.statsFour.length !== 4) merged.statsFour = def.statsFour;
		const validStats = /* @__PURE__ */ new Set([
			"avg_cost",
			"avg_tokens",
			"avg_duration",
			"avg_rate",
			"avg_ttft",
			"avg_input_cost",
			"avg_input_tokens",
			"avg_output_cost",
			"avg_output_tokens",
			"avg_think_time",
			"avg_think_tokens",
			"avg_think_ratio",
			"truncation_rate",
			"avg_hit_rate",
			"latest_hit_rate",
			"max_output",
			"max_input",
			"max_total"
		]);
		if (Array.isArray(merged.statsFour)) merged.statsFour = merged.statsFour.map((k) => validStats.has(k) ? k : "avg_cost");
		if (merged.statsFour.length !== 4) merged.statsFour = def.statsFour;
	} catch {}
	return merged;
}
function sanitizeFullRequest(fr) {
	if (!fr || typeof fr !== "object") return fr;
	const keep = {};
	for (const k of [
		"model",
		"stream",
		"temperature",
		"max_tokens",
		"top_p",
		"stream_options",
		"chat_completion_source",
		"endpoint"
	]) if (fr[k] !== void 0) keep[k] = fr[k];
	if (Array.isArray(fr.messages)) keep.messages_length = fr.messages.length;
	else if (typeof fr.messages_length === "number") keep.messages_length = fr.messages_length;
	else if (typeof fr.messages === "number") keep.messages_length = fr.messages;
	return keep;
}
function clampMessage(m) {
	if (!m || typeof m !== "object") return m;
	const c = typeof m.content === "string" ? m.content.length > 600 ? m.content.slice(0, 600) + "…[截断]" : m.content : m.content;
	return {
		...m,
		content: c
	};
}
var RESPONSE_KEEP = 2e5;
function clampResponse(resp) {
	if (resp == null) return null;
	if (typeof resp === "string") return resp.length > RESPONSE_KEEP ? resp.slice(0, RESPONSE_KEEP) + "\n…[响应过长已截断]" : resp;
	try {
		const s = JSON.stringify(resp);
		if (s.length > RESPONSE_KEEP) return s.slice(0, RESPONSE_KEEP) + "\n…[响应过长已截断]";
	} catch {}
	return resp;
}
function pruneDetails() {
	if (!state.history || !state.history.length) return;
	const hs = [...state.history].sort((a, b) => b.timestamp - a.timestamp);
	for (let i = 0; i < hs.length; i++) {
		const e = hs[i];
		if (i >= 5) {
			delete e.messages;
			delete e.fullRequest;
			delete e.fullResponse;
			if (e.detailKey) {
				deleteDetail(e.detailKey).catch(() => {});
				delete e.detailKey;
			}
		} else if (e.fullRequest && typeof e.fullRequest === "object" && Array.isArray(e.fullRequest.messages)) e.fullRequest = sanitizeFullRequest(e.fullRequest);
	}
}
function persist() {
	if (historyEngine !== "v2") pruneDetails();
	let safeLastUsage = state.lastUsage;
	if (safeLastUsage) try {
		const c = { ...safeLastUsage };
		delete c.messages;
		delete c.fullRequest;
		delete c.fullResponse;
		safeLastUsage = c;
	} catch {}
	const payload = {
		history: historyEngine === "v2" ? state.history.slice(0, HOT_MIRROR_KEEP) : state.history,
		total_tokens: state.total_tokens,
		total_cost: state.total_cost,
		input_tokens: state.input_tokens,
		output_tokens: state.output_tokens,
		cache_hit_tokens: state.cache_hit_tokens,
		cache_miss_tokens: state.cache_miss_tokens,
		input_cost: state.input_cost,
		output_cost: state.output_cost,
		rounds: state.rounds,
		startTime: state.startTime,
		settings: state.settings,
		balance: state.balance,
		customBalance: state.customBalance,
		wallets: state.wallets,
		walletIgnored: state.walletIgnored,
		messageCount: state.messageCount,
		lastUsage: safeLastUsage
	};
	if (historyEngine === "v2") {
		payload._historyEngine = "v2";
		payload._historyCount = statsRows.length;
	}
	saveHot(payload);
	emit(DataEvents.UPDATED);
}
function applyHotToState(hot) {
	if (hot) {
		if (hot.history) state.history = hot.history;
		if (hot.total_tokens !== void 0) state.total_tokens = hot.total_tokens;
		if (hot.total_cost !== void 0) state.total_cost = hot.total_cost;
		if (hot.input_tokens !== void 0) state.input_tokens = hot.input_tokens;
		if (hot.output_tokens !== void 0) state.output_tokens = hot.output_tokens;
		if (hot.cache_hit_tokens !== void 0) state.cache_hit_tokens = hot.cache_hit_tokens;
		if (hot.cache_miss_tokens !== void 0) state.cache_miss_tokens = hot.cache_miss_tokens;
		if (hot.input_cost !== void 0) state.input_cost = hot.input_cost;
		if (hot.output_cost !== void 0) state.output_cost = hot.output_cost;
		if (hot.rounds !== void 0) state.rounds = hot.rounds;
		if (hot.startTime !== void 0) state.startTime = hot.startTime;
		if (hot.settings) state.settings = normalizeSettings(hot.settings);
		if (hot.balance) state.balance = hot.balance;
		if (hot.customBalance) state.customBalance = hot.customBalance;
		if (hot.wallets) state.wallets = normalizeWallets(hot.wallets, state.settings, Date.now());
		if (Array.isArray(hot.walletIgnored)) state.walletIgnored = hot.walletIgnored;
		if (hot.messageCount) state.messageCount = hot.messageCount;
		if (hot.lastUsage) state.lastUsage = hot.lastUsage;
	}
}
function migrateSettingsDefaults() {
	if (!state.settings.historyScope) {
		state.settings.historyScope = "all";
		try {
			saveHot({ settings: state.settings });
		} catch {}
	}
	if (!state.settings.overviewWalletId) {
		state.settings.overviewWalletId = DEEPSEEK_WALLET_ID;
		state.settings.overviewWalletManuallySet = false;
		try {
			saveHot({ settings: state.settings });
		} catch {}
	}
	if (state.settings.overviewWalletManuallySet !== true) {
		if (state.settings.overviewWalletId === "all") state.settings.overviewWalletId = DEEPSEEK_WALLET_ID;
		state.settings.overviewWalletManuallySet = true;
		try {
			saveHot({ settings: state.settings });
		} catch {}
	}
	if (!Array.isArray(state.settings.overviewFour) || state.settings.overviewFour.length !== 8 && state.settings.overviewFour.length !== 4) {
		state.settings.overviewFour = [
			"avg_cost",
			"avg_tokens",
			"avg_duration",
			"avg_rate",
			"avg_input_tokens",
			"avg_output_tokens",
			"avg_hit_rate",
			"max_total"
		];
		try {
			saveHot({ settings: state.settings });
		} catch {}
	} else if (state.settings.overviewFour.length === 4) {
		state.settings.overviewFour = [
			...state.settings.overviewFour,
			"avg_input_tokens",
			"avg_output_tokens",
			"avg_hit_rate",
			"max_total"
		];
		try {
			saveHot({ settings: state.settings });
		} catch {}
	}
	if (typeof state.settings.modelsPricingCollapsed !== "boolean") {
		state.settings.modelsPricingCollapsed = true;
		try {
			saveHot({ settings: state.settings });
		} catch {}
	}
	if (typeof state.settings.mobileCompatUi !== "boolean") {
		state.settings.mobileCompatUi = mobileDeviceHint();
		try {
			saveHot({ settings: state.settings });
		} catch {}
	}
	if (!Array.isArray(state.settings.statsFour) || state.settings.statsFour.length !== 4) {
		state.settings.statsFour = [
			"avg_cost",
			"avg_tokens",
			"avg_think_ratio",
			"truncation_rate"
		];
		try {
			saveHot({ settings: state.settings });
		} catch {}
	} else try {
		const validStats = /* @__PURE__ */ new Set([
			"avg_cost",
			"avg_tokens",
			"avg_duration",
			"avg_rate",
			"avg_ttft",
			"avg_input_cost",
			"avg_input_tokens",
			"avg_output_cost",
			"avg_output_tokens",
			"avg_think_time",
			"avg_think_tokens",
			"avg_think_ratio",
			"truncation_rate",
			"avg_hit_rate",
			"latest_hit_rate",
			"max_output",
			"max_input",
			"max_total"
		]);
		if (state.settings.statsFour.some((k) => !validStats.has(k))) {
			state.settings.statsFour = [
				"avg_cost",
				"avg_tokens",
				"avg_think_ratio",
				"truncation_rate"
			];
			try {
				saveHot({ settings: state.settings });
			} catch {}
		}
	} catch {}
	if (!state.settings.pricingSync) {
		state.settings.pricingSync = {
			mode: "add-missing",
			exchangeRate: 7.2,
			useLiveRate: true,
			autoIntervalHours: 0,
			lastSync: null,
			lastRateFetch: null,
			showSyncedModels: false,
			syncedMarkVersion: 0
		};
		try {
			saveHot({ settings: state.settings });
		} catch {}
	} else try {
		const def = {
			enabled: false,
			mode: "add-missing",
			exchangeRate: 7.2,
			useLiveRate: true,
			autoIntervalHours: 0,
			lastSync: null,
			lastRateFetch: null,
			showSyncedModels: false,
			syncedMarkVersion: 0
		};
		const ps = state.settings.pricingSync;
		for (const k of Object.keys(def)) if (ps[k] === void 0) ps[k] = def[k];
		const r = parseFloat(String(ps.exchangeRate));
		if (!isFinite(r) || r <= 0) ps.exchangeRate = 7.2;
		if (typeof ps.showSyncedModels !== "boolean") ps.showSyncedModels = false;
		if (!isFinite(parseFloat(String(ps.syncedMarkVersion)))) ps.syncedMarkVersion = 0;
		try {
			saveHot({ settings: state.settings });
		} catch {}
	} catch {}
}
/** 尝试打开 v2 库；需要迁移时先迁移。返回 false 表示继续用旧存储。 */
async function initHistoryEngine(hot) {
	if (!isHistoryStoreAvailable()) return false;
	try {
		const meta = await getMeta();
		if (meta && Number(meta.schemaVersion) >= 2) {
			applyStatsRows(await getAllStatsRows());
			historyEngine = "v2";
			return true;
		}
		let cold = [];
		try {
			cold = await loadHistoryCold();
		} catch (error) {
			log.error("v2 迁移读取旧冷库失败，保留旧存储", error);
			return false;
		}
		const result = await migrateLegacyToV2(hot?.history || [], cold, { onProgress: (progress) => log.debug("历史迁移进度", progress) });
		applyStatsRows(result.rows);
		historyEngine = "v2";
		try {
			saveHot({
				history: result.entries.slice(0, HOT_MIRROR_KEEP),
				_historyEngine: "v2",
				_historyCount: result.entries.length
			});
		} catch {}
		log.debug(`历史记录已迁移到 v2：${result.entries.length} 条（来源 ${result.sourceCount} 条，去重 ${result.duplicated} 条）`);
		return true;
	} catch (error) {
		log.error("v2 历史库初始化失败，回退旧存储", error);
		historyEngine = "legacy";
		return false;
	}
}
/** v2 全量重算：分块读 records，跑钱包归位/计时清洗/费用重算/同轮去重，再批量写回。 */
async function recalcAllV2(preloaded) {
	const all = Array.isArray(preloaded) ? preloaded : await readAllRecords();
	if (!all.length) {
		applyStatsRows([]);
		applyTotalsFromStats();
		return false;
	}
	let changed = false;
	try {
		if (migrateHistoryWalletLinks(all, new Set(state.walletIgnored || []), Date.now())) changed = true;
	} catch (error) {
		log.error("v2 历史钱包归位失败", error);
	}
	for (const h of all) {
		if (!h.id) {
			h.id = makeHistoryId(h);
			changed = true;
		}
		if (sanitizeHistoryTiming(h)) changed = true;
		if (backfillEstimatedRates([h])) changed = true;
		const wallet = findWalletForHistory(state.wallets, h);
		Number(h.input_cost), Number(h.output_cost), Number(h.cost);
		const c = recalcEntryCost(h, wallet);
		if (costPatchDiffers(h, c)) changed = true;
		applyCostPatch(h, c);
		const rate = hitRateOf(h);
		if (h.cache_hit_rate !== rate) {
			h.cache_hit_rate = rate;
			changed = true;
		}
	}
	const dedup = dropDuplicateTurns(all);
	if (dedup.removed.length) {
		changed = true;
		backupDroppedTurns(dedup.removed);
		const ids = dedup.removed.map((row) => String(row?.id || "")).filter(Boolean);
		try {
			await deleteByIds(ids);
		} catch (error) {
			log.error("v2 去重删除失败", error);
		}
	}
	const kept = dedup.kept;
	for (let offset = 0; offset < kept.length; offset += 500) {
		const chunk = kept.slice(offset, offset + 500);
		await putEntries(chunk, chunk.map(toStatsRow));
	}
	applyStatsRows(await getAllStatsRows());
	applyTotalsFromStats();
	state.history = await getRecentRecords(HOT_MIRROR_KEEP);
	return changed;
}
async function replaceHistoryV2(history) {
	let list = (Array.isArray(history) ? history : []).filter((entry) => entry && typeof entry === "object" && !Array.isArray(entry));
	list = list.map((entry) => {
		const copy = { ...entry };
		for (const key of Object.keys(copy)) if (isUnsafeKey(key)) delete copy[key];
		return copy;
	});
	list.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
	const seen = /* @__PURE__ */ new Set();
	const dedup = [];
	for (const entry of list) {
		const key = historyRecordKey(entry);
		if (seen.has(key)) continue;
		seen.add(key);
		dedup.push(entry);
	}
	const used = /* @__PURE__ */ new Set();
	const entries = dedup.map((entry) => ({
		...entry,
		id: ensureHistoryId(entry, used)
	}));
	await clearAllRecords();
	for (let offset = 0; offset < entries.length; offset += 500) {
		const chunk = entries.slice(offset, offset + 500);
		await putEntries(chunk, chunk.map(toStatsRow));
	}
	applyStatsRows(await getAllStatsRows());
	applyTotalsFromStats();
	state.history = await getRecentRecords(HOT_MIRROR_KEEP);
	if (!entries.length) clearDetailStore().catch(() => {});
}
async function hydrateV2(hot) {
	const storedFingerprint = hot && typeof hot[CALC_FINGERPRINT_KEY] === "string" ? String(hot[CALC_FINGERPRINT_KEY]) : "";
	const identityDone = Number(hot?.[ENDPOINT_IDENTITY_KEY] || 0) >= ENDPOINT_IDENTITY_VERSION;
	if (storedFingerprint !== computeCalcFingerprint() || !identityDone) {
		let all = [];
		try {
			all = await readAllRecords();
		} catch (error) {
			log.error("v2 全量读取失败", error);
		}
		try {
			if (migrateWallets(hot, all)) saveHot({
				wallets: state.wallets,
				walletIgnored: state.walletIgnored
			});
		} catch (error) {
			log.error("v2 钱包迁移失败", error);
		}
		try {
			await recalcAllV2(all.length ? all : void 0);
		} catch (error) {
			log.error("v2 全量重算失败", error);
		}
		try {
			saveHot({
				[CALC_FINGERPRINT_KEY]: computeCalcFingerprint(),
				[ENDPOINT_IDENTITY_KEY]: ENDPOINT_IDENTITY_VERSION
			});
		} catch {}
	} else {
		try {
			if (migrateWallets(hot, [])) saveHot({
				wallets: state.wallets,
				walletIgnored: state.walletIgnored
			});
		} catch (error) {
			log.error("v2 钱包迁移失败", error);
		}
		state.history = await getRecentRecords(HOT_MIRROR_KEEP);
		applyTotalsFromStats();
	}
	trimHotMirror();
	persist();
	emit(DataEvents.UPDATED);
	return repository.snapshot();
}
var repository = {
	snapshot() {
		return {
			saves: {},
			currentSave: null,
			settings: state.settings,
			balance: state.balance,
			customBalance: state.customBalance,
			wallets: state.wallets,
			walletIgnored: state.walletIgnored,
			messageCount: state.messageCount,
			lastUsage: state.lastUsage,
			history: state.history,
			total_tokens: state.total_tokens,
			total_cost: state.total_cost
		};
	},
	getAggregated() {
		return getSelectedSave();
	},
	getHistoryByRange(range) {
		const s = getSelectedSave();
		if (!s?.history) return [];
		const toDay = (ts) => {
			const d = new Date(ts);
			const pad = (n) => String(n).padStart(2, "0");
			return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
		};
		return s.history.filter((h) => {
			const k = toDay(h.timestamp);
			return k >= range.start && k <= range.end;
		});
	},
	async getColdHistory() {
		return loadHistoryCold();
	},
	/**
	* 按时间戳取单条记录（热区优先，没有再查冷库）。
	* 详情抽屉用它回退展示旧摘要：列表模板里只放得下稀疏字段，完整原文在详情库里，需要先找到 detailKey。
	*/
	async getHistoryEntry(timestamp) {
		const ts = Number(timestamp);
		if (!Number.isFinite(ts)) return null;
		if (historyEngine === "v2") try {
			const rows = await getRecordsByTimestamp(ts);
			if (rows.length) return rows[0];
		} catch (error) {
			log.error("v2 单条历史读取失败", error);
		}
		const hot = (state.history || []).find((entry) => Number(entry?.timestamp) === ts);
		if (hot) return hot;
		try {
			return (await loadHistoryCold() || []).find((entry) => Number(entry?.timestamp) === ts) || null;
		} catch (error) {
			notifyColdReadFailure(error);
			return null;
		}
	},
	async getAllHistory() {
		if (historyEngine === "v2") return await readAllRecords();
		try {
			return await getAllHistory();
		} catch (error) {
			notifyColdReadFailure(error);
			throw error;
		}
	},
	/**
	* v2 的全量轻量投影已在内存，同步取一份副本；概览切页可直接一次画全量，
	* 不必先画 200 条热镜像、等异步返回后再整页重画。legacy 返回 null，沿用异步读取。
	*/
	peekAllHistoryLite() {
		return historyEngine === "v2" ? statsRows.slice() : null;
	},
	/** 轻量全量（统计/列表/预测用），不含 messages/fullRequest/fullResponse/raw_usage */
	async getAllHistoryLite() {
		if (historyEngine === "v2") return statsRows.slice();
		return await this.getAllHistory();
	},
	async getHistoryCount() {
		if (historyEngine === "v2") return statsRows.length;
		return (await this.getAllHistory()).length;
	},
	/** 统一分页查询：filter 与历史页筛选同口径，sort 默认按时间倒序 */
	async queryHistory(filter = {}, options = {}) {
		const sorted = sortStatsRows(filterStatsRows(historyEngine === "v2" ? statsRows : await this.getAllHistory(), filter || {}), options.sort || "timestamp", options.desc !== false);
		const page = Math.max(1, Math.floor(Number(options.page) || 1));
		const pageSize = Math.max(1, Math.min(500, Math.floor(Number(options.pageSize) || 30)));
		const start = (page - 1) * pageSize;
		return {
			rows: sorted.slice(start, start + pageSize),
			total: sorted.length,
			page,
			pageSize
		};
	},
	async getFacets(kind) {
		return facetValues(historyEngine === "v2" ? statsRows : await this.getAllHistory(), kind);
	},
	async deleteHistoryByFilter(filter = {}) {
		const start = filter.start && isValidDayKey(filter.start) ? filter.start : "";
		const end = filter.end && isValidDayKey(filter.end) ? filter.end : "";
		const model = String(filter.model || "").trim();
		const chat = String(filter.chat || "").trim();
		if (historyEngine === "v2") {
			const ids = filterStatsRows(statsRows, {
				start: start || void 0,
				end: end || void 0,
				model: model || void 0,
				chat: chat || void 0
			}).map((row) => String(row.id || "")).filter(Boolean);
			if (!ids.length) return 0;
			if (ids.length === statsRows.length) {
				await clearAllRecords();
				removeStatsIds(ids);
				applyTotalsFromStats();
				state.history = [];
				clearDetailStore().catch(() => {});
				persist();
				emit(DataEvents.UPDATED);
				return ids.length;
			}
			try {
				const records = await getRecordsByIds(ids);
				for (const record of records) if (record.detailKey) deleteDetail(record.detailKey).catch(() => {});
			} catch {}
			await deleteByIds(ids);
			removeStatsIds(ids);
			applyTotalsFromStats();
			state.history = await getRecentRecords(HOT_MIRROR_KEEP);
			persist();
			emit(DataEvents.UPDATED);
			return ids.length;
		}
		const all = await getAllHistory();
		const remains = (all || []).filter((entry) => {
			if (!entry) return false;
			if (start || end) {
				const day = localDay$1(entry.timestamp);
				if (start && day < start) return true;
				if (end && day > end) return true;
			}
			if (model && String(entry.model || "") !== model) return true;
			if (chat) {
				const chatId = String(entry.chatId || "");
				const chatName = String(entry.chatName || "");
				if (chatId !== chat && chatName !== chat) return true;
			}
			return false;
		});
		const removed = Math.max(0, (all || []).length - remains.length);
		if (!removed) return 0;
		for (const entry of all || []) {
			if (remains.indexOf(entry) !== -1) continue;
			const key = entry?.detailKey;
			if (key) deleteDetail(key).catch(() => {});
		}
		await this.replaceAll({ history: remains }, { clearCold: true });
		await this.recalcAll();
		await rebuildAggregates();
		persist();
		emit(DataEvents.UPDATED);
		return removed;
	},
	getWallets() {
		return state.wallets || [];
	},
	getWallet(walletId) {
		return (state.wallets || []).find((wallet) => wallet.id === walletId) || null;
	},
	getIgnoredWalletIds() {
		return [...state.walletIgnored || []];
	},
	replaceWallets(next, ignored) {
		state.wallets = ensureDeepSeekWallet(normalizeWallets(next, state.settings, Date.now()), state.settings, Date.now());
		if (ignored !== void 0) state.walletIgnored = Array.from(new Set(ignored.map((id) => String(id || "").trim()).filter((id) => id && id !== "wallet:deepseek-official")));
		persist();
		emit(DataEvents.SETTINGS_CHANGED);
	},
	updateWallet(walletId, updater) {
		const wallet = (state.wallets || []).find((item) => item.id === walletId);
		if (!wallet) return null;
		updater(wallet);
		wallet.updatedAt = Date.now();
		persist();
		emit(DataEvents.SETTINGS_CHANGED);
		return wallet;
	},
	/** 收起所有已展开的钱包（离开钱包页时调用），一次落盘 */
	collapseAllWallets() {
		let changed = false;
		for (const wallet of state.wallets || []) if (wallet.collapsed !== true) {
			wallet.collapsed = true;
			wallet.updatedAt = Date.now();
			changed = true;
		}
		if (changed) {
			persist();
			emit(DataEvents.SETTINGS_CHANGED);
		}
		return changed;
	},
	setWalletIgnored(walletId, ignored) {
		if (!walletId || walletId === "wallet:deepseek-official") return false;
		if (ignored) {
			if (!state.walletIgnored.includes(walletId)) state.walletIgnored.push(walletId);
		} else state.walletIgnored = state.walletIgnored.filter((id) => id !== walletId);
		persist();
		emit(DataEvents.SETTINGS_CHANGED);
		return true;
	},
	setWalletBalance(walletId, amount, currency = "CNY", calibrated = false) {
		return this.updateWallet(walletId, (wallet) => {
			wallet.balance.amount = amount == null || String(amount).trim() === "" ? null : String(amount);
			wallet.balance.currency = currency === "USD" ? "USD" : "CNY";
			wallet.balance.mode = calibrated ? "auto" : "manual";
			if (calibrated) wallet.balance.lastCalibrated = Date.now();
		});
	},
	recalcEntryWallet(entry) {
		return findWalletForHistory(state.wallets, entry);
	},
	addEntry(usage, model, messages, startTime, fullRequest, fullResponse, ttft = 0, thinkTime = 0, finishReason = null, connection = null, requestId = null, streamed = null, meta = null) {
		messages = messages || [];
		if (!model) try {
			model = globalThis.SillyTavern?.getContext?.().model || "deepseek-v4-flash";
		} catch {
			model = "deepseek-v4-flash";
		}
		const rawModel = String(model);
		model = normalizeModel(rawModel);
		log.debug("addEntry 收到", {
			model,
			hasMessages: !!messages?.length
		});
		if (!usage || typeof usage !== "object" || Array.isArray(usage)) {
			log.debug("addEntry 跳过：usage 非对象 model=" + model);
			return null;
		}
		if (!(typeof usage.prompt_tokens === "number" || typeof usage.completion_tokens === "number" || typeof usage.total_tokens === "number" || typeof usage.input_tokens === "number" || typeof usage.output_tokens === "number" || typeof usage.prompt_cache_hit_tokens === "number" || usage.prompt_tokens_details && typeof usage.prompt_tokens_details.cached_tokens === "number")) {
			log.debug("addEntry 跳过：无 token 字段 model=" + model);
			return null;
		}
		let hit = usage.prompt_cache_hit_tokens || 0;
		if (!hit && usage.prompt_tokens_details?.cached_tokens) hit = usage.prompt_tokens_details.cached_tokens;
		let miss = usage.prompt_cache_miss_tokens;
		if (miss === void 0 || miss === null) {
			miss = (usage.prompt_tokens || usage.input_tokens || 0) - hit;
			if (miss < 0) miss = 0;
		}
		const comp = usage.completion_tokens || usage.output_tokens || 0;
		const total = usage.total_tokens || hit + miss + comp;
		if (hit === 0 && miss === 0 && comp === 0 && total === 0) {
			log.debug("addEntry 跳过：全 0 token model=" + model);
			return null;
		}
		log.debug("addEntry 解析", {
			model,
			hit,
			miss,
			comp,
			total
		});
		const fr = finishReason ?? usage?.__finish_reason ?? usage?.finish_reason ?? null;
		const nowTs = Date.now();
		let wallet = null;
		try {
			wallet = ensureWalletForConnection(state.wallets, new Set(state.walletIgnored || []), connection, nowTs).wallet;
			if (wallet) {
				if (shouldTrackWalletModel(wallet, model)) {
					const modelObservation = observeModel(wallet, model, nowTs);
					if (modelObservation.changed) wallet.updatedAt = nowTs;
					if (modelObservation.model?.source === "discovered" && modelObservation.model.price.priceConfigured !== true) try {
						import("./pricing-sync-DtqXvgov.js").then((n) => n.o).then((module) => module.syncPricingFromModelsDev({ silent: true })).then(() => this.recalcWallet(wallet.id)).catch(() => {});
					} catch {}
				}
				wallet.lastUsedAt = nowTs;
			}
		} catch {}
		if (wallet && connection && wallet.endpointId && connection.endpointId && wallet.endpointId !== connection.endpointId) connection = {
			...connection,
			endpointId: wallet.endpointId,
			endpointLabel: wallet.endpointLabel || connection.endpointLabel
		};
		try {
			const now = Date.now();
			const fp = turnFingerprint({
				requestId,
				model,
				startTime,
				connection,
				now
			});
			const digest = messageDigest(messages);
			const contentFp = total > 0 && digest ? usageFingerprint(model, total, hit, miss, comp, connection, null) + "|" + digest : "";
			const lastFpTime = recentUsageFingerprints.get(fp);
			const lastContentTime = contentFp ? recentContentFingerprints.get(contentFp) : 0;
			const dupByTurn = !!lastFpTime && now - lastFpTime < TURN_DEDUPE_WINDOW_MS;
			const dupByContent = !dupByTurn && !!lastContentTime && now - lastContentTime < CONTENT_DEDUPE_WINDOW_MS;
			if (dupByTurn || dupByContent) {
				try {
					const head = dupByTurn && requestId ? state.history.find((entry) => entry.requestId === requestId) || state.history[0] : state.history.find((entry) => now - (Number(entry.timestamp) || 0) < CONTENT_DEDUPE_WINDOW_MS && Number(entry.total_tokens) === total && Number(entry.prompt_tokens) === hit + miss && Number(entry.completion_tokens) === comp) || null;
					if (head) {
						let changed = false;
						const headEstimated = String(head.usageSource || "") === "estimated";
						const incomingEstimated = String(meta?.usageSource || "") === "estimated";
						if (headEstimated && !incomingEstimated) changed = replaceEstimatedEntry(head, {
							hit,
							miss,
							comp,
							total,
							usage,
							fr,
							connection,
							wallet,
							model
						}) || changed;
						if (backfillEntryDuration(head, startTime, now)) changed = true;
						if (fullResponse && !head.fullResponse) {
							head.fullResponse = clampResponse(fullResponse);
							changed = true;
						}
						if (fr && !head.finishReason) {
							head.finishReason = fr;
							head.isTruncated = isTruncatedFinish(fr);
							changed = true;
						}
						const estThink = usage?.completion_tokens_details?.reasoning_tokens || usage?.__think_tokens_est || 0;
						if (estThink && !head.thinkTokens) {
							head.thinkTokens = estThink;
							changed = true;
						}
						const recalcHeadRate = () => applyRateTo(head, resolveTokenRate({
							duration: Number(head.duration) || 0,
							ttft: normalizeTtft(Number(head.duration) || 0, head.ttft),
							completionTokens: Number(head.completion_tokens) || 0,
							streamed: head.streamed ?? null
						}));
						if (ttft && !head.ttft) {
							if (streamed === false) {
								head.ttft = 0;
								head.streamed = false;
							} else {
								head.ttft = normalizeTtft(Number(head.duration) || 0, ttft);
								if (head.ttft > 0 && streamed != null) head.streamed = streamed;
							}
							recalcHeadRate();
							changed = true;
						} else if (streamed === false && !head.streamed) {
							head.ttft = 0;
							head.streamed = false;
							recalcHeadRate();
							changed = true;
						}
						if (thinkTime && !head.thinkTime) {
							head.thinkTime = thinkTime;
							changed = true;
						}
						if (connection) {
							for (const key of [
								"sourceType",
								"endpointId",
								"endpointLabel",
								"credentialId",
								"credentialLabel"
							]) if (!head[key] && connection[key]) {
								head[key] = connection[key];
								changed = true;
							}
						}
						if (wallet && !head.walletId) {
							head.walletId = wallet.id;
							changed = true;
						}
						if (changed) {
							if (state.lastUsage?.timestamp === head.timestamp) {
								if (head.fullResponse) state.lastUsage.fullResponse = head.fullResponse;
								if (head.finishReason) {
									state.lastUsage.finishReason = head.finishReason;
									state.lastUsage.isTruncated = head.isTruncated;
								}
								if (head.duration) state.lastUsage.duration = head.duration;
								if (head.ttft || head.tokenRate) {
									state.lastUsage.ttft = head.ttft || 0;
									state.lastUsage.tokenRate = head.tokenRate;
									state.lastUsage.rateEstimated = head.rateEstimated ?? null;
								}
								if (head.thinkTime) state.lastUsage.thinkTime = head.thinkTime;
								if (head.thinkTokens) state.lastUsage.thinkTokens = head.thinkTokens;
								if (head.sourceType) state.lastUsage.sourceType = head.sourceType;
								if (head.endpointId) state.lastUsage.endpointId = head.endpointId;
								if (head.endpointLabel) state.lastUsage.endpointLabel = head.endpointLabel;
								if (head.credentialId) state.lastUsage.credentialId = head.credentialId;
								if (head.credentialLabel) state.lastUsage.credentialLabel = head.credentialLabel;
							}
							if (!head.id) head.id = makeHistoryId(head);
							syncEntryToStore(head);
							persist();
						}
					}
				} catch {}
				log.debug("addEntry 去重跳过", {
					fp,
					by: dupByTurn ? "turn" : "content"
				});
				return null;
			}
			recentUsageFingerprints.set(fp, now);
			if (contentFp) recentContentFingerprints.set(contentFp, now);
			for (const [key, timestamp] of recentUsageFingerprints) if (now - timestamp > TURN_FINGERPRINT_TTL_MS) recentUsageFingerprints.delete(key);
			for (const [key, timestamp] of recentContentFingerprints) if (now - timestamp > TURN_FINGERPRINT_TTL_MS) recentContentFingerprints.delete(key);
		} catch {}
		const lu = {
			timestamp: Date.now(),
			model,
			rawModel: rawModel !== model ? rawModel : null,
			prompt_tokens: hit + miss,
			prompt_cache_hit_tokens: hit,
			prompt_cache_miss_tokens: miss,
			completion_tokens: comp,
			total_tokens: total
		};
		const duration = startTime ? Date.now() - startTime : 0;
		const thinkTokens = usage.completion_tokens_details?.reasoning_tokens || usage?.__think_tokens_est || 0;
		lu.duration = duration;
		const nonStreamed = streamed === false;
		lu.streamed = streamed;
		const effectiveTtft = nonStreamed ? 0 : normalizeTtft(duration, ttft || 0);
		const rate = resolveTokenRate({
			duration,
			ttft: effectiveTtft,
			completionTokens: comp,
			streamed
		});
		lu.tokenRate = rate.rate;
		if (rate.estimated) lu.rateEstimated = rate.estimated;
		lu.ttft = effectiveTtft;
		lu.thinkTime = thinkTime || 0;
		lu.thinkTokens = thinkTokens;
		const userStopped = String(meta?.interrupted || "") === "user";
		lu.finishReason = fr;
		lu.isTruncated = !userStopped && isTruncatedFinish(fr);
		lu.messages = (messages || []).map(clampMessage);
		const c = calcCost({
			timestamp: lu.timestamp,
			model,
			prompt_cache_hit_tokens: hit,
			prompt_cache_miss_tokens: miss,
			completion_tokens: comp
		}, state.settings, wallet);
		lu.cost = c.total;
		lu.input_cost = c.input;
		lu.output_cost = c.output;
		lu.priceType = c.priceType;
		lu.walletId = wallet?.id ?? null;
		lu.pricingSource = c.source;
		const safeResponse = clampResponse(fullResponse);
		lu.raw_usage = usage;
		lu.fullRequest = fullRequest;
		lu.fullResponse = safeResponse;
		const chatId = getCurrentChatId();
		const chatName = getCurrentChatName();
		lu.chatId = chatId;
		lu.chatName = chatName;
		lu.requestId = requestId;
		lu.detailKey = requestId ? String(requestId) : null;
		if (connection) {
			lu.sourceType = connection.sourceType;
			lu.endpointId = connection.endpointId;
			lu.endpointLabel = connection.endpointLabel;
			lu.credentialId = connection.credentialId;
			lu.credentialLabel = connection.credentialLabel;
		}
		applyEntryMeta(lu, meta);
		state.lastUsage = lu;
		const fr2 = fr;
		const entry = {
			timestamp: lu.timestamp,
			model,
			rawModel: rawModel !== model ? rawModel : null,
			prompt_tokens: hit + miss,
			cache_hit_tokens: hit,
			cache_miss_tokens: miss,
			requestId,
			detailKey: requestId ? String(requestId) : null,
			completion_tokens: comp,
			total_tokens: total,
			input_cost: lu.input_cost,
			output_cost: lu.output_cost,
			cost: lu.cost,
			cache_hit_rate: hit + miss > 0 ? hit / (hit + miss) * 100 : 0,
			priceType: lu.priceType,
			raw_usage: usage,
			messages: (messages || []).map(clampMessage),
			duration,
			ttft: lu.ttft,
			thinkTime,
			thinkTokens,
			tokenRate: lu.tokenRate,
			rateEstimated: lu.rateEstimated ?? null,
			fullRequest,
			fullResponse: safeResponse,
			finishReason: fr2,
			isTruncated: !userStopped && isTruncatedFinish(fr2),
			streamed,
			chatId,
			chatName,
			sourceType: connection?.sourceType ?? null,
			endpointId: connection?.endpointId ?? null,
			endpointLabel: connection?.endpointLabel ?? null,
			credentialId: connection?.credentialId ?? null,
			credentialLabel: connection?.credentialLabel ?? null,
			walletId: wallet?.id ?? null,
			pricingSource: c.source
		};
		applyEntryMeta(entry, meta);
		log.debug("addEntry 即将写入", {
			model: entry.model,
			total: entry.total_tokens,
			usageSource: entry.usageSource || "upstream"
		});
		entry.id = makeHistoryId(entry);
		insertByTimestampDesc(state.history, entry);
		state.total_tokens += total;
		state.total_cost += lu.cost;
		state.input_tokens += hit + miss;
		state.output_tokens += comp;
		state.cache_hit_tokens += hit;
		state.cache_miss_tokens += miss;
		state.input_cost += lu.input_cost;
		state.output_cost += lu.output_cost;
		if (isDeepSeekOfficialModel(model)) state.rounds += 1;
		try {
			if (wallet) {
				const current = wallet.balance.amount == null || wallet.balance.amount === "" ? NaN : parseFloat(String(wallet.balance.amount));
				if (Number.isFinite(current)) {
					const cost = wallet.balance.currency === "USD" ? lu.cost / getWalletExchangeRate() : lu.cost;
					wallet.balance.amount = (current - cost).toFixed(4);
					wallet.updatedAt = Date.now();
				}
			} else if (state.customBalance != null && String(state.customBalance).trim() !== "") {
				const cur = parseFloat(String(state.customBalance));
				if (!isNaN(cur)) state.customBalance = (cur - lu.cost).toFixed(4);
			} else if (state.balance && state.balance.balance != null && String(state.balance.balance).trim() !== "") {
				const cur = parseFloat(String(state.balance.balance));
				if (!isNaN(cur)) {
					state.balance.balance = (cur - lu.cost).toFixed(4);
					state.balance.timestamp = Date.now();
				}
			}
		} catch {}
		if (historyEngine === "v2") {
			trimHotMirror();
			syncEntryToStore(entry);
		} else if (state.history.length > 2e3) {
			const overflow = state.history.slice(MAX_HISTORY);
			appendHistoryCold(overflow).catch(notifyStorageFailure);
			state.history = state.history.slice(0, MAX_HISTORY);
		}
		state.startTime = state.startTime || Date.now();
		persist();
		emit(DataEvents.HISTORY_ADDED, entry);
		return entry;
	},
	/**
	* Agent 模式写入：一次 Run = 一条历史，按 agentRunId 幂等 upsert（不追加）。
	* 终态才调用；重复调用会先回滚旧条目贡献再写入新值。
	* 与 addEntry 完全独立，常规对话链路不受影响。
	*/
	async addAgentRunEntry(input) {
		if (!input || typeof input !== "object") return null;
		const runId = String(input.agentRunId || "").trim();
		if (!runId) return null;
		const hit = Number(input.hit) || 0;
		const miss = Number(input.miss) || 0;
		const comp = Number(input.comp) || 0;
		const total = Number(input.total) || hit + miss + comp;
		if (hit + miss + comp <= 0) {
			log.debug("addAgentRunEntry 跳过：全 0 token " + runId);
			return null;
		}
		const shares = Array.isArray(input.walletShares) && input.walletShares.length ? input.walletShares : [{
			walletId: input.walletId ?? null,
			timestamp: input.timestamp,
			model: input.model,
			hit,
			miss,
			comp,
			total,
			cost: Number(input.cost) || 0,
			inputCost: Number(input.inputCost) || 0,
			outputCost: Number(input.outputCost) || 0,
			priceType: input.priceType,
			pricingSource: input.pricingSource
		}];
		if (historyEngine === "v2") {
			let existingRecord = null;
			try {
				existingRecord = (await getRecordsByAgentRunId(runId))[0] || null;
			} catch (error) {
				log.warn("Agent Run 旧记录读取失败，继续按新记录写入", error);
			}
			if (existingRecord) {
				rollbackAgentRunEntry(existingRecord);
				try {
					await deleteByIds([String(existingRecord.id)]);
				} catch {}
				removeStatsIds([String(existingRecord.id)]);
			}
		} else {
			let existing = (state.history || []).findIndex((entry) => entry && entry.agentRunId === runId);
			if (existing >= 0) {
				rollbackAgentRunEntry(state.history[existing]);
				state.history.splice(existing, 1);
			} else try {
				const cold = await loadHistoryCold();
				const coldIndex = cold.findIndex((entry) => entry && entry.agentRunId === runId);
				if (coldIndex >= 0) {
					rollbackAgentRunEntry(cold[coldIndex]);
					cold.splice(coldIndex, 1);
					await saveHistoryCold(cold);
				}
			} catch {}
		}
		const connection = input.connection;
		const now = Date.now();
		const entry = {
			timestamp: Number(input.timestamp) || now,
			model: normalizeModel(String(input.model || "unknown")),
			requestId: "agent:" + runId,
			prompt_tokens: hit + miss,
			cache_hit_tokens: hit,
			cache_miss_tokens: miss,
			completion_tokens: comp,
			total_tokens: total,
			input_cost: Number(input.inputCost) || 0,
			output_cost: Number(input.outputCost) || 0,
			cost: Number(input.cost) || 0,
			cache_hit_rate: hit + miss > 0 ? hit / (hit + miss) * 100 : 0,
			priceType: input.priceType || "old",
			raw_usage: {
				prompt_tokens: hit + miss,
				cache_hit_tokens: hit,
				cache_miss_tokens: miss,
				completion_tokens: comp,
				total_tokens: total,
				agent: {
					version: 1,
					runId,
					status: input.status,
					profileId: input.profileId ?? null,
					modelTurns: Number(input.modelTurns) || 0,
					invocationCount: Number(input.invocationCount) || 1,
					stableChatId: input.stableChatId ?? null,
					messageIndex: input.messageIndex ?? null,
					generationType: input.generationType ?? null,
					committed: !!input.committed,
					partial: !!input.partial,
					wallClockMs: Number(input.wallClockMs) || 0,
					turns: (input.turns || []).map((turn) => ({
						round: turn.round,
						invocationId: turn.invocationId,
						model: turn.model,
						source: turn.source ?? null,
						providerFormat: turn.providerFormat ?? null,
						usage: turn.rawUsage ?? null,
						durationMs: turn.durationMs,
						timestamp: turn.timestamp,
						cost: turn.cost
					})),
					walletBreakdown: shares.map((share) => ({
						walletId: share.walletId ?? null,
						timestamp: share.timestamp,
						model: share.model,
						hit: share.hit,
						miss: share.miss,
						comp: share.comp,
						total: share.total,
						cost: share.cost,
						inputCost: share.inputCost,
						outputCost: share.outputCost,
						priceType: share.priceType,
						pricingSource: share.pricingSource
					}))
				}
			},
			messages: [],
			duration: Number(input.duration) || 0,
			ttft: 0,
			thinkTime: 0,
			thinkTokens: Number(input.thinkTokens) || 0,
			tokenRate: 0,
			fullRequest: input.fullRequest ?? null,
			fullResponse: null,
			finishReason: null,
			isTruncated: false,
			streamed: null,
			chatId: input.chatId ?? getCurrentChatId(),
			chatName: input.chatName ?? getCurrentChatName(),
			sourceType: connection?.sourceType ?? null,
			endpointId: connection?.endpointId ?? null,
			endpointLabel: connection?.endpointLabel ?? null,
			credentialId: connection?.credentialId ?? null,
			credentialLabel: connection?.credentialLabel ?? null,
			walletId: input.walletId ?? shares[0]?.walletId ?? null,
			pricingSource: input.pricingSource || "unpriced",
			origin: "agent",
			agentRunId: runId,
			agentProfileId: input.profileId ?? null,
			agentStatus: input.status ?? null,
			agentModelTurns: Number(input.modelTurns) || 0,
			agentInvocationCount: Number(input.invocationCount) || 1,
			agentStableChatId: input.stableChatId ?? null,
			agentMessageIndex: input.messageIndex ?? null,
			agentGenerationType: input.generationType ?? null,
			agentCommitted: !!input.committed,
			agentPartial: !!input.partial,
			agentTimingSource: "events"
		};
		insertByTimestampDesc(state.history, entry);
		state.total_tokens += total;
		state.total_cost += entry.cost;
		state.input_tokens += hit + miss;
		state.output_tokens += comp;
		state.cache_hit_tokens += hit;
		state.cache_miss_tokens += miss;
		state.input_cost += entry.input_cost;
		state.output_cost += entry.output_cost;
		if (isDeepSeekOfficialModel(entry.model)) state.rounds += 1;
		for (const share of shares) adjustWalletBalance(share?.walletId ?? null, Number(share?.cost) || 0, 1);
		entry.id = makeHistoryId(entry);
		if (historyEngine === "v2") {
			trimHotMirror();
			syncEntryToStore(entry);
			applyTotalsFromStats();
		} else if (state.history.length > 2e3) {
			const overflow = state.history.slice(MAX_HISTORY);
			appendHistoryCold(overflow).catch(notifyStorageFailure);
			state.history = state.history.slice(0, MAX_HISTORY);
		}
		state.startTime = state.startTime || Date.now();
		persist();
		emit(DataEvents.HISTORY_ADDED, entry);
		return entry;
	},
	async recalcAll(preloadedCold) {
		if (historyEngine === "v2") {
			const changed = await recalcAllV2();
			state.history = await getRecentRecords(HOT_MIRROR_KEEP);
			persist();
			if (changed) emit(DataEvents.UPDATED);
			return changed;
		}
		let changed = false;
		for (const h of state.history || []) {
			const wallet = findWalletForHistory(state.wallets, h);
			const previous = {
				input: Number(h.input_cost) || 0,
				output: Number(h.output_cost) || 0,
				total: Number(h.cost) || 0
			};
			const c = recalcEntryCost(h, wallet);
			if (costPatchDiffers(h, c)) changed = true;
			applyCostPatch(h, c);
			applyTotalDelta(previous, c);
			const rate = hitRateOf(h);
			if (h.cache_hit_rate !== rate) {
				h.cache_hit_rate = rate;
				changed = true;
			}
		}
		const providedCold = Array.isArray(preloadedCold);
		try {
			const cold = providedCold ? preloadedCold : await loadHistoryCold();
			let coldChanged = false;
			for (const h of cold) {
				const wallet = findWalletForHistory(state.wallets, h);
				const previous = {
					input: Number(h.input_cost) || 0,
					output: Number(h.output_cost) || 0,
					total: Number(h.cost) || 0
				};
				const c = recalcEntryCost(h, wallet);
				if (costPatchDiffers(h, c)) coldChanged = true;
				applyCostPatch(h, c);
				applyTotalDelta(previous, c);
				const rate = hitRateOf(h);
				if (h.cache_hit_rate !== rate) {
					h.cache_hit_rate = rate;
					coldChanged = true;
				}
			}
			if (coldChanged) {
				changed = true;
				if (!providedCold) await saveHistoryCold(cold);
			}
		} catch (error) {
			log.error("冷历史重算失败", error);
		}
		persist();
		if (!providedCold) refreshCalcFingerprint();
		return changed;
	},
	async rebuildAggregates() {
		if (historyEngine === "v2") {
			applyTotalsFromStats();
			persist();
			return;
		}
		await rebuildAggregates();
		persist();
	},
	async recalcWallet(walletId) {
		if (historyEngine === "v2") {
			const wallet = state.wallets.find((item) => item.id === walletId) || null;
			if (!wallet) return 0;
			const all = await readAllRecords();
			const dirty = [];
			for (const h of all) {
				const sourceWallet = findWalletForHistory(state.wallets, h);
				if (sourceWallet?.id !== wallet.id && h.legacyPricingWalletId !== wallet.id) continue;
				applyCostPatch(h, recalcEntryCost(h, sourceWallet || wallet));
				h.cache_hit_rate = (h.cache_hit_tokens || 0) + (h.cache_miss_tokens || 0) > 0 ? (h.cache_hit_tokens || 0) / ((h.cache_hit_tokens || 0) + (h.cache_miss_tokens || 0)) * 100 : 0;
				dirty.push(h);
			}
			for (let offset = 0; offset < dirty.length; offset += 500) {
				const chunk = dirty.slice(offset, offset + 500);
				await putEntries(chunk, chunk.map(toStatsRow));
			}
			applyStatsRows(await getAllStatsRows());
			applyTotalsFromStats();
			state.history = await getRecentRecords(HOT_MIRROR_KEEP);
			persist();
			if (dirty.length) emit(DataEvents.UPDATED);
			return dirty.length;
		}
		const wallet = state.wallets.find((item) => item.id === walletId) || null;
		if (!wallet) return 0;
		let changed = 0;
		for (const h of state.history || []) {
			const sourceWallet = findWalletForHistory(state.wallets, h);
			if (sourceWallet?.id !== wallet.id && h.legacyPricingWalletId !== wallet.id) continue;
			const previous = {
				input: Number(h.input_cost) || 0,
				output: Number(h.output_cost) || 0,
				total: Number(h.cost) || 0
			};
			const c = recalcEntryCost(h, sourceWallet || wallet);
			applyCostPatch(h, c);
			applyTotalDelta(previous, c);
			h.cache_hit_rate = (h.cache_hit_tokens || 0) + (h.cache_miss_tokens || 0) > 0 ? (h.cache_hit_tokens || 0) / ((h.cache_hit_tokens || 0) + (h.cache_miss_tokens || 0)) * 100 : 0;
			changed++;
		}
		try {
			const cold = await loadHistoryCold();
			let coldChanged = false;
			for (const h of cold) {
				const sourceWallet = findWalletForHistory(state.wallets, h);
				if (sourceWallet?.id !== wallet.id && h.legacyPricingWalletId !== wallet.id) continue;
				const previous = {
					input: Number(h.input_cost) || 0,
					output: Number(h.output_cost) || 0,
					total: Number(h.cost) || 0
				};
				const c = recalcEntryCost(h, sourceWallet || wallet);
				applyCostPatch(h, c);
				applyTotalDelta(previous, c);
				coldChanged = true;
				changed++;
			}
			if (coldChanged) await saveHistoryCold(cold);
		} catch {}
		persist();
		if (changed > 0) emit(DataEvents.UPDATED);
		return changed;
	},
	async replaceAll(next, options = {}) {
		if (next.history !== void 0) {
			if (historyEngine === "v2") await replaceHistoryV2(next.history);
			else {
				let h = next.history;
				h = h.map((e) => {
					if (!e || typeof e !== "object") return e;
					for (const k of Object.keys(e)) if (isUnsafeKey(k)) delete e[k];
					return e;
				});
				if (h.length > 2e3) {
					const overflow = h.slice(MAX_HISTORY);
					if (options.clearCold) await saveHistoryCold(overflow);
					else await appendHistoryCold(overflow);
					state.history = h.slice(0, MAX_HISTORY);
				} else {
					if (options.clearCold) await clearHistoryCold();
					state.history = h;
				}
				if (!h.length) clearDetailStore().catch(() => {});
			}
		} else if (options.clearCold) await clearHistoryCold();
		if (next.total_tokens !== void 0) state.total_tokens = next.total_tokens;
		if (next.total_cost !== void 0) state.total_cost = next.total_cost;
		if (next.input_tokens !== void 0) state.input_tokens = next.input_tokens;
		if (next.output_tokens !== void 0) state.output_tokens = next.output_tokens;
		if (next.cache_hit_tokens !== void 0) state.cache_hit_tokens = next.cache_hit_tokens;
		if (next.cache_miss_tokens !== void 0) state.cache_miss_tokens = next.cache_miss_tokens;
		if (next.input_cost !== void 0) state.input_cost = next.input_cost;
		if (next.output_cost !== void 0) state.output_cost = next.output_cost;
		if (next.rounds !== void 0) state.rounds = next.rounds;
		if (next.startTime !== void 0) state.startTime = next.startTime;
		if (next.saves) {
			let all = [...state.history || []];
			for (const s of Object.values(next.saves)) {
				const h = s.history || [];
				all = all.concat(h);
			}
			all.sort((a, b) => b.timestamp - a.timestamp);
			const keyOf = historyRecordKey;
			const seen = /* @__PURE__ */ new Set();
			const dedup = [];
			for (const h of all) {
				const k = keyOf(h);
				if (!seen.has(k)) {
					seen.add(k);
					dedup.push(h);
				}
			}
			if (dedup.length > 2e3) {
				const overflow = dedup.slice(MAX_HISTORY);
				await appendHistoryCold(overflow);
			}
			state.history = dedup.slice(0, MAX_HISTORY);
			if (next.total_tokens === void 0) {
				let tt = 0, tc = 0, it = 0, ot = 0, ch = 0, cm = 0, ic = 0, oc = 0;
				for (const h of state.history) {
					tt += h.total_tokens || 0;
					tc += h.cost || 0;
					it += (h.cache_hit_tokens || 0) + (h.cache_miss_tokens || 0);
					ot += h.completion_tokens || 0;
					ch += h.cache_hit_tokens || 0;
					cm += h.cache_miss_tokens || 0;
					ic += h.input_cost || 0;
					oc += h.output_cost || 0;
				}
				state.total_tokens = tt;
				state.total_cost = tc;
				state.input_tokens = it;
				state.output_tokens = ot;
				state.cache_hit_tokens = ch;
				state.cache_miss_tokens = cm;
				state.input_cost = ic;
				state.output_cost = oc;
				state.rounds = state.history.length;
			}
		}
		if (next.settings !== void 0) {
			state.settings = normalizeSettings(next.settings);
			try {
				let need = false;
				for (const h of state.history) {
					if (h.finishReason === void 0) {
						h.finishReason = h.raw_usage?.__finish_reason ?? null;
						need = true;
					}
					const t = isTruncatedFinish(h.finishReason);
					if (h.isTruncated !== t) {
						h.isTruncated = t;
						need = true;
					}
				}
				if (need) saveHot({ history: state.history });
			} catch {}
		}
		if (next.balance !== void 0) state.balance = next.balance;
		if (next.customBalance !== void 0) state.customBalance = next.customBalance;
		if (next.wallets !== void 0) state.wallets = normalizeWallets(next.wallets, state.settings, Date.now());
		if (next.walletIgnored !== void 0) state.walletIgnored = Array.isArray(next.walletIgnored) ? Array.from(new Set(next.walletIgnored.map((id) => String(id || "").trim()).filter(Boolean))) : [];
		if (next.messageCount !== void 0) state.messageCount = next.messageCount;
		if (next.lastUsage !== void 0) state.lastUsage = next.lastUsage;
		persist();
		if (next.settings) emit(DataEvents.SETTINGS_CHANGED);
		if (next.wallets !== void 0 || next.walletIgnored !== void 0) emit(DataEvents.SETTINGS_CHANGED);
		if (next.balance !== void 0 || next.customBalance !== void 0) emit(DataEvents.BALANCE_CHANGED);
	},
	/**
	* 批量写入完整记录（导入、调试模拟数据等一次性写入多条的场景）。
	* v2：按 HISTORY_BATCH_SIZE 分批写 records + stats，写后重算聚合与 200 条镜像；
	* legacy：并入热区，超出 MAX_HISTORY 的部分溢出到冷库后重算聚合。
	* 不触发钱包创建与余额扣减，也不做 5 秒窗口去重——调用方负责记录内容。
	*/
	async addEntriesBatch(entries) {
		const list = (Array.isArray(entries) ? entries : []).filter((entry) => entry && typeof entry === "object" && !Array.isArray(entry) && Number.isFinite(Number(entry.timestamp)));
		if (!list.length) return 0;
		if (historyEngine === "v2") {
			const used = new Set(statsRows.map((row) => String(row?.id || "")).filter(Boolean));
			const normalized = [];
			const rows = [];
			for (const entry of list) {
				const copy = { ...entry };
				for (const key of Object.keys(copy)) if (isUnsafeKey(key)) delete copy[key];
				copy.id = ensureHistoryId(copy, used);
				normalized.push(copy);
				rows.push(toStatsRow(copy));
			}
			for (let offset = 0; offset < normalized.length; offset += 500) {
				const chunk = normalized.slice(offset, offset + 500);
				await putEntries(chunk, chunk.map(toStatsRow));
			}
			applyStatsRows(statsRows.concat(rows));
			applyTotalsFromStats();
			state.history = await getRecentRecords(HOT_MIRROR_KEEP);
			persist();
			emit(DataEvents.UPDATED);
			return normalized.length;
		}
		state.history = list.concat(state.history || []);
		state.history.sort((a, b) => (Number(b?.timestamp) || 0) - (Number(a?.timestamp) || 0));
		if (state.history.length > 2e3) {
			const overflow = state.history.slice(MAX_HISTORY);
			state.history = state.history.slice(0, MAX_HISTORY);
			try {
				await appendHistoryCold(overflow);
			} catch (error) {
				log.warn("批量写入溢出到冷历史失败", error);
			}
		}
		await this.rebuildAggregates();
		persist();
		emit(DataEvents.UPDATED);
		return list.length;
	},
	/**
	* 按条件删除完整记录（调试数据清理等）。
	* v2 下谓词收到的是轻量投影行（不含 messages/fullRequest/fullResponse/raw_usage），
	* legacy 下收到完整记录；两处只应判断 id、时间、模型、_debug 这类小字段。
	*/
	async deleteEntriesWhere(predicate) {
		if (typeof predicate !== "function") return 0;
		if (historyEngine === "v2") {
			const ids = [];
			for (const row of statsRows) {
				let hit = false;
				try {
					hit = !!predicate(row);
				} catch {
					hit = false;
				}
				if (hit && row && row.id) ids.push(String(row.id));
			}
			if (!ids.length) return 0;
			if (ids.length === statsRows.length) {
				await clearAllRecords();
				removeStatsIds(ids);
				applyTotalsFromStats();
				state.history = [];
				clearDetailStore().catch(() => {});
				persist();
				emit(DataEvents.UPDATED);
				return ids.length;
			}
			try {
				const records = await getRecordsByIds(ids);
				for (const record of records) if (record.detailKey) deleteDetail(record.detailKey).catch(() => {});
			} catch {}
			await deleteByIds(ids);
			removeStatsIds(ids);
			applyTotalsFromStats();
			state.history = await getRecentRecords(HOT_MIRROR_KEEP);
			persist();
			emit(DataEvents.UPDATED);
			return ids.length;
		}
		const all = await getAllHistory();
		const remains = (all || []).filter((entry) => {
			try {
				return !predicate(entry);
			} catch {
				return true;
			}
		});
		const removed = Math.max(0, (all || []).length - remains.length);
		if (!removed) return 0;
		for (const entry of all || []) {
			if (remains.indexOf(entry) !== -1) continue;
			const key = entry?.detailKey;
			if (key) deleteDetail(key).catch(() => {});
		}
		await this.replaceAll({ history: remains }, { clearCold: true });
		await this.recalcAll();
		await rebuildAggregates();
		persist();
		emit(DataEvents.UPDATED);
		return removed;
	},
	pruneZeroEntries() {
		if (historyEngine === "v2") {
			const doomed = statsRows.filter((h) => {
				const isZero = h.total_tokens === 0 && h.prompt_tokens === 0 && h.completion_tokens === 0 && h.cache_hit_tokens === 0 && h.cache_miss_tokens === 0;
				const isFakeTokenCount = !!(h.raw_usage && h.raw_usage._from_token_count);
				const isDebug = h._debug === true;
				return isZero || isFakeTokenCount || isDebug;
			}).map((h) => String(h.id || "")).filter(Boolean);
			if (!doomed.length) return statsRows.length;
			removeStatsIds(doomed);
			enqueueHistoryWrite(() => deleteByIds(doomed).then(() => {}).catch(notifyStorageFailure));
			applyTotalsFromStats();
			persist();
			log.debug("已自动清理 " + doomed.length + " 条全 0 污染条目（v2）");
			return statsRows.length;
		}
		const before = (state.history || []).length;
		const filtered = (state.history || []).filter((h) => {
			const isZero = h.total_tokens === 0 && h.prompt_tokens === 0 && h.completion_tokens === 0 && h.cache_hit_tokens === 0 && h.cache_miss_tokens === 0;
			const isFakeTokenCount = !!(h.raw_usage && h.raw_usage._from_token_count);
			const isDebug = h._debug === true;
			return !(isZero || isFakeTokenCount || isDebug);
		});
		if (filtered.length !== before) {
			state.history = filtered;
			let total_tokens = 0, total_cost = 0, input_tokens = 0, output_tokens = 0, cache_hit_tokens = 0, cache_miss_tokens = 0, input_cost = 0, output_cost = 0, rounds = 0;
			for (const h of filtered) {
				total_tokens += h.total_tokens || 0;
				total_cost += h.cost || 0;
				input_tokens += (h.cache_hit_tokens || 0) + (h.cache_miss_tokens || 0);
				output_tokens += h.completion_tokens || 0;
				cache_hit_tokens += h.cache_hit_tokens || 0;
				cache_miss_tokens += h.cache_miss_tokens || 0;
				input_cost += h.input_cost || 0;
				output_cost += h.output_cost || 0;
				rounds += 1;
			}
			state.total_tokens = total_tokens;
			state.total_cost = total_cost;
			state.input_tokens = input_tokens;
			state.output_tokens = output_tokens;
			state.cache_hit_tokens = cache_hit_tokens;
			state.cache_miss_tokens = cache_miss_tokens;
			state.input_cost = input_cost;
			state.output_cost = output_cost;
			state.rounds = rounds;
			persist();
			log.debug("已自动清理 " + (before - filtered.length) + " 条全 0 污染条目");
		}
		return filtered.length;
	},
	async hydrate() {
		const hot = await loadHot();
		applyHotToState(hot);
		migrateSettingsDefaults();
		if (hot) {
			if (hot.history) state.history = hot.history;
			if (hot.total_tokens !== void 0) state.total_tokens = hot.total_tokens;
			if (hot.total_cost !== void 0) state.total_cost = hot.total_cost;
			if (hot.input_tokens !== void 0) state.input_tokens = hot.input_tokens;
			if (hot.output_tokens !== void 0) state.output_tokens = hot.output_tokens;
			if (hot.cache_hit_tokens !== void 0) state.cache_hit_tokens = hot.cache_hit_tokens;
			if (hot.cache_miss_tokens !== void 0) state.cache_miss_tokens = hot.cache_miss_tokens;
			if (hot.input_cost !== void 0) state.input_cost = hot.input_cost;
			if (hot.output_cost !== void 0) state.output_cost = hot.output_cost;
			if (hot.rounds !== void 0) state.rounds = hot.rounds;
			if (hot.startTime !== void 0) state.startTime = hot.startTime;
			if (hot.settings) state.settings = normalizeSettings(hot.settings);
			if (hot.balance) state.balance = hot.balance;
			if (hot.customBalance) state.customBalance = hot.customBalance;
			if (hot.wallets) state.wallets = normalizeWallets(hot.wallets, state.settings, Date.now());
			if (Array.isArray(hot.walletIgnored)) state.walletIgnored = hot.walletIgnored;
			if (hot.messageCount) state.messageCount = hot.messageCount;
			if (hot.lastUsage) state.lastUsage = hot.lastUsage;
		}
		if (!state.settings.historyScope) {
			state.settings.historyScope = "all";
			try {
				saveHot({ settings: state.settings });
			} catch {}
		}
		if (!state.settings.overviewWalletId) {
			state.settings.overviewWalletId = DEEPSEEK_WALLET_ID;
			state.settings.overviewWalletManuallySet = false;
			try {
				saveHot({ settings: state.settings });
			} catch {}
		}
		if (state.settings.overviewWalletManuallySet !== true) {
			if (state.settings.overviewWalletId === "all") state.settings.overviewWalletId = DEEPSEEK_WALLET_ID;
			state.settings.overviewWalletManuallySet = true;
			try {
				saveHot({ settings: state.settings });
			} catch {}
		}
		if (!Array.isArray(state.settings.overviewFour) || state.settings.overviewFour.length !== 8 && state.settings.overviewFour.length !== 4) {
			state.settings.overviewFour = [
				"avg_cost",
				"avg_tokens",
				"avg_duration",
				"avg_rate",
				"avg_input_tokens",
				"avg_output_tokens",
				"avg_hit_rate",
				"max_total"
			];
			try {
				saveHot({ settings: state.settings });
			} catch {}
		} else if (state.settings.overviewFour.length === 4) {
			state.settings.overviewFour = [
				...state.settings.overviewFour,
				"avg_input_tokens",
				"avg_output_tokens",
				"avg_hit_rate",
				"max_total"
			];
			try {
				saveHot({ settings: state.settings });
			} catch {}
		}
		if (typeof state.settings.modelsPricingCollapsed !== "boolean") {
			state.settings.modelsPricingCollapsed = true;
			try {
				saveHot({ settings: state.settings });
			} catch {}
		}
		if (typeof state.settings.mobileCompatUi !== "boolean") {
			state.settings.mobileCompatUi = mobileDeviceHint();
			try {
				saveHot({ settings: state.settings });
			} catch {}
		}
		if (!Array.isArray(state.settings.statsFour) || state.settings.statsFour.length !== 4) {
			state.settings.statsFour = [
				"avg_cost",
				"avg_tokens",
				"avg_think_ratio",
				"truncation_rate"
			];
			try {
				saveHot({ settings: state.settings });
			} catch {}
		} else try {
			const validStats = /* @__PURE__ */ new Set([
				"avg_cost",
				"avg_tokens",
				"avg_duration",
				"avg_rate",
				"avg_ttft",
				"avg_input_cost",
				"avg_input_tokens",
				"avg_output_cost",
				"avg_output_tokens",
				"avg_think_time",
				"avg_think_tokens",
				"avg_think_ratio",
				"truncation_rate",
				"avg_hit_rate",
				"latest_hit_rate",
				"max_output",
				"max_input",
				"max_total"
			]);
			if (state.settings.statsFour.some((k) => !validStats.has(k))) {
				state.settings.statsFour = [
					"avg_cost",
					"avg_tokens",
					"avg_think_ratio",
					"truncation_rate"
				];
				try {
					saveHot({ settings: state.settings });
				} catch {}
			}
		} catch {}
		if (!state.settings.pricingSync) {
			state.settings.pricingSync = {
				mode: "add-missing",
				exchangeRate: 7.2,
				useLiveRate: true,
				autoIntervalHours: 0,
				lastSync: null,
				lastRateFetch: null,
				showSyncedModels: false,
				syncedMarkVersion: 0
			};
			try {
				saveHot({ settings: state.settings });
			} catch {}
		} else try {
			const def = {
				enabled: false,
				mode: "add-missing",
				exchangeRate: 7.2,
				useLiveRate: true,
				autoIntervalHours: 0,
				lastSync: null,
				lastRateFetch: null,
				showSyncedModels: false,
				syncedMarkVersion: 0
			};
			const ps = state.settings.pricingSync;
			for (const k of Object.keys(def)) if (ps[k] === void 0) ps[k] = def[k];
			const r = parseFloat(String(ps.exchangeRate));
			if (!isFinite(r) || r <= 0) ps.exchangeRate = 7.2;
			if (typeof ps.showSyncedModels !== "boolean") ps.showSyncedModels = false;
			if (!isFinite(parseFloat(String(ps.syncedMarkVersion)))) ps.syncedMarkVersion = 0;
			try {
				saveHot({ settings: state.settings });
			} catch {}
		} catch {}
		if (await initHistoryEngine(hot)) return await hydrateV2(hot);
		let cold = [];
		try {
			cold = await loadHistoryCold();
		} catch (error) {
			log.error("冷历史读取失败", error);
		}
		const storedFingerprint = hot && typeof hot[CALC_FINGERPRINT_KEY] === "string" ? String(hot[CALC_FINGERPRINT_KEY]) : "";
		const identityDone = Number(hot?.[ENDPOINT_IDENTITY_KEY] || 0) >= ENDPOINT_IDENTITY_VERSION;
		const needFullRecalc = storedFingerprint !== computeCalcFingerprint() || !identityDone;
		let coldDirty = false;
		if (needFullRecalc) {
			try {
				let need = false;
				for (const h of state.history) {
					if (h.finishReason === void 0) {
						h.finishReason = h.raw_usage?.__finish_reason ?? null;
						need = true;
					}
					const t = isTruncatedFinish(h.finishReason);
					if (h.isTruncated !== t) {
						h.isTruncated = t;
						need = true;
					}
				}
				if (need) try {
					saveHot({ history: state.history });
				} catch {}
			} catch {}
			let needPersistChatId = false;
			for (const h of state.history || []) if (h.chatId === void 0) {
				h.chatId = null;
				h.chatName = null;
				needPersistChatId = true;
			}
			if (needPersistChatId) try {
				saveHot({ history: state.history });
			} catch {}
			try {
				for (const h of state.history || []) sanitizeHistoryTiming(h);
				for (const h of cold) if (sanitizeHistoryTiming(h)) coldDirty = true;
			} catch {}
			if (migrateWallets(hot, cold)) {
				try {
					saveHot({
						wallets: state.wallets,
						walletIgnored: state.walletIgnored
					});
				} catch {}
				if (cold.length) coldDirty = true;
			}
			try {
				this.pruneZeroEntries();
			} catch {}
			try {
				if (await this.recalcAll(cold)) coldDirty = true;
			} catch {}
			if (!identityDone) try {
				saveHot({ [ENDPOINT_IDENTITY_KEY]: ENDPOINT_IDENTITY_VERSION });
				if (hot && typeof hot === "object") hot[ENDPOINT_IDENTITY_KEY] = ENDPOINT_IDENTITY_VERSION;
			} catch {}
		}
		try {
			const hotDedup = dropDuplicateTurns(state.history);
			if (hotDedup.removed.length) {
				state.history = hotDedup.kept;
				backupDroppedTurns(hotDedup.removed);
				try {
					saveHot({ history: state.history });
				} catch {}
			}
			const coldDedup = dropDuplicateTurns(cold);
			if (coldDedup.removed.length) {
				cold.splice(0, cold.length, ...coldDedup.kept);
				backupDroppedTurns(coldDedup.removed);
				coldDirty = true;
			}
		} catch {}
		try {
			if (backfillEstimatedRates(state.history)) try {
				saveHot({ history: state.history });
			} catch {}
			if (backfillEstimatedRates(cold)) coldDirty = true;
		} catch {}
		if (coldDirty) try {
			await saveHistoryCold(cold);
		} catch {}
		try {
			await rebuildAggregates(cold);
		} catch {}
		persist();
		if (needFullRecalc) refreshCalcFingerprint();
		emit(DataEvents.UPDATED);
		return this.snapshot();
	}
};
//#endregion
export { findWalletModel as A, isWalletPeakHour as C, defaultContextLimitForModel as D, cloneWallet as E, initConnectionIdentity as F, resolveRuntimeConnectionContext as I, DEEPSEEK_WALLET_ID as L, walletBalanceToCny as M, walletPendingModelCount as N, findWalletForConnection as O, buildEndpointContext as P, WALLET_CATALOG_PROVIDERS as R, isPeakHour as S, pricingSourceLabel as T, isTruncatedOf as _, isConversationEntry as a, getPricing as b, isReliableForecastSample as c, getWalletApiKey as d, saveWalletApiKey as f, sanitizeHistoryTiming as g, measureTokenRate as h, interruptKindOf as i, mergeWalletCollections as j, findWalletForHistory as k, isReliablePerformanceSample as l, encryptKey as m, repository_exports as n, isEstimatedEntry as o, decryptKey as p, REQUEST_TYPE_KEYS as r, isReliableCacheSample as s, repository as t, matchesRequestType as u, calcCost as v, normalizeModel as w, isDeepSeekOfficialModel as x, calcSavings as y };
