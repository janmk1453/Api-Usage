/**
 * 年度报告分享卡工作室：canvas 自绘长图（宽度可调、高度随内容增长）+ 可自定义的编辑面板。
 *
 * - 参考本地「分享卡自由工坊」：文案、数据块、标签块、外观与画布分区编辑，改动立刻重画预览；
 * - 只读年度报告与酒馆年度数据，不新增采集；草稿只存本机（读写走 data/annual-share 的草稿函数）；
 * - 画布是独立视觉系统，色板写在 TEMPLATES 里（canvas 用不了 CSS 变量）；
 * - 预览用 data URL 方便手机长按保存；保存走 <a download>，复制走 Clipboard API，失败给提示。
 */
import { esc } from '../utils/date';
import { icon } from './icons';
import {
  SHARE_BG_OPACITY_MAX,
  SHARE_BG_OPACITY_MIN,
  SHARE_COLOR_KEYS,
  SHARE_COPY_LIMIT,
  SHARE_FONT_IDS,
  SHARE_FONT_NAMES,
  SHARE_MAX_CHIPS,
  SHARE_MAX_ITEMS,
  SHARE_PADDING_MAX,
  SHARE_PADDING_MIN,
  SHARE_SCALE_MAX,
  SHARE_SCALE_MIN,
  SHARE_SIGNATURE_MAX,
  SHARE_TEMPLATE_IDS,
  SHARE_TEMPLATE_NAMES,
  SHARE_WIDTH_DEFAULT,
  SHARE_WIDTH_MAX,
  SHARE_WIDTH_MIN,
  clearShareDraft,
  defaultShareConfig,
  normalizeShareConfig,
  readShareDraft,
  shareContextOf,
  writeShareDraft,
  type AnnualShareColorKey,
  type AnnualShareColors,
  type AnnualShareConfig,
  type AnnualShareCopyKey,
  type AnnualShareFontId,
  type AnnualShareItem,
  type AnnualShareItemId,
  type AnnualShareTemplateId,
  type ShareContext,
} from '../data/annual-share';
import type { AnnualReport } from '../data/annual-report';
import type { AnnualTavernData } from '../data/tavern-year';

export interface AnnualShareSource {
  report: AnnualReport;
  tavern: AnnualTavernData | null;
  pendingTavern: boolean;
}

const GLYPH_FONT = "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
const FONT_STACKS: Record<AnnualShareFontId, string> = {
  sans: "'PingFang SC','Microsoft YaHei','Noto Sans SC','Hiragino Sans GB',system-ui,-apple-system,sans-serif",
  serif: "'Songti SC','Noto Serif SC',SimSun,serif",
  kai: "KaiTi,STKaiti,'Kaiti SC',serif",
  mono: "'SFMono-Regular',Menlo,Consolas,'Courier New',monospace",
};

const COLOR_LABELS: Record<AnnualShareColorKey, string> = {
  bg1: '背景起始',
  bg2: '背景结束',
  accent: '强调色',
  ink: '主文字',
  muted: '次要文字',
  closing: '结语颜色',
};

interface ShareTemplate {
  bg: [string, string, string];
  ink: string;
  muted: string;
  accent: [string, string, string];
  closing: string;
  glyph: string;
  decoration: 'halo' | 'paper' | 'ticket' | 'grid';
  font: AnnualShareFontId;
  swatch: string;
}

