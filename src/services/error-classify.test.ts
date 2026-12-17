import { describe, it, expect } from 'vitest';
import { classifyErrorText, classifyUncaught, errorSignature, normalizeErrorText } from './error-classify';

/** 真机原始文本（反馈包 signalKey plugin-error|8bd68160|8bd68160 对应的控制台条目）：别的扩展发起、穿我们 fetch 透传层失败 */
const PASSTHROUGH_STACK = [
  'TypeError: Failed to fetch',
  '    at patched (http://127.0.0.1:3512/scripts/extensions/third-party/Api-Usage/interception-BHW4SG4V.js:1258:20)',
  '    at window.fetch (http://127.0.0.1:3512/scripts/extensions/third-party/JS-Slash-Runner/dist/index.js:74:145210)',
  '    at EX (http://127.0.0.1:3512/scripts/extensions/third-party/JS-Slash-Runner/dist/index.js:761:4278)',
  '    at DX (http://127.0.0.1:3512/scripts/extensions/third-party/JS-Slash-Runner/dist/index.js:761:4548)',
  '    at http://127.0.0.1:3512/scripts/extensions/third-party/JS-Slash-Runner/dist/index.js:864:19268',
].join('\n');

/** 真机 console[39]：TT 宿主 /api/extensions/version 路由返回的 601s 网络超时 */
const TAURI_VERSION_TIMEOUT = 'TauriTavern route handler failed {"traceId":"req-mxrsnlux-n","method":"POST","path":"/api/extensions/version","durationMs":601233.6000000015,"message":"请求超时：目标服务没有及时响应，可能是网络、VPN 不稳定或服务繁忙。 (https://github.com/janmk1453/Api-Usage/info/refs)","error":{"details":{"code":"network.timeout","category":"network","endpoint":"https://github.com/janmk1453/Api-Usage/info/refs","messageKey":"tauritavern.error.network.timeout"}}}';

describe('classifyErrorText 网络透传判定', () => {
  it('外部扩展的请求失败从 fetch 透传层穿过时判 minor，不记「本扩展代码」', () => {
    const c = classifyErrorText(PASSTHROUGH_STACK);
    expect(c.severity).toBe('minor');
    expect(c.label).toBe('网络请求（透传）');
    expect(c.signature).toMatch(/^[0-9a-f]{8}$/);
  });

  it('栈里出现本扩展业务帧时不降级（真功能报错仍要提示）', () => {
    const text = PASSTHROUGH_STACK + '\n    at addEntry (http://127.0.0.1:3512/scripts/extensions/third-party/Api-Usage/repository-GlOd_EFe.js:1094:15)';
    const c = classifyErrorText(text);
    expect(c.severity).toBe('major');
    expect(c.label).toBe('本扩展代码');
  });

  it('入库链路自己抛错照旧判 major', () => {
    const text = "TypeError: Cannot read properties of undefined (reading 'length')\n    at addEntry (repository-GlOd_EFe.js:1024:9)";
    const c = classifyErrorText(text);
    expect(c.severity).toBe('major');
    expect(c.label).toBe('本扩展核心链路');
  });

  it('本扩展全局名与存储名仍是最强证据', () => {
    expect(classifyErrorText('ApiUsageStat addEntry failed').label).toBe('本扩展代码');
    expect(classifyErrorText('ApiUsageStat addEntry failed').severity).toBe('major');
    expect(classifyErrorText('AusPanel not ready: api-usage-stat').severity).toBe('major');
  });

  it('与本扩展无关的纯网络错误仍是 minor（走通用网络规则）', () => {
    const c = classifyErrorText('TypeError: Failed to fetch\n    at EX (http://127.0.0.1:3512/scripts/extensions/third-party/JS-Slash-Runner/dist/index.js:761:4278)');
    expect(c.severity).toBe('minor');
    expect(c.label).toBe('网络请求');
  });

  it('普通未归因错误保持 minor，空输入不产生签名', () => {
    expect(classifyErrorText('ReferenceError: registerMvuSchema is not defined').severity).toBe('minor');
    expect(classifyErrorText('ReferenceError: registerMvuSchema is not defined').label).toBe('未归因');
    const empty = classifyErrorText('');
    expect(empty).toEqual({ severity: 'minor', signature: '', label: '空错误' });
  });

  it('Error 对象与字符串走同一判定', () => {
    const err = new Error('Failed to fetch');
    const c = classifyErrorText(err);
    expect(c.label).toBe('网络请求');
    expect(c.signature).toBe(errorSignature('Error: Failed to fetch'));
  });
});

