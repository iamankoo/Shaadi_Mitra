/**
 * Minimal PDF inspector for tests (no dependency): page count and size, fonts and whether they
 * are embedded, images, and extracted text.
 *
 * Text is extracted two ways, because PDF viewers differ:
 *  - 'actualText' honours `/Span << /ActualText … >> BDC` marked content (Adobe Acrobat,
 *    poppler/pdftotext and Chrome/Edge's PDFium do). Chromium's print engine stores each
 *    Devanagari cluster's logical text there.
 *  - 'glyphs' maps each glyph through the font's ToUnicode CMap only (what pdf.js — Firefox's
 *    built-in viewer — does). Pre-base matras and reph usually have no 1:1 mapping and are lost.
 *
 * Handles what Chromium (Skia) and Firefox (Cairo) print engines write: uncompressed xref,
 * FlateDecode streams, Type0/Identity-H and simple fonts, Tj/TJ/'/", BT/ET, Tm/Td/TD/T*.
 */
import { inflateSync } from 'node:zlib';

export interface PdfObject {
  dict: string;
  stream: Buffer | null;
}

export interface PdfFont {
  resourceName: string;
  baseFont: string;
  subtype: string;
  embedded: boolean;
}

export interface PdfImage {
  width: number;
  height: number;
  filter: string;
  bytes: number;
  /** Raw stream bytes (the JPEG file itself for DCTDecode images). */
  data: Buffer;
}

export interface PdfInfo {
  version: string;
  pages: { widthPt: number; heightPt: number }[];
  fonts: PdfFont[];
  images: PdfImage[];
  actualTextSpans: number;
  /** Document title from the Info dictionary, if any. */
  title: string | null;
  text: { actualText: string; glyphs: string };
}

export function parseObjects(buf: Buffer): Map<number, PdfObject> {
  const s = buf.toString('latin1');
  const objects = new Map<number, PdfObject>();
  const re = /(\d+)\s+0\s+obj\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const num = Number(m[1]);
    const bodyStart = m.index + m[0].length;
    const end = s.indexOf('endobj', bodyStart);
    if (end < 0) break;
    let body = s.slice(bodyStart, end);
    let stream: Buffer | null = null;
    const streamAt = findStreamKeyword(body);
    if (streamAt >= 0) {
      const dict = body.slice(0, streamAt);
      let dataStart = bodyStart + streamAt + 'stream'.length;
      if (s[dataStart] === '\r') dataStart++;
      if (s[dataStart] === '\n') dataStart++;
      const lenMatch = /\/Length\s+(\d+)(\s+0\s+R)?/.exec(dict);
      let length = -1;
      if (lenMatch && !lenMatch[2]) length = Number(lenMatch[1]);
      let dataEnd = length >= 0 ? dataStart + length : s.indexOf('endstream', dataStart);
      if (length >= 0 && !s.startsWith('endstream', skipWs(s, dataEnd))) dataEnd = s.indexOf('endstream', dataStart);
      // The real `endobj` follows `endstream` (binary data may contain the word "endobj").
      const realEnd = s.indexOf('endobj', s.indexOf('endstream', dataEnd));
      re.lastIndex = realEnd;
      const raw = buf.subarray(dataStart, dataEnd);
      stream = /\/FlateDecode/.test(dict) && !/\/DCTDecode/.test(dict) ? safeInflate(raw) : raw;
      body = dict;
    } else {
      re.lastIndex = end;
    }
    objects.set(num, { dict: body.trim(), stream });
  }
  return objects;
}

function findStreamKeyword(body: string): number {
  const m = /(>>\s*)stream\b/.exec(body);
  return m ? m.index + m[1]!.length : -1;
}

function skipWs(s: string, i: number): number {
  while (i < s.length && /\s/.test(s[i]!)) i++;
  return i;
}

function safeInflate(raw: Buffer): Buffer {
  try {
    return inflateSync(raw);
  } catch {
    return raw;
  }
}

