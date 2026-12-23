import { describe, it, expect } from 'vitest';
import worker from './worker.js';
import { BUILD_ID, PLACEHOLDER_BOOT, PLACEHOLDER_BUILD } from './boot.js';
import { beijingDayKey, beijingHourKey, offsetDayKey, shiftHour } from './summary.js';

const TOKEN = 'test-token';
const MIN = 60 * 1000;
const TODAY = beijingDayKey();
const YESTERDAY = offsetDayKey(-1);

function authHeaders() {
  return { Authorization: 'Basic ' + btoa('user:' + TOKEN) };
}

/** 按 SQL 特征返回预置结果，避免测试里依赖真实 SQLite 引擎 */
function createDb(fixtures, options) {
  const opts = options || {};
  const calls = [];
  return {
    calls,
    prepare(sql) {
      const stmt = {
        sql,
        params: [],
        bind(...params) {
          stmt.params = params;
          return stmt;
        },
        async all() {
          calls.push({ sql, params: stmt.params });
          // 模拟 D1 查询整体失败：看板应回退到可读错误页
          if (opts.failDevices) throw new Error('D1_ERROR: unavailable');
          // 模拟既有库尚未执行 migrate-theme-mode.sql：读取 theme_mode 的查询整体失败
          if (opts.failThemeSelect && sql.includes('theme_mode')) throw new Error('no such column: theme_mode');
          if (opts.failTtSelect && sql.includes('tt_version')) throw new Error('no such column: tt_version');
          if (sql.includes('substr(hour, 12, 2)')) return { results: fixtures.hourOfDay };
          if (sql.includes('strftime')) return { results: fixtures.growthHourly };
          if (sql.includes('first_seen <')) return { results: fixtures.growthBaseline };
          if (sql.includes('GROUP BY hour')) return { results: fixtures.hourly };
          if (sql.includes('GROUP BY day')) return { results: fixtures.daily };
          if (sql.includes('GROUP BY app_version')) return { results: fixtures.render };
          if (sql.includes('FROM device_daily')) return { results: fixtures.today };
          if (opts.failThemeSelect || opts.failTtSelect) {
            // 列不存在时查询结果里自然不会有该字段
            return {
              results: fixtures.devices.map((row) => {
                const copy = Object.assign({}, row);
                if (opts.failThemeSelect) delete copy.theme_mode;
                if (opts.failTtSelect) delete copy.tt_version;
                return copy;
              }),
            };
          }
          return { results: fixtures.devices };
        },
        async run() {
          calls.push({ sql, params: stmt.params });
          return {};
        },
      };
      return stmt;
    },
    async batch(stmts) {
      calls.push({
        batch: stmts.length,
        sqls: stmts.map((stmt) => stmt.sql),
        params: stmts.map((stmt) => stmt.params),
      });
      // 模拟既有库尚未执行 migrate-app-build.sql：含 app_build 列的语句整体失败
      if (opts.failBuildColumn && stmts[0] && String(stmts[0].sql).includes('app_build')) {
        throw new Error('no such column: app_build');
      }
      // 模拟既有库尚未执行 migrate-hourly.sql：带小时表的三条事务整体失败
      if (opts.failTripleBatch && stmts.length === 3) throw new Error('no such table: device_hourly');
      // 模拟既有库尚未执行 migrate-tt-version.sql：含 tt_version 列的语句整体失败
      if (opts.failTtColumn && stmts[0] && String(stmts[0].sql).includes('tt_version')) {
        throw new Error('no such column: tt_version');
      }
      // 模拟既有库尚未执行 migrate-st-version.sql：含 st_version 列的语句整体失败
      if (opts.failStvColumn && stmts[0] && String(stmts[0].sql).includes('st_version')) {
        throw new Error('no such column: st_version');
      }
      // 模拟既有库尚未执行 migrate-theme-mode.sql：含 theme_mode 列的语句整体失败
      if (opts.failThemeColumn && stmts[0] && String(stmts[0].sql).includes('theme_mode')) {
        throw new Error('no such column: theme_mode');
      }
      return stmts.map(() => ({ success: true }));
    },
  };
}

