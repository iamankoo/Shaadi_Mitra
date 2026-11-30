import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { A4_HEIGHT_PT, A4_WIDTH_PT, buildImagePdf, pdfString, readJpegInfo } from '../../src/features/pdf/pdfWriter';
import { inspectPdf, parseObjects } from '../e2e/helpers/pdf';

let rgbJpeg: Uint8Array;
let greyJpeg: Uint8Array;

beforeAll(async () => {
  rgbJpeg = new Uint8Array(
    await sharp({ create: { width: 248, height: 351, channels: 3, background: '#00071b' } }).jpeg({ quality: 90 }).toBuffer(),
  );
  greyJpeg = new Uint8Array(
    await sharp({ create: { width: 40, height: 20, channels: 3, background: '#808080' } }).toColourspace('b-w').jpeg().toBuffer(),
  );
});

const text = (b: Uint8Array) => Buffer.from(b).toString('latin1');

describe('readJpegInfo', () => {
  it('reads size and components from the frame header', () => {
    expect(readJpegInfo(rgbJpeg)).toEqual({ width: 248, height: 351, components: 3 });
    expect(readJpegInfo(greyJpeg)).toEqual({ width: 40, height: 20, components: 1 });
  });

  it('rejects data that is not a JPEG', () => {
    expect(() => readJpegInfo(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toThrow(/Not a JPEG/);
    expect(() => readJpegInfo(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toThrow();
  });
});

describe('pdfString', () => {
  it('escapes ASCII literals', () => {
    expect(pdfString('a(b)c\\d')).toBe('(a\\(b\\)c\\\\d)');
  });

  it('writes non-ASCII as UTF-16BE hex with a byte-order mark', () => {
    expect(pdfString('क')).toBe('<FEFF0915>');
    expect(pdfString('राम_BIO')).toBe('<FEFF0930093E092E005F00420049004F>');
  });
});

describe('buildImagePdf', () => {
  it('writes a valid single-page A4 PDF with correct cross-reference offsets', () => {
    const pdf = buildImagePdf(rgbJpeg, { title: 'Test_User_BIO-DATA_ARIL-Labs', lang: 'en-IN' });
    const s = text(pdf);
    expect(s.startsWith('%PDF-1.4\n')).toBe(true);
    expect(s.trimEnd().endsWith('%%EOF')).toBe(true);

    // startxref points at the xref table; every entry points at its "N 0 obj".
    const startxref = Number(/startxref\n(\d+)\n%%EOF/.exec(s)![1]);
    expect(s.slice(startxref, startxref + 4)).toBe('xref');
    const table = s.slice(startxref).split('trailer')[0]!;
    const [, countLine, ...entries] = table.trim().split(/\r?\n/);
    const size = Number(countLine!.split(' ')[1]);
    expect(size).toBe(7);
    expect(entries[0]).toBe('0000000000 65535 f');
    for (let n = 1; n < size; n++) {
      const offset = Number(entries[n]!.slice(0, 10));
      expect(s.slice(offset, offset + `${n} 0 obj`.length)).toBe(`${n} 0 obj`);
    }
    // Every xref line is exactly 20 bytes including CR LF.
    for (const line of table.match(/\d{10} \d{5} [nf]\r\n/g)!) expect(line.length).toBe(20);
    expect(/trailer\n<< \/Size 7 \/Root 1 0 R \/Info 6 0 R >>/.test(s)).toBe(true);
  });

  it('page is exactly A4 portrait and the image fills it', () => {
    const info = inspectPdf(Buffer.from(buildImagePdf(rgbJpeg)));
    expect(info.pages).toEqual([{ widthPt: A4_WIDTH_PT, heightPt: A4_HEIGHT_PT }]);
    expect(A4_WIDTH_PT).toBeCloseTo((210 / 25.4) * 72, 2);
    expect(A4_HEIGHT_PT).toBeCloseTo((297 / 25.4) * 72, 2);
    expect(text(buildImagePdf(rgbJpeg))).toContain(`q ${A4_WIDTH_PT} 0 0 ${A4_HEIGHT_PT} 0 0 cm /Im0 Do Q`);
    expect(info.fonts).toEqual([]);
  });

  it('embeds the JPEG bytes unchanged (DCTDecode, no re-encoding)', () => {
    const info = inspectPdf(Buffer.from(buildImagePdf(rgbJpeg)));
    expect(info.images).toHaveLength(1);
    expect(info.images[0]).toMatchObject({ width: 248, height: 351, filter: 'DCTDecode', bytes: rgbJpeg.length });
    expect(Buffer.from(info.images[0]!.data).equals(Buffer.from(rgbJpeg))).toBe(true);
  });

  it('uses the right colour space for greyscale JPEGs', () => {
    expect(text(buildImagePdf(greyJpeg))).toContain('/ColorSpace /DeviceGray');
    expect(text(buildImagePdf(rgbJpeg))).toContain('/ColorSpace /DeviceRGB');
  });

  it('stores a Devanagari title and the document language', () => {
    const pdf = Buffer.from(buildImagePdf(rgbJpeg, { title: 'अदिति_क्षत्रिय_BIO-DATA_ARIL-Labs', lang: 'hi-IN' }));
    expect(inspectPdf(pdf).title).toBe('अदिति_क्षत्रिय_BIO-DATA_ARIL-Labs');
    const catalog = [...parseObjects(pdf).values()].find((o) => o.dict.includes('/Catalog'))!;
    expect(catalog.dict).toContain('/Lang (hi-IN)');
  });

  it('omits optional entries when not given', () => {
    const s = text(buildImagePdf(rgbJpeg));
    expect(s).not.toContain('/Title');
    expect(s).not.toContain('/Lang');
  });
});
