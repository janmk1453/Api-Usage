/**
 * 年度分享卡数据层：内容块开关、年度数据勾选、文案归一与卡片文案模型。
 *
 * - 参考本地 2026LOG 发布版的「自定义分享卡」：勾选要上卡的内容块（称号 / 署名 / 关键词 / 最活跃角色卡 /
 *   最常用模型 / 成就 / 结尾寄语）与年度数据数字，再写署名与结尾寄语；
 * - 只从已有年度报告与酒馆年度数据里取值，不新增采集、不伪造 0；
 * - 配置是纯数据（不落盘、不联网），绘制与配色在 ui/annual-share.ts（canvas 需要固定色值）。
 */
import { formatMoney } from '../services/currency';
import { formatTokenCompact } from './token-format';
import { buildAnnualBadges, type AnnualBadge } from './annual-achievements';
import type { AnnualReport } from './annual-report';
import type { AnnualTavernData } from './tavern-year';

export const SHARE_TEMPLATE_IDS = ['neon', 'paper', 'ticket', 'grid'] as const;
export type AnnualShareTemplateId = (typeof SHARE_TEMPLATE_IDS)[number];
export const SHARE_TEMPLATE_NAMES: Record<AnnualShareTemplateId, string> = {
  neon: '霓虹夜行',
  paper: '日光纸感',
  ticket: '热感小票',
  grid: '赛博网格',
};

/** 卡片上可勾选的年度数据（顺序即面板顺序） */
export const SHARE_STAT_IDS = ['roles', 'sessions', 'requests', 'days', 'tokens', 'cost'] as const;
export type AnnualShareStatId = (typeof SHARE_STAT_IDS)[number];
export const SHARE_STAT_CHIP: Record<AnnualShareStatId, string> = {
  roles: '角色数',
  sessions: '会话数',
  requests: '请求数',
  days: '活跃天数',
  tokens: '总 token 数',
  cost: '总花费',
};

export const SHARE_AUTHOR_MAX = 20;
export const SHARE_CLOSING_MAX = 32;
export const SHARE_KEYWORD_MAX = 6;
export const SHARE_CLOSING_DEFAULT = '2027，下一页见。';
export const SHARE_WHY_FALLBACK = '一页纸，装下这一年活过的世界。';
export const SHARE_CLOSING_LINE_FALLBACK = '这一年，你一直在这里。';
/** 页脚品牌行（年份在绘制时拼在最前） */
export const SHARE_FOOTER = 'SillyTavern / TauriTavern · 年度报告 · Api-Usage';

/** 内容块开关的键 */
export type AnnualShareBlockKey =
  | 'identity'
  | 'author'
  | 'keywords'
  | 'topRole'
  | 'topModel'
  | 'achievements'
  | 'closing';

export interface AnnualShareConfig {
  template: AnnualShareTemplateId;
  /** 年度称号（主标题 + 副标题） */
  identity: boolean;
  /** 自定义署名开关（输入非空名字时自动打开） */
  author: boolean;
  authorName: string;
  /** 年度关键词（最多 6 个） */
  keywords: boolean;
  keywordWords: string[];
  /** 最活跃角色卡 */
  topRole: boolean;
  /** 最常用的模型 */
  topModel: boolean;
  /** 年度成就 */
  achievements: boolean;
  badgeIds: string[];
  /** 结尾寄语 */
  closing: boolean;
  closingText: string;
  stats: Record<AnnualShareStatId, boolean>;
}

export interface AnnualShareKeyword {
  word: string;
  count: number;
}

export interface AnnualShareInfo {
  label: string;
  value: string;
}

export interface AnnualShareStatText {
  value: string;
  label: string;
}

/** 卡片可用的全部候选内容（由年度报告与酒馆年度数据算出） */
export interface AnnualShareContext {
  identityTitle: string;
  identityWhy: string;
  topRole: AnnualShareInfo | null;
  topModel: AnnualShareInfo | null;
  keywords: AnnualShareKeyword[];
  badges: AnnualBadge[];
  stats: Record<AnnualShareStatId, AnnualShareStatText>;
  closingLine: string;
}

/** 交给绘制层的卡片文案模型 */
export interface AnnualShareCardModel {
  year: number;
  title: string;
  subtitle: string;
  authorLine: string;
  stats: AnnualShareStatText[];
  info: AnnualShareInfo[];
  words: AnnualShareKeyword[];
  badges: { icon: string; name: string }[];
  closing: { line: string; text: string } | null;
}

function intText(n: number): string {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v).toLocaleString('zh-CN') : '0';
}

function moneyText(cny: number): string {
  try {
    return formatMoney(Number.isFinite(cny) ? cny : 0, 2);
  } catch {
    return '—';
  }
}

/** 单行文案清洗：去控制字符、压空白、按字符数截断 */
export function cleanShareText(raw: unknown, max: number): string {
  const text = typeof raw === 'string' ? raw : '';
  const flat = text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  const limit = Math.max(1, Math.floor(max));
  const chars = Array.from(flat);
  return chars.length > limit ? chars.slice(0, limit).join('') : flat;
}

