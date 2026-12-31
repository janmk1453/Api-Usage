/**
 * 年度分享卡数据层：候选项 / 标签、文案默认值、配置归一与草稿读写。
 *
 * - 只从已有年度报告与酒馆年度数据里取值，不新增采集、不伪造 0；
 * - 文案、配色、尺寸、开关都在这里校验归一；色板与绘制在 ui/annual-share.ts（canvas 需要固定色值）；
 * - 草稿只保存在本机 localStorage（分享卡自己的样式偏好，不含任何聊天内容），读写都走本文件导出的函数。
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
  /** 卡片上的短标签 */
  label: string;
  /** 已经格式化好的主数字或文本 */
  value: string;
  /** 主值后面的小单位（可空） */
  unit: string;
}

/** 标签块里的一枚词：文字 + 次数（次数可空） */
export interface AnnualShareChip {
  text: string;
  count: string;
}

export const SHARE_MAX_ITEMS = 6;
export const SHARE_MAX_CHIPS = 8;
export const SHARE_SIGNATURE_MAX = 16;
export const SHARE_CHIP_TEXT_MAX = 20;
export const SHARE_CHIP_COUNT_MAX = 12;
export const SHARE_CHIP_CANDIDATES = 16;
export const SHARE_TEMPLATE_IDS = ['neon', 'paper', 'ticket', 'grid'] as const;
export type AnnualShareTemplateId = (typeof SHARE_TEMPLATE_IDS)[number];
export const SHARE_TEMPLATE_NAMES: Record<AnnualShareTemplateId, string> = {
  neon: '霓虹夜行',
  paper: '日光纸感',
  ticket: '热感小票',
  grid: '赛博网格',
};
export const SHARE_FONT_IDS = ['sans', 'serif', 'kai', 'mono'] as const;
export type AnnualShareFontId = (typeof SHARE_FONT_IDS)[number];
export const SHARE_FONT_NAMES: Record<AnnualShareFontId, string> = {
  sans: '现代黑体',
  serif: '宋体书卷',
  kai: '楷体手写',
  mono: '等宽终端',
};
export const SHARE_COLOR_KEYS = ['bg1', 'bg2', 'accent', 'ink', 'muted', 'closing'] as const;
export type AnnualShareColorKey = (typeof SHARE_COLOR_KEYS)[number];
export type AnnualShareColors = Record<AnnualShareColorKey, string>;

export const SHARE_COPY_LIMIT = {
  eyebrow: 60,
  title: 40,
  subtitle: 120,
  closing: 360,
  footer: 60,
  chipsTitle: 40,
} as const;
export type AnnualShareCopyKey = keyof typeof SHARE_COPY_LIMIT;
export type AnnualShareCopy = Record<AnnualShareCopyKey, string>;

export const SHARE_WIDTH_MIN = 640;
export const SHARE_WIDTH_MAX = 2400;
export const SHARE_WIDTH_DEFAULT = 1080;
export const SHARE_PADDING_MIN = 24;
export const SHARE_PADDING_MAX = 220;
export const SHARE_PADDING_DEFAULT = 76;
export const SHARE_SCALE_MIN = 0.75;
export const SHARE_SCALE_MAX = 1.5;
export const SHARE_SCALE_DEFAULT = 1;
export const SHARE_BG_OPACITY_MIN = 0.1;
export const SHARE_BG_OPACITY_MAX = 1;
export const SHARE_BG_OPACITY_DEFAULT = 0.5;
export const SHARE_BG_IMAGE_MAX_CHARS = 2_400_000;
export const SHARE_STORAGE_KEY = 'aus_annual_share_v1';

export interface AnnualShareConfig {
  template: AnnualShareTemplateId;
  items: AnnualShareItemId[];
  signature: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  closing: string;
  footer: string;
  chipsTitle: string;
  chips: AnnualShareChip[];
  font: AnnualShareFontId;
  width: number;
  padding: number;
  scale: number;
  /** null 表示跟随所选模板的配色 */
  colors: AnnualShareColors | null;
  stars: boolean;
  planet: boolean;
  watermark: boolean;
  bgImage: string;
  bgImageOpacity: number;
}