function deviceRow(overrides) {
  const base = {
    app_version: '3.1.2', app_build: '10',
    browser: 'Chrome', browser_major: '141', os: 'Windows', arch: 'x86_64',
    lang: 'zh-CN', width_bucket: 'gt1024', dark: 0, standalone: 0, touch: 0,
    tz_offset: 8, first_day: YESTERDAY, first_seen: 1000, st_version: '1.13.5', tt_version: null, theme_mode: 'auto',
    history_count: 128, telemetry_off: 0,
    opens_total: 5, dur_ms_total: 8 * MIN,
  };
  for (const key of ['overview', 'stats', 'history', 'forecast', 'wallet', 'settings', 'help', 'about']) {
    base['p_' + key + '_total'] = 0;
  }
  base.p_overview_total = 5;
  base.p_stats_total = 1;
  return Object.assign(base, overrides || {});
}

const DEVICES = [
  deviceRow({}),
  deviceRow({
    app_version: '3.1.1', app_build: '9',
    browser: 'Firefox', browser_major: '128', os: 'Android', arch: 'arm64',
    lang: 'ja-JP', width_bucket: 'le480', dark: 1, standalone: 1, touch: 1,
    tz_offset: 9, first_day: TODAY, first_seen: 2000, theme_mode: 'light', tt_version: '2.3.0',
    history_count: 5, telemetry_off: 1,
    opens_total: 1, dur_ms_total: 1 * MIN,
    p_overview_total: 0, p_stats_total: 0, p_wallet_total: 4,
  }),
];

const DAILY = [
  {
    day: YESTERDAY, devices: 1, opens: 3, dur_ms: 5 * MIN, sessions: 1,
    p_overview: 3, p_stats: 1, p_history: 0, p_forecast: 0, p_wallet: 0,
    p_settings: 0, p_help: 0, p_about: 0,
  },
  {
    day: TODAY, devices: 2, opens: 3, dur_ms: 4 * MIN, sessions: 2,
    p_overview: 2, p_stats: 0, p_history: 0, p_forecast: 0, p_wallet: 4,
    p_settings: 0, p_help: 0, p_about: 0,
  },
];

const RENDER = [
  {
    version: '3.1.1', device_days: 1, samples: 1,
    r0: 1, r1: 0, r2: 0, r3: 0, r4: 0,
  },
  {
    version: '3.1.2', device_days: 2, samples: 3,
    r0: 0, r1: 2, r2: 0, r3: 0, r4: 1,
  },
];

const PREV_HOUR = shiftHour(beijingHourKey(), -1);
const NOW_HOUR = beijingHourKey();

const HOURLY = [
  {
    hour: PREV_HOUR, devices: 1, opens: 2, dur_ms: 2 * MIN, sessions: 1,
    p_overview: 2, p_stats: 0, p_history: 0, p_forecast: 0, p_wallet: 0,
    p_settings: 0, p_help: 0, p_about: 0,
  },
  {
    hour: NOW_HOUR, devices: 2, opens: 3, dur_ms: 3 * MIN, sessions: 2,
    p_overview: 1, p_stats: 1, p_history: 0, p_forecast: 0, p_wallet: 4,
    p_settings: 0, p_help: 0, p_about: 0,
  },
];

const GROWTH_HOURLY = [{ hour: NOW_HOUR, added: 1 }];

/** 时段活跃分布：SQL 已按小时分组，这里给两段有数据的时段 */
const HOUR_OF_DAY = [
  { hh: '09', devices: 3, opens: 12 },
  { hh: '21', devices: 5, opens: 20 },
];

function makeEnv(fixtures = {}, options = {}) {
  const db = createDb({
    devices: DEVICES,
    daily: DAILY,
    today: [{ devices: 2, opens: 3, dur_ms: 4 * MIN }],
    render: RENDER,
    hourly: HOURLY,
    hourOfDay: HOUR_OF_DAY,
    growthHourly: GROWTH_HOURLY,
    growthBaseline: [{ total: 5 }],
    ...fixtures,
  }, options);
  return { env: { DB: db, DASHBOARD_TOKEN: TOKEN }, db };
}

function get(path, env) {
  return worker.fetch(new Request('https://stat.example.com' + path, { headers: authHeaders() }), env, {
    waitUntil() {},
  });
}

