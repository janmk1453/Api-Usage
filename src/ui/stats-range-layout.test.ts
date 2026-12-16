import { describe, expect, it } from 'vitest';
import cssSrc from '../../style.css?raw';
import panelSrc from './panel.ts?raw';
import statsSrc from './stats-view.ts?raw';

describe('统计页时间维度：全量可选与移动端日期面板', () => {
  it('「全部」不再禁用或拦截，渲染与全屏重画都按范围取数', () => {
    expect(statsSrc).not.toContain('allRangeBlocked');
    expect(statsSrc).not.toContain('不能选择「全部」');
    expect(statsSrc).not.toContain('统计页「全部」已停用');
    expect(statsSrc).toContain("return currentRange === 'all' ? latestEntriesForAllRange(history) : history;");
    expect(statsSrc).toContain('filterStatsHistory(historyForStatsRange(allHistory), currentStatsFilter())');
    expect(statsSrc).toContain('filterStatsHistory(historyForStatsRange(lastStatsHistory), currentStatsFilter())');
  });

  it('自定义日期面板改为可收缩布局，网格与 date 输入不会撑出浮层', () => {
    const css = cssSrc.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).toMatch(/#aus-range-dropdown\.aus-range-custom \{[^}]*width: min\(372px, calc\(100vw - 24px\)\);[^}]*max-width: min\(372px, calc\(100vw - 24px\)\);[^}]*box-sizing: border-box;/);
    expect(css).toMatch(/#aus-range-dropdown \.aus-range-menu \{[^}]*flex: 0 0 112px;[^}]*box-sizing: border-box;/);
    expect(css).toMatch(/#aus-date-calendar \{[^}]*flex: 1 1 260px;[^}]*min-width: 0;[^}]*box-sizing: border-box;/);
    expect(css).toMatch(/#aus-date-calendar \.aus-range-calendar-body \{[^}]*min-width: 0;[^}]*grid-template-columns: minmax\(0, 1fr\);/);
    expect(css).toMatch(/#aus-date-calendar \.aus-range-date \{[^}]*width: 100%;[^}]*min-width: 0;[^}]*max-width: 100%;[^}]*box-sizing: border-box;/);
    expect(panelSrc).toContain('<div class="aus-range-menu">');
    expect(panelSrc).toContain('<div id="aus-date-calendar"></div>');
    expect(statsSrc).toContain('<div class="aus-range-calendar-body">');
    expect(statsSrc).not.toContain('min-width:260px');
    expect(statsSrc).toContain("rangeDrop.classList.toggle('aus-range-custom', currentRange === 'custom');");
  });

  it('选择自定义后保持下拉展开，渲染日历并重新定位浮层，可继续选择日期', () => {
    const start = statsSrc.indexOf("const r = el.getAttribute('data-range') as RangeKey;");
    expect(start).toBeGreaterThanOrEqual(0);
    const block = statsSrc.slice(start, start + 900);
    expect(block).toContain("if (r !== 'custom') {");
    expect(block).toContain('closeDropdownThenPaint(dropdown, () => renderStatsView());');
    expect(block).toContain('renderCalendar();');
    expect(block).toContain('updatePickerLabel();');
    expect(block).toContain('positionFilterDropdown(btn as HTMLElement, dropdown as HTMLElement);');
    expect(block).not.toContain("dropdown.style.display = 'none'");
    const customAt = block.indexOf('// 自定义：保持选择器展开');
    expect(customAt).toBeGreaterThan(block.indexOf('closeDropdownThenPaint(dropdown'));
    expect(block.slice(customAt)).not.toContain('closeDropdownThenPaint(');
  });
});