export function defaultShareConfig(): AnnualShareConfig {
  return {
    template: 'neon',
    identity: true,
    author: false,
    authorName: '',
    keywords: false,
    keywordWords: [],
    topRole: false,
    topModel: false,
    achievements: false,
    badgeIds: [],
    closing: true,
    closingText: SHARE_CLOSING_DEFAULT,
    stats: { roles: true, sessions: true, requests: true, days: true, tokens: false, cost: false },
  };
}

export const DEFAULT_SHARE_CONFIG: AnnualShareConfig = defaultShareConfig();

export function shareStatText(report: AnnualReport, id: AnnualShareStatId): AnnualShareStatText {
  const r = report || ({} as AnnualReport);
  switch (id) {
    case 'roles':
      return { value: intText(r.roles?.count ?? 0), label: '位角色' };
    case 'sessions':
      return { value: intText(r.sessions?.count ?? 0), label: '条会话' };
    case 'requests':
      return { value: intText(r.totalRequests ?? 0), label: '次请求' };
    case 'days':
      return { value: intText(r.activeDays ?? 0), label: '天活跃' };
    case 'tokens':
      return { value: formatTokenCompact(r.totalTokens ?? 0), label: 'tokens' };
    case 'cost':
      return { value: moneyText(r.totalCost ?? 0), label: '' };
    default:
      return { value: '0', label: '' };
  }
}

export function shareContextOf(report: AnnualReport, tavern: AnnualTavernData | null): AnnualShareContext {
  const r = report || ({} as AnnualReport);
  const year = Number(r.year) || 2026;
  const keyword = cleanShareText(r.persona?.keyword, 24);
  const why = cleanShareText(r.persona?.summary, 80);
  const topRoleStat = Array.isArray(r.roles?.top) ? r.roles.top[0] : undefined;
  const topModelStat = r.models?.topModel || null;
  const words: AnnualShareKeyword[] = (Array.isArray(tavern?.words) ? tavern!.words : [])
    .slice(0, SHARE_KEYWORD_MAX)
    .map((w) => ({ word: cleanShareText(w?.word, 20), count: Number(w?.count) || 0 }))
    .filter((w) => w.word && w.count > 0);
  const stats = {} as Record<AnnualShareStatId, AnnualShareStatText>;
  for (const id of SHARE_STAT_IDS) stats[id] = shareStatText(r, id);
  const roles = Number(r.roles?.count) || 0;
  return {
    identityTitle: keyword || '我的 ' + year,
    identityWhy: why || SHARE_WHY_FALLBACK,
    topRole: topRoleStat
      ? { label: '最活跃角色卡', value: cleanShareText(topRoleStat.name, 24) + ' · ' + intText(topRoleStat.requests) + ' 次请求' }
      : null,
    topModel: topModelStat
      ? { label: '最常用的模型', value: cleanShareText(topModelStat.model, 32) + ' · ' + intText(topModelStat.requests) + ' 次请求' }
      : null,
    keywords: words,
    badges: buildAnnualBadges(r, tavern),
    stats,
    closingLine: roles > 0 ? '这一年，你在 ' + intText(roles) + ' 个角色的世界里活过。' : SHARE_CLOSING_LINE_FALLBACK,
  };
}

export function normalizeShareConfig(raw: Partial<AnnualShareConfig> | null | undefined, ctx: AnnualShareContext): AnnualShareConfig {
  const base = defaultShareConfig();
  const src: any = raw && typeof raw === 'object' ? raw : {};
  const template = (SHARE_TEMPLATE_IDS as readonly string[]).indexOf(src.template) >= 0 ? (src.template as AnnualShareTemplateId) : base.template;
  const bool = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);
  const wordPool = (ctx?.keywords || []).map((k) => k.word);
  const words: string[] = [];
  if (Array.isArray(src.keywordWords)) {
    for (const item of src.keywordWords) {
      if (typeof item !== 'string' || wordPool.indexOf(item) < 0 || words.indexOf(item) >= 0) continue;
      words.push(item);
      if (words.length >= SHARE_KEYWORD_MAX) break;
    }
  }
  const badgePool = (ctx?.badges || []).map((b) => b.id);
  const badgeIds: string[] = [];
  if (Array.isArray(src.badgeIds)) {
    for (const item of src.badgeIds) {
      if (typeof item !== 'string' || badgePool.indexOf(item) < 0 || badgeIds.indexOf(item) >= 0) continue;
      badgeIds.push(item);
    }
  }
  const stats = {} as Record<AnnualShareStatId, boolean>;
  for (const id of SHARE_STAT_IDS) stats[id] = bool(src.stats && src.stats[id], base.stats[id]);
  return {
    template,
    identity: bool(src.identity, base.identity),
    author: bool(src.author, base.author),
    authorName: cleanShareText(src.authorName, SHARE_AUTHOR_MAX),
    keywords: bool(src.keywords, base.keywords),
    keywordWords: words,
    topRole: bool(src.topRole, base.topRole),
    topModel: bool(src.topModel, base.topModel),
    achievements: bool(src.achievements, base.achievements),
    badgeIds,
    closing: bool(src.closing, base.closing),
    closingText: src.closingText == null ? base.closingText : cleanShareText(src.closingText, SHARE_CLOSING_MAX),
    stats,
  };
}