describe('鉴权与健康检查', () => {
  it('缺少口令返回 401', async () => {
    const { env } = makeEnv();
    const res = await worker.fetch(new Request('https://stat.example.com/api/summary'), env, { waitUntil() {} });
    expect(res.status).toBe(401);
  });

  it('/health 无需口令', async () => {
    const { env } = makeEnv();
    const res = await worker.fetch(new Request('https://stat.example.com/health'), env, { waitUntil() {} });
    expect(res.status).toBe(200);
  });

  it('/dashboard 首屏直接吐出内联数据的完整看板', async () => {
    const { env } = makeEnv();
    const res = await get('/dashboard', env);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/html');
    expect(res.headers.get('X-Cache')).toBe('MISS');
    const html = await res.text();
    // 首屏数据已经内联，模板占位符必须已被替换
    expect(html).toContain('window.__TEL_BOOT__ = {"');
    expect(html).not.toContain(PLACEHOLDER_BOOT);
    expect(html).not.toContain(PLACEHOLDER_BUILD);
    expect(html).toContain(BUILD_ID);
    // 载荷带上了真实聚合结果：日趋势、小时趋势与渲染耗时
    expect(html).toContain('"daily":[');
    expect(html).toContain('"hourly":[');
    expect(html).toContain('"render":[{"version":"3.1.');
    // 单文件零依赖：既没有外部图表库，也没有第三方 CDN
    expect(html).not.toContain('echarts');
    expect(html).toContain('data-nav="performance"');
  });

  it('/dashboard?force=1 绕过缓存并标为 BYPASS', async () => {
    const { env } = makeEnv();
    const res = await get('/dashboard?force=1', env);
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Cache')).toBe('BYPASS');
  });

  it('/ 根路径同样返回看板', async () => {
    const { env } = makeEnv();
    const res = await get('/', env);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('window.__TEL_BOOT__ = {');
  });

  it('/dashboard 查询失败时返回可读的错误页而不是 500 空壳', async () => {
    const { env } = makeEnv({}, { failDevices: true });
    const res = await get('/dashboard', env);
    expect(res.status).toBe(500);
    expect(await res.text()).toContain('看板数据加载失败');
  });

  it('/vendor/echarts.js 已下线（自绘 SVG 后不再提供图表库）', async () => {
    const { env } = makeEnv();
    const res = await get('/vendor/echarts.js', env);
    expect(res.status).toBe(404);
  });
});

/** 旧版本扩展的上报体：字段与 v1 契约一致，且没有新增的 ts 字段 */
function legacyBody(extra = {}) {
  return JSON.stringify({
    v: 1,
    id: '0123456789abcdef0123456789abcdef',
    seq: 7,
    day: TODAY,
    tz: 8,
    app: '3.1.2',
    env: {
      b: 'Chrome', bv: '141', os: 'Windows', arch: 'x86_64', lang: 'zh-CN',
      w: 'gt1024', dark: false, standalone: false, touch: false,
    },
    s: {
      opens: 2,
      dur_ms: 60000,
      pages: { overview: 2, stats: 0, history: 0, forecast: 0, wallet: 0, settings: 0, help: 0, about: 0 },
      render: [1, 0, 0, 0, 0],
    },
    daily: true,
    ...extra,
  });
}

