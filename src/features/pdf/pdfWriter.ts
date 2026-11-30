/**
 * Minimal in-house PDF writer for the primary "Download PDF" (method I, architecture.md §5.5).
 *
 * Writes a single A4 portrait page (595.28 × 841.89 pt) whose only content is one JPEG image
 * (DCTDecode — the JPEG bytes are embedded unchanged, no re-encoding) scaled to fill the page.
 * No dependency: jsPDF / pdf-lib would add 200–300 KB and neither shapes Devanagari text.
 */

/** A4 in PDF points (1 pt = 1/72 in): 210 mm × 297 mm. */
export const A4_WIDTH_PT = 595.28;
export const A4_HEIGHT_PT = 841.89;

export interface JpegInfo {
  width: number;
  height: number;
  /** 1 = greyscale, 3 = YCbCr/RGB, 4 = CMYK (Adobe). */
  components: 1 | 3 | 4;
}

/** Reads dimensions and colour components from the JPEG's start-of-frame segment. */
export function readJpegInfo(jpeg: Uint8Array): JpegInfo {
  if (jpeg.length < 4 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error('Not a JPEG file');
  let i = 2;
  while (i + 9 < jpeg.length) {
    if (jpeg[i] !== 0xff) throw new Error('Corrupt JPEG: marker expected');
    const marker = jpeg[i + 1]!;
    // Fill bytes and stand-alone markers carry no length.
    if (marker === 0xff) { i += 1; continue; }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    const length = (jpeg[i + 2]! << 8) | jpeg[i + 3]!;
    // SOF0–SOF15 except DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = (jpeg[i + 5]! << 8) | jpeg[i + 6]!;
      const width = (jpeg[i + 7]! << 8) | jpeg[i + 8]!;
      const components = jpeg[i + 9]!;
      if (components !== 1 && components !== 3 && components !== 4) {
        throw new Error(`Unsupported JPEG component count: ${components}`);
      }
      if (width === 0 || height === 0) throw new Error('JPEG has no dimensions');
      return { width, height, components };
    }
    if (marker === 0xda) break; // start of scan without a frame header
    i += 2 + length;
  }
  throw new Error('Corrupt JPEG: no frame header');
}

export interface ImagePdfOptions {
  /** PDF document title (Info dictionary), e.g. the filename stem. Any Unicode. */
  title?: string;
  /** BCP-47 language of the document, e.g. 'hi-IN'. */
  lang?: string;
}

const encoder = new TextEncoder();

/** PDF text string: ASCII literals are escaped; anything else is UTF-16BE hex with a BOM. */
export function pdfString(s: string): string {
  if (/^[\x20-\x7e]*$/.test(s)) return `(${s.replace(/[\\()]/g, (c) => `\\${c}`)})`;
  let hex = 'FEFF';
  for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${hex}>`;
}

/** Builds a complete one-page A4 PDF that shows `jpeg` stretched over the whole page. */
export function buildImagePdf(jpeg: Uint8Array, options: ImagePdfOptions = {}): Uint8Array {
  const info = readJpegInfo(jpeg);
  const colorSpace = info.components === 1 ? '/DeviceGray' : info.components === 3 ? '/DeviceRGB' : '/DeviceCMYK';
  // Adobe CMYK JPEGs store inverted values.
  const decode = info.components === 4 ? ' /Decode [1 0 1 0 1 0 1 0]' : '';
  const content = `q ${A4_WIDTH_PT} 0 0 ${A4_HEIGHT_PT} 0 0 cm /Im0 Do Q\n`;

  const chunks: Uint8Array[] = [];
  let length = 0;
  const offsets: number[] = [];
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (body: string) => {
    offsets.push(length);
    push(`${offsets.length} 0 obj\n${body}\nendobj\n`);
  };

  // Header; the second line's high bytes mark the file as binary for transfer tools.
  push('%PDF-1.4\n');
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const lang = options.lang ? ` /Lang ${pdfString(options.lang)}` : '';
  object(`<< /Type /Catalog /Pages 2 0 R${lang} >>`);
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_WIDTH_PT} ${A4_HEIGHT_PT}] ` +
      '/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>',
  );
  // Image XObject: header, raw JPEG bytes, footer.
  offsets.push(length);
  push(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${info.width} /Height ${info.height} ` +
      `/ColorSpace ${colorSpace} /BitsPerComponent 8${decode} /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
  );
  push(jpeg);
  push('\nendstream\nendobj\n');
  object(`<< /Length ${encoder.encode(content).length} >>\nstream\n${content}endstream`);
  const title = options.title ? ` /Title ${pdfString(options.title)}` : '';
  object(`<<${title} /Producer (Shaadi Mitra by ARIL Labs) /Creator (Shaadi Mitra) >>`);

  const xrefOffset = length;
  const size = offsets.length + 1;
  // Each cross-reference entry is exactly 20 bytes ("nnnnnnnnnn ggggg n" + CR LF).
  let xref = `xref\n0 ${size}\n0000000000 65535 f\r\n`;
  for (const off of offsets) xref += `${String(off).padStart(10, '0')} 00000 n\r\n`;
  push(xref);
  push(`trailer\n<< /Size ${size} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
