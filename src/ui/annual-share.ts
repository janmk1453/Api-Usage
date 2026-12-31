/**
 * 年度报告分享卡：参照 2026LOG 发布版「自定义分享卡」——勾选要上卡的内容块与年度数据、选子项、
 * 写署名与结尾寄语，四套样式切换，canvas 实时预览并导出 1080px 宽 PNG。
 *
 * - 只读传入的年度报告与酒馆年度数据，不新增采集、不联网、不落盘（配置每次打开回到默认）；
 * - 画布是独立视觉系统，配色写在 TEMPLATES 里（canvas 用不了 CSS 变量）；
 * - 预览用同一张 canvas，重绘即时可见；保存走 <a download>，失败回退 data URL。
 */
import { esc } from '../utils/date';
import { icon } from './icons';
import {
  SHARE_AUTHOR_MAX,
  SHARE_CLOSING_DEFAULT,
  SHARE_CLOSING_MAX,
  SHARE_FOOTER,
  SHARE_KEYWORD_MAX,
  SHARE_STAT_CHIP,
  SHARE_STAT_IDS,
  SHARE_TEMPLATE_IDS,
  SHARE_TEMPLATE_NAMES,
  applyShareAuthor,
  applyShareBlock,
  applyShareClosing,
  defaultShareConfig,
  normalizeShareConfig,
  shareCardModel,
  shareContextOf,
  toggleShareBadge,
  toggleShareStat,
  toggleShareWord,
  type AnnualShareBlockKey,
  type AnnualShareCardModel,
  type AnnualShareConfig,
  type AnnualShareContext,
  type AnnualShareTemplateId,
} from '../data/annual-share';
import type { AnnualReport } from '../data/annual-report';
import type { AnnualTavernData } from '../data/tavern-year';

export interface AnnualShareSource {
  report: AnnualReport;
  tavern: AnnualTavernData | null;
  pendingTavern: boolean;
}

type ShareFontId = 'sans' | 'serif' | 'mono';

const FONT_STACKS: Record<ShareFontId, string> = {
  sans: "'PingFang SC','Microsoft YaHei','Noto Sans SC','Hiragino Sans GB',system-ui,-apple-system,sans-serif",
  serif: "'Songti SC','Noto Serif SC',SimSun,serif",
  mono: "'SFMono-Regular',Menlo,Consolas,'Courier New',monospace",
};

interface ShareTemplate {
  bg: [string, string, string];
  ink: string;
  muted: string;
  accent: [string, string, string];
  closing: string;
  decoration: 'halo' | 'paper' | 'ticket' | 'grid';
  stars: boolean;
  font: ShareFontId;
  swatch: string;
}

const TEMPLATES: Record<AnnualShareTemplateId, ShareTemplate> = {
  neon: {
    bg: ['#0b0818', '#241242', '#3a1250'],
    ink: '#f7f3ff',
    muted: '#b6abd9',
    accent: ['#ff9a66', '#ff4f9a', '#a78bfa'],
    closing: '#8be9fd',
    decoration: 'halo',
    stars: true,
    font: 'sans',
    swatch: 'linear-gradient(135deg,#0b0818,#2d1552 55%,#6a1e6f)',
  },
  paper: {
    bg: ['#fffdf8', '#f6ecdd', '#efd9bd'],
    ink: '#201b15',
    muted: '#7b6a55',
    accent: ['#f26b3a', '#ef4f8b', '#7b5cff'],
    closing: '#2f6f4f',
    decoration: 'paper',
    stars: false,
    font: 'serif',
    swatch: 'linear-gradient(135deg,#fffdf8,#f3e4cf 60%,#efd7bd)',
  },
  ticket: {
    bg: ['#f5efe4', '#e9dfcd', '#e1d5be'],
    ink: '#2b241b',
    muted: '#7a6a55',
    accent: ['#c2410c', '#b45309', '#8a5a2b'],
    closing: '#8a2c0a',
    decoration: 'ticket',
    stars: false,
    font: 'mono',
    swatch: 'repeating-linear-gradient(135deg,#f5efe4 0 10px,#e6ddcc 10px 20px)',
  },
  grid: {
    bg: ['#03141c', '#05212a', '#03202a'],
    ink: '#e9fbff',
    muted: '#8fb6c4',
    accent: ['#3de0c1', '#3aa0ff', '#a78bfa'],
    closing: '#7ef9d8',
    decoration: 'grid',
    stars: true,
    font: 'sans',
    swatch: 'linear-gradient(135deg,#03141c,#0a3340 50%,#0f3f52)',
  },
};

