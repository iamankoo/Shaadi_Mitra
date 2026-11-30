/**
 * Rasterizes the A4 biodata page to a canvas for the primary image-based "Download PDF".
 *
 * Canvas 2D renderer (chosen in Phase 2, architecture.md §5.5): draws the page's own boxes,
 * images and text onto a canvas at the positions the browser computed for the live DOM. Text
 * goes through `fillText`, i.e. the browser's own shaper, so Devanagari conjuncts and matras come
 * out exactly as on screen. Never taints the canvas.
 *
 * (An SVG `<foreignObject>` snapshot was measured in Phase 2 and removed: web-font text went
 * missing in Chromium and WebKit drew the page at the wrong scale.)
 *
 * Works from an *unscaled* page (210 × 297 mm at CSS size), so the output is the same on a
 * 320 px phone and a 1920 px desktop. Supported page CSS (by design of the templates):
 * background colours and images, solid borders, border-radius, <img> with object-fit, text
 * (no pseudo-elements, transforms, shadows or gradients inside the page).
 */

export interface RasterizeOptions {
  /** Output width in pixels; height follows the page's aspect ratio. */
  widthPx: number;
}

/** A4 at 300 DPI: 2480 × 3508 px. */
export const A4_300DPI_WIDTH = 2480;
/** A4 at 200 DPI: lighter fallback for memory-constrained phones. */
export const A4_200DPI_WIDTH = 1654;

/** Waits until every web font used and every image inside `page` is ready to draw. */
export async function whenPageReady(page: HTMLElement): Promise<void> {
  await document.fonts.ready;
  const fontLoads: Promise<unknown>[] = [];
  const seen = new Set<string>();
  for (const el of [page, ...page.querySelectorAll<HTMLElement>('*')]) {
    const cs = getComputedStyle(el);
    const spec = fontSpec(cs, 16);
    const text = ownText(el);
    const key = `${spec}|${text}`;
    if (!text || seen.has(key)) continue;
    seen.add(key);
    fontLoads.push(document.fonts.load(spec, text).catch(() => []));
  }
  const imageLoads = [...page.querySelectorAll('img')].map((img) => img.decode().catch(() => undefined));
  await Promise.all([...fontLoads, ...imageLoads]);
}

export async function rasterizePage(page: HTMLElement, options: RasterizeOptions): Promise<HTMLCanvasElement> {
  await whenPageReady(page);
  return renderCanvas2d(page, options.widthPx);
}

/** Encodes the canvas as JPEG bytes (quality 0–1). */
// Phase 2 measured toBlob vs toDataURL vs OffscreenCanvas.convertToBlob in desktop Chrome/Edge:
// all three pay the same ~1 s one-time warm-up on the first export (GPU read-back of the 35 MB
// canvas + encoder start-up), then 0.15–0.5 s. toBlob is kept: simplest and never blocks.
export async function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.92): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('JPEG encoding failed');
  return new Uint8Array(await blob.arrayBuffer());
}

/* ----------------------------------------------------------------------------------------- */
/* Shared helpers                                                                             */
/* ----------------------------------------------------------------------------------------- */

function ownText(el: Element): string {
  let s = '';
  for (const n of el.childNodes) if (n.nodeType === Node.TEXT_NODE) s += n.textContent ?? '';
  return s.trim();
}

/** CSS font shorthand for canvas / FontFaceSet, at the given pixel size. */
function fontSpec(cs: CSSStyleDeclaration, sizePx: number): string {
  return `${cs.fontStyle} ${cs.fontWeight} ${sizePx}px ${cs.fontFamily}`;
}

function createCanvas(page: HTMLElement, widthPx: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; scale: number } {
  const cssW = page.offsetWidth;
  const cssH = page.offsetHeight;
  const scale = widthPx / cssW;
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = Math.round(cssH * scale);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D is not available');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx, scale };
}

/* ----------------------------------------------------------------------------------------- */
/* Canvas 2D renderer                                                                         */
/* ----------------------------------------------------------------------------------------- */

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

