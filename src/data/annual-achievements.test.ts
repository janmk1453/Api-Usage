/** 年度成就徽章：按用量记录与酒馆聊天数据自动点亮，阈值联动住在 annual-achievements.ts 一处 */
import { describe, expect, it } from 'vitest';
import { buildAnnualReport, type AnnualReport } from './annual-report';
import type { AnnualTavernData } from './tavern-year';
import { buildAnnualBadges } from './annual-achievements';

function baseReport(): AnnualReport {
  const history: any[] = [{
    timestamp: new Date(2026, 5, 1, 10, 0, 0).getTime(),
    chatId: 'c1',
    chatName: '角色 - 2026-06-01@10h00m00s',
    model: 'deepseek-chat',
    total_tokens: 1000,
    cost: 0.01,
  }];
  return buildAnnualReport(history, 2026);
}

function ids(report: AnnualReport, tavern: AnnualTavernData | null = null): string[] {
  return buildAnnualBadges(report, tavern).map((b) => b.id);
}

function tavernOf(patch: Partial<AnnualTavernData>): AnnualTavernData {
  return {
    year: 2026,
    chats: 1,
    characterCount: 1,
    messages: 2,
    userMessages: 1,
    aiMessages: 1,
    userChars: 0,
    aiChars: 0,
    reasoningChars: 0,
    swipes: 0,
    swipedMessages: 0,
    topCharacters: [],
    swipeCharacters: [],
    groups: [],
    groupCount: 0,
    groupMessages: 0,
    emojis: [],
    words: [],
    totalWords: 0,
    longestUser: null,
    longestAi: null,
    firstUser: null,
    lastUser: null,
    topSwipe: null,
    ...patch,
  };
}

describe('年度成就徽章', () => {
  it('没有年度用量记录时一枚徽章都不点亮', () => {
    expect(buildAnnualBadges(buildAnnualReport([], 2026), null)).toEqual([]);
  });

  it('用量够门槛时点亮对应徽章', () => {
    const report = baseReport();
    report.totalRequests = 12_000;
    report.activeDays = 310;
    report.nightRatio = 0.3;
    report.longestActiveStreak = 40;
    report.totalTokens = 2_000_000;
    report.models.count = 11;
    report.models.topShare = 0.6;
    report.billing.cacheHitRate = 0.4;
    report.sessions.count = 25;
    report.roles.count = 31;
    report.health.truncated = 0;
    const lit = ids(report);
    expect(lit).toContain('requests1k');
    expect(lit).toContain('requests10k');
    expect(lit).toContain('days100');
    expect(lit).toContain('days200');
    expect(lit).toContain('days300');
    expect(lit).toContain('night');
    expect(lit).toContain('streak');
    expect(lit).toContain('models3');
    expect(lit).toContain('models10');
    expect(lit).toContain('loyal');
    expect(lit).toContain('cache');
    expect(lit).toContain('sessions20');
    expect(lit).toContain('roles10');
    expect(lit).toContain('roles30');
    expect(lit).toContain('tokens1m');
    expect(lit).toContain('truncate');
  });

  it('用量不够时不窜改门槛，截断过的记录不点亮截断克星', () => {
    const report = baseReport();
    report.totalRequests = 100;
    report.health.truncated = 1;
    const lit = ids(report);
    expect(lit).not.toContain('requests1k');
    expect(lit).not.toContain('requests10k');
    expect(lit).not.toContain('days100');
    expect(lit).not.toContain('truncate');
  });

  it('酒馆聊天维度在读到聊天记录后才参与评定', () => {
    const report = baseReport();
    report.totalRequests = 100;
    const tavern = tavernOf({
      swipes: 520,
      groupMessages: 2,
      reasoningChars: 120_000,
      userMessages: 30,
      userChars: 30 * 70,
      aiChars: 1_000_000,
    });
    const lit = ids(report, tavern);
    expect(lit).toContain('swipes100');
    expect(lit).toContain('swipes500');
    expect(lit).toContain('words100k');
    expect(lit).toContain('words1m');
    expect(lit).toContain('group');
    expect(lit).toContain('thinker');
    expect(lit).toContain('writer');
    expect(ids(report, null)).not.toContain('swipes100');
  });

  it('平均每条不到 15 字的惜字如金点亮「继续」', () => {
    const tavern = tavernOf({ userMessages: 60, userChars: 60 * 4 });
    expect(ids(baseReport(), tavern)).toContain('quick');
  });
});
