/**
 * 窄屏底栏导航模型（纯逻辑，无 DOM 依赖）。
 *
 * 视图树本身不改：所有页面仍是 `#aus-main` 下的扁平同级 `data-view`。
 * 这里只负责「底栏 5 个 tab ↔ 各视图」的映射与点击语义：
 * - 钱包 / 使用说明 / 关于 挂在「设置」tab 下作为二级页；
 * - 对话展示管理（chat-manage，从概览「按对话统计」表格进入）挂在「概览」tab 下、
 *   模型展示管理（model-manage，从统计页「模型汇总」或设置页进入）挂在「统计」tab 下，
 *   桌面侧栏都没有它们的条目，因此桌面端高亮也归到父级（见 panel.ts#paintNavState）；
 * - 二级页时底栏保持父级 tab 高亮，顶栏显示返回箭头（回到父级根页）；
 * - 重复点当前 tab：二级页回到父级根页，已在根页则回到顶部；
 * - 换 tab 一律进入该 tab 的根视图，**不记忆**上次停留的二级页（否则「关于 → 历史 → 设置」
 *   会直接落回关于页，用户以为设置列表进不去；曾有的 settingsChildView 记忆已删，勿再加回）。
 */
import type { NavIconName } from './icons';

export type AppView =
  | 'overview'
  | 'stats'
  | 'history'
  | 'forecast'
  | 'wallet'
  | 'settings'
  | 'help'
  | 'about'
  /** 对话展示管理：概览「按对话统计」表格的显隐设置页 */
  | 'chat-manage'
  /** 模型展示管理：统计页「模型汇总」右上角与设置页进入的模型显隐设置页 */
  | 'model-manage'
  /** 其他请求：请求日志页里的「非常规对话请求」技术验证页（数据隔离，不进统计） */
  | 'tap'
  /** 请求日志：设置页进入，只展示最近一轮对话请求的标头、正文与响应元数据 */
  | 'log'
  /** 年度报告：概览顶部横幅进入的独立阅读层（无导航项，返回回概览） */
  | 'annual';

export const APP_VIEWS: readonly AppView[] = [
  'overview',
  'stats',
  'history',
  'forecast',
  'wallet',
  'settings',
  'help',
  'about',
  'chat-manage',
  'model-manage',
  'tap',
  'log',
  'annual',
];

export function isAppView(value: unknown): value is AppView {
  return typeof value === 'string' && (APP_VIEWS as readonly string[]).includes(value);
}

export interface MobileTab {
  /** 对应的根视图（点击底栏直接切到这里） */
  view: AppView;
  /** 底栏短名（页面标题仍用全称，见 viewTitle） */
  label: string;
  icon: NavIconName;
}

/** 底栏从左到右：概览、统计、历史、趋势、设置 */
export const MOBILE_TABS: readonly MobileTab[] = [
  { view: 'overview', label: '概览', icon: 'overview' },
  { view: 'stats', label: '统计', icon: 'stats' },
  { view: 'history', label: '历史', icon: 'history' },
  { view: 'forecast', label: '趋势', icon: 'forecast' },
  { view: 'settings', label: '设置', icon: 'settings' },
];

/** 收进「设置」页的二级入口（顺序即列表顺序） */
export const SETTINGS_ENTRIES: readonly { view: AppView; label: string; desc: string; icon: NavIconName }[] = [
  { view: 'wallet', label: '钱包', desc: '余额、模型价格与接入管理', icon: 'wallet' },
  { view: 'help', label: '使用说明', desc: '功能说明、隐私与免责声明', icon: 'help' },
  { view: 'about', label: '关于', desc: '版本信息与更新日志', icon: 'about' },
];

/** 挂在「设置」下的二级视图 */
export const SETTINGS_CHILD_VIEWS: readonly AppView[] = ['wallet', 'help', 'about'];

