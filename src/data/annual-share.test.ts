import { describe, expect, it } from 'vitest';
import {
  SHARE_CLOSING_DEFAULT,
  SHARE_KEYWORD_MAX,
  SHARE_STAT_IDS,
  SHARE_TEMPLATE_IDS,
  applyShareAuthor,
  applyShareBlock,
  applyShareClosing,
  cleanShareText,
  defaultShareConfig,
  normalizeShareConfig,
  shareCardModel,
  shareContextOf,
  toggleShareBadge,
  toggleShareStat,
  toggleShareWord,
} from './annual-share';
import { buildAnnualReport } from './annual-report';

const ts = (y: number, m: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, m - 1, d, h, mi, s).getTime();

function sampleReport() {
  return buildAnnualReport([
    {
      timestamp: ts(2026, 3, 5, 10, 0, 0),
      chatId: 'chat-1',
      chatName: '星野 - 2026-03-05@10h00m00s',
      model: 'deepseek-chat',
      total_tokens: 120000,
      cost: 0.5,
      requestOrigin: { kind: 'tavern', id: 'st', label: '酒馆主界面' },
    },
    {
      timestamp: ts(2026, 5, 6, 21, 0, 0),
      chatId: 'chat-2',
      chatName: '旅人 - 2026-05-06@21h00m00s',
      model: 'deepseek-reasoner',
      total_tokens: 8000,
      cost: 0.05,
      requestOrigin: { kind: 'tavern', id: 'st', label: '酒馆主界面' },
    },
  ], 2026);
}

