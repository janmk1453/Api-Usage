import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { state } from '../store/index';
import { defaultSettings } from '../types/settings';
import { createWalletFromConnection, observeModel } from '../data/wallets';
import { defaultCatalogProvider } from '../types/wallet';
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
    wallet.catalogProvider = defaultCatalogProvider('deepseek');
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

  it('没有选择价格来源的钱包不参与同步，也不会联网拉目录', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    currentWallet().catalogProvider = null;

    const plan = await syncPricingFromModelsDev({ silent: true, force: true });
    expect(plan).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('只要钱包选了价格来源就同步，不再依赖任何全局开关', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => catalogWithPrice(1),
    }));
    const plan = await syncPricingFromModelsDev({ silent: true, force: true });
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
    // 目录模型数按去重后的全池算，不再只看钱包自己的价格来源
    expect(plan.summary.catalogModels).toBe(5);
    expect(plan.summary.matched).toBe(4);
  });

  it('跨供应商只接受高置信匹配：完整模型名可写，弱模糊不写', () => {
    const wallet = currentWallet();
    observeModel(wallet, 'gpt-4o', 1000);
    observeModel(wallet, 'gemini-3.1-pro-preview', 1000);
    const catalog = {
      deepseek: { models: { 'relay-model': { cost: { input: 1, output: 2, cache_read: 0.2 } } } },
      openai: { models: { 'gpt-4o': { cost: { input: 2.5, output: 10 } } } },
      google: { models: { 'gemini-3.1-pro': { cost: { input: 1, output: 4 } } } },
    };

    const plan = buildSyncPlan(catalog);
    const gpt = plan.rows.find((row) => row.localModel === 'gpt-4o');
    expect(gpt).toMatchObject({ catalogModel: 'gpt-4o', provider: 'openai', action: 'write' });
    // 90% 的中性后缀匹配跨到 Google 目录，低于跨供应商门槛 → 不写价
    const gemini = plan.rows.find((row) => row.localModel === 'gemini-3.1-pro-preview');
    expect(gemini?.action).toBe('unmatched');
    expect(gemini?.catalogModel).toBeNull();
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
});
