import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { state } from '../store/index';
import { defaultSettings } from '../types/settings';
import { createWalletFromConnection, observeModel } from '../data/wallets';
import { buildSyncPlan, syncPricingFromModelsDev } from './pricing-sync';

function catalogWithPrice(input: number, cacheRead = 0.2, output = 2) {
  return {
    deepseek: {
      models: {
        'relay-model': { cost: { input, output, cache_read: cacheRead } },
        'unused-model': { cost: { input: 9, output: 9, cache_read: 9 } },
      },
    },
  };
}

function catalogMixed() {
  return {
    deepseek: {
      models: {
        'deepseek-flash': { cost: { input: 1, cache_read: 0.1, output: 2 } },
        'relay-model': { cost: { input: 1, output: 2, cache_read: 0.2 } },
      },
    },
    openai: {
      models: {
        'gpt-4o': { cost: { input: 2.5, cache_read: 1.25, output: 10 } },
        'o1': { cost: { input: 15, output: 60 } },
      },
    },
    anthropic: {
      models: {
        'claude-sonnet-4-5': { cost: { input: 3, cache_read: 0.3, output: 15 } },
      },
    },
  };
}

function currentWallet() {
  return state.wallets.find((wallet) => wallet.endpointId === 'sync-endpoint')!;
}