describe('/collect 写入契约保持不变', () => {
  it('合法上报返回 204 且分别写入设备、日与小时数据', async () => {
    const { env, db } = makeEnv();
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody({
        ts: Date.now() - 61000,
        env: {
          b: 'Chrome', bv: '141', os: 'Windows', arch: 'x86_64', lang: 'zh-CN',
          w: 'gt1024', dark: false, standalone: false, touch: false, stv: '1.13.5',
        },
      }),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    const batch = db.calls.find((call) => call.batch);
    expect(batch.batch).toBe(3);
    expect(batch.sqls[0]).toContain('INSERT INTO device');
    expect(batch.sqls[1]).toContain('INSERT INTO device_daily');
    expect(batch.sqls[2]).toContain('INSERT INTO device_hourly');
    // 设备语句末位依次为 st_version / tt_version / history_count / telemetry_off；
    // 小时桶为北京时间小时键；时间戳为分钟精度
    expect(batch.params[0][25]).toBe('1.13.5');
    expect(batch.params[0][26]).toBe('');
    expect(batch.params[0][27]).toBe(0);
    expect(batch.params[0][28]).toBe(0);
    // 设备语句末位为颜色模式（未携带该字段的旧版本上报为空字符串）
    expect(batch.params[0][29]).toBe('');
    // 再往后是运行时长与构建号：旧版本上报两者都缺，按空值写入（COALESCE 保留旧状态）
    expect(batch.params[0][31]).toBe('');
    expect(batch.params[2][0]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}$/);
    expect(batch.params[2][19] % 60000).toBe(0);
  });

  it('旧版本上报（无 ts 字段）仍写入设备、日与小时数据', async () => {
    // 该上报体与旧版扩展完全一致：没有 ts 字段
    expect(JSON.parse(legacyBody()).ts).toBeUndefined();
    const { env, db } = makeEnv();
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody(),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    expect(db.calls.find((call) => call.batch && call.batch === 3)).toBeTruthy();
  });

  it('小时表尚未迁移时降级为原有两条写入，上报仍返回 204', async () => {
    const { env, db } = makeEnv({}, { failTripleBatch: true });
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody(),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    // 依次为：构建号三条 → 运行时长三条 → 设备+日+小时 → 设备+日（带小时表的事务全部失败）
    expect(db.calls.filter((call) => call.batch).map((call) => call.batch)).toEqual([3, 3, 3, 2]);
  });

  it('运行时长列已迁移时设备、日与小时三处都写入运行时长', async () => {
    const { env, db } = makeEnv();
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody({
        s: {
          opens: 2,
          dur_ms: 60000,
          run_ms: 90000,
          pages: { overview: 2, stats: 0, history: 0, forecast: 0, wallet: 0, settings: 0, help: 0, about: 0 },
          render: [1, 0, 0, 0, 0],
        },
      }),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    const batches = db.calls.filter((call) => call.batch);
    // 第一条即「构建号 + 运行时长」三条写入，不再走降级链
    expect(batches.map((call) => call.batch)).toEqual([3]);
    expect(batches[0].sqls[0]).toContain('run_ms_total');
    expect(batches[0].sqls[1]).toContain('run_ms');
    expect(batches[0].sqls[2]).toContain('run_ms');
    // 设备语句末位（?31）与日/小时语句末位（?21）同为运行时长
    expect(batches[0].params[0][30]).toBe(90000);
    expect(batches[0].params[1][20]).toBe(90000);
    expect(batches[0].params[2][20]).toBe(90000);
    expect(batches[0].params[0][16]).toBe(60000);
  });

  it('构建号随设备语句写入（同一版本号重发多个构建时靠它区分）', async () => {
    const { env, db } = makeEnv();
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody({ build: '7' }),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    const batch = db.calls.find((call) => call.batch);
    expect(batch.batch).toBe(3);
    expect(batch.sqls[0]).toContain('app_build');
    // 设备语句末尾依次是 run_ms_total(?31) 与 app_build(?32)
    expect(batch.params[0][31]).toBe('7');
  });

  it('构建号列尚未迁移时回退到运行时长语句，上报仍返回 204', async () => {
    const { env, db } = makeEnv({}, { failBuildColumn: true });
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody({ build: '7' }),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    const batches = db.calls.filter((call) => call.batch);
    expect(batches.map((call) => call.batch)).toEqual([3, 3]);
    expect(batches[1].sqls[0]).toContain('run_ms_total');
    expect(batches[1].sqls[0]).not.toContain('app_build');
  });

  it('旧客户端不报运行时长时，使用时长按运行时长入账且不再计入真实使用时长', async () => {
    const { env, db } = makeEnv();
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody(),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    const batch = db.calls.find((call) => call.batch);
    expect(batch.batch).toBe(3);
    // 设备语句 ?17 与日/小时语句 ?4 是使用时长，旧客户端按 0 记账
    expect(batch.params[0][16]).toBe(0);
    expect(batch.params[1][3]).toBe(0);
    expect(batch.params[2][3]).toBe(0);
    // 末尾的运行时长承接旧的时长数值
    expect(batch.params[0][30]).toBeGreaterThan(0);
    expect(batch.params[0][30]).toBe(batch.params[1][20]);
    expect(batch.params[1][20]).toBe(batch.params[2][20]);
  });

  it('关闭开关的最终上报把设备最新开关状态记为已关闭', async () => {
    const { env, db } = makeEnv();
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody({ off: true, hc: 7 }),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    const batch = db.calls.find((call) => call.batch);
    expect(batch.batch).toBe(3);
    // 参数尾部依次为 st_version / tt_version / history_count / telemetry_off
    expect(batch.params[0][27]).toBe(7);
    expect(batch.params[0][28]).toBe(1);
  });

  it('酒馆版本列尚未迁移时回退旧列集合，上报仍返回 204', async () => {
    const { env, db } = makeEnv({}, { failStvColumn: true });
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody(),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    const batches = db.calls.filter((call) => call.batch);
    expect(batches.map((call) => call.batch)).toEqual([3, 3, 3, 2, 2, 2, 2]);
    expect(batches[6].sqls[0]).not.toContain('st_version');
  });

  it('TauriTavern 版本列尚未迁移时保留酒馆版本列写入', async () => {
    const { env, db } = makeEnv({}, { failTtColumn: true });
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody(),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    const batches = db.calls.filter((call) => call.batch);
    // 前五次（含 tt_version）失败，第六次落到只含 st_version 的语句并成功
    expect(batches.map((call) => call.batch)).toEqual([3, 3, 3, 2, 2, 2]);
    expect(batches[5].sqls[0]).toContain('st_version');
    expect(batches[5].sqls[0]).not.toContain('tt_version');
  });

  it('颜色模式列尚未迁移时降级为不含 theme_mode 的语句，上报仍返回 204', async () => {
    const { env, db } = makeEnv({}, { failThemeColumn: true });
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody({ env: {
        b: 'Chrome', bv: '141', os: 'Windows', arch: 'x86_64', lang: 'zh-CN',
        w: 'gt1024', dark: false, standalone: false, touch: false, stv: '1.13.5', tm: 'auto',
      } }),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    const batches = db.calls.filter((call) => call.batch);
    expect(batches.map((call) => call.batch)).toEqual([3, 3, 3, 2, 2]);
    expect(batches[4].sqls[0]).toContain('tt_version');
    expect(batches[4].sqls[0]).not.toContain('theme_mode');
  });

  it('颜色模式写入设备最新状态（light / dark / auto）', async () => {
    const { env, db } = makeEnv();
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: legacyBody({ env: {
        b: 'Chrome', bv: '141', os: 'Windows', arch: 'x86_64', lang: 'zh-CN',
        w: 'gt1024', dark: false, standalone: false, touch: false, stv: '1.13.5', tm: 'auto',
      } }),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(204);
    const batch = db.calls.find((call) => call.batch);
    expect(batch.batch).toBe(3);
    expect(batch.sqls[0]).toContain('theme_mode');
    expect(batch.params[0][29]).toBe('auto');
  });

  it('非法上报返回 400 且不写库', async () => {
    const { env, db } = makeEnv();
    const res = await worker.fetch(new Request('https://stat.example.com/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ v: 2, id: 'bad' }),
    }), env, { waitUntil() {} });
    expect(res.status).toBe(400);
    expect(db.calls).toHaveLength(0);
  });
});