async function renderCanvas2d(page: HTMLElement, widthPx: number): Promise<HTMLCanvasElement> {
  const { canvas, ctx, scale } = createCanvas(page, widthPx);
  const origin = page.getBoundingClientRect();
  // The page may be CSS-scaled on screen; measure in the page's own CSS pixels.
  const unscale = page.offsetWidth / origin.width;
  const boxOf = (r: DOMRect): Box => ({
    x: (r.left - origin.left) * unscale,
    y: (r.top - origin.top) * unscale,
    w: r.width * unscale,
    h: r.height * unscale,
  });
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const backgroundImages = new Map<string, Promise<HTMLImageElement | null>>();
  const loadImage = (url: string) => {
    let p = backgroundImages.get(url);
    if (!p) {
      const img = new Image();
      img.src = url;
      p = img.decode().then(() => img, () => null);
      backgroundImages.set(url, p);
    }
    return p;
  };

  const paint = async (el: Element, opacity: number): Promise<void> => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none') return;
    const alpha = opacity * Number(cs.opacity || 1);
    const visible = cs.visibility !== 'hidden';
    const box = boxOf(el.getBoundingClientRect());
    const radius = parseFloat(cs.borderTopLeftRadius) || 0;

    if (visible) {
      ctx.globalAlpha = alpha;
      // Background colour
      if (!isTransparent(cs.backgroundColor)) {
        ctx.fillStyle = cs.backgroundColor;
        roundRectPath(ctx, box, radius);
        ctx.fill();
      }
      // Background image (url only; sizes cover / contain / 100% 100% / auto)
      const url = /url\(["']?(.*?)["']?\)/.exec(cs.backgroundImage)?.[1];
      if (url) {
        const img = await loadImage(url);
        if (img) {
          ctx.save();
          roundRectPath(ctx, box, radius);
          ctx.clip();
          drawFitted(ctx, img, box, backgroundFit(cs.backgroundSize));
          ctx.restore();
        }
      }
      // Replaced content
      if (el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0) {
        const content = contentBox(box, cs);
        ctx.save();
        roundRectPath(ctx, content, Math.max(0, radius - parseFloat(cs.borderTopWidth)));
        ctx.clip();
        drawFitted(ctx, el, content, (cs.objectFit as Fit) || 'fill');
        ctx.restore();
      }
      drawBorders(ctx, box, cs, radius);
    }

    for (const child of el.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (visible) drawTextNode(ctx, child as Text, cs, boxOf, alpha);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        await paint(child as Element, alpha);
      }
    }
  };

  await paint(page, 1);
  ctx.globalAlpha = 1;
  return canvas;
}

type Fit = 'fill' | 'cover' | 'contain' | 'none' | 'scale-down';

function backgroundFit(size: string): Fit {
  if (size === 'cover') return 'cover';
  if (size === 'contain') return 'contain';
  return 'fill';
}

function contentBox(box: Box, cs: CSSStyleDeclaration): Box {
  const l = parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
  const r = parseFloat(cs.borderRightWidth) + parseFloat(cs.paddingRight);
  const t = parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop);
  const b = parseFloat(cs.borderBottomWidth) + parseFloat(cs.paddingBottom);
  return { x: box.x + l, y: box.y + t, w: box.w - l - r, h: box.h - t - b };
}

/** Draws an image into `box` honouring object-fit (centred, like object-position: 50% 50%). */
function drawFitted(ctx: CanvasRenderingContext2D, img: HTMLImageElement, box: Box, fit: Fit): void {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (fit === 'fill' || !iw || !ih) {
    ctx.drawImage(img, box.x, box.y, box.w, box.h);
    return;
  }
  const s = fit === 'cover' ? Math.max(box.w / iw, box.h / ih) : Math.min(box.w / iw, box.h / ih);
  const w = iw * s;
  const h = ih * s;
  ctx.drawImage(img, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
}

function isTransparent(color: string): boolean {
  return color === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(color) || /\/\s*0\)$/.test(color);
}

function roundRectPath(ctx: CanvasRenderingContext2D, b: Box, r: number): void {
  ctx.beginPath();
  if (r > 0) ctx.roundRect(b.x, b.y, b.w, b.h, Math.min(r, b.w / 2, b.h / 2));
  else ctx.rect(b.x, b.y, b.w, b.h);
}

