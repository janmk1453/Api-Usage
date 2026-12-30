/**
 * 年度报告分享卡工作室：4 套自绘样式（canvas 1080×1440 PNG）+ 可选数据项 + 署名。
 *
 * - 只读年度报告与酒馆年度数据，不新增采集、不落盘（选择只留在本次会话内存里）；
 * - 画布是独立视觉系统，色板写在 TEMPLATES 里（canvas 无法使用 CSS 变量）；
 * - 预览用 data URL 方便手机长按保存；保存走 <a download>，复制走 Clipboard API，失败给提示。
 */
import { esc } from '../utils/date';
import { icon } from './icons';
import {
  SHARE_MAX_ITEMS,
  SHARE_SIGNATURE_MAX,
  SHARE_TEMPLATE_IDS,
  SHARE_TEMPLATE_NAMES,
  buildShareItems,
  cleanShareSignature,
  normalizeShareConfig,
  type AnnualShareConfig,
  type AnnualShareItem,
  type AnnualShareTemplateId,
} from '../data/annual-share';
import type { AnnualReport } from '../data/annual-report';
import type { AnnualTavernData } from '../data/tavern-year';

export interface AnnualShareSource {
  report: AnnualReport;
  tavern: AnnualTavernData | null;
  pendingTavern: boolean;
}

const GLYPH_FONT = "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
const SANS = "'PingFang SC','Microsoft YaHei','Noto Sans SC','Hiragino Sans GB',system-ui,-apple-system,sans-serif";
const SERIF = "'Songti SC','Noto Serif SC','SimSun',serif";
const MONO = "'SFMono-Regular',Menlo,Consolas,'Courier New',monospace";

interface ShareTemplate {
  glyph: string;
  font: string;
  bg: string[];
  ink: string;
  muted: string;
  surface: string;
  accent: [string, string, string];
  line: string;
  decoration: 'halo' | 'paper' | 'ticket' | 'grid';
  /** 样式选择按钮里的小色块 */
  swatch: string;
}

const TEMPLATES: Record<AnnualShareTemplateId, ShareTemplate> = {
  neon: {
    glyph: '🌌',
    font: SANS,
    bg: ['#0b0818', '#241242', '#3a1250'],
    ink: '#f8f4ff',
    muted: 'rgba(248,244,255,0.60)',
    surface: 'rgba(255,255,255,0.07)',
    accent: ['#ff9a66', '#ff4f9a', '#a78bfa'],
    line: 'rgba(255,255,255,0.12)',
    decoration: 'halo',
    swatch: 'linear-gradient(135deg,#0b0818,#2d1552 55%,#6a1e6f)',
  },
  paper: {
    glyph: '🌾',
    font: SERIF,
    bg: ['#fffdf8', '#f6ecdd'],
    ink: '#201b15',
    muted: 'rgba(32,27,21,0.55)',
    surface: 'rgba(32,27,21,0.05)',
    accent: ['#f26b3a', '#ef4f8b', '#7b5cff'],
    line: 'rgba(32,27,21,0.12)',
    decoration: 'paper',
    swatch: 'linear-gradient(135deg,#fffdf8,#f3e4cf 60%,#efd7bd)',
  },
  ticket: {
    glyph: '🎫',
    font: MONO,
    bg: ['#f5efe4', '#e6ddcc'],
    ink: '#2b241b',
    muted: 'rgba(43,36,27,0.58)',
    surface: 'rgba(43,36,27,0.06)',
    accent: ['#c2410c', '#b45309', '#8a5a2b'],
    line: 'rgba(43,36,27,0.3)',
    decoration: 'ticket',
    swatch: 'repeating-linear-gradient(135deg,#f5efe4 0 10px,#e6ddcc 10px 20px)',
  },
  grid: {
    glyph: '🛸',
    font: SANS,
    bg: ['#03141c', '#05212a', '#03202a'],
    ink: '#e9fbff',
    muted: 'rgba(233,251,255,0.56)',
    surface: 'rgba(160,240,255,0.07)',
    accent: ['#3de0c1', '#3aa0ff', '#a78bfa'],
    line: 'rgba(120,220,255,0.16)',
    decoration: 'grid',
    swatch: 'linear-gradient(135deg,#03141c,#0a3340 50%,#0f3f52)',
  },
};