describe('/api/summary 总计口径', () => {
  it('累计、当日、画像、分布字段齐全且数值正确', async () => {
    const { env } = makeEnv();
    const res = await get('/api/summary', env);
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.today).toBe(TODAY);
    expect(data.totals.users).toBe(2);
    expect(data.totals.opens).toBe(6);
    expect(data.totals.durMs).toBe(9 * MIN);
    expect(data.totals.avgDurMsPerUser).toBe(Math.round((9 * MIN) / 2));
    expect(data.totals.todayUsers).toBe(1);
    expect(data.totals.todayActiveUsers).toBe(2);
    expect(data.totals.todayOpens).toBe(3);
    expect(data.totals.todayDurMs).toBe(4 * MIN);
    expect(data.totals.disabledUsers).toBe(1);
    expect(data.totals.disabledRate).toBe(0.5);
    // 历史记录条数：X 轴分段分组（0 条不计），Y 轴为该组设备数
    expect(data.historyCount).toHaveLength(61);
    const at = (from) => data.historyCount.find((item) => item.from === from);
    expect(at(1)).toEqual({ from: 1, to: 9, label: '1–9 条', count: 1 });
    expect(at(120)).toEqual({ from: 120, to: 129, label: '120–129 条', count: 1 });
    // 500 起改为每 50 条一组
    expect(at(500)).toEqual({ from: 500, to: 549, label: '500–549 条', count: 0 });
    expect(at(1000)).toEqual({ from: 1000, to: null, label: '1000 条以上', count: 0 });
    expect(data.historyCount.some((item) => item.from === 0)).toBe(false);

    expect(data.userGrowth).toEqual([
      { day: YESTERDAY, added: 1, cumulative: 1 },
      { day: TODAY, added: 1, cumulative: 2 },
    ]);
    expect(data.pages.total).toBe(10);
    expect(data.pages.overview).toBe(5);
    expect(data.versions.map((item) => item.label).sort()).toEqual(['3.1.1', '3.1.2']);
    // 构建号按「版本号 + 构建号」联合分组，从高到低输出；旧版无构建号归未知
    expect(data.versionBuilds).toEqual([
      { version: '3.1.2', build: '10', count: 1 },
      { version: '3.1.1', build: '9', count: 1 },
    ]);
    // TT / ST 酒馆用户：tt_version 非空算 TT，其余算 ST，一台设备只归一类
    expect(data.tavernHosts).toEqual([
      { label: 'TT 酒馆', count: 1 },
      { label: 'ST 酒馆', count: 1 },
    ]);
    expect(data.env.browser).toEqual([
      { label: 'Chrome', count: 1 },
      { label: 'Firefox', count: 1 },
    ]);
    expect(data.env.browserVersion).toHaveLength(2);
    expect(data.env.stVersion).toEqual([{ label: '1.13.5', count: 2 }]);
    // TauriTavern 版本只在真正上报过的设备上计数（此前该列没被 SELECT，图表一直是空的）
    expect(data.env.ttVersion).toEqual([{ label: '2.3.0', count: 1 }]);
    expect(data.env.dark[0]).toEqual({ label: '浅色偏好', count: 1 });
    // 颜色模式与系统深色偏好分列统计（同数量时顺序由标签排序决定，只校验取值与计数）
    expect(data.env.themeMode.map((item) => item.label).sort()).toEqual(['浅色', '跟随系统']);
    expect(data.env.themeMode.every((item) => item.count === 1)).toBe(true);
    expect(data.env.tz.map((item) => item.label)).toEqual(['UTC+8', 'UTC+9']);
    expect(data.durationHistogram).toHaveLength(9);
    expect(data.durationHistogram.reduce((sum, item) => sum + item.count, 0)).toBe(2);
    expect(data.durationHistogram[1]).toEqual({ label: '<1 分钟', count: 1 });
    expect(data.durationHistogram[2]).toEqual({ label: '<10 分钟', count: 1 });
  });

  it('theme_mode 列尚未迁移时总计仍能出数（颜色模式记为未知）', async () => {
    const { env } = makeEnv({}, { failThemeSelect: true });
    const res = await get('/api/summary', env);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.totals.users).toBe(2);
    expect(data.env.themeMode).toEqual([{ label: '未上报', count: 2 }]);
  });

  it('tt_version 与 theme_mode 都未迁移时仍能出数（两项均记为未上报）', async () => {
    const { env } = makeEnv({}, { failThemeSelect: true, failTtSelect: true });
    const res = await get('/api/summary', env);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.totals.users).toBe(2);
    expect(data.env.ttVersion).toEqual([]);
    // 未迁移 tt_version 时不能把全部设备误报为 ST，宿主占比应明确为空
    expect(data.tavernHosts).toEqual([]);
    expect(data.env.themeMode).toEqual([{ label: '未上报', count: 2 }]);
  });

  it('空库时返回零值而不是报错', async () => {
    const { env } = makeEnv({ devices: [], today: [] });
    const res = await get('/api/summary', env);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.totals).toEqual({
      users: 0, opens: 0, durMs: 0, avgDurMsPerUser: 0,
      runMs: 0, avgRunMsPerUser: 0,
      todayUsers: 0, todayActiveUsers: 0, todayOpens: 0, todayDurMs: 0, todayRunMs: 0,
      disabledUsers: 0, disabledRate: 0,
    });
    expect(data.historyCount.every((item) => item.count === 0)).toBe(true);
    expect(data.userGrowth).toEqual([]);
    expect(data.env.browser).toEqual([]);
  });
});