function drawBorders(ctx: CanvasRenderingContext2D, b: Box, cs: CSSStyleDeclaration, radius: number): void {
  const sides = [
    { w: parseFloat(cs.borderTopWidth), c: cs.borderTopColor, s: cs.borderTopStyle },
    { w: parseFloat(cs.borderRightWidth), c: cs.borderRightColor, s: cs.borderRightStyle },
    { w: parseFloat(cs.borderBottomWidth), c: cs.borderBottomColor, s: cs.borderBottomStyle },
    { w: parseFloat(cs.borderLeftWidth), c: cs.borderLeftColor, s: cs.borderLeftStyle },
  ];
  const drawn = sides.filter((s) => s.w > 0 && s.s !== 'none' && s.s !== 'hidden' && !isTransparent(s.c));
  if (drawn.length === 0) return;
  const uniform = drawn.length === 4 && sides.every((s) => s.w === sides[0]!.w && s.c === sides[0]!.c);
  if (uniform) {
    const w = sides[0]!.w;
    ctx.strokeStyle = sides[0]!.c;
    ctx.lineWidth = w;
    roundRectPath(ctx, { x: b.x + w / 2, y: b.y + w / 2, w: b.w - w, h: b.h - w }, Math.max(0, radius - w / 2));
    ctx.stroke();
    return;
  }
  const [t, r, btm, l] = sides as [typeof sides[0], typeof sides[0], typeof sides[0], typeof sides[0]];
  const fill = (s: typeof t, x: number, y: number, w: number, h: number) => {
    if (s.w <= 0 || s.s === 'none' || s.s === 'hidden' || isTransparent(s.c)) return;
    ctx.fillStyle = s.c;
    ctx.fillRect(x, y, w, h);
  };
  fill(t, b.x, b.y, b.w, t.w);
  fill(btm, b.x, b.y + b.h - btm.w, b.w, btm.w);
  fill(l, b.x, b.y, l.w, b.h);
  fill(r, b.x + b.w - r.w, b.y, r.w, b.h);
}

const wordSegmenter = new Intl.Segmenter(undefined, { granularity: 'word' });

/**
 * Draws a text node line by line at the positions the browser laid it out. Each visual line is
 * drawn as one string, so the browser's shaper sees whole words and clusters (Devanagari
 * conjuncts, reph and the ि matra reorder correctly).
 */
function drawTextNode(
  ctx: CanvasRenderingContext2D,
  node: Text,
  cs: CSSStyleDeclaration,
  boxOf: (r: DOMRect) => Box,
  alpha: number,
): void {
  const raw = node.data;
  if (!raw.trim()) return;
  const range = document.createRange();
  interface Line { top: number; x: number; start: number; end: number }
  const lines: Line[] = [];
  for (const seg of wordSegmenter.segment(raw)) {
    range.setStart(node, seg.index);
    range.setEnd(node, seg.index + seg.segment.length);
    const rects = range.getClientRects();
    const r = rects[0];
    if (!r || r.width === 0) continue; // collapsed whitespace
    const b = boxOf(r);
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.top - b.y) < 1) {
      last.end = seg.index + seg.segment.length;
    } else if (seg.segment.trim()) {
      lines.push({ top: b.y, x: b.x, start: seg.index, end: seg.index + seg.segment.length });
    }
  }
  if (lines.length === 0) return;

  const sizePx = parseFloat(cs.fontSize);
  ctx.font = fontSpec(cs, sizePx);
  ctx.fillStyle = cs.color;
  ctx.globalAlpha = alpha;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  if ('letterSpacing' in ctx) ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
  // `direction`/`lang` let the shaper pick locale-specific forms where fonts provide them.
  const lang = node.parentElement?.closest('[lang]')?.getAttribute('lang');
  if (lang && 'lang' in ctx) (ctx as CanvasRenderingContext2D & { lang: string }).lang = lang;

  for (const line of lines) {
    let text = raw.slice(line.start, line.end);
    if (cs.whiteSpace === 'normal' || cs.whiteSpace === 'nowrap') text = text.replace(/\s+/g, ' ');
    text = text.trimEnd();
    if (cs.textTransform === 'uppercase') text = text.toUpperCase();
    // A text range's box spans the primary font's ascent + descent, so the baseline sits one
    // font ascent below its top (the same metric canvas reports).
    const ascent = ctx.measureText(text).fontBoundingBoxAscent;
    ctx.fillText(text, line.x, line.top + ascent);
  }
}
