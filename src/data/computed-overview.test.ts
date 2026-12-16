import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { computeOverview } from './computed';
import { state } from '../store/index';
import { defaultSettings } from '../types/settings';

/**
 * 概览切页时 computeOverview 会对全量历史重算并重画。这里的样本混合正常、零值、
 * 同时间并列、中断记录，锁定单遍汇总后的均值/最新命中率/极值/截断率口径。
 */
describe('computeOverview 单遍汇总口径', () => {
  let snapshot: { settings: any; wallets: any; walletIgnored: any; balance: any; customBalance: any; history: any };
  beforeEach(() => {
    snapshot = { settings: state.settings, wallets: state.wallets, walletIgnored: state.walletIgnored, balance: state.balance, customBalance: state.customBalance, history: state.history };
    state.settings = defaultSettings();
    state.wallets = [];
    state.walletIgnored = [];
    state.balance = null;
    state.customBalance = null;
  });
  afterEach(() => {
    state.settings = snapshot.settings; state.wallets = snapshot.wallets; state.walletIgnored = snapshot.walletIgnored;
    state.balance = snapshot.balance; state.customBalance = snapshot.customBalance; state.history = snapshot.history;
  });

  it('零值不计均值、并列最新取先出现的可靠缓存样本、极值含中断记录', () => {
    const hist: any[] = [
      { timestamp: 100, cost: 2, total_tokens: 200, duration: 2000, tokenRate: 50, ttft: 400, cache_hit_tokens: 80, cache_miss_tokens: 20, completion_tokens: 100, input_cost: 0.5, output_cost: 1.5, thinkTime: 200, thinkTokens: 30, finishReason: 'stop' },
      { timestamp: 200, cost: 0, total_tokens: 0, duration: 0, tokenRate: 0, ttft: 0, cache_hit_tokens: 0, cache_miss_tokens: 100, completion_tokens: 50, input_cost: 0, output_cost: 0, thinkTime: 300, thinkTokens: 0, finishReason: 'length' },
      { timestamp: 200, cost: 4, total_tokens: 300, duration: 3000, tokenRate: 30, ttft: 600, cache_hit_tokens: 40, cache_miss_tokens: 60, completion_tokens: 120, input_cost: 1, output_cost: 2, thinkTime: 0, thinkTokens: 20, finishReason: 'length' },
      { timestamp: 300, cost: 1, total_tokens: 500, duration: 50000, tokenRate: 999, ttft: 9000, cache_hit_tokens: 100, cache_miss_tokens: 900, completion_tokens: 10, input_cost: 0, output_cost: 0, thinkTime: 0, thinkTokens: 0, finishReason: 'stop', interrupted: 'user' },
    ];
    const v: any = computeOverview('all', hist);
    expect(v.rounds).toBe(4);
    expect(v.totalCost).toBe(7);
    expect(v.totalTokens).toBe(1000);
    expect(v.hit).toBe(220);
    expect(v.miss).toBe(1080);
    expect(v.output).toBe(280);
    expect(v.hitRate).toBeCloseTo(220 / 1300 * 100, 10);
    expect(v.avgCost).toBeCloseTo(7 / 3, 10);
    expect(v.avgTokens).toBeCloseTo(1000 / 3, 10);
    // 性能样本只有 duration>0 的 A、C：B 的零耗时与 D 的中断都不进均值
    expect(v.avgDuration).toBeCloseTo(2.5, 10);
    expect(v.avgRate).toBeCloseTo(40, 10);
    expect(v.avgTtft).toBeCloseTo(0.5, 10);
    // B 有耗时（300）但 duration=0 不是性能样本；思维链均值只取 A 的 200ms
    expect(v.avgThinkTime).toBeCloseTo(0.2, 10);
    expect(v.avgThinkTokens).toBeCloseTo(25, 10);
    expect(v.avgInputCost).toBeCloseTo(0.75, 10);
    expect(v.avgInputTokens).toBeCloseTo(325, 10);
    expect(v.avgOutputCost).toBeCloseTo(1.75, 10);
    expect(v.avgOutputTokens).toBeCloseTo(70, 10);
    // 命中率均值剔除 0；最大 timestamp 200 在 B、C 并列，稳定排序取先出现的 B，结果 0 也显示
    expect(v.avgHitRate).toBeCloseTo(60, 10);
    expect(v.latestHitRate).toBe(0);
    expect(v.maxOutput).toBe(120);
    expect(v.maxInput).toBe(1000);
    expect(v.maxTotal).toBe(500);
    expect(v.avgThinkRatio).toBeCloseTo(50 / 280 * 100, 10);
    expect(v.truncationRate).toBeCloseTo(50, 10);
  });

  it('空历史返回零值，最新命中率保持 null', () => {
    const v: any = computeOverview('all', []);
    expect(v.rounds).toBe(0);
    expect(v.avgCost).toBe(0);
    expect(v.avgHitRate).toBe(0);
    expect(v.latestHitRate).toBeNull();
    expect(v.truncationRate).toBe(0);
  });
});
