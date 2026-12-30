/**
 * 年度成就：根据用量年度报告（API 维度）与本机酒馆年度数据（聊天维度）自动点亮徽章。
 * 纯函数，不读任何外部状态，不新增采集；阈值写死在下面，改阈值只需改一处。
 */
import type { AnnualReport } from './annual-report';
import type { AnnualTavernData } from './tavern-year';

export interface AnnualBadge {
  id: string;
  /** 奖章图标的 emoji */
  icon: string;
  name: string;
  desc: string;
}

/** 成长类 / 趣味类徽章：满足条件才点亮，按固定顺序返回 */
export function buildAnnualBadges(report: AnnualReport, tavern: AnnualTavernData | null): AnnualBadge[] {
  const badges: AnnualBadge[] = [];
  if (!report.hasData) return badges;
  const add = (id: string, icon: string, name: string, desc: string, lit: boolean) => {
    if (lit) badges.push({ id, icon, name, desc });
  };

  /* ---- 用量记录维度 ---- */
  add('requests1k', '💬', '千锤百炼', '一年发出 1000 次请求', report.totalRequests >= 1000);
  add('requests10k', '🔁', '万次呼唤', '一年发出 10000 次请求', report.totalRequests >= 10_000);
  add('days100', '🏠', '常驻居民', '一年活跃 100 天', report.activeDays >= 100);
  add('days200', '🌤️', '半载常客', '一年活跃 200 天', report.activeDays >= 200);
  add('days300', '🌳', '年度全勤', '一年活跃 300 天', report.activeDays >= 300);
  add('night', '🌙', '夜猫子', '23–5 点的请求占比 20% 以上', report.nightRatio >= 0.2);
  add('streak', '🗓️', '从不鸽你', '连续活跃 30 天以上', report.longestActiveStreak >= 30);
  add('models3', '🔮', '模型尝鲜者', '用过 3 个以上模型', report.models.count >= 3);
  add('models10', '🧪', '模型收藏家', '用过 10 个以上模型', report.models.count >= 10);
  add('loyal', '💘', '专一之人', '最爱的模型占了全年一半以上的请求', report.models.topShare >= 0.5);
  add('cache', '⚡', '古希腊掌管缓存的神', '缓存命中率 30% 以上', report.billing.cacheHitRate >= 0.3);
  add('sessions20', '🧵', '多线叙事者', '今年在 20 个以上会话里周旋', report.sessions.count >= 20);
  add('roles10', '🎭', '角色卡漫游者', '和 10 位以上角色对过戏', report.roles.count >= 10);
  add('roles30', '🃏', '角色卡收藏家', '和 30 位以上角色对过戏', report.roles.count >= 30);
  add('tokens1m', '📚', '百万 Token 俱乐部', '全年消耗 100 万 tokens 以上', report.totalTokens >= 1_000_000);
  add('truncate', '✂️', '截断克星', '全年 100 次以上请求，没有一次回答被截断', report.totalRequests >= 100 && report.health.truncated === 0);

  /* ---- 酒馆聊天维度（读不到聊天记录就不评这类徽章） ---- */
  if (tavern) {
    const written = tavern.userChars + tavern.aiChars;
    const avgUserChars = tavern.userMessages > 0 ? tavern.userChars / tavern.userMessages : 0;
    add('swipes100', '🧶', '世界线编织者', '重选了 100 次世界线', tavern.swipes >= 100);
    add('swipes500', '🎰', '重 roll 狂魔', '重选了 500 次世界线', tavern.swipes >= 500);
    add('words100k', '📜', '万字解析', '你和角色们今年一共写了 10 万字', written >= 100_000);
    add('words1m', '📖', '百万字俱乐部', '你和角色们今年一共写了 100 万字', written >= 1_000_000);
    add('group', '🎪', '群聊导演', '今年在群聊里留下了消息', tavern.groupMessages > 0);
    add('thinker', '🤔', '雷霆大思考', '内心戏写了 10 万字以上', tavern.reasoningChars >= 100_000);
    add('writer', '✍️', '长篇撰写享受者', '平均每条消息 60 字以上', tavern.userMessages >= 20 && avgUserChars >= 60);
    add('quick', '⏩', '继续！', '平均每条消息不到 15 字——「继续」永不过时', tavern.userMessages >= 50 && avgUserChars <= 15);
  }
  return badges;
}
