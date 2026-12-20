/**
 * 请求探针（技术验证版）—— 纯逻辑单测
 *
 * 只覆盖不需要 DOM / 网络的部分：端点识别、usage 解析、发起方与用途归类、对账匹配。
 * 采集与页面渲染依赖宿主环境，交给真机验证。
 */
import { describe, it, expect } from 'vitest';
import { endpointOf, readUsageFromText } from './capture';
import {
  actorFromLocation,
  actorFromStack,
  classifyPurpose,
  fingerprint,
  pluginNameFromPath,
  promptHintOf,
  stackTopFrame,
  structuralLabel,
  PROMPT_HINT_LIMIT,
} from './classify';
import { findEstimatedSettlement, findSettlement, MATCH_WINDOW_MS, modelLooseMatch, normalizeModel, probeKeyOf, stripModelTag, type Settlement } from './match';

describe('端点识别', () => {
  it('只认酒馆后端转发的 generate 端点', () => {
    expect(endpointOf('/api/backends/chat-completions/generate')).toBe('chat');
    expect(endpointOf('https://host/api/backends/text-completions/generate')).toBe('text');
    expect(endpointOf('/api/backends/foo/generate')).toBe('other');
  });

  it('不认识的请求一律不采集', () => {
    expect(endpointOf('/api/backends/chat-completions/status')).toBeNull();
    expect(endpointOf('/api/settings/get')).toBeNull();
    expect(endpointOf('https://api.deepseek.com/v1/chat/completions')).toBeNull();
    expect(endpointOf('')).toBeNull();
  });
});

describe('usage 解析', () => {
  it('读得懂非流式 JSON', () => {
    const body = JSON.stringify({ choices: [{ message: { content: 'hi' } }], usage: { prompt_tokens: 120, completion_tokens: 30, total_tokens: 150 } });
    expect(readUsageFromText(body)).toMatchObject({ prompt: 120, completion: 30, total: 150, hit: 0, miss: 120 });
  });

  it('读得懂命中明细', () => {
    const body = JSON.stringify({ usage: { prompt_tokens: 100, completion_tokens: 10, total_tokens: 110, prompt_tokens_details: { cached_tokens: 60 } } });
    expect(readUsageFromText(body)).toMatchObject({ prompt: 100, hit: 60, miss: 40 });
  });

  it('读得懂 SSE：取最后一条带 usage 的分片', () => {
    const sse = [
      'data: {"choices":[{"delta":{"content":"a"}}]}',
      'data: {"usage":{"prompt_tokens":40,"completion_tokens":0}}',
      'data: {"usage":{"prompt_tokens":40,"completion_tokens":8,"total_tokens":48}}',
      'data: [DONE]',
    ].join('\n');
    expect(readUsageFromText(sse)).toMatchObject({ prompt: 40, completion: 8, total: 48 });
  });

  it('没有 usage 时返回 null（第三方直连常见）', () => {
    expect(readUsageFromText('data: {"choices":[]}')).toBeNull();
    expect(readUsageFromText('')).toBeNull();
    expect(readUsageFromText('不是 JSON')).toBeNull();
  });
});

describe('发起方判定', () => {
  it('从扩展路径取出插件名', () => {
    expect(pluginNameFromPath('http://h/scripts/extensions/third-party/MVU/index.html?v=2')).toBe('MVU');
    expect(pluginNameFromPath('/scripts/extensions/third-party/填表/table.js')).toBe('填表');
    expect(pluginNameFromPath('http://h/script.js')).toBeNull();
  });

  it('执行上下文优先：插件 iframe 直接归到插件', () => {
    const actor = actorFromLocation({ frameSrc: 'http://h/scripts/extensions/third-party/MVU/index.html', href: 'http://h/scripts/extensions/third-party/MVU/index.html', isTop: false });
    expect(actor).toMatchObject({ kind: 'plugin', label: 'MVU' });
  });

  it('主窗发起记为酒馆，空来源记为未知', () => {
    expect(actorFromLocation({ isTop: true }).kind).toBe('tavern');
    expect(actorFromLocation({ isTop: false, href: '' }).kind).toBe('unknown');
  });

  it('调用栈能定位到插件，并跳过探针自身帧', () => {
    const stack = [
      'Error',
      '    at begin (http://h/scripts/extensions/third-party/Api-Usage/request-tap/capture.js:1:1)',
      '    at go (http://h/scripts/extensions/third-party/MVU/index.js:20:5)',
      '    at fetch (http://h/app.js:3:3)',
    ].join('\n');
    expect(actorFromStack(stack)).toMatchObject({ kind: 'plugin', label: 'MVU' });
    expect(stackTopFrame(stack)).toContain('MVU/index.js');
  });

  it('扩展只是把 fetch 包了一层时，主对话仍判酒馆', () => {
    // 真实场景：酒馆助手 / 预设脚本会 monkey-patch fetch，包装帧落在发送帧的**内层**。
    // 旧规则「取第一个 third-party 帧」会把 yuzuki-Memory 这种包装器认成发起者，
    // 同一条请求在历史页显示「对话」、在探针页显示「扩展」，两边对不上。
    const stack = [
      'Error',
      '    at tapFetch (http://h/scripts/extensions/third-party/Api-Usage/request-tap/capture.js:1:1)',
      '    at patched (http://h/scripts/extensions/third-party/yuzuki-Memory/dist/index.js:12:3)',
      '    at sendOpenAIRequest (http://h/scripts/openai.js:3138:9)',
      '    at Generate (http://h/script.js:4290:5)',
    ].join('\n');
    expect(actorFromStack(stack)).toMatchObject({ kind: 'tavern', label: '酒馆主窗' });
  });

  it('srcdoc 里的用户脚本直接打请求时判脚本', () => {
    const stack = ['Error', '    at go (about:srcdoc:1:16)'].join('\n');
    expect(actorFromStack(stack)).toMatchObject({ kind: 'script' });
  });

  it('没有扩展帧时返回 null，交给上下文兜底', () => {
    expect(actorFromStack('Error\n    at x (http://h/app.js:1:1)')).toBeNull();
    expect(actorFromStack('')).toBeNull();
  });
});