const ref = (dict: string, key: string): number | null => {
  const m = new RegExp(`/${key}\\s+(\\d+)\\s+0\\s+R`).exec(dict);
  return m ? Number(m[1]) : null;
};

/** The `<< … >>` value following `/key` in a dictionary string (balanced), or a referenced object's dict. */
function subDict(objects: Map<number, PdfObject>, dict: string, key: string): string | null {
  const i = dict.search(new RegExp(`/${key}\\s*(<<|\\d+\\s+0\\s+R)`));
  if (i < 0) return null;
  const rest = dict.slice(i + key.length + 1).trimStart();
  if (rest.startsWith('<<')) {
    let depth = 0;
    for (let k = 0; k < rest.length - 1; k++) {
      if (rest[k] === '<' && rest[k + 1] === '<') { depth++; k++; }
      else if (rest[k] === '>' && rest[k + 1] === '>') { depth--; k++; if (depth === 0) return rest.slice(2, k - 1); }
    }
    return null;
  }
  const r = /^(\d+)\s+0\s+R/.exec(rest);
  return r ? objects.get(Number(r[1]))?.dict ?? null : null;
}

function decodeUtf16Hex(hex: string): string {
  let h = hex.replace(/\s+/g, '');
  if (h.toUpperCase().startsWith('FEFF')) h = h.slice(4);
  let out = '';
  for (let i = 0; i + 4 <= h.length; i += 4) out += String.fromCharCode(parseInt(h.slice(i, i + 4), 16));
  return out;
}

function decodePdfStringLiteral(raw: string): Buffer {
  const bytes: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]!;
    if (c !== '\\') { bytes.push(c.charCodeAt(0) & 0xff); continue; }
    const n = raw[++i]!;
    const map: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12, '(': 40, ')': 41, '\\': 92 };
    if (n in map) bytes.push(map[n]!);
    else if (/[0-7]/.test(n)) {
      let oct = n;
      while (oct.length < 3 && /[0-7]/.test(raw[i + 1] ?? '')) oct += raw[++i];
      bytes.push(parseInt(oct, 8) & 0xff);
    } else if (n === '\r' || n === '\n') {
      if (n === '\r' && raw[i + 1] === '\n') i++;
    } else bytes.push(n.charCodeAt(0) & 0xff);
  }
  return Buffer.from(bytes);
}

/** Text string from an Info / ActualText value: (literal) or <hex>, PDFDocEncoding or UTF-16BE. */
function decodeTextString(tok: string): string {
  if (tok.startsWith('<')) return decodeUtf16Hex(tok.slice(1, -1));
  const b = decodePdfStringLiteral(tok.slice(1, -1));
  if (b[0] === 0xfe && b[1] === 0xff) return decodeUtf16Hex(b.subarray(2).toString('hex'));
  return b.toString('latin1');
}

interface CMap {
  codeBytes: number;
  map: Map<number, string>;
}

function parseToUnicode(data: string): CMap {
  const map = new Map<number, string>();
  let codeBytes = 1;
  const cs = /begincodespacerange\s*<([0-9a-fA-F]+)>/.exec(data);
  if (cs) codeBytes = cs[1]!.length / 2;
  for (const block of data.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const m of block[1]!.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) {
      map.set(parseInt(m[1]!, 16), decodeUtf16Hex(m[2]!));
    }
  }
  for (const block of data.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of block[1]!.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<([0-9a-fA-F]*)>|\[([^\]]*)\])/g)) {
      const lo = parseInt(m[1]!, 16);
      const hi = parseInt(m[2]!, 16);
      if (m[4] !== undefined) {
        const base = decodeUtf16Hex(m[4]);
        for (let c = lo; c <= hi; c++) {
          map.set(c, base.slice(0, -1) + String.fromCharCode(base.charCodeAt(base.length - 1) + (c - lo)));
        }
      } else {
        const items = [...m[5]!.matchAll(/<([0-9a-fA-F]*)>/g)].map((x) => decodeUtf16Hex(x[1]!));
        items.forEach((u, k) => map.set(lo + k, u));
      }
    }
  }
  return { codeBytes, map };
}

