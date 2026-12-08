//#region src/services/agent-usage/tt-agent-api.ts
function globalScope() {
	try {
		const win = typeof window !== "undefined" ? window : null;
		if (win?.__TAURITAVERN__) return win;
		if (win?.parent?.__TAURITAVERN__) return win.parent;
		if (win?.top?.__TAURITAVERN__) return win.top;
		const g = globalThis;
		if (g.__TAURITAVERN__) return { __TAURITAVERN__: g.__TAURITAVERN__ };
	} catch {}
	return null;
}
/** 宿主根门面（window.__TAURITAVERN__）；非 TauriTavern 返回 null */
function getTauriTavernRoot() {
	try {
		return globalScope()?.__TAURITAVERN__ || null;
	} catch {
		return null;
	}
}
function isTauriTavern() {
	return !!getTauriTavernRoot();
}
/**
* 宿主 ABI 版本（`window.__TAURITAVERN__.abiVersion`）。
*
* 取值对照（源码 `src/tauri/main/bootstrap.js` 的 `HOST_ABI_VERSION`）：
* TauriTavern 2.3.0 = 1，2.4.0 = 2。读不到或不是正数时返回 0（未知）。
*
* 已知用法：ABI 2 起 `generate_data.frozenRunInputSnapshot` 改为在
* `GENERATE_AFTER_DATA` 之后才封口，Agent 起点识别需换一条路径，
* 见 `snapshot-probe.ts`。
*/
function getHostAbiVersion() {
	try {
		const raw = getTauriTavernRoot()?.abiVersion;
		const num = typeof raw === "number" ? raw : Number(raw);
		if (!Number.isFinite(num) || num <= 0) return 0;
		return Math.floor(num);
	} catch {
		return 0;
	}
}
/** Agent ABI 是否可用：listRuns / readEvents 是采集的必要条件 */
function getAgentApi() {
	const agent = getTauriTavernRoot()?.api?.agent;
	if (!agent || typeof agent !== "object") return null;
	if (typeof agent.listRuns !== "function") return null;
	if (typeof agent.readEvents !== "function") return null;
	return agent;
}
function hasAgentSupport() {
	return !!getAgentApi();
}
/** 当前聊天的稳定 ID（重命名不变）；拿不到时返回 null */
async function getStableChatId() {
	const root = getTauriTavernRoot();
	try {
		const current = root?.api?.chat?.current;
		const handle = typeof current?.handle === "function" ? await current.handle() : current;
		if (!handle) return null;
		if (typeof handle === "string") return handle;
		if (typeof handle.stableId === "function") {
			const value = await handle.stableId();
			if (value) return String(value);
		}
		if (typeof handle.stableId === "string" && handle.stableId) return handle.stableId;
		if (typeof handle.stable_id === "string" && handle.stable_id) return handle.stable_id;
	} catch {}
	return null;
}
function normalizeRunList(result) {
	if (Array.isArray(result)) return result;
	if (Array.isArray(result?.runs)) return result.runs;
	if (Array.isArray(result?.items)) return result.items;
	return [];
}
/**
* 列出当前聊天的 Agent Run。
* 不同 TT 版本的入参名不一致（stableChatId / chatRef），因此按优先级逐个尝试。
*/
async function listRuns(options = {}) {
	const agent = getAgentApi();
	if (!agent) return [];
	const limit = Math.max(1, Math.min(50, Number(options.limit) || 5));
	const stableChatId = options.stableChatId || null;
	const variants = [];
	if (stableChatId) {
		variants.push({
			stableChatId,
			limit
		});
		variants.push({
			stableChatId,
			limit,
			includeTerminal: true
		});
		variants.push({
			chatRef: {
				kind: "character",
				stableId: stableChatId
			},
			limit
		});
		variants.push({
			chatRef: {
				kind: "character",
				stableChatId
			},
			limit
		});
	}
	variants.push({ limit });
	for (const params of variants) try {
		const runs = normalizeRunList(await agent.listRuns(params));
		if (runs.length) return runs;
	} catch {}
	return [];
}
/** 分页读取一个 Run 的全部事件；超过页上限时 truncated=true */
async function readAllEvents(runId, options = {}) {
	const agent = getAgentApi();
	if (!agent || !runId) return {
		events: [],
		truncated: false
	};
	const limit = Math.max(1, Math.min(500, Number(options.limit) || 500));
	const maxPages = Math.max(1, Math.min(20, Number(options.maxPages) || 20));
	const events = [];
	let afterSeq = 0;
	let truncated = false;
	for (let page = 0; page < maxPages; page += 1) {
		let result = null;
		try {
			result = await agent.readEvents({
				runId,
				afterSeq,
				limit
			});
		} catch {
			break;
		}
		const batch = Array.isArray(result) ? result : Array.isArray(result?.events) ? result.events : [];
		if (!batch.length) break;
		events.push(...batch);
		const maxSeq = batch.reduce((max, event) => Math.max(max, Number(event?.seq) || 0), afterSeq);
		if (batch.length < limit || maxSeq <= afterSeq) break;
		afterSeq = maxSeq;
		if (page === maxPages - 1) truncated = true;
	}
	return {
		events,
		truncated
	};
}
/** 读取单个模型回合的投影（provider.usage 是 Agent 用量的唯一出口） */
async function readModelTurn(runId, invocationId, round) {
	const agent = getAgentApi();
	if (!agent || typeof agent.readModelTurn !== "function" || !runId) return null;
	const params = {
		runId,
		round,
		maxChars: 1
	};
	if (invocationId) params.invocationId = invocationId;
	const attempts = [params];
	if (invocationId) {
		attempts.push({
			runId,
			round,
			maxChars: 1
		});
		attempts.push({
			runId,
			invocationId,
			round
		});
		attempts.push({
			runId,
			round
		});
	}
	for (const attempt of attempts) try {
		const turn = await agent.readModelTurn(attempt);
		if (turn && typeof turn === "object") return turn;
	} catch {}
	return null;
}
/** 订阅 Run 事件流，返回取消函数（宿主不支持时返回空函数） */
async function subscribeRun(runId, handler, options = {}) {
	const agent = getAgentApi();
	if (!agent || typeof agent.subscribe !== "function" || !runId) return () => {};
	try {
		const handle = await agent.subscribe(runId, handler, {
			afterSeq: Number(options.afterSeq) || 0,
			intervalMs: Number(options.intervalMs) || 1200
		});
		if (typeof handle === "function") return handle;
		if (handle && typeof handle.unsubscribe === "function") return () => {
			try {
				handle.unsubscribe();
			} catch {}
		};
		return () => {};
	} catch {
		return () => {};
	}
}
/** 加载 Agent Profile（用于连接 / 模型解析） */
async function loadProfile(profileId) {
	const agent = getAgentApi();
	if (!agent || typeof agent.profiles?.load !== "function" || !profileId) return null;
	try {
		const profile = await agent.profiles.load({ profileId });
		return profile && typeof profile === "object" ? profile : null;
	} catch {
		return null;
	}
}
/** 加载 LLM 连接配置（connectionRef 模式） */
async function loadLlmConnection(connectionId) {
	const api = getTauriTavernRoot()?.api?.llmConnections;
	if (!api || typeof api.load !== "function" || !connectionId) return null;
	try {
		const connection = await api.load({ connectionId });
		return connection && typeof connection === "object" ? connection : null;
	} catch {
		return null;
	}
}
//#endregion
export { isTauriTavern as a, loadProfile as c, subscribeRun as d, hasAgentSupport as i, readAllEvents as l, getHostAbiVersion as n, listRuns as o, getStableChatId as r, loadLlmConnection as s, getAgentApi as t, readModelTurn as u };