const TEMPLATES: Record<AnnualShareTemplateId, ShareTemplate> = {
  neon: {
    bg: ['#0b0818', '#241242', '#3a1250'],
    ink: '#f7f3ff',
    muted: '#b6abd9',
    accent: ['#ff9a66', '#ff4f9a', '#a78bfa'],
    closing: '#8be9fd',
    glyph: '🌌',
    decoration: 'halo',
    font: 'sans',
    swatch: 'linear-gradient(135deg,#0b0818,#2d1552 55%,#6a1e6f)',
  },
  paper: {
    bg: ['#fffdf8', '#f6ecdd', '#efd9bd'],
    ink: '#201b15',
    muted: '#7b6a55',
    accent: ['#f26b3a', '#ef4f8b', '#7b5cff'],
    closing: '#2f6f4f',
    glyph: '🌾',
    decoration: 'paper',
    font: 'serif',
    swatch: 'linear-gradient(135deg,#fffdf8,#f3e4cf 60%,#efd7bd)',
  },
  ticket: {
    bg: ['#f5efe4', '#e9dfcd', '#e1d5be'],
    ink: '#2b241b',
    muted: '#7a6a55',
    accent: ['#c2410c', '#b45309', '#8a5a2b'],
    closing: '#8a2c0a',
    glyph: '🎫',
    decoration: 'ticket',
    font: 'mono',
    swatch: 'repeating-linear-gradient(135deg,#f5efe4 0 10px,#e6ddcc 10px 20px)',
  },
  grid: {
    bg: ['#03141c', '#05212a', '#03202a'],
    ink: '#e9fbff',
    muted: '#8fb6c4',
    accent: ['#3de0c1', '#3aa0ff', '#a78bfa'],
    closing: '#7ef9d8',
    glyph: '🛸',
    decoration: 'grid',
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
  glyph: string;
  decoration: 'halo' | 'paper' | 'ticket' | 'grid';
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

function resolveTheme(cfg: AnnualShareConfig): ShareTheme {
  const tpl = TEMPLATES[cfg.template] || TEMPLATES.neon;
  const custom = cfg.colors;
  const ink = custom ? custom.ink : tpl.ink;
  return {
    bg: custom ? [custom.bg1, custom.bg2, custom.bg2] : tpl.bg,
    ink,
    muted: custom ? custom.muted : tpl.muted,
    accent: custom ? [custom.accent, custom.accent, custom.accent] : tpl.accent,
    closing: custom ? custom.closing : tpl.closing,
    surface: hexToRgba(ink, 0.07),
    line: hexToRgba(ink, 0.16),
    glyph: tpl.glyph,
    decoration: tpl.decoration,
    font: FONT_STACKS[cfg.font] || FONT_STACKS.sans,
  };
}

/** 六色调色盘当前值：自定义配色优先，否则取所选样式的色板 */
function themeColorsOf(cfg: AnnualShareConfig): AnnualShareColors {
  const theme = resolveTheme(cfg);
  return {
    bg1: theme.bg[0],
    bg2: theme.bg[1],
    accent: theme.accent[0],
    ink: theme.ink,
    muted: theme.muted,
    closing: theme.closing,
  };
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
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

/** 按最大宽度逐字换行（中英文都能断），返回每行文本 */
function wrapText(ctx: CanvasRenderingContext2D, text: string, weight: string, size: number, family: string, maxW: number): string[] {
  const out: string[] = [];
  const limit = Math.max(24, maxW);
  setFont(ctx, weight, size, family);
  for (const paragraph of String(text == null ? '' : text).split(/\n/)) {
    if (!paragraph) { out.push(''); continue; }
    let line = '';
    for (const ch of Array.from(paragraph)) {
      const next = line + ch;
      if (line && ctx.measureText(next).width > limit) { out.push(line); line = ch; }
      else line = next;
    }
    if (line) out.push(line);
  }
  return out;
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

/* ---------------------------------- 卡片布局与绘制 ---------------------------------- */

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
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  count: string;
  fs: number;
  cs: number;
  padX: number;
  innerGap: number;
  tw: number;
}

type CardOp = TextOp | ChipOp;

interface CardLayout {
  W: number;
  H: number;
  M: number;
  U: number;
  ops: CardOp[];
}

const LAYOUT_MIN_HEIGHT = 1200;

function layoutCard(ctx: CanvasRenderingContext2D, W: number, cfg: AnnualShareConfig, theme: ShareTheme, items: AnnualShareItem[]): CardLayout {
  const U = (W / SHARE_WIDTH_DEFAULT) * cfg.scale;
  const M = Math.min(Math.max(cfg.padding, 16), Math.max(16, Math.min(240, (W - 160) / 2)));
  const CW = Math.max(40, W - M * 2);
  const family = theme.font;
  const ops: CardOp[] = [];
  const text = (t: string, x: number, y: number, weight: string, size: number, color: string, extra?: Partial<TextOp>) => {
    ops.push({ type: 'text', text: t, x, y, weight, size, color, ...(extra || {}) });
  };
  const headMax = CW - (cfg.planet ? Math.min(CW * 0.34, 230 * U) : 0);
  let y = M;
  if (cfg.eyebrow.trim()) {
    const fitted = fitText(ctx, cfg.eyebrow.trim(), '700', 34 * U, family, CW, 18 * U);
    text(fitted.text, M, y, '700', fitted.size, theme.accent[0]);
    y += fitted.size * 1.35 + 18 * U;
  }
  if (cfg.title.trim()) {
    const titleSize = 132 * U;
    for (const line of wrapText(ctx, cfg.title.trim(), '900', titleSize, family, headMax)) {
      if (!line) continue;
      text(line, M, y, '900', titleSize, theme.ink, { grad: theme.accent });
      y += titleSize * 1.08;
    }
    y += 14 * U;
  }
  if (cfg.subtitle.trim()) {
    const subSize = 40 * U;
    for (const line of wrapText(ctx, cfg.subtitle.trim(), '500', subSize, family, CW)) {
      if (!line) { y += subSize * 0.6; continue; }
      text(line, M, y, '500', subSize, theme.muted);
      y += subSize * 1.45;
    }
    y += 10 * U;
  }
  if (cfg.signature.trim()) {
    const sigSize = 32 * U;
    for (const line of wrapText(ctx, '—— ' + cfg.signature.trim(), '600', sigSize, family, CW)) {
      if (!line) continue;
      text(line, M, y, '600', sigSize, theme.muted);
      y += sigSize * 1.45;
    }
  }
  y += 34 * U;
  if (items.length) {
    const cols = items.length > 1 ? 2 : 1;
    const gapX = 40 * U;
    const gapY = 44 * U;
    const cellW = cols === 2 ? (CW - gapX) / 2 : CW;
    for (let i = 0; i < items.length; i += cols) {
      let rowH = 0;
      for (let c = 0; c < cols; c++) {
        const item = items[i + c];
        if (!item) continue;
        const x = M + c * (cellW + gapX);
        const valueText = item.unit ? item.value + ' ' + item.unit : item.value;
        const fitted = fitText(ctx, valueText, '900', 84 * U, family, cellW, 32 * U);
        const labelLines = item.label.trim() ? wrapText(ctx, item.label.trim(), '600', 28 * U, family, cellW) : [];
        const cellH = fitted.size * 1.12 + 8 * U + labelLines.length * 28 * U * 1.35;
        rowH = Math.max(rowH, cellH);
        text(fitted.text, x, y, '900', fitted.size, theme.ink);
        let ly = y + fitted.size * 1.12 + 8 * U;
        for (const line of labelLines) {
          if (line) text(line, x, ly, '600', 28 * U, theme.accent[1] || theme.accent[0]);
          ly += 28 * U * 1.35;
        }
      }
      y += rowH + gapY;
    }
    y += 8 * U;
  }
  const chips = cfg.chips.filter((c) => c.text.trim());
  if (chips.length) {
    if (cfg.chipsTitle.trim()) {
      text(cfg.chipsTitle.trim(), M, y, '600', 30 * U, theme.accent[0]);
      y += 30 * U * 1.4 + 12 * U;
    }
    const fs = 34 * U;
    const cs = 26 * U;
    const padX = 22 * U;
    const innerGap = 10 * U;
    const gap = 14 * U;
    const chipH = 62 * U;
    let cx = M;
    for (const chip of chips) {
      setFont(ctx, '700', fs, family);
      const tw = ctx.measureText(chip.text).width;
      setFont(ctx, '500', cs, family);
      const cw = chip.count.trim() ? ctx.measureText(chip.count).width : 0;
      const w = Math.min(CW, padX * 2 + tw + (cw ? innerGap + cw : 0));
      if (cx > M && cx + w > M + CW) { cx = M; y += chipH + gap; }
      ops.push({ type: 'chip', x: cx, y, w, h: chipH, text: chip.text, count: chip.count.trim(), fs, cs, padX, innerGap, tw });
      cx += w + gap;
    }
    y += chipH + 40 * U;
  }
  if (cfg.closing.trim()) {
    const fs = 38 * U;
    for (const paragraph of cfg.closing.split('\n')) {
      if (!paragraph.trim()) { y += fs * 0.7; continue; }
      for (const line of wrapText(ctx, paragraph.trim(), '500', fs, family, CW)) {
        if (!line) continue;
        text(line, M, y, '500', fs, theme.closing);
        y += fs * 1.5;
      }
    }
    y += 18 * U;
  }
  if (cfg.footer.trim()) {
    y += 22 * U;
    const fs = 24 * U;
    text(cfg.footer.trim(), W - M, y, '400', fs, hexToRgba(theme.muted, 0.78), { align: 'right' });
    y += fs * 1.4;
  }
  y += M;
  const H = Math.max(Math.round(y), Math.round(LAYOUT_MIN_HEIGHT * U));
  return { W, H, M, U, ops };
}

function paintBackground(ctx: CanvasRenderingContext2D, cfg: AnnualShareConfig, theme: ShareTheme, L: CardLayout, bgImage: HTMLImageElement | null): void {
  const W = L.W;
  const H = L.H;
  const M = L.M;
  const U = L.U;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, theme.bg[0]);
  g.addColorStop(0.55, theme.bg[1]);
  g.addColorStop(1, theme.bg[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (cfg.bgImage && bgImage) {
    const iw = bgImage.naturalWidth || bgImage.width || 1;
    const ih = bgImage.naturalHeight || bgImage.height || 1;
    const sc = Math.max(W / iw, H / ih);
    ctx.save();
    ctx.globalAlpha = cfg.bgImageOpacity;
    try { ctx.drawImage(bgImage, (W - iw * sc) / 2, (H - ih * sc) / 2, iw * sc, ih * sc); } catch { /* 画不上就当没有背景图 */ }
    ctx.restore();
  }
  if (theme.decoration === 'halo') {
    ctx.save();
    ctx.globalAlpha = 0.3;
    const h1 = ctx.createRadialGradient(W * 0.88, 140 * U, 0, W * 0.88, 140 * U, 620 * U);
    h1.addColorStop(0, theme.accent[1]);
    h1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = h1;
    ctx.beginPath(); ctx.arc(W * 0.88, 140 * U, 620 * U, 0, Math.PI * 2); ctx.fill();
    const h2 = ctx.createRadialGradient(90 * U, H - 130 * U, 0, 90 * U, H - 130 * U, 540 * U);
    h2.addColorStop(0, theme.accent[2]);
    h2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = h2;
    ctx.beginPath(); ctx.arc(90 * U, H - 130 * U, 540 * U, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (theme.decoration === 'paper') {
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = Math.max(1, 2 * U);
    ctx.beginPath(); ctx.moveTo(M, 172 * U); ctx.lineTo(W - M, 172 * U); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(M, H - 140 * U); ctx.lineTo(W - M, H - 140 * U); ctx.stroke();
    ctx.fillStyle = theme.accent[0];
    ctx.beginPath(); ctx.arc(W - M - 12 * U, 106 * U, 9 * U, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = theme.accent[1];
    ctx.beginPath(); ctx.arc(W - M - 40 * U, 106 * U, 5 * U, 0, Math.PI * 2); ctx.fill();
  } else if (theme.decoration === 'grid') {
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = Math.max(1, 1.2 * U);
    const step = Math.max(48, 72 * U);
    for (let gx = 0; gx <= W; gx += step) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (let gy = 0; gy <= H; gy += step) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    ctx.strokeStyle = theme.accent[0];
    ctx.lineWidth = Math.max(2, 5 * U);
    const c = 62 * U;
    ctx.beginPath(); ctx.moveTo(34 * U + c, 34 * U); ctx.lineTo(34 * U, 34 * U); ctx.lineTo(34 * U, 34 * U + c); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - 34 * U - c, H - 34 * U); ctx.lineTo(W - 34 * U, H - 34 * U); ctx.lineTo(W - 34 * U, H - 34 * U - c); ctx.stroke();
  } else if (theme.decoration === 'ticket') {
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = Math.max(1, 3 * U);
    ctx.setLineDash([12 * U, 14 * U]);
    ctx.beginPath(); ctx.moveTo(M, 172 * U); ctx.lineTo(W - M, 172 * U); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(M, H - 140 * U); ctx.lineTo(W - M, H - 140 * U); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = theme.bg[0];
    const r = 30 * U;
    ctx.beginPath(); ctx.arc(0, H - 140 * U, r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W, H - 140 * U, r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 172 * U, r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W, 172 * U, r, 0, Math.PI * 2); ctx.fill();
  }
  if (cfg.stars) {
    let seed = 20260101;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const count = Math.max(50, Math.min(620, Math.round(260 * (W * H) / (SHARE_WIDTH_DEFAULT * 1600))));
    ctx.save();
    for (let i = 0; i < count; i++) {
      ctx.globalAlpha = 0.15 + rnd() * 0.7;
      ctx.fillStyle = rnd() > 0.75 ? theme.accent[0] : '#ffffff';
      const sx = rnd() * W;
      const sy = rnd() * H;
      const sr = rnd() * 2.4 + 0.6;
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  if (cfg.planet) {
    const pr = Math.min(64 * U, W * 0.085);
    if (pr > 4) drawPlanet(ctx, W - M - pr * 0.9, M + pr, pr, theme.accent[0]);
  }
  if (cfg.watermark) {
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.textAlign = 'center';
    ctx.font = '400 ' + 420 * U + 'px ' + GLYPH_FONT;
    ctx.fillText(theme.glyph, W - 250 * U, 540 * U);
    ctx.restore();
  }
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

function paintOps(ctx: CanvasRenderingContext2D, L: CardLayout, theme: ShareTheme): void {
  ctx.textBaseline = 'top';
  for (const op of L.ops) {
    if (op.type === 'text') {
      setFont(ctx, op.weight, op.size, theme.font);
      ctx.textAlign = op.align || 'left';
      if (op.grad) {
        const w = Math.max(60, ctx.measureText(op.text).width);
        const g = ctx.createLinearGradient(op.x, 0, op.x + w, 0);
        g.addColorStop(0, op.grad[0]);
        g.addColorStop(0.55, op.grad[1]);
        g.addColorStop(1, op.grad[2]);
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = op.color;
      }
      ctx.fillText(op.text, op.x, op.y);
    } else {
      roundRectPath(ctx, op.x, op.y, op.w, op.h, op.h / 2);
      ctx.fillStyle = hexToRgba(theme.accent[0], 0.1);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(theme.accent[0], 0.32);
      ctx.lineWidth = Math.max(1, 2 * L.U);
      ctx.stroke();
      ctx.textAlign = 'left';
      setFont(ctx, '700', op.fs, theme.font);
      ctx.fillStyle = theme.ink;
      ctx.fillText(op.text, op.x + op.padX, op.y + (op.h - op.fs) / 2 - op.fs * 0.04);
      if (op.count) {
        setFont(ctx, '500', op.cs, theme.font);
        ctx.fillStyle = theme.accent[0];
        ctx.fillText(op.count, op.x + op.padX + op.tw + op.innerGap, op.y + (op.h - op.cs) / 2);
      }
    }
  }
}

/**
 * 把一张分享卡画进给定 canvas：先量出排版与自适应高度，再定尺寸绘制。
 * 只读传入的报告与配置；背景图由调用方传进来，拿不到就按无背景图画。
 */
export function paintShareCard(canvas: HTMLCanvasElement, src: AnnualShareSource, cfg: AnnualShareConfig, context: ShareContext, bgImage?: HTMLImageElement | null): void {
  const theme = resolveTheme(cfg);
  const W = Math.round(Math.min(SHARE_WIDTH_MAX, Math.max(SHARE_WIDTH_MIN, cfg.width || SHARE_WIDTH_DEFAULT)));
  const itemMap = new Map<string, AnnualShareItem>();
  for (const item of context?.items || []) itemMap.set(item.id, item);
  const chosen: AnnualShareItem[] = [];
  for (const id of cfg.items || []) {
    const item = itemMap.get(id);
    if (item) chosen.push(item);
  }
  const probe = canvas.getContext('2d');
  if (!probe) return;
  const L = layoutCard(probe, W, cfg, theme, chosen);
  canvas.width = L.W;
  canvas.height = L.H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  try {
    paintBackground(ctx, cfg, theme, L, bgImage || null);
    paintOps(ctx, L, theme);
  } catch {
    /* 画布环境异常时保持上一帧预览，不让工作室整体崩掉 */
  }
}

/* ---------------------------------- 工作室界面 ---------------------------------- */

function itemsListHTML(context: ShareContext, cfg: AnnualShareConfig): string {
  const map = new Map<string, AnnualShareItem>();
  for (const item of context.items) map.set(item.id, item);
  return cfg.items.map((id) => {
    const item = map.get(id);
    if (!item) return '';
    return '<div class="aus-share-row-item" data-share-item="' + esc(id) + '">'
      + '<span class="aus-share-row-label">' + esc(item.label) + '</span>'
      + '<span class="aus-share-row-value">' + esc(item.value) + (item.unit ? ' ' + esc(item.unit) : '') + '</span>'
      + '<button type="button" class="aus-share-iconbtn" data-share-item-act="up" aria-label="上移">↑</button>'
      + '<button type="button" class="aus-share-iconbtn" data-share-item-act="down" aria-label="下移">↓</button>'
      + '<button type="button" class="aus-share-iconbtn is-del" data-share-item-act="del" aria-label="移除">✕</button>'
      + '</div>';
  }).join('');
}

function itemsAddsHTML(context: ShareContext, cfg: AnnualShareConfig): string {
  return context.items
    .filter((item) => cfg.items.indexOf(item.id) < 0)
    .map((item) => '<button type="button" class="aus-share-add" data-share-item-add="' + esc(item.id) + '">＋ ' + esc(item.label) + '<i>' + esc(item.value) + '</i></button>')
    .join('');
}

function chipsListHTML(cfg: AnnualShareConfig): string {
  return cfg.chips.map((chip, index) => '<div class="aus-share-row-item" data-share-chip-index="' + index + '">'
    + '<span class="aus-share-row-label">' + esc(chip.text) + '</span>'
    + '<span class="aus-share-row-value">' + esc(chip.count || '') + '</span>'
    + '<button type="button" class="aus-share-iconbtn" data-share-chip-act="up" aria-label="上移">↑</button>'
    + '<button type="button" class="aus-share-iconbtn" data-share-chip-act="down" aria-label="下移">↓</button>'
    + '<button type="button" class="aus-share-iconbtn is-del" data-share-chip-act="del" aria-label="移除">✕</button>'
    + '</div>').join('');
}

function chipsAddsHTML(context: ShareContext, cfg: AnnualShareConfig): string {
  if (cfg.chips.length >= SHARE_MAX_CHIPS) return '';
  const chosen = new Set(cfg.chips.map((c) => c.text));
  return context.chips
    .map((chip, index) => ({ chip, index }))
    .filter((entry) => !chosen.has(entry.chip.text))
    .map((entry) => '<button type="button" class="aus-share-add" data-share-chip-add="' + entry.index + '">＋ ' + esc(entry.chip.text)
      + (entry.chip.count ? '<i>' + esc(entry.chip.count) + '</i>' : '') + '</button>')
    .join('');
}

function studioHTML(src: AnnualShareSource, context: ShareContext, cfg: AnnualShareConfig): string {
  const year = esc(src.report?.year || 2026);
  const tiles = SHARE_TEMPLATE_IDS.map((id) => {
    const active = id === cfg.template;
    return '<button type="button" class="aus-share-tile' + (active ? ' is-active' : '') + '" data-share-template="' + id + '" aria-pressed="' + (active ? 'true' : 'false') + '" title="' + esc(SHARE_TEMPLATE_NAMES[id]) + '">'
      + '<span class="aus-share-tile-swatch" style="background:' + TEMPLATES[id].swatch + '"></span>'
      + '<span class="aus-share-tile-name">' + esc(SHARE_TEMPLATE_NAMES[id]) + '</span></button>';
  }).join('');
  const colors = themeColorsOf(cfg);
  const colorInputs = SHARE_COLOR_KEYS.map((key) => '<label class="aus-share-color"><span>' + esc(COLOR_LABELS[key]) + '</span>'
    + '<input type="color" data-share-color="' + key + '" value="' + esc(colors[key]) + '"></label>').join('');
  const fontOptions = SHARE_FONT_IDS.map((id) => '<option value="' + id + '"' + (id === cfg.font ? ' selected' : '') + '>' + esc(SHARE_FONT_NAMES[id]) + '</option>').join('');
  const pendingNote = src.pendingTavern
    ? '<div class="aus-share-note" data-share-note>酒馆聊天数据还在统计，热词 / 重选 / 角色台词这些稍后会自动补上。</div>'
    : '';
  const field = (key: AnnualShareCopyKey, label: string, placeholder: string) => '<label class="aus-share-field"><span>' + label + '</span>'
    + '<input type="text" data-share-text="' + key + '" maxlength="' + SHARE_COPY_LIMIT[key] + '" placeholder="' + esc(placeholder) + '" value="' + esc(cfg[key]) + '"></label>';
  return '<div class="aus-share" role="dialog" aria-modal="true" aria-label="生成年度分享卡">'
    + '<div class="aus-share-sheet">'
    + '<div class="aus-share-head">'
    + '<div class="aus-share-heading"><div class="aus-share-kicker">' + year + ' · 分享卡工坊</div><div class="aus-share-title">做一张只属于你的年度卡片</div></div>'
    + '<div class="aus-share-tools">'
    + '<button type="button" class="aus-share-mini" data-share-action="reset">恢复默认</button>'
    + '<button type="button" class="aus-share-mini" data-share-action="export">导出模板</button>'
    + '<button type="button" class="aus-share-mini" data-share-action="import">导入模板</button>'
    + '<button type="button" class="aus-share-close" data-share-action="close" aria-label="关闭">' + icon('close', 18) + '</button>'
    + '</div></div>'
    + '<div class="aus-share-body">'
    + '<div class="aus-share-preview-col">'
    + '<div class="aus-share-preview-wrap"><img class="aus-share-preview" alt="年度分享卡预览" /></div>'
    + '<div class="aus-share-dims" data-share-dims>—</div>'
    + '<div class="aus-share-msg" data-share-msg aria-live="polite">手机端也可以长按预览图保存</div>'
    + '<div class="aus-share-actions">'
    + '<button type="button" class="aus-share-btn aus-share-btn-primary" data-share-action="save">保存图片</button>'
    + '<button type="button" class="aus-share-btn aus-share-btn-ghost" data-share-action="copy">复制图片</button>'
    + '</div>'
    + '<input class="aus-share-file" data-share-bgfile type="file" accept="image/png,image/jpeg,image/webp" />'
    + '<input class="aus-share-file" data-share-templatefile type="file" accept="application/json,.json" />'
    + '</div>'
    + '<div class="aus-share-controls">'
    + '<details class="aus-share-sec" open><summary>样式<em>四套底子，细节还能接着改</em></summary><div class="aus-share-sec-body">'
    + '<div class="aus-share-tiles">' + tiles + '</div>'
    + '</div></details>'
    + '<details class="aus-share-sec"><summary>文案<em>顶部小标 · 主标题 · 副标题 · 署名 · 结语 · 页脚</em></summary><div class="aus-share-sec-body">'
    + field('eyebrow', '顶部小标', '比如 API USAGE · 2026')
    + field('title', '主标题（字最大）', '比如 2026')
    + field('subtitle', '副标题', '比如 年度关键词 · 深夜诗人')
    + '<label class="aus-share-field"><span>署名（可留空）</span><input type="text" data-share-text="signature" maxlength="' + SHARE_SIGNATURE_MAX + '" placeholder="比如 @你的名字" value="' + esc(cfg.signature) + '"></label>'
    + '<label class="aus-share-field"><span>结语（可多行）</span><textarea data-share-text="closing" rows="3" maxlength="' + SHARE_COPY_LIMIT.closing + '">' + esc(cfg.closing) + '</textarea></label>'
    + field('footer', '页脚（可留空）', '比如 Api-Usage · 年度报告')
    + '</div></details>'
    + '<details class="aus-share-sec"><summary>数据块<em>摆哪几项、什么顺序由你定，最多 ' + SHARE_MAX_ITEMS + ' 项</em></summary><div class="aus-share-sec-body">'
    + '<div class="aus-share-list" data-share-list="items">' + itemsListHTML(context, cfg) + '</div>'
    + '<div class="aus-share-adds" data-share-adds="items">' + itemsAddsHTML(context, cfg) + '</div>'
    + '<div class="aus-share-note"><span data-share-item-count>' + cfg.items.length + '/' + SHARE_MAX_ITEMS + '</span> 项已选</div>'
    + '</div></details>'
    + '<details class="aus-share-sec"><summary>标签块<em>年度热词与人格标签，可选可排序，最多 ' + SHARE_MAX_CHIPS + ' 个</em></summary><div class="aus-share-sec-body">'
    + field('chipsTitle', '标签区标题（留空则不显示）', '比如 年度热词')
    + '<div class="aus-share-list" data-share-list="chips">' + chipsListHTML(cfg) + '</div>'
    + '<div class="aus-share-adds" data-share-adds="chips">' + chipsAddsHTML(context, cfg) + '</div>'
    + '<div class="aus-share-note"><span data-share-chip-count>' + cfg.chips.length + '/' + SHARE_MAX_CHIPS + '</span> 个已选</div>'
    + pendingNote
    + '</div></details>'
    + '<details class="aus-share-sec"><summary>外观与画布<em>字体、宽度、留白、字号、配色、装饰、背景图</em></summary><div class="aus-share-sec-body">'
    + '<div class="aus-share-two">'
    + '<label class="aus-share-field"><span>字体</span><select data-share-font>' + fontOptions + '</select></label>'
    + '<label class="aus-share-field"><span>画布宽度（px）</span><input type="number" data-share-width min="' + SHARE_WIDTH_MIN + '" max="' + SHARE_WIDTH_MAX + '" step="20" value="' + cfg.width + '"></label>'
    + '</div>'
    + '<label class="aus-share-field"><span>左右留白<em data-share-out="padding">' + cfg.padding + 'px</em></span><input type="range" data-share-range="padding" min="' + SHARE_PADDING_MIN + '" max="' + SHARE_PADDING_MAX + '" step="4" value="' + cfg.padding + '"></label>'
    + '<label class="aus-share-field"><span>整体字号<em data-share-out="scale">' + cfg.scale.toFixed(2) + '×</em></span><input type="range" data-share-range="scale" min="' + SHARE_SCALE_MIN + '" max="' + SHARE_SCALE_MAX + '" step="0.05" value="' + cfg.scale + '"></label>'
    + '<div class="aus-share-swatches">' + colorInputs + '</div>'
    + '<div class="aus-share-flags">'
    + '<label class="aus-share-check"><input type="checkbox" data-share-flag="stars"' + (cfg.stars ? ' checked' : '') + '> 星空粒子</label>'
    + '<label class="aus-share-check"><input type="checkbox" data-share-flag="planet"' + (cfg.planet ? ' checked' : '') + '> Q 版星球</label>'
    + '<label class="aus-share-check"><input type="checkbox" data-share-flag="watermark"' + (cfg.watermark ? ' checked' : '') + '> 大表情水印</label>'
    + '<button type="button" class="aus-share-mini" data-share-action="colors-follow">配色跟随样式</button>'
    + '</div>'
    + '<div class="aus-share-bgline">'
    + '<img class="aus-share-bgthumb' + (cfg.bgImage ? '' : ' is-hidden') + '" data-share-bgthumb alt="背景图"' + (cfg.bgImage ? ' src="' + esc(cfg.bgImage) + '"' : '') + '>'
    + '<button type="button" class="aus-share-mini" data-share-action="pick-bg">选择背景图</button>'
    + '<button type="button" class="aus-share-mini" data-share-action="clear-bg">移除背景图</button>'
    + '</div>'
    + '<label class="aus-share-field"><span>背景图不透明度<em data-share-out="bgImageOpacity">' + Math.round(cfg.bgImageOpacity * 100) + '%</em></span><input type="range" data-share-range="bgImageOpacity" min="' + SHARE_BG_OPACITY_MIN + '" max="' + SHARE_BG_OPACITY_MAX + '" step="0.05" value="' + cfg.bgImageOpacity + '"></label>'
    + '<div class="aus-share-note">背景图只在本机浏览器里处理，不上传。改动会自动存在这台设备上，换设备前记得先「导出模板」。</div>'
    + '</div></details>'
    + '</div>'
    + '</div>'
    + '</div>'
    + '</div>';
}

/* ---------------------------------- 模块状态与交互 ---------------------------------- */

let host: HTMLElement | null = null;
let docRef: Document | null = null;
let source: AnnualShareSource | null = null;
let context: ShareContext | null = null;
let config: AnnualShareConfig | null = null;
let liveCanvas: HTMLCanvasElement | null = null;
let open = false;
let escDoc: Document | null = null;
let bgImg: HTMLImageElement | null = null;
let bgKey = '';
let previewTimer: any = 0;
let saveTimer: any = 0;
let resetTimer: any = 0;
let resetArmed = false;

const ESC_HANDLER = (event: any) => {
  if (!open) return;
  if (event.key === 'Escape') {
    if (event.cancelable) event.preventDefault();
    closeAnnualShare();
  }
};

function setMsg(text: string): void {
  if (!host) return;
  const el = host.querySelector('[data-share-msg]');
  if (el) el.textContent = text;
}

function scheduleSave(): void {
  if (!config) return;
  try { clearTimeout(saveTimer); } catch {}
  saveTimer = setTimeout(() => {
    if (!config) return;
    if (!writeShareDraft(config)) setMsg('草稿太大没存下（多半是背景图），换设备前记得「导出模板」备份。');
  }, 400);
}

function ensureBg(): void {
  if (!config || !config.bgImage) { bgImg = null; bgKey = ''; return; }
  if (bgImg && bgKey === config.bgImage) return;
  const key = config.bgImage;
  try {
    const img = new Image();
    img.onload = () => {
      if (!config || config.bgImage !== key) return;
      bgImg = img;
      bgKey = key;
      paintPreview();
    };
    img.onerror = () => { bgImg = null; bgKey = ''; };
    img.src = key;
  } catch { /* 没有 Image 的环境就当没有背景图 */ }
}

function paintPreview(): void {
  if (!open || !host || !source || !context || !config) return;
  const doc = docRef || document;
  if (!liveCanvas) liveCanvas = doc.createElement('canvas');
  const image = (config.bgImage && bgImg && bgKey === config.bgImage) ? bgImg : null;
  paintShareCard(liveCanvas, source, config, context, image);
  const img = host.querySelector('.aus-share-preview') as HTMLImageElement | null;
  if (img) { try { img.src = liveCanvas.toDataURL('image/png'); } catch {} }
  const dims = host.querySelector('[data-share-dims]');
  if (dims) dims.textContent = liveCanvas.width + ' × ' + liveCanvas.height;
  ensureBg();
}

function schedulePreview(): void {
  try { clearTimeout(previewTimer); } catch {}
  previewTimer = setTimeout(() => {
    paintPreview();
    scheduleSave();
  }, 60);
}

function syncLists(): void {
  if (!host || !context || !config) return;
  const itemsBox = host.querySelector('[data-share-list="items"]');
  if (itemsBox) itemsBox.innerHTML = itemsListHTML(context, config);
  const itemsAdds = host.querySelector('[data-share-adds="items"]');
  if (itemsAdds) itemsAdds.innerHTML = itemsAddsHTML(context, config);
  const chipsBox = host.querySelector('[data-share-list="chips"]');
  if (chipsBox) chipsBox.innerHTML = chipsListHTML(config);
  const chipsAdds = host.querySelector('[data-share-adds="chips"]');
  if (chipsAdds) chipsAdds.innerHTML = chipsAddsHTML(context, config);
  const itemCount = host.querySelector('[data-share-item-count]');
  if (itemCount) itemCount.textContent = config.items.length + '/' + SHARE_MAX_ITEMS;
  const chipCount = host.querySelector('[data-share-chip-count]');
  if (chipCount) chipCount.textContent = config.chips.length + '/' + SHARE_MAX_CHIPS;
}

function syncAppearance(): void {
  if (!host || !config) return;
  host.querySelectorAll('[data-share-template]').forEach((el: any) => {
    const on = el.getAttribute('data-share-template') === config!.template;
    el.classList.toggle('is-active', on);
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const fontSel = host.querySelector('[data-share-font]') as HTMLSelectElement | null;
  if (fontSel) fontSel.value = config.font;
  const widthInput = host.querySelector('[data-share-width]') as HTMLInputElement | null;
  if (widthInput) widthInput.value = String(config.width);
  const colors = themeColorsOf(config);
  host.querySelectorAll('[data-share-color]').forEach((el: any) => {
    const key = el.getAttribute('data-share-color') as AnnualShareColorKey | null;
    if (key && colors[key]) el.value = colors[key];
  });
  const padRange = host.querySelector('[data-share-range="padding"]') as HTMLInputElement | null;
  if (padRange) padRange.value = String(config.padding);
  const scaleRange = host.querySelector('[data-share-range="scale"]') as HTMLInputElement | null;
  if (scaleRange) scaleRange.value = String(config.scale);
  const opacityRange = host.querySelector('[data-share-range="bgImageOpacity"]') as HTMLInputElement | null;
  if (opacityRange) opacityRange.value = String(config.bgImageOpacity);
  const padOut = host.querySelector('[data-share-out="padding"]');
  if (padOut) padOut.textContent = config.padding + 'px';
  const scaleOut = host.querySelector('[data-share-out="scale"]');
  if (scaleOut) scaleOut.textContent = config.scale.toFixed(2) + '×';
  const opacityOut = host.querySelector('[data-share-out="bgImageOpacity"]');
  if (opacityOut) opacityOut.textContent = Math.round(config.bgImageOpacity * 100) + '%';
  host.querySelectorAll('[data-share-flag]').forEach((el: any) => {
    const key = el.getAttribute('data-share-flag') as 'stars' | 'planet' | 'watermark' | null;
    if (key) el.checked = !!config![key];
  });
  const thumb = host.querySelector('[data-share-bgthumb]') as HTMLImageElement | null;
  if (thumb) {
    if (config.bgImage) {
      thumb.src = config.bgImage;
      thumb.classList.remove('is-hidden');
    } else {
      thumb.removeAttribute('src');
      thumb.classList.add('is-hidden');
    }
  }
}

function rebuildStudio(): void {
  if (!host || !source || !context || !config) return;
  host.innerHTML = studioHTML(source, context, config);
  paintPreview();
  scheduleSave();
}

function applyChange(patch: Partial<AnnualShareConfig>): void {
  if (!context || !config) return;
  config = normalizeShareConfig({ ...config, ...patch }, context);
  schedulePreview();
}

function applyTemplate(id: string | null): void {
  if (!id || !config || !context) return;
  if ((SHARE_TEMPLATE_IDS as readonly string[]).indexOf(id) < 0) return;
  const tpl = TEMPLATES[id as AnnualShareTemplateId];
  config = normalizeShareConfig({ ...config, template: id as AnnualShareTemplateId, colors: null, font: tpl.font }, context);
  syncAppearance();
  paintPreview();
  scheduleSave();
  setMsg('已换成「' + SHARE_TEMPLATE_NAMES[id as AnnualShareTemplateId] + '」，细节都能接着改');
}

function addItem(id: string | null): void {
  if (!id || !config || !context) return;
  if (config.items.indexOf(id as AnnualShareItemId) >= 0) return;
  if (config.items.length >= SHARE_MAX_ITEMS) { setMsg('最多选 ' + SHARE_MAX_ITEMS + ' 项，先移除一项吧。'); return; }
  applyChange({ items: config.items.concat([id as AnnualShareItemId]) });
  syncLists();
}

function moveItem(act: string | null, id: string | null): void {
  if (!act || !id || !config) return;
  const list = config.items.slice();
  const index = list.indexOf(id as AnnualShareItemId);
  if (index < 0) return;
  if (act === 'del') list.splice(index, 1);
  else if (act === 'up' && index > 0) { const t = list[index - 1]; list[index - 1] = list[index]; list[index] = t; }
  else if (act === 'down' && index < list.length - 1) { const t = list[index + 1]; list[index + 1] = list[index]; list[index] = t; }
  else return;
  applyChange({ items: list });
  syncLists();
}

function addChip(index: number): void {
  if (!config || !context) return;
  const candidate = context.chips[index];
  if (!candidate) return;
  if (config.chips.length >= SHARE_MAX_CHIPS) { setMsg('最多印 ' + SHARE_MAX_CHIPS + ' 个标签，先移除一个吧。'); return; }
  if (config.chips.some((c) => c.text === candidate.text)) return;
  applyChange({ chips: config.chips.concat([candidate]) });
  syncLists();
}

function moveChip(act: string | null, index: number): void {
  if (!act || !config || !Number.isFinite(index)) return;
  const list = config.chips.slice();
  if (index < 0 || index >= list.length) return;
  if (act === 'del') list.splice(index, 1);
  else if (act === 'up' && index > 0) { const t = list[index - 1]; list[index - 1] = list[index]; list[index] = t; }
  else if (act === 'down' && index < list.length - 1) { const t = list[index + 1]; list[index + 1] = list[index]; list[index] = t; }
  else return;
  applyChange({ chips: list });
  syncLists();
}

function resetToDefaults(): void {
  if (!context || !config) return;
  if (!resetArmed) {
    resetArmed = true;
    const btn = host?.querySelector('[data-share-action="reset"]');
    if (btn) btn.textContent = '再点一次确认恢复';
    try { clearTimeout(resetTimer); } catch {}
    resetTimer = setTimeout(() => {
      resetArmed = false;
      const b = host?.querySelector('[data-share-action="reset"]');
      if (b) b.textContent = '恢复默认';
    }, 3000);
    return;
  }
  resetArmed = false;
  config = defaultShareConfig(context);
  bgImg = null;
  bgKey = '';
  clearShareDraft();
  rebuildStudio();
  setMsg('已恢复默认样式');
}

function exportTemplate(): void {
  if (!config) return;
  const doc = docRef || document;
  const name = '年度报告-分享卡模板-' + (source?.report?.year || 2026) + '.json';
  try {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = doc.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    (doc.body || doc.documentElement).appendChild(a);
    a.click();
    setTimeout(() => { try { a.remove(); } catch {} try { URL.revokeObjectURL(url); } catch {} }, 4000);
    setMsg('模板已导出，下次导入就能接着改。');
  } catch {
    setMsg('导出模板失败，再试一次吧。');
  }
}

function onTemplateFile(input: HTMLInputElement): void {
  const file = input.files && input.files[0];
  try { input.value = ''; } catch {}
  if (!file) return;
  try {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result || 'null'));
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('bad');
        if (!context) return;
        config = normalizeShareConfig(raw as Partial<AnnualShareConfig>, context);
        bgImg = null;
        bgKey = '';
        rebuildStudio();
        setMsg('模板已载入');
      } catch { setMsg('这个模板文件读不了，换一个试试。'); }
    };
    reader.readAsText(file);
  } catch { setMsg('这个模板文件读不了，换一个试试。'); }
}

function onBgFile(input: HTMLInputElement): void {
  const file = input.files && input.files[0];
  try { input.value = ''; } catch {}
  if (!file) return;
  if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) { setMsg('请选 PNG / JPG / WebP 的背景图。'); return; }
  try {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const img = new Image();
        img.onload = () => {
          try {
            const doc = docRef || document;
            const max = 1600;
            const sc = Math.min(1, max / (img.width || max), max / (img.height || max));
            const c = doc.createElement('canvas');
            c.width = Math.max(1, Math.round((img.width || 1) * sc));
            c.height = Math.max(1, Math.round((img.height || 1) * sc));
            const cx = c.getContext('2d');
            if (cx) cx.drawImage(img, 0, 0, c.width, c.height);
            const dataUrl = c.toDataURL('image/jpeg', 0.82);
            if (!config || !context) return;
            config = normalizeShareConfig({ ...config, bgImage: dataUrl }, context);
            if (!config.bgImage) { setMsg('这张图太大了，换一张小一点的吧。'); return; }
            bgImg = null;
            bgKey = '';
            syncAppearance();
            paintPreview();
            scheduleSave();
            setMsg('背景图已添加');
          } catch { setMsg('这张图片处理不了，换一张试试。'); }
        };
        img.onerror = () => setMsg('这张图片读不出来，换一张试试。');
        img.src = String(reader.result || '');
      } catch { setMsg('这张图片处理不了，换一张试试。'); }
    };
    reader.readAsDataURL(file);
  } catch { setMsg('这张图片处理不了，换一张试试。'); }
}

function handleAction(action: string): void {
  if (action === 'close') { closeAnnualShare(); return; }
  if (action === 'save') { saveShareImage(); return; }
  if (action === 'copy') { copyShareImage(); return; }
  if (action === 'reset') { resetToDefaults(); return; }
  if (action === 'export') { exportTemplate(); return; }
  if (action === 'import') {
    const input = host?.querySelector('[data-share-templatefile]') as HTMLInputElement | null;
    if (input) input.click();
    return;
  }
  if (action === 'pick-bg') {
    const input = host?.querySelector('[data-share-bgfile]') as HTMLInputElement | null;
    if (input) input.click();
    return;
  }
  if (action === 'clear-bg') {
    if (!config) return;
    bgImg = null;
    bgKey = '';
    applyChange({ bgImage: '' });
    syncAppearance();
    setMsg('背景图已移除');
    return;
  }
  if (action === 'colors-follow') {
    applyChange({ colors: null });
    syncAppearance();
    setMsg('配色已跟随所选样式');
  }
}

function onHostClick(event: any): void {
  if (!host) return;
  const target = event.target as Element | null;
  if (!target || !target.closest) return;
  if (target === host || target.classList?.contains('aus-share')) { closeAnnualShare(); return; }
  const inHost = (el: Element | null) => !!el && host!.contains(el);
  const actionEl = target.closest('[data-share-action]');
  if (inHost(actionEl)) { handleAction(actionEl!.getAttribute('data-share-action') || ''); return; }
  const tile = target.closest('[data-share-template]');
  if (inHost(tile)) { applyTemplate(tile!.getAttribute('data-share-template')); return; }
  const itemAct = target.closest('[data-share-item-act]');
  if (inHost(itemAct)) {
    const row = itemAct!.closest('[data-share-item]');
    moveItem(itemAct!.getAttribute('data-share-item-act'), row ? row.getAttribute('data-share-item') : null);
    return;
  }
  const itemAdd = target.closest('[data-share-item-add]');
  if (inHost(itemAdd)) { addItem(itemAdd!.getAttribute('data-share-item-add')); return; }
  const chipAct = target.closest('[data-share-chip-act]');
  if (inHost(chipAct)) {
    const row = chipAct!.closest('[data-share-chip-index]');
    moveChip(chipAct!.getAttribute('data-share-chip-act'), Number(row ? row.getAttribute('data-share-chip-index') : '-1'));
    return;
  }
  const chipAdd = target.closest('[data-share-chip-add]');
  if (inHost(chipAdd)) { addChip(Number(chipAdd!.getAttribute('data-share-chip-add'))); return; }
}

function onHostEdit(event: any): void {
  const target = event.target as HTMLElement | null;
  if (!target || !target.getAttribute || !config || !context) return;
  const textKey = target.getAttribute('data-share-text');
  if (textKey !== null && textKey) {
    const value = (target as HTMLInputElement | HTMLTextAreaElement).value;
    applyChange({ [textKey]: value } as Partial<AnnualShareConfig>);
    return;
  }
  const rangeKey = target.getAttribute('data-share-range');
  if (rangeKey !== null && rangeKey) {
    const value = Number((target as HTMLInputElement).value);
    if (rangeKey === 'padding') applyChange({ padding: value });
    else if (rangeKey === 'scale') applyChange({ scale: value });
    else if (rangeKey === 'bgImageOpacity') applyChange({ bgImageOpacity: value });
    if (!config) return;
    const out = host?.querySelector('[data-share-out="' + rangeKey + '"]');
    if (out) {
      out.textContent = rangeKey === 'padding' ? config.padding + 'px'
        : rangeKey === 'scale' ? config.scale.toFixed(2) + '×'
        : Math.round(config.bgImageOpacity * 100) + '%';
    }
    return;
  }
  const colorKey = target.getAttribute('data-share-color') as AnnualShareColorKey | null;
  if (colorKey !== null && colorKey) {
    const value = (target as HTMLInputElement).value;
    const base = config.colors || themeColorsOf(config);
    const colors = { ...base, [colorKey]: value } as AnnualShareColors;
    applyChange({ colors });
    return;
  }
  const widthAttr = target.getAttribute('data-share-width');
  if (widthAttr !== null) {
    // 输入途中不夹取也不回写，否则用户想打 720 会先被改成 640
    const raw = Number((target as HTMLInputElement).value);
    if (Number.isFinite(raw) && raw >= SHARE_WIDTH_MIN && raw <= SHARE_WIDTH_MAX) applyChange({ width: raw });
    return;
  }
  const fontAttr = target.getAttribute('data-share-font');
  if (fontAttr !== null) {
    applyChange({ font: (target as HTMLSelectElement).value as AnnualShareFontId });
    return;
  }
  const flag = target.getAttribute('data-share-flag');
  if (flag === 'stars' || flag === 'planet' || flag === 'watermark') {
    applyChange({ [flag]: (target as HTMLInputElement).checked } as Partial<AnnualShareConfig>);
  }
}

function onHostChange(event: any): void {
  const target = event.target as HTMLElement | null;
  if (!target || !target.getAttribute) return;
  if (target.getAttribute('data-share-bgfile') !== null) { onBgFile(target as HTMLInputElement); return; }
  if (target.getAttribute('data-share-templatefile') !== null) { onTemplateFile(target as HTMLInputElement); return; }
  if (target.getAttribute('data-share-width') !== null) {
    onHostEdit(event);
    if (config) (target as HTMLInputElement).value = String(config.width);
    return;
  }
  if (target.getAttribute('data-share-font') !== null || target.getAttribute('data-share-flag') !== null) {
    onHostEdit(event);
  }
}

function bindHost(): void {
  if (!host || host.dataset.shareBound === '1') return;
  host.dataset.shareBound = '1';
  host.addEventListener('click', onHostClick);
  host.addEventListener('input', onHostEdit);
  host.addEventListener('change', onHostChange);
}

function saveShareImage(): void {
  const canvas = liveCanvas;
  if (!canvas) return;
  const doc = docRef || document;
  const name = '年度报告-' + (source?.report?.year || 2026) + '.png';
  const viaDataUrl = () => {
    try {
      const a = doc.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = name;
      a.style.display = 'none';
      (doc.body || doc.documentElement).appendChild(a);
      a.click();
      setTimeout(() => { try { a.remove(); } catch {} }, 4000);
      setMsg('已发起下载。若没有反应，长按上面的预览图保存。');
    } catch {
      setMsg('当前环境不能下载图片，请长按预览图保存。');
    }
  };
  const toBlob = (canvas as any).toBlob;
  if (typeof toBlob !== 'function') { viaDataUrl(); return; }
  try {
    toBlob.call(canvas, (blob: Blob | null) => {
      if (!blob) { viaDataUrl(); return; }
      try {
        const url = URL.createObjectURL(blob);
        const a = doc.createElement('a');
        a.href = url;
        a.download = name;
        a.style.display = 'none';
        (doc.body || doc.documentElement).appendChild(a);
        a.click();
        setTimeout(() => { try { a.remove(); } catch {} try { URL.revokeObjectURL(url); } catch {} }, 4000);
        setMsg('已发起下载。若没有反应，长按上面的预览图保存。');
      } catch { viaDataUrl(); }
    }, 'image/png');
  } catch { viaDataUrl(); }
}

function copyShareImage(): void {
  const canvas = liveCanvas;
  if (!canvas) return;
  const nav: any = typeof navigator !== 'undefined' ? navigator : null;
  const CI: any = typeof ClipboardItem !== 'undefined' ? ClipboardItem : null;
  if (!nav || !nav.clipboard || typeof nav.clipboard.write !== 'function' || !CI) {
    setMsg('当前环境不支持复制图片，请用保存图片或长按预览图保存。');
    return;
  }
  const toBlob = (canvas as any).toBlob;
  if (typeof toBlob !== 'function') { setMsg('当前环境不支持复制图片，请用保存图片或长按预览图保存。'); return; }
  try {
    toBlob.call(canvas, (blob: Blob | null) => {
      if (!blob) { setMsg('图片生成失败，再试一次吧。'); return; }
      try {
        const item = new CI({ 'image/png': blob });
        nav.clipboard.write([item]).then(
          () => setMsg('已复制到剪贴板，去粘贴分享吧。'),
          () => setMsg('没有复制成功（可能缺少权限），请用保存图片或长按预览图保存。'),
        );
      } catch { setMsg('没有复制成功（可能缺少权限），请用保存图片或长按预览图保存。'); }
    }, 'image/png');
  } catch { setMsg('当前环境不支持复制图片，请用保存图片或长按预览图保存。'); }
}

/** 打开分享卡工作室（年度报告的「分享卡」按钮调用） */
export function openAnnualShare(src: AnnualShareSource): void {
  const doc = (window.parent as any)?.document || document;
  const layer = doc.getElementById('aus-annual-share') as HTMLElement | null;
  if (!layer) return;
  docRef = doc;
  host = layer;
  source = src;
  bindHost();
  context = shareContextOf(src.report, src.tavern);
  const draft = readShareDraft();
  config = normalizeShareConfig(draft || config || null, context);
  liveCanvas = null;
  bgImg = null;
  bgKey = '';
  resetArmed = false;
  open = true;
  host.hidden = false;
  host.classList.add('is-open');
  host.innerHTML = studioHTML(src, context, config);
  paintPreview();
  if (escDoc !== doc) {
    try { escDoc?.removeEventListener('keydown', ESC_HANDLER); } catch {}
    try { doc.addEventListener('keydown', ESC_HANDLER); } catch {}
    escDoc = doc;
  }
}

/** 关闭分享卡工作室（配置留在草稿里，下次打开沿用） */
export function closeAnnualShare(): void {
  if (!host) return;
  open = false;
  host.hidden = true;
  host.classList.remove('is-open');
  host.innerHTML = '';
  liveCanvas = null;
  source = null;
  context = null;
  try { clearTimeout(previewTimer); } catch {}
  try { clearTimeout(resetTimer); } catch {}
  resetArmed = false;
  try { escDoc?.removeEventListener('keydown', ESC_HANDLER); } catch {}
  escDoc = null;
}

export function isAnnualShareOpen(): boolean {
  return open;
}

/** 酒馆聊天数据后来读完了：工作室开着就整体刷新选项（保留已选） */
export function syncAnnualShareSource(src: AnnualShareSource): void {
  if (!open || !host || !src) return;
  source = src;
  context = shareContextOf(src.report, src.tavern);
  config = normalizeShareConfig(config, context);
  rebuildStudio();
}