describe('annual share config', () => {
  it('默认打开称号、收尾与四个最常见数字', () => {
    const cfg = defaultShareConfig();
    expect(cfg.template).toBe('neon');
    expect(cfg.identity).toBe(true);
    expect(cfg.author).toBe(false);
    expect(cfg.keywords).toBe(false);
    expect(cfg.topRole).toBe(false);
    expect(cfg.achievements).toBe(false);
    expect(cfg.closing).toBe(true);
    expect(cfg.closingText).toBe(SHARE_CLOSING_DEFAULT);
    expect(cfg.stats.roles).toBe(true);
    expect(cfg.stats.sessions).toBe(true);
    expect(cfg.stats.requests).toBe(true);
    expect(cfg.stats.days).toBe(true);
    expect(cfg.stats.tokens).toBe(false);
    expect(cfg.stats.cost).toBe(false);
  });

  it('文案清洗去掉控制字符、压空白并按字符截断', () => {
    expect(cleanShareText('  旅 人\n\t一\u0000号  ', 20)).toBe('旅 人 一 号');
    expect(Array.from(cleanShareText('一二三四五六七八九十', 4)).join('')).toBe('一二三四');
    expect(cleanShareText(null, 10)).toBe('');
  });

  it('上下文取称号、最活跃角色卡、最常用模型与六个数字', () => {
    const ctx = shareContextOf(sampleReport() as any, null);
    expect(ctx.identityTitle.length).toBeGreaterThan(0);
    expect(ctx.topRole?.label).toBe('最活跃角色卡');
    expect(ctx.topRole?.value).toContain('星野');
    expect(ctx.topModel?.label).toBe('最常用的模型');
    expect(ctx.topModel?.value).toContain('deepseek-chat');
    for (const id of SHARE_STAT_IDS) expect(ctx.stats[id].value).toBeTruthy();
    expect(ctx.stats.roles.label).toBe('位角色');
    expect(ctx.stats.requests.value).toBe('2');
    expect(ctx.keywords).toEqual([]);
    expect(ctx.closingLine).toContain('个角色的世界');
  });

  it('空报告不给角色卡与模型，收尾用兜底句', () => {
    const ctx = shareContextOf(buildAnnualReport([], 2026) as any, null);
    expect(ctx.topRole).toBeNull();
    expect(ctx.topModel).toBeNull();
    expect(ctx.badges).toEqual([]);
    expect(ctx.closingLine).toBe('这一年，你一直在这里。');
  });

  it('归一化只接受合法模板、候选关键词与候选成就', () => {
    const report = sampleReport() as any;
    const words = ['继续', '好的', '星野', '你好', '然后', '一个', '第七个'];
    const tavern: any = { words: words.map((word, i) => ({ word, count: 10 - i })) };
    const ctx = shareContextOf(report, tavern);
    expect(ctx.keywords.length).toBe(6);
    const cfg = normalizeShareConfig({
      template: 'nope' as any,
      authorName: ' 这是一个非常非常非常非常非常非常长的名字 ',
      closingText: '一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十',
      keywordWords: ['继续', '不存在', '继续', '好的'],
      badgeIds: ['not-a-badge'],
      stats: { roles: false } as any,
    }, ctx);
    expect(SHARE_TEMPLATE_IDS.indexOf(cfg.template)).toBeGreaterThanOrEqual(0);
    expect(cfg.template).toBe('neon');
    expect(Array.from(cfg.authorName).length).toBe(20);
    expect(Array.from(cfg.closingText).length).toBe(32);
    expect(cfg.keywordWords).toEqual(['继续', '好的']);
    expect(cfg.badgeIds).toEqual([]);
    expect(cfg.stats.roles).toBe(false);
    expect(cfg.stats.sessions).toBe(true);
  });

  it('打开成就与关键词时自动补全子项，关闭不清空已选', () => {
    const report = sampleReport() as any;
    const ctx = shareContextOf(report, null);
    const base = normalizeShareConfig(null, ctx);
    const withAchievements = applyShareBlock(base, 'achievements', true, ctx);
    expect(withAchievements.badgeIds.length).toBe(ctx.badges.length);
    const off = applyShareBlock(withAchievements, 'achievements', false, ctx);
    expect(off.achievements).toBe(false);
    expect(off.badgeIds.length).toBe(ctx.badges.length);
    const tavern: any = { words: [{ word: '继续', count: 30 }, { word: '好的', count: 20 }] };
    const ctx2 = shareContextOf(report, tavern);
    const withWords = applyShareBlock(normalizeShareConfig(null, ctx2), 'keywords', true, ctx2);
    expect(withWords.keywordWords).toEqual(['继续', '好的']);
  });

  it('输入署名自动打开署名开关，清空后不自动关闭', () => {
    const report = sampleReport() as any;
    const ctx = shareContextOf(report, null);
    const on = applyShareAuthor(normalizeShareConfig(null, ctx), '旅人');
    expect(on.author).toBe(true);
    expect(on.authorName).toBe('旅人');
    const cleared = applyShareAuthor(on, '   ');
    expect(cleared.authorName).toBe('');
    expect(cleared.author).toBe(true);
    const closing = applyShareClosing(on, '新年快乐');
    expect(closing.closingText).toBe('新年快乐');
  });

  it('关键词最多选 6 个，数字与成就可单独勾选', () => {
    const report = sampleReport() as any;
    const tavern: any = { words: Array.from({ length: 8 }, (_, i) => ({ word: '词' + i, count: 20 - i })) };
    const ctx = shareContextOf(report, tavern);
    let cfg = normalizeShareConfig(null, ctx);
    for (const k of ctx.keywords) cfg = toggleShareWord(cfg, k.word, true);
    expect(cfg.keywordWords.length).toBe(SHARE_KEYWORD_MAX);
    cfg = toggleShareStat(cfg, 'tokens', true);
    expect(cfg.stats.tokens).toBe(true);
    cfg = toggleShareBadge(cfg, 'nope', true);
    expect(cfg.badgeIds).toEqual(['nope']);
    cfg = toggleShareBadge(cfg, 'nope', false);
    expect(cfg.badgeIds).toEqual([]);
  });

  it('卡片模型按开关取舍：关掉称号就用「我的 2026」与兜底副标题', () => {
    const report = sampleReport() as any;
    const ctx = shareContextOf(report, null);
    const cfg = normalizeShareConfig({ identity: false, author: false, closing: false }, ctx);
    const model = shareCardModel(report, ctx, cfg);
    expect(model.title).toBe('我的 2026');
    expect(model.subtitle).toBe('一页纸，装下这一年活过的世界。');
    expect(model.authorLine).toBe('');
    expect(model.closing).toBeNull();
    expect(model.info).toEqual([]);
    expect(model.words).toEqual([]);
    expect(model.badges).toEqual([]);
    expect(model.stats.length).toBe(4);
  });

  it('卡片模型带上署名、角色卡、模型、关键词、成就与收尾', () => {
    const report = sampleReport() as any;
    const tavern: any = { words: [{ word: '继续', count: 42 }, { word: '好的', count: 12 }] };
    const ctx = shareContextOf(report, tavern);
    let cfg = normalizeShareConfig(null, ctx);
    cfg = applyShareAuthor(cfg, '旅人');
    cfg = applyShareBlock(cfg, 'topRole', true, ctx);
    cfg = applyShareBlock(cfg, 'topModel', true, ctx);
    cfg = applyShareBlock(cfg, 'keywords', true, ctx);
    cfg = applyShareBlock(cfg, 'achievements', true, ctx);
    const model = shareCardModel(report, ctx, cfg);
    expect(model.authorLine).toBe('—— 旅人');
    expect(model.info.map((i) => i.label)).toEqual(['最活跃角色卡', '最常用的模型']);
    expect(model.words.length).toBe(2);
    expect(model.words[0].count).toBe(42);
    expect(model.badges.length).toBe(ctx.badges.length);
    expect(model.closing?.text).toBe(SHARE_CLOSING_DEFAULT);
    expect(model.stats.length).toBe(4);
    expect(model.title).toBe(ctx.identityTitle);
  });
});
