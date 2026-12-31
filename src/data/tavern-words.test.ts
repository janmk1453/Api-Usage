import { describe, expect, it } from 'vitest';
import {
  acceptToken,
  chatYearFromFileName,
  countWordFrequency,
  extractUserMessages,
  parseMessageDate,
  selectYearMessages,
  tokenizeText,
  WORD_TOP_N,
} from './tavern-words';

describe('年度词频数据层', () => {
  it('解析酒馆消息时间：ISO、旧式英文日期、秒 / 毫秒时间戳', () => {
    const iso = parseMessageDate('2026-12-19T15:45:37.539Z');
    expect(iso).not.toBeNull();
    expect(new Date(iso as number).getUTCFullYear()).toBe(2026);

    const human = parseMessageDate('December 19, 2026 3:45pm');
    expect(human).not.toBeNull();
    expect(new Date(human as number).getFullYear()).toBe(2026);
    expect(new Date(human as number).getHours()).toBe(15);

    expect(parseMessageDate(1766100000)).toBe(1766100000000);
    expect(parseMessageDate(1766100000000)).toBe(1766100000000);
    expect(parseMessageDate('1766100000')).toBe(1766100000000);
    expect(parseMessageDate('')).toBeNull();
    expect(parseMessageDate('not a date')).toBeNull();
  });

  it('只取用户发送的消息，跳过角色、系统、隐藏与空消息', () => {
    const msgs = extractUserMessages([
      { name: 'char', is_user: false, mes: '角色的回复', send_date: '2026-03-01T10:00:00Z' },
      { name: 'you', is_user: true, mes: '你好呀', send_date: '2026-03-01T10:01:00Z' },
      { name: 'you', is_user: true, is_system: true, mes: '系统提示', send_date: '2026-03-01T10:02:00Z' },
      { name: 'you', is_user: true, mes: '   ', send_date: '2026-03-01T10:03:00Z' },
      { name: 'you', is_user: true, mes: '隐藏内容', send_date: '2026-03-01T10:04:00Z', extra: { hidden: true } },
      { role: 'user', content: [{ type: 'text', text: '数组内容' }], timestamp: 1766100000 },
      { role: 'assistant', content: '助手内容', timestamp: 1766100000 },
      { name: 'you', is_user: true, mes: '没有时间的消息' },
    ]);
    expect(msgs.map((m) => m.text)).toEqual(['你好呀', '数组内容', '没有时间的消息']);
    expect(msgs[0].year).toBe(2026);
    expect(msgs[1].year).not.toBeNull();
    expect(msgs[2].year).toBeNull();
    expect(extractUserMessages(null)).toEqual([]);
    expect(extractUserMessages({ error: true })).toEqual([]);
  });

  it('按消息年份筛选，缺失时间时用会话名年份兜底', () => {
    const msgs = extractUserMessages([
      { is_user: true, mes: '去年的', send_date: '2025-06-30T12:00:00Z' },
      { is_user: true, mes: '今年的', send_date: '2026-01-01T00:01:00Z' },
      { is_user: true, mes: '没时间' },
    ]);
    expect(selectYearMessages(msgs, 2026, null)).toEqual(['今年的']);
    expect(selectYearMessages(msgs, 2026, 2026)).toEqual(['今年的', '没时间']);
    expect(selectYearMessages(msgs, 2026, 2025)).toEqual(['今年的']);
  });

  it('从默认会话名末尾提取年份，自定义名返回 null', () => {
    expect(chatYearFromFileName('黄油大世界 - 2026-12-19@15h45m37s539ms.jsonl')).toBe(2026);
    expect(chatYearFromFileName('角色 - 2025-01-02@03h04m05s')).toBe(2025);
    expect(chatYearFromFileName('角色 - 2026-01-02@03h04m05s (1)')).toBe(2026);
    expect(chatYearFromFileName('我的自定义会话')).toBeNull();
    expect(chatYearFromFileName('角色 - 2026-01-02')).toBeNull();
  });

  it('只保留两个及以上字符的词，丢弃单字、纯数字与符号，英文统一小写', () => {
    expect(acceptToken('Hello')).toBe('hello');
    expect(acceptToken('12345')).toBeNull();
    expect(acceptToken('好')).toBeNull();
    expect(acceptToken('的')).toBeNull();
    expect(acceptToken('a')).toBeNull();
    expect(acceptToken('我们')).toBe('我们');
    expect(acceptToken('继续')).toBe('继续');
    expect(acceptToken('AI')).toBe('ai');
    expect(acceptToken("don't")).toBe("don't");
    expect(acceptToken('...')).toBeNull();
  });

  it('中文分词保留两个及以上字符的词（不过滤停用词、虚词），不保留单字', () => {
    const tokens = tokenizeText('继续，继续！今天天气真好，我们一起去公园玩吧！我的书 的');
    expect(tokens).toContain('继续');
    expect(tokens).toContain('天气');
    expect(tokens).toContain('公园');
    expect(tokens).toContain('我们');
    expect(tokens).not.toContain('的');
    expect(tokens).not.toContain('吧');
    expect(tokens.every((t) => Array.from(t).length >= 2)).toBe(true);
  });

  it('中文按词切分，不依赖运行环境的 Intl.Segmenter（逐字切分的 WebView 也能切出「继续」）', () => {
    const intl: any = Intl;
    const original = intl.Segmenter;
    intl.Segmenter = class {
      segment(text: string) {
        return Array.from(text).map((ch) => ({ segment: ch, isWordLike: true }));
      }
    };
    try {
      const tokens = tokenizeText('继续，继续！我们一起');
      expect(tokens).toContain('继续');
      expect(tokens).toContain('我们');
      expect(tokens).toContain('一起');
      expect(tokens).not.toContain('继');
      expect(tokens.every((t) => Array.from(t).length >= 2)).toBe(true);
    } finally {
      intl.Segmenter = original;
    }
  });

  it('去掉代码块、链接、HTML 与 markdown 符号后再分词', () => {
    const tokens = tokenizeText('看这个 https://example.com/abc **重要** <b>内容</b> ```code block``` 结束');
    expect(tokens).toContain('重要');
    expect(tokens).toContain('内容');
    expect(tokens).not.toContain('https');
    expect(tokens).not.toContain('code');
  });

  it('词频统计按次数倒序并截断 Top N', () => {
    const { totalWords, top } = countWordFrequency(['Hello world, hello there!', 'hello world']);
    expect(totalWords).toBe(6);
    expect(top[0]).toEqual({ word: 'hello', count: 3 });
    expect(top[1]).toEqual({ word: 'world', count: 2 });
    expect(top.length).toBeLessThanOrEqual(WORD_TOP_N);

    const small = countWordFrequency(['继续继续继续', '继续'], 1);
    expect(small.top).toHaveLength(1);
    expect(small.top[0].word).toBe('继续');
    expect(small.top[0].count).toBe(4);
    expect(small.totalWords).toBeGreaterThan(0);
  });
});
