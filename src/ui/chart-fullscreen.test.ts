import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHART_FS_CARD_CLASS,
  CHART_FS_LAYER_ID,
  CHART_FS_PLACEHOLDER_ATTR,
  CHART_FS_ROTATE_CLASS,
  chartFullscreenTargetId,
  disposeChartFullscreen,
  enterChartFullscreen,
  exitChartFullscreen,
  isChartFullscreen,
  registerChartFullscreenPainter,
} from './chart-fullscreen';
import { resetMobileDeviceHint, setMobileDeviceHint } from '../utils/device';
import panelSrc from './panel.ts?raw';
import fullscreenSrc from './chart-fullscreen.ts?raw';
import pickerSrc from './chart-picker.ts?raw';
import cssSrc from '../../style.css?raw';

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
    requestFullscreen: vi.fn(),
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

type Fixture = { doc: any; panel: FakeNode; view: FakeNode; card: FakeNode; btn: FakeNode; main: FakeNode };

function buildFixture(): Fixture {
  const doc = createDoc();
  const panel = createEl('div');
  panel.id = 'aus-panel';
  // 默认按手机竖握给尺寸：390×800（转屏用例会自己改这两个值）
  panel.clientWidth = 390;
  panel.clientHeight = 800;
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
  return { doc, panel, view, card, btn, main };
}

let fixture: Fixture;

beforeEach(() => {
  fixture = buildFixture();
  vi.stubGlobal('window', { parent: { document: fixture.doc }, matchMedia: () => ({ matches: false }), screen: {} });
});

