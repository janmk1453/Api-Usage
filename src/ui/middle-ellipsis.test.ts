import { describe, it, expect } from 'vitest';
import { middleEllipsis, splitGraphemes, type TextWidthMeasure } from './middle-ellipsis';

const byGlyph = (width: number): TextWidthMeasure => (text) => splitGraphemes(text).length * width;

describe('middleEllipsis：名称只占一行时从中间省略并保住首尾', () => {
  it('放得下就原样返回，不放宽也不加省略号', () => {
    const measure = byGlyph(10);
    expect(middleEllipsis('short', 100, measure)).toBe('short');
    expect(middleEllipsis('short', 50, measure)).toBe('short');
  });

  it('等宽字形按可用宽度留下前段和后段，中间只放一个省略号', () => {
    const shown = middleEllipsis('abcdefghij', 70, byGlyph(10));
    expect(shown).toBe('abc…hij');
    expect(shown.startsWith('abc')).toBe(true);
    expect(shown.endsWith('hij')).toBe(true);
    expect(byGlyph(10)(shown)).toBeLessThanOrEqual(70);
  });

  it('真实长模型名超过宽度时保留 deepseek 前缀与「中温」后缀', () => {
    const measure: TextWidthMeasure = (text) => Array.from(text).reduce(
      (sum, ch) => sum + (/[\u4e00-\u9fff]/.test(ch) ? 14 : 7), 0,
    );
    const full = 'deepseek/deepseek-v4.1-flash-1017?provider=shujubao/rewrite4-flash/中温';
    const shown = middleEllipsis(full, 190, measure);
    expect(shown).not.toBe(full);
    expect(shown).toContain('…');
    expect(shown.startsWith('deepseek')).toBe(true);
    expect(shown.endsWith('中温')).toBe(true);
    expect(measure(shown)).toBeLessThanOrEqual(190);
    expect(shown.length).toBeLessThan(full.length);
  });

  it('半宽预算放不下首字时，仍会从尾部让出空间保证首字可见', () => {
    // 首字形宽 30、其余 5、省略号 5：按一半预算分头会只剩尾部，必须重分配成「首字…尾字」
    const measure: TextWidthMeasure = (text) => Array.from(text).reduce(
      (sum, ch) => sum + (ch === 'W' ? 30 : 5), 0,
    );
    const shown = middleEllipsis('Wabcdefghi', 50, measure);
    expect(shown.startsWith('W')).toBe(true);
    expect(shown.endsWith('i')).toBe(true);
    expect(shown).toContain('…');
    expect(measure(shown)).toBeLessThanOrEqual(50);
  });

  it('极窄时退让：省略号都放不下就不乱塞半截名称', () => {
    expect(middleEllipsis('abcdefgh', 4, byGlyph(10))).toBe('');
    expect(middleEllipsis('abcdefgh', 10, byGlyph(10))).toBe('…');
    expect(middleEllipsis('abcdefgh', 0, byGlyph(10))).toBe('');
    expect(middleEllipsis('', 100, byGlyph(10))).toBe('');
  });

  it('组合 emoji 作为一个字形处理，不会切出半个字符', () => {
    const measure: TextWidthMeasure = (text) => splitGraphemes(text).length * 10;
    const shown = middleEllipsis('a👍b👍c👍d👍e', 60, measure);
    expect(shown).toBe('a👍…d👍e');
    expect(splitGraphemes(shown).includes('👍')).toBe(true);
    expect(measure(shown)).toBeLessThanOrEqual(60);
  });
});