import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * 每次用例重新加载模块：探测结论是模块级缓存，跨用例共享会掩盖「只探测一次 / 失败可重试」的行为。
 */
async function load() {
  vi.resetModules();
  return await import('./host-proxy');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('versionAtLeast', () => {
  it('按数字段比较，别把 2.10.0 当成小于 2.5.0', async () => {
    const { versionAtLeast } = await load();
    expect(versionAtLeast('2.5.0', '2.5.0')).toBe(true);
    expect(versionAtLeast('2.10.0', '2.5.0')).toBe(true);
    expect(versionAtLeast('2.4.9', '2.5.0')).toBe(false);
    expect(versionAtLeast('2.5', '2.5.0')).toBe(true);
  });

  it('容忍 v 前缀与预发布后缀', async () => {
    const { versionAtLeast } = await load();
    expect(versionAtLeast('v2.5.1', '2.5.0')).toBe(true);
    expect(versionAtLeast('2.5.0-beta.3', '2.5.0')).toBe(true);
    expect(versionAtLeast('', '2.5.0')).toBe(false);
  });
});

describe('wrapWithProxy', () => {
  it('前缀为空时原样返回，SillyTavern 与旧版 TauriTavern 保持直连', async () => {
    const { wrapWithProxy } = await load();
    expect(wrapWithProxy('', 'https://dav.example/dav/a.json')).toBe('https://dav.example/dav/a.json');
    expect(wrapWithProxy('   ', 'https://dav.example/dav/a.json')).toBe('https://dav.example/dav/a.json');
  });

  it('内置 /proxy 用「前缀 + / + encodeURIComponent」拼接', async () => {
    const { wrapWithProxy } = await load();
    expect(wrapWithProxy('/proxy', 'https://dav.example/dav/a.json?x=1'))
      .toBe('/proxy/' + encodeURIComponent('https://dav.example/dav/a.json?x=1'));
    // 尾斜杠归一，不产生 //proxy//
    expect(wrapWithProxy('https://p.example/proxy/', 'https://dav.example/dav'))
      .toBe('https://p.example/proxy/' + encodeURIComponent('https://dav.example/dav'));
  });

  it('用户自建的 ?url= 形态代理沿用旧语义', async () => {
    const { wrapWithProxy } = await load();
    expect(wrapWithProxy('http://127.0.0.1:8000/proxy?url=', 'https://dav.example/dav'))
      .toBe('http://127.0.0.1:8000/proxy?url=' + encodeURIComponent('https://dav.example/dav'));
  });
});

describe('ensureHostProxy', () => {
  it('非 TauriTavern 直接返回空前缀，且不额外发请求', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const { ensureHostProxy, hostProxyPrefix } = await load();
    await expect(ensureHostProxy()).resolves.toBe('');
    expect(hostProxyPrefix()).toBe('');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('TauriTavern 2.4.0 没有内置 /proxy，回退直连', async () => {
    vi.stubGlobal('__TAURITAVERN__', { abiVersion: 2 });
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      text: async () => JSON.stringify({ pkgVersion: '1.13.0', tauriVersion: '2.4.0' }),
    })));
    const { ensureHostProxy, hostProxyPrefix } = await load();
    await expect(ensureHostProxy()).resolves.toBe('');
    expect(hostProxyPrefix()).toBe('');
  });

  it('TauriTavern 2.5.0 起用内置 /proxy，且整个会话只探测一次', async () => {
    const fetchSpy = vi.fn(async () => ({
      ok: true,
      text: async () => JSON.stringify({ pkgVersion: '1.13.0', tauriVersion: '2.5.1' }),
    }));
    vi.stubGlobal('__TAURITAVERN__', { abiVersion: 2 });
    vi.stubGlobal('fetch', fetchSpy);
    const { ensureHostProxy, hostProxyPrefix } = await load();
    await expect(ensureHostProxy()).resolves.toBe('/proxy');
    expect(hostProxyPrefix()).toBe('/proxy');
    await expect(ensureHostProxy()).resolves.toBe('/proxy');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('读不到版本时不落定结论，下次同步会再探一次', async () => {
    const fetchSpy = vi.fn(async () => ({ ok: false, text: async () => '' }));
    vi.stubGlobal('__TAURITAVERN__', { abiVersion: 2 });
    vi.stubGlobal('fetch', fetchSpy);
    const { ensureHostProxy } = await load();
    await expect(ensureHostProxy()).resolves.toBe('');
    await expect(ensureHostProxy()).resolves.toBe('');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
