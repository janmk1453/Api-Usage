import { pn as __exportAll } from "./graphic-BAx7jeh4.js";
import { o as getWalletExchangeRate, u as state } from "./currency-DshRS2Oj.js";
import { A as PRICING_SYNC_SOURCE, T as HIDDEN_PRICING_MODELS, k as PRICING, y as saveHot } from "./persistence-kHMQTzyt.js";
import { r as toast, t as log } from "./logger-8RGXnvfI.js";
import { E as cloneWallet, R as WALLET_CATALOG_PROVIDERS, t as repository, w as normalizeModel, x as isDeepSeekOfficialModel } from "./repository-CIJ5-5sC.js";
import { a as isTauriTavern } from "./tt-agent-api-DF3LIfKX.js";
//#region src/services/host-proxy.ts
/**
* TauriTavern ≥ 2.5.0 的 `/proxy/<URL>` 同源反代（免 CORS 代理）。
*
* 事实基线（已对 TauriTavern v2.5.1 源码逐文件核实）：
* - 路由在 `src/tauri/main/routes/cors-proxy-routes.js`：`router.all('/proxy/*', handler, { body: 'none' })`，
*   目标 = `decodeURIComponent(wildcard) + url.search`，所以整段 `encodeURIComponent` 才安全（裸 URL 自带 query 会串味）。
* - 宿主用「页面请求的 method / 请求头 / 正文字节」去请求目标，只剔除自己的 `X-CSRF-Token`；
*   状态码、响应头、正文原样回传，正文边到达边读。请求由 Rust reqwest 发出，浏览器侧完全同源。
* - 每个目标来源（scheme+host+port）首次使用弹一次宿主原生授权框，确认后持久化到
*   `<app_root>/security/user-endpoint-grants.json`；取消时 Rust 返回 `CommandError::Cancelled`，
*   因该变体不在宿主的 KINDS 表里，页面看到的是 HTTP 500 + 纯文本消息。
* - 只接受 http/https、禁 userinfo、丢 fragment、重定向最多 5 跳且必须同源、只有 30s 连接超时没有总超时。
*
* 判定口径：**必须看 `/version` 的 `tauriVersion`**，不能用 `abiVersion`（2.4.0 一直用到 2.5.x 都是 2），
* 也不能靠「试一次 /proxy 看是否 404」——上游 SillyTavern 打开 `enableCorsProxy` 时同样有 `/proxy`。
* 探测失败时调用方回退直连，行为与没有本能力时完全一致。
*/
var PROXY_PATH = "/proxy";
var MIN_TAURI_TAVERN_VERSION = "2.5.0";
/** 宿主启动早期 `/version` 可能还没就绪，别让同步卡在这里 */
var VERSION_PROBE_TIMEOUT_MS = 8e3;
/** 探测异常（超时 / 未就绪）允许下次重试，但最多这么多次，避免每次同步都白跑一趟 */
var MAX_PROBE_ATTEMPTS = 3;
/** 已确定的前缀（`''` = 直连）；`null` 表示还没探测出结论 */
var resolved = null;
var probing = null;
var attempts = 0;
/** `a >= b` 的极简版本比较：只认开头的数字段，预发布后缀一律忽略。 */
function versionAtLeast(a, b) {
	const parts = (raw) => {
		const out = [];
		const segments = String(raw || "").trim().replace(/^v/i, "").split(/[.+-]/);
		for (const seg of segments) {
			const value = parseInt(seg, 10);
			if (!Number.isFinite(value)) break;
			out.push(value);
		}
		return out;
	};
	const pa = parts(a);
	const pb = parts(b);
	const len = Math.max(pa.length, pb.length);
	for (let i = 0; i < len; i += 1) {
		const x = pa[i] || 0;
		const y = pb[i] || 0;
		if (x !== y) return x > y;
	}
	return true;
}
/** 读宿主 `/version` 的 `tauriVersion`（TauriTavern 自身版本；上游 ST 没有该字段）。 */
async function readTauriTavernVersion() {
	const ctx = globalThis?.SillyTavern?.getContext?.();
	const headers = typeof ctx?.getRequestHeaders === "function" ? ctx.getRequestHeaders() : void 0;
	let timer = null;
	let controller = null;
	try {
		controller = typeof AbortController === "function" ? new AbortController() : null;
		if (controller) timer = setTimeout(() => {
			try {
				controller.abort();
			} catch {}
		}, VERSION_PROBE_TIMEOUT_MS);
		const res = await fetch("/version", {
			headers,
			credentials: "same-origin",
			...controller ? { signal: controller.signal } : {}
		});
		if (!res?.ok) return "";
		const text = await res.text();
		try {
			const data = JSON.parse(text);
			return typeof data?.tauriVersion === "string" ? data.tauriVersion.trim() : "";
		} catch {
			return "";
		}
	} catch {
		return "";
	} finally {
		if (timer) clearTimeout(timer);
	}
}
/**
* 探测一次 TauriTavern 的内置代理前缀，返回 `'/proxy'` 或 `''`。
* 并发调用共享同一次探测；结论一旦确定（非 TT / 版本不够 / 可用）就不再重复探测。
*/
function ensureHostProxy() {
	if (resolved !== null) return Promise.resolve(resolved);
	if (probing) return probing;
	if (attempts >= MAX_PROBE_ATTEMPTS) return Promise.resolve("");
	attempts += 1;
	const task = (async () => {
		try {
			if (!isTauriTavern()) {
				resolved = "";
				return "";
			}
			const version = await readTauriTavernVersion();
			if (!version) return "";
			if (!versionAtLeast(version, MIN_TAURI_TAVERN_VERSION)) {
				resolved = "";
				return "";
			}
			resolved = PROXY_PATH;
			return PROXY_PATH;
		} catch {
			return "";
		}
	})();
	probing = task;
	task.then(() => {
		if (probing === task) probing = null;
	});
	return task;
}
/** 同步读已探测到的前缀；未探测或不可用时返回 `''`。 */
function hostProxyPrefix() {
	return resolved || "";
}
/**
* 把目标 URL 包成代理形式。
* - 前缀含 `?`（用户自建的 `http://host/proxy?url=` 形态）：直接追加编码后的目标；
* - 否则按 `/proxy` + `/<encodeURIComponent(目标)>` 拼接，与 TauriTavern 的 `/proxy/*` 路由一致。
*/
function wrapWithProxy(proxy, target) {
	const prefix = String(proxy || "").trim();
	if (!prefix) return target;
	if (prefix.indexOf("?") !== -1) return prefix + encodeURIComponent(target);
	return prefix.replace(/\/+$/, "") + "/" + encodeURIComponent(target);
}
/** 已知同义模型名（仅做等价加分，不强绑）：归一化后仍不同但确为同一模型的写法 */
var MODEL_ALIAS_HINTS = {
	"qwen-max": ["qwen3-max", "qwen-max-latest"],
	"qwen-plus": ["qwen3-plus", "qwen-plus-latest"],
	"qwen-turbo": ["qwen3-turbo", "qwen-turbo-latest"],
	"glm-4-5": ["glm-4-5-air", "zai-glm-4-5"],
	"kimi-k2": ["kimi-k2-turbo-preview"],
	"gpt-4-1": ["gpt-4-1-2025-04-14"]
};
/** 追加在短名之后、仍视为同一模型的修饰词 */
var NEUTRAL_SUFFIX_TOKENS = /* @__PURE__ */ new Set([
	"latest",
	"preview",
	"thinking",
	"instruct",
	"chat",
	"base",
	"it",
	"hf",
	"free",
	"exp",
	"online"
]);
/** 变体缓存：目录里有上千条模型名，同一串会被反复归一化 */
var VARIANT_CACHE_LIMIT = 2e4;
var variantCache = /* @__PURE__ */ new Map();
var DATE_SUFFIX_8 = /-\d{8}$/;
var DATE_SUFFIX_DASHED = /-\d{4}-\d{2}-\d{2}$/;
var DATE_SUFFIX_4 = /-\d{4}$/;
var VERSION_SUFFIX = /-v\d+:\d+$/;
/** 把已切好的片段压成只含字母数字与连字符的键 */
function normalizeKey(raw) {
	let key = raw;
	if (!key) return "";
	key = key.replace(/:(?:free|nitro|beta|extended|online)$/, "");
	key = key.replace(VERSION_SUFFIX, "");
	key = key.replace(/[^a-z0-9]+/g, "-");
	key = key.replace(DATE_SUFFIX_8, "");
	key = key.replace(DATE_SUFFIX_DASHED, "");
	key = key.replace(DATE_SUFFIX_4, "");
	key = key.replace(/^deepseek-ai-/, "");
	key = key.replace(/-latest$/, "");
	return key.replace(/-+/g, "-").replace(/^-|-$/g, "");
}
/**
* 归一化模型名的**全部候选写法**（首个是主写法，供 normalizeModelName 使用）。
* 主写法：全角转半角 → 去方括号前缀 → 取供应商路径末段 → 去 :free 之类后缀 →
* 去版本后缀 → 把中文等非 ASCII 段与一切分隔符统一成 "-" → 去日期后缀 →
* 去 deepseek-ai- 前缀与 -latest 后缀 → 压平多余连字符。
* 另外补两个候选：
* ① 首段——本地模型名常写成「模型名/渠道后缀」，如 deepseek-flash/rewrite4-27B，
*    此时真正的模型名在斜杠**前面**，只取末段会变成 rewrite4-27b 而漏配；
*    首段太短（如 o1/xxx 里的 o1）不足以当模型名，跳过以免巧合误配；
* ② 整串——两侧都带信息时还能靠前缀/词元匹配上（斜杠按分隔符压平）。
* 中文修饰段剥掉后若什么都不剩（如纯中文名）则返回空数组，由调用方判为不可匹配。
*/
function normalizeModelNameVariants(raw) {
	const text = String(raw ?? "").trim().normalize("NFKC").toLowerCase();
	if (!text) return [];
	const cached = variantCache.get(text);
	if (cached) return cached;
	const stripped = text.replace(/^\[[^\]]*\]\s*/, "");
	const segments = stripped.split("/").map((part) => part.trim()).filter(Boolean);
	const variants = [];
	const push = (part) => {
		const key = normalizeKey(part);
		if (key && !variants.includes(key)) variants.push(key);
	};
	push(segments.length ? segments[segments.length - 1] : stripped);
	if (segments.length > 1) {
		const head = normalizeKey(segments[0]);
		if (head && head.replace(/-/g, "").length >= 4) push(head);
		push(stripped);
	}
	if (variantCache.size >= VARIANT_CACHE_LIMIT) variantCache.clear();
	variantCache.set(text, variants);
	return variants;
}
function normalizeModelName(raw) {
	return normalizeModelNameVariants(raw)[0] || "";
}
function numericTokens(value) {
	return value.split("-").filter((token) => /^\d+$/.test(token) || /^v\d+$/.test(token));
}
/** 版本号不一致（4.5 vs 4、72b vs 32b 等）时视为不同模型 */
function hasVersionConflict(a, b) {
	const left = numericTokens(a);
	const right = numericTokens(b);
	if (!left.length || !right.length) return false;
	return left.join("-") !== right.join("-");
}
function tokenScore(a, b) {
	const left = a.split("-").filter(Boolean);
	const right = b.split("-").filter(Boolean);
	const setLeft = new Set(left);
	const setRight = new Set(right);
	let intersection = 0;
	for (const token of setLeft) if (setRight.has(token)) intersection += 1;
	const union = (/* @__PURE__ */ new Set([...left, ...right])).size;
	const jaccard = union ? intersection / union : 0;
	const lengthRatio = Math.min(a.length, b.length) / Math.max(a.length, b.length);
	return jaccard * .75 + lengthRatio * .25;
}
function levenshtein(a, b) {
	if (a === b) return 0;
	if (!a.length) return b.length;
	if (!b.length) return a.length;
	let prev = new Array(b.length + 1);
	let curr = new Array(b.length + 1);
	for (let j = 0; j <= b.length; j += 1) prev[j] = j;
	for (let i = 1; i <= a.length; i += 1) {
		curr[0] = i;
		for (let j = 1; j <= b.length; j += 1) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
		}
		const swap = prev;
		prev = curr;
		curr = swap;
	}
	return prev[b.length];
}
function aliasEquivalent(a, b) {
	const hints = MODEL_ALIAS_HINTS[a];
	if (hints && hints.includes(b)) return true;
	const reverse = MODEL_ALIAS_HINTS[b];
	return !!reverse && reverse.includes(a);
}
/** 计算单对（已归一化）名字的相似度，score 已包含版本/变体惩罚 */
function scoreNormalizedPair(a, b) {
	if (!a || !b) return {
		score: 0,
		reason: "fuzzy"
	};
	if (a === b) return {
		score: 1,
		reason: "normalized"
	};
	const compactA = a.replace(/-/g, "");
	const compactB = b.replace(/-/g, "");
	if (compactA.length >= 6 && compactA === compactB) return {
		score: 1,
		reason: "normalized"
	};
	if (aliasEquivalent(a, b)) return {
		score: .99,
		reason: "alias"
	};
	let best = 0;
	let reason = "fuzzy";
	if (a.startsWith(b + "-") || b.startsWith(a + "-")) {
		const longer = a.length >= b.length ? a : b;
		const shorter = a.length >= b.length ? b : a;
		const extra = longer.slice(shorter.length + 1).split("-").filter(Boolean);
		const neutral = extra.length > 0 && extra.every((token) => NEUTRAL_SUFFIX_TOKENS.has(token));
		const lengthRatio = shorter.length / longer.length;
		if (neutral) {
			best = lengthRatio >= .75 ? .95 : .9;
			reason = "prefix";
		} else if (lengthRatio >= .6) {
			best = .6;
			reason = "prefix";
		}
	}
	const tokens = tokenScore(a, b);
	if (tokens > best) {
		best = tokens;
		reason = "tokens";
	}
	if (Math.max(a.length, b.length) >= 6) {
		const similarity = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
		if (similarity >= .85 && similarity - .05 > best) {
			best = similarity - .05;
			reason = "fuzzy";
		}
	}
	if (hasVersionConflict(a, b)) best = Math.min(best, .45);
	return {
		score: Math.round(best * 1e3) / 1e3,
		reason
	};
}
/**
* 计算单对模型名相似度。
* 双方都可能带「模型名/渠道后缀」这类斜杠写法，故取全部候选变体里分数最高的一对：
* deepseek-flash/rewrite4-27B 的候选包含 deepseek-flash，能直接对上目录同名模型。
* 返回 score 与判定原因，score 已包含版本/变体惩罚。
*/
function scoreModelName(local, catalog) {
	const rawLocal = String(local ?? "").trim();
	const rawCatalog = String(catalog ?? "").trim();
	if (!rawLocal || !rawCatalog) return {
		score: 0,
		reason: "fuzzy"
	};
	if (rawLocal.toLowerCase() === rawCatalog.toLowerCase()) return {
		score: 1,
		reason: "exact"
	};
	const left = normalizeModelNameVariants(rawLocal);
	const right = normalizeModelNameVariants(rawCatalog);
	let best = {
		score: 0,
		reason: "fuzzy"
	};
	for (const a of left) for (const b of right) {
		const pair = scoreNormalizedPair(a, b);
		if (pair.score > best.score) best = pair;
		if (best.score >= 1) return best;
	}
	return best;
}
/** 对给定本地模型名，在目录模型名列表中排序候选项 */
function rankModelCandidates(local, catalogModels, limit = 5) {
	const rows = [];
	for (const model of catalogModels) {
		const { score, reason } = scoreModelName(local, model);
		if (score <= 0) continue;
		rows.push({
			model,
			score,
			reason
		});
	}
	rows.sort((left, right) => right.score - left.score || left.model.localeCompare(right.model));
	return rows.slice(0, limit);
}
/** 取最匹配项并判定是否歧义（分差过小） */
function matchModelName(local, catalogModels) {
	const ranked = rankModelCandidates(local, catalogModels, 3);
	const best = ranked[0] || null;
	const second = ranked[1] || null;
	if (!best || best.score < .85) return {
		best: null,
		second,
		ambiguous: false
	};
	return {
		best,
		second,
		ambiguous: !!second && second.score >= .85 && best.score - second.score < .05
	};
}
//#endregion
//#region src/services/pricing-sync.ts
var pricing_sync_exports = /* @__PURE__ */ __exportAll({
	SYNCED_MARK_VERSION: () => 2,
	applySyncPlan: () => applySyncPlan,
	buildSyncPlan: () => buildSyncPlan,
	catalogProviderLabel: () => catalogProviderLabel,
	fetchModelsDevCatalog: () => fetchModelsDevCatalog,
	hasSyncableWallet: () => hasSyncableWallet,
	isSyncedCustomModel: () => isSyncedCustomModel,
	markLegacySyncedModels: () => markLegacySyncedModels,
	removeSyncedModels: () => removeSyncedModels,
	restartPricingSyncTimer: () => restartPricingSyncTimer,
	stopPricingSyncTimer: () => stopPricingSyncTimer,
	syncPricingFromModelsDev: () => syncPricingFromModelsDev,
	walletSyncStatus: () => walletSyncStatus
});
/** 目录缓存有效期（内存） */
var CATALOG_TTL = 6e5;
/** 自动同步节流：60s 内不重复拉取目录 */
var AUTO_SYNC_THROTTLE = 6e4;
var catalogCache = null;
var lastAutoSync = 0;
/** 是否为 models.dev 同步写入的价格条目（默认不在“模型与价格”列表显示） */
function isSyncedCustomModel(entry) {
	return !!entry && entry.synced === true;
}
/** 内置模型键（含隐藏内置），这些模型不参与同步模型判定 */
function builtinModelKeys() {
	return /* @__PURE__ */ new Set([...Object.keys(PRICING), ...HIDDEN_PRICING_MODELS || []]);
}
function sameTier(a, b) {
	if (!a || !b) return false;
	return a.hit === b.hit && a.miss === b.miss && a.output === b.output;
}
function toCNY(usd, rate) {
	return Math.round(usd * rate * 1e4) / 1e4;
}
function normalizeCost(c) {
	if (!c || typeof c !== "object") return null;
	const hitRaw = c.cache_read ?? c.cacheRead ?? c.cached_tokens;
	const missRaw = c.input;
	const outRaw = c.output ?? c.reasoning;
	const hit = hitRaw != null ? parseFloat(String(hitRaw)) : NaN;
	const miss = missRaw != null ? parseFloat(String(missRaw)) : NaN;
	const out = outRaw != null ? parseFloat(String(outRaw)) : NaN;
	if (!isFinite(miss) || !isFinite(out)) return null;
	return {
		hit: isFinite(hit) ? hit : miss,
		miss,
		output: out
	};
}
/** 目录约 6.9MB：12s 在移动网络下必然超时（真机日志里主源失败就是这一档），放宽到 25s */
var CATALOG_TIMEOUT_MS = 25e3;
async function fetchJson(url, timeoutMs = CATALOG_TIMEOUT_MS) {
	const ctrl = new AbortController();
	const to = setTimeout(() => ctrl.abort(), timeoutMs);
	try {
		const r = await fetch(url, { signal: ctrl.signal });
		if (!r.ok) throw new Error("HTTP " + r.status);
		return await r.json();
	} catch (e) {
		if (e?.name === "AbortError") throw new Error("请求超时（" + Math.round(timeoutMs / 1e3) + " 秒）");
		throw e;
	} finally {
		clearTimeout(to);
	}
}
/** 拉取 models.dev 目录（10 分钟内存缓存，force 可绕过） */
async function fetchModelsDevCatalog(opts = {}) {
	if (!opts.force && catalogCache && Date.now() - catalogCache.at < CATALOG_TTL) return catalogCache.data;
	/**
	* 源清单按「先可靠、后兜底」排序，且逐个记下失败原因。
	*
	* 以前只有两个源、失败只留最后一个错误：备用源（opencode 的 models.json）早已 404，
	* 于是用户看到的永远是「HTTP 404」，主源到底是超时、跨域还是断网完全查不到。
	* TauriTavern 下优先走宿主 /proxy：跨域与长耗时都交给 Rust 侧，不受页面 CORS 限制。
	*/
	const sources = [];
	try {
		const proxy = opts.allowProxy === false ? hostProxyPrefix() : await ensureHostProxy();
		if (proxy) sources.push({
			label: "宿主代理",
			url: wrapWithProxy(proxy, PRICING_SYNC_SOURCE),
			attempts: 1
		});
	} catch {}
	sources.push({
		label: "models.dev",
		url: PRICING_SYNC_SOURCE,
		attempts: 2
	});
	const failures = [];
	for (const src of sources) for (let attempt = 0; attempt < src.attempts; attempt += 1) try {
		const data = await fetchJson(src.url);
		catalogCache = {
			at: Date.now(),
			data
		};
		return data;
	} catch (e) {
		if (attempt === src.attempts - 1) failures.push(src.label + "：" + String(e?.message || e || "fetch failed"));
	}
	throw new Error("价格目录拉取失败（" + failures.join("；") + "）");
}
/** 目录 → 该供应商的价格表（USD/百万 → 内部计价单位） */
function buildProviderPrices(catalog, providerId, rate) {
	const models = catalog?.[providerId]?.models;
	if (!models || typeof models !== "object") return [];
	const out = [];
	for (const modelId of Object.keys(models)) {
		const cost = normalizeCost(models[modelId]?.cost);
		if (!cost) continue;
		const hit = toCNY(cost.hit, rate);
		const miss = toCNY(cost.miss, rate);
		const output = toCNY(cost.output, rate);
		const usePeak = isDeepSeekOfficialModel(modelId);
		out.push({
			catalogModel: modelId,
			usePeakPricing: usePeak,
			offpeak: {
				hit,
				miss,
				output
			},
			peak: usePeak ? {
				hit: Math.round(hit * 2 * 1e4) / 1e4,
				miss: Math.round(miss * 2 * 1e4) / 1e4,
				output: Math.round(output * 2 * 1e4) / 1e4
			} : {
				hit,
				miss,
				output
			}
		});
	}
	return out;
}
/** 供应商 id → 展示名（预览里用来标注这条价格来自哪家目录；`WALLET_CATALOG_PROVIDERS` 是唯一来源） */
function catalogProviderLabel(providerId) {
	return WALLET_CATALOG_PROVIDERS.find((item) => item.id === providerId)?.label || providerId;
}
/** 目录 → 全部厂商目录的价格池（顺序即取价优先级，见 WALLET_CATALOG_PROVIDERS） */
function buildCatalogPool(catalog, rate) {
	const pool = [];
	for (const item of WALLET_CATALOG_PROVIDERS) for (const price of buildProviderPrices(catalog, item.id, rate)) pool.push({
		...price,
		provider: item.id
	});
	return pool;
}
/**
* 构建同步计划：**只遍历钱包里已识别的模型**，用模糊匹配在目录中找对应价格。
* 不新增模型（历史 bug：add-missing 会把整个供应商目录灌进钱包）。
*
* 匹配范围是**全部厂商目录**（WALLET_CATALOG_PROVIDERS），钱包不需要、也没有「价格来源」
* 这个东西了：同一个钱包里混有 DeepSeek / OpenAI / 千问 / 混元等不同厂商的模型，一次同步
* 就能全部对上；同一个模型名在多家乡商目录里都登记时，按清单顺序取优先级最高的那家
* （官方直营优先，云平台托管目录垫底）。
*/
function buildSyncPlan(catalog, opts = {}) {
	const rate = getWalletExchangeRate() || 7.2;
	const settings = state.settings;
	const mode = opts.mode || settings?.pricingSync?.mode || "add-missing";
	const ignored = new Set(state.walletIgnored || []);
	const only = opts.walletIds && opts.walletIds.length ? new Set(opts.walletIds) : null;
	const wallets = repository.getWallets().filter((wallet) => {
		if (ignored.has(wallet.id)) return false;
		if (only && !only.has(wallet.id)) return false;
		return true;
	});
	const rows = [];
	const summary = {
		wallets: 0,
		catalogModels: 0,
		matched: 0,
		exact: 0,
		fuzzy: 0,
		ambiguous: 0,
		unmatched: 0,
		write: 0,
		update: 0,
		skipped: 0
	};
	let pool = null;
	let names = [];
	let byKey = /* @__PURE__ */ new Map();
	let catalogProviders = [];
	const ensurePool = () => {
		if (pool) return pool;
		pool = buildCatalogPool(catalog, rate);
		byKey = /* @__PURE__ */ new Map();
		for (const entry of pool) {
			const key = normalizeModelName(entry.catalogModel);
			if (!key) continue;
			const list = byKey.get(key);
			if (list) list.push(entry);
			else byKey.set(key, [entry]);
		}
		names = Array.from(byKey.values()).map((list) => list[0].catalogModel);
		catalogProviders = Array.from(new Set(pool.map((entry) => entry.provider)));
		return pool;
	};
	/** 同名模型跨厂商出现时取清单里靠前的那家：官方直营在前，云平台托管目录垫底 */
	const pickEntry = (catalogModel) => {
		const list = byKey.get(normalizeModelName(catalogModel));
		return list && list.length ? list[0] : null;
	};
	const resolveMatch = (localName) => {
		const matched = matchModelName(localName, names);
		if (!matched.best) return {
			matched: null,
			entry: null
		};
		return {
			matched,
			entry: pickEntry(matched.best.model)
		};
	};
	for (const wallet of wallets) {
		const models = wallet.models.filter((model) => String(model.model || model.sourceModel || "").trim());
		if (!models.length) continue;
		ensurePool();
		if (!names.length) continue;
		summary.wallets += 1;
		summary.catalogModels = names.length;
		for (const model of models) {
			const localName = String(model.model || model.sourceModel || "").trim();
			const { matched, entry } = resolveMatch(localName);
			const base = {
				key: wallet.id + "|" + model.id,
				walletId: wallet.id,
				walletName: wallet.name,
				provider: entry?.provider || "",
				modelId: model.id,
				localModel: localName,
				locked: model.locked === true
			};
			if (!matched || !matched.best || !entry) {
				summary.unmatched += 1;
				rows.push({
					...base,
					catalogModel: null,
					score: 0,
					reason: "none",
					ambiguous: false,
					action: "unmatched",
					changed: false,
					usePeakPricing: model.price.usePeakPricing,
					current: model.price.priceConfigured ? model.price.offpeak : null,
					next: null,
					nextPeak: null
				});
				continue;
			}
			const price = entry;
			const ambiguous = matched.ambiguous;
			const usePeakPricing = model.price.usePeakPricing === true;
			const next = { ...price.offpeak };
			const nextPeak = usePeakPricing ? {
				hit: Math.round(next.hit * 2 * 1e4) / 1e4,
				miss: Math.round(next.miss * 2 * 1e4) / 1e4,
				output: Math.round(next.output * 2 * 1e4) / 1e4
			} : { ...next };
			summary.matched += 1;
			if (matched.best.reason === "exact" || matched.best.reason === "normalized" || matched.best.reason === "alias") summary.exact += 1;
			else summary.fuzzy += 1;
			if (ambiguous) summary.ambiguous += 1;
			let action = "update";
			if (!model.price.priceConfigured) action = "write";
			else if (model.locked && mode !== "overwrite-all") action = "skip-locked";
			else if (mode === "add-missing") action = "skip-same";
			else if (sameTier(model.price.offpeak, next) && sameTier(model.price.peak, nextPeak)) action = "skip-same";
			if (action === "write") summary.write += 1;
			else if (action === "update") summary.update += 1;
			else summary.skipped += 1;
			rows.push({
				...base,
				catalogModel: price.catalogModel,
				score: matched.best.score,
				reason: matched.best.reason,
				ambiguous,
				action,
				changed: action === "write" || action === "update",
				usePeakPricing,
				current: model.price.priceConfigured ? { ...model.price.offpeak } : null,
				next,
				nextPeak
			});
		}
	}
	return {
		provider: "",
		providerLabel: "全部厂商目录",
		catalogProviders,
		mode,
		rate,
		createdAt: Date.now(),
		rows,
		summary
	};
}
/**
* 应用同步计划。默认**排除歧义行**（分差过小的匹配置信度不足），
* 也排除 skip-locked / skip-same / unmatched；selectedKeys 明确给定时以它为准。
*/
async function applySyncPlan(plan, opts = {}) {
	const selected = opts.selectedKeys ? new Set(opts.selectedKeys) : null;
	const targets = plan.rows.filter((row) => {
		if (row.action !== "write" && row.action !== "update") return false;
		if (!row.catalogModel || !row.next) return false;
		if (selected) return selected.has(row.key);
		return opts.includeAmbiguous ? true : !row.ambiguous;
	});
	if (!targets.length) return {
		applied: 0,
		wallets: []
	};
	const nextWallets = repository.getWallets().map((wallet) => cloneWallet(wallet));
	const affected = /* @__PURE__ */ new Set();
	const now = Date.now();
	for (const row of targets) {
		const wallet = nextWallets.find((item) => item.id === row.walletId);
		if (!wallet) continue;
		const model = wallet.models.find((item) => item.id === row.modelId);
		if (!model) continue;
		const catalogModel = row.catalogModel;
		if (!catalogModel) continue;
		if (model.locked && plan.mode !== "overwrite-all" && row.action === "update") continue;
		model.price = {
			usePeakPricing: row.usePeakPricing,
			offpeak: { ...row.next },
			peak: { ...row.nextPeak || row.next },
			priceConfigured: true
		};
		model.source = "sync";
		model.hidden = false;
		model.priceMatch = {
			provider: row.provider,
			catalogModel,
			score: row.score,
			matchedAt: now
		};
		model.updatedAt = now;
		affected.add(wallet.id);
	}
	if (!affected.size) return {
		applied: 0,
		wallets: []
	};
	repository.replaceWallets(nextWallets);
	const ps = state.settings.pricingSync;
	if (ps) {
		ps.lastSync = now;
		ps.lastMatchSummary = {
			matched: plan.summary.matched,
			fuzzy: plan.summary.fuzzy,
			unmatched: plan.summary.unmatched,
			at: now
		};
	}
	try {
		saveHot({ settings: state.settings });
	} catch {}
	for (const walletId of affected) try {
		await repository.recalcWallet(walletId);
	} catch {}
	try {
		globalThis.ApiUsageStat?.refreshUI?.();
	} catch {}
	log.debug("sync plan applied", {
		applied: targets.length,
		wallets: Array.from(affected)
	});
	return {
		applied: targets.length,
		wallets: Array.from(affected)
	};
}
/** 是否存在需要同步的钱包：未忽略且钱包里已经识别出模型。一个都没有就完全不联网 */
function hasSyncableWallet() {
	const ignored = new Set(state.walletIgnored || []);
	return repository.getWallets().some((wallet) => !ignored.has(wallet.id) && (wallet.models || []).some((model) => String(model.model || model.sourceModel || "").trim()));
}
/** 按钱包同步价格：构建计划 → 自动应用（排除歧义行） */
async function syncPricingFromModelsDev(opts = {}) {
	const silent = !!opts.silent;
	if (!state.settings.pricingSync) return null;
	if (silent && !opts.force && Date.now() - lastAutoSync < AUTO_SYNC_THROTTLE) return null;
	if (!hasSyncableWallet()) {
		if (!silent) toast("warning", "没有可用于比对的模型：等扩展识别到模型后再同步");
		return null;
	}
	if (silent) lastAutoSync = Date.now();
	try {
		const plan = buildSyncPlan(await fetchModelsDevCatalog({
			force: !!opts.force,
			allowProxy: !silent
		}), {
			walletIds: opts.walletIds,
			mode: opts.mode
		});
		if (!plan.rows.length) {
			if (!silent) toast("warning", "没有可用于比对的模型：等扩展识别到模型后再同步");
			return plan;
		}
		if (opts.autoApply === false) return plan;
		const result = await applySyncPlan(plan);
		if (!silent) {
			const s = plan.summary;
			toast(result.applied ? "success" : "warning", "价格同步：写入 " + result.applied + " 个模型（匹配 " + s.matched + " / 未匹配 " + s.unmatched + (s.ambiguous ? " / 歧义 " + s.ambiguous : "") + "）");
		}
		return plan;
	} catch (e) {
		log.error("pricing sync failed", e);
		if (!silent) toast("error", "同步失败：" + (e?.message || e));
		return null;
	}
}
/** 移除旧版本全量灌入留下的孤儿同步模型（有 priceMatch 的保留） */
function removeSyncedModels() {
	const cms = state.settings.customModels || [];
	const kept = cms.filter((c) => c?.synced !== true);
	let removed = cms.length - kept.length;
	state.settings.customModels = kept;
	const nextWallets = repository.getWallets().map((wallet) => {
		const next = cloneWallet(wallet);
		const before = next.models.length;
		next.models = next.models.filter((model) => !(model.source === "sync" && !model.locked && !model.priceMatch));
		removed += before - next.models.length;
		return next;
	});
	if (removed > 0) repository.replaceWallets(nextWallets);
	try {
		saveHot({ settings: state.settings });
	} catch {}
	try {
		globalThis.ApiUsageStat?.refreshUI?.();
	} catch {}
	log.debug("synced models removed", { removed });
	return removed;
}
var pricingTimer = null;
function restartPricingSyncTimer() {
	if (pricingTimer) {
		try {
			clearInterval(pricingTimer);
		} catch {}
		pricingTimer = null;
	}
	const ps = state.settings.pricingSync;
	const hours = parseInt(String(ps?.autoIntervalHours)) || 0;
	if (!hours || hours <= 0) return;
	pricingTimer = setInterval(() => {
		syncPricingFromModelsDev({ silent: true }).catch(() => {});
	}, hours * 60 * 60 * 1e3);
}
function stopPricingSyncTimer() {
	if (pricingTimer) {
		try {
			clearInterval(pricingTimer);
		} catch {}
		pricingTimer = null;
	}
}
/** 钱包卡上的同步状态摘要 */
function walletSyncStatus(wallet) {
	const visible = (wallet.models || []).filter((model) => model.hidden !== true);
	const pending = visible.filter((model) => model.price.priceConfigured !== true).length;
	const synced = visible.filter((model) => model.priceMatch && model.price.priceConfigured === true).length;
	return {
		label: "全部厂商目录" + (synced ? " · 已同步 " + synced : ""),
		pending,
		synced
	};
}
/**
* 迁移：旧版本把供应商目录**全量**写进钱包（source=sync 且从未被任何请求命中）。
* v2 起把这些孤儿条目置为 hidden（不删除，可手动清理），价格仍保留参与计价。
*/
async function markLegacySyncedModels(opts) {
	const ps = state.settings.pricingSync;
	if (!ps) return null;
	if (Number(ps.syncedMarkVersion) >= 2) return {
		hidden: 0,
		scanned: 0
	};
	let history = [];
	try {
		history = await repository.getAllHistoryLite();
	} catch {
		history = state.history || [];
	}
	const used = /* @__PURE__ */ new Set();
	for (const entry of history) try {
		if (entry?.model) used.add(normalizeModel(entry.model).toLowerCase());
	} catch {}
	let hidden = 0;
	let scanned = 0;
	const nextWallets = repository.getWallets().map((wallet) => {
		const next = cloneWallet(wallet);
		for (const model of next.models) {
			if (model.source !== "sync" || model.locked || model.priceMatch) continue;
			if (model.hidden === true) continue;
			scanned += 1;
			const name = String(model.model || model.sourceModel || "").toLowerCase();
			if (used.has(name)) continue;
			model.hidden = true;
			model.updatedAt = Date.now();
			hidden += 1;
		}
		return next;
	});
	if (!(Number(ps.syncedMarkVersion) >= 1)) {
		const cms = state.settings.customModels || [];
		const builtin = builtinModelKeys();
		for (const entry of cms) {
			if (!entry?.model || entry.synced === true) continue;
			if (builtin.has(entry.model)) continue;
			if (used.has(String(entry.model).toLowerCase())) continue;
			entry.synced = true;
		}
	}
	if (hidden > 0) repository.replaceWallets(nextWallets);
	ps.syncedMarkVersion = 2;
	try {
		saveHot({ settings: state.settings });
	} catch {}
	if (hidden > 0) {
		try {
			globalThis.ApiUsageStat?.refreshUI?.();
		} catch {}
		if (!opts?.skipRerender) try {
			const { renderSettings } = await import("./settings-tirVXRci.js").then((n) => n.n);
			const doc = window.parent?.document ?? document;
			if (doc?.getElementById("aus-settings")) renderSettings(doc);
		} catch {}
	}
	log.debug("legacy synced models hidden", {
		hidden,
		scanned
	});
	return {
		hidden,
		scanned
	};
}
//#endregion
export { isSyncedCustomModel as a, syncPricingFromModelsDev as c, hostProxyPrefix as d, wrapWithProxy as f, fetchModelsDevCatalog as i, walletSyncStatus as l, buildSyncPlan as n, pricing_sync_exports as o, catalogProviderLabel as r, removeSyncedModels as s, applySyncPlan as t, ensureHostProxy as u };