describe('用途归类', () => {
  it('命中关键词规则命名', () => {
    expect(classifyPurpose({ actorLabel: 'MVU', requestType: '', structured: false, messageCount: 4, promptHint: '请更新变量', endpoint: 'chat' }).label).toBe('变量更新');
    expect(classifyPurpose({ actorLabel: 'x', requestType: '', structured: false, messageCount: 4, promptHint: '整理成表格', endpoint: 'chat' }).label).toBe('填表 / 结构化');
  });

  it('没命中关键词时按结构特征兜底', () => {
    expect(structuralLabel({ structured: true, requestType: '', messageCount: 20, endpoint: 'chat' })).toBe('结构化输出');
    expect(structuralLabel({ structured: false, requestType: 'quiet', messageCount: 20, endpoint: 'chat' })).toBe('静默请求');
    expect(structuralLabel({ structured: false, requestType: '', messageCount: 1, endpoint: 'chat' })).toBe('短上下文请求');
    expect(structuralLabel({ structured: false, requestType: '', messageCount: 30, endpoint: 'chat' })).toBe('长上下文请求');
  });

  it('同一插件的同类调用聚成一簇，改词不裂簇', () => {
    const a = classifyPurpose({ actorLabel: 'MVU', requestType: '', structured: false, messageCount: 4, promptHint: '请更新变量', endpoint: 'chat' });
    const b = classifyPurpose({ actorLabel: 'MVU', requestType: '', structured: false, messageCount: 6, promptHint: '请更新状态栏', endpoint: 'chat' });
    const c = classifyPurpose({ actorLabel: 'MVU', requestType: '', structured: false, messageCount: 4, promptHint: '请更新变量', endpoint: 'chat' });
    expect(a.key).toBe(b.key);
    expect(a.key).toBe(c.key);
    expect(classifyPurpose({ actorLabel: 'Other', requestType: '', structured: false, messageCount: 4, promptHint: '请更新变量', endpoint: 'chat' }).key).not.toBe(a.key);
  });

  it('指纹稳定且定长', () => {
    expect(fingerprint('abc')).toBe(fingerprint('abc'));
    expect(fingerprint('abc')).not.toBe(fingerprint('abd'));
    expect(fingerprint('')).toHaveLength(8);
  });
});

describe('prompt 片段', () => {
  it('只留开头并压平空白，不整段留存', () => {
    const long = 'a'.repeat(300);
    const hint = promptHintOf({ messages: [{ role: 'system', content: 'system' }, { role: 'user', content: long }] });
    expect(hint.length).toBeLessThanOrEqual(PROMPT_HINT_LIMIT);
    expect(promptHintOf({ prompt: '  多\n行   文本  ' })).toBe('多 行 文本');
    expect(promptHintOf({})).toBe('');
    expect(promptHintOf(null)).toBe('');
  });
});

