/**
 * 消息头数据刷新流程测试（假 DOM + 假计时器）
 *
 * 真实故障：记录先以待定价写入，消息头画出「待定价」；之后配置/同步价格触发
 * recalcWallet 把历史金额与 pricingSource 改对并发出 DataEvents.UPDATED，
 * 历史页已显示 ¥0.8568，消息头却因为没有订阅数据事件而一直留着旧文案。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { state } from '../../store/index';
import { DataEvents, emit } from '../../data/events';
import { installMessageCost, uninstallMessageCost } from './index';

const T0 = Date.parse('2026-12-19T07:46:00.000Z');

class FakeElement {
  tagName: string;
  className = '';
  children: FakeElement[] = [];
  parentNode: FakeElement | null = null;
  attributes: Record<string, string> = {};
  dataset: Record<string, string> = {};
  textContent = '';
  title = '';
  aliasQueryResult: FakeElement | null = null;
  classList = { contains: (name: string) => this.className.split(/\s+/).includes(name) };

  constructor(tagName: string) { this.tagName = tagName; }

  setAttribute(name: string, value: string): void { this.attributes[name] = String(value); }
  getAttribute(name: string): string | null { return this.attributes[name] ?? null; }
  appendChild(child: FakeElement): FakeElement { child.parentNode = this; this.children.push(child); return child; }
  remove(): void {
    if (!this.parentNode) return;
    const siblings = this.parentNode.children;
    const index = siblings.indexOf(this);
    if (index >= 0) siblings.splice(index, 1);
    this.parentNode = null;
  }
  private descendants(): FakeElement[] {
    const out: FakeElement[] = [];
    for (const child of this.children) { out.push(child, ...child.descendants()); }
    return out;
  }
  querySelector(selector: string): FakeElement | null {
    if (selector === '.mes_header_info .alignItemsBaseline' || selector === '.ch_name .alignItemsBaseline' || selector === '.ch_name') {
      return this.aliasQueryResult;
    }
    return this.querySelectorAll(selector)[0] || null;
  }
  querySelectorAll(selector: string): FakeElement[] {
    const name = selector.startsWith('.') ? selector.slice(1) : selector;
    return this.descendants().filter((node) => node.classList.contains(name));
  }
}

function fakeDom() {
  const chatEl = new FakeElement('div'); chatEl.setAttribute('id', 'chat');
  const host = new FakeElement('div'); host.className = 'alignItemsBaseline';
  const mesEl = new FakeElement('div'); mesEl.className = 'mes'; mesEl.setAttribute('mesid', '2'); mesEl.aliasQueryResult = host; mesEl.appendChild(host);
  const nativeFlag = new FakeElement('input'); nativeFlag.setAttribute('id', 'messageFirstTokenEnabled');
  const doc = {
    getElementById: (id: string) => (id === 'chat' ? chatEl : id === 'messageFirstTokenEnabled' ? nativeFlag : null),
    querySelectorAll: (selector: string) => {
      if (selector === '#chat .mes') return [mesEl];
      if (selector.endsWith('.aus-mes-meta')) return mesEl.querySelectorAll('.aus-mes-meta');
      return [];
    },
    createElement: (tag: string) => new FakeElement(tag),
  };
  return { doc, mesEl, host };
}

function metaTexts(host: FakeElement): string[] {
  return host.querySelectorAll('.aus-mes-meta').map((node) => node.textContent);
}

function unpricedEntry(overrides: Record<string, any> = {}) {
  return {
    timestamp: T0,
    model: 'models/gemini-4-hydrogen',
    chatId: 'chat-1',
    prompt_tokens: 68202,
    cache_hit_tokens: 0,
    cache_miss_tokens: 68202,
    completion_tokens: 3378,
    total_tokens: 71580,
    cost: 0,
    pricingSource: 'unpriced',
    priceType: 'unpriced',
    ttft: 27900,
    tokenRate: 124.1,
    cache_hit_rate: 0,
    requestOrigin: { kind: 'tavern', id: null, label: '酒馆主界面' },
    ...overrides,
  };
}

function installHarness() {
  const dom = fakeDom();
  const msg = {
    is_user: false,
    gen_started: new Date(T0 - 30000),
    gen_finished: new Date(T0),
    extra: { prompt_cache: { input_tokens: 68202, cached_tokens: 0 } },
  };
  const ctx = { chat: [null, null, msg], getCurrentChatId: () => 'chat-1' };
  vi.stubGlobal('document', dom.doc);
  vi.stubGlobal('SillyTavern', { getContext: () => ctx });
  return dom;
}

beforeEach(() => {
  vi.useFakeTimers();
  (state.settings as any).messageCost = true;
  (state.settings as any).messageTtft = false;
  (state.settings as any).messageRate = false;
  (state.settings as any).messageCache = false;
  state.history = [unpricedEntry()] as any;
  state.wallets = [];
});

afterEach(() => {
  try { uninstallMessageCost(); } catch {}
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  (state.settings as any).messageCost = false;
  state.history = [];
});

describe('消息头随数据重算刷新', () => {
  it('recalcWallet 回写价格并发出 UPDATED 后，从待定价变为新金额', async () => {
    const { host } = installHarness();
    installMessageCost();
    await vi.advanceTimersByTimeAsync(10);
    expect(metaTexts(host)).toEqual(['待定价']);

    // recalcWallet 的真实收尾：先改记录，再广播 UPDATED
    state.history[0].cost = 0.8568;
    state.history[0].pricingSource = 'wallet';
    state.history[0].priceType = 'wallet-peak';
    emit(DataEvents.UPDATED, state.history[0]);
    await vi.advanceTimersByTimeAsync(10);

    expect(metaTexts(host)).toEqual(['¥0.8568']);
  });

  it('历史记录晚于消息渲染入库（HISTORY_ADDED）时补画消息头', async () => {
    state.history = [] as any;
    const { host } = installHarness();
    installMessageCost();
    await vi.advanceTimersByTimeAsync(10);
    expect(metaTexts(host)).toEqual([]);

    state.history = [unpricedEntry({ cost: 0.8568, pricingSource: 'wallet', priceType: 'wallet-peak' })] as any;
    emit(DataEvents.HISTORY_ADDED, state.history[0]);
    await vi.advanceTimersByTimeAsync(10);

    expect(metaTexts(host)).toEqual(['¥0.8568']);
  });

  it('卸载后取消数据订阅，不再重画已清除的消息头', async () => {
    const { host } = installHarness();
    installMessageCost();
    await vi.advanceTimersByTimeAsync(10);
    expect(metaTexts(host)).toEqual(['待定价']);

    uninstallMessageCost();
    state.history[0].cost = 0.8568;
    state.history[0].pricingSource = 'wallet';
    emit(DataEvents.UPDATED, state.history[0]);
    await vi.advanceTimersByTimeAsync(10);

    expect(metaTexts(host)).toEqual([]);
  });
});
