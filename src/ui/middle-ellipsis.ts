/**
 * 按可用宽度做中间省略：保留名称开头与结尾，中间换成省略号。
 *
 * CSS 的 text-overflow: ellipsis 只能从尾部省略，会把模型名里的渠道/变体后缀
 * （如「…/rewrite4-flash/中温」）整段吞掉；历史卡改成一行的同时要保住首尾，
 * 只能由这里根据实际宽度算出「前段…后段」。纯逻辑，文本宽度由调用方量好后传入。
 */

export type TextWidthMeasure = (text: string) => number;

/** 按用户可见字形切分：优先 Intl.Segmenter（组合 emoji 不拆），否则退到码点。 */
export function splitGraphemes(text: string): string[] {
  try {
    const SegmenterCtor = (Intl as any).Segmenter;
    if (typeof SegmenterCtor === 'function') {
      const parts: string[] = [];
      const iter = new SegmenterCtor(undefined, { granularity: 'grapheme' }).segment(text);
      for (const part of iter) parts.push((part as any).segment);
      if (parts.length && parts.join('') === text) return parts;
    }
  } catch {}
  return Array.from(text);
}

export function middleEllipsis(
  text: string,
  maxWidth: number,
  measure: TextWidthMeasure,
  ellipsis = '…',
): string {
  if (!text) return '';
  if (!Number.isFinite(maxWidth) || maxWidth <= 0) return '';
  if (measure(text) <= maxWidth) return text;
  const glyphs = splitGraphemes(text);
  const dotsWidth = measure(ellipsis);
  if (dotsWidth > maxWidth) return '';
  if (glyphs.length < 2) return ellipsis;
  const budget = maxWidth - dotsWidth;
  if (!(budget > 0)) return ellipsis;

  const headStr = (n: number): string => glyphs.slice(0, n).join('');
  const tailStr = (n: number): string => glyphs.slice(glyphs.length - n).join('');
  const maxCount = (fits: (n: number) => boolean): number => {
    let lo = 0;
    let hi = glyphs.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (fits(mid)) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };

  // 先按剩余宽度的一半分给开头，再用剩下的宽度从结尾往前取，保证首尾都有位置。
  let head = Math.min(maxCount((n) => measure(headStr(n)) <= budget / 2), glyphs.length - 1);
  let headWidth = measure(headStr(head));
  let tail = Math.min(
    maxCount((n) => headWidth + measure(tailStr(n)) <= budget),
    glyphs.length - head - 1,
  );

  // 半宽分配时一侧可能一个字形都放不下。只要「首 1 + 尾 1」放得下，就优先保证两头都能看见。
  if ((head === 0 || tail === 0)
    && glyphs.length >= 2
    && measure(headStr(1)) + measure(tailStr(1)) <= budget) {
    head = 1;
    headWidth = measure(headStr(1));
    tail = Math.min(
      maxCount((n) => headWidth + measure(tailStr(n)) <= budget),
      glyphs.length - head - 1,
    );
  }

  // 半宽分配后常剩一点零头，再往两头补字形；至少留一个字被省略号替代。
  let grew = true;
  while (grew) {
    grew = false;
    if (head + tail < glyphs.length - 1
      && measure(headStr(head + 1)) + measure(tailStr(tail)) <= budget) {
      head++;
      headWidth = measure(headStr(head));
      grew = true;
    }
    if (head + tail < glyphs.length - 1
      && headWidth + measure(tailStr(tail + 1)) <= budget) {
      tail++;
      grew = true;
    }
  }

  let shown = headStr(head) + ellipsis + tailStr(tail);
  // 字距/连字让「两段相加」与「整串实测」可能差一点，按整串测量收尾，确保不会撑破可用宽度。
  let guard = 0;
  while (measure(shown) > maxWidth && (head > 0 || tail > 0) && guard < glyphs.length) {
    if (head >= tail) head--;
    else tail--;
    shown = headStr(head) + ellipsis + tailStr(tail);
    guard++;
  }
  return measure(shown) <= maxWidth ? shown : ellipsis;
}