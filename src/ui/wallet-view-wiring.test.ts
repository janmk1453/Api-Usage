/**
 * 源码契约守护：价格输入框保存后**不得整卡重画**。
 * 移动端点下一个价格框时先触发旧框 change，重画会把被点的 input 换成新节点，
 * 焦点落到脱离文档的旧节点上、输入法被收起（用户实测）。这条只能在真机复现，故用源码断言守住结构。
 */
import { describe, expect, it } from 'vitest';
import source from './wallet-view.ts?raw';

describe('钱包价格输入', () => {
  it('保存后只就地更新，不调用 renderWalletView', () => {
    const start = source.indexOf("doc.querySelectorAll('input[data-wallet-price]').forEach");
    expect(start).toBeGreaterThan(-1);
    const rest = source.slice(start + 10);
    const next = rest.indexOf('doc.querySelectorAll(');
    const block = next === -1 ? rest : rest.slice(0, next);
    expect(block).toContain('paintPricedRow(row)');
    expect(block).toContain('refreshWalletPendingHints(');
    expect(block).not.toContain('renderWalletView');
  });

  it('就地更新覆盖待定价标记、行状态与卡头计数', () => {
    expect(source).toContain('function paintPricedRow(');
    expect(source).toContain('function refreshWalletPendingHints(');
    expect(source).toContain("source.classList.remove('is-pending', 'is-sync')");
    expect(source).toContain("badge.textContent = pending + ' 个待定价'");
  });
});
