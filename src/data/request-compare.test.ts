import { describe, expect, it } from 'vitest';
import {
  alignMessages,
  cacheBreakOf,
  compareParams,
  compareRequests,
  diffLines,
  messageTextOf,
  parseRequestPayload,
  payloadFromEntry,
  type CompareMessage,
  type RequestPayload,
} from './request-compare';

const msg = (role: string, text: string): CompareMessage => ({ role, text });

function payload(messages: CompareMessage[], params: RequestPayload['params'] = []): RequestPayload {
  return { params, messages, messageCount: messages.length, source: 'body', clipped: false };
}

describe('parseRequestPayload / payloadFromEntry', () => {
  it('归档请求体按 messages 与其余参数拆开', () => {
    const parsed = parseRequestPayload(JSON.stringify({
      model: 'deepseek-v4-flash',
      temperature: 1,
      messages: [
        { role: 'system', content: '你是助手' },
        { role: 'user', content: '你好' },
      ],
    }));
    expect(parsed).not.toBeNull();
    expect(parsed!.messages).toEqual([msg('system', '你是助手'), msg('user', '你好')]);
    expect(parsed!.params.map((item) => item.key)).toEqual(['model', 'temperature']);
    expect(parsed!.source).toBe('body');
    expect(parsed!.clipped).toBe(false);
  });

  it('分段数组式 content 取其中的文本，图片段占位', () => {
    const parsed = parseRequestPayload(JSON.stringify({
      messages: [{ role: 'user', content: [{ type: 'text', text: '看图' }, { type: 'image_url', image_url: { url: 'x' } }] }],
    }));
    expect(parsed!.messages[0].text).toBe('看图\n[图片]');
  });

  it('没有请求体时回退 fullRequest 参数摘要，再回退 messages 截断摘要', () => {
    const fromFull = payloadFromEntry({ fullRequest: { model: 'm', max_tokens: 65536, messages_length: 40 } }, null);
    expect(fromFull!.source).toBe('summary');
    expect(fromFull!.clipped).toBe(true);
    expect(fromFull!.messageCount).toBe(40);
    expect(fromFull!.params.map((item) => item.key)).toEqual(['model', 'max_tokens', 'messages_length']);

    const fromMessages = payloadFromEntry({ messages: [{ role: 'user', content: 'hi' }] }, null);
    expect(fromMessages!.messages).toEqual([msg('user', 'hi')]);
    expect(fromMessages!.messageCount).toBe(1);
    expect(fromMessages!.params).toEqual([]);
  });

  it('空内容返回 null', () => {
    expect(parseRequestPayload('')).toBeNull();
    expect(parseRequestPayload('not json')).toBeNull();
    expect(payloadFromEntry({}, null)).toBeNull();
  });

  it('messageTextOf 对对象与 null 都给出稳定文本', () => {
    expect(messageTextOf('abc')).toBe('abc');
    expect(messageTextOf(null)).toBe('');
    expect(messageTextOf({ a: 1 })).toBe('{"a":1}');
  });
});

describe('diffLines', () => {
  it('同前缀后追加一行：只剩新增', () => {
    const lines = diffLines('a\nb', 'a\nb\nc');
    expect(lines.filter((line) => line.op === 'same').map((line) => line.text)).toEqual(['a', 'b']);
    expect(lines.filter((line) => line.op === 'added').map((line) => line.text)).toEqual(['c']);
    expect(lines.filter((line) => line.op === 'removed')).toHaveLength(0);
  });

  it('中间一行被改写：一条删一条加，首尾保持相同', () => {
    const lines = diffLines('头\n旧\n尾', '头\n新\n尾');
    expect(lines.map((line) => line.op)).toEqual(['same', 'removed', 'added', 'same']);
  });

  it('两边都是空文本时没有差异行', () => {
    expect(diffLines('', '')).toEqual([]);
  });
});

describe('compareParams', () => {
  it('区分新增 / 改动 / 删除 / 相同，且顺序以当前请求为准', () => {
    const diffs = compareParams(
      [{ key: 'temperature', value: 1 }, { key: 'max_tokens', value: 8192 }, { key: 'top_p', value: 0.9 }],
      [{ key: 'temperature', value: 1 }, { key: 'max_tokens', value: 65536 }, { key: 'stream', value: true }],
    );
    expect(diffs.map((item) => [item.key, item.status])).toEqual([
      ['temperature', 'same'],
      ['max_tokens', 'changed'],
      ['stream', 'added'],
      ['top_p', 'removed'],
    ]);
  });
});

