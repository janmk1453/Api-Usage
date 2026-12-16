export type HistoryEntry = {
  /**
   * v2 分片库的稳定主键（records/stats 的 keyPath）。
   * 旧记录迁移时生成，新记录入库时生成；旧版扩展不识别该字段，会原样透传。
   */
  id?: string;
  timestamp: number;
  model: string;
  /** 模型原始名称；仅在与规范化名称不同时保留 */
  rawModel?: string | null;
  /** 内部请求关联标识，用于合并 fetch 与生成结束双路径 */
  requestId?: string | null;
  /**
   * 详情原文库键（即 requestId）。有值时详情页去 api_usage_detail_db 读完整请求体/
   * 请求头/响应原文/raw 用量；为空或读不到（旧记录、归档失败、已被淘汰）时回退到本条记录内的摘要。
   */
  detailKey?: string | null;
  prompt_tokens: number;
  cache_hit_tokens: number;
  cache_miss_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  input_cost: number;
  output_cost: number;
  cost: number;
  cache_hit_rate: number;
  priceType: string;
  raw_usage?: unknown;
  messages?: unknown[];
  fullRequest?: unknown;
  fullResponse?: unknown;
  duration?: number;
  tokenRate?: number;
  /** 速率是估算值时记口径：duration 按「输出 ÷（总耗时 − 首字）」；prefill 为旧版本口径（已停用）；空即有实测值 */
  rateEstimated?: 'prefill' | 'duration' | null;
  ttft?: number;
  /** 本轮是否为真实流式；false 表示非流式或上游一次性返回，速率与 TTFT 均不可信 */
  streamed?: boolean | null;
  thinkTime?: number;
  thinkTokens?: number;
  /** SSE 最后一个非 null 的 choices[0].finish_reason；非正常结束（length / content_filter / sensitive 等）视为截断 */
  finishReason?: string | null;
  isTruncated?: boolean;
  chatId?: string | null;
  chatName?: string | null;
  /** 酒馆接入类型，对应 chat_completion_source */
  sourceType?: string | null;
  /** 接入地址的本地短哈希；旧记录为空 */
  endpointId?: string | null;
  /** 规范化后的接入地址；官方接口使用明确名称 */
  endpointLabel?: string | null;
  /** 酒馆密钥条目的本地稳定标识；未识别时为空 */
  credentialId?: string | null;
  /** 不包含明文密钥的展示名称 */
  credentialLabel?: string | null;
  /** 请求归属的钱包标识；旧记录为空 */
  walletId?: string | null;
  /** 本次费用的计价来源 */
  pricingSource?: 'wallet' | 'builtin' | 'legacy' | 'legacy-unassigned' | 'legacy-match' | 'unpriced';
  /** 旧数据同名校验价来源钱包；仅迁移时写入，新请求不写 */
  legacyPricingWalletId?: string | null;
  /** 旧数据同名校验价来源模型名 */
  legacyPricingModel?: string | null;

  // ---- 用量来源与中断（可选，缺省即上游真实用量、未中断） ----
  /** 用量来源：upstream 上游返回 / estimated 本地估算；无值等同 upstream */
  usageSource?: 'upstream' | 'estimated';
  /** 本轮是否被中断：user 用户手动停止 / upstream 上游故障或网络断开 */
  interrupted?: 'user' | 'upstream' | null;
  /** 中断或估算的原因原文（截断，仅排查用） */
  interruptReason?: string | null;
  /** 模型名是否回退得到（未取到上游真实模型名） */
  modelFallback?: boolean;
  /** 估算方法：tavern-token-count / tavern-tokenizer / char-heuristic */
  estimateMethod?: string | null;
  /** 估算口径版本，见 services/token-estimate.ts#ESTIMATE_VERSION */
  estimateVersion?: number | null;
  /** 请求侧字符规模（只存数字，不含正文） */
  promptChars?: number | null;
  /** 输出侧字符规模（正文 + 思维链，只存数字） */
  outputChars?: number | null;
  /** 估算时无法区分缓存命中，命中量按 0 处理 */
  estimateCacheUnknown?: boolean;
  /** 费用基于估算 token 计算 */
  costEstimated?: boolean;

  // ---- 记录来源（可选，缺省即常规对话；旧记录不迁移） ----
  /** 记录来源：常规对话 / TauriTavern Agent 模式；无值等同 'chat' */
  origin?: 'chat' | 'agent';
  /** Agent 模式 Run 标识；有值时作为唯一幂等键 */
  agentRunId?: string | null;
  agentProfileId?: string | null;
  /** Run 终态：completed / partial_success / cancelled / failed */
  agentStatus?: string | null;
  /** 实际参与计费的模型回合数 */
  agentModelTurns?: number | null;
  /** 含子 Agent 的 Invocation 数 */
  agentInvocationCount?: number | null;
  /** TauriTavern 稳定聊天 ID（重命名不变） */
  agentStableChatId?: string | null;
  /** 最后一次提交所在的聊天楼层 */
  agentMessageIndex?: number | null;
  /** 生成类型：normal / regenerate / swipe … */
  agentGenerationType?: string | null;
  /** 是否有内容提交到聊天（失败/取消可能为 false） */
  agentCommitted?: boolean | null;
  /** 采集是否不完整（超时、回合读取失败、事件截断） */
  agentPartial?: boolean | null;
  /** 耗时口径来源 */
  agentTimingSource?: 'events' | null;
  /**
   * 请求发起方：谁调用的 fetch（扩展 / 脚本 / 酒馆主界面）。
   * 只认调用栈，不看请求体；旧记录无此字段即「未识别」，不回填、不迁移。
   */
  requestOrigin?: RequestOrigin | null;
};

/** 请求发起方种类：扩展直连 / iframe 脚本 / 酒馆主界面 / 认不出 */
export type RequestOriginKind = 'extension' | 'script' | 'tavern' | 'unknown';

export interface RequestOrigin {
  kind: RequestOriginKind;
  /** 判定依据（命中的栈帧原文或 srcdoc 地址），仅用于展示与排查 */
  id: string;
  /** 展示名：扩展目录名 / 脚本宿主 / 酒馆主界面 */
  label: string;
}

/** addEntry 的附加记录元信息（用量来源、中断、估算口径） */
export type EntryMeta = {
  usageSource?: 'upstream' | 'estimated';
  interrupted?: 'user' | 'upstream' | null;
  interruptReason?: string | null;
  modelFallback?: boolean;
  estimateMethod?: string | null;
  estimateVersion?: number | null;
  promptChars?: number | null;
  outputChars?: number | null;
  estimateCacheUnknown?: boolean;
  costEstimated?: boolean;
  /** 请求发起方（由 fetch 包装当场抓栈得出，落库即固化） */
  requestOrigin?: RequestOrigin | null;
};

export type Save = {
  name: string;
  character: string;
  startTime: number;
  _mtime?: number;
  total_tokens: number;
  total_cost: number;
  input_tokens: number;
  output_tokens: number;
  cache_hit_tokens: number;
  cache_miss_tokens: number;
  input_cost: number;
  output_cost: number;
  rounds: number;
  history: HistoryEntry[];
  customBalance?: string | null;
};