interface ShareTheme {
  bg: [string, string, string];
  ink: string;
  muted: string;
  accent: [string, string, string];
  closing: string;
  surface: string;
  line: string;
  decoration: 'halo' | 'paper' | 'ticket' | 'grid';
  stars: boolean;
  font: string;
}

/* ---------------------------------- canvas 工具 ---------------------------------- */

function hexToRgba(hex: string, alpha: number): string {
  let h = String(hex || '').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return hex;
  const n = parseInt(h, 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
}

function resolveTheme(id: AnnualShareTemplateId): ShareTheme {
  const tpl = TEMPLATES[id] || TEMPLATES.neon;
  return {
    bg: tpl.bg,
    ink: tpl.ink,
    muted: tpl.muted,
    accent: tpl.accent,
    closing: tpl.closing,
    surface: hexToRgba(tpl.ink, 0.07),
    line: hexToRgba(tpl.ink, 0.16),
    decoration: tpl.decoration,
    stars: tpl.stars,
    font: FONT_STACKS[tpl.font] || FONT_STACKS.sans,
  };
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function setFont(ctx: CanvasRenderingContext2D, weight: string, size: number, family: string): void {
  ctx.font = weight + ' ' + size + 'px ' + family;
}

/** 把一行文字缩到放得下：先缩字号，缩到下限还放不下再截断加省略号 */
function fitText(ctx: CanvasRenderingContext2D, text: string, weight: string, size: number, family: string, maxW: number, minSize: number): { size: number; text: string } {
  const limit = Math.max(24, maxW);
  let s = size;
  let t = String(text == null ? '' : text);
  setFont(ctx, weight, s, family);
  while (s > minSize && ctx.measureText(t).width > limit) {
    s = Math.max(minSize, s - Math.max(2, s * 0.08));
    setFont(ctx, weight, s, family);
  }
  if (ctx.measureText(t).width > limit) {
    const chars = Array.from(t);
    let cut = chars.length;
    let done = false;
    while (cut > 1) {
      const next = chars.slice(0, cut - 1).join('') + '…';
      if (ctx.measureText(next).width <= limit) { t = next; done = true; break; }
      cut -= 1;
    }
    if (!done) t = chars.slice(0, 1).join('') + '…';
  }
  return { size: s, text: t };
}

/* ---------------------------------- 卡片排版与绘制 ---------------------------------- */

const CARD_W = 1080;
const CARD_M = 80;
const CARD_TOP = 96;
const STAT_COL = 500;
const STAT_ROW = 240;
const CARD_MIN_H = 1350;

interface TextOp {
  type: 'text';
  text: string;
  x: number;
  y: number;
  weight: string;
  size: number;
  color: string;
  align?: CanvasTextAlign;
  grad?: [string, string, string];
}

interface ChipOp {
  type: 'chip';
  kind: 'word' | 'badge';
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  count: string;
  size: number;
  countSize: number;
  padX: number;
}

interface InfoOp {
  type: 'info';
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  value: string;
}

type CardOp = TextOp | ChipOp | InfoOp;

interface CardLayout {
  W: number;
  H: number;
  M: number;
  ops: CardOp[];
}

function layoutCard(ctx: CanvasRenderingContext2D, model: AnnualShareCardModel, theme: ShareTheme): CardLayout {
  const W = CARD_W;
  const M = CARD_M;
  const CW = W - M * 2;
  const fam = theme.font;
  const ops: CardOp[] = [];
  const text = (t: string, x: number, y: number, weight: string, size: number, color: string, extra?: Partial<TextOp>) => {
    ops.push({ type: 'text', text: t, x, y, weight, size, color, ...(extra || {}) });
  };
  let y = CARD_TOP;
  text(model.year + ' · 年度使用报告', M, y, '700', 36, theme.accent[0]);
  y += 36 + 36;
  const titleFit = fitText(ctx, model.title, '900', 112, fam, 740, 56);
  text(titleFit.text, M, y, '900', titleFit.size, theme.ink, { grad: theme.accent });
  y += titleFit.size + 24;
  if (model.subtitle) {
    const sf = fitText(ctx, model.subtitle, '400', 40, fam, CW - 40, 26);
    text(sf.text, M, y, '400', sf.size, theme.accent[1]);
    y += sf.size + 22;
  }
  if (model.authorLine) {
    const af = fitText(ctx, model.authorLine, '500', 32, fam, 740, 20);
    text(af.text, M, y, '500', af.size, theme.accent[0]);
    y += af.size + 26;
  }
  if (model.stats.length) {
    y += 48;
    const rows = Math.ceil(model.stats.length / 2);
    for (let i = 0; i < model.stats.length; i++) {
      const stat = model.stats[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = M + col * STAT_COL;
      const top = y + row * STAT_ROW;
      const vf = fitText(ctx, stat.value, '900', 96, fam, 440, 44);
      text(vf.text, x, top, '900', vf.size, theme.ink);
      if (stat.label) text(stat.label, x, top + 96 + 16, '500', 36, theme.accent[1]);
    }
    y += rows * STAT_ROW + 36;
  }
  for (const row of model.info) {
    y += 4;
    ops.push({ type: 'info', x: M, y, w: CW, h: 96, label: row.label, value: row.value });
    y += 96 + 16;
  }
  if (model.words.length) {
    y += 52;
    text('年度关键词', M, y, '600', 30, theme.accent[0]);
    y += 30 + 30;
    const chipH = 64;
    const chipGap = 14;
    const padX = 22;
    let x = M;
    for (const word of model.words) {
      const wt = fitText(ctx, word.word, '700', 38, fam, 320, 26);
      setFont(ctx, '700', wt.size, fam);
      const ww = ctx.measureText(wt.text).width;
      const count = '×' + word.count + ' 次';
      setFont(ctx, '500', 28, fam);
      const cw = ctx.measureText(count).width;
      const chipW = padX * 2 + ww + 10 + cw;
      if (x > M && x + chipW > M + CW) { x = M; y += chipH + chipGap; }
      ops.push({ type: 'chip', kind: 'word', x, y, w: chipW, h: chipH, text: wt.text, count, size: wt.size, countSize: 28, padX });
      x += chipW + 12;
    }
    y += chipH + 44;
  }
  if (model.badges.length) {
    y += 52;
    text('年度成就', M, y, '600', 30, theme.accent[0]);
    y += 30 + 30;
    const chipH = 62;
    const chipGap = 12;
    const padX = 20;
    let x = M;
    for (const badge of model.badges) {
      const bf = fitText(ctx, badge.icon + ' ' + badge.name, '600', 30, fam, 420, 22);
      setFont(ctx, '600', bf.size, fam);
      const tw = ctx.measureText(bf.text).width;
      const chipW = padX * 2 + tw;
      if (x > M && x + chipW > M + CW) { x = M; y += chipH + chipGap; }
      ops.push({ type: 'chip', kind: 'badge', x, y, w: chipW, h: chipH, text: bf.text, count: '', size: bf.size, countSize: 0, padX });
      x += chipW + 12;
    }
    y += chipH + 44;
  }
  if (model.closing) {
    y += 52;
    const l1 = fitText(ctx, model.closing.line, '400', 44, fam, CW, 28);
    text(l1.text, M, y, '400', l1.size, theme.ink);
    y += l1.size + 36;
    const l2 = fitText(ctx, model.closing.text, '400', 34, fam, CW, 20);
    text(l2.text, M, y, '400', l2.size, theme.closing);
    y += l2.size;
  }
  y += 72;
  const foot = fitText(ctx, model.year + ' · ' + SHARE_FOOTER, '400', 24, fam, CW, 16);
  text(foot.text, W - M, y, '400', foot.size, theme.muted, { align: 'right' });
  y += foot.size;
  const H = Math.max(CARD_MIN_H, Math.round(y + 68));
  return { W, H, M, ops };
}

/** Q 版小星球：带光环、眼睛、腮红和笑嘴 */
function drawPlanet(ctx: CanvasRenderingContext2D, px: number, py: number, pr: number, accent: string): void {
  ctx.save();
  ctx.translate(px, py + 6 * (pr / 70));
  ctx.rotate(-0.28);
  ctx.strokeStyle = hexToRgba(accent, 0.72);
  ctx.lineWidth = pr * 0.11;
  ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.62, pr * 0.44, 0, Math.PI, Math.PI * 2, false); ctx.stroke();
  ctx.restore();
  const pg = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.42, pr * 0.1, px, py, pr);
  pg.addColorStop(0, '#fff6d5');
  pg.addColorStop(0.3, '#ffd166');
  pg.addColorStop(0.62, '#ff9f43');
  pg.addColorStop(0.86, '#ff6b6b');
  pg.addColorStop(1, '#c9365a');
  ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fillStyle = pg; ctx.fill();
  ctx.fillStyle = '#3b1226';
  for (const dx of [-0.32, 0.32]) { ctx.beginPath(); ctx.ellipse(px + dx * pr, py - pr * 0.05, pr * 0.11, pr * 0.15, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const dx of [-0.36, 0.28]) { ctx.beginPath(); ctx.arc(px + dx * pr, py - pr * 0.12, pr * 0.04, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,110,140,0.45)';
  for (const dx of [-0.56, 0.56]) { ctx.beginPath(); ctx.ellipse(px + dx * pr, py + pr * 0.22, pr * 0.16, pr * 0.09, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#3b1226';
  ctx.lineWidth = pr * 0.075;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(px - pr * 0.2, py + pr * 0.3); ctx.quadraticCurveTo(px, py + pr * 0.48, px + pr * 0.2, py + pr * 0.3); ctx.stroke();
  ctx.save();
  ctx.translate(px, py + 6 * (pr / 70));
  ctx.rotate(-0.28);
  ctx.strokeStyle = hexToRgba(accent, 0.94);
  ctx.lineWidth = pr * 0.11;
  ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.62, pr * 0.44, 0, 0, Math.PI, false); ctx.stroke();
  ctx.restore();
}

function paintBackground(c: CanvasRenderingContext2D, theme: ShareTheme, L: CardLayout): void {
  const W = L.W;
  const H = L.H;
  const M = L.M;
  const grad = c.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, theme.bg[0]);
  grad.addColorStop(0.5, theme.bg[1]);
  grad.addColorStop(1, theme.bg[2]);
  c.fillStyle = grad;
  c.fillRect(0, 0, W, H);
  if (theme.decoration === 'halo') {
    c.save();
    c.globalAlpha = 0.3;
    const h1 = c.createRadialGradient(W * 0.88, 140, 0, W * 0.88, 140, 620);
    h1.addColorStop(0, theme.accent[1]);
    h1.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = h1;
    c.beginPath(); c.arc(W * 0.88, 140, 620, 0, Math.PI * 2); c.fill();
    const h2 = c.createRadialGradient(90, H - 130, 0, 90, H - 130, 540);
    h2.addColorStop(0, theme.accent[2]);
    h2.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = h2;
    c.beginPath(); c.arc(90, H - 130, 540, 0, Math.PI * 2); c.fill();
    c.restore();
  } else if (theme.decoration === 'paper') {
    c.strokeStyle = theme.line;
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(M, 172); c.lineTo(W - M, 172); c.stroke();
    c.beginPath(); c.moveTo(M, H - 140); c.lineTo(W - M, H - 140); c.stroke();
    c.fillStyle = theme.accent[0];
    c.beginPath(); c.arc(W - M - 12, 106, 9, 0, Math.PI * 2); c.fill();
    c.fillStyle = theme.accent[1];
    c.beginPath(); c.arc(W - M - 40, 106, 5, 0, Math.PI * 2); c.fill();
  } else if (theme.decoration === 'grid') {
    c.strokeStyle = theme.line;
    c.lineWidth = 1.2;
    for (let gx = 0; gx <= W; gx += 72) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, H); c.stroke(); }
    for (let gy = 0; gy <= H; gy += 72) { c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke(); }
    c.strokeStyle = theme.accent[0];
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(34 + 62, 34); c.lineTo(34, 34); c.lineTo(34, 34 + 62); c.stroke();
    c.beginPath(); c.moveTo(W - 34 - 62, H - 34); c.lineTo(W - 34, H - 34); c.lineTo(W - 34, H - 34 - 62); c.stroke();
  } else if (theme.decoration === 'ticket') {
    c.strokeStyle = theme.line;
    c.lineWidth = 3;
    c.setLineDash([12, 14]);
    c.beginPath(); c.moveTo(M, 172); c.lineTo(W - M, 172); c.stroke();
    c.beginPath(); c.moveTo(M, H - 140); c.lineTo(W - M, H - 140); c.stroke();
    c.setLineDash([]);
    c.fillStyle = theme.bg[0];
    for (const cx of [0, W]) {
      c.beginPath(); c.arc(cx, H - 140, 30, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(cx, 172, 30, 0, Math.PI * 2); c.fill();
    }
  }
  if (theme.stars) {
    let seed = 20260101;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const count = Math.max(50, Math.min(620, Math.round(260 * (W * H) / (CARD_W * 1600))));
    c.save();
    for (let i = 0; i < count; i++) {
      c.globalAlpha = 0.15 + rnd() * 0.7;
      c.fillStyle = rnd() > 0.75 ? theme.accent[0] : '#ffffff';
      const sx = rnd() * W;
      const sy = rnd() * H;
      const sr = rnd() * 2.4 + 0.6;
      c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  drawPlanet(c, W - 150, 150, 70, theme.accent[0]);
}

function paintOps(c: CanvasRenderingContext2D, L: CardLayout, theme: ShareTheme): void {
  const fam = theme.font;
  c.textBaseline = 'top';
  for (const op of L.ops) {
    if (op.type === 'text') {
      setFont(c, op.weight, op.size, fam);
      c.textAlign = op.align || 'left';
      if (op.grad) {
        const w = Math.max(60, c.measureText(op.text).width);
        const g = c.createLinearGradient(op.x, 0, op.x + w, 0);
        g.addColorStop(0, op.grad[0]);
        g.addColorStop(0.55, op.grad[1]);
        g.addColorStop(1, op.grad[2]);
        c.fillStyle = g;
      } else {
        c.fillStyle = op.color;
      }
      c.fillText(op.text, op.x, op.y);
      continue;
    }
    c.textAlign = 'left';
    if (op.type === 'info') {
      roundRectPath(c, op.x, op.y, op.w, op.h, 26);
      c.fillStyle = theme.surface;
      c.fill();
      c.strokeStyle = theme.line;
      c.lineWidth = 2;
      c.stroke();
      setFont(c, '500', 26, fam);
      c.fillStyle = theme.accent[1];
      c.fillText(op.label, op.x + 34, op.y + 16);
      const vf = fitText(c, op.value, '700', 36, fam, op.w - 68, 24);
      setFont(c, '700', vf.size, fam);
      c.fillStyle = theme.ink;
      c.fillText(vf.text, op.x + 34, op.y + 52);
      continue;
    }
    roundRectPath(c, op.x, op.y, op.w, op.h, op.h / 2);
    if (op.kind === 'word') {
      c.fillStyle = theme.surface;
      c.fill();
      c.strokeStyle = theme.line;
    } else {
      c.fillStyle = hexToRgba(theme.accent[0], 0.1);
      c.fill();
      c.strokeStyle = hexToRgba(theme.accent[0], 0.34);
    }
    c.lineWidth = 2;
    c.stroke();
    setFont(c, op.kind === 'word' ? '700' : '600', op.size, fam);
    c.fillStyle = theme.ink;
    c.fillText(op.text, op.x + op.padX, op.y + (op.h - op.size) / 2);
    if (op.count) {
      const tw = c.measureText(op.text).width;
      setFont(c, '500', op.countSize, fam);
      c.fillStyle = theme.accent[0];
      c.fillText(op.count, op.x + op.padX + tw + 10, op.y + (op.h - op.countSize) / 2);
    }
  }
}

/* ---------------------------------- 模块状态 ---------------------------------- */

let host: HTMLElement | null = null;
let docRef: Document | null = null;
let report: AnnualReport | null = null;
let tavern: AnnualTavernData | null = null;
let pendingTavern = false;
let context: AnnualShareContext | null = null;
let config: AnnualShareConfig = defaultShareConfig();
let open = false;
let escDoc: Document | null = null;
let paintRaf = 0;

/* ---------------------------------- 工作室界面 ---------------------------------- */

function switchRow(key: AnnualShareBlockKey, title: string, sub: string): string {
  const on = !!(config as any)[key];
  return '<label class="aus-sh-switch">' +
    '<input type="checkbox" data-share-block="' + key + '"' + (on ? ' checked' : '') + '>' +
    '<span class="aus-sh-switch-ui" aria-hidden="true"></span>' +
    '<span class="aus-sh-switch-text"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' +
    '</label>';
}

function fieldBox(key: string, on: boolean, inner: string): string {
  return '<div class="aus-sh-field" data-share-field="' + key + '"' + (on ? '' : ' hidden') + '>' + inner + '</div>';
}

function studioHTML(): string {
  const ctx = context!;
  const c = config;
  const year = Number(report?.year) || 2026;
  const rows: string[] = [];
  rows.push(switchRow('identity', '年度称号', '称号与上榜理由'));
  rows.push(switchRow('author', '自定义用户名', '印在卡片上的署名'));
  rows.push(fieldBox('author', c.author,
    '<input class="aus-sh-input" type="text" data-share-text="authorName" maxlength="' + SHARE_AUTHOR_MAX + '" placeholder="输入想展示的名字，比如：旅人" value="' + esc(c.authorName) + '">'));
  if (ctx.keywords.length > 0) {
    rows.push(switchRow('keywords', '年度关键词', '你最高频的 ' + SHARE_KEYWORD_MAX + ' 个词与次数'));
    const chips = ctx.keywords.map((k) =>
      '<label class="aus-sh-tagcheck"><input type="checkbox" data-share-word="' + esc(k.word) + '"' +
      (c.keywordWords.indexOf(k.word) >= 0 ? ' checked' : '') + '><span>' + esc(k.word) + ' <i>×' + k.count + '</i></span></label>').join('');
    rows.push(fieldBox('keywords', c.keywords, '<div class="aus-sh-chips">' + chips + '</div>'));
  }
  if (ctx.topRole) rows.push(switchRow('topRole', '最活跃角色卡', '今年请求最多的角色卡'));
  if (ctx.topModel) rows.push(switchRow('topModel', '最常用的模型', '今年调用最多的模型'));
  if (ctx.badges.length > 0) {
    rows.push(switchRow('achievements', '年度成就', '选择要展示的成就'));
    const chips = ctx.badges.map((b) =>
      '<label class="aus-sh-tagcheck"><input type="checkbox" data-share-badge="' + esc(b.id) + '"' +
      (c.badgeIds.indexOf(b.id) >= 0 ? ' checked' : '') + '><span>' + esc(b.icon || '🏅') + ' ' + esc(b.name) + '</span></label>').join('');
    rows.push(fieldBox('achievements', c.achievements, '<div class="aus-sh-chips">' + chips + '</div>'));
  }
  rows.push(switchRow('closing', '结尾寄语', '卡片底部的收尾句'));
  rows.push(fieldBox('closing', c.closing,
    '<input class="aus-sh-input" type="text" data-share-text="closingText" maxlength="' + SHARE_CLOSING_MAX + '" placeholder="' + esc(SHARE_CLOSING_DEFAULT) + '" value="' + esc(c.closingText) + '">'));
  const statChips = SHARE_STAT_IDS.map((id) =>
    '<label class="aus-sh-tagcheck"><input type="checkbox" data-share-stat="' + id + '"' +
    (c.stats[id] ? ' checked' : '') + '><span>' + esc(SHARE_STAT_CHIP[id]) + '</span></label>').join('');
  const tiles = SHARE_TEMPLATE_IDS.map((id) => {
    const tpl = TEMPLATES[id];
    const on = id === c.template;
    return '<button type="button" class="aus-sh-tile' + (on ? ' is-active' : '') + '" data-share-template="' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      '<span class="aus-sh-tile-swatch" style="background:' + tpl.swatch + '"></span>' +
      '<span class="aus-sh-tile-name">' + esc(SHARE_TEMPLATE_NAMES[id]) + '</span></button>';
  }).join('');
  const pendingNote = pendingTavern
    ? '<div class="aus-sh-note">酒馆聊天还在读取，读完会自动补上关键词与成就</div>'
    : '';
  return '<div class="aus-sh" role="dialog" aria-modal="true" aria-label="自定义分享卡">' +
    '<div class="aus-sh-head">' +
      '<button type="button" class="aus-sh-back" data-share-action="close">' + icon('chevron-left', 15) + '返回报告</button>' +
      '<div class="aus-sh-title">自定义分享卡</div>' +
      '<button type="button" class="aus-sh-save" data-share-action="save">保存长图</button>' +
    '</div>' +
    '<div class="aus-sh-scroll"><div class="aus-sh-cols">' +
      '<div class="aus-sh-preview">' +
        '<canvas class="aus-sh-canvas" data-share-canvas aria-label="分享卡预览"></canvas>' +
        '<div class="aus-sh-hint">实时预览 · 导出为 1080px 宽 PNG</div>' +
      '</div>' +
      '<div class="aus-sh-panel">' +
        '<div class="aus-sh-group"><div class="aus-sh-label">展示哪些内容</div>' + rows.join('') + '</div>' +
        '<div class="aus-sh-group"><div class="aus-sh-label">年度数据 <span>勾选要上的数字</span></div>' +
          '<div class="aus-sh-chips">' + statChips + '</div></div>' +
        '<div class="aus-sh-group"><div class="aus-sh-label">卡片样式 <span>换一套底子，内容不动</span></div>' +
          '<div class="aus-sh-tiles">' + tiles + '</div></div>' +
        '<div class="aus-sh-foot">' +
          '<button type="button" class="aus-sh-reset" data-share-action="reset">恢复默认</button>' +
          '<span class="aus-sh-note">仅在本机生成，不会上传 · ' + esc(year) + '</span>' +
        '</div>' + pendingNote +
      '</div>' +
    '</div></div>' +
  '</div>';
}

function syncFields(): void {
  if (!host) return;
  const keys: AnnualShareBlockKey[] = ['author', 'keywords', 'achievements', 'closing'];
  for (const key of keys) {
    const el = host.querySelector('[data-share-field="' + key + '"]') as HTMLElement | null;
    if (el) el.hidden = !(config as any)[key];
  }
}

function syncTiles(): void {
  if (!host) return;
  const nodes = host.querySelectorAll('[data-share-template]');
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i] as HTMLElement;
    const on = el.getAttribute('data-share-template') === config.template;
    el.classList.toggle('is-active', on);
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}

function syncControls(syncText: boolean): void {
  if (!host) return;
  const each = (attr: string, apply: (el: HTMLInputElement, val: string) => void) => {
    const nodes = host!.querySelectorAll('[data-share-' + attr + ']');
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i] as HTMLInputElement;
      if (el.type !== 'checkbox') continue;
      apply(el, el.getAttribute('data-share-' + attr) || '');
    }
  };
  each('block', (el, key) => { el.checked = !!(config as any)[key]; });
  each('stat', (el, id) => { el.checked = !!(config.stats as any)[id]; });
  each('word', (el, word) => { el.checked = config.keywordWords.indexOf(word) >= 0; });
  each('badge', (el, id) => { el.checked = config.badgeIds.indexOf(id) >= 0; });
  if (syncText) {
    const author = host.querySelector('[data-share-text="authorName"]') as HTMLInputElement | null;
    if (author) author.value = config.authorName;
    const closing = host.querySelector('[data-share-text="closingText"]') as HTMLInputElement | null;
    if (closing) closing.value = config.closingText;
  }
  syncFields();
  syncTiles();
}

function paintPreview(): void {
  if (!host || !report || !context) return;
  const canvas = host.querySelector('[data-share-canvas]') as HTMLCanvasElement | null;
  if (!canvas) return;
  const probe = canvas.getContext('2d');
  if (!probe) return;
  const theme = resolveTheme(config.template);
  const model = shareCardModel(report, context, config);
  const L = layoutCard(probe, model, theme);
  canvas.width = L.W;
  canvas.height = L.H;
  const c = canvas.getContext('2d');
  if (!c) return;
  try {
    paintBackground(c, theme, L);
    paintOps(c, L, theme);
  } catch {
    /* 画布环境异常时保持上一帧预览，不让工坊整体崩掉 */
  }
  const dims = host.querySelector('[data-share-dims]');
  if (dims) dims.textContent = L.W + ' × ' + L.H;
}

function schedulePreview(): void {
  if (paintRaf) return;
  const raf = (typeof requestAnimationFrame === 'function') ? requestAnimationFrame : null;
  const run = () => { paintRaf = 0; paintPreview(); };
  if (!raf) { run(); return; }
  paintRaf = raf(run);
}

function rebuildStudio(): void {
  if (!host || !context) return;
  host.innerHTML = studioHTML();
  syncFields();
  paintPreview();
}

function applyTemplate(id: string | null): void {
  if (!id) return;
  if ((SHARE_TEMPLATE_IDS as readonly string[]).indexOf(id) < 0) return;
  config = { ...config, template: id as AnnualShareTemplateId };
  syncTiles();
  schedulePreview();
}

function resetToDefaults(): void {
  if (!context) return;
  config = normalizeShareConfig(defaultShareConfig(), context);
  rebuildStudio();
}

function applyTextInput(target: HTMLInputElement): void {
  const key = target.getAttribute('data-share-text');
  if (key === 'authorName') {
    config = applyShareAuthor(config, target.value);
    syncControls(false);
    return;
  }
  if (key === 'closingText') {
    config = applyShareClosing(config, target.value);
    return;
  }
}

function onHostChange(event: any): void {
  if (!host || !context) return;
  const target = event.target as HTMLInputElement | null;
  if (!target || !target.getAttribute) return;
  const block = target.getAttribute('data-share-block');
  if (block) {
    config = applyShareBlock(config, block as AnnualShareBlockKey, !!target.checked, context);
    syncControls(true);
    schedulePreview();
    return;
  }
  const stat = target.getAttribute('data-share-stat');
  if (stat) {
    config = toggleShareStat(config, stat as any, !!target.checked);
    schedulePreview();
    return;
  }
  const word = target.getAttribute('data-share-word');
  if (word) {
    config = toggleShareWord(config, word, !!target.checked);
    schedulePreview();
    return;
  }
  const badge = target.getAttribute('data-share-badge');
  if (badge) {
    config = toggleShareBadge(config, badge, !!target.checked);
    schedulePreview();
    return;
  }
  if (target.getAttribute('data-share-text')) {
    applyTextInput(target);
    schedulePreview();
  }
}

function onHostInput(event: any): void {
  if (!host || !context) return;
  const target = event.target as HTMLInputElement | null;
  if (!target || !target.getAttribute) return;
  if (!target.getAttribute('data-share-text')) return;
  applyTextInput(target);
  syncControls(false);
  schedulePreview();
}

function onHostClick(event: any): void {
  if (!host) return;
  const target = event.target as Element | null;
  if (!target || !target.closest) return;
  const actionEl = target.closest('[data-share-action]');
  if (actionEl) {
    const action = actionEl.getAttribute('data-share-action');
    if (action === 'close') { closeAnnualShare(); return; }
    if (action === 'save') { saveShareImage(); return; }
    if (action === 'reset') { resetToDefaults(); return; }
  }
  const tile = target.closest('[data-share-template]');
  if (tile) { applyTemplate(tile.getAttribute('data-share-template')); return; }
  if (target === host || target.classList.contains('aus-sh')) { closeAnnualShare(); }
}

function bindHost(): void {
  if (!host) return;
  const el = host as any;
  if (el.dataset && el.dataset.shareBound) return;
  if (el.dataset) el.dataset.shareBound = '1';
  el.addEventListener('click', onHostClick);
  el.addEventListener('change', onHostChange);
  el.addEventListener('input', onHostInput);
}

function saveShareImage(): void {
  if (!host || !report) return;
  const canvas = host.querySelector('[data-share-canvas]') as HTMLCanvasElement | null;
  if (!canvas) return;
  const doc = docRef || (typeof document !== 'undefined' ? document : null);
  if (!doc) return;
  const name = (Number(report.year) || 2026) + '-年度报告-分享卡.png';
  const trigger = (href: string) => {
    const a = doc.createElement('a');
    a.href = href;
    a.download = name;
    a.rel = 'noopener';
    const body = doc.body;
    if (body) body.appendChild(a);
    a.click();
    if (a.parentNode) a.parentNode.removeChild(a);
  };
  const toBlob = (canvas as any).toBlob;
  if (typeof toBlob === 'function') {
    try {
      toBlob.call(canvas, (blob: Blob | null) => {
        if (!blob) return;
        try {
          const url = URL.createObjectURL(blob);
          trigger(url);
          setTimeout(() => { try { URL.revokeObjectURL(url); } catch { /* 忽略 */ } }, 4000);
        } catch {
          /* 对象地址失败就什么都不做 */
        }
      }, 'image/png');
      return;
    } catch {
      /* 落到 data URL 兜底 */
    }
  }
  try { trigger(canvas.toDataURL('image/png')); } catch { /* 导出失败时保持预览 */ }
}

function onKeyDown(event: any): void {
  if (!open) return;
  if (event && (event.key === 'Escape' || event.key === 'Esc')) {
    event.preventDefault && event.preventDefault();
    closeAnnualShare();
  }
}

/* ---------------------------------- 对外接口 ---------------------------------- */

export function openAnnualShare(src: AnnualShareSource): void {
  const doc = ((typeof window !== 'undefined' ? (window.parent as any) : null)?.document || (typeof document !== 'undefined' ? document : null)) as Document | null;
  if (!doc) return;
  const layer = doc.getElementById('aus-annual-share') as HTMLElement | null;
  if (!layer) return;
  docRef = doc;
  host = layer;
  report = src.report;
  tavern = src.tavern || null;
  pendingTavern = !!src.pendingTavern;
  context = shareContextOf(src.report, tavern);
  config = normalizeShareConfig(null, context);
  open = true;
  layer.hidden = false;
  bindHost();
  rebuildStudio();
  if (escDoc) escDoc.removeEventListener('keydown', onKeyDown);
  escDoc = doc;
  doc.addEventListener('keydown', onKeyDown);
}

export function closeAnnualShare(): void {
  if (escDoc) { try { escDoc.removeEventListener('keydown', onKeyDown); } catch { /* 忽略 */ } }
  escDoc = null;
  if (host) { host.innerHTML = ''; host.hidden = true; }
  host = null;
  context = null;
  report = null;
  tavern = null;
  pendingTavern = false;
  config = defaultShareConfig();
  open = false;
  if (paintRaf) { try { (typeof cancelAnimationFrame === 'function') && cancelAnimationFrame(paintRaf); } catch { /* 忽略 */ } paintRaf = 0; }
}

export function isAnnualShareOpen(): boolean {
  return open;
}

export function syncAnnualShareSource(src: AnnualShareSource): void {
  report = src.report;
  tavern = src.tavern || null;
  pendingTavern = !!src.pendingTavern;
  if (!open || !host || !src.report) return;
  context = shareContextOf(src.report, tavern);
  config = normalizeShareConfig(config, context);
  rebuildStudio();
}
