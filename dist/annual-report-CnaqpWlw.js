import { c as localDay } from "./date-Dsu8hrMO.js";
import { d as isTruncatedOf, i as isEstimatedEntry, n as interruptKindOf, s as isReliablePerformanceSample } from "./sample-quality-CZfgh7ZL.js";
//#region src/data/annual-report.ts
/**
* 年度报告数据聚合（纯函数，无 DOM / 无存储读写）。
*
* 设计约束：
* - 只读现存历史记录，不新增任何采集、字段或存储；
* - 年度按本地时间划分（timestamp ∈ [year-01-01, year+1-01-01)）；
* - 角色名从会话名「角色 - YYYY-MM-DD@HHhMMmSSs[ms]」末尾时间戳后缀解析，
*   自定义命名会话解析失败时不计入角色榜；同名角色合并其名下所有会话；
* - 均值 / 速率 / 首字延迟沿用 sample-quality 的可靠样本口径；
* - 缺数据用 null 表示（界面隐藏该项，不伪造 0）。
*/
var THREE_BODY_CHARS = 9e5;
var DAY_MS = 864e5;
var MILESTONE_TOKENS = 1e6;
/** 会话名末尾的默认时间戳后缀（从右匹配）：`角色 - 2026-12-19@15h45m37s539ms` */
var CHAT_TS_SUFFIX = /\s+-\s+\d{4}-\d{2}-\d{2}@\d{1,2}h\d{1,2}m\d{1,2}s(?:\d{1,3}ms)?$/;
function num(value) {
	const n = Number(value);
	return Number.isFinite(n) ? n : 0;
}
function pad2(n) {
	return String(n).padStart(2, "0");
}
function dayDiff(a, b) {
	const [ay, am, ad] = a.split("-").map(Number);
	const [by, bm, bd] = b.split("-").map(Number);
	return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / DAY_MS);
}
function modelNameOf(entry) {
	return String(entry?.model || "").trim() || "未知模型";
}
/** 去掉会话名的 .jsonl 扩展名与 (n) 重名尾缀，用于展示 */
function cleanChatName(input) {
	let text = String(input == null ? "" : input).trim();
	for (let i = 0; i < 2; i++) {
		const before = text;
		text = text.replace(/\s*\(\d+\)\s*$/, "").trim();
		text = text.replace(/\.jsonl$/i, "").trim();
		if (text === before) break;
	}
	return text;
}
/**
* 从会话名解析角色名：剥掉末尾「 - 2026-12-19@15h45m37s539ms」时间戳后缀。
* 解析失败（自定义命名）返回 null。
*/
function parseRoleNameFromChatName(input) {
	const text = cleanChatName(input);
	if (!text) return null;
	const match = CHAT_TS_SUFFIX.exec(text);
	if (!match) return null;
	return text.slice(0, match.index).trim() || null;
}
/** 年度报告固定为 2026 版：跨年后入口仍指向这一年的记录，不随当前年份滚动 */
var ANNUAL_REPORT_YEAR = 2026;
/** 年度报告的年份（固定 2026；保留参数兼容既有调用） */
function annualReportYear(_now = Date.now()) {
	return ANNUAL_REPORT_YEAR;
}
/** 横幅截止时刻（本地时间次日 1 月 14 日 23:59:59.999） */
function annualBannerUntil(year) {
	const y = Number(year) || 2026;
	return new Date(y + 1, 0, 14, 23, 59, 59, 999).getTime();
}
/** 入口横幅此刻是否还该显示：过了截止时刻自动隐藏（按本机时间） */
function isAnnualBannerOpen(year, now = Date.now()) {
	return Number(now) <= annualBannerUntil(year);
}
/** 是否存在指定年份的记录（概览入口横幅用，轻量扫描） */
function hasAnnualHistory(history, year) {
	const start = new Date(year, 0, 1).getTime();
	const end = new Date(year + 1, 0, 1).getTime();
	for (const entry of history || []) {
		const ts = num(entry?.timestamp);
		if (ts >= start && ts < end) return true;
	}
	return false;
}
function emptyReport(year) {
	const monthly = Array.from({ length: 12 }, (_, i) => ({
		month: i + 1,
		requests: 0,
		tokens: 0,
		cost: 0
	}));
	return {
		year,
		hasData: false,
		totalRequests: 0,
		totalTokens: 0,
		totalCost: 0,
		activeDays: 0,
		firstUseAt: null,
		lastUseAt: null,
		avgRequestsPerActiveDay: 0,
		avgTokensPerActiveDay: 0,
		avgCostPerActiveDay: 0,
		milestone1M: null,
		peakTokenDay: null,
		peakRequestDay: null,
		conversions: {
			threeBodyTimes: 0,
			milkTeaCups: 0,
			threeBodyChars: THREE_BODY_CHARS,
			milkTeaPriceCny: 15
		},
		hourly: new Array(24).fill(0),
		peakHour: null,
		nightRatio: 0,
		weekendRatio: 0,
		longestActiveStreak: 0,
		longestStreakRange: null,
		latestTime: null,
		monthly,
		dailyRequests: {},
		roles: {
			count: 0,
			top: [],
			awards: {
				bestPartner: null,
				mostFlipped: null,
				longest: null,
				newcomer: null,
				newChatter: null
			}
		},
		sessions: {
			count: 0,
			topByRequests: null,
			topByCost: null,
			topBySpan: null,
			topShare: null,
			topTokenDay: null
		},
		models: {
			count: 0,
			top: [],
			topShare: 0,
			topModel: null,
			newFavorite: null,
			oldLove: null,
			switches: 0,
			efficient: null
		},
		billing: {
			totalCost: 0,
			inputCost: 0,
			outputCost: 0,
			cacheHitTokens: 0,
			cacheMissTokens: 0,
			cacheHitRate: 0,
			unpricedCount: 0,
			avgCostPerRequest: 0,
			avgCostPerActiveDay: 0,
			mostExpensiveDay: null,
			mostExpensiveRequest: null,
			monthlyCost: new Array(12).fill(0)
		},
		health: {
			reliablePerfCount: 0,
			streamedCount: 0,
			streamedKnown: 0,
			streamedRatio: null,
			ttft: null,
			rate: null,
			thinkTimeMs: 0,
			thinkTokens: 0,
			thinkTokenRatio: 0,
			userStopped: 0,
			upstreamInterrupted: 0,
			truncated: 0,
			estimatedCount: 0,
			estimatedRatio: 0
		},
		moments: {
			mostExpensive: null,
			biggestContext: null,
			longestAnswer: null,
			fastest: null,
			slowestFirstToken: null,
			longestThink: null,
			latestHour: null,
			mostIntenseDay: null
		},
		origin: {
			total: 0,
			counts: {
				tavern: 0,
				extension: 0,
				script: 0,
				unknown: 0
			},
			topExtensions: [],
			topScripts: [],
			topEndpoints: [],
			endpointCount: 0,
			agent: null
		},
		persona: {
			tags: [
				"稳扎稳打",
				"细水长流",
				"偶尔上头"
			],
			scores: [
				{
					key: "night",
					label: "熬夜",
					value: 0
				},
				{
					key: "loyal",
					label: "专一",
					value: 0
				},
				{
					key: "long",
					label: "长情",
					value: 0
				},
				{
					key: "cache",
					label: "缓存",
					value: 0
				},
				{
					key: "broad",
					label: "广度",
					value: 0
				}
			],
			summary: "还没有足够的年度记录，来年再聊。",
			keyword: "待续"
		},
		closing: {
			summary: "这一年还没有留下记录，新故事等你开聊。",
			blessing: "新的一年，愿你少熬夜、多命中缓存。"
		}
	};
}
function topEntries(map, limit) {
	return Array.from(map.entries()).map(([label, count]) => ({
		label,
		count
	})).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "zh-CN")).slice(0, limit);
}
/**
* 会话标识：优先 chatId（酒馆会话文件名）；旧记录缺 chatId 但有 chatName 时按会话名归组；
* 两者都没有的请求（扩展 / 脚本直连、未打开聊天的调用）无法归属到具体会话，返回 null，
* 只计入总请求等全局统计，不参与「单会话之最」排名——不能把所有无主请求合并成一个「未分组会话」。
*/
function chatKeyOf(entry) {
	const chatId = String(entry?.chatId ?? "").trim();
	if (chatId) return chatId;
	const chatName = String(entry?.chatName ?? "").trim();
	if (chatName) return `name:${chatName}`;
	return null;
}
function buildAnnualReport(history, year) {
	const report = emptyReport(year);
	const start = new Date(year, 0, 1).getTime();
	const end = new Date(year + 1, 0, 1).getTime();
	const allEntries = (history || []).filter((entry) => entry && Number.isFinite(num(entry.timestamp)));
	const yearEntries = allEntries.filter((entry) => {
		const ts = num(entry.timestamp);
		return ts >= start && ts < end;
	});
	if (!yearEntries.length) return report;
	report.hasData = true;
	const chatLatestName = /* @__PURE__ */ new Map();
	for (const entry of allEntries) {
		const key = chatKeyOf(entry);
		if (!key) continue;
		const name = String(entry.chatName || "").trim();
		if (!name) continue;
		const ts = num(entry.timestamp);
		const prev = chatLatestName.get(key);
		if (!prev || ts >= prev.ts) chatLatestName.set(key, {
			ts,
			name
		});
	}
	const displayKeyOf = (key) => key.startsWith("name:") ? key.slice(5) : key;
	const chatRoleMap = /* @__PURE__ */ new Map();
	const chatDisplayName = /* @__PURE__ */ new Map();
	for (const [key, info] of chatLatestName) {
		chatDisplayName.set(key, cleanChatName(info.name) || displayKeyOf(key));
		chatRoleMap.set(key, parseRoleNameFromChatName(info.name) || parseRoleNameFromChatName(displayKeyOf(key)));
	}
	for (const entry of allEntries) {
		const key = chatKeyOf(entry);
		if (!key) continue;
		if (!chatRoleMap.has(key)) chatRoleMap.set(key, parseRoleNameFromChatName(displayKeyOf(key)));
		if (!chatDisplayName.has(key)) chatDisplayName.set(key, displayKeyOf(key));
	}
	const priorEntries = allEntries.filter((entry) => num(entry.timestamp) < start);
	const priorRoles = /* @__PURE__ */ new Set();
	const priorModels = /* @__PURE__ */ new Set();
	const priorModelCounts = /* @__PURE__ */ new Map();
	const priorChatIds = /* @__PURE__ */ new Set();
	for (const entry of priorEntries) {
		const key = chatKeyOf(entry);
		if (key) priorChatIds.add(key);
		const role = (key ? chatRoleMap.get(key) : null) || parseRoleNameFromChatName(entry.chatName) || parseRoleNameFromChatName(entry.chatId);
		if (role) priorRoles.add(role);
		const model = modelNameOf(entry);
		priorModels.add(model);
		priorModelCounts.set(model, (priorModelCounts.get(model) || 0) + 1);
	}
	const sorted = yearEntries.slice().sort((a, b) => num(a.timestamp) - num(b.timestamp));
	const dayMap = /* @__PURE__ */ new Map();
	const hourly = new Array(24).fill(0);
	const monthly = Array.from({ length: 12 }, (_, i) => ({
		month: i + 1,
		requests: 0,
		tokens: 0,
		cost: 0
	}));
	const roleAggs = /* @__PURE__ */ new Map();
	const sessionAggs = /* @__PURE__ */ new Map();
	const modelAggs = /* @__PURE__ */ new Map();
	let totalTokens = 0;
	let totalCost = 0;
	let inputCost = 0;
	let outputCost = 0;
	let cacheHitTokens = 0;
	let cacheMissTokens = 0;
	let unpricedCount = 0;
	let nightCount = 0;
	let weekendCount = 0;
	let userStopped = 0;
	let upstreamInterrupted = 0;
	let truncated = 0;
	let estimatedCount = 0;
	let thinkTimeMs = 0;
	let thinkTokens = 0;
	let completionTotal = 0;
	let streamedCount = 0;
	let streamedKnown = 0;
	let reliablePerfCount = 0;
	let ttftSum = 0;
	let ttftMin = Infinity;
	let ttftMax = 0;
	let ttftCount = 0;
	let rateSum = 0;
	let rateMax = 0;
	let rateCount = 0;
	let switches = 0;
	let prevModel = null;
	let runningTokens = 0;
	let milestone1M = null;
	let latestSeconds = -1;
	let latestEntry = null;
	let mostExpensiveCost = 0;
	let mostExpensiveEntry = null;
	let maxPrompt = 0;
	let maxPromptEntry = null;
	let maxCompletion = 0;
	let maxCompletionEntry = null;
	let maxRate = 0;
	let maxRateEntry = null;
	let maxTtft = 0;
	let maxTtftEntry = null;
	let maxThinkTime = 0;
	let maxThinkEntry = null;
	const originCounts = {
		tavern: 0,
		extension: 0,
		script: 0,
		unknown: 0
	};
	const extCounts = /* @__PURE__ */ new Map();
	const scriptCounts = /* @__PURE__ */ new Map();
	const endpointCounts = /* @__PURE__ */ new Map();
	const agentRuns = /* @__PURE__ */ new Set();
	let agentCount = 0;
	let agentTurns = 0;
	for (const entry of sorted) {
		const ts = num(entry.timestamp);
		const date = new Date(ts);
		const day = localDay(ts);
		const hour = date.getHours();
		const dow = date.getDay();
		const month = date.getMonth();
		const tokens = num(entry.total_tokens);
		const cost = num(entry.cost);
		const completion = num(entry.completion_tokens);
		const prompt = num(entry.cache_hit_tokens) + num(entry.cache_miss_tokens) || num(entry.prompt_tokens);
		const model = modelNameOf(entry);
		const chatKey = chatKeyOf(entry);
		const role = chatKey ? chatRoleMap.get(chatKey) || null : null;
		totalTokens += tokens;
		totalCost += cost;
		inputCost += num(entry.input_cost);
		outputCost += num(entry.output_cost);
		cacheHitTokens += num(entry.cache_hit_tokens);
		cacheMissTokens += num(entry.cache_miss_tokens);
		completionTotal += completion;
		if (entry.pricingSource === "unpriced") unpricedCount++;
		hourly[hour] += 1;
		if (hour >= 23 || hour < 5) nightCount++;
		if (dow === 0 || dow === 6) weekendCount++;
		monthly[month].requests += 1;
		monthly[month].tokens += tokens;
		monthly[month].cost += cost;
		let dayInfo = dayMap.get(day);
		if (!dayInfo) {
			dayInfo = {
				requests: 0,
				tokens: 0,
				cost: 0
			};
			dayMap.set(day, dayInfo);
		}
		dayInfo.requests += 1;
		dayInfo.tokens += tokens;
		dayInfo.cost += cost;
		const seconds = (hour - 6 + 24) % 24 * 3600 + date.getMinutes() * 60 + date.getSeconds();
		if (seconds > latestSeconds || seconds === latestSeconds && latestEntry && ts > num(latestEntry.timestamp)) {
			latestSeconds = seconds;
			latestEntry = entry;
		}
		if (!milestone1M) {
			runningTokens += tokens;
			if (runningTokens >= MILESTONE_TOKENS) milestone1M = {
				date: day,
				timestamp: ts
			};
		}
		if (prevModel !== null && model !== prevModel) switches++;
		prevModel = model;
		if (cost > mostExpensiveCost) {
			mostExpensiveCost = cost;
			mostExpensiveEntry = entry;
		}
		if (prompt > maxPrompt) {
			maxPrompt = prompt;
			maxPromptEntry = entry;
		}
		if (completion > maxCompletion) {
			maxCompletion = completion;
			maxCompletionEntry = entry;
		}
		if (num(entry.thinkTime) > maxThinkTime) {
			maxThinkTime = num(entry.thinkTime);
			maxThinkEntry = entry;
		}
		const interrupt = interruptKindOf(entry);
		if (interrupt === "user") userStopped++;
		else if (interrupt === "upstream") upstreamInterrupted++;
		if (isTruncatedOf(entry)) truncated++;
		if (isEstimatedEntry(entry)) estimatedCount++;
		thinkTimeMs += num(entry.thinkTime);
		thinkTokens += num(entry.thinkTokens);
		if (entry.streamed === true || entry.streamed === false) streamedKnown++;
		if (entry.streamed === true) streamedCount++;
		if (isReliablePerformanceSample(entry)) {
			reliablePerfCount++;
			const ttft = num(entry.ttft);
			if (ttft > 0) {
				ttftSum += ttft;
				ttftCount++;
				if (ttft < ttftMin) ttftMin = ttft;
				if (ttft > ttftMax) {
					ttftMax = ttft;
					maxTtft = ttft;
					maxTtftEntry = entry;
				}
			}
			const rate = num(entry.tokenRate);
			if (rate > 0) {
				rateSum += rate;
				rateCount++;
				if (rate > rateMax) {
					rateMax = rate;
					maxRate = rate;
					maxRateEntry = entry;
				}
			}
		}
		if (role && chatKey) {
			let r = roleAggs.get(role);
			if (!r) {
				r = {
					name: role,
					requests: 0,
					tokens: 0,
					cost: 0,
					sessions: /* @__PURE__ */ new Set(),
					days: /* @__PURE__ */ new Set(),
					firstAt: ts,
					lastAt: ts,
					firstDay: day,
					lastDay: day,
					newSessions: 0
				};
				roleAggs.set(role, r);
			}
			r.requests += 1;
			r.tokens += tokens;
			r.cost += cost;
			r.sessions.add(chatKey);
			r.days.add(day);
			if (ts < r.firstAt) {
				r.firstAt = ts;
				r.firstDay = day;
			}
			if (ts > r.lastAt) {
				r.lastAt = ts;
				r.lastDay = day;
			}
		}
		if (chatKey) {
			let s = sessionAggs.get(chatKey);
			if (!s) {
				s = {
					chatId: chatKey,
					chatName: "",
					nameTs: 0,
					roleName: role,
					requests: 0,
					tokens: 0,
					cost: 0,
					firstAt: ts,
					lastAt: ts,
					days: /* @__PURE__ */ new Set()
				};
				sessionAggs.set(chatKey, s);
			}
			s.requests += 1;
			s.tokens += tokens;
			s.cost += cost;
			s.days.add(day);
			if (ts < s.firstAt) s.firstAt = ts;
			if (ts > s.lastAt) s.lastAt = ts;
			const rawChatName = String(entry.chatName || "").trim();
			if (rawChatName && ts >= s.nameTs) {
				s.nameTs = ts;
				s.chatName = rawChatName;
			}
		}
		let m = modelAggs.get(model);
		if (!m) {
			m = {
				model,
				requests: 0,
				tokens: 0,
				cost: 0,
				firstAt: ts,
				lastAt: ts
			};
			modelAggs.set(model, m);
		}
		m.requests += 1;
		m.tokens += tokens;
		m.cost += cost;
		if (ts < m.firstAt) m.firstAt = ts;
		if (ts > m.lastAt) m.lastAt = ts;
		const origin = entry.requestOrigin;
		const kind = String(origin?.kind || "");
		const originLabel = String(origin?.label || "").trim();
		if (kind === "tavern") originCounts.tavern++;
		else if (kind === "extension") {
			originCounts.extension++;
			const label = originLabel || "未命名扩展";
			extCounts.set(label, (extCounts.get(label) || 0) + 1);
		} else if (kind === "script") {
			originCounts.script++;
			const label = originLabel || "未命名脚本";
			scriptCounts.set(label, (scriptCounts.get(label) || 0) + 1);
		} else originCounts.unknown++;
		const endpoint = String(entry.endpointLabel || "").trim();
		if (endpoint) endpointCounts.set(endpoint, (endpointCounts.get(endpoint) || 0) + 1);
		if (String(entry.origin || "") === "agent") {
			agentCount++;
			if (entry.agentRunId) agentRuns.add(String(entry.agentRunId));
			agentTurns += num(entry.agentModelTurns);
		}
	}
	const activeDays = dayMap.size;
	const totalRequests = sorted.length;
	report.totalRequests = totalRequests;
	report.totalTokens = totalTokens;
	report.totalCost = totalCost;
	report.activeDays = activeDays;
	report.firstUseAt = num(sorted[0].timestamp);
	report.lastUseAt = num(sorted[sorted.length - 1].timestamp);
	report.avgRequestsPerActiveDay = activeDays ? totalRequests / activeDays : 0;
	report.avgTokensPerActiveDay = activeDays ? totalTokens / activeDays : 0;
	report.avgCostPerActiveDay = activeDays ? totalCost / activeDays : 0;
	report.milestone1M = milestone1M;
	report.conversions = {
		threeBodyTimes: totalTokens / THREE_BODY_CHARS,
		milkTeaCups: totalCost / 15,
		threeBodyChars: THREE_BODY_CHARS,
		milkTeaPriceCny: 15
	};
	report.hourly = hourly;
	let peakHour = null;
	for (let h = 0; h < 24; h++) if (hourly[h] > 0 && (peakHour === null || hourly[h] > hourly[peakHour])) peakHour = h;
	report.peakHour = peakHour;
	report.nightRatio = totalRequests ? nightCount / totalRequests : 0;
	report.weekendRatio = totalRequests ? weekendCount / totalRequests : 0;
	report.monthly = monthly;
	const dailyRequests = {};
	for (const [date, info] of dayMap) dailyRequests[date] = info.requests;
	report.dailyRequests = dailyRequests;
	const dayKeys = Array.from(dayMap.keys()).sort();
	let peakTokenDay = null;
	let peakRequestDay = null;
	let mostExpensiveDay = null;
	for (const date of dayKeys) {
		const info = dayMap.get(date);
		if (!peakTokenDay || info.tokens > peakTokenDay.tokens) peakTokenDay = {
			date,
			tokens: info.tokens,
			requests: info.requests
		};
		if (!peakRequestDay || info.requests > peakRequestDay.requests) peakRequestDay = {
			date,
			requests: info.requests,
			tokens: info.tokens
		};
		if (info.cost > 0 && (!mostExpensiveDay || info.cost > mostExpensiveDay.cost)) mostExpensiveDay = {
			date,
			cost: info.cost
		};
	}
	report.peakTokenDay = peakTokenDay;
	report.peakRequestDay = peakRequestDay;
	let longestStreak = 0;
	let streakStart = null;
	let streakEnd = null;
	let curStart = dayKeys[0];
	let curLen = 1;
	for (let i = 1; i < dayKeys.length; i++) {
		if (dayDiff(dayKeys[i - 1], dayKeys[i]) === 1) curLen++;
		else {
			curStart = dayKeys[i];
			curLen = 1;
		}
		if (curLen > longestStreak) {
			longestStreak = curLen;
			streakStart = curStart;
			streakEnd = dayKeys[i];
		}
	}
	if (dayKeys.length && longestStreak === 0) {
		longestStreak = 1;
		streakStart = dayKeys[0];
		streakEnd = dayKeys[0];
	}
	report.longestActiveStreak = longestStreak;
	report.longestStreakRange = streakStart && streakEnd ? {
		start: streakStart,
		end: streakEnd
	} : null;
	if (latestEntry) {
		const d = new Date(num(latestEntry.timestamp));
		report.latestTime = {
			timestamp: num(latestEntry.timestamp),
			date: localDay(num(latestEntry.timestamp)),
			time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
		};
	}
	const highlightOf = (entry, value) => {
		const ts = num(entry.timestamp);
		const d = new Date(ts);
		const key = chatKeyOf(entry);
		const role = key ? chatRoleMap.get(key) || null : null;
		const session = key ? role || chatDisplayName.get(key) || displayKeyOf(key) : "未记录会话";
		return {
			timestamp: ts,
			date: localDay(ts),
			time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
			model: modelNameOf(entry),
			session,
			value
		};
	};
	const priorChatKeySet = new Set(priorChatIds);
	for (const s of sessionAggs.values()) if (s.roleName && !priorChatKeySet.has(s.chatId)) {
		const r = roleAggs.get(s.roleName);
		if (r) r.newSessions += 1;
	}
	const roleStats = Array.from(roleAggs.values()).map((r) => ({
		name: r.name,
		requests: r.requests,
		tokens: r.tokens,
		cost: r.cost,
		sessions: r.sessions.size,
		activeDays: r.days.size,
		firstAt: r.firstAt,
		lastAt: r.lastAt,
		spanDays: dayDiff(r.firstDay, r.lastDay) + 1,
		isNew: !priorRoles.has(r.name),
		newSessions: r.newSessions
	}));
	roleStats.sort((a, b) => b.requests - a.requests || b.tokens - a.tokens || a.name.localeCompare(b.name, "zh-CN"));
	const roleAward = (candidates, valueOf) => {
		let best = null;
		let bestValue = -1;
		for (const r of candidates) {
			const v = valueOf(r);
			if (v > bestValue) {
				bestValue = v;
				best = r;
			}
		}
		return best && bestValue > 0 ? {
			role: best,
			value: bestValue
		} : null;
	};
	report.roles = {
		count: roleStats.length,
		top: roleStats.slice(0, 5),
		awards: {
			bestPartner: roleAward(roleStats, (r) => r.requests),
			mostFlipped: roleAward(roleStats, (r) => r.activeDays),
			longest: roleAward(roleStats, (r) => r.spanDays),
			newcomer: roleAward(roleStats.filter((r) => r.isNew), (r) => r.requests),
			newChatter: roleAward(roleStats, (r) => r.newSessions)
		}
	};
	const sessionStats = Array.from(sessionAggs.values()).map((s) => {
		const firstDay = localDay(s.firstAt);
		const lastDay = localDay(s.lastAt);
		return {
			chatId: s.chatId,
			chatName: cleanChatName(s.chatName) || chatDisplayName.get(s.chatId) || displayKeyOf(s.chatId),
			roleName: s.roleName,
			requests: s.requests,
			tokens: s.tokens,
			cost: s.cost,
			firstAt: s.firstAt,
			lastAt: s.lastAt,
			spanDays: dayDiff(firstDay, lastDay) + 1,
			activeDays: s.days.size,
			share: totalRequests ? s.requests / totalRequests : 0
		};
	});
	const byRequests = sessionStats.slice().sort((a, b) => b.requests - a.requests || b.tokens - a.tokens);
	const byCost = sessionStats.filter((s) => s.cost > 0).sort((a, b) => b.cost - a.cost || b.requests - a.requests);
	const bySpan = sessionStats.slice().sort((a, b) => b.spanDays - a.spanDays || b.requests - a.requests);
	const topShareSession = sessionStats.slice().sort((a, b) => b.share - a.share || b.requests - a.requests)[0] || null;
	report.sessions = {
		count: sessionStats.length,
		topByRequests: byRequests[0] || null,
		topByCost: byCost[0] || null,
		topBySpan: bySpan[0] || null,
		topShare: topShareSession ? {
			session: topShareSession,
			ratio: topShareSession.share
		} : null,
		topTokenDay: peakTokenDay ? {
			date: peakTokenDay.date,
			tokens: peakTokenDay.tokens
		} : null
	};
	const modelStats = Array.from(modelAggs.values()).map((m) => ({
		model: m.model,
		requests: m.requests,
		tokens: m.tokens,
		cost: m.cost,
		requestShare: totalRequests ? m.requests / totalRequests : 0,
		tokenShare: totalTokens ? m.tokens / totalTokens : 0,
		avgTokensPerRequest: m.requests ? m.tokens / m.requests : 0,
		avgCostPerRequest: m.requests ? m.cost / m.requests : 0,
		firstAt: m.firstAt,
		lastAt: m.lastAt,
		isNew: !priorModels.has(m.model)
	}));
	modelStats.sort((a, b) => b.requests - a.requests || b.tokens - a.tokens || a.model.localeCompare(b.model, "zh-CN"));
	const currentModelSet = new Set(modelStats.map((m) => m.model));
	let oldLove = null;
	for (const [model, count] of priorModelCounts) {
		if (currentModelSet.has(model)) continue;
		if (!oldLove || count > oldLove.requests) oldLove = {
			model,
			requests: count
		};
	}
	const newFavorite = modelStats.filter((m) => m.isNew).sort((a, b) => b.requests - a.requests || b.tokens - a.tokens)[0] || null;
	const efficient = modelStats.filter((m) => m.requests >= 3 && m.avgTokensPerRequest > 0).sort((a, b) => b.avgTokensPerRequest - a.avgTokensPerRequest || b.requests - a.requests)[0] || null;
	report.models = {
		count: modelStats.length,
		top: modelStats.slice(0, 5),
		topShare: modelStats.length && totalRequests ? modelStats[0].requests / totalRequests : 0,
		topModel: modelStats[0] || null,
		newFavorite,
		oldLove,
		switches,
		efficient: efficient ? {
			model: efficient.model,
			avgTokensPerRequest: efficient.avgTokensPerRequest,
			requests: efficient.requests
		} : null
	};
	const cacheTotal = cacheHitTokens + cacheMissTokens;
	report.billing = {
		totalCost,
		inputCost,
		outputCost,
		cacheHitTokens,
		cacheMissTokens,
		cacheHitRate: cacheTotal ? cacheHitTokens / cacheTotal : 0,
		unpricedCount,
		avgCostPerRequest: totalRequests ? totalCost / totalRequests : 0,
		avgCostPerActiveDay: activeDays ? totalCost / activeDays : 0,
		mostExpensiveDay,
		mostExpensiveRequest: mostExpensiveEntry ? highlightOf(mostExpensiveEntry, mostExpensiveCost) : null,
		monthlyCost: monthly.map((m) => m.cost)
	};
	report.health = {
		reliablePerfCount,
		streamedCount,
		streamedKnown,
		streamedRatio: streamedKnown ? streamedCount / streamedKnown : null,
		ttft: ttftCount ? {
			avg: ttftSum / ttftCount,
			min: ttftMin,
			max: ttftMax,
			count: ttftCount
		} : null,
		rate: rateCount ? {
			avg: rateSum / rateCount,
			max: rateMax,
			count: rateCount
		} : null,
		thinkTimeMs,
		thinkTokens,
		thinkTokenRatio: completionTotal ? thinkTokens / completionTotal : 0,
		userStopped,
		upstreamInterrupted,
		truncated,
		estimatedCount,
		estimatedRatio: totalRequests ? estimatedCount / totalRequests : 0
	};
	report.moments = {
		mostExpensive: mostExpensiveEntry ? highlightOf(mostExpensiveEntry, mostExpensiveCost) : null,
		biggestContext: maxPromptEntry ? highlightOf(maxPromptEntry, maxPrompt) : null,
		longestAnswer: maxCompletionEntry ? highlightOf(maxCompletionEntry, maxCompletion) : null,
		fastest: maxRateEntry ? highlightOf(maxRateEntry, maxRate) : null,
		slowestFirstToken: maxTtftEntry ? highlightOf(maxTtftEntry, maxTtft) : null,
		longestThink: maxThinkEntry ? highlightOf(maxThinkEntry, maxThinkTime) : null,
		latestHour: latestEntry ? highlightOf(latestEntry, latestSeconds) : null,
		mostIntenseDay: peakRequestDay ? {
			date: peakRequestDay.date,
			requests: peakRequestDay.requests
		} : null
	};
	report.origin = {
		total: totalRequests,
		counts: originCounts,
		topExtensions: topEntries(extCounts, 3),
		topScripts: topEntries(scriptCounts, 3),
		topEndpoints: topEntries(endpointCounts, 3),
		endpointCount: endpointCounts.size,
		agent: agentCount > 0 ? {
			count: agentCount,
			runs: agentRuns.size,
			turns: agentTurns
		} : null
	};
	const nightScore = Math.min(100, Math.round(nightCount / totalRequests * 100));
	const loyalScore = Math.min(100, Math.round((modelStats[0]?.requests || 0) / totalRequests * 100));
	const longScore = Math.min(100, Math.round(Math.min(1, longestStreak / 30) * 100));
	const cacheScore = cacheTotal ? Math.min(100, Math.round(cacheHitTokens / cacheTotal * 100)) : 0;
	const broadScore = Math.min(100, Math.round(Math.min(1, (modelStats.length + roleStats.length) / 10) * 100));
	const scores = [
		{
			key: "night",
			label: "熬夜",
			value: nightScore
		},
		{
			key: "loyal",
			label: "专一",
			value: loyalScore
		},
		{
			key: "long",
			label: "长情",
			value: longScore
		},
		{
			key: "cache",
			label: "缓存",
			value: cacheScore
		},
		{
			key: "broad",
			label: "广度",
			value: broadScore
		}
	];
	const tags = [];
	if (nightScore >= 45) tags.push("熬夜冠军");
	else if (nightScore >= 25) tags.push("夜行生物");
	if (loyalScore >= 60) tags.push("从一而终");
	else if (loyalScore >= 35) tags.push("专一选手");
	if (longScore >= 50) tags.push("长情选手");
	if (cacheScore >= 60) tags.push("缓存大师");
	else if (cacheScore >= 30) tags.push("省钱小能手");
	if (broadScore >= 60) tags.push("模型收藏家");
	else if (broadScore >= 35) tags.push("好奇心旺盛");
	for (const tag of [
		"稳扎稳打",
		"细水长流",
		"偶尔上头",
		"松弛有度"
	]) {
		if (tags.length >= 3) break;
		if (!tags.includes(tag)) tags.push(tag);
	}
	const finalTags = tags.slice(0, 5);
	const topScore = scores.slice().sort((a, b) => b.value - a.value)[0];
	const dimensionText = {
		night: {
			keyword: "夜行生物",
			summary: "凌晨的灯比白天还亮，AI 陪你熬过了不少夜。"
		},
		loyal: {
			keyword: "从一而终",
			summary: "认准一个模型就一路用到底，换模型这件事你向来谨慎。"
		},
		long: {
			keyword: "长情选手",
			summary: `连续 ${longestStreak} 天不断档，陪伴这件事你从不敷衍。`
		},
		cache: {
			keyword: "缓存大师",
			summary: "缓存命中率刷得漂亮，省钱这件事你是认真的。"
		},
		broad: {
			keyword: "模型收藏家",
			summary: `${modelStats.length} 个模型、${roleStats.length} 位角色，你的好奇心从没掉线。`
		}
	};
	const useDimension = topScore && topScore.value >= 25 ? topScore.key : null;
	report.persona = {
		tags: finalTags,
		scores,
		summary: useDimension ? dimensionText[useDimension].summary : "不疾不徐，按自己的节奏和 AI 聊了一年。",
		keyword: useDimension ? dimensionText[useDimension].keyword : "稳扎稳打"
	};
	report.closing = {
		summary: `${year} 年，你在 ${roleStats.length ? `${roleStats.length} 位角色、` : ""}${sessionStats.length} 个会话里留下了 ${totalRequests} 次请求，攒下 ${totalTokens} tokens，也把 ${activeDays} 天过得有声有色。`,
		blessing: "新的一年，愿你少熬夜、多命中缓存，想聊的角色永远在线。"
	};
	return report;
}
//#endregion
export { isAnnualBannerOpen as i, buildAnnualReport as n, hasAnnualHistory as r, annualReportYear as t };
