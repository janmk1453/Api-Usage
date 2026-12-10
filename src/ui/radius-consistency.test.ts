/**
 * 面板圆角契约：卡片 14px、按钮 999px 胶囊、纯图标按钮 8px 方角，谁都不许写死别的值。
 *
 * 2026-12-10 两起用户反馈落在这里：
 * ① 历史记录列表卡与「旧 / 新 / 详情」对不上——列表卡平铺在内容区，属页面级卡片（--ds-radius-card，14px）；
 *    三个按钮属按钮族（--ds-radius-pill，999px）。历史实物是 10px 与 6px（那是「卡内二级块」与「标签」的值）。
 * ② 概览四小块「切换指标」按钮在手机上变成正圆——999px 撞上触屏 #aus-panel button { min-height:30px }，
 *    30 宽 30 高就成圆了。扩展里纯图标按钮的惯例是 8px 方角（图表全屏按钮 28×28/8px、移动端返回 32×32/8px），
 *    所以改成 8px；以后别给方形图标按钮套胶囊圆角。
 */
import { describe, it, expect } from 'vitest';
import cssSrc from '../../style.css?raw';
import panelSrc from './panel.ts?raw';
import overviewSrc from './overview.ts?raw';
import statsSrc from './stats-view.ts?raw';

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '');
}

const panelCode = stripComments(panelSrc);
const overviewCode = stripComments(overviewSrc);
const statsCode = stripComments(statsSrc);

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

describe('纯图标按钮：方角，不做正圆', () => {
  // 概览与统计页各有一套「四小块换指标」按钮，同一副模板，必须同一口径
  for (const [page, code, idPrefix] of [
    ['概览', overviewCode, '<button id="aus-four-btn-'],
    ['统计', statsCode, '<button id="aus-stats-four-btn-'],
  ] as const) {
    it(page + '页「切换指标」按钮是 8px 方角，不是 999px 胶囊', () => {
      const idx = code.indexOf(idPrefix);
      expect(idx).toBeGreaterThan(-1);
      const tag = code.slice(idx, code.indexOf('</button>', idx));
      const m = /style="([^"]*)"/.exec(tag);
      const style = m ? m[1] : '';
      expect(style).toContain('border-radius:8px');
      expect(style).not.toContain('border-radius:999px');
    });
  }

  it('图表全屏图标按钮守同一口径（8px + min-height:0 防触屏撑成正方形）', () => {
    const idx = cssSrc.indexOf('#aus-panel .aus-chart-expand {');
    expect(idx).toBeGreaterThan(-1);
    const seg = cssSrc.slice(idx, idx + 400);
    expect(seg).toContain('border-radius: 8px');
    expect(seg).toContain('min-height: 0');
    expect(seg).toContain('width: 28px');
  });
})