function cloneConfig(config: AnnualShareConfig): AnnualShareConfig {
  return {
    ...config,
    keywordWords: config.keywordWords.slice(),
    badgeIds: config.badgeIds.slice(),
    stats: { ...config.stats },
  };
}

/** 勾选 / 取消一个内容块；成就与关键词首次打开时自动补全默认子项 */
export function applyShareBlock(config: AnnualShareConfig, key: AnnualShareBlockKey, checked: boolean, ctx: AnnualShareContext): AnnualShareConfig {
  const next = cloneConfig(config);
  next[key] = checked;
  if (key === 'achievements' && checked && next.badgeIds.length === 0) {
    next.badgeIds = (ctx?.badges || []).map((b) => b.id);
  }
  if (key === 'keywords' && checked && next.keywordWords.length === 0) {
    next.keywordWords = (ctx?.keywords || []).slice(0, SHARE_KEYWORD_MAX).map((k) => k.word);
  }
  return next;
}

/** 输入署名：名字非空就自动打开署名开关（与发布版一致，清空后不自动关闭） */
export function applyShareAuthor(config: AnnualShareConfig, raw: unknown): AnnualShareConfig {
  const name = cleanShareText(raw, SHARE_AUTHOR_MAX);
  const next = cloneConfig(config);
  next.authorName = name;
  if (name.trim()) next.author = true;
  return next;
}

export function applyShareClosing(config: AnnualShareConfig, raw: unknown): AnnualShareConfig {
  const next = cloneConfig(config);
  next.closingText = cleanShareText(raw, SHARE_CLOSING_MAX);
  return next;
}

export function toggleShareStat(config: AnnualShareConfig, id: AnnualShareStatId, checked: boolean): AnnualShareConfig {
  const next = cloneConfig(config);
  next.stats[id] = checked;
  return next;
}

export function toggleShareWord(config: AnnualShareConfig, word: string, checked: boolean): AnnualShareConfig {
  const next = cloneConfig(config);
  const list = next.keywordWords.filter((w) => w !== word);
  if (checked && list.length < SHARE_KEYWORD_MAX) list.push(word);
  next.keywordWords = list;
  return next;
}

export function toggleShareBadge(config: AnnualShareConfig, id: string, checked: boolean): AnnualShareConfig {
  const next = cloneConfig(config);
  const list = next.badgeIds.filter((b) => b !== id);
  if (checked) list.push(id);
  next.badgeIds = list;
  return next;
}

export function shareKeywordChips(ctx: AnnualShareContext, config: AnnualShareConfig): AnnualShareKeyword[] {
  const picked = config.keywordWords || [];
  return (ctx?.keywords || []).filter((k) => picked.indexOf(k.word) >= 0);
}

export function shareBadgeChips(ctx: AnnualShareContext, config: AnnualShareConfig): AnnualBadge[] {
  const picked = config.badgeIds || [];
  return (ctx?.badges || []).filter((b) => picked.indexOf(b.id) >= 0);
}

export function shareStatChips(ctx: AnnualShareContext, config: AnnualShareConfig): AnnualShareStatText[] {
  return SHARE_STAT_IDS.filter((id) => config.stats && config.stats[id]).map((id) => ctx.stats[id]);
}

/** 卡片上最终要画什么（纯函数，绘制层只读这个模型） */
export function shareCardModel(report: AnnualReport, ctx: AnnualShareContext, config: AnnualShareConfig): AnnualShareCardModel {
  const year = Number(report?.year) || 2026;
  const info: AnnualShareInfo[] = [];
  if (config.topRole && ctx.topRole) info.push(ctx.topRole);
  if (config.topModel && ctx.topModel) info.push(ctx.topModel);
  const authorName = config.author ? cleanShareText(config.authorName, SHARE_AUTHOR_MAX) : '';
  return {
    year,
    title: config.identity ? ctx.identityTitle : '我的 ' + year,
    subtitle: config.identity ? ctx.identityWhy : SHARE_WHY_FALLBACK,
    authorLine: authorName ? '—— ' + authorName : '',
    stats: shareStatChips(ctx, config),
    info,
    words: config.keywords ? shareKeywordChips(ctx, config) : [],
    badges: config.achievements ? shareBadgeChips(ctx, config).map((b) => ({ icon: b.icon || '🏅', name: b.name })) : [],
    closing: config.closing ? { line: ctx.closingLine, text: (config.closingText || '').trim() || SHARE_CLOSING_DEFAULT } : null,
  };
}