/** 不依赖具体报告也能确定的默认值 */
export const DEFAULT_SHARE_CONFIG: AnnualShareConfig = {
  template: 'neon',
  items: ['requests', 'tokens', 'roles', 'topRole'],
  signature: '',
  eyebrow: 'API USAGE · 年度报告',
  title: '年度报告',
  subtitle: '',
  closing: '2027，下一页见。',
  footer: 'Api-Usage · 年度报告',
  chipsTitle: '年度热词',
  chips: [],
  font: 'sans',
  width: SHARE_WIDTH_DEFAULT,
  padding: SHARE_PADDING_DEFAULT,
  scale: SHARE_SCALE_DEFAULT,
  colors: null,
  stars: true,
  planet: true,
  watermark: true,
  bgImage: '',
  bgImageOpacity: SHARE_BG_OPACITY_DEFAULT,
};

/** 针对某一年度报告 / 酒馆数据给出的默认文案与候选标签 */
export interface ShareContext {
  items: AnnualShareItem[];
  chips: AnnualShareChip[];
  copy: AnnualShareCopy;
}

function intText(n: number): string {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v).toLocaleString('zh-CN') : '0';
}

function moneyText(cny: number): string {
  try { return formatMoney(cny || 0, 2); } catch { return '¥' + (cny || 0).toFixed(2); }
}

function clampNumber(raw: unknown, min: number, max: number, fallback: number): number {
  if (raw === null || raw === undefined || raw === '') return fallback;
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** 单行文案：换行压成空格、连续空白合并、去控制字符，再按字符数截断 */
function cleanLine(raw: unknown, max: number): string {
  const text = String(raw == null ? '' : raw)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(text).slice(0, Math.max(0, max)).join('').trim();
}

/** 多行文案（结语）：保留换行，压掉行内多余空白与控制字符，再按字符数截断 */
function cleanMultiline(raw: unknown, max: number): string {
  const text = String(raw == null ? '' : raw)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return Array.from(text).slice(0, Math.max(0, max)).join('').trim();
}

/** 署名：单行、最多 SHARE_SIGNATURE_MAX 字 */
export function cleanShareSignature(raw: unknown): string {
  return cleanLine(raw, SHARE_SIGNATURE_MAX);
}

/** 依据报告与酒馆数据列出可上卡的数据项；缺数据的项直接不出现 */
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

/** 可以印到卡片上的标签候选：年度热词（带次数）在前，其次是人格标签（无次数） */
export function buildShareChips(report: AnnualReport, tavern: AnnualTavernData | null): AnnualShareChip[] {
  const out: AnnualShareChip[] = [];
  const seen = new Set<string>();
  const push = (text: unknown, count: string) => {
    const clean = cleanLine(text, SHARE_CHIP_TEXT_MAX);
    if (!clean || seen.has(clean) || out.length >= SHARE_CHIP_CANDIDATES) return;
    seen.add(clean);
    out.push({ text: clean, count: cleanLine(count, SHARE_CHIP_COUNT_MAX) });
  };
  const words = Array.isArray(tavern?.words) ? tavern.words : [];
  for (const w of words.slice(0, 8)) push(w?.word, w?.count ? '×' + intText(w.count) : '');
  const tags = Array.isArray(report?.persona?.tags) ? report.persona.tags : [];
  for (const tag of tags) push(tag, '');
  return out;
}

/** 默认文案：年份 + 年度关键词 + 结语祝福，都可以在工作室里改掉 */
export function shareCopyDefaults(report: AnnualReport | null | undefined): AnnualShareCopy {
  const year = Number(report?.year) || 0;
  const keyword = cleanLine(report?.persona?.keyword, SHARE_COPY_LIMIT.subtitle);
  return {
    eyebrow: cleanLine(year ? 'API USAGE · ' + year : 'API USAGE · 年度报告', SHARE_COPY_LIMIT.eyebrow),
    title: cleanLine(year ? String(year) : '年度报告', SHARE_COPY_LIMIT.title),
    subtitle: cleanLine(keyword ? '年度关键词 · ' + keyword : '', SHARE_COPY_LIMIT.subtitle),
    closing: cleanMultiline(report?.closing?.blessing || DEFAULT_SHARE_CONFIG.closing, SHARE_COPY_LIMIT.closing),
    footer: DEFAULT_SHARE_CONFIG.footer,
    chipsTitle: DEFAULT_SHARE_CONFIG.chipsTitle,
  };
}

/** 把报告 / 酒馆数据整理成工作室与画布需要的一份上下文 */
export function shareContextOf(report: AnnualReport, tavern: AnnualTavernData | null): ShareContext {
  const safeReport = report || ({} as AnnualReport);
  return {
    items: buildShareItems(safeReport, tavern),
    chips: buildShareChips(safeReport, tavern),
    copy: shareCopyDefaults(safeReport),
  };
}

/** 只接受 #rrggbb；缺一项或格式不对就整体回落模板配色 */
export function cleanShareColors(raw: unknown): AnnualShareColors | null {
  if (!raw || typeof raw !== 'object') return null;
  const out = {} as AnnualShareColors;
  for (const key of SHARE_COLOR_KEYS) {
    const value = (raw as any)[key];
    if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) return null;
    out[key] = value.toLowerCase();
  }
  return out;
}

