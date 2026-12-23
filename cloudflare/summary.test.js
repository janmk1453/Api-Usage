import { describe, it, expect } from 'vitest';
import {
  CACHE_TTL_SECONDS,
  DEFAULT_WINDOW_HOURS,
  MAX_WINDOW_HOURS,
  beijingDayKey,
  beijingHourKey,
  buildBreakdown,
  hoursBetween,
  hourOfDaySeries,
  cumulativeGrowth,
  daysBetween,
  durationBucketIndex,
  durationHistogram,
  envBreakdown,
  estimateRenderMs,
  historyCountCurve,
  HISTORY_COUNT_CURVE_MAX,
  HISTORY_COUNT_CURVE_STEP,
  isDayKey,
  isHourKey,
  mergeTail,
  normalizeHourWindow,
  normalizeWindow,
  numberOrZero,
  offsetDayKey,
  renderSampleCount,
  shiftDay,
  shiftHour,
  sumBy,
  tally,
  tavernHosts,
  tzLabel,
  themeModeLabel,
  widthLabel,
  THEME_MODE_LABELS,
} from './summary.js';

/** 北京时间已是 2026-10-11，UTC 仍是 2026-10-10 */
const NOW = Date.parse('2026-10-10T20:00:00Z');

describe('北京时间日期基准', () => {
  it('按 UTC+8 计算今天，与 UTC 日期不同', () => {
    expect(beijingDayKey(NOW)).toBe('2026-10-11');
    expect(new Date(NOW).toISOString().slice(0, 10)).toBe('2026-10-10');
  });

  it('相对偏移与日期位移跨月正确', () => {
    expect(offsetDayKey(-29, NOW)).toBe('2026-09-12');
    expect(offsetDayKey(0, NOW)).toBe('2026-10-11');
    expect(shiftDay('2026-10-01', -1)).toBe('2026-09-30');
    expect(shiftDay('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('日期键校验与天数差', () => {
    expect(isDayKey('2026-10-11')).toBe(true);
    expect(isDayKey('2026-10-32')).toBe(false);
    expect(isDayKey('2026-10-11T00:00:00Z')).toBe(false);
    expect(daysBetween('2026-09-12', '2026-10-11')).toBe(29);
  });
});

describe('北京时间小时基准', () => {
  it('按 UTC+8 计算小时键，与 UTC 小时不同', () => {
    expect(beijingHourKey(NOW)).toBe('2026-10-11T04');
    expect(new Date(NOW).toISOString().slice(0, 13)).toBe('2026-10-10T20');
  });

  it('小时键校验、平移与差值跨天正确', () => {
    expect(isHourKey('2026-10-11T00')).toBe(true);
    expect(isHourKey('2026-10-11T24')).toBe(false);
    expect(isHourKey('2026-10-11')).toBe(false);
    expect(shiftHour('2026-10-11T23', 1)).toBe('2026-10-12T00');
    expect(shiftHour('2026-10-12T00', -1)).toBe('2026-10-11T23');
    expect(hoursBetween('2026-10-11T00', '2026-10-11T23')).toBe(23);
  });
});

describe('小时粒度窗口归一', () => {
  it('缺省参数回退最近 24 小时', () => {
    expect(normalizeHourWindow(null, null, NOW)).toEqual({ from: '2026-10-10T05', to: '2026-10-11T04', hours: DEFAULT_WINDOW_HOURS });
  });

  it('末小时不晚于当前小时，起止倒置时收成同一小时', () => {
    expect(normalizeHourWindow('2026-10-01T00', '2026-12-31T23', NOW).to).toBe('2026-10-11T04');
    expect(normalizeHourWindow('2026-10-11T03', '2026-10-11T01', NOW)).toEqual({
      from: '2026-10-11T01',
      to: '2026-10-11T01',
      hours: 1,
    });
  });

  it('跨度上限与保留期一致', () => {
    const window = normalizeHourWindow('2000-01-01T00', '2026-10-11T04', NOW);
    expect(window.hours).toBe(MAX_WINDOW_HOURS);
    expect(window.to).toBe('2026-10-11T04');
    expect(window.from).toBe(shiftHour('2026-10-11T04', -(MAX_WINDOW_HOURS - 1)));
  });
});

describe('趋势窗口归一', () => {
  it('缺省参数回退最近 30 天', () => {
    expect(normalizeWindow(null, null, NOW)).toEqual({ from: '2026-09-12', to: '2026-10-11', days: 30 });
  });

  it('末日期不晚于今天，起止倒置时收成同一天', () => {
    expect(normalizeWindow('2026-09-01', '2026-12-31', NOW).to).toBe('2026-10-11');
    expect(normalizeWindow('2026-10-05', '2026-10-01', NOW)).toEqual({
      from: '2026-10-01',
      to: '2026-10-01',
      days: 1,
    });
  });

  it('跨度上限 730 天', () => {
    const window = normalizeWindow('2000-01-01', '2026-10-11', NOW);
    expect(window.days).toBe(730);
    expect(window.to).toBe('2026-10-11');
    expect(window.from).toBe(shiftDay('2026-10-11', -729));
  });

  it('非法日期回退默认窗口', () => {
    expect(normalizeWindow('2026-13-01', 'invalid', NOW).to).toBe('2026-10-11');
  });
});

describe('计数与截断', () => {
  it('空值归入未知并按数量倒序', () => {
    expect(tally(['Chrome', 'Chrome', 'Chrome', '', null, 'Edge'])).toEqual([
      { label: 'Chrome', count: 3 },
      { label: '未知', count: 2 },
      { label: 'Edge', count: 1 },
    ]);
  });

  it('数量相同按标签排序，limit 生效', () => {
    const items = tally(['b', 'a', 'c', 'd'], { limit: 2 });
    expect(items).toHaveLength(2);
    expect(items.map((item) => item.label)).toEqual(['a', 'b']);
    expect(tally(['b', 'a'], { limit: 0 })).toHaveLength(2);
  });

  it('其余合并为「其他」', () => {
    const items = mergeTail([
      { label: 'a', count: 10 },
      { label: 'b', count: 5 },
      { label: 'c', count: 3 },
      { label: 'd', count: 2 },
    ], 2);
    expect(items).toEqual([
      { label: 'a', count: 10 },
      { label: 'b', count: 5 },
      { label: '其他', count: 5, merged: true },
    ]);
    expect(mergeTail([{ label: 'a', count: 1 }], 2)).toHaveLength(1);
  });

  it('求和与数值兜底', () => {
    expect(sumBy([{ n: 1 }, { n: '2' }, { n: null }, {}], 'n')).toBe(3);
    expect(numberOrZero('abc')).toBe(0);
    expect(numberOrZero('12')).toBe(12);
  });
});

describe('使用时长直方图分桶', () => {
  it('边界值归入含上界的桶', () => {
    expect(durationBucketIndex(0)).toBe(0);
    expect(durationBucketIndex(-5)).toBe(0);
    expect(durationBucketIndex(1)).toBe(1);
    expect(durationBucketIndex(60 * 1000)).toBe(1);
    expect(durationBucketIndex(60 * 1000 + 1)).toBe(2);
    expect(durationBucketIndex(1000 * 60 * 60 * 24)).toBe(7);
    expect(durationBucketIndex(1000 * 60 * 60 * 100)).toBe(8);
  });

  it('直方图统计与标签齐全', () => {
    const items = durationHistogram([0, null, 30 * 1000, 61 * 1000, 1000 * 60 * 60 * 40]);
    expect(items).toHaveLength(9);
    expect(items[0]).toEqual({ label: '未记录', count: 2 });
    expect(items[1]).toEqual({ label: '<1 分钟', count: 1 });
    expect(items[2]).toEqual({ label: '<10 分钟', count: 1 });
    expect(items[8]).toEqual({ label: '≥30 小时', count: 1 });
    expect(items.reduce((sum, item) => sum + item.count, 0)).toBe(5);
  });
});

describe('渲染耗时估算', () => {
  it('无样本返回 null', () => {
    expect(estimateRenderMs([0, 0, 0, 0, 0])).toBeNull();
    expect(estimateRenderMs([])).toBeNull();
    expect(renderSampleCount([0, 0, 0, 0, 0])).toBe(0);
  });

  it('按档位代表值加权估算', () => {
    expect(estimateRenderMs([1, 0, 0, 0, 0])).toBe(50);
    expect(estimateRenderMs([1, 1, 0, 0, 0])).toBe(125);
    expect(estimateRenderMs([0, 0, 0, 0, 2])).toBe(3000);
    expect(renderSampleCount([1, 2, 3, 4, 5])).toBe(15);
  });
});

describe('累计用户序列', () => {
  it('按日期升序累加并保留每日新增', () => {
    expect(cumulativeGrowth([
      { day: '2026-10-11', count: 2 },
      { day: 'bad-day', count: 9 },
      { day: '2026-10-09', count: 3 },
      { day: '2026-10-11', count: 1 },
    ])).toEqual([
      { day: '2026-10-09', added: 3, cumulative: 3 },
      { day: '2026-10-11', added: 2, cumulative: 5 },
      { day: '2026-10-11', added: 1, cumulative: 6 },
    ]);
  });

  it('空输入返回空数组', () => {
    expect(cumulativeGrowth(null)).toEqual([]);
  });
});

describe('时段活跃分布（0–24 时）', () => {
  it('补全 24 个小时并计算占比与累计占比', () => {
    const series = hourOfDaySeries([
      { hh: '09', devices: 3, opens: 12 },
      { hh: '10', devices: 6, opens: 30 },
      { hh: '23', devices: 1, opens: 2 },
    ]);
    expect(series).toHaveLength(24);
    expect(series.map((item) => item.hour)).toEqual(Array.from({ length: 24 }, (_, i) => i));
    expect(series[9].devices).toBe(3);
    expect(series[10].opens).toBe(30);
    expect(series[0].devices).toBe(0);
    // 总设备数 10：9 时占 30%，累计到 10 时 = 90%
    expect(series[9].share).toBeCloseTo(0.3, 6);
    expect(series[10].cumulativeShare).toBeCloseTo(0.9, 6);
    expect(series[23].cumulativeShare).toBeCloseTo(1, 6);
  });

  it('缺失/非法时段被忽略，空数据时占比为 0', () => {
    const series = hourOfDaySeries([{ hour: -1, devices: 5 }, { hour: 99, devices: 5 }, { hour: 'x' }, null]);
    expect(series).toHaveLength(24);
    expect(series.every((item) => item.devices === 0 && item.share === 0 && item.cumulativeShare === 0)).toBe(true);
    expect(hourOfDaySeries(undefined)).toHaveLength(24);
  });
});

describe('颜色模式标签', () => {
  it('light / dark / auto 分别映射为浅色 / 深色 / 跟随系统', () => {
    expect(themeModeLabel('light')).toBe('浅色');
    expect(themeModeLabel('dark')).toBe('深色');
    expect(themeModeLabel('auto')).toBe('跟随系统');
    // 旧版本扩展不报该字段（列为 NULL 或空串）时单独记「未上报」，不混入「未知」
    expect(themeModeLabel('')).toBe('未上报');
    expect(themeModeLabel(null)).toBe('未上报');
    expect(themeModeLabel(undefined)).toBe('未上报');
    // 库里的脏值不冒充已知取值
    expect(themeModeLabel('sepia')).toBe('未知');
    expect(Object.keys(THEME_MODE_LABELS).sort()).toEqual(['auto', 'dark', 'light']);
  });
});

describe('环境画像聚合', () => {
  it('输出全部维度并给宽度/时区/开关加标签', () => {
    const env = envBreakdown([
      {
        browser: 'Chrome', browser_major: '141', os: 'Windows', arch: 'x86_64',
        lang: 'zh-CN', width_bucket: 'gt1024', dark: 1, standalone: 0, touch: 0, tz_offset: 8,
        st_version: '1.13.5', tt_version: '2.3.0', theme_mode: 'auto',
      },
      {
        browser: 'Chrome', browser_major: '141', os: 'Windows', arch: 'x86_64',
        lang: 'zh-CN', width_bucket: 'le480', dark: 0, standalone: 0, touch: 0, tz_offset: 8,
        st_version: '1.13.5', tt_version: '2.3.0', theme_mode: 'auto',
      },
      {
        browser: 'Firefox', browser_major: '128', os: 'Android', arch: 'arm64',
        lang: 'ja-JP', width_bucket: 'le480', dark: 0, standalone: 1, touch: 1, tz_offset: 5.5,
        st_version: '1.13.5',
      },
    ]);
    expect(env.browserVersion[0]).toEqual({ label: 'Chrome 141', count: 2 });
    expect(env.browser).toEqual([
      { label: 'Chrome', count: 2 },
      { label: 'Firefox', count: 1 },
    ]);
    expect(env.width).toEqual([
      { label: '≤ 480px', count: 2 },
      { label: '> 1024px', count: 1 },
    ]);
    expect(env.os[0]).toEqual({ label: 'Windows', count: 2 });
    expect(env.lang[0]).toEqual({ label: 'zh-CN', count: 2 });
    expect(env.arch[0]).toEqual({ label: 'x86_64', count: 2 });
    expect(env.dark).toEqual([
      { label: '浅色偏好', count: 2 },
      { label: '深色偏好', count: 1 },
    ]);
    // 颜色模式单独统计：已上报「跟随系统」2 台，未上报该字段的旧版本设备记为「未上报」
    expect(env.themeMode).toEqual([
      { label: '跟随系统', count: 2 },
      { label: '未上报', count: 1 },
    ]);
    expect(env.touch[0]).toEqual({ label: '鼠标 / 精确指针', count: 2 });
    expect(env.standalone[0]).toEqual({ label: '浏览器标签', count: 2 });
    expect(env.tz).toEqual([
      { label: 'UTC+8', count: 2 },
      { label: 'UTC+5.5', count: 1 },
    ]);
    expect(env.stVersion).toEqual([{ label: '1.13.5', count: 3 }]);
    // TauriTavern 版本只统计真正上报过的设备，未上报的（上游 SillyTavern）不计入「未知」
    expect(env.ttVersion).toEqual([{ label: '2.3.0', count: 2 }]);
  });

  it('历史记录条数按设备最新值分段分组（1–499 每 10 条，500–999 每 50 条）', () => {
    const items = historyCountCurve([1, 9, 10, 19, 20, 499, 500, 549, 550, 999, 1000, 1638]);
    expect(items.length).toBe(61);
    expect(items[0]).toEqual({ from: 1, to: 9, label: '1–9 条', count: 2 });
    expect(items[1]).toEqual({ from: 10, to: 19, label: '10–19 条', count: 2 });
    expect(items[2]).toEqual({ from: 20, to: 29, label: '20–29 条', count: 1 });
    // 1–499 段末组
    expect(items[49]).toEqual({ from: 490, to: 499, label: '490–499 条', count: 1 });
    // 500–999 段改为每 50 条一组
    expect(items[50]).toEqual({ from: 500, to: 549, label: '500–549 条', count: 2 });
    expect(items[51]).toEqual({ from: 550, to: 599, label: '550–599 条', count: 1 });
    expect(items[59]).toEqual({ from: 950, to: 999, label: '950–999 条', count: 1 });
    // 1000 条以上并入末组
    const last = items[60];
    expect(last).toEqual({ from: 1000, to: null, label: '1000 条以上', count: 2 });
    expect(items.reduce((sum, item) => sum + item.count, 0)).toBe(12);
  });

  it('历史记录条数为 0 的设备不计入曲线（0 条与少量记录是两种状态）', () => {
    const items = historyCountCurve([0, 0, -3, 'bad', 7]);
    expect(items.reduce((sum, item) => sum + item.count, 0)).toBe(1);
    expect(items[0]).toEqual({ from: 1, to: 9, label: '1–9 条', count: 1 });
    // 0 条绝不进任何一组，首组起点必须是 1
    expect(items[0].from).toBe(1);
    expect(items.some((item) => item.from === 0)).toBe(false);
  });

  it('历史记录条数分桶固定返回完整分组序列（空组为 0）', () => {
    const items = historyCountCurve([]);
    expect(items).toHaveLength(61);
    expect(items.every((item) => item.count === 0)).toBe(true);
    expect(items[0].label).toBe('1–9 条');
    expect(items[items.length - 1].label).toBe('1000 条以上');
  });

  it('标签格式化', () => {
    expect(tzLabel(-3.5)).toBe('UTC-3.5');
    expect(tzLabel(0)).toBe('UTC+0');
    expect(widthLabel('761-1024')).toBe('761–1024px');
    expect(widthLabel('other')).toBe('other');
  });

  it('缓存时长常量为 10 分钟', () => {
    expect(CACHE_TTL_SECONDS).toBe(600);
  });
});

describe('构建号分布（版本感知）', () => {
  it('按版本号倒序，同版本按构建号数值倒序，跨版本同号构建不合并', () => {
    const rows = [
      { app_version: '3.2.6', app_build: '7' },
      { app_version: '3.1.7', app_build: '7' },
      { app_version: '3.2.10', app_build: '2' },
      { app_version: '3.2.10', app_build: '10' },
      { app_version: '3.2.10', app_build: '9' },
      { app_version: '3.2.9', app_build: '11' },
      { app_version: '3.2.6', app_build: '7' },
    ];
    expect(buildBreakdown(rows)).toEqual([
      { version: '3.2.10', build: '10', count: 1 },
      { version: '3.2.10', build: '9', count: 1 },
      { version: '3.2.10', build: '2', count: 1 },
      { version: '3.2.9', build: '11', count: 1 },
      { version: '3.2.6', build: '7', count: 2 },
      { version: '3.1.7', build: '7', count: 1 },
    ]);
  });

  it('缺构建号的旧设备统一合并为未知并置底，截断已知项也不会丢掉未知', () => {
    const rows = [
      { app_version: '3.2.6', app_build: '9' },
      { app_version: '3.2.5', app_build: '8' },
      { app_version: '3.2.4', app_build: '7' },
      { app_version: '3.2.3', app_build: null },
      { app_version: '3.2.2', app_build: '' },
      { app_version: '3.2.1', app_build: '  ' },
      { app_version: '3.2.0', app_build: '未知' },
      { app_version: '3.1.9', app_build: 'unknown' },
    ];
    const all = buildBreakdown(rows);
    expect(all.slice(0, 3).map((x) => x.build)).toEqual(['9', '8', '7']);
    expect(all[all.length - 1]).toEqual({ version: '', build: '', count: 5 });
    expect(buildBreakdown(rows, { limit: 2 })).toEqual([
      { version: '3.2.6', build: '9', count: 1 },
      { version: '3.2.5', build: '8', count: 1 },
      { version: '', build: '', count: 5 },
    ]);
    expect(buildBreakdown([])).toEqual([]);
  });
});

describe('酒馆宿主 TT / ST 分布', () => {
  it('tt_version 非空归为 TT，其余归为 ST；空值与空白不算 TT', () => {
    const items = tavernHosts([
      { tt_version: '2.4.0' },
      { tt_version: ' 2.3.1 ' },
      { tt_version: null },
      { tt_version: '' },
      { tt_version: '   ' },
      {},
    ]);
    expect(items).toEqual([
      { label: 'TT 酒馆', count: 2 },
      { label: 'ST 酒馆', count: 4 },
    ]);
    expect(items.reduce((sum, item) => sum + item.count, 0)).toBe(6);
  });

  it('空数据返回零计数，不报错', () => {
    expect(tavernHosts([])).toEqual([
      { label: 'TT 酒馆', count: 0 },
      { label: 'ST 酒馆', count: 0 },
    ]);
  });
});