type Token = { t: 'num'; v: number } | { t: 'name'; v: string } | { t: 'str'; v: Buffer } | { t: 'text'; v: string } | { t: 'arr'; v: Token[] } | { t: 'dict'; v: string } | { t: 'op'; v: string };

/** Tokenizes a content stream (enough for text operators and marked content). */
function tokenize(src: string): Token[] {
  const out: Token[] = [];
  const stack: Token[][] = [out];
  let i = 0;
  const push = (tok: Token) => stack[stack.length - 1]!.push(tok);
  while (i < src.length) {
    const c = src[i]!;
    if (/\s/.test(c)) { i++; continue; }
    if (c === '%') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '[') { const arr: Token[] = []; push({ t: 'arr', v: arr }); stack.push(arr); i++; continue; }
    if (c === ']') { stack.pop(); i++; continue; }
    if (c === '<' && src[i + 1] === '<') {
      let depth = 0; let k = i;
      for (; k < src.length - 1; k++) {
        if (src[k] === '<' && src[k + 1] === '<') { depth++; k++; }
        else if (src[k] === '>' && src[k + 1] === '>') { depth--; k++; if (depth === 0) break; }
      }
      push({ t: 'dict', v: src.slice(i, k + 1) });
      i = k + 1;
      continue;
    }
    if (c === '<') {
      const k = src.indexOf('>', i);
      const hex = src.slice(i + 1, k).replace(/\s+/g, '');
      push({ t: 'str', v: Buffer.from(hex.length % 2 ? hex + '0' : hex, 'hex') });
      i = k + 1;
      continue;
    }
    if (c === '(') {
      let depth = 1; let k = i + 1;
      for (; k < src.length && depth > 0; k++) {
        if (src[k] === '\\') { k++; continue; }
        if (src[k] === '(') depth++;
        else if (src[k] === ')') depth--;
      }
      push({ t: 'str', v: decodePdfStringLiteral(src.slice(i + 1, k - 1)) });
      i = k;
      continue;
    }
    if (c === '/') {
      let k = i + 1;
      while (k < src.length && !/[\s/\[\]<>()%{}]/.test(src[k]!)) k++;
      push({ t: 'name', v: src.slice(i + 1, k) });
      i = k;
      continue;
    }
    let k = i;
    while (k < src.length && !/[\s/\[\]<>()%{}]/.test(src[k]!)) k++;
    if (k === i) { i++; continue; }
    const word = src.slice(i, k);
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) push({ t: 'num', v: Number(word) });
    else push({ t: 'op', v: word });
    i = k;
  }
  return out;
}

function decodeGlyphs(bytes: Buffer, cmap: CMap | undefined): string {
  if (!cmap) return bytes.toString('latin1');
  let s = '';
  for (let i = 0; i + cmap.codeBytes <= bytes.length; i += cmap.codeBytes) {
    const code = cmap.codeBytes === 2 ? bytes.readUInt16BE(i) : bytes[i]!;
    s += cmap.map.get(code) ?? '\u0000';
  }
  return s;
}