describe('网络超时与远端仓库地址归因', () => {
  it('TT 宿主版本探测网络超时判 minor，GitHub 仓库地址不充当本扩展证据', () => {
    const c = classifyErrorText(TAURI_VERSION_TIMEOUT);
    expect(c).toEqual({ severity: 'minor', signature: 'd488d572', label: '网络请求' });
    expect(errorSignature(TAURI_VERSION_TIMEOUT)).toBe('d488d572');
  });

  it('设备状态检查的中文超时文案同样走网络规则', () => {
    const text = 'Chat completion status failed: Error: 请求超时：目标服务没有及时响应，可能是网络、VPN 不稳定或服务繁忙。 (https://revnovel.org/v1/models)';
    const c = classifyErrorText(text);
    expect(c.severity).toBe('minor');
    expect(c.label).toBe('网络请求');
    expect(c.signature).toBe(errorSignature(text));
  });

  it('结构化错误只有 category=network 时也判网络请求', () => {
    const c = classifyErrorText('TauriTavern route handler failed: upstream timeout (category=network)');
    expect(c.severity).toBe('minor');
    expect(c.label).toBe('网络请求');
  });

  it('远端镜像里的仓库名不触发 major，错误签名仍取原文', () => {
    const text = '检查更新失败：GET https://cdn.jsdelivr.net/gh/janmk1453/Api-Usage@main/manifest.json 返回 HTTP 500';
    const c = classifyErrorText(text);
    expect(c.severity).toBe('minor');
    expect(c.label).toBe('检查或更新');
    expect(c.signature).toBe(errorSignature(text));
  });

  it('本地 bundle 路径与业务帧仍是 major 证据', () => {
    const localOnly = classifyErrorText('TypeError: x is not a function\n    at addEntry (http://tauri.localhost/scripts/extensions/third-party/Api-Usage/repository-GlOd_EFe.js:1:1)');
    expect(localOnly.severity).toBe('major');
    expect(localOnly.label).toBe('本扩展代码');

    const mixed = classifyErrorText('请求超时 https://raw.githubusercontent.com/janmk1453/Api-Usage/main/manifest.json\n    at addEntry (http://tauri.localhost/scripts/extensions/third-party/Api-Usage/repository-GlOd_EFe.js:1:1)');
    expect(mixed.severity).toBe('major');
    expect(mixed.label).toBe('本扩展代码');
  });

  it('classifyUncaught 同样不把远端仓库 URL 当作本扩展抛出', () => {
    const c = classifyUncaught(new Error('获取 https://github.com/janmk1453/Api-Usage/info/refs 请求超时'), 'http://tauri.localhost/scripts/openai.js');
    expect(c.severity).toBe('minor');
    expect(c.label).toBe('网络请求');
  });

  it('classifyUncaught 的本地扩展文件名仍判 major', () => {
    const c = classifyUncaught(new Error('boom'), 'http://tauri.localhost/scripts/extensions/third-party/Api-Usage/index-x.js');
    expect(c.severity).toBe('major');
    expect(c.label).toBe('本扩展抛出');
  });
});

describe('normalizeErrorText', () => {
  it('折叠空白、数字与十六进制，保留语义片段', () => {
    expect(normalizeErrorText('TypeError:  x\n\n  at 1 (0xab12)')).toBe('TypeError: x at # (0x#)');
  });

  it('超长文本截到 300 字符，保证签名稳定', () => {
    expect(normalizeErrorText('a'.repeat(400))).toHaveLength(300);
  });
});
