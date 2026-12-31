import { describe, expect, it } from 'vitest';
import {
  annualBannerUntil,
  annualReportYear,
  buildAnnualReport,
  cleanChatName,
  hasAnnualHistory,
  isAnnualBannerOpen,
  parseRoleNameFromChatName,
} from './annual-report';

const ts = (y: number, m: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, m - 1, d, h, mi, s).getTime();

function sampleHistory(): any[] {
  return [
    // 2025 年旧记录：用于判断「新角色 / 新模型 / 旧爱」
    {
      timestamp: ts(2025, 12, 31, 23, 0, 0),
      chatId: 'old-chat',
      chatName: '旧爱角色 - 2025-12-31@23h00m00s',
      model: 'deepseek-chat',
      total_tokens: 5000,
      cost: 0.05,
      cache_hit_tokens: 10,
      cache_miss_tokens: 90,
      completion_tokens: 50,
      requestOrigin: { kind: 'tavern', id: 'st', label: '酒馆主界面' },
    },
    {
      timestamp: ts(2025, 12, 30, 12, 0, 0),
      chatId: 'old-chat-2',
      chatName: '旧爱角色 - 2025-12-30@12h00m00s',
      model: 'old-model',
      total_tokens: 1000,
      cost: 0.01,
      requestOrigin: { kind: 'tavern', id: 'st', label: '酒馆主界面' },
    },
    // 2026 年记录
    {
      timestamp: ts(2026, 1, 5, 10, 0, 0),
      chatId: 'chat-1',
      chatName: '黄油大世界 - 2026-01-05@10h00m00s',
      model: 'deepseek-chat',
      total_tokens: 400000,
      cost: 1.5,
      input_cost: 1,
      output_cost: 0.5,
      cache_hit_tokens: 100,
      cache_miss_tokens: 900,
      completion_tokens: 1000,
      duration: 1000,
      tokenRate: 50,
      ttft: 200,
      streamed: true,
      thinkTime: 300,
      thinkTokens: 100,
      finishReason: 'stop',
      requestOrigin: { kind: 'tavern', id: 'st', label: '酒馆主界面' },
      endpointLabel: 'api.deepseek.com',
    },
    {
      timestamp: ts(2026, 1, 5, 23, 30, 0),
      chatId: 'chat-1',
      chatName: '黄油大世界 - 2026-01-05@23h30m00s',
      model: 'deepseek-reasoner',
      total_tokens: 700000,
      cost: 2.5,
      input_cost: 1.5,
      output_cost: 1,
      cache_hit_tokens: 500,
      cache_miss_tokens: 900,
      completion_tokens: 2000,
      duration: 2000,
      tokenRate: 100,
      ttft: 400,
      streamed: true,
      thinkTime: 500,
      thinkTokens: 200,
      finishReason: 'length',
      requestOrigin: { kind: 'extension', id: 'yuzuki', label: 'yuzuki-Memory' },
      endpointLabel: 'api.deepseek.com',
    },
    {
      timestamp: ts(2026, 2, 10, 14, 0, 0),
      chatId: 'chat-2',
      chatName: '新朋友 - 2026-02-10@14h00m00s',
      model: 'deepseek-chat',
      total_tokens: 100000,
      cost: 0.5,
      input_cost: 0.2,
      output_cost: 0.3,
      cache_hit_tokens: 0,
      cache_miss_tokens: 100,
      completion_tokens: 50,
      duration: 5000,
      tokenRate: 0,
      ttft: 0,
      streamed: false,
      interrupted: 'user',
      pricingSource: 'unpriced',
      origin: 'agent',
      agentRunId: 'run-1',
      agentModelTurns: 3,
      requestOrigin: { kind: 'script', id: 'some', label: 'some-script' },
      endpointLabel: 'api.deepseek.com',
    },
    {
      timestamp: ts(2026, 2, 12, 9, 0, 0),
      chatId: 'chat-2',
      chatName: '新朋友 - 2026-02-12@09h00m00s',
      model: 'deepseek-chat',
      total_tokens: 60000,
      cost: 0.3,
      input_cost: 0.1,
      output_cost: 0.2,
      cache_hit_tokens: 20,
      cache_miss_tokens: 40,
      completion_tokens: 200,
      duration: 1500,
      tokenRate: 60,
      ttft: 300,
      streamed: true,
      thinkTime: 0,
      thinkTokens: 0,
      finishReason: 'stop',
      requestOrigin: { kind: 'tavern', id: 'st', label: '酒馆主界面' },
      endpointLabel: 'api.deepseek.com',
    },
    {
      timestamp: ts(2026, 3, 15, 3, 0, 0),
      chatId: 'chat-3',
      chatName: '随便聊聊',
      model: 'deepseek-chat',
      total_tokens: 50000,
      cost: 0.2,
      input_cost: 0.1,
      output_cost: 0.1,
      cache_hit_tokens: 10,
      cache_miss_tokens: 40,
      completion_tokens: 50,
      duration: 800,
      tokenRate: 40,
      ttft: 100,
      streamed: true,
      finishReason: 'stop',
      requestOrigin: { kind: 'extension', id: 'yuzuki', label: 'yuzuki-Memory' },
      endpointLabel: 'api.deepseek.com',
    },
    {
      timestamp: ts(2026, 3, 16, 4, 0, 0),
      chatId: 'chat-3',
      chatName: '随便聊聊',
      model: 'deepseek-chat',
      total_tokens: 30000,
      cost: 0.1,
      input_cost: 0.05,
      output_cost: 0.05,
      cache_hit_tokens: 0,
      cache_miss_tokens: 0,
      completion_tokens: 30,
      duration: 0,
      usageSource: 'estimated',
      estimateCacheUnknown: true,
      streamed: null,
    },
  ];
}

