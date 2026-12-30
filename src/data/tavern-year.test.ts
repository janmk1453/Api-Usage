/**
 * 酒馆年度聚合（tavern-year）：纯内存统计，用假消息直接喂 tallyChat，
 * 覆盖年份过滤、字数、重选、内心戏、角色榜、群聊、首末句与表情词频。
 */
import { describe, expect, it } from 'vitest';
import { createTavernAggregator, extractEmojis, plainChars, quoteSnippet, swipeCountOf } from './tavern-year';
import type { TavernChatRef } from './tavern-words';

const characterRef = (name: string, file = 'chat.jsonl'): TavernChatRef => ({
  kind: 'character',
  name,
  avatar: name + '.png',
  file,
  fallbackYear: 2026,
});

function msg(mes: string, opts: { user?: boolean; date?: string | null; swipes?: string[]; reasoning?: string; name?: string } = {}): any {
  const out: any = { mes, is_user: opts.user === true, send_date: opts.date === null ? undefined : opts.date || '2026-03-01T10:00:00' };
  if (opts.swipes) out.swipes = opts.swipes;
  if (opts.reasoning) out.extra = { reasoning: opts.reasoning };
  if (opts.name) out.name = opts.name;
  return out;
}

describe('酒馆年度聚合', () => {
  it('只统计目标年份的消息，缺时间的按会话名年份兜底，两边都没有就不算', () => {
    const agg = createTavernAggregator(2026);
    agg.tallyChat([
      msg('你好', { user: true, date: '2026-03-01T10:00:00' }),
      msg('去年说的话', { user: true, date: '2025-06-30T10:00:00' }),
      msg('今年的话没有时间', { user: true, date: null }),
      '不是对象',
      { is_user: true },
    ], characterRef('小夏'));
    const data = agg.finish();
    expect(data.userMessages).toBe(2);
    expect(data.messages).toBe(2);
    expect(data.chats).toBe(1);

    const aggNoYear = createTavernAggregator(2026);
    aggNoYear.tallyChat([msg('没有时间的会话', { user: true, date: null })], { kind: 'character', name: '无名', fallbackYear: null });
    expect(aggNoYear.finish().messages).toBe(0);
  });

  it('分别累加用户与角色字数、重选次数与内心戏，内心戏不计入正文字数', () => {
    const agg = createTavernAggregator(2026);
    agg.tallyChat([
      msg('继续 继续', { user: true }),
      msg('好的，我们继续。<p>正文</p>', { swipes: ['a', 'b', 'c'], reasoning: '先想 一下' }),
      msg('好的，我们继续。', { swipes: ['a'] }),
    ], characterRef('小夏'));
    const data = agg.finish();
    expect(data.userMessages).toBe(1);
    expect(data.userChars).toBe(4);
    expect(data.aiMessages).toBe(2);
    expect(data.aiChars).toBe(plainChars('好的，我们继续。') + plainChars('好的，我们继续。<p>正文</p>'));
    expect(data.swipes).toBe(2);
    expect(data.swipedMessages).toBe(1);
    expect(data.reasoningChars).toBe(4);
    expect(data.topSwipe?.swipes).toBe(2);
    expect(data.topSwipe?.name).toBe('小夏');
  });

  it('角色按字数排行，重选榜只给被重选过的角色', () => {
    const agg = createTavernAggregator(2026);
    agg.tallyChat([msg('一段相当长的角色回复，字数明显多于别人。'), msg('再来一条长回复凑字数用。', { swipes: ['a', 'b'] })], characterRef('话痨'));
    agg.tallyChat([msg('短。', { swipes: ['a', 'b', 'c', 'd'] }), msg('也短。')], characterRef('沉默者'));
    const data = agg.finish();
    expect(data.characterCount).toBe(2);
    expect(data.topCharacters[0].name).toBe('话痨');
    expect(data.topCharacters[0].messages).toBe(2);
    expect(data.swipeCharacters.map((c) => c.name)).toEqual(['沉默者', '话痨']);
    expect(data.swipeCharacters[0].swipes).toBe(3);
  });

  it('群聊消息单独统计，不进角色榜', () => {
    const agg = createTavernAggregator(2026);
    agg.tallyChat([msg('大家好', { name: '甲' }), msg('我是乙', { name: '乙' }), msg('我先说', { name: '甲' })], {
      kind: 'group',
      name: '联合宇宙',
      id: 'g1',
      groupMembers: 4,
      fallbackYear: 2026,
    });
    const data = agg.finish();
    expect(data.groupCount).toBe(1);
    expect(data.groupMessages).toBe(3);
    expect(data.groups[0]).toEqual({ name: '联合宇宙', messages: 3, members: 4 });
    expect(data.topCharacters).toEqual([]);
    expect(data.aiChars).toBe(plainChars('大家好') + plainChars('我是乙') + plainChars('我先说'));
  });

  it('记录第一条、最后一条与最长的一条用户消息', () => {
    const agg = createTavernAggregator(2026);
    agg.tallyChat([
      msg('三月先聊', { user: true, date: '2026-03-01T10:00:00' }),
      msg('这是一条明显更长的用户消息，用来当年度最长句', { user: true, date: '2026-05-01T10:00:00' }),
      msg('十二月的最后一句', { user: true, date: '2026-12-19T23:30:00' }),
    ], characterRef('小夏'));
    const data = agg.finish();
    expect(data.firstUser?.text).toBe('三月先聊');
    expect(data.lastUser?.text).toBe('十二月的最后一句');
    expect(data.longestUser?.text).toBe('这是一条明显更长的用户消息，用来当年度最长句');
    expect(data.longestAi).toBeNull();
  });

  it('统计用户消息里的表情与热词', () => {
    const agg = createTavernAggregator(2026);
    agg.tallyChat([msg('继续继续', { user: true }), msg('继续 😊😊', { user: true })], characterRef('小夏'));
    const data = agg.finish();
    expect(data.words[0]).toEqual({ word: '继续', count: 3 });
    expect(data.totalWords).toBe(3);
    expect(data.emojis[0]).toEqual({ emoji: '😊', count: 2 });
  });
});

describe('酒馆年度文本工具', () => {
  it('plainChars 去标签实体与空白后按字计', () => {
    expect(plainChars('<p>你好&nbsp;世界</p>')).toBe(4);
    expect(plainChars('<style>.a{}</style>正文加点文字')).toBe(6);
  });

  it('quoteSnippet 去标签压空白，过长时截断并加省略号', () => {
    expect(quoteSnippet('<b>你好</b>\n\n世界')).toBe('你好 世界');
    const long = '啊'.repeat(130);
    const snippet = quoteSnippet(long, 20);
    expect(Array.from(snippet).length).toBe(21);
    expect(snippet.endsWith('…')).toBe(true);
  });

  it('swipeCountOf 取 swipe 列表长度减一，没有列表为 0', () => {
    expect(swipeCountOf({ swipes: ['a', 'b', 'c'] })).toBe(2);
    expect(swipeCountOf({ swipes: ['a'] })).toBe(0);
    expect(swipeCountOf({})).toBe(0);
    expect(swipeCountOf(null)).toBe(0);
  });

  it('extractEmojis 抽出文本里的表情', () => {
    expect(extractEmojis('开心😊难过😭')).toEqual(['😊', '😭']);
    expect(extractEmojis('没有表情')).toEqual([]);
  });
});
