import type { PeakHour } from './settings';

export type WalletCurrency = 'CNY' | 'USD';
export type WalletKind = 'official' | 'relay';
export type WalletBalanceMode = 'manual' | 'auto';
export type WalletModelSource = 'builtin' | 'manual' | 'sync' | 'discovered';
export type WalletPriceTier = {
  hit: number;
  miss: number;
  output: number;
};
export type WalletPriceRule = {
  usePeakPricing: boolean;
  offpeak: WalletPriceTier;
  peak: WalletPriceTier;
  priceConfigured: boolean;
};
/** 套餐额度窗口（本地估算口径） */
export type WalletPlanWindow = {
  id: '5h' | '7d' | '1m' | 'custom';
  label: string;
  unit: 'token' | 'cost' | 'request';
  limit: number;
  resetMode: 'rolling' | 'calendar';
  /** resetMode=rolling 且 id=custom 时的滚动小时数 */
  hours?: number;
};

/** 远端查询到的套餐用量快照 */
export type PlanQuotaSnapshot = {
  id: string;
  label: string;
  unit: 'percent' | 'count' | 'cost' | 'token';
  used: number | null;
  limit: number | null;
  remaining: number | null;
  resetAt: number | null;
  source: 'remote';
  checkedAt: number;
};

/** 套餐额度（只在钱包页展示，仅供展示参考，不参与计费与导出） */
export type WalletPlan = {
  enabled: boolean;
  label?: string;
  windows: WalletPlanWindow[];
  remote?: PlanQuotaSnapshot[];
  remoteAt?: number | null;
  remoteError?: string | null;
};

export type WalletBalance = {
  /** 余额查询适配器 id；空则由地址自动识别 */
  adapter?: string | null;
  /** new-api 等需要的用户 ID（New-Api-User 头） */
  userId?: string | null;
  mode: WalletBalanceMode;
  amount: string | null;
  currency: WalletCurrency;
  primaryCredentialId: string | null;
  lastCalibrated: number | null;
};
export type WalletCredentialObservation = {
  id: string;
  label: string;
  lastSeen: number;
};
/** 价格同步时命中的供应商目录模型（用于审计「这条价格是哪来的」） */
export type WalletPriceMatch = {
  provider: string;
  catalogModel: string;
  /** 模糊匹配置信度 0–1，1 表示归一化后完全相等 */
  score: number;
  matchedAt: number;
};

export type WalletModel = {
  id: string;
  sourceModel: string;
  model: string;
  aliases: string[];
  /** 模型上下文上限；未配置时由内置能力表推断 */
  contextLimit?: number | null;
  /** 上下文上限是否为用户手动设置；false/缺省表示自动推断 */
  contextLimitManual?: boolean;
  price: WalletPriceRule;
  source: WalletModelSource;
  locked: boolean;
  /** 最近一次价格同步的匹配信息；无则为 null */
  priceMatch?: WalletPriceMatch | null;
  /** 旧版本「全量灌入」遗留的同步条目：默认不在列表中显示，可直接删除 */
  hidden?: boolean;
  discoveredAt: number;
  lastSeen: number;
  updatedAt: number;
};
export type WalletConfig = {
  id: string;
  name: string;
  kind: WalletKind;
  sourceType: string | null;
  endpointId: string | null;
  endpointLabel: string | null;
  endpointDisplay: string | null;
  catalogProvider: string | null;
  balance: WalletBalance;
  peakHours: PeakHour[];
  weekendOffpeak: boolean;
  credentials: WalletCredentialObservation[];
  models: WalletModel[];
  /** 套餐额度（CodePlan 类），仅展示用 */
  plan?: WalletPlan;
  collapsed: boolean;
  createdAt: number;
  updatedAt: number;
  lastUsedAt: number | null;
  legacyPricingImported?: boolean;
};

export const DEEPSEEK_WALLET_ID = 'wallet:deepseek-official';

/**
 * 价格同步的模型目录清单：models.dev 里**厂商自营**的那些目录（不含 OpenRouter / Groq /
 * SiliconFlow 这类聚合渠道）。**数组顺序就是同名模型跨厂商出现时的取价优先级**——
 * 官方直营目录在前、国内站先于海外站、云平台托管目录垫底，这样 `glm-5.4` 取的是智谱官方价，
 * 而不是阿里云 / 腾讯云 / 华为云转售的同一模型价格。
 */
export const WALLET_CATALOG_PROVIDERS: Array<{ id: string; label: string }> = [
  { id: 'deepseek', label: 'DeepSeek' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'google', label: 'Google' },
  { id: 'xai', label: 'xAI' },
  { id: 'mistral', label: 'Mistral' },
  { id: 'moonshotai-cn', label: 'Kimi（月之暗面）' },
  { id: 'moonshotai', label: 'Moonshot AI' },
  { id: 'zhipuai', label: '智谱 AI' },
  { id: 'zai', label: 'Z.AI' },
  { id: 'minimax-cn', label: 'MiniMax（国内）' },
  { id: 'minimax', label: 'MiniMax' },
  { id: 'xiaomi', label: '小米 MiMo' },
  { id: 'longcat', label: '美团 LongCat' },
  { id: 'bailing', label: '蚂蚁百灵' },
  { id: 'stepfun', label: '阶跃星辰' },
  { id: 'stepfun-ai', label: 'StepFun' },
  { id: 'inception', label: 'Inception' },
  { id: 'liquid', label: 'Liquid AI' },
  { id: 'arcee', label: 'Arcee' },
  { id: 'meta', label: 'Meta' },
  { id: 'upstage', label: 'Upstage' },
  { id: 'cohere', label: 'Cohere' },
  { id: 'alibaba-cn', label: '阿里云百炼（千问）' },
  { id: 'alibaba', label: 'Alibaba' },
  { id: 'volcengine', label: '火山方舟（豆包）' },
  { id: 'byteplus', label: 'BytePlus' },
  { id: 'tencent-tokenhub', label: '腾讯混元' },
  { id: 'huawei-maas', label: '华为盘古' },
];

export function isFirstPartyCatalogProvider(value: unknown): boolean {
  const id = String(value || '').trim().toLowerCase();
  return WALLET_CATALOG_PROVIDERS.some((provider) => provider.id === id);
}

export function defaultCatalogProvider(sourceType: string | null | undefined): string | null {
  const key = String(sourceType || '').trim().toLowerCase();
  const map: Record<string, string> = {
    deepseek: 'deepseek',
    openai: 'openai',
    claude: 'anthropic',
    makersuite: 'google',
    vertexai: 'google',
    mistralai: 'mistral',
    xai: 'xai',
    moonshot: 'moonshotai',
    zai: 'zai',
    minimax: 'minimax',
    cohere: 'cohere',
  };
  return map[key] || null;
}

export function walletCurrencyOrDefault(value: unknown): WalletCurrency {
  return String(value || '').trim().toUpperCase() === 'USD' ? 'USD' : 'CNY';
}

// 自动识别出的模型（source='discovered'）默认不启用峰谷计价：
// 中转/第三方接入通常只有一个价格，勾上峰谷会让价格只按低谷时段命中。
// 只影响新建的规则；已有钱包里的模型走 normalizeWalletPriceRule，保留用户原有设置。
export function emptyWalletPriceRule(): WalletPriceRule {
  return {
    usePeakPricing: false,
    offpeak: { hit: 0, miss: 0, output: 0 },
    peak: { hit: 0, miss: 0, output: 0 },
    priceConfigured: false,
  };
}
