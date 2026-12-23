/**
 * 概览页「余额口径」下拉的样式契约。
 *
 * 复现过的缺陷：style.css 为了不让窄屏卡片裁掉浮层，把卡片和下拉一起设成
 * overflow:visible !important，同时模板又用 max-height 限高——结果条目文字画出了
 * 白色背景块，下拉滚不动。正确形态是：卡片 overflow:visible 露出浮层；下拉自身
 * overflow-y:auto 在 maxHeight 内滚动。
 */
import { describe, it, expect } from 'vitest';
import cssSrc from '../../style.css?raw';
import panelSrc from './panel.ts?raw';

function cssRules(src: string): { selector: string; body: string }[] {
  const clean = src.replace(/\/\*[\s\S]*?\*\//g, '');
  return Array.from(clean.matchAll(/([^{}]+)\{([^{}]*)\}/g), (m) => ({ selector: m[1].trim(), body: m[2] }));
}

const dropdownRules = cssRules(cssSrc).filter((rule) => rule.selector.includes('#aus-overview-wallet-dropdown'));

describe('概览页余额口径下拉：限高内部滚动', () => {
  it('下拉自身声明纵向滚动，不能有覆盖它的 overflow:visible', () => {
    expect(dropdownRules.length).toBeGreaterThan(0);
    for (const rule of dropdownRules) {
      const overflowDecl = rule.body.match(/(?:^|[;\s])overflow(?:-[xy])?\s*:\s*[^;]+/g) ?? [];
      for (const decl of overflowDecl) expect(decl).not.toMatch(/\bvisible\b/);
    }
    const scrollRule = dropdownRules.find((rule) => /overflow-y\s*:\s*auto/.test(rule.body));
    expect(scrollRule).toBeDefined();
    expect(scrollRule!.body).toMatch(/overflow-x\s*:\s*hidden/);
    expect(scrollRule!.body).toMatch(/overscroll-behavior\s*:\s*contain/);
  });

  it('余额卡片仍保持 overflow:visible，让浮层能露出卡片边框', () => {
    const cardRule = cssRules(cssSrc).find((rule) => rule.selector.includes('.aus-overview-balance-card') && rule.selector.includes('[data-view="overview"]'));
    expect(cardRule).toBeDefined();
    expect(cardRule!.body).toMatch(/overflow\s*:\s*visible\s*!important/);
  });

  it('下拉模板不再内联 overflow，交由样式表统一处理', () => {
    const idx = panelSrc.indexOf('id="aus-overview-wallet-dropdown"');
    expect(idx).toBeGreaterThan(-1);
    const styleMatch = /style="([^"]*)"/.exec(panelSrc.slice(idx, idx + 700));
    expect(styleMatch).not.toBe(null);
    expect(styleMatch![1]).not.toContain('overflow');
    expect(styleMatch![1]).toContain('max-height:260px');
  });
});
