/**
 * 移动端历史详情是「二级页」：详情从底部上滑后，上方露出的筛选栏与列表不能再可点，
 * 点上方应返回列表。这里守四件事：模板里有遮罩层、点击绑到 closeHistoryDetail、
 * 窄屏打开时 #aus-main 被 inert 封住（桌面并排抽屉不锁）、样式两套断点都在。
 */
import { describe, it, expect } from 'vitest';
import cssSrc from '../../style.css?raw';
import panelSrc from './panel.ts?raw';

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '');
}

const panelCode = stripComments(panelSrc);
const RULE = '#aus-content-body.has-history-detail #aus-history-detail-scrim';

describe('历史详情窄屏遮罩（二级页）', () => {
  it('模板里有遮罩层，且排在详情抽屉之前', () => {
    const scrim = panelCode.indexOf('<div id="aus-history-detail-scrim"');
    const drawer = panelCode.indexOf('<aside id="aus-history-detail"');
    expect(scrim).toBeGreaterThan(-1);
    expect(drawer).toBeGreaterThan(-1);
    expect(scrim).toBeLessThan(drawer);
  });

  it('点遮罩 = 返回列表（绑到 closeHistoryDetail）', () => {
    expect(panelCode).toContain(
      "doc.getElementById('aus-history-detail-scrim')?.addEventListener('click', () => closeHistoryDetail(doc));",
    );
  });

  it('窄屏打开详情时封住 #aus-main，关闭时复原', () => {
    const fn = /function syncHistoryDetailInteraction\(doc: Document\) \{([\s\S]*?)\n\}/.exec(panelCode);
    expect(fn).toBeTruthy();
    const body = (fn as RegExpExecArray)[1];
    expect(body).toContain('activeHistoryDetailPanel !== null && isNarrowPanel(doc)');
    expect(body).toContain("main.setAttribute('inert'");
    expect(body).toContain("main.setAttribute('aria-hidden', 'true')");
    expect(body).toContain("main.removeAttribute('inert')");
    expect(body).toContain("main.removeAttribute('aria-hidden')");
    // 打开与关闭两条路径都要同步，否则会出现「关了详情列表还是点不动」
    expect(panelCode).toContain('syncHistoryDetailInteraction(doc);');
    expect(panelCode).toContain('try { syncHistoryDetailInteraction(getDoc()); } catch {}');
  });

  it('遮罩默认隐藏，只在窄屏 + 详情打开时出现', () => {
    expect(cssSrc).toContain('#aus-history-detail-scrim { display: none; }');
    expect(cssSrc).toContain(
      '@keyframes ausScrimIn',
    );
    expect(cssSrc).toContain('animation: ausScrimIn 180ms ease;');
  });

  it('两套窄屏断点（容器查询 + 视口媒体查询）都写了同一条规则', () => {
    // 主规则两处（容器查询 + 媒体查询），另有两条 sidebar 分支的 bottom 覆盖
    expect(cssSrc.match(new RegExp(RULE.replace(/\./g, '\\.'), 'g'))?.length).toBe(4);
    const container = new RegExp('@container ausbody \\(max-width: 760px\\) \\{[^}]*' + RULE.replace(/\./g, '\\.'));
    const media = new RegExp('@media \\(max-width: 760px\\) \\{[^}]*' + RULE.replace(/\./g, '\\.'));
    expect(container.test(cssSrc)).toBe(true);
    expect(media.test(cssSrc)).toBe(true);
  });

  it('遮罩止于底栏之上，不把毛玻璃底栏盖灰', () => {
    const bottom = 'bottom: calc(var(--aus-bottomnav-h, 58px) + env(safe-area-inset-bottom));';
    expect(cssSrc.split(bottom).length - 1).toBe(2);
    // 关掉移动端兼容 UI 时没有底栏，遮罩要盖到面板底部（两套断点各一份）
    expect(cssSrc.split('#aus-panel[data-mobile-nav="sidebar"] #aus-content-body.has-history-detail #aus-history-detail-scrim').length - 1).toBe(2);
  });

  it('降低动效时遮罩不播入场动画', () => {
    expect(cssSrc).toContain('#aus-history-detail,\n  #aus-history-detail-scrim,');
  });
});