describe('/api/trend 趋势口径', () => {
  it('默认窗口为最近 30 天，dates 与面板明细正确', async () => {
    const { env } = makeEnv();
    const res = await get('/api/trend', env);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.window).toEqual({
      from: offsetDayKey(-29),
      to: TODAY,
      days: 30,
    });
    expect(data.daily).toHaveLength(2);
    expect(data.daily[1].devices).toBe(2);
    expect(data.daily[1].pageTotal).toBe(6);
    expect(data.daily[1].pages.wallet).toBe(4);

    const versions = data.renderByVersion;
    expect(versions.map((item) => item.version)).toEqual(['3.1.2', '3.1.1']);
    expect(versions[0].avgMs).toBe(Math.round((2 * 200 + 3000) / 3));
    expect(versions[0].samples).toBe(3);
    expect(versions[1].avgMs).toBe(50);
  });

  it('parts=hours 返回按小时的时段活跃分布（24 项，含累计占比）', async () => {
    const { env } = makeEnv();
    const res = await get('/api/trend?parts=hours', env);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.hourOfDay).toHaveLength(24);
    expect(data.daily).toBeUndefined();
    expect(data.renderByVersion).toBeUndefined();
    expect(data.hourOfDay[9]).toMatchObject({ hour: 9, devices: 3, opens: 12 });
    expect(data.hourOfDay[21]).toMatchObject({ hour: 21, devices: 5, opens: 20 });
    // 总设备数 8：9 时占 37.5%，累计到 21 时为 100%
    expect(data.hourOfDay[9].share).toBeCloseTo(3 / 8, 6);
    expect(data.hourOfDay[21].cumulativeShare).toBeCloseTo(1, 6);
  });

  it('parts 参数可单独取趋势或渲染数据', async () => {
    const { env } = makeEnv();
    const dailyOnly = await (await get('/api/trend?parts=daily&from=' + YESTERDAY + '&to=' + TODAY, env)).json();
    expect(dailyOnly.daily).toHaveLength(2);
    expect(dailyOnly.renderByVersion).toBeUndefined();
    expect(dailyOnly.window.days).toBe(2);

    const renderOnly = await (await get('/api/trend?parts=render&from=' + YESTERDAY + '&to=' + TODAY, env)).json();
    expect(renderOnly.daily).toBeUndefined();
    expect(renderOnly.renderByVersion).toHaveLength(2);
  });

  it('bucket=hour 返回连续小时序列与累计用户基线', async () => {
    const { env } = makeEnv();
    const res = await get('/api/trend?bucket=hour&from=' + PREV_HOUR + '&to=' + NOW_HOUR + '&parts=daily', env);
    const data = await res.json();
    expect(data.window).toEqual({ from: PREV_HOUR, to: NOW_HOUR, hours: 2, bucket: 'hour' });
    expect(data.hourly).toHaveLength(2);
    expect(data.hourly[0].hour).toBe(PREV_HOUR);
    expect(data.hourly[0].opens).toBe(2);
    expect(data.hourly[1].opens).toBe(3);
    expect(data.hourly[1].pages.wallet).toBe(4);
    expect(data.userGrowthHourly).toEqual([
      { hour: PREV_HOUR, added: 0, cumulative: 5 },
      { hour: NOW_HOUR, added: 1, cumulative: 6 },
    ]);
    expect(data.daily).toBeUndefined();
  });

  it('bucket=hour 缺省窗口为最近 24 小时并补全空桶', async () => {
    const { env } = makeEnv();
    const data = await (await get('/api/trend?bucket=hour&parts=daily', env)).json();
    expect(data.window.hours).toBe(24);
    expect(data.window.bucket).toBe('hour');
    expect(data.hourly).toHaveLength(24);
    expect(data.userGrowthHourly).toHaveLength(24);
  });

  it('非法与倒置区间被归一，末日期不晚于今天', async () => {
    const { env } = makeEnv();
    const future = await (await get('/api/trend?from=2026-10-05&to=2026-10-01', env)).json();
    expect(future.window.from).toBe('2026-10-01');
    expect(future.window.to).toBe('2026-10-01');
    expect(future.window.days).toBe(1);

    const bad = await (await get('/api/trend?from=not-a-day&to=also-bad', env)).json();
    expect(bad.window.to).toBe(TODAY);
    expect(bad.window.days).toBe(30);
  });
});

describe('定时清理', () => {
  it('按保留期删除过期的逐设备日数据', async () => {
    const { env, db } = makeEnv();
    const pending = [];
    await worker.scheduled({}, env, { waitUntil: (promise) => pending.push(promise) });
    await Promise.all(pending);
    const deletion = db.calls.find((call) => call.sql.includes('DELETE FROM device_daily'));
    expect(deletion).toBeTruthy();
    expect(deletion.params[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const hourDeletion = db.calls.find((call) => call.sql.includes('DELETE FROM device_hourly'));
    expect(hourDeletion).toBeTruthy();
    expect(hourDeletion.params[0]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}$/);
  });
});