/**
 * 所有二级视图 → 父级根视图（用于底栏高亮、返回箭头、重复点 tab 回根页）。
 * `tap`（其他请求）的入口是请求日志页，真实归属按「来源链」解析（`tabOfView` + `panel.ts#viewSourceOf`）；
 * 这里写 'history' 只是兜底值。值必须是根 tab 本身（`parentTabOf(父值) === 父值`），
 * 写成 'log' 会让底栏高亮停在中间页、并破坏 `parentTabOf` 的不变式。
 */
export const CHILD_PARENT: Readonly<Partial<Record<AppView, AppView>>> = {
  wallet: 'settings',
  help: 'settings',
  about: 'settings',
  'chat-manage': 'overview',
  'model-manage': 'stats',
  tap: 'history',
  log: 'settings',
  annual: 'overview',
};

/** 二级视图清单（顺序即声明顺序） */
export const CHILD_VIEWS: readonly AppView[] = ['wallet', 'help', 'about', 'chat-manage', 'model-manage', 'tap', 'log', 'annual'];

export function isSettingsChild(view: AppView): boolean {
  return SETTINGS_CHILD_VIEWS.includes(view);
}

/** 任意二级页判定（含挂在概览下的对话展示管理） */
export function isChildView(view: AppView): boolean {
  return CHILD_VIEWS.includes(view);
}

/** 二级页的父级根视图；非二级页返回 null */
export function childParentOf(view: AppView): AppView | null {
  return CHILD_PARENT[view] ?? null;
}

/**
 * 视图所属的底栏 tab：二级页归到父级（设置 / 概览），其余自身。
 * 底栏高亮与「重复点当前 tab」判定都以它为准。
 */
export function parentTabOf(view: AppView): AppView {
  return CHILD_PARENT[view] ?? view;
}

/**
 * 视图最终归属的底栏 tab：沿「进入来源」链一路解析到根 tab。
 * 其他请求（tap）← 请求日志（log）← 历史 / 设置 是两级嵌套：只看 `parentTabOf(view)`
 * 会停在中间的 log 上（进而恒算成设置 tab），必须继续回溯到 log 的来源页。
 * `sourceOf` 由调用方注入（`panel.ts#viewSourceOf`）；来源等于自身说明已到静态父级，取它的父级 tab 即可。
 */
export function tabOfView(view: AppView, sourceOf: (v: AppView) => AppView): AppView {
  let cur = view;
  for (let i = 0; i < 4; i++) {
    const src = sourceOf(cur);
    const parent = parentTabOf(src);
    if (parent === src || src === cur) return parent;
    cur = src;
  }
  return parentTabOf(sourceOf(cur));
}

/** 页面标题（全称）：桌面顶栏与窄屏 header 共用 */
const VIEW_TITLES: Record<AppView, string> = {
  overview: '用量概览',
  stats: '用量统计',
  history: '历史记录',
  forecast: '趋势预测',
  wallet: '钱包',
  settings: '设置',
  help: '使用说明',
  about: '关于',
  'chat-manage': '对话展示管理',
  'model-manage': '模型展示管理',
  tap: '其他请求',
  log: '问题反馈 / 请求日志',
  annual: '年度报告',
};

export function viewTitle(view: AppView): string {
  return VIEW_TITLES[view] || VIEW_TITLES.overview;
}

export type TabTapAction = 'switch' | 'pop-root' | 'scroll-top';

/**
 * 底栏 tab 点击语义。
 * @param target 用户点到的 tab（根视图）
 * @param current 当前视图（可能是二级页）
 * @param currentIsChildView 当前视图是否为二级页
 * @param currentTab 当前视图实际归属的 tab；默认按 `parentTabOf(current)`。
 *   对话展示管理这类「没有固定 tab」的页面必须传进入前的来源 tab（从趋势页进入就得传 forecast），
 *   否则它会被恒定算成概览 tab —— 用户点底栏「概览」会被误判成重复点当前 tab，只回上一页而不切页。
 */
export function resolveTabTap(
  target: AppView,
  current: AppView,
  currentIsChildView: boolean,
  currentTab: AppView = parentTabOf(current),
): TabTapAction {
  if (target !== currentTab) return 'switch';
  if (currentIsChildView) return 'pop-root';
  return 'scroll-top';
}
