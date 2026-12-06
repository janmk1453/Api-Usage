import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHART_FS_CARD_CLASS,
  CHART_FS_LAYER_ID,
  CHART_FS_PLACEHOLDER_ATTR,
  chartFullscreenTargetId,
  disposeChartFullscreen,
  enterChartFullscreen,
  exitChartFullscreen,
  isChartFullscreen,
  registerChartFullscreenPainter,
} from './chart-fullscreen';
import panelSrc from './panel.ts?raw';
import fullscreenSrc from './chart-fullscreen.ts?raw';
import pickerSrc from './chart-picker.ts?raw';

/**
 * 全屏行为测试：用极简 fake DOM（只实现这个模块真正用到的节点方法）跑「搬卡 → 占位 → 回位」全流程。
 * 为什么不用 jsdom：仓库测试环境是 node，其余 DOM 行为都靠 ?raw 契约守护；这里要断言的正是
 * 「卡片是否真的换了父节点、占位是否消失」，只有真跑一遍才守得住。
 */
type FakeNode = any;

function createEl(tag = 'div'): FakeNode {
  const classes = new Set<string>();
  const attrs: Record<string, string> = {};
  const node: FakeNode = {
    tagName: tag,
    id: '',
    style: {} as Record<string, string>,
    innerHTML: '',
    textContent: '',
    children: [] as FakeNode[],
    parentNode: null as FakeNode,
    scrollTop: 0,
    classList: {
      add: (c: string) => { classes.add(c); },
      remove: (c: string) => { classes.delete(c); },
      contains: (c: string) => classes.has(c),
    },
    setAttribute: (name: string, value: string) => { attrs[name] = value; if (name === 'id') node.id = value; },
    getAttribute: (name: string) => (name in attrs ? attrs[name] : null),
    hasAttribute: (name: string) => name in attrs,
    appendChild: (child: FakeNode) => {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = node;
      node.children.push(child);
      return child;
    },
    insertBefore: (child: FakeNode, ref: FakeNode) => {
      if (child.parentNode) child.parentNode.removeChild(child);
      const at = ref ? node.children.indexOf(ref) : -1;
      if (at >= 0) node.children.splice(at, 0, child); else node.children.push(child);
      child.parentNode = node;
      return child;
    },
    removeChild: (child: FakeNode) => {
      const at = node.children.indexOf(child);
      if (at >= 0) node.children.splice(at, 1);
      child.parentNode = null;
      return child;
    },
    replaceChild: (child: FakeNode, old: FakeNode) => {
      const at = node.children.indexOf(old);
      if (child.parentNode) child.parentNode.removeChild(child);
      if (at >= 0) node.children[at] = child; else node.children.push(child);
      child.parentNode = node;
      old.parentNode = null;
      return old;
    },
    remove: () => { node.parentNode?.removeChild(node); },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    closest: (sel: string) => {
      const want = sel.replace(/^\./, '');
      let cur: FakeNode = node;
      while (cur) { if (cur.classList?.contains(want)) return cur; cur = cur.parentNode; }
      return null;
    },
    querySelector: (sel: string) => {
      const attr = sel.replace(/^\[|\]$/g, '');
      const walk = (root: FakeNode): FakeNode => {
        for (const child of root.children) {
          if (child.getAttribute?.(attr) != null) return child;
          const hit = walk(child);
          if (hit) return hit;
        }
        return null;
      };
      return walk(node);
    },
    getBoundingClientRect: () => ({ height: 220, width: 320, top: 0, left: 0, bottom: 220, right: 320 }),
  };
  return node;
}

function createDoc() {
  const doc: any = {
    body: null as FakeNode,
    defaultView: { addEventListener: vi.fn(), removeEventListener: vi.fn(), screen: {} },
    fullscreenElement: null,
    createElement: (tag: string) => createEl(tag),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    getElementById: (id: string) => {
      const walk = (root: FakeNode): FakeNode => {
        for (const child of root.children) {
          if (child.id === id) return child;
          const hit = walk(child);
          if (hit) return hit;
        }
        return null;
      };
      return walk(doc.body);
    },
  };
  doc.body = createEl('body');
  return doc;
}