describe('对账匹配', () => {
  const base = { model: 'deepseek-flash', at: 1_000_000, endedAt: 1_002_000 };
  const settlement = (patch: Partial<Settlement> = {}): Settlement => ({
    id: 's1', model: 'deepseek-flash', prompt: 100, completion: 20, total: 120, ts: 1_002_500, ...patch,
  });

  it('用量全等即命中', () => {
    const probe = probeKeyOf({ ...base, usage: { prompt: 100, completion: 20, total: 120 } });
    const hit = findSettlement(probe, [settlement()], new Set());
    expect(hit?.by).toBe('tokens');
    expect(hit?.settlement.id).toBe('s1');
  });

  it('只有总数相等时按 total 兜底', () => {
    const probe = probeKeyOf({ ...base, usage: { prompt: 0, completion: 0, total: 120 } });
    expect(findSettlement(probe, [settlement()], new Set())?.by).toBe('total');
  });

  it('时间窗外的入账不参与匹配', () => {
    const probe = probeKeyOf({ ...base, usage: { prompt: 100, completion: 20, total: 120 } });
    const far = settlement({ ts: base.endedAt + MATCH_WINDOW_MS + 1 });
    expect(findSettlement(probe, [far], new Set())).toBeNull();
  });

  it('模型不同不匹配', () => {
    const probe = probeKeyOf({ ...base, usage: { prompt: 100, completion: 20, total: 120 } });
    expect(findSettlement(probe, [settlement({ model: 'gpt-x' })], new Set())).toBeNull();
  });

  it('一对一消耗：同参入账不会被两条探针共用', () => {
    const probe = probeKeyOf({ ...base, usage: { prompt: 100, completion: 20, total: 120 } });
    const used = new Set<string>();
    const first = findSettlement(probe, [settlement()], used);
    expect(first).not.toBeNull();
    used.add(first!.settlement.id);
    expect(findSettlement(probe, [settlement()], used)).toBeNull();
  });

  it('没有用量时不会瞎配', () => {
    const probe = probeKeyOf({ ...base, usage: null });
    expect(findSettlement(probe, [settlement({ prompt: 0, completion: 0, total: 0 })], new Set())).toBeNull();
  });

  it('模型名比较忽略大小写与空白', () => {
    expect(normalizeModel('  DeepSeek-Flash ')).toBe('deepseek-flash');
    const probe = probeKeyOf({ ...base, usage: { prompt: 100, completion: 20, total: 120 } });
    expect(findSettlement(probe, [settlement({ model: ' DeepSeek-Flash ' })], new Set())).not.toBeNull();
  });

  it('探针没抓到 usage 时，按模型+时间窗认下「本地估算补记」的那一条', () => {
    const probe = probeKeyOf({ ...base, usage: null });
    const est = settlement({ id: 'est', prompt: 90, completion: 12, total: 102, ts: 1_010_000, estimated: true });
    expect(findEstimatedSettlement(probe, [est], new Set())?.id).toBe('est');
    // 不是估算条目（真上游用量）不能用来给无用量探针兜底，否则会掩盖真故障
    expect(findEstimatedSettlement(probe, [settlement({ ts: 1_010_000 })], new Set())).toBeNull();
    // 模型对不上 / 超出时间窗 / 已被别的探针消费，都不认
    expect(findEstimatedSettlement(probe, [{ ...est, model: 'gpt-x' }], new Set())).toBeNull();
    expect(findEstimatedSettlement(probe, [{ ...est, ts: base.endedAt + MATCH_WINDOW_MS + 1 }], new Set())).toBeNull();
    expect(findEstimatedSettlement(probe, [est], new Set(['est']))).toBeNull();
  });

  it('探针自己有 usage 时不走估算兜底（用量对不上就是没记账）', () => {
    const probe = probeKeyOf({ ...base, usage: { prompt: 100, completion: 20, total: 120 } });
    const est = settlement({ id: 'est', total: 102, estimated: true });
    expect(findEstimatedSettlement(probe, [est], new Set())).toBeNull();
  });

  it('多条估算候选取时间最近的一条（并发轮次别配错）', () => {
    const probe = probeKeyOf({ ...base, usage: null });
    const far = settlement({ id: 'far', ts: base.at - 30000, estimated: true });
    const near = settlement({ id: 'near', ts: base.endedAt + 1000, estimated: true });
    expect(findEstimatedSettlement(probe, [far, near], new Set())?.id).toBe('near');
  });

  it('模型名前缀 [A] / [D] 不参与比较（探针存请求体原名，入账存去掉前缀的 model）', () => {
    expect(stripModelTag('[A]gemini-3.8-flash')).toBe('gemini-3.8-flash');
    expect(stripModelTag('  [D] deepseek-flash ')).toBe('deepseek-flash');
    // 超长前缀不当标签剥（防把正常模型名的方括号内容误删）
    expect(stripModelTag('[' + 'x'.repeat(30) + ']m')).toBe('[' + 'x'.repeat(30) + ']m');
    expect(stripModelTag('gemini-3.8-flash')).toBe('gemini-3.8-flash');
    expect(normalizeModel('[A]Gemini-3.8-Flash')).toBe('gemini-3.8-flash');
    // 探针带前缀、入账不带（历史里 model 已剥前缀，原名在 rawModel）
    const probe = probeKeyOf({ ...base, model: '[A]gemini-3.8-flash', usage: { prompt: 100, completion: 20, total: 120 } });
    const hit = findSettlement(probe, [settlement({ model: 'gemini-3.8-flash' })], new Set());
    expect(hit?.by).toBe('tokens');
  });

  it('反代给模型名挂后缀（-free / -thinking）时，用量全等仍能认账', () => {
    // 3.2.3 的 missing-usage 假警报：探针存请求名 deepseek-v4.1-flash，
    // 入账存响应名 deepseek-v4.1-flash-free，严格比较永远对不上。
    expect(modelLooseMatch('deepseek-v4.1-flash', 'deepseek-v4.1-flash-free')).toBe(true);
    expect(modelLooseMatch('deepseek-v4.1-flash-free', 'DeepSeek-V4.1-Flash')).toBe(true);
    expect(modelLooseMatch('gemini-4-argon', 'gemini-4-argon-thinking')).toBe(true);
    // 跨版本不许撞：deepseek-v4 与 deepseek-v4.1-flash 是不同模型
    expect(modelLooseMatch('deepseek-v4', 'deepseek-v4.1-flash')).toBe(false);
    expect(modelLooseMatch('deepseek-v4.1', 'deepseek-v4.1-flash')).toBe(true);
    expect(modelLooseMatch('gpt-x', 'deepseek-flash')).toBe(false);
    expect(modelLooseMatch('', 'deepseek-flash')).toBe(false);

    const probe = probeKeyOf({ ...base, model: 'deepseek-v4.1-flash', usage: { prompt: 100, completion: 20, total: 120 } });
    const hit = findSettlement(probe, [settlement({ model: 'deepseek-v4.1-flash-free' })], new Set());
    expect(hit?.by).toBe('model');
    expect(hit?.settlement.model).toBe('deepseek-v4.1-flash-free');
  });

  it('请求体带 ?provider= 路由串、上游回写不带串的模型名时，用量全等仍能认账', () => {
    // 3.2.6 b9 真机诊断反馈：ST-BaiBai-Image 的请求体是
    // `deepseek/deepseek-v4.1-flash-1214?provider=shujubao`，上游响应的 model
    // 却是 `deepseek/deepseek-v4.1-flash-1214`；历史里明明有这条同 Token 的记录。
    const model = 'deepseek/deepseek-v4.1-flash-1214';
    const routed = model + '?provider=shujubao';
    const probe = probeKeyOf({ ...base, model: routed, usage: { prompt: 18747, completion: 4194, total: 22941 } });
    const entry = settlement({ id: 'routed', model, prompt: 18747, completion: 4194, total: 22941, ts: base.endedAt - 27 });
    const hit = findSettlement(probe, [entry], new Set());
    expect(hit?.by).toBe('model');
    expect(hit?.settlement.id).toBe('routed');
    expect(modelLooseMatch(routed, model)).toBe(true);
    expect(modelLooseMatch(model + '#provider', model)).toBe(true);
    // 剥串后也得有底模；不能把两个只剩查询串的空名判成同一个
    expect(modelLooseMatch('?provider=a', '?provider=b')).toBe(false);
  });

  it('路由串只在用量全等的宽松匹配里剥；无用量估算配对与不同底模都不被放开', () => {
    const sameTokens = { prompt: 18747, completion: 4194, total: 22941 };
    const routedProbe = probeKeyOf({ ...base, model: 'deepseek-v4?provider=x', usage: sameTokens });
    // 底模不同，用量碰巧全等也不认账
    expect(findSettlement(routedProbe, [settlement({ model: 'deepseek-v4.1-flash', ...sameTokens })], new Set())).toBeNull();
    // 没用量时沿用原名 + 时间窗的估算配对，不能因剥了路由串就把同底模的不同路由当成同一次
    const noUsage = probeKeyOf({ ...base, model: 'deepseek-v4.1-flash?provider=x', usage: null });
    const est = settlement({ id: 'est', model: 'deepseek-v4.1-flash', estimated: true, ts: base.endedAt + 100 });
    expect(findEstimatedSettlement(noUsage, [est], new Set())).toBeNull();
  });

  it('用量全等但模型完全不同时不认账（不拿宽松匹配掩盖真漏记）', () => {
    const probe = probeKeyOf({ ...base, model: 'deepseek-v4.1-flash', usage: { prompt: 100, completion: 20, total: 120 } });
    expect(findSettlement(probe, [settlement({ model: 'gpt-4o' })], new Set())).toBeNull();
  });
});