const CARD_W = 1080;
const CARD_H = 1440;
const PAD = 76;
const GAP = 36;
const CELL_H = 176;

let host: HTMLElement | null = null;
let docRef: Document | null = null;
let source: AnnualShareSource | null = null;
let config: AnnualShareConfig = normalizeShareConfig(null, []);
let liveCanvas: HTMLCanvasElement | null = null;
let open = false;
let escDoc: Document | null = null;

const ESC_HANDLER = (event: any) => {
  if (!open) return;
  if (event.key === 'Escape') {
    if (event.cancelable) event.preventDefault();
    closeAnnualShare();
  }
};

/* ---------------------------------- canvas 绘制 ---------------------------------- */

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

/** 按最大宽度自动缩字号，仍放不下就截断加省略号；返回实际绘制宽度 */
function drawFit(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, weight: number, size: number, minSize: number, family: string): number {
  let s = size;
  let t = String(text == null ? '' : text);
  ctx.font = weight + ' ' + s + 'px ' + family;
  while (s > minSize && ctx.measureText(t).width > maxW) {
    s -= 4;
    ctx.font = weight + ' ' + s + 'px ' + family;
  }
  if (ctx.measureText(t).width > maxW) {
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    t = t.replace(/\s+$/, '') + '…';
    ctx.font = weight + ' ' + s + 'px ' + family;
  }
  ctx.fillText(t, x, y);
  return ctx.measureText(t).width;
}

