/** 年度分享卡数据层：候选数据项与配置归一（纯函数） */
import { describe, expect, it } from 'vitest';
import { buildAnnualReport } from './annual-report';
import type { AnnualTavernData } from './tavern-year';
import {
  DEFAULT_SHARE_CONFIG,
  SHARE_MAX_ITEMS,
  SHARE_SIGNATURE_MAX,
  buildShareItems,
  cleanShareSignature,
  normalizeShareConfig,
} from './annual-share';

const ts = (y: number, m: number, d: number, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi, 0).getTime();

function sampleReport() {
  const history: any[] = [
    {
      timestamp: ts(2026, 1, 5, 10),
      chatId: 'c1',
      chatName: '黄油大世界 - 2026-01-05@10h00m00s',
      model: 'deepseek-chat',
      total_tokens: 400000,
      cost: 1.5,
      cache_hit_tokens: 100,
      cache_miss_tokens: 900,
      completion_tokens: 1000,
      duration: 1000,
      tokenRate: 50,
      ttft: 200,
      streamed: true,
      requestOrigin: { kind: 'tavern', id: 'st', label: '酒馆主界面' },
    },
  ];
  return buildAnnualReport(history, 2026);
}

function tavernOf(patch: Partial<AnnualTavernData>): AnnualTavernData {
  return {
    year: 2026, chats: 1, characterCount: 1, messages: 2, userMessages: 1, aiMessages: 1,
    userChars: 10, aiChars: 0, reasoningChars: 0, swipes: 0, swipedMessages: 0,
    topCharacters: [], swipeCharacters: [], groups: [], groupCount: 0, groupMessages: 0,
    emojis: [], words: [], totalWords: 0, longestUser: null, longestAi: null,
    firstUser: null, lastUser: null, topSwipe: null,
    ...patch,
  };
}

describe('分享卡候选数据项', () => {
  it('只从有数据的维度里挑项，不伪造 0', () => {
    const items = buildShareItems(sampleReport(), null);
    const ids = items.map((i) => i.id);
    expect(ids).toContain('requests');
    expect(ids).toContain('tokens');
    expect(ids).toContain('cost');
    expect(ids).toContain('days');
    expect(ids).toContain('roles');
    expect(ids).toContain('topRole');
    expect(ids).toContain('topModel');
    expect(ids).toContain('night');
    expect(ids).not.toContain('hotword');
    expect(ids).not.toContain('swipes');
    expect(items.every((i) => i.value !== '' && i.value !== '0')).toBe(true);
  });

  it('没有年度记录时没有任何候选', () => {
    expect(buildShareItems(buildAnnualReport([], 2026), null)).toEqual([]);
  });

  it('有酒馆数据时补上热词、重选与角色台词', () => {
    const tavern = tavernOf({
      words: [{ word: '继续', count: 30 }],
      swipes: 12,
      aiChars: 56000,
    });
    const items = buildShareItems(sampleReport(), tavern);
    const byId = new Map(items.map((i) => [i.id, i]));
    expect(byId.get('hotword')?.value).toBe('继续');
    expect(byId.get('swipes')?.value).toBe('12');
    expect(byId.get('swipes')?.unit).toBe('次');
    expect(byId.get('lines')?.value).toBe('56,000');
  });
});

describe('分享卡配置归一', () => {
  const items = buildShareItems(sampleReport(), null);

  it('空配置回落到默认模板与默认项', () => {
    const config = normalizeShareConfig(null, items);
    expect(config.template).toBe(DEFAULT_SHARE_CONFIG.template);
    expect(config.items).toEqual(['requests', 'tokens', 'roles', 'topRole']);
    expect(config.signature).toBe('');
  });

  it('非法模板回默认，只留可用项、去重并封顶', () => {
    const config = normalizeShareConfig({
      template: 'unknown' as any,
      items: ['requests', 'requests', 'hotword' as any, 'tokens', 'cost', 'days', 'roles', 'topRole' ],
      signature: 'Ada',
    }, items);
    expect(config.template).toBe('neon');
    expect(config.items).toEqual(['requests', 'tokens', 'cost', 'days', 'roles', 'topRole']);
    expect(config.items.length).toBe(SHARE_MAX_ITEMS);
    expect(config.signature).toBe('Ada');
  });

  it('可用项为空时 items 也为空，不凭空塞 id', () => {
    const config = normalizeShareConfig({ items: ['requests'] }, []);
    expect(config.items).toEqual([]);
  });

  it('署名压空白、去控制字符并按字符截断', () => {
    expect(cleanShareSignature('  小\n明   ')).toBe('小 明');
    const long = '一二三四五六七八九十一二三四五六七八';
    expect(Array.from(cleanShareSignature(long)).length).toBe(SHARE_SIGNATURE_MAX);
    expect(cleanShareSignature(123 as any)).toBe('123');
  });
});