type Fixture = { doc: any; view: FakeNode; card: FakeNode; btn: FakeNode; main: FakeNode };

function buildFixture(): Fixture {
  const doc = createDoc();
  const panel = createEl('div');
  panel.id = 'aus-panel';
  doc.body.appendChild(panel);
  const main = createEl('div');
  main.id = 'aus-main';
  panel.appendChild(main);
  const view = createEl('div');
  main.appendChild(view);
  const card = createEl('div');
  card.classList.add('aus-chart-card');
  view.appendChild(card);
  const head = createEl('div');
  head.classList.add('aus-chart-card-head');
  card.appendChild(head);
  const btn = createEl('button');
  btn.setAttribute('data-chart-full', 'aus-chart-token');
  head.appendChild(btn);
  const chartEl = createEl('div');
  chartEl.id = 'aus-chart-token';
  card.appendChild(chartEl);
  return { doc, view, card, btn, main };
}

let fixture: Fixture;

beforeEach(() => {
  fixture = buildFixture();
  vi.stubGlobal('window', { parent: { document: fixture.doc }, matchMedia: () => ({ matches: false }), screen: {} });
});

afterEach(() => {
  try { exitChartFullscreen(); } catch {}
  disposeChartFullscreen();
  vi.unstubAllGlobals();
});

describe('图表全屏：搬卡与回位', () => {
  it('进入全屏把整张卡片搬进层里，原位留下等高占位块', () => {
    enterChartFullscreen('aus-chart-token');
    const layer = fixture.doc.getElementById(CHART_FS_LAYER_ID);
    expect(layer).toBeTruthy();
    expect(layer.children).toContain(fixture.card);
    expect(fixture.card.classList.contains(CHART_FS_CARD_CLASS)).toBe(true);
    const holder = fixture.view.children.find((c: FakeNode) => c.getAttribute?.(CHART_FS_PLACEHOLDER_ATTR) === 'aus-chart-token');
    expect(holder).toBeTruthy();
    expect(holder.style.height).toBe('220px');
    expect(fixture.view.children).not.toContain(fixture.card);
    expect(layer.style.display).toBe('flex');
    expect(isChartFullscreen()).toBe(true);
  });

  it('按钮在全屏里切成「退出全屏」并换图标，退出后还原', () => {
    fixture.btn.setAttribute('title', '全屏展示');
    enterChartFullscreen('aus-chart-token');
    expect(fixture.btn.getAttribute('title')).toBe('退出全屏');
    expect(fixture.btn.getAttribute('data-chart-full-state')).toBe('open');
    exitChartFullscreen();
    expect(fixture.btn.getAttribute('title')).toBe('全屏展示');
    expect(fixture.btn.getAttribute('data-chart-full-state')).toBe('closed');
    expect(isChartFullscreen()).toBe(false);
  });

  it('退出后卡片回到占位块原来的位置，占位块消失、层隐藏', () => {
    const index = fixture.view.children.indexOf(fixture.card);
    enterChartFullscreen('aus-chart-token');
    exitChartFullscreen();
    expect(fixture.view.children.indexOf(fixture.card)).toBe(index);
    expect(fixture.view.children.some((c: FakeNode) => c.getAttribute?.(CHART_FS_PLACEHOLDER_ATTR) != null)).toBe(false);
    const layer = fixture.doc.getElementById(CHART_FS_LAYER_ID);
    expect(layer.style.display).toBe('none');
    expect(fixture.card.classList.contains(CHART_FS_CARD_CLASS)).toBe(false);
  });

  it('重复进入同一张图不会叠出第二个占位块', () => {
    enterChartFullscreen('aus-chart-token');
    enterChartFullscreen('aus-chart-token');
    const holders = fixture.view.children.filter((c: FakeNode) => c.getAttribute?.(CHART_FS_PLACEHOLDER_ATTR) != null);
    expect(holders).toHaveLength(1);
  });

  it('找不到卡片时静默不动（绝不抛出、也不留空层）', () => {
    enterChartFullscreen('aus-chart-none');
    expect(isChartFullscreen()).toBe(false);
    expect(fixture.doc.getElementById(CHART_FS_LAYER_ID)).toBeFalsy();
  });

  it('进入与退出都会调用该图注册的重画函数（尺寸变了必须重算轴密度）', () => {
    const painter = vi.fn();
    registerChartFullscreenPainter('aus-chart-token', painter);
    enterChartFullscreen('aus-chart-token');
    expect(painter).toHaveBeenCalledWith('aus-chart-token');
    expect(painter).toHaveBeenCalledTimes(1);
    exitChartFullscreen();
    expect(painter).toHaveBeenCalledTimes(2);
  });

  it('进入全屏会监听 Esc 与 fullscreenchange，退出后摘掉', () => {
    enterChartFullscreen('aus-chart-token');
    const added = fixture.doc.addEventListener.mock.calls.map((call: any[]) => call[0]);
    expect(added).toContain('keydown');
    expect(added).toContain('fullscreenchange');
    exitChartFullscreen();
    const removed = fixture.doc.removeEventListener.mock.calls.map((call: any[]) => call[0]);
    expect(removed).toContain('keydown');
    expect(removed).toContain('fullscreenchange');
  });
});