/** 把一张分享卡画进给定 canvas（1080×1440，纯绘制，不读写任何状态） */
export function paintShareCard(canvas: HTMLCanvasElement, src: AnnualShareSource, cfg: AnnualShareConfig): void {
  const tpl = TEMPLATES[cfg.template] || TEMPLATES.neon;
  const report = src.report;
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  /* 背景 */
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  bg.addColorStop(0, tpl.bg[0]);
  bg.addColorStop(0.55, tpl.bg[1]);
  bg.addColorStop(1, tpl.bg[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  /* 装饰 */
  if (tpl.decoration === 'halo') {
    ctx.globalAlpha = 0.3;
    const h1 = ctx.createRadialGradient(CARD_W * 0.88, 140, 0, CARD_W * 0.88, 140, 640);
    h1.addColorStop(0, tpl.accent[1]);
    h1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = h1;
    ctx.beginPath();
    ctx.arc(CARD_W * 0.88, 140, 640, 0, Math.PI * 2);
    ctx.fill();
    const h2 = ctx.createRadialGradient(110, CARD_H - 120, 0, 110, CARD_H - 120, 560);
    h2.addColorStop(0, tpl.accent[2]);
    h2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = h2;
    ctx.beginPath();
    ctx.arc(110, CARD_H - 120, 560, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (tpl.decoration === 'paper') {
    ctx.strokeStyle = tpl.line;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(PAD, 190); ctx.lineTo(CARD_W - PAD, 190); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(PAD, CARD_H - 156); ctx.lineTo(CARD_W - PAD, CARD_H - 156); ctx.stroke();
    ctx.fillStyle = tpl.accent[0];
    ctx.beginPath(); ctx.arc(CARD_W - PAD - 12, 116, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = tpl.accent[1];
    ctx.beginPath(); ctx.arc(CARD_W - PAD - 40, 116, 5, 0, Math.PI * 2); ctx.fill();
  } else if (tpl.decoration === 'grid') {
    ctx.strokeStyle = tpl.line;
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= CARD_W; gx += 72) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, CARD_H); ctx.stroke(); }
    for (let gy = 0; gy <= CARD_H; gy += 72) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(CARD_W, gy); ctx.stroke(); }
    ctx.strokeStyle = tpl.accent[0];
    ctx.lineWidth = 5;
    const c = 66;
    ctx.beginPath(); ctx.moveTo(36 + c, 36); ctx.lineTo(36, 36); ctx.lineTo(36, 36 + c); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CARD_W - 36 - c, CARD_H - 36); ctx.lineTo(CARD_W - 36, CARD_H - 36); ctx.lineTo(CARD_W - 36, CARD_H - 36 - c); ctx.stroke();
  } else if (tpl.decoration === 'ticket') {
    ctx.strokeStyle = tpl.line;
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 14]);
    ctx.beginPath(); ctx.moveTo(PAD, 190); ctx.lineTo(CARD_W - PAD, 190); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(PAD, CARD_H - 156); ctx.lineTo(CARD_W - PAD, CARD_H - 156); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = tpl.bg[0];
    ctx.beginPath(); ctx.arc(0, CARD_H - 156, 30, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(CARD_W, CARD_H - 156, 30, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 190, 30, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(CARD_W, 190, 30, 0, Math.PI * 2); ctx.fill();
  }

  /* 超大 emoji 水印 */
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.textAlign = 'center';
  ctx.font = '400 420px ' + GLYPH_FONT;
  ctx.fillText(tpl.glyph, CARD_W - 250, 540);
  ctx.restore();

  /* 顶部标识 */
  ctx.fillStyle = tpl.muted;
  ctx.font = '600 26px ' + tpl.font;
  ctx.fillText('API USAGE · ' + report.year + ' 年度报告', PAD, 122);

  /* 年份渐变大字 */
  const yg = ctx.createLinearGradient(PAD, 0, PAD + 720, 0);
  yg.addColorStop(0, tpl.accent[0]);
  yg.addColorStop(0.55, tpl.accent[1]);
  yg.addColorStop(1, tpl.accent[2]);
  ctx.fillStyle = yg;
  ctx.font = '900 220px ' + tpl.font;
  ctx.fillText(String(report.year), PAD - 6, 340);

  /* 年度关键词 */
  ctx.fillStyle = tpl.muted;
  ctx.font = '600 28px ' + tpl.font;
  ctx.fillText('年度关键词', PAD, 406);
  ctx.fillStyle = tpl.ink;
  drawFit(ctx, report.persona.keyword, PAD, 494, CARD_W - PAD * 2, 900, 84, 44, tpl.font);

  /* 数据格子 */
  const items = buildShareItems(report, src.tavern).filter((it) => cfg.items.indexOf(it.id) >= 0);
  const cols = items.length > 1 ? 2 : 1;
  const colW = cols === 2 ? (CARD_W - PAD * 2 - GAP) / 2 : CARD_W - PAD * 2;
  const startY = 566;
  items.forEach((it, i) => {
    const col = cols === 2 ? i % 2 : 0;
    const row = cols === 2 ? Math.floor(i / 2) : i;
    const x = PAD + col * (colW + GAP);
    const y = startY + row * (CELL_H + 26);
    roundRectPath(ctx, x, y, colW, CELL_H, 30);
    ctx.fillStyle = tpl.surface;
    ctx.fill();
    ctx.fillStyle = tpl.muted;
    ctx.font = '600 24px ' + tpl.font;
    ctx.fillText(it.label, x + 28, y + 58);
    ctx.fillStyle = tpl.ink;
    const w = drawFit(ctx, it.value, x + 28, y + 124, colW - 56 - (it.unit ? 74 : 0), 900, 54, 26, tpl.font);
    if (it.unit) {
      ctx.fillStyle = tpl.muted;
      ctx.font = '700 26px ' + tpl.font;
      ctx.fillText(it.unit, x + 28 + w + 10, y + 124);
    }
  });

  /* 底部 */
  const footY = CARD_H - 84;
  if (cfg.signature) {
    ctx.fillStyle = tpl.ink;
    drawFit(ctx, cfg.signature, PAD, footY, CARD_W - PAD * 2 - 340, 800, 40, 24, tpl.font);
  }
  ctx.fillStyle = tpl.muted;
  ctx.font = '600 24px ' + tpl.font;
  ctx.textAlign = 'right';
  ctx.fillText('Api-Usage · 年度报告', CARD_W - PAD, footY);
  ctx.restore();
}

/* ---------------------------------- 工作室界面 ---------------------------------- */