describe('alignMessages', () => {
  it('完全相同的请求全部是 same', () => {
    const base = [msg('system', 'x'), msg('user', '你好')];
    const segments = alignMessages(base, base.map((item) => ({ ...item })));
    expect(segments.map((segment) => segment.status)).toEqual(['same', 'same']);
  });

  it('末尾追加一条：新增，前面仍是 same', () => {
    const before = [msg('user', '一'), msg('assistant', '二')];
    const after = [...before, msg('user', '三')];
    const segments = alignMessages(before, after);
    expect(segments.map((segment) => segment.status)).toEqual(['same', 'same', 'added']);
    expect(segments[2].role).toBe('user');
  });

  it('同一角色的一条被改写：合并为 changed 并给出逐行差异', () => {
    const before = [msg('system', '设定'), msg('user', '第一行\n第二行\n第三行'), msg('assistant', '答复')];
    const after = [msg('system', '设定'), msg('user', '第一行\n第二行已改\n第三行'), msg('assistant', '答复')];
    const segments = alignMessages(before, after);
    expect(segments.map((segment) => segment.status)).toEqual(['same', 'changed', 'same']);
    const changed = segments[1];
    expect(changed.addedLines).toBe(1);
    expect(changed.removedLines).toBe(1);
    expect(changed.lead).toBe('第二行已改');
  });

  it('角色不同不合并：一删一加', () => {
    const segments = alignMessages([msg('user', '同样的文字')], [msg('assistant', '同样的文字')]);
    expect(segments.map((segment) => segment.status)).toEqual(['removed', 'added']);
  });

  it('消息很多时降级为顺序对齐，不抛错', () => {
    const before = Array.from({ length: 900 }, (_, i) => msg(i % 2 ? 'assistant' : 'user', 'line ' + i));
    const after = before.concat([msg('user', '新的一轮')]);
    const segments = alignMessages(before, after);
    expect(segments.filter((segment) => segment.status === 'same')).toHaveLength(900);
    expect(segments[segments.length - 1].status).toBe('added');
  });
});

describe('compareRequests / 缓存断点', () => {
  it('统计四类段数，并从头计算共同前缀', () => {
    const before = payload([
      msg('system', '系统提示'),
      msg('user', 'A'),
      msg('assistant', 'B'),
      msg('user', 'C'),
    ], [{ key: 'max_tokens', value: 8192 }]);
    const after = payload([
      msg('system', '系统提示'),
      msg('user', 'A'),
      msg('assistant', 'B2'),
      msg('user', 'C'),
      msg('user', 'D'),
    ], [{ key: 'max_tokens', value: 65536 }]);

    const result = compareRequests(before, after);
    expect(result.counts).toEqual({ added: 1, removed: 0, changed: 1, same: 3 });
    expect(result.cache.sameMessages).toBe(2);
    expect(result.cache.sameChars).toBe('系统提示'.length + 1);
    expect(result.cache.divergeAt).toBe(3);
    expect(result.cache.divergeRole).toBe('assistant');
    expect(result.params.find((param) => param.key === 'max_tokens')!.status).toBe('changed');
  });

  it('第一条就不同时缓存断点为 0', () => {
    const result = compareRequests(payload([msg('user', '新')]), payload([msg('user', '旧')]));
    expect(result.cache.sameMessages).toBe(0);
    expect(result.cache.divergeAt).toBe(1);
  });

  it('两条完全一致时断点等于消息条数', () => {
    const base = [msg('user', 'a'), msg('assistant', 'b')];
    const result = compareRequests(payload(base), payload(base.map((item) => ({ ...item }))));
    expect(result.cache.sameMessages).toBe(2);
    expect(result.cache.divergeAt).toBe(2);
    expect(result.cache.divergeRole).toBe('');
  });

  it('cacheBreakOf 直接按段状态计算', () => {
    const segments = alignMessages([msg('user', 'a')], [msg('user', 'a'), msg('user', 'b')]);
    expect(cacheBreakOf(segments)).toEqual({ sameMessages: 1, sameChars: 1, divergeAt: 2, divergeRole: 'user' });
  });
});