describe('钱包价格同步（模糊匹配写入）', () => {
  beforeEach(() => {
    state.settings = defaultSettings();
    state.settings.pricingSync.exchangeRate = 7;
    state.settings.pricingSync.mode = 'add-missing';
    const wallet = createWalletFromConnection({
      sourceType: 'custom',
      endpointId: 'sync-endpoint',
      endpointLabel: 'relay.sync/v1',
      credentialId: null,
      credentialLabel: null,
    }, state.settings, 1000)!;
    observeModel(wallet, 'relay-model', 1000);
    state.wallets = [wallet];
    state.walletIgnored = [];
    state.history = [];
    state.total_cost = 0;
    state.input_cost = 0;
    state.output_cost = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('只为已识别模型匹配价格，不遍历目录全集也不新增模型', () => {
    const plan = buildSyncPlan(catalogWithPrice(1));
    expect(plan.summary.catalogModels).toBe(2);
    expect(plan.rows).toHaveLength(1);
    expect(plan.rows[0]).toMatchObject({
      localModel: 'relay-model',
      catalogModel: 'relay-model',
      action: 'write',
      changed: true,
    });
  });

  it('同步写入钱包价格并留下匹配元数据', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => catalogWithPrice(1),
    }));

    const first = await syncPricingFromModelsDev({ silent: true, force: true });
    expect(first?.rows[0]?.action).toBe('write');

    const wallet = currentWallet();
    // 目录里的 unused-model 不得被灌入钱包
    expect(wallet.models).toHaveLength(1);
    const synced = wallet.models[0];
    expect(synced.source).toBe('sync');
    expect(synced.price.priceConfigured).toBe(true);
    expect(synced.price.offpeak).toMatchObject({ hit: 1.4, miss: 7, output: 14 });
    expect(synced.priceMatch).toMatchObject({ provider: 'deepseek', catalogModel: 'relay-model', score: 1 });
  });

  it('同步写入价格后，已有记录的费用立即按新价重算', async () => {
    const wallet = currentWallet();
    state.history = [{
      timestamp: 2_000,
      model: 'relay-model',
      total_tokens: 1_000_000,
      prompt_tokens: 1_000_000,
      cache_hit_tokens: 0,
      cache_miss_tokens: 1_000_000,
      completion_tokens: 0,
      cache_hit_rate: 0,
      input_cost: 0,
      output_cost: 0,
      cost: 0,
      priceType: 'peak',
      walletId: wallet.id,
      endpointId: 'sync-endpoint',
    }];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => catalogWithPrice(1),
    }));

    await syncPricingFromModelsDev({ silent: true, force: true });

    // 未命中价 1 USD/1M × 汇率 7 = 7 CNY，1M 未命中 token 即 7 元
    expect(state.history[0].cost).toBeCloseTo(7, 4);
    expect(state.history[0].input_cost).toBeCloseTo(7, 4);
    expect(state.history[0].pricingSource).toBe('wallet');
    expect(state.total_cost).toBeCloseTo(7, 4);
  });

  it('只补未定价模式（add-missing）不覆盖已有价格', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => catalogWithPrice(1),
    }));
    await syncPricingFromModelsDev({ silent: true, force: true });

    const second = await syncPricingFromModelsDev({ silent: true, force: true });
    const row = second?.rows.find((item) => item.localModel === 'relay-model');
    expect(row?.action).toBe('skip-same');
    expect(row?.changed).toBe(false);
  });

  it('钱包里没有任何已识别模型时不联网拉目录', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    currentWallet().models = [];

    const plan = await syncPricingFromModelsDev({ silent: true, force: true });
    expect(plan).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('钱包里识别到模型就同步：价格来源已删除，也没有任何全局开关', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => catalogWithPrice(1),
    }));
    const plan = await syncPricingFromModelsDev({ silent: true, force: true });
    expect(plan?.providerLabel).toBe('全部厂商目录');
    expect(plan?.summary.matched).toBe(1);
    expect(currentWallet().models[0].price.priceConfigured).toBe(true);
  });

  it('覆盖未锁定模式且尊重 locked 保护', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => catalogWithPrice(1),
    }));
    await syncPricingFromModelsDev({ silent: true, force: true });
    const wallet = currentWallet();
    wallet.models[0].locked = true;

    const plan = buildSyncPlan(catalogWithPrice(3), { mode: 'overwrite-unlocked' });
    expect(plan.rows.find((item) => item.localModel === 'relay-model')?.action).toBe('skip-locked');

    const forced = buildSyncPlan(catalogWithPrice(3), { mode: 'overwrite-all' });
    expect(forced.rows.find((item) => item.localModel === 'relay-model')?.action).toBe('update');
  });

  it('钱包里混有不同厂商的模型时，一次同步按全部供应商目录匹配', () => {
    const wallet = currentWallet();
    observeModel(wallet, 'gpt-4o', 1000);
    observeModel(wallet, 'claude-sonnet-4-5', 1000);
    observeModel(wallet, 'deepseek-flash/rewrite4-27B', 1000);

    const plan = buildSyncPlan(catalogMixed());
    const find = (name: string) => plan.rows.find((row) => row.localModel === name);

    expect(find('gpt-4o')).toMatchObject({ catalogModel: 'gpt-4o', provider: 'openai', action: 'write', changed: true });
    expect(find('claude-sonnet-4-5')).toMatchObject({ catalogModel: 'claude-sonnet-4-5', provider: 'anthropic', action: 'write' });
    expect(find('deepseek-flash/rewrite4-27B')).toMatchObject({ catalogModel: 'deepseek-flash', provider: 'deepseek', action: 'write' });
    // 目录模型数按去重后的全池算
    expect(plan.summary.catalogModels).toBe(5);
    expect(plan.summary.matched).toBe(4);
    expect(plan.providerLabel).toBe('全部厂商目录');
    expect(plan.catalogProviders).toEqual(['deepseek', 'openai', 'anthropic']);
  });

  it('跨厂商模糊统一按 0.85 阈值接受，版本冲突照旧拒绝', () => {
    const wallet = currentWallet();
    observeModel(wallet, 'gpt-4o', 1000);
    observeModel(wallet, 'gemini-3.1-pro-preview', 1000);
    observeModel(wallet, 'gemini-4-pro', 1000);
    const catalog = {
      deepseek: { models: { 'relay-model': { cost: { input: 1, output: 2, cache_read: 0.2 } } } },
      openai: { models: { 'gpt-4o': { cost: { input: 2.5, output: 10 } } } },
      google: { models: { 'gemini-3.1-pro': { cost: { input: 1, output: 4 } } } },
    };

    const plan = buildSyncPlan(catalog);
    const gpt = plan.rows.find((row) => row.localModel === 'gpt-4o');
    expect(gpt).toMatchObject({ catalogModel: 'gpt-4o', provider: 'openai', action: 'write' });
    // 90% 的中性后缀（-preview）达到 0.85 阈值 → 写价
    const gemini = plan.rows.find((row) => row.localModel === 'gemini-3.1-pro-preview');
    expect(gemini).toMatchObject({ catalogModel: 'gemini-3.1-pro', provider: 'google' });
    expect(gemini?.action).toBe('write');
    // 版本号不同（4 vs 3.1）属于不同模型，仍然拒绝
    const conflict = plan.rows.find((row) => row.localModel === 'gemini-4-pro');
    expect(conflict?.action).toBe('unmatched');
    expect(conflict?.catalogModel).toBeNull();
  });

  it('同步后 model.priceMatch 记录实际命中的供应商', async () => {
    const wallet = currentWallet();
    observeModel(wallet, 'gpt-4o', 1000);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => catalogMixed(),
    }));

    await syncPricingFromModelsDev({ silent: true, force: true });

    const model = currentWallet().models.find((item) => item.model === 'gpt-4o')!;
    expect(model.priceMatch).toMatchObject({ provider: 'openai', catalogModel: 'gpt-4o' });
    expect(model.price.priceConfigured).toBe(true);
    // 输入 2.5 USD / 百万 × 汇率 7 = 17.5；输出 10 × 7 = 70
    expect(model.price.offpeak).toMatchObject({ miss: 17.5, output: 70 });
  });

  it('同一个模型在多厂商目录都登记时，取清单里优先级最高的官方直营价', () => {
    const wallet = currentWallet();
    observeModel(wallet, 'glm-5.4', 1000);
    const catalog = {
      zhipuai: { models: { 'glm-5.4': { cost: { input: 1, output: 2, cache_read: 0.1 } } } },
      zai: { models: { 'glm-5.4': { cost: { input: 2, output: 4, cache_read: 0.2 } } } },
      'alibaba-cn': { models: { 'ZHIPU/GLM-5.4': { cost: { input: 9, output: 9, cache_read: 9 } } } },
    };

    const plan = buildSyncPlan(catalog);
    const row = plan.rows.find((item) => item.localModel === 'glm-5.4')!;
    // 云平台的包装名归一化后与官方名同一组，不合并会互相判成歧义
    expect(row).toMatchObject({ catalogModel: 'glm-5.4', provider: 'zhipuai', action: 'write', ambiguous: false });
    // 1 USD / 2 USD / 9 USD 三家都登记了，取最靠前的智谱官方价：× 汇率 7
    expect(row.next).toMatchObject({ miss: 7, output: 14 });
    expect(plan.summary.ambiguous).toBe(0);
  });

  it('目录覆盖腾讯混元、阿里百炼、字节豆包等国内主流厂商', () => {
    const wallet = currentWallet();
    observeModel(wallet, 'hy4', 1000);
    observeModel(wallet, 'qwen-max', 1000);
    observeModel(wallet, 'doubao-seed-2-0-pro-260215', 1000);
    const catalog = {
      'tencent-tokenhub': { models: { hy4: { cost: { input: 1, output: 2 } } } },
      'alibaba-cn': { models: { 'qwen-max': { cost: { input: 3, output: 6 } } } },
      volcengine: { models: { 'doubao-seed-2-0-pro-260215': { cost: { input: 4, output: 8 } } } },
    };

    const plan = buildSyncPlan(catalog);
    const find = (name: string) => plan.rows.find((row) => row.localModel === name);
    expect(find('hy4')).toMatchObject({ provider: 'tencent-tokenhub', action: 'write' });
    expect(find('qwen-max')).toMatchObject({ provider: 'alibaba-cn', action: 'write' });
    expect(find('doubao-seed-2-0-pro-260215')).toMatchObject({ provider: 'volcengine', action: 'write' });
    // 钱包里原有的 relay-model 不在这个目录里，所以是 4 行、3 个命中
    expect(plan.summary.matched).toBe(3);
  });
});
