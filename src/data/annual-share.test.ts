/** 年度分享卡数据层：候选数据项与配置归一（纯函数） */
import { describe, expect, it, vi } from 'vitest';
import { buildAnnualReport } from './annual-report';
import type { AnnualTavernData } from './tavern-year';
import {
  DEFAULT_SHARE_CONFIG,
  SHARE_BG_IMAGE_MAX_CHARS,
  SHARE_BG_OPACITY_MAX,
  SHARE_BG_OPACITY_MIN,
  SHARE_COPY_LIMIT,
  SHARE_MAX_CHIPS,
  SHARE_MAX_ITEMS,
  SHARE_PADDING_DEFAULT,
  SHARE_PADDING_MAX,
  SHARE_PADDING_MIN,
  SHARE_SCALE_MAX,
  SHARE_SCALE_MIN,
  SHARE_SIGNATURE_MAX,
  SHARE_STORAGE_KEY,
  SHARE_WIDTH_DEFAULT,
  SHARE_WIDTH_MAX,
  SHARE_WIDTH_MIN,
  buildShareItems,
  clearShareDraft,
  cleanShareSignature,
  normalizeShareConfig,
  readShareDraft,
  shareContextOf,
  writeShareDraft,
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
  const report = sampleReport();
  const ctx = shareContextOf(report, null);

  it('空配置回落到默认模板、默认项与这份报告的默认文案', () => {
    const config = normalizeShareConfig(null, ctx);
    expect(config.template).toBe(DEFAULT_SHARE_CONFIG.template);
    expect(config.items).toEqual(['requests', 'tokens', 'roles', 'topRole']);
    expect(config.signature).toBe('');
    expect(config.eyebrow).toBe('API USAGE · 2026');
    expect(config.title).toBe('2026');
    expect(config.width).toBe(SHARE_WIDTH_DEFAULT);
    expect(config.padding).toBe(SHARE_PADDING_DEFAULT);
    expect(config.scale).toBe(1);
    expect(config.stars).toBe(true);
    expect(config.planet).toBe(true);
    expect(config.watermark).toBe(true);
  });

  it('非法模板回默认，只留可用项、去重并封顶', () => {
    const config = normalizeShareConfig({
      template: 'unknown' as any,
      items: ['requests', 'requests', 'hotword' as any, 'tokens', 'cost', 'days', 'roles', 'topRole'],
      signature: 'Ada',
    }, ctx);
    expect(config.template).toBe('neon');
    expect(config.items).toEqual(['requests', 'tokens', 'cost', 'days', 'roles', 'topRole']);
    expect(config.items.length).toBe(SHARE_MAX_ITEMS);
    expect(config.signature).toBe('Ada');
  });

  it('可用项为空时 items 也为空，不凭空塞 id', () => {
    const empty = shareContextOf(buildAnnualReport([], 2026), null);
    expect(normalizeShareConfig({ items: ['requests'] }, empty).items).toEqual([]);
  });

  it('用户把数据块删光后不会被默认项回填', () => {
    const config = normalizeShareConfig({ items: [] }, ctx);
    expect(config.items).toEqual([]);
    const again = normalizeShareConfig(config, ctx);
    expect(again.items).toEqual([]);
  });

  it('文案字段可覆盖默认值，并按各自上限截断', () => {
    const config = normalizeShareConfig({
      title: '一'.repeat(80),
      closing: '第一行\n\n\n\n第二行',
      subtitle: '  我的副标题  ',
    }, ctx);
    expect(Array.from(config.title).length).toBe(SHARE_COPY_LIMIT.title);
    expect(config.closing).toBe('第一行\n\n第二行');
    expect(config.subtitle).toBe('我的副标题');
  });

  it('标签去重封顶，缺省时用候选前四个', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ text: '词' + i, count: '×' + (i + 1) }));
    const config = normalizeShareConfig({ chips: [...many, { text: '词0', count: '×9' }, { text: '   ', count: '' }] }, ctx);
    expect(config.chips.length).toBe(SHARE_MAX_CHIPS);
    expect(config.chips.map((c) => c.text)).toEqual(many.slice(0, SHARE_MAX_CHIPS).map((c) => c.text));
    const fallback = normalizeShareConfig(null, { ...ctx, chips: many });
    expect(fallback.chips.length).toBe(4);
  });

  it('数值夹到各自区间，非法值回默认', () => {
    const high = normalizeShareConfig({ width: 99999, padding: 999, scale: 99, bgImageOpacity: 5 }, ctx);
    expect(high.width).toBe(SHARE_WIDTH_MAX);
    expect(high.padding).toBe(SHARE_PADDING_MAX);
    expect(high.scale).toBe(SHARE_SCALE_MAX);
    expect(high.bgImageOpacity).toBe(SHARE_BG_OPACITY_MAX);
    const low = normalizeShareConfig({ width: 10, padding: 1, scale: 0.01, bgImageOpacity: 0 }, ctx);
    expect(low.width).toBe(SHARE_WIDTH_MIN);
    expect(low.padding).toBe(SHARE_PADDING_MIN);
    expect(low.scale).toBe(SHARE_SCALE_MIN);
    expect(low.bgImageOpacity).toBe(SHARE_BG_OPACITY_MIN);
    const junk = normalizeShareConfig({ width: 'abc' as any, scale: null as any }, ctx);
    expect(junk.width).toBe(SHARE_WIDTH_DEFAULT);
    expect(junk.scale).toBe(1);
  });

  it('自定义配色必须六色齐全才生效，否则回落模板', () => {
    const colors = { bg1: '#112233', bg2: '#223344', accent: '#FF6600', ink: '#FFFFFF', muted: '#CCCCCC', closing: '#00FFCC' };
    const config = normalizeShareConfig({ colors }, ctx);
    expect(config.colors?.accent).toBe('#ff6600');
    expect(normalizeShareConfig({ colors: { ...colors, closing: 'red' } }, ctx).colors).toBeNull();
    expect(normalizeShareConfig({ colors: { ...colors, ink: undefined } as any }, ctx).colors).toBeNull();
  });

  it('背景图只收 data:image/ 开头且不能太大', () => {
    const png = 'data:image/png;base64,AAAA';
    expect(normalizeShareConfig({ bgImage: png }, ctx).bgImage).toBe(png);
    expect(normalizeShareConfig({ bgImage: 'https://example.com/a.png' }, ctx).bgImage).toBe('');
    expect(normalizeShareConfig({ bgImage: 'data:image/png;base64,' + 'A'.repeat(SHARE_BG_IMAGE_MAX_CHARS) }, ctx).bgImage).toBe('');
  });

  it('草稿写读删走同一个存储键，坏数据当没有草稿', () => {
    const store: Record<string, string> = {};
    const fake = {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => { store[k] = v; },
      removeItem: (k: string) => { delete store[k]; },
    };
    vi.stubGlobal('localStorage', fake);
    try {
      expect(readShareDraft()).toBeNull();
      const config = normalizeShareConfig({ template: 'grid', items: ['tokens'], chips: [{ text: '继续', count: '×30' }], width: 720 }, ctx);
      expect(writeShareDraft(config)).toBe(true);
      const back = normalizeShareConfig(readShareDraft(), ctx);
      expect(back).toEqual(config);
      store[SHARE_STORAGE_KEY] = '{oops';
      expect(readShareDraft()).toBeNull();
      clearShareDraft();
      expect(readShareDraft()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('署名压空白、去控制字符并按字符截断', () => {
    expect(cleanShareSignature('  小\n明   ')).toBe('小 明');
    const long = '一二三四五六七八九十一二三四五六七八';
    expect(Array.from(cleanShareSignature(long)).length).toBe(SHARE_SIGNATURE_MAX);
    expect(cleanShareSignature(123 as any)).toBe('123');
  });
});
