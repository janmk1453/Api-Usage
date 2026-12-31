import { describe, expect, it } from 'vitest';
import { CHANGELOG, CHANGELOG_ENTRY_LIMIT, getRecentChangelog } from '../constants/changelog';
import { formatChangelogDate, renderChangelogCard } from './changelog';

const KINDS = ['feature', 'improve', 'fix'];
/** 用本地时间构造，测试结果与运行机器时区无关 */
const ts = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12, 0, 0).getTime();

describe('更新日志日期展示', () => {
  it('同年只显示 月/日，跨年补年份', () => {
    expect(formatChangelogDate('2026-10-23', ts(2026, 10, 29))).toBe('10/23');
    expect(formatChangelogDate('2026-01-05', ts(2026, 3, 1))).toBe('1/5');
    expect(formatChangelogDate('2025-12-01', ts(2026, 1, 2))).toBe('2025/12/1');
  });

  it('非法或空日期原样返回，不抛错', () => {
    expect(formatChangelogDate('', ts(2026, 1, 1))).toBe('');
    expect(formatChangelogDate('10/23', ts(2026, 1, 1))).toBe('10/23');
  });
});

describe('更新日志数据', () => {
  it('条目字段合法且按日期倒序', () => {
    expect(CHANGELOG.length).toBeGreaterThan(0);
    let prev = Number.POSITIVE_INFINITY;
    for (const entry of CHANGELOG) {
      expect(entry.version.trim().length).toBeGreaterThan(0);
      expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const time = new Date(entry.date + 'T00:00:00').getTime();
      expect(Number.isFinite(time)).toBe(true);
      expect(time).toBeLessThanOrEqual(prev);
      prev = time;
      expect(entry.sections.length).toBeGreaterThan(0);
      for (const section of entry.sections) {
        expect(KINDS).toContain(section.kind);
        expect(section.items.length).toBeGreaterThan(0);
        for (const item of section.items) {
          expect(typeof item).toBe('string');
          expect(item.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('getRecentChangelog 按上限截取', () => {
    expect(getRecentChangelog().length).toBe(Math.min(CHANGELOG_ENTRY_LIMIT, CHANGELOG.length));
    expect(getRecentChangelog(1).length).toBe(1);
    expect(getRecentChangelog(0).length).toBe(0);
    expect(getRecentChangelog(-5).length).toBe(0);
  });

  it('b9 只保留一条修复说明，1000 条上限明确仅约束图表', () => {
    const b9 = CHANGELOG.find((entry) => entry.version === 'r3.2.6' && entry.buildNo === 9);
    expect(b9?.sections).toEqual([
      { kind: 'fix', items: ['修复错误的筛选限制，现在选择“全部”时，图表最多只展示最近1000条'] },
    ]);
  });

  it('b10 更新日志列出修改后的内容，日期为最后一次修改日', () => {
    const b10 = CHANGELOG.find((entry) => entry.version === 'r3.2.7' && entry.buildNo === 10);
    expect(b10?.date).toBe('2026-12-23');
    expect(b10?.sections).toEqual([
      {
        kind: 'improve',
        items: [
          '改进了一些误报问题',
          '兼容 XHR',
          '兼容 ST 1.20.1',
          '将开源许可由 MIT 更改为 MITNC-1',
          '更新使用文档',
        ],
      },
      {
        kind: 'fix',
        items: ['对话顶部的定价展示同步', '其他已知问题'],
      },
    ]);
  });

  it('b11 更新日志记录本次修复，日期为最后一次修改日', () => {
    const b11 = CHANGELOG.find((entry) => entry.version === 'r3.2.7' && entry.buildNo === 11);
    expect(b11?.date).toBe('2026-12-26');
    expect(b11?.sections).toEqual([{ kind: 'fix', items: ['修复了一些已知问题'] }]);
  });

  it('b12 更新日志记录本次新增与修复，日期为最后一次修改日', () => {
    const b12 = CHANGELOG.find((entry) => entry.version === 'r3.2.8' && entry.buildNo === 12);
    expect(b12?.date).toBe('2026-12-31');
    expect(b12?.sections).toEqual([
      { kind: 'feature', items: ['2026酒馆年度报告'] },
      { kind: 'fix', items: ['趋势预测在全部为估算时无法显示', '提升与其他扩展的兼容性', '其他已知问题'] },
    ]);
  });
});

describe('更新日志渲染', () => {
  it('最新版本默认展开，其余版本默认收起', () => {
    const html = renderChangelogCard();
    expect(html).toContain('id="aus-changelog"');
    expect(html).toContain(CHANGELOG[0].version);
    expect(html).toContain('aus-changelog-latest');
    // 收起不再写内联 display:none，改由条目的 data-open 交给 CSS 行高过渡
    const flags = Array.from(html.matchAll(/data-changelog-entry data-open="([01])"/g)).map((m) => m[1]);
    expect(flags.length).toBe(Math.min(CHANGELOG_ENTRY_LIMIT, CHANGELOG.length));
    expect(flags[0]).toBe('1');
    flags.slice(1).forEach((f) => expect(f).toBe('0'));
    expect(html).not.toContain('display:none');
  });

  it('三分类文案与条目全部渲染且做转义', () => {
    const html = renderChangelogCard();
    for (const label of ['新增', '改进', '修复']) expect(html).toContain(label);
    for (const section of CHANGELOG[0].sections) {
      for (const item of section.items) {
        expect(html).toContain(item.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
      }
    }
  });
});