function extractPageText(content: string, fonts: Map<string, CMap | undefined>, mode: 'actualText' | 'glyphs'): string {
  const tokens = tokenize(content);
  let out = '';
  let cmap: CMap | undefined;
  let lastY: number | null = null;
  let operands: Token[] = [];
  let actualDepth = 0; // >0 while inside an ActualText span (its glyphs are suppressed)
  const mcStack: boolean[] = [];
  let lineY = 0;
  const moveTo = (y: number) => {
    if (lastY !== null && Math.abs(y - lastY) > 0.5) out += '\n';
    else if (lastY !== null && out && !out.endsWith(' ') && !out.endsWith('\n')) out += ' ';
    lastY = y;
  };
  const show = (bytes: Buffer) => {
    if (actualDepth === 0) out += decodeGlyphs(bytes, cmap);
  };
  for (const tok of tokens) {
    if (tok.t !== 'op') { operands.push(tok); continue; }
    const op = tok.v;
    const nums = operands.filter((o): o is { t: 'num'; v: number } => o.t === 'num').map((o) => o.v);
    switch (op) {
      case 'Tf': {
        const name = operands.find((o) => o.t === 'name');
        cmap = name ? fonts.get(name.v as string) : undefined;
        break;
      }
      case 'Tm':
        lineY = nums[5] ?? lineY;
        moveTo(lineY);
        break;
      case 'Td':
      case 'TD':
        if ((nums[1] ?? 0) !== 0) { lineY += nums[1]!; moveTo(lineY); }
        break;
      case 'T*':
        out += '\n';
        break;
      case 'Tj':
      case "'":
      case '"': {
        const s = operands.filter((o) => o.t === 'str').pop();
        if (s) show(s.v as Buffer);
        break;
      }
      case 'TJ': {
        const arr = operands.find((o) => o.t === 'arr');
        if (arr) for (const el of arr.v as Token[]) {
          if (el.t === 'str') show(el.v);
          else if (el.t === 'num' && el.v < -250 && actualDepth === 0) out += ' '; // wide gap = word space
        }
        break;
      }
      case 'BDC': {
        const d = operands.find((o) => o.t === 'dict');
        const at = d && /\/ActualText\s*(<[0-9a-fA-F\s]*>|\((?:\\.|[^\\)])*\))/.exec(d.v as string);
        if (mode === 'actualText' && at) {
          if (actualDepth === 0) out += decodeTextString(at[1]!);
          actualDepth++;
          mcStack.push(true);
        } else mcStack.push(false);
        break;
      }
      case 'BMC':
        mcStack.push(false);
        break;
      case 'EMC':
        if (mcStack.pop()) actualDepth--;
        break;
    }
    operands = [];
  }
  return out;
}

