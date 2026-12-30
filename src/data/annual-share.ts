/**
 * 年度报告分享卡：可上卡的数据项定义 + 配置归一（纯函数，无 DOM / 无存储）。
 *
 * - 只从已有年度报告 / 酒馆年度数据里挑选，不新增采集；
 * - 缺数据的项不进入候选（不伪造 0）；
 * - 模板 id 与文案在这里定义，色板与绘制在 ui/annual-share.ts（canvas 需要固定色值）。
 */
import { formatMoney } from '../services/currency';
import { formatTokenFull } from './token-format';
import { buildAnnualBadges } from './annual-achievements';
import type { AnnualReport } from './annual-report';
import type { AnnualTavernData } from './tavern-year';

export type AnnualShareItemId =
  | 'requests'
  | 'tokens'
  | 'cost'
  | 'days'
  | 'roles'
  | 'topRole'
  | 'topModel'
  | 'night'
  | 'hotword'
  | 'swipes'
  | 'lines'
  | 'badges';

export interface AnnualShareItem {
  id: AnnualShareItemId;
  /** 卡片上方的短标签 */
  label: string;
  /** 已经格式化好的主数字或文本 */
  value: string;
  /** 主值后面的小单位（可空） */
  unit: string;
}

export const SHARE_MAX_ITEMS = 6;
export const SHARE_SIGNATURE_MAX = 16;
export const SHARE_TEMPLATE_IDS = ['neon', 'paper', 'ticket', 'grid'] as const;
export type AnnualShareTemplateId = (typeof SHARE_TEMPLATE_IDS)[number];
export const SHARE_TEMPLATE_NAMES: Record<AnnualShareTemplateId, string> = {
  neon: '霓虹夜行',
  paper: '日光纸感',
  ticket: '热感小票',
  grid: '赛博网格',
};

export interface AnnualShareConfig {
  template: AnnualShareTemplateId;
  items: AnnualShareItemId[];
  signature: string;
}

export const DEFAULT_SHARE_CONFIG: AnnualShareConfig = {
  template: 'neon',
  items: ['requests', 'tokens', 'roles', 'topRole'],
  signature: '',
};

function intText(n: number): string {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v).toLocaleString('zh-CN') : '0';
}

function moneyText(cny: number): string {
  try { return formatMoney(cny || 0, 2); } catch { return '¥' + (cny || 0).toFixed(2); }
}

/** 依据报告与酒馆数据列出可上卡的项；缺数据的项直接不出现 */
export function buildShareItems(report: AnnualReport, tavern: AnnualTavernData | null): AnnualShareItem[] {
  if (!report || !report.hasData) return [];
  const items: AnnualShareItem[] = [];
  items.push({ id: 'requests', label: '发出请求', value: intText(report.totalRequests), unit: '次' });
  if (report.totalTokens > 0) items.push({ id: 'tokens', label: '消耗 tokens', value: formatTokenFull(report.totalTokens), unit: 'tokens' });
  if (report.totalCost > 0) items.push({ id: 'cost', label: '全年花费', value: moneyText(report.totalCost), unit: '' });
  if (report.activeDays > 0) items.push({ id: 'days', label: '活跃天数', value: intText(report.activeDays), unit: '天' });
  if (report.roles.count > 0) items.push({ id: 'roles', label: '对过戏的角色', value: intText(report.roles.count), unit: '位' });
  const topRole = report.roles.top[0];
  if (topRole) items.push({ id: 'topRole', label: '最常聊的角色', value: topRole.name, unit: '' });
  const topModel = report.models.topModel;
  if (topModel) items.push({ id: 'topModel', label: '本命模型', value: topModel.model, unit: '' });
  if (report.latestTime) items.push({ id: 'night', label: '最晚还醒着', value: report.latestTime.time, unit: '' });
  if (tavern) {
    const word = tavern.words[0];
    if (word) items.push({ id: 'hotword', label: '年度热词', value: word.word, unit: '' });
    if (tavern.swipes > 0) items.push({ id: 'swipes', label: '重选世界线', value: intText(tavern.swipes), unit: '次' });
    if (tavern.aiChars > 0) items.push({ id: 'lines', label: '角色台词', value: intText(tavern.aiChars), unit: '字' });
  }
  const badges = buildAnnualBadges(report, tavern);
  if (badges.length > 0) items.push({ id: 'badges', label: '点亮徽章', value: intText(badges.length), unit: '枚' });
  return items;
}

/** 只留两个及以上字符、去掉控制字符并压空白：给署名一个干净的字符串 */
export function cleanShareSignature(raw: unknown): string {
  const text = String(raw == null ? '' : raw)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(text).slice(0, SHARE_SIGNATURE_MAX).join('').trim();
}

/**
 * 把任意来源（可能是上次的选择 / 外部传入）归一成当前可用的合法配置：
 * 模板非法回默认、只保留仍可用的项并去重、最多 SHARE_MAX_ITEMS 项、空则补默认（取可用项前几个）。
 */
export function normalizeShareConfig(
  raw: Partial<AnnualShareConfig> | null | undefined,
  available: AnnualShareItem[],
): AnnualShareConfig {
  const ids = available.map((i) => i.id);
  const rawTemplate = raw && typeof raw.template === 'string' ? raw.template : '';
  const template = (SHARE_TEMPLATE_IDS as readonly string[]).indexOf(rawTemplate) >= 0
    ? (rawTemplate as AnnualShareTemplateId)
    : DEFAULT_SHARE_CONFIG.template;
  const picked: AnnualShareItemId[] = [];
  const seen = new Set<string>();
  const rawItems = Array.isArray(raw?.items) ? raw!.items! : [];
  for (const id of rawItems) {
    if (seen.has(id) || ids.indexOf(id) < 0) continue;
    seen.add(id);
    picked.push(id);
    if (picked.length >= SHARE_MAX_ITEMS) break;
  }
  if (!picked.length) {
    for (const def of DEFAULT_SHARE_CONFIG.items) {
      if (ids.indexOf(def) < 0 || seen.has(def)) continue;
      seen.add(def);
      picked.push(def);
      if (picked.length >= Math.min(SHARE_MAX_ITEMS, 4)) break;
    }
    if (!picked.length && ids.length) picked.push(ids[0]);
  }
  return { template, items: picked, signature: cleanShareSignature(raw?.signature) };
}