describe('图表全屏：按钮目标解析', () => {
  it('从按钮属性取目标图表 id，缺失或空串一律返回空（不拿空 id 去开层）', () => {
    expect(chartFullscreenTargetId({ getAttribute: () => 'aus-chart-pie' })).toBe('aus-chart-pie');
    expect(chartFullscreenTargetId({ getAttribute: () => '  ' })).toBe('');
    expect(chartFullscreenTargetId({ getAttribute: () => null })).toBe('');
    expect(chartFullscreenTargetId(null)).toBe('');
    expect(chartFullscreenTargetId({ getAttribute: () => { throw new Error('boom'); } })).toBe('');
  });
});

function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

describe('图表全屏：接线与降级守护', () => {
  const panelCode = stripComments(panelSrc);
  const fsCode = stripComments(fullscreenSrc);

  it('切页 / 关面板 / 卸载都会退出或清理全屏，避免遮罩留在别的页面上', () => {
    const switchBody = panelCode.slice(panelCode.indexOf('function switchView('), panelCode.indexOf('function switchView(') + 400);
    expect(switchBody).toContain('exitChartFullscreen()');
    const closeBody = panelCode.slice(panelCode.indexOf('export function closePanel('), panelCode.indexOf('export function closePanel(') + 400);
    expect(closeBody).toContain('exitChartFullscreen()');
    const resetBody = panelCode.slice(panelCode.indexOf('export function resetPanelState('), panelCode.indexOf('export function resetPanelState(') + 300);
    expect(resetBody).toContain('disposeChartFullscreen()');
  });

  it('全屏层挂在 #aus-panel 直属子级（不能进带 container-type 的 #aus-panel-body）', () => {
    expect(fsCode).toContain("doc.getElementById('aus-panel')");
    expect(fsCode).not.toContain('aus-panel-body');
  });

  it('原生全屏与横屏锁定都允许失败：调用处必须有 try/catch，Promise 失败要有 catch 兜底', () => {
    expect(fsCode).toContain('requestFullscreen');
    expect(fsCode).toContain("orientation.lock('landscape')");
    // 每个 API 调用的返回值都接 .catch，且整段包在 try/catch 里（iOS Safari / WebView 会直接抛）
    const lockBlock = fsCode.slice(fsCode.indexOf('function lockLandscapeIfMobile'), fsCode.indexOf('function unlockOrientation'));
    expect(lockBlock).toContain('try {');
    expect(lockBlock).toContain('typeof ret.catch');
    const nativeBlock = fsCode.slice(fsCode.indexOf('function requestNativeFullscreen'), fsCode.indexOf('function exitNativeFullscreen'));
    expect(nativeBlock).toContain('try {');
    expect(nativeBlock).toContain('typeof ret.catch');
  });

  it('卡片骨架给每张图都带全屏按钮（chart-picker 是唯一来源，九张卡自动都有）', () => {
    expect(pickerSrc).toContain('class="aus-chart-expand"');
    expect(pickerSrc).toContain('CHART_FS_BUTTON_ATTR');
    expect(pickerSrc).toContain('expandable');
  });
});