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
export { isReliableCacheSample as a, matchesRequestType as c, isTruncatedOf as d, isEstimatedEntry as i, requestTypeKeysOf as l, interruptKindOf as n, isReliableForecastSample as o, isConversationEntry as r, isReliablePerformanceSample as s, REQUEST_TYPE_KEYS as t, isTruncatedFinish as u };
