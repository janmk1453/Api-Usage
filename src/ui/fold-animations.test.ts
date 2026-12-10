import { describe, it, expect } from 'vitest';
// 源码字符串契约：动画是纯样式 + 时序编排，行为测试替身不了 transition / animationend，
// 这里只守「结构、关键帧、时序分支」这些改坏了用户立刻能看见形状。
import panelSrc from './panel.ts?raw';
import cardSrc from './announcement-card.ts?raw';
import changelogSrc from './changelog.ts?raw';
import cssSrc from '../../style.css?raw';

function stripComments(src: string): string {
  return src
    .split('\n')
    .map((line) => (line.trim().startsWith('//') ? '' : line))
    .join('\n');
}

const panelCode = stripComments(panelSrc);

describe('关于页公告块：折叠动画', () => {
  it('靠 grid-template-rows 0fr↔1fr 过渡，而不是切 display', () => {
    expect(cssSrc).toContain('#aus-announcements .aus-an-card-body {');
    expect(cssSrc).toContain('grid-template-rows: 0fr;');
    expect(cssSrc).toContain('#aus-announcements .aus-an-card-body[data-open="1"]');
    expect(cssSrc).toContain('grid-template-rows: 1fr;');
  });

  it('裁切层与滚动层分开，列表仍限高 360px 内滚', () => {
    expect(cssSrc).toContain('#aus-announcements .aus-an-card-clip { min-height: 0; overflow: hidden; }');
    expect(cssSrc).toMatch(/#aus-announcements \.aus-an-card-clip > \.aus-an-list \{[^}]*max-height: 360px;/);
  });

  it('收起时 visibility 延迟到高度收完再隐藏', () => {
    expect(cssSrc).toContain('visibility 0s linear 260ms');
    expect(cssSrc).toContain('visibility: hidden;');
  });

  it('JS 只翻 data-open，不再直接写 display', () => {
    expect(cardSrc).toContain("body.setAttribute('data-open', open ? '1' : '0');");
    expect(cardSrc).not.toContain("body.style.display = open ? 'grid' : 'none';");
  });

  it('箭头固定朝下、靠旋转跟随状态，降动效时过渡关闭', () => {
    expect(cardSrc).toContain("<span class=\"aus-an-card-caret\">' + icon('chevron-down', 16)");
    expect(cssSrc).toMatch(/\.aus-an-card-head\[aria-expanded="true"\] \.aus-an-card-caret \{ transform: rotate\(180deg\); \}/);
    expect(cssSrc).toContain('#aus-announcements .aus-an-card-body,\n  .aus-an-card-caret { transition: none !important; }');
  });
});

describe('历史详情：收起动画', () => {
  it('桌面右滑、窄屏下滑两个退场关键帧与收起草案齐备', () => {
    expect(cssSrc).toContain('@keyframes ausDetailSlideRightOut {');
    expect(cssSrc).toContain('@keyframes ausDetailSlideUpOut {');
    expect(cssSrc).toContain('#aus-history-detail.is-closing {');
    expect(cssSrc).toContain('animation-name: ausDetailSlideUpOut;');
  });

  it('遮罩跟着淡出并停止响应点击', () => {
    expect(cssSrc).toContain('#aus-content-body.has-history-detail.is-closing #aus-history-detail-scrim {');
    expect(cssSrc).toMatch(/#aus-content-body\.has-history-detail\.is-closing #aus-history-detail-scrim \{[^}]*opacity: 0;/);
  });

  it('关闭先播动画、结束后才清 DOM；切页与返回键走立即关闭', () => {
    expect(panelCode).toContain('function closeHistoryDetail(doc: Document, immediate = false)');
    expect(panelCode).toContain('function finishHistoryDetailClose(doc: Document)');
    expect(panelCode).toContain("if (view !== 'history') closeHistoryDetail(doc, true);");
    expect(panelCode).toContain('try { closeHistoryDetail(doc, true); return true; } catch {}');
  });

  it('系统开启减少动态效果时不播收起动画', () => {
    expect(panelCode).toContain("const animate = !immediate && !!drawer && drawer.style.display !== 'none' && !prefersReducedMotion();");
  });

  it('动画期间连点不再叠加收尾，重新打开会先撤销上一段收起', () => {
    expect(panelCode).toContain('if (historyDetailClosing) return;');
    expect(panelCode).toContain('function cancelHistoryDetailClose(doc: Document)');
  });

  it('收尾定时器比关键帧略长，只作 animationend 不触发时的兜底', () => {
    expect(panelCode).toContain('const HISTORY_DETAIL_CLOSE_MS = 200;');
    expect(panelCode).toContain('setTimeout(settle, HISTORY_DETAIL_CLOSE_MS + 80)');
  });
});

describe('更新日志块：条目收展动画', () => {
  it('正文用同样的行高过渡，且不再写内联 display:none', () => {
    expect(cssSrc).toContain('.aus-changelog-body {');
    expect(cssSrc).toContain('.aus-changelog-entry[data-open="1"] .aus-changelog-body {');
    expect(cssSrc).toMatch(/\.aus-changelog-body \{[^}]*grid-template-rows: 0fr;/);
    expect(cssSrc).toMatch(/\.aus-changelog-entry\[data-open="1"\] \.aus-changelog-body \{[^}]*grid-template-rows: 1fr;/);
    expect(changelogSrc).not.toContain('display:none');
  });

  it('裁切层承担滚动与间距，左右内距留在 body 上避免文字宽度跳动', () => {
    expect(changelogSrc).toContain('<div class="aus-changelog-body"><div class="aus-changelog-clip">');
    expect(cssSrc).toContain('.aus-changelog-clip { min-height: 0; overflow: hidden; display: grid; gap: 10px; }');
    expect(cssSrc).toMatch(/\.aus-changelog-body \{[^}]*padding: 0 12px;/);
  });

  it('箭头固定朝下、展开旋转，窄屏自己的内距也随状态走', () => {
    expect(changelogSrc).toContain("icon('chevron-down', 16)");
    expect(cssSrc).toContain('.aus-changelog-entry[data-open="1"] .aus-changelog-caret { transform: rotate(180deg); }');
    expect(cssSrc).toContain('.aus-changelog-entry[data-open="1"] .aus-changelog-body { padding: 2px 10px 10px; }');
  });

  it('点击只翻状态位，收展由样式表负责', () => {
    expect(stripComments(changelogSrc)).toContain("entry.setAttribute('data-open', open ? '0' : '1');");
    expect(stripComments(changelogSrc)).not.toContain("body.style.display = open ? 'none' : 'grid';");
  });

  it('触屏点完不会卡在悬停灰底：hover 只在能悬停的设备上生效', () => {
    expect(cssSrc).toMatch(/@media \(hover: hover\) \{\n  \.aus-changelog-head:hover \{ background: var\(--ds-card-hover\); \}/);
    expect(cssSrc).toMatch(/@media \(hover: hover\) \{\n  \.aus-an-card-head:hover \.aus-an-card-caret \{/);
    expect(cssSrc).not.toMatch(/\n\.aus-changelog-head:hover \{/);
    expect(cssSrc).toMatch(/\.aus-changelog-head \{[^}]*-webkit-tap-highlight-color: transparent;/);
  });
});