function studioHTML(items: AnnualShareItem[], pending: boolean): string {
  const year = String(source?.report.year || 2026);
  const tiles = SHARE_TEMPLATE_IDS.map((id) => {
    const active = id === config.template;
    const tpl = TEMPLATES[id];
    return `<button type="button" class="aus-share-tile${active ? ' is-active' : ''}" data-share-template="${id}" aria-pressed="${active ? 'true' : 'false'}" title="${esc(SHARE_TEMPLATE_NAMES[id])}">`
      + `<span class="aus-share-tile-swatch" style="background:${tpl.swatch}"></span>`
      + `<span class="aus-share-tile-name">${esc(SHARE_TEMPLATE_NAMES[id])}</span></button>`;
  }).join('');
  const chips = items.map((it) => {
    const active = config.items.indexOf(it.id) >= 0;
    return `<button type="button" class="aus-share-chip${active ? ' is-active' : ''}" data-share-item="${it.id}" aria-pressed="${active ? 'true' : 'false'}">`
      + `<span class="aus-share-chip-label">${esc(it.label)}</span>`
      + `<i class="aus-share-chip-value">${esc(it.value)}${it.unit ? ' ' + esc(it.unit) : ''}</i></button>`;
  }).join('');
  const pendingNote = pending ? '<div class="aus-share-note" data-share-note>酒馆聊天数据还在统计，热词 / 重选 / 角色台词等选项稍后可选。</div>' : '';
  return `<div class="aus-share" role="dialog" aria-modal="true" aria-label="生成年度分享卡">
    <div class="aus-share-sheet">
      <div class="aus-share-head">
        <div class="aus-share-heading">
          <div class="aus-share-kicker">${esc(year)} · 分享卡</div>
          <div class="aus-share-title">做一张你的年度分享卡</div>
        </div>
        <button type="button" class="aus-share-close" data-share-action="close" aria-label="关闭">${icon('close', 18)}</button>
      </div>
      <div class="aus-share-body">
        <div class="aus-share-preview-col">
          <div class="aus-share-preview-wrap"><img class="aus-share-preview" alt="年度分享卡预览" /></div>
          <div class="aus-share-msg" data-share-msg aria-live="polite">手机端也可以长按预览图保存</div>
        </div>
        <div class="aus-share-controls">
          <div class="aus-share-label">样式</div>
          <div class="aus-share-tiles">${tiles}</div>
          <div class="aus-share-label">要展示的数据<em><span data-share-count>${config.items.length}/${SHARE_MAX_ITEMS}</span></em></div>
          <div class="aus-share-chips">${chips}</div>
          ${pendingNote}
          <div class="aus-share-label">署名（可留空）</div>
          <input class="aus-share-sign" data-share-sign type="text" maxlength="${SHARE_SIGNATURE_MAX}" placeholder="比如 @你的名字" autocomplete="off" spellcheck="false" value="${esc(config.signature)}" />
          <div class="aus-share-actions">
            <button type="button" class="aus-share-btn aus-share-btn-primary" data-share-action="save">保存图片</button>
            <button type="button" class="aus-share-btn aus-share-btn-ghost" data-share-action="copy">复制图片</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

function setMsg(text: string): void {
  if (!host) return;
  const el = host.querySelector('[data-share-msg]');
  if (el) el.textContent = text;
}

function renderCard(): void {
  if (!host || !source) return;
  const doc = docRef || document;
  if (!liveCanvas) liveCanvas = doc.createElement('canvas');
  paintShareCard(liveCanvas, source, config);
  const img = host.querySelector('.aus-share-preview') as HTMLImageElement | null;
  if (!img) return;
  try { img.src = liveCanvas.toDataURL('image/png'); } catch {}
}

function syncChips(): void {
  if (!host) return;
  host.querySelectorAll('[data-share-item]').forEach((el: any) => {
    const on = config.items.indexOf(el.getAttribute('data-share-item')) >= 0;
    el.classList.toggle('is-active', on);
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const count = host.querySelector('[data-share-count]');
  if (count) count.textContent = config.items.length + '/' + SHARE_MAX_ITEMS;
}

function syncTiles(): void {
  if (!host) return;
  host.querySelectorAll('[data-share-template]').forEach((el: any) => {
    const on = el.getAttribute('data-share-template') === config.template;
    el.classList.toggle('is-active', on);
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function saveShareImage(): void {
  const canvas = liveCanvas;
  if (!canvas) return;
  const doc = docRef || document;
  const name = '年度报告-' + (source?.report.year || 2026) + '.png';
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

function onHostClick(event: any): void {
  if (!host) return;
  const target = event.target as Element | null;
  if (!target || !target.closest) return;
  if (target === host || target.classList?.contains('aus-share')) { closeAnnualShare(); return; }
  const actionEl = target.closest('[data-share-action]') as HTMLElement | null;
  if (actionEl && host.contains(actionEl)) {
    const action = actionEl.getAttribute('data-share-action');
    if (action === 'close') closeAnnualShare();
    else if (action === 'save') saveShareImage();
    else if (action === 'copy') copyShareImage();
    return;
  }
  const tile = target.closest('[data-share-template]') as HTMLElement | null;
  if (tile && host.contains(tile)) {
    const id = tile.getAttribute('data-share-template') as AnnualShareTemplateId;
    if ((SHARE_TEMPLATE_IDS as readonly string[]).indexOf(id) >= 0) {
      config = { ...config, template: id };
      syncTiles();
      renderCard();
      setMsg('手机端也可以长按预览图保存');
    }
    return;
  }
  const chip = target.closest('[data-share-item]') as HTMLElement | null;
  if (chip && host.contains(chip)) {
    const id = chip.getAttribute('data-share-item') as any;
    const idx = config.items.indexOf(id);
    if (idx >= 0) {
      config = { ...config, items: config.items.filter((x) => x !== id) };
    } else {
      if (config.items.length >= SHARE_MAX_ITEMS) { setMsg('最多选 ' + SHARE_MAX_ITEMS + ' 项，先取消一项吧。'); return; }
      config = { ...config, items: config.items.concat([id]) };
    }
    syncChips();
    renderCard();
    return;
  }
}

function onHostInput(event: any): void {
  const target = event.target as HTMLElement | null;
  if (!target || !target.getAttribute || target.getAttribute('data-share-sign') === null) return;
  const raw = (target as HTMLInputElement).value;
  config = { ...config, signature: cleanShareSignature(raw) };
  renderCard();
}

function bindHost(): void {
  if (!host || host.dataset.shareBound === '1') return;
  host.dataset.shareBound = '1';
  host.addEventListener('click', onHostClick);
  host.addEventListener('input', onHostInput);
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
  const items = buildShareItems(src.report, src.tavern);
  config = normalizeShareConfig(config, items);
  liveCanvas = null;
  open = true;
  host.hidden = false;
  host.classList.add('is-open');
  host.innerHTML = studioHTML(items, src.pendingTavern);
  renderCard();
  if (escDoc !== doc) {
    try { escDoc?.removeEventListener('keydown', ESC_HANDLER); } catch {}
    try { doc.addEventListener('keydown', ESC_HANDLER); } catch {}
    escDoc = doc;
  }
}

/** 关闭分享卡工作室（保留本次会话选过的配置，下次打开沿用） */
export function closeAnnualShare(): void {
  if (!host) return;
  open = false;
  host.hidden = true;
  host.classList.remove('is-open');
  host.innerHTML = '';
  liveCanvas = null;
  source = null;
  try { escDoc?.removeEventListener('keydown', ESC_HANDLER); } catch {}
  escDoc = null;
}

export function isAnnualShareOpen(): boolean {
  return open;
}

/** 酒馆聊天数据后来读完了：工作室开着就整体刷新选项（保留已选） */
export function syncAnnualShareSource(src: AnnualShareSource): void {
  if (!open || !host) return;
  source = src;
  const items = buildShareItems(src.report, src.tavern);
  config = normalizeShareConfig(config, items);
  host.innerHTML = studioHTML(items, src.pendingTavern);
  renderCard();
}
