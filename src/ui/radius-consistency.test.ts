/**
 * 历史记录列表卡片与「旧 / 新 / 详情」按钮的圆角必须取全局变量，不许写死。
 *
 * 2026-12-10 用户反馈：这两处和扩展其余部分对不上。查证后的口径是——
 * 列表卡平铺在内容区，与概览 / 统计 / 请求日志卡片同为页面级卡片，用 --ds-radius-card（14px）；
 * 「旧 / 新 / 详情」属于按钮族，与分页、请求日志链接、余额查询按钮一样用 --ds-radius-pill（999px）。
 * 历史实物：列表卡写死 10px（那是 14px 卡片内层二级块的值），三按钮写死 6px（那是标签的值）。
 */
import { describe, it, expect } from 'vitest';
import cssSrc from '../../style.css?raw';
import panelSrc from './panel.ts?raw';

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '');
}

const panelCode = stripComments(panelSrc);

/** 取模板里某个 class 的第一个按钮标签的 style 属性 */
function buttonStyle(className: string): string {
  const tag = new RegExp('<button class="' + className + '"[^>]*>').exec(panelCode);
  if (!tag) throw new Error('模板里找不到按钮 ' + className);
  const m = /style="([^"]*)"/.exec(tag[0]);
  return m ? m[1] : '';
}

describe('历史记录列表卡：与页面级卡片同一圆角', () => {
  it('列表卡取 --ds-radius-card，不再写死 10px', () => {
    const idx = panelCode.indexOf('background:var(--ds-card);border-radius:');
    expect(idx).toBeGreaterThan(-1);
    const tail = panelCode.slice(idx, idx + 120);
    expect(tail).toContain('border-radius:var(--ds-radius-card)');
    expect(tail).not.toContain('border-radius:10px');
  });

  it('两套主题都给出 14px 的卡片圆角', () => {
    expect(cssSrc.match(/--ds-radius-card:\s*14px/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  });
});

describe('旧 / 新 / 详情：与按钮族同一胶囊圆角', () => {
  for (const cls of ['aus-compare-old', 'aus-compare-new', 'aus-detail-toggle']) {
    it(cls + ' 用 --ds-radius-pill，且不是 6px 直角', () => {
      const style = buttonStyle(cls);
      expect(style).toContain('border-radius:var(--ds-radius-pill)');
      expect(style).not.toContain('border-radius:6px');
    });
  }

  it('胶囊不会被压成圆点：内距左右大于上下', () => {
    for (const cls of ['aus-compare-old', 'aus-compare-new', 'aus-detail-toggle']) {
      expect(buttonStyle(cls)).toContain('padding:4px 10px');
    }
  });

  it('触屏收紧段只压高度与内距，不把圆角写回去', () => {
    const idx = cssSrc.indexOf('#aus-history .aus-compare-old,');
    expect(idx).toBeGreaterThan(-1);
    const seg = cssSrc.slice(idx, idx + 400);
    expect(seg).toContain('height: 26px !important');
    expect(seg).toContain('min-width: 40px');
    expect(seg).toContain('padding: 0 10px !important');
    expect(seg).not.toContain('border-radius');
  });

  it('分页按钮同样是胶囊（口径参照点）', () => {
    // 模板里分页按钮的属性区含 ${...} 条件，不能按 '>' 截断，取 id 之后的定长片段
    for (const id of ['aus-history-prev', 'aus-history-next']) {
      const idx = panelCode.indexOf('id="' + id + '"');
      expect(idx).toBeGreaterThan(-1);
      expect(panelCode.slice(idx, idx + 260)).toContain('border-radius:999px');
    }
  });
})