describe('年度报告：角色名解析', () => {
  it('从默认会话名末尾时间戳后缀解析角色名', () => {
    expect(parseRoleNameFromChatName('黄油大世界 - 2026-12-19@15h45m37s539ms')).toBe('黄油大世界');
    expect(parseRoleNameFromChatName('黄油大世界 - 2026-12-19@15h45m37s')).toBe('黄油大世界');
    expect(parseRoleNameFromChatName('黄油大世界 - 2026-12-19@15h45m37s539ms.jsonl')).toBe('黄油大世界');
    expect(parseRoleNameFromChatName('黄油大世界 - 2026-12-19@15h45m37s (1).jsonl')).toBe('黄油大世界');
    expect(parseRoleNameFromChatName('黄油大世界 - 2026-12-19@15h45m37s539ms.jsonl (2)')).toBe('黄油大世界');
  });

  it('角色名本身可以包含「 - 」，只剥最后一个时间戳后缀', () => {
    expect(parseRoleNameFromChatName('A - B - 2026-01-02@03h04m05s123ms')).toBe('A - B');
  });

  it('自定义命名、空名与只有时间戳的会话返回 null', () => {
    expect(parseRoleNameFromChatName('我的自定义聊天')).toBeNull();
    expect(parseRoleNameFromChatName('随便聊聊')).toBeNull();
    expect(parseRoleNameFromChatName('')).toBeNull();
    expect(parseRoleNameFromChatName(null)).toBeNull();
    expect(parseRoleNameFromChatName(' - 2026-12-19@15h45m37s')).toBeNull();
    expect(parseRoleNameFromChatName('黄油大世界 - 2026-12-19')).toBeNull();
  });

  it('cleanChatName 只去掉扩展名与重名尾缀', () => {
    expect(cleanChatName('黄油大世界 - 2026-12-19@15h45m37s539ms.jsonl (1)')).toBe('黄油大世界 - 2026-12-19@15h45m37s539ms');
    expect(cleanChatName('自定义 (2)')).toBe('自定义');
  });
});