function cleanBgImage(raw: unknown): string {
  const text = typeof raw === 'string' ? raw : '';
  if (text.indexOf('data:image/') !== 0) return '';
  if (text.length > SHARE_BG_IMAGE_MAX_CHARS) return '';
  return text;
}

function cleanChips(raw: unknown): AnnualShareChip[] {
  if (!Array.isArray(raw)) return [];
  const out: AnnualShareChip[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const text = cleanLine((item as any).text, SHARE_CHIP_TEXT_MAX);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push({ text, count: cleanLine((item as any).count, SHARE_CHIP_COUNT_MAX) });
    if (out.length >= SHARE_MAX_CHIPS) break;
  }
  return out;
}

/**
 * 把任意来源（上次的草稿 / 导入的模板 / 外部传入）归一成当前可用的合法配置：
 * 模板与字体非法回默认、数据项只留可用并去重封顶、标签同样去重封顶、
 * 文案按字段长度截断（缺字段用这份报告的默认文案补齐）、数值夹到各自区间、
 * 自定义配色必须六色齐全才生效、背景图只收 data:image/ 且不能太大。
 */
export function normalizeShareConfig(
  raw: Partial<AnnualShareConfig> | null | undefined,
  ctx: ShareContext,
): AnnualShareConfig {
  const source: Partial<AnnualShareConfig> = (raw && typeof raw === 'object' ? raw : {});
  const context: ShareContext = ctx || { items: [], chips: [], copy: shareCopyDefaults(null) };
  const ids = (context.items || []).map((i) => i.id);

  const rawTemplate = typeof source.template === 'string' ? source.template : '';
  const template = (SHARE_TEMPLATE_IDS as readonly string[]).indexOf(rawTemplate) >= 0
    ? (rawTemplate as AnnualShareTemplateId)
    : DEFAULT_SHARE_CONFIG.template;
  const rawFont = typeof source.font === 'string' ? source.font : '';
  const font = (SHARE_FONT_IDS as readonly string[]).indexOf(rawFont) >= 0
    ? (rawFont as AnnualShareFontId)
    : DEFAULT_SHARE_CONFIG.font;

  const picked: AnnualShareItemId[] = [];
  const seen = new Set<string>();
  // 只有「没填过」才补默认项；填过就是用户说了算（删到一项不剩也算）
  const gaveItems = Array.isArray(source.items);
  const rawItems = gaveItems ? (source.items as unknown[]) : DEFAULT_SHARE_CONFIG.items;
  const itemCap = gaveItems ? SHARE_MAX_ITEMS : Math.min(SHARE_MAX_ITEMS, 4);
  for (const id of rawItems) {
    if (typeof id !== 'string') continue;
    if (seen.has(id) || ids.indexOf(id as AnnualShareItemId) < 0) continue;
    seen.add(id);
    picked.push(id as AnnualShareItemId);
    if (picked.length >= itemCap) break;
  }

  const copy = context.copy || shareCopyDefaults(null);
  const textOf = (key: AnnualShareCopyKey, multiline: boolean): string => {
    const value = (source as any)[key];
    const limit = SHARE_COPY_LIMIT[key];
    if (typeof value === 'string') return multiline ? cleanMultiline(value, limit) : cleanLine(value, limit);
    const fallback = (copy as any)[key];
    return multiline ? cleanMultiline(fallback, limit) : cleanLine(fallback, limit);
  };

  const chips = Array.isArray(source.chips)
    ? cleanChips(source.chips)
    : cleanChips((context.chips || []).slice(0, 4));

  const flag = (key: 'stars' | 'planet' | 'watermark'): boolean => {
    const value = (source as any)[key];
    return typeof value === 'boolean' ? value : DEFAULT_SHARE_CONFIG[key];
  };

  return {
    template,
    items: picked,
    signature: cleanShareSignature(source.signature),
    eyebrow: textOf('eyebrow', false),
    title: textOf('title', false),
    subtitle: textOf('subtitle', false),
    closing: textOf('closing', true),
    footer: textOf('footer', false),
    chipsTitle: textOf('chipsTitle', false),
    chips,
    font,
    width: Math.round(clampNumber(source.width, SHARE_WIDTH_MIN, SHARE_WIDTH_MAX, SHARE_WIDTH_DEFAULT)),
    padding: Math.round(clampNumber(source.padding, SHARE_PADDING_MIN, SHARE_PADDING_MAX, SHARE_PADDING_DEFAULT)),
    scale: Math.round(clampNumber(source.scale, SHARE_SCALE_MIN, SHARE_SCALE_MAX, SHARE_SCALE_DEFAULT) * 100) / 100,
    colors: cleanShareColors(source.colors),
    stars: flag('stars'),
    planet: flag('planet'),
    watermark: flag('watermark'),
    bgImage: cleanBgImage(source.bgImage),
    bgImageOpacity: Math.round(clampNumber(source.bgImageOpacity, SHARE_BG_OPACITY_MIN, SHARE_BG_OPACITY_MAX, SHARE_BG_OPACITY_DEFAULT) * 100) / 100,
  };
}

/** 没有草稿时也能拿到一份针对这份报告的默认配置 */
export function defaultShareConfig(ctx: ShareContext): AnnualShareConfig {
  return normalizeShareConfig(null, ctx);
}

function storage(): Storage | null {
  try {
    const store = (globalThis as any)?.localStorage;
    return store && typeof store.getItem === 'function' ? store as Storage : null;
  } catch {
    return null;
  }
}

/** 读本机分享卡草稿（只做 JSON 解析，合法性交给 normalizeShareConfig 判断） */
export function readShareDraft(): Partial<AnnualShareConfig> | null {
  try {
    const store = storage();
    if (!store) return null;
    const raw = store.getItem(SHARE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Partial<AnnualShareConfig> : null;
  } catch {
    return null;
  }
}

/** 写本机分享卡草稿；配额不够（比如背景图太大）时返回 false，调用方提示导出模板备份 */
export function writeShareDraft(config: AnnualShareConfig): boolean {
  try {
    const store = storage();
    if (!store) return false;
    store.setItem(SHARE_STORAGE_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}

/** 清掉本机分享卡草稿（恢复默认时用） */
export function clearShareDraft(): void {
  try { storage()?.removeItem(SHARE_STORAGE_KEY); } catch {}
}
