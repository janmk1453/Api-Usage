/**
 * 关于页「更新并刷新」按钮的文案契约：初始文案与所有恢复路径必须一致。
 * 逻辑与结构不变，只改用户看到的文字。
 */
import { describe, it, expect } from 'vitest';
import panelSrc from './panel.ts?raw';

describe('关于页的扩展更新按钮文案', () => {
  it('按钮显示「更新并刷新」', () => {
    const m = /<button id="aus-run-update"[^>]*>([^<]*)<\/button>/.exec(panelSrc);
    expect(m?.[1]).toBe('更新并刷新');
  });

  it('失败与无更新时也复位回「更新并刷新」，不残留旧称呼', () => {
    expect(panelSrc.match(/runUpdBtn\.textContent = '更新并刷新';/g)).toHaveLength(2);
    expect(panelSrc).not.toContain('立即更新');
  });
});