describe('年度报告：汇总口径', () => {
  const history = sampleHistory();
  const report = buildAnnualReport(history, 2026);

  it('只统计当年记录，并给出年度总量与活跃天数', () => {
    expect(report.hasData).toBe(true);
    expect(report.totalRequests).toBe(6);
    expect(report.totalTokens).toBe(1_340_000);
    expect(report.totalCost).toBeCloseTo(5.1, 10);
    expect(report.activeDays).toBe(5);
    expect(report.firstUseAt).toBe(ts(2026, 1, 5, 10, 0, 0));
    expect(report.lastUseAt).toBe(ts(2026, 3, 16, 4, 0, 0));
    expect(report.avgRequestsPerActiveDay).toBeCloseTo(6 / 5, 10);
    expect(report.avgTokensPerActiveDay).toBeCloseTo(1_340_000 / 5, 10);
    expect(report.avgCostPerActiveDay).toBeCloseTo(5.1 / 5, 10);
    expect(report.milestone1M).toEqual({ date: '2026-01-05', timestamp: ts(2026, 1, 5, 23, 30, 0) });
    expect(report.peakTokenDay).toEqual({ date: '2026-01-05', tokens: 1_100_000, requests: 2 });
    expect(report.peakRequestDay).toEqual({ date: '2026-01-05', requests: 2, tokens: 1_100_000 });
    expect(report.conversions.threeBodyTimes).toBeCloseTo(1_340_000 / 900_000, 10);
    expect(report.conversions.milkTeaCups).toBeCloseTo(5.1 / 15, 10);
  });

  it('时间节律：小时分布、夜间与周末占比、连续活跃与最晚时刻', () => {
    expect(report.hourly[3]).toBe(1);
    expect(report.hourly[4]).toBe(1);
    expect(report.hourly[10]).toBe(1);
    expect(report.hourly[14]).toBe(1);
    expect(report.hourly[23]).toBe(1);
    expect(report.peakHour).toBe(3);
    expect(report.nightRatio).toBeCloseTo(0.5, 10);
    expect(report.weekendRatio).toBeCloseTo(1 / 6, 10);
    expect(report.longestActiveStreak).toBe(2);
    expect(report.longestStreakRange).toEqual({ start: '2026-03-15', end: '2026-03-16' });
    expect(report.latestTime).toEqual({ timestamp: ts(2026, 3, 16, 4, 0, 0), date: '2026-03-16', time: '04:00' });
    expect(report.monthly.map((m) => m.requests)).toEqual([2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(report.dailyRequests['2026-01-05']).toBe(2);
    expect(report.dailyRequests['2026-03-15']).toBe(1);
    expect(report.dailyRequests['2026-03-16']).toBe(1);
    expect(report.dailyRequests['2026-04-01']).toBeUndefined();
  });

  it('角色榜只统计可解析角色，同名合并其名下会话', () => {
    expect(report.roles.count).toBe(2);
    expect(report.roles.top.map((r) => r.name)).toEqual(['黄油大世界', '新朋友']);
    const first = report.roles.top[0];
    expect(first.requests).toBe(2);
    expect(first.tokens).toBe(1_100_000);
    expect(first.sessions).toBe(1);
    expect(first.activeDays).toBe(1);
    expect(first.spanDays).toBe(1);
    expect(first.isNew).toBe(true);
    expect(first.newSessions).toBe(1);
    const second = report.roles.top[1];
    expect(second.activeDays).toBe(2);
    expect(second.spanDays).toBe(3);
    expect(second.isNew).toBe(true);
  });

  it('角色奖项：最佳搭档 / 最常翻牌 / 最长情 / 新朋友 / 最会开新档', () => {
    expect(report.roles.awards.bestPartner?.role.name).toBe('黄油大世界');
    expect(report.roles.awards.bestPartner?.value).toBe(2);
    expect(report.roles.awards.mostFlipped?.role.name).toBe('新朋友');
    expect(report.roles.awards.mostFlipped?.value).toBe(2);
    expect(report.roles.awards.longest?.role.name).toBe('新朋友');
    expect(report.roles.awards.longest?.value).toBe(3);
    expect(report.roles.awards.newcomer?.role.name).toBe('黄油大世界');
    expect(report.roles.awards.newChatter?.role.name).toBe('黄油大世界');
  });

  it('会话之最包含自定义命名会话', () => {
    expect(report.sessions.count).toBe(3);
    expect(report.sessions.topByRequests?.chatId).toBe('chat-1');
    expect(report.sessions.topByCost?.chatId).toBe('chat-1');
    expect(report.sessions.topBySpan?.chatId).toBe('chat-2');
    expect(report.sessions.topShare?.session.chatId).toBe('chat-1');
    expect(report.sessions.topShare?.ratio).toBeCloseTo(1 / 3, 10);
    expect(report.sessions.topTokenDay).toEqual({ date: '2026-01-05', tokens: 1_100_000 });
    expect(report.sessions.topByRequests?.roleName).toBe('黄油大世界');
  });

  it('本命模型：份额、新欢、旧爱、换模型次数与效率', () => {
    expect(report.models.count).toBe(2);
    expect(report.models.topModel?.model).toBe('deepseek-chat');
    expect(report.models.topModel?.requests).toBe(5);
    expect(report.models.topShare).toBeCloseTo(5 / 6, 10);
    expect(report.models.newFavorite?.model).toBe('deepseek-reasoner');
    expect(report.models.oldLove).toEqual({ model: 'old-model', requests: 1 });
    expect(report.models.switches).toBe(2);
    expect(report.models.efficient).toEqual({ model: 'deepseek-chat', avgTokensPerRequest: 128000, requests: 5 });
  });

  it('年度账单：费用构成、缓存命中、未定价与最贵', () => {
    expect(report.billing.totalCost).toBeCloseTo(5.1, 10);
    expect(report.billing.inputCost).toBeCloseTo(2.95, 10);
    expect(report.billing.outputCost).toBeCloseTo(2.15, 10);
    expect(report.billing.cacheHitTokens).toBe(630);
    expect(report.billing.cacheMissTokens).toBe(1980);
    expect(report.billing.cacheHitRate).toBeCloseTo(630 / 2610, 10);
    expect(report.billing.unpricedCount).toBe(1);
    expect(report.billing.avgCostPerRequest).toBeCloseTo(5.1 / 6, 10);
    expect(report.billing.mostExpensiveDay).toEqual({ date: '2026-01-05', cost: 4 });
    expect(report.billing.mostExpensiveRequest?.value).toBe(2.5);
    expect(report.billing.monthlyCost.slice(0, 3).map((v) => Math.round(v * 100) / 100)).toEqual([4, 0.8, 0.3]);
  });

  it('API 体检只取可靠样本并记录样本量', () => {
    expect(report.health.reliablePerfCount).toBe(4);
    expect(report.health.streamedCount).toBe(4);
    expect(report.health.streamedKnown).toBe(5);
    expect(report.health.streamedRatio).toBeCloseTo(4 / 5, 10);
    expect(report.health.ttft).toEqual({ avg: 250, min: 100, max: 400, count: 4 });
    expect(report.health.rate).toEqual({ avg: 62.5, max: 100, count: 4 });
    expect(report.health.thinkTimeMs).toBe(800);
    expect(report.health.thinkTokens).toBe(300);
    expect(report.health.thinkTokenRatio).toBeCloseTo(300 / 3330, 10);
    expect(report.health.userStopped).toBe(1);
    expect(report.health.upstreamInterrupted).toBe(0);
    expect(report.health.truncated).toBe(1);
    expect(report.health.estimatedCount).toBe(1);
    expect(report.health.estimatedRatio).toBeCloseTo(1 / 6, 10);
  });

  it('年度瞬间明信片', () => {
    expect(report.moments.mostExpensive?.value).toBe(2.5);
    expect(report.moments.biggestContext?.value).toBe(1400);
    expect(report.moments.longestAnswer?.value).toBe(2000);
    expect(report.moments.fastest?.value).toBe(100);
    expect(report.moments.slowestFirstToken?.value).toBe(400);
    expect(report.moments.longestThink?.value).toBe(500);
    expect(report.moments.latestHour?.time).toBe('04:00');
    expect(report.moments.mostIntenseDay).toEqual({ date: '2026-01-05', requests: 2 });
  });

  it('幕后功臣：来源分布、扩展 / 脚本 / 接入与 Agent', () => {
    expect(report.origin.counts).toEqual({ tavern: 2, extension: 2, script: 1, unknown: 1 });
    expect(report.origin.topExtensions).toEqual([{ label: 'yuzuki-Memory', count: 2 }]);
    expect(report.origin.topScripts).toEqual([{ label: 'some-script', count: 1 }]);
    expect(report.origin.topEndpoints).toEqual([{ label: 'api.deepseek.com', count: 5 }]);
    expect(report.origin.endpointCount).toBe(1);
    expect(report.origin.agent).toEqual({ count: 1, runs: 1, turns: 3 });
  });

  it('年度人格：五维分数、标签与关键词', () => {
    expect(report.persona.scores).toEqual([
      { key: 'night', label: '熬夜', value: 50 },
      { key: 'loyal', label: '专一', value: 83 },
      { key: 'long', label: '长情', value: 7 },
      { key: 'cache', label: '缓存', value: 24 },
      { key: 'broad', label: '广度', value: 40 },
    ]);
    expect(report.persona.tags).toEqual(['熬夜冠军', '从一而终', '好奇心旺盛']);
    expect(report.persona.keyword).toBe('从一而终');
    expect(report.persona.summary).toContain('认准一个模型');
    expect(report.closing.summary).toContain('6 次请求');
  });

  it('没有会话标识的请求不参与会话之最，也不产生未分组会话', () => {
    const history = [
      { timestamp: ts(2026, 3, 1, 10, 0, 0), chatId: 'real-chat', chatName: '真实会话 - 2026-03-01@10h00m00s', model: 'deepseek-chat', total_tokens: 100, cost: 0.1 },
      { timestamp: ts(2026, 3, 2, 10, 0, 0), model: 'deepseek-chat', total_tokens: 100, cost: 0.1 },
      { timestamp: ts(2026, 3, 3, 10, 0, 0), chatId: '', chatName: '', model: 'deepseek-chat', total_tokens: 100, cost: 0.1 },
    ];
    const r = buildAnnualReport(history, 2026);
    expect(r.totalRequests).toBe(3);
    expect(r.sessions.count).toBe(1);
    expect(r.sessions.topByRequests?.chatId).toBe('real-chat');
    expect(r.sessions.topByRequests?.requests).toBe(1);
    expect(r.sessions.topByCost?.chatId).toBe('real-chat');
    expect(r.sessions.topBySpan?.chatId).toBe('real-chat');
    expect(r.sessions.topShare?.session.chatId).toBe('real-chat');
    expect(r.sessions.topShare?.ratio).toBeCloseTo(1 / 3, 10);
    expect(r.moments.mostExpensive?.session).toBe('真实会话');
  });

  it('旧记录缺 chatId 但有 chatName 时按会话名归组', () => {
    const history = [
      { timestamp: ts(2026, 4, 1, 10, 0, 0), chatName: '旧记录角色 - 2026-04-01@10h00m00s', model: 'deepseek-chat', total_tokens: 50, cost: 0.05 },
      { timestamp: ts(2026, 4, 2, 10, 0, 0), chatName: '旧记录角色 - 2026-04-01@10h00m00s', model: 'deepseek-chat', total_tokens: 50, cost: 0.05 },
    ];
    const r = buildAnnualReport(history, 2026);
    expect(r.sessions.count).toBe(1);
    expect(r.sessions.topByRequests?.chatId).toBe('name:旧记录角色 - 2026-04-01@10h00m00s');
    expect(r.sessions.topByRequests?.roleName).toBe('旧记录角色');
    expect(r.sessions.topByRequests?.requests).toBe(2);
    expect(r.roles.count).toBe(1);
  });
});

describe('年度报告：空数据与年份工具', () => {
  it('没有当年记录时返回空报告，不伪造数据', () => {
    const report = buildAnnualReport([], 2026);
    expect(report.hasData).toBe(false);
    expect(report.totalRequests).toBe(0);
    expect(report.roles.count).toBe(0);
    expect(report.roles.top).toEqual([]);
    expect(report.models.topModel).toBeNull();
    expect(report.persona.keyword).toBe('待续');
    expect(report.hourly).toHaveLength(24);
    expect(report.monthly).toHaveLength(12);
    expect(Object.keys(report.dailyRequests)).toEqual([]);
  });

  it('hasAnnualHistory 只认指定年份', () => {
    const history = sampleHistory();
    expect(hasAnnualHistory(history, 2026)).toBe(true);
    expect(hasAnnualHistory(history, 2025)).toBe(true);
    expect(hasAnnualHistory(history, 2027)).toBe(false);
    expect(hasAnnualHistory([], 2026)).toBe(false);
  });

  it('annualReportYear 固定为 2026 年度报告（跨年不滚动）', () => {
    expect(annualReportYear(ts(2026, 12, 31, 23, 59, 59))).toBe(2026);
    expect(annualReportYear(ts(2027, 1, 1, 0, 0, 0))).toBe(2026);
  });

  it('最晚时刻把凌晨算得更晚：03:20 晚于 23:59', () => {
    const history = [
      { timestamp: ts(2026, 5, 1, 23, 59, 0), chatId: 'c1', chatName: '星野 - 2026-05-01@23h59m00s', model: 'deepseek-chat', total_tokens: 10, cost: 0.1 },
      { timestamp: ts(2026, 5, 2, 3, 20, 0), chatId: 'c1', chatName: '星野 - 2026-05-02@03h20m00s', model: 'deepseek-chat', total_tokens: 10, cost: 0.1 },
    ];
    const r = buildAnnualReport(history, 2026);
    expect(r.latestTime).toEqual({ timestamp: ts(2026, 5, 2, 3, 20, 0), date: '2026-05-02', time: '03:20' });
    expect(r.moments.latestHour?.time).toBe('03:20');
  });

  it('入口横幅到次年 1 月 14 日结束，之后自动隐藏', () => {
    expect(annualBannerUntil(2026)).toBe(new Date(2027, 0, 14, 23, 59, 59, 999).getTime());
    expect(isAnnualBannerOpen(2026, ts(2026, 12, 31, 12))).toBe(true);
    expect(isAnnualBannerOpen(2026, ts(2027, 1, 14, 23, 59, 59))).toBe(true);
    expect(isAnnualBannerOpen(2026, ts(2027, 1, 15, 0, 0, 0))).toBe(false);
    expect(isAnnualBannerOpen(2026, annualBannerUntil(2026) + 1)).toBe(false);
  });
});