export function inspectPdf(buf: Buffer): PdfInfo {
  const objects = parseObjects(buf);
  const version = /%PDF-(\d\.\d)/.exec(buf.subarray(0, 16).toString('latin1'))?.[1] ?? '';
  const pages: PdfInfo['pages'] = [];
  const fonts: PdfFont[] = [];
  const images: PdfImage[] = [];
  const texts = { actualText: [] as string[], glyphs: [] as string[] };

  for (const [, obj] of objects) {
    if (/\/Subtype\s*\/Image/.test(obj.dict)) {
      images.push({
        width: Number(/\/Width\s+(\d+)/.exec(obj.dict)?.[1] ?? 0),
        height: Number(/\/Height\s+(\d+)/.exec(obj.dict)?.[1] ?? 0),
        filter: /\/Filter\s*\/(\w+)/.exec(obj.dict)?.[1] ?? 'none',
        bytes: Number(/\/Length\s+(\d+)/.exec(obj.dict)?.[1] ?? 0),
        data: obj.stream ?? Buffer.alloc(0),
      });
    }
  }

  // Pages in document order: walk the page tree from the catalog.
  const catalog = [...objects.values()].find((o) => /\/Type\s*\/Catalog/.test(o.dict));
  const pageNums: number[] = [];
  const walk = (n: number) => {
    const o = objects.get(n);
    if (!o) return;
    if (/\/Type\s*\/Pages/.test(o.dict)) {
      const kids = /\/Kids\s*\[([^\]]*)\]/.exec(o.dict)?.[1] ?? '';
      for (const k of kids.matchAll(/(\d+)\s+0\s+R/g)) walk(Number(k[1]));
    } else if (/\/Type\s*\/Page\b/.test(o.dict)) pageNums.push(n);
  };
  const root = catalog ? ref(catalog.dict, 'Pages') : null;
  if (root !== null) walk(root);

  const seenFonts = new Set<number>();
  for (const pn of pageNums) {
    const page = objects.get(pn)!;
    const box = /\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/.exec(page.dict);
    if (box) pages.push({ widthPt: Number(box[3]) - Number(box[1]), heightPt: Number(box[4]) - Number(box[2]) });

    const resources = subDict(objects, page.dict, 'Resources') ?? '';
    const fontDict = subDict(objects, resources, 'Font') ?? '';
    const cmaps = new Map<string, CMap | undefined>();
    for (const fm of fontDict.matchAll(/\/([^\s/<>[\]()]+)\s+(\d+)\s+0\s+R/g)) {
      const fnum = Number(fm[2]);
      const f = objects.get(fnum);
      if (!f) continue;
      const tu = ref(f.dict, 'ToUnicode');
      const tuData = tu !== null ? objects.get(tu)?.stream?.toString('latin1') : undefined;
      cmaps.set(fm[1]!, tuData ? parseToUnicode(tuData) : undefined);
      if (seenFonts.has(fnum)) continue;
      seenFonts.add(fnum);
      // Embedded font file lives on the FontDescriptor (of the descendant font for Type0).
      let descDict = f.dict;
      const desc = ref(f.dict, 'DescendantFonts') ?? /\/DescendantFonts\s*\[\s*(\d+)\s+0\s+R/.exec(f.dict)?.[1];
      if (desc !== null && desc !== undefined) descDict = objects.get(Number(desc))?.dict ?? descDict;
      const fd = ref(descDict, 'FontDescriptor');
      const fdDict = fd !== null ? objects.get(fd)?.dict ?? '' : '';
      fonts.push({
        resourceName: fm[1]!,
        baseFont: /\/BaseFont\s*\/([^\s/<>[\]]+)/.exec(f.dict)?.[1] ?? '?',
        subtype: /\/Subtype\s*\/(\w+)/.exec(f.dict)?.[1] ?? '?',
        embedded: /\/FontFile[23]?\s+\d+\s+0\s+R/.test(fdDict),
      });
    }
    // Contents: one stream or an array of streams.
    const single = ref(page.dict, 'Contents');
    const arr = /\/Contents\s*\[([^\]]*)\]/.exec(page.dict)?.[1];
    const streams = arr ? [...arr.matchAll(/(\d+)\s+0\s+R/g)].map((m) => Number(m[1])) : single !== null ? [single] : [];
    const content = streams.map((n) => objects.get(n)?.stream?.toString('latin1') ?? '').join('\n');
    texts.actualText.push(extractPageText(content, cmaps, 'actualText'));
    texts.glyphs.push(extractPageText(content, cmaps, 'glyphs'));
  }

  const trailerInfo = /\/Info\s+(\d+)\s+0\s+R/.exec(buf.toString('latin1'));
  const infoDict = trailerInfo ? objects.get(Number(trailerInfo[1]))?.dict ?? '' : '';
  const titleTok = /\/Title\s*(<[0-9a-fA-F\s]*>|\((?:\\.|[^\\)])*\))/.exec(infoDict)?.[1];

  return {
    version,
    pages,
    fonts,
    images,
    actualTextSpans: [...objects.values()].reduce(
      (n, o) => n + ((o.stream?.toString('latin1') ?? '') + o.dict).split('/ActualText').length - 1,
      0,
    ),
    title: titleTok ? decodeTextString(titleTok) : null,
    text: { actualText: texts.actualText.join('\f'), glyphs: texts.glyphs.join('\f') },
  };
}

/** Whitespace-insensitive containment (extractors differ in where they put spaces/newlines). */
export function containsLoosely(haystack: string, needle: string): boolean {
  const norm = (s: string) => s.normalize('NFC').replace(/\s+/g, '');
  return norm(haystack).includes(norm(needle));
}