afterEach(() => {
  try { exitChartFullscreen(); } catch {}
  disposeChartFullscreen();
  resetMobileDeviceHint();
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

function fireViewportChange(doc: any, name: 'resize' | 'orientationchange'): void {
  const call = doc.defaultView.addEventListener.mock.calls.find((c: any[]) => c[0] === name);
  if (call) (call[1] as () => void)();
}

/**
 * 手机竖握时全屏层要自己转 90°（iPhone Safari / 部分 WebView 根本不支持横屏锁，等系统等于点了没反应）。
 * 这里断言的是「转 / 不转的判定」与「尺寸真的互换了」——样式表只负责 transform，宽高必须由 JS 写。
 */
describe('图表全屏：移动端竖握强制横屏', () => {
  const layerOf = () => fixture.doc.getElementById(CHART_FS_LAYER_ID);

  it('移动端竖握时把层宽高互换并打上旋转标记，且不请求原生全屏', () => {
    setMobileDeviceHint(true);
    enterChartFullscreen('aus-chart-token');
    const layer = layerOf();
    expect(layer.classList.contains(CHART_FS_ROTATE_CLASS)).toBe(true);
    expect(layer.style.width).toBe('800px');
    expect(layer.style.height).toBe('390px');
    // 全屏元素的 100% 尺寸会和互换后的宽高打架，所以旋转形态下必须放弃原生全屏
    expect(layer.requestFullscreen).not.toHaveBeenCalled();
  });

  it('已经横握（视口本身是横的）时不转，铺满并请求原生全屏', () => {
    setMobileDeviceHint(true);
    fixture.panel.clientWidth = 800;
    fixture.panel.clientHeight = 390;
    enterChartFullscreen('aus-chart-token');
    const layer = layerOf();
    expect(layer.classList.contains(CHART_FS_ROTATE_CLASS)).toBe(false);
    expect(layer.style.width).toBe('');
    expect(layer.requestFullscreen).toHaveBeenCalledTimes(1);
  });

  it('桌面端永远不转：窗口再窄也不是旋转的理由', () => {
    enterChartFullscreen('aus-chart-token');
    const layer = layerOf();
    expect(layer.classList.contains(CHART_FS_ROTATE_CLASS)).toBe(false);
    expect(layer.style.height).toBe('');
    expect(layer.requestFullscreen).toHaveBeenCalledTimes(1);
  });

  it('把手机横过来（视口转横）后自动撤销旋转，图跟着重排', () => {
    setMobileDeviceHint(true);
    enterChartFullscreen('aus-chart-token');
    const layer = layerOf();
    expect(layer.classList.contains(CHART_FS_ROTATE_CLASS)).toBe(true);
    fixture.panel.clientWidth = 800;
    fixture.panel.clientHeight = 390;
    fireViewportChange(fixture.doc, 'resize');
    expect(layer.classList.contains(CHART_FS_ROTATE_CLASS)).toBe(false);
    expect(layer.style.width).toBe('');
    expect(layer.style.height).toBe('');
  });

  it('退出全屏把旋转标记与 inline 尺寸清干净（层回到 inset:0 的默认形态）', () => {
    setMobileDeviceHint(true);
    enterChartFullscreen('aus-chart-token');
    exitChartFullscreen();
    const layer = layerOf();
    expect(layer.classList.contains(CHART_FS_ROTATE_CLASS)).toBe(false);
    expect(layer.style.width).toBe('');
    expect(layer.style.height).toBe('');
    expect(layer.style.display).toBe('none');
  });

  it('面板尺寸拿不到时（还没建好）一律不转，绝不瞎写像素', () => {
    setMobileDeviceHint(true);
    fixture.panel.clientWidth = 0;
    fixture.panel.clientHeight = 0;
    enterChartFullscreen('aus-chart-token');
    expect(layerOf().classList.contains(CHART_FS_ROTATE_CLASS)).toBe(false);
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

  it('原生全屏允许失败：调用处必须有 try/catch，Promise 失败要有 catch 兜底', () => {
    expect(fsCode).toContain('requestFullscreen');
    const nativeBlock = fsCode.slice(fsCode.indexOf('function requestNativeFullscreen'), fsCode.indexOf('function exitNativeFullscreen'));
    expect(nativeBlock).toContain('try {');
    expect(nativeBlock).toContain('typeof ret.catch');
  });

  it('横屏由自己转，不等系统：移动端竖握才转，转着的形态绝不请求原生全屏', () => {
    expect(fsCode).toContain('CHART_FS_ROTATE_CLASS');
    expect(fsCode).toContain('mobileDeviceHint()');
    const enterBody = fsCode.slice(fsCode.indexOf('export function enterChartFullscreen'), fsCode.indexOf('export function exitChartFullscreen'));
    expect(enterBody).toContain('applyOrientation()');
    expect(enterBody).toContain('if (!layer.classList.contains(CHART_FS_ROTATE_CLASS)) requestNativeFullscreen(layer);');
    // 旧路子（等系统锁横屏）已删：iOS Safari / 多数 WebView 上它就是「点了没反应」
    expect(fsCode).not.toContain("orientation.lock('landscape')");
  });

  it('样式表里必须有旋转规则和互换后的下拉高度（别指望 UA 自己转）', () => {
    const css = stripComments(cssSrc);
    expect(css).toContain('#aus-panel #aus-chart-fs.is-landscape');
    expect(css).toContain('rotate(90deg) translateY(-100%)');
    expect(css).toContain('#aus-panel #aus-chart-fs.is-landscape .aus-chart-dropdown');
  });

  it('卡片骨架给每张图都带全屏按钮（chart-picker 是唯一来源，九张卡自动都有）', () => {
    expect(pickerSrc).toContain('class="aus-chart-expand"');
    expect(pickerSrc).toContain('CHART_FS_BUTTON_ATTR');
    expect(pickerSrc).toContain('expandable');
  });
});

describe('图表全屏：退出后的重排', () => {
  it('退出时把横向滚动归零，并在下一帧再重画一次', () => {
    const frames: Array<() => void> = [];
    fixture.doc.defaultView.requestAnimationFrame = (cb: () => void) => { frames.push(cb); return frames.length; };
    const calls: string[] = [];
    registerChartFullscreenPainter('aus-chart-token', (id: string) => { calls.push(id); });
    fixture.main.scrollTop = 321;
    enterChartFullscreen('aus-chart-token');
    expect(calls).toHaveLength(1);
    (fixture.main as any).scrollLeft = 120;
    exitChartFullscreen();
    // 退出当下先画一次；横向滚动要等下一帧重排后才归零
    expect(calls).toHaveLength(2);
    expect((fixture.main as any).scrollLeft).toBe(120);
    frames.forEach((fn) => fn());
    expect(calls).toHaveLength(3);
    expect((fixture.main as any).scrollLeft).toBe(0);
    expect(fixture.main.scrollTop).toBe(321);
  });

  it('视图容器与图表网格的列都用 minmax(0,1fr)：画布再宽也不许顶破容器', () => {
    expect(panelSrc).toContain('max-width:1100px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:16px;');
    expect(panelSrc).toContain('id="aus-extra-charts" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));');
    expect(panelSrc).toContain('id="aus-model-trends" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));');
    expect(cssSrc).toContain('#aus-extra-charts, #aus-model-trends { grid-template-columns: minmax(0, 1fr) !important; }');
  });
});
