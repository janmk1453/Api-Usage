import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  BUILD_ID,
  PLACEHOLDER_BOOT,
  PLACEHOLDER_BUILD,
  renderDashboard,
  serializeBoot,
} from './boot.js';

const html = readFileSync(new URL('./dashboard.html', import.meta.url), 'utf8');

describe('看板模板结构', () => {
  it('首屏数据占位符唯一，构建标识占位符只出现在 meta 与页脚', () => {
    expect(html.split(PLACEHOLDER_BOOT).length - 1).toBe(1);
    expect(html.split(PLACEHOLDER_BUILD).length - 1).toBe(2);
  });

  it('三段内联脚本（主题恢复 / 首屏数据 / 主脚本）成对闭合', () => {
    expect((html.match(/<script/g) || []).length).toBe(3);
    expect((html.match(/<\/script>/g) || []).length).toBe(3);
  });

  it('零依赖：不加载任何外部脚本、样式或字体', () => {
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<link[^>]+href="https?:/i);
    const urls = (html.match(/https?:\/\/[^\s"'<>]+/g) || [])
      .filter((u) => !u.startsWith('http://www.w3.org/'));
    expect(urls).toEqual([]);
  });

  it('不再引用 ECharts 或任何图表库', () => {
    expect(html.toLowerCase()).not.toContain('echarts');
    expect(html).not.toContain('getInstanceByDom');
  });

  it('六个视图的导航入口齐全', () => {
    const views = ['overview', 'trends', 'audience', 'performance', 'explore', 'feedback'];
    views.forEach((view) => {
      expect(html).toContain('data-nav="' + view + '"');
      expect(html).toContain('#/' + view);
    });
    expect(html).toContain('<main id="main"');
  });

  it('主题、响应式与可访问性骨架在位', () => {
    expect(html).toContain('data-theme="light"');
    expect(html).toContain('prefers-reduced-motion');
    expect(html).toContain('prefers-color-scheme');
    expect(html).toContain('aria-label="主导航"');
    expect(html).toContain('tabindex="-1"');
  });

  it('首屏数据与启动入口都指向全局 TEL 命名空间', () => {
    expect(html).toContain('window.__TEL_BOOT__ = ' + PLACEHOLDER_BOOT);
    expect(html).toContain('const TEL = (window.TEL = window.TEL || {});');
    expect(html).toContain('TEL.bootShell');
    expect(html).toContain('TEL.ui.route.render');
    expect(html).toContain('TEL.api.reload');
  });

  it('坐标轴留白按刻度标签实测宽度收窄，窄屏不再白占一截', () => {
    expect(html).toContain('function labelWidth(str, fontSize)');
    expect(html).toContain('yMaxLabel * 1.06 + 9');
    expect(html).toContain('Math.round(Math.min(46, Math.max(18,');
    expect(html).not.toContain('const padL = width < 480 ? 38 : 46;');
  });

  it('触屏拖动不交给浏览器抢：容器自管手势，横滑读数、竖滑滚页、轻点读数', () => {
    // SVG 子元素上的 touch-action 在 Chrome 不生效，必须挂在 HTML 容器上
    expect(html).toContain("host.style.touchAction = 'none';");
    expect(html).not.toContain('.chart-host .c-hit { touch-action: pan-y; }');
    expect(html).toContain("if (e.pointerId !== IH.dragId) return;");
    expect(html).toContain("IH.mode = dx >= dy ? 'scrub' : 'scroll';");
    expect(html).toContain('scroller().scrollTop -= step;');
    expect(html).toContain('fling(IH.velocity);');
    expect(html).toContain('setPointerCapture(e.pointerId)');
    expect(html).toContain('IH.hideTimer = setTimeout(() => live().hide(), 2400);');
    expect(html).toContain("touch ? { touch: true } : null");
  });

  it('图表监听每个容器只绑一次，重绘只换委托，避免监听叠加把滚动放大 N 倍', () => {
    expect(html).toContain('const IH = host._ih || (host._ih = {');
    expect(html).toContain('IH.api = { showAt, hide, indexFromEvent };');
    expect(html).toContain('if (!host._ihBound) {');
    expect(html).toContain('host._ihBound = true;');
    // 一次重绘只允许出现一套 addEventListener 绑定
    expect((html.match(/host\.addEventListener\('pointermove'/g) || []).length).toBe(1);
    expect((html.match(/host\.addEventListener\('pointerdown'/g) || []).length).toBe(1);
  });

  it('时间范围提供「全部数据」，从首个上报日到今天', () => {
    expect(html).toContain("function allRange() { return { preset: 'all', from: START, to: END }; }");
    expect(html).toContain("if (range.preset === 'all') return '全部数据';");
    expect(html).toContain("['all', '全部', '自 ' + TEL.core.START + ' 起'],");
    expect(html).toContain("setRange(key === 'all' ? TEL.core.allRange() : TEL.core.presetRange(parseInt(key, 10)));");
    expect(html).toContain("if (r === 'all') STATE.range = TEL.core.allRange();");
    expect(html).toContain('.preset.wide { grid-column: 1 / -1; }');
    expect(html).toContain("label: '全部数据', hint: '筛选'");
  });

  it('版本分布列表永远给最新版留一席，避免刚发布时被挤出九行之外', () => {
    // 刚发布的版本设备数很少，只按用量取前 9 会让「最新版覆盖 0.6%」的脚注与列表自相矛盾
    expect(html).toContain("const topUsed = versions.filter((v) => v.label !== '未知').slice(0, 9);");
    expect(html).toContain('if (latest && !topUsed.some((v) => v.label === latest.label)) {');
    expect(html).toContain('topUsed.pop();');
    expect(html).toContain('topUsed.push(latest);');
    expect(html).toContain("tag: latest && v.label === latest.label ? '最新' : '',");
    expect(html).toContain('.rank-label em.is-latest { color: var(--accent); font-weight: 600; }');
    expect(html).toContain("(item.tag ? '<em' + (item.tagClass ? ' class=\"' + item.tagClass + '\"' : '') + '>'");
  });

  it('版本耗时分布图按版本号降序排布', () => {
    expect(html).toContain('const rows = w.rows.slice().sort((a, b) => S.byVersionDesc({ label: a.version }, { label: b.version }));');
  });

  it('构建号分布按版本号倒序、同版本内按构建号数值倒序展示', () => {
    expect(html).toContain("versionBuilds: (Array.isArray(summary.versionBuilds) ? summary.versionBuilds : [])");
    expect(html).toContain('const buildAll = TEL.data.versionBuilds || [];');
    expect(html).toContain('const buildKnown = S.sortBuildGroups(buildAll.filter((x) => x.build));');
    expect(html).toContain('return buildNumber(b && b.build) - buildNumber(a && a.build);');
    expect(html).toContain("const version = S.versionLabel(x.version);");
    expect(html).toContain("label: (version === '未知' ? '版本未知' : version) + ' · ' + S.buildLabel(x.build),");
    expect(html).toContain('if (buildUnknownCount > 0) buildItems.push({');
    expect(html).toContain("+ S.head('构建号分布', '按版本号从高到低 · 共 ' + C.fmtInt(buildTotal) + ' 台')");
  });

  it('用户页提供 TT / ST 酒馆用户占比环形图，并披露判定口径', () => {
    expect(html).toContain('tavernHosts: (Array.isArray(summary.tavernHosts) ? summary.tavernHosts : [])');
    expect(html).toContain('function hostShareCard()');
    expect(html).toContain("donutBlock('tavernHosts', 'TT / ST 酒馆用户占比', 0, HOST_COLORS, { height: 184, showCounts: true })");
    expect(html).toContain("[['tavernHosts', 0], ['os', 0], ['arch', 2], ['dark', 4], ['themeMode', 5]]");
    expect(html).toContain('TT：最近一次上报带有 TauriTavern 版本号；ST：其余设备。每台设备只计一次。');
    expect(html).toContain('return hostShareCard()');
    // 图例为 TT / ST 显示台数和占比，避免只看到百分比无法核对样本量
    expect(html).toContain("(o.showCounts ? C.fmtInt(x.value) + ' 台 · ' : '')");
  });

  it('窄屏把「今日」卡排到累计卡之前', () => {
    expect(html).toContain('<div class="stack ov-stack">');
    expect(html).toContain('.ov-stack > .split { display: contents; }');
    expect(html).toContain('.ov-stack > .lifetime { order: 4; }');
    expect(html).toContain('.ov-stack > .split > .today-card { order: 3; }');
    expect(html).toContain('.ov-stack > .split > .chart-card { order: 5; }');
  });

  it('今日卡可在今日 / 昨日之间切换：昨日取日表同口径，环比对比前一天', () => {
    // 切换器、日快照与绑定都在同一张卡内，不牵动概览其它图表
    expect(html).toContain("S.seg('ovDay', [['today', '今日'], ['yesterday', '昨日']], mode)");
    expect(html).toContain('function daySnapshot(offset) {');
    expect(html).toContain('function dayCardView() {');
    expect(html).toContain("const cur = C.daySnapshot(back);");
    expect(html).toContain("const prev = C.daySnapshot(back + 1);");
    expect(html).toContain("const rows = TEL.data.hourly.filter((r) => r.day === cur.date);");
    expect(html).toContain("state.dayView = next;");
    expect(html).toContain("day: state.dayView,");
  });
  it('概览活跃趋势的指标能切回「新增」，且与趋势页的多指标选择互不干扰', () => {
    // 概览卡自己的单指标白名单，包含 newUsers（默认不再是趋势页残留的指标）
    expect(html).toContain("const OV_METRICS = ['users', 'newUsers', 'opens', 'duration', 'runtime'];");
    expect(html).toContain('if (OV_METRICS.indexOf(state.chart.ov) < 0) state.chart.ov = \'users\';');
    // 切换器四个选项齐全，点击只写 ov，不动 chart.metrics
    expect(html).toContain("S.seg('ovMetric', [['users', '活跃'], ['newUsers', '新增'], ['opens', '打开'], ['duration', '时长'], ['runtime', '运行']], state.chart.ov)");
    expect(html).toContain('const metric = state.chart.ov;');
    expect(html).toContain("state.chart.ov = btn.getAttribute('data-v');");
    expect(html).not.toContain("state.chart.metrics = [btn.getAttribute('data-v')];");
  });

  it('同时提供「真实使用时长」与「酒馆运行时长」两套口径', () => {
    // 两套指标并存：duration 只算面板打开后的停留，runtime 算酒馆页面运行时长
    expect(html).toContain("hint: '打开面板后的停留时长'");
    expect(html).toContain("key: 'runtime', label: '酒馆运行时长'");
    expect(html).toContain("if (metric === 'runtime') return sum(rows, (r) => r.runMs) / 3600000;");
    // 首屏投影：日表末位（索引 14）与小时表第 6 位（索引 5）为运行时长
    expect(html).toContain('runMs: row ? num(row[14]) : 0,');
    expect(html).toContain('runMs: num(row && row[5]),');
    expect(html).toContain('pageTotal: PAGE_KEYS.reduce((acc, key, i) => acc + num(row && row[6 + i]), 0),');
    // 概览 KPI 与累计卡同时给两套时长
    expect(html).toContain("return ['users', 'opens', 'duration', 'runtime', 'newUsers'].map((key) => {");
    expect(html).toContain('累计酒馆运行');
    expect(html).toContain('.kpi-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }');
    expect(html).toContain('.life-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0; margin-top: 12px; }');
  });

  it('自定义视图的 Top N 可选 5 / 8 / 12 / 20 / 50', () => {
    expect(html).toContain('if ([5, 8, 12, 20, 50].indexOf(Number(state.explore.topN)) < 0) state.explore.topN = 8;');
    expect(html).toContain("S.seg('extopN', [[5, '5'], [8, '8'], [12, '12'], [20, '20'], [50, '50']], state.explore.topN)");
  });

  it('图表是自绘 SVG，没有 canvas 依赖', () => {
    expect(html).not.toContain('<canvas');
    expect(html).toContain('createElementNS');
  });
});

describe('首屏数据注入', () => {
  const boot = {
    generatedAt: '2026-10-31T03:00:00.000Z',
    meta: { dailyFrom: '2026-10-10', dailyTo: '2026-10-31', timezone: 'Asia/Shanghai' },
    daily: [['2026-10-31', 56, 42, 36000000, 150, 1020, 0, 0, 0, 0, 0, 0, 0]],
    render: [{ v: '3.1.7', samples: 659, avgMs: 233 }],
  };

  it('注入 JSON 与构建号，占位符全部被替换', () => {
    const out = renderDashboard(html, boot, BUILD_ID);
    expect(out).not.toContain(PLACEHOLDER_BOOT);
    expect(out).not.toContain(PLACEHOLDER_BUILD);
    expect(out).toContain('"dailyFrom":"2026-10-10"');
    expect(out).toContain('"avgMs":233');
    expect(out).toContain(BUILD_ID);
    expect((out.match(/<\/script>/g) || []).length).toBe(3);
  });

  it('上报数据里的脚本结束标签被转义，不会提前闭合脚本', () => {
    const evil = { note: '</script><script>alert(1)</script>', line: '\u2028\u2029' };
    const out = renderDashboard(html, evil);
    expect(out).not.toContain('</script><script>alert(1)');
    expect(out).toContain('\\u003c/script\\u003e');
    expect((out.match(/<\/script>/g) || []).length).toBe(3);
    expect(serializeBoot(evil)).not.toMatch(/[\u2028\u2029]/);
  });

  it('占位符缺失时直接抛错，避免部署出空看板', () => {
    expect(() => renderDashboard('<html></html>', boot)).toThrow(/占位符/);
  });

  it('空数据也能注入（冷启动返回全零结构）', () => {
    const out = renderDashboard(html, null);
    expect(out).toContain('window.__TEL_BOOT__ = null;');
    expect(out).toContain(BUILD_ID);
  });
});
