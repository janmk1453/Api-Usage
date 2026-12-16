import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backfillEntryDuration, dropDuplicateTurns, normalizeSettings, repository, resetHistoryEngine } from './repository';
import { state } from '../store/index';
import { defaultSettings } from '../types/settings';
import { MAX_HISTORY } from '../constants/pricing';
import { createDeepSeekWallet, createWalletFromConnection, observeModel } from './wallets';
import { DEEPSEEK_WALLET_ID } from '../types/wallet';
import {
  appendHistoryCold,
  clearHistoryCold,
  flushSaveHot,
  loadHistoryCold,
} from '../store/persistence';

function entry(timestamp: number, tokens: number, cost: number): any {
  return {
    timestamp,
    model: 'deepseek-flash',
    total_tokens: tokens,
    prompt_tokens: tokens,
    cache_hit_tokens: 0,
    cache_miss_tokens: tokens,
    completion_tokens: 0,
    input_cost: cost,
    output_cost: 0,
    cost,
  };
}

let context: any;

/** v2 库是模块级单例，用例之间必须把库和引擎状态一起清掉，否则会互相污染 */
async function dropV2HistoryDb(): Promise<void> {
  await new Promise<void>((resolve) => {
    const req = (globalThis as any).indexedDB?.deleteDatabase?.('api_usage_stat_db_v2');
    if (!req) { resolve(); return; }
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

describe('仓库全量处理', () => {
  beforeEach(async () => {
    await resetHistoryEngine();
    await dropV2HistoryDb();
    context = {
      extensionSettings: {},
      saveSettingsDebounced: vi.fn(),
    };
    (globalThis as any).SillyTavern = { getContext: () => context };
    state.history = [];
    state.total_tokens = 0;
    state.total_cost = 0;
    state.input_tokens = 0;
    state.output_tokens = 0;
    state.cache_hit_tokens = 0;
    state.cache_miss_tokens = 0;
    state.input_cost = 0;
    state.output_cost = 0;
    state.rounds = 0;
    state.settings = defaultSettings();
    state.wallets = [];
    state.walletIgnored = [];
    await clearHistoryCold();
  });

  afterEach(async () => {
    flushSaveHot();
    await resetHistoryEngine();
    await dropV2HistoryDb();
    await clearHistoryCold();
    delete (globalThis as any).SillyTavern;
  });

  it('覆盖替换可以清空冷库', async () => {
    await appendHistoryCold([entry(1, 10, 1)]);
    await repository.replaceAll({ history: [entry(2, 20, 2)] }, { clearCold: true });

    expect(await loadHistoryCold()).toEqual([]);
    expect(state.history).toHaveLength(1);
  });

  it('历史超过上限时，最旧的自动搬到冷库', async () => {
    const all = Array.from({ length: MAX_HISTORY + 1 }, (_, i) => entry(i + 1, 1, 0));
    await repository.replaceAll({ history: all }, { clearCold: true });

    expect(state.history).toHaveLength(MAX_HISTORY);
    const cold = await loadHistoryCold();
    expect(cold).toHaveLength(1);
    // 末尾那条是最旧的，必须进冷库而不是凭��消失
    expect((cold[0] as any).timestamp).toBe(MAX_HISTORY + 1);
  });

  it('再导入只追加新溢出的部分，不清掉已有冷历史', async () => {
    await repository.replaceAll(
      { history: Array.from({ length: MAX_HISTORY + 1 }, (_, i) => entry(i + 1, 1, 0)) },
      { clearCold: true },
    );
    await repository.replaceAll(
      { history: Array.from({ length: MAX_HISTORY + 2 }, (_, i) => entry(i + 1, 1, 0)) },
      { clearCold: false },
    );

    const cold = await loadHistoryCold();
    const stamps = cold.map((c: any) => c.timestamp).sort((a: number, b: number) => a - b);
    // 追加而不是覆盖：上一次溢出的那条必须还在
    expect(cold.length).toBeGreaterThanOrEqual(2);
    expect(stamps).toContain(MAX_HISTORY + 1);
    expect(stamps).toContain(MAX_HISTORY + 2);
    expect(state.history).toHaveLength(MAX_HISTORY);
  });

  it('累计值从热冷全量重建', async () => {
    state.history = [entry(2, 20, 2)];
    await appendHistoryCold([entry(1, 10, 1)]);
    await repository.rebuildAggregates();

    expect(state.total_tokens).toBe(30);
    expect(state.total_cost).toBe(3);
  });

  it('迁移旧 api.deepseek.com/v1 钱包并重新归属历史', async () => {
    const settings = defaultSettings();
    const official = createDeepSeekWallet(settings, 1000);
    const duplicate = createWalletFromConnection({
      sourceType: 'custom',
      endpointId: 'legacy-deepseek-endpoint',
      endpointLabel: 'relay.example/v1',
      credentialId: null,
      credentialLabel: null,
    }, settings, 1000)!;
    duplicate.endpointLabel = 'api.deepseek.com/v1';
    duplicate.endpointDisplay = 'api.deepseek.com/v1';
    duplicate.name = 'api.deepseek.com/v1';
    duplicate.balance.amount = '20';
    duplicate.credentials = [{ id: 'secret:api_key_deepseek:legacy', label: '官方密钥 •••abc', lastSeen: 2000 }];
    const legacyEntry = {
      ...entry(3000, 10, 1),
      sourceType: 'custom',
      endpointId: 'legacy-deepseek-endpoint',
      endpointLabel: 'api.deepseek.com/v1',
      walletId: duplicate.id,
    };
    context.extensionSettings['api_usage_stat'] = {
      _migrated: true,
      history: [legacyEntry],
      wallets: [official, duplicate],
      walletIgnored: [duplicate.id],
      settings,
    };

    await repository.hydrate();

    expect(state.wallets.some((wallet) => wallet.id === duplicate.id)).toBe(false);
    expect(state.history[0].walletId).toBe(DEEPSEEK_WALLET_ID);
    const merged = state.wallets.find((wallet) => wallet.id === DEEPSEEK_WALLET_ID)!;
    expect(merged.balance.amount).toBe('20');
    expect(merged.credentials.some((credential) => credential.id === 'secret:api_key_deepseek:legacy')).toBe(true);
    expect(state.walletIgnored).not.toContain(duplicate.id);
  });

  it('同一主机的不同路径归入同一个钱包', async () => {
    const settings = defaultSettings();
    const first = createWalletFromConnection({
      sourceType: 'custom',
      endpointId: 'youzi-v1',
      endpointLabel: 'relay.example/v1',
      credentialId: null,
      credentialLabel: null,
    }, settings, 1000)!;
    const second = createWalletFromConnection({
      sourceType: 'custom',
      endpointId: 'youzi-ababa',
      endpointLabel: 'relay.example/v2',
      credentialId: null,
      credentialLabel: null,
    }, settings, 1000)!;
    first.endpointLabel = 'youzi.today/v1';
    first.endpointDisplay = 'youzi.today/v1';
    first.name = 'youzi.today/v1';
    second.endpointLabel = 'youzi.today/ababa';
    second.endpointDisplay = 'youzi.today/ababa';
    second.name = 'youzi.today/ababa';
    const entries = [
      { ...entry(4000, 10, 1), sourceType: 'custom', endpointId: 'youzi-v1', endpointLabel: 'youzi.today/v1', walletId: first.id },
      { ...entry(5000, 20, 2), sourceType: 'custom', endpointId: 'youzi-ababa', endpointLabel: 'youzi.today/ababa', walletId: second.id },
    ];
    context.extensionSettings['api_usage_stat'] = {
      _migrated: true,
      history: entries,
      wallets: [createDeepSeekWallet(settings, 1000), first, second],
      settings,
    };

    await repository.hydrate();

    const relayWallets = state.wallets.filter((wallet) => wallet.id !== DEEPSEEK_WALLET_ID);
    expect(relayWallets).toHaveLength(1);
    expect(relayWallets[0].endpointLabel).toBe('youzi.today');
    expect(state.history.map((item) => item.walletId)).toEqual([relayWallets[0].id, relayWallets[0].id]);
  });

  it('同一供应商因接入来源不同被拆成两个钱包时合并并按已配价格重算', async () => {
    const settings = defaultSettings();
    const official = createDeepSeekWallet(settings, 1000);
    const priced = createWalletFromConnection({
      sourceType: 'custom',
      endpointId: 'hash-custom',
      endpointLabel: 'tokenhub.tencentmaas.com',
      credentialId: null,
      credentialLabel: null,
    }, settings, 2000)!;
    const blank = createWalletFromConnection({
      sourceType: 'openai',
      endpointId: 'hash-openai',
      endpointLabel: 'tokenhub.tencentmaas.com',
      credentialId: null,
      credentialLabel: null,
    }, settings, 3000)!;
    const model = observeModel(priced, 'hy4-flash', 2000).model!;
    model.price = { usePeakPricing: false, offpeak: { hit: 0, miss: 1, output: 2 }, peak: { hit: 0, miss: 1, output: 2 }, priceConfigured: true };
    model.source = 'manual';

    const pricedEntry = {
      ...entry(4000, 10, 0),
      model: 'hy4-flash',
      sourceType: 'custom',
      endpointId: 'hash-custom',
      endpointLabel: 'tokenhub.tencentmaas.com',
      walletId: priced.id,
    };
    const blankEntry = {
      ...entry(5000, 20, 0),
      model: 'hy4-flash',
      sourceType: 'openai',
      endpointId: 'hash-openai',
      endpointLabel: 'tokenhub.tencentmaas.com',
      walletId: blank.id,
    };
    context.extensionSettings['api_usage_stat'] = {
      _migrated: true,
      history: [pricedEntry, blankEntry],
      wallets: [official, priced, blank],
      settings,
    };

    await repository.hydrate();

    const relayWallets = state.wallets.filter((wallet) => wallet.id !== DEEPSEEK_WALLET_ID);
    expect(relayWallets).toHaveLength(1);
    expect(relayWallets[0].endpointLabel).toBe('tokenhub.tencentmaas.com');
    expect(state.history.map((item) => item.walletId)).toEqual([relayWallets[0].id, relayWallets[0].id]);
    // 合并后两个记录都能按已配好的价格算钱，不再落在空钱包上记 0
    for (const item of state.history) expect(item.cost).toBeGreaterThan(0);
  });

  it('重算只在金额真有变化时回写冷库', async () => {
    await appendHistoryCold([entry(3, 30, 3)]);
    state.history = [entry(4, 40, 4)];

    // 首次重算：旧金额与真实计价不一致，必须改
    await expect(repository.recalcAll()).resolves.toBe(true);
    // 再算一次：金额已经一致，不应再报告变更（也就不再整份重写冷库）
    await expect(repository.recalcAll()).resolves.toBe(false);
  });

  it('启动指纹负责跳过重复全量重算', async () => {
    const settings = defaultSettings();
    context.extensionSettings['api_usage_stat'] = {
      _migrated: true,
      history: [entry(5, 50, 5)],
      wallets: [createDeepSeekWallet(settings, 1000)],
      settings,
    };
    await appendHistoryCold([entry(6, 60, 6)]);

    await repository.hydrate();
    flushSaveHot();
    const fingerprint = context.extensionSettings['api_usage_stat']._calcFingerprint;
    expect(typeof fingerprint).toBe('string');
    expect(fingerprint.length).toBeGreaterThan(0);
    const coldAfterFirst = await loadHistoryCold();

    // 计价输入（版本/钱包/峰谷）没变，第二次启动不应再动冷库
    await repository.hydrate();
    flushSaveHot();
    expect(context.extensionSettings['api_usage_stat']._calcFingerprint).toBe(fingerprint);
    expect(await loadHistoryCold()).toEqual(coldAfterFirst);
  });
});

describe('峰值提示小圆点默认值', () => {
  it('全新安装（没有任何已存设置）默认关闭', () => {
    expect(defaultSettings().peakDot).toBe(false);
    expect(normalizeSettings({}).peakDot).toBe(false);
    expect(normalizeSettings(undefined).peakDot).toBe(false);
  });

  it('老版本设置里没有该键时按旧行为迁移为开启，升级后不受影响', () => {
    expect(normalizeSettings({ theme: 'light', historyScope: 'all' }).peakDot).toBe(true);
    expect(normalizeSettings({ telemetryEnabled: true }).peakDot).toBe(true);
  });

  it('用户显式选择的开关状态一律保留', () => {
    expect(normalizeSettings({ peakDot: false, theme: 'dark' }).peakDot).toBe(false);
    expect(normalizeSettings({ peakDot: true }).peakDot).toBe(true);
  });

  it('用户手动中断不标记截断，上游中断仍标记', () => {
    const now = Date.now();
    repository.addEntry(
      { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 },
      'deepseek-flash', [], now, undefined, undefined, 0, 0, 'interrupted', null, 'req-user', true,
      { usageSource: 'estimated', interrupted: 'user', estimateMethod: 'char-heuristic-v1' },
    );
    // finishReason 仍保留 'interrupted'（详情/诊断需要知道这轮是怎么结束的），只是不算截断
    expect(state.history[0].finishReason).toBe('interrupted');
    expect(state.history[0].isTruncated).toBe(false);

    repository.addEntry(
      { prompt_tokens: 100, completion_tokens: 25, total_tokens: 125 },
      'deepseek-flash', [], now + 1, undefined, undefined, 0, 0, 'interrupted', null, 'req-upstream', true,
      { interrupted: 'upstream' },
    );
    expect(state.history[0].isTruncated).toBe(true);
  });
});


describe('输出速率估算入库', () => {
  it('非流式记录入库存估算速率并标注口径，TTFT 仍归零', () => {
    const now = Date.now();
    repository.addEntry(
      { prompt_tokens: 1000, completion_tokens: 900, total_tokens: 1900 },
      'deepseek-flash', [], now - 5000, undefined, undefined, 0, 0, 'stop', null, 'req-nonstream', false,
    );
    const h = state.history[0];
    expect(h.streamed).toBe(false);
    expect(h.ttft).toBe(0);
    expect(h.tokenRate).toBeGreaterThan(0);
    expect(h.rateEstimated).toBe('duration');
  });

  it('假流式记录：首字与总耗时重合时不写首字延迟，速率按整轮耗时估算', () => {
    const now = Date.now();
    // 真机样本：输出 4085、总耗时 50360ms、上游把正文憋到 50327ms 才吐完
    repository.addEntry(
      { prompt_tokens: 13989, completion_tokens: 4085, total_tokens: 18074 },
      'gemini-3.8-flash', [], now - 50360, undefined, undefined, 50327, 0, 'tool_calls', null, 'req-fake-stream', null,
    );
    const h = state.history[0];
    expect(h.ttft).toBe(0);
    expect(Number(h.duration)).toBeGreaterThan(0);
    const expected = Math.round(4085 / (Number(h.duration) / 1000));
    expect(Math.abs(Number(h.tokenRate) - expected)).toBeLessThanOrEqual(1);
    expect(h.rateEstimated).toBe('duration');
  });

  it('真实流式记录按实测速率记录，不带估算标记', () => {
    const now = Date.now();
    repository.addEntry(
      { prompt_tokens: 1000, completion_tokens: 400, total_tokens: 1400 },
      'deepseek-flash', [], now - 10000, undefined, undefined, 2000, 0, 'stop', null, 'req-stream', true,
    );
    const h = state.history[0];
    // 400 token / (10s - 2s) = 50 t/s
    expect(h.tokenRate).toBe(50);
    expect(h.rateEstimated).toBeNull();
  });
});



describe('同轮重复条目清理（多层包装时期的历史残留）', () => {
  const base = { chatId: 'c1', model: 'm', prompt_tokens: 84746, cache_hit_tokens: 81571, completion_tokens: 2169, total_tokens: 86915 };

  it('同对话同模型同用量、落库相差不到 1.5s 的条目只留一条', () => {
    const list = [
      { ...base, timestamp: 1_795_022_671_330 },
      { ...base, timestamp: 1_795_022_671_326 },
      { ...base, timestamp: 1_795_022_671_321 },
    ];
    const { kept, removed } = dropDuplicateTurns(list);
    expect(kept).toHaveLength(1);
    expect(removed).toHaveLength(2);
  });

  it('真正分开的两轮（相差超过窗口）、不同对话都保留', () => {
    const list = [
      { ...base, timestamp: 1_795_022_671_330 },
      { ...base, timestamp: 1_795_022_730_000 },
      { ...base, chatId: 'c2', timestamp: 1_795_022_671_331 },
      { ...base, completion_tokens: 2170, total_tokens: 86916, timestamp: 1_795_022_671_332 },
    ];
    const { kept, removed } = dropDuplicateTurns(list);
    expect(kept).toHaveLength(4);
    expect(removed).toHaveLength(0);
  });

  it('缺时间戳或总量的条目一律保留，不去猜', () => {
    const list = [{ ...base, timestamp: 0 }, { ...base, timestamp: 0 }, { ...base, total_tokens: 0, timestamp: 1 }];
    const { kept, removed } = dropDuplicateTurns(list);
    expect(kept).toHaveLength(3);
    expect(removed).toHaveLength(0);
  });
});

describe('同一轮二次写入补回耗时', () => {
  it('首写没有耗时、后写知道起点时补上并重算速率', () => {
    const now = 1_800_000_000_000;
    const head: any = { duration: 0, ttft: 500, completion_tokens: 600, streamed: true, tokenRate: 0 };
    expect(backfillEntryDuration(head, now - 4000, now)).toBe(true);
    expect(head.duration).toBe(4000);
    // 与 computeTokenRate 同口径（扣掉首字耗时的输出侧速率，入库存取整值）：600 / (4000 - 500) * 1000
    expect(head.tokenRate).toBe(171);
  });

  it('已经有耗时的不覆盖、没有起点或起点在未来时不动', () => {
    const now = 1_800_000_000_000;
    const kept: any = { duration: 3200, ttft: 400, completion_tokens: 100, streamed: true, tokenRate: 35 };
    expect(backfillEntryDuration(kept, now - 4000, now)).toBe(false);
    expect(kept.duration).toBe(3200);
    expect(kept.tokenRate).toBe(35);
    expect(backfillEntryDuration({ duration: 0 }, 0, now)).toBe(false);
    const future: any = { duration: 0 };
    expect(backfillEntryDuration(future, now + 1000, now)).toBe(false);
    expect(future.duration).toBe(0);
    expect(backfillEntryDuration(null as any, now - 4000, now)).toBe(false);
  });

  it('非流式记录补耗时后给出估算速率，并标注估算口径', () => {
    const now = 1_800_000_000_000;
    const head: any = { duration: 0, ttft: 0, completion_tokens: 900, streamed: false, tokenRate: 0 };
    expect(backfillEntryDuration(head, now - 5000, now)).toBe(true);
    expect(head.duration).toBe(5000);
    // 非流式测不到首字：900 token 摊到整轮 5s，得到正数速率供展示（按估算标注）
    expect(head.tokenRate).toBeGreaterThan(0);
    expect(head.rateEstimated).toBe('duration');
  });
});

describe('同一份用量被多层 fetch 包装各写一次（内容去重兜底）', () => {
  const sameBody = [{ role: 'system', content: '你是江知弈。' }, { role: 'user', content: '继续。' }];

  it('requestId 不同、请求体与用量全等的第二次写入被吞掉，历史只留一条', () => {
    const now = Date.now();
    const usage = { prompt_tokens: 34249, completion_tokens: 7731, total_tokens: 41980 };
    const model = 'deepseek-v4.1-flash-free';
    const first = repository.addEntry(usage, model, sameBody, now - 91300, undefined, undefined, 0, 0, 'stop', null, 'req:1795179501447:274', false);
    expect(first).not.toBeNull();
    const second = repository.addEntry(usage, model, sameBody, now - 91295, undefined, undefined, 0, 0, 'stop', null, 'req:1795179501448:275', false);
    expect(second).toBeNull();
    expect(state.history.filter((h: any) => Number(h.total_tokens) === 41980)).toHaveLength(1);
    // 同一份用量再再来一次也还是那一条
    repository.addEntry(usage, model, sameBody, now - 91290, undefined, undefined, 0, 0, 'stop', null, 'req:1795179501449:276', false);
    expect(state.history.filter((h: any) => Number(h.total_tokens) === 41980)).toHaveLength(1);
  });

  it('请求体不同的两次真实请求即使用量全等也照常入库（不并轮）', () => {
    const now = Date.now();
    const usage = { prompt_tokens: 900, completion_tokens: 100, total_tokens: 1000 };
    const model = 'gemini-4-argon';
    repository.addEntry(usage, model, [{ role: 'user', content: '第一句' }], now - 20000, undefined, undefined, 0, 0, 'stop', null, 'req:s1', false);
    repository.addEntry(usage, model, [{ role: 'user', content: '第二句' }], now - 10000, undefined, undefined, 0, 0, 'stop', null, 'req:s2', false);
    expect(state.history.filter((h: any) => Number(h.total_tokens) === 1000)).toHaveLength(2);
  });

  it('同请求体但超出内容去重窗口的两次写入照常入库', async () => {
    const usage = { prompt_tokens: 900, completion_tokens: 100, total_tokens: 1000 };
    const model = 'gemini-4-argon';
    repository.addEntry(usage, model, sameBody, Date.now() - 20000, undefined, undefined, 0, 0, 'stop', null, 'req:w1', false);
    await new Promise((r) => setTimeout(r, 3100));
    repository.addEntry(usage, model, sameBody, Date.now() - 10000, undefined, undefined, 0, 0, 'stop', null, 'req:w2', false);
    expect(state.history.filter((h: any) => Number(h.total_tokens) === 1000).length).toBeGreaterThanOrEqual(2);
  }, 10000);

  it('请求体为空时不启用内容去重（宁可多记也不误并）', () => {
    const now = Date.now();
    const usage = { prompt_tokens: 700, completion_tokens: 70, total_tokens: 770 };
    const model = 'gemini-4-argon';
    repository.addEntry(usage, model, [], now - 500, undefined, undefined, 0, 0, 'stop', null, 'req:e1', false);
    repository.addEntry(usage, model, [], now - 400, undefined, undefined, 0, 0, 'stop', null, 'req:e2', false);
    expect(state.history.filter((h: any) => Number(h.total_tokens) === 770)).toHaveLength(2);
  });

  it('用量不同就是另一轮，照常入库', () => {
    const now = Date.now();
    const model = 'deepseek-v4.1-flash-free';
    repository.addEntry({ prompt_tokens: 500, completion_tokens: 100, total_tokens: 600 }, model, [], now - 2000, undefined, undefined, 0, 0, 'stop', null, 'req:q1', false);
    repository.addEntry({ prompt_tokens: 500, completion_tokens: 101, total_tokens: 601 }, model, [], now - 1000, undefined, undefined, 0, 0, 'stop', null, 'req:q2', false);
    expect(state.history.filter((h: any) => Number(h.total_tokens) === 600)).toHaveLength(1);
    expect(state.history.filter((h: any) => Number(h.total_tokens) === 601)).toHaveLength(1);
  });
});
