/**
 * Primary "Download PDF" (method I): page → canvas → JPEG → one-page A4 PDF → exact filename.
 */
import { pdfBaseName, pdfFileName } from '../../utils/filename';
import { buildImagePdf } from './pdfWriter';
import { A4_300DPI_WIDTH, canvasToJpeg, rasterizePage } from './rasterize';

export interface ImagePdfRequest {
  /** The unscaled A4 page element. */
  page: HTMLElement;
  /** Name field value; becomes `<username>_BIO-DATA_ARIL-Labs.pdf`. */
  name: string;
  /** BCP-47 language of the biodata (stored in the PDF catalog). */
  lang: string;
  widthPx?: number;
  jpegQuality?: number;
}

export interface ImagePdfResult {
  blob: Blob;
  filename: string;
  widthPx: number;
  heightPx: number;
  jpegBytes: number;
  /** Milliseconds per stage. */
  timings: { rasterize: number; encode: number; write: number; total: number };
}

export async function createImagePdf(req: ImagePdfRequest): Promise<ImagePdfResult> {
  const t0 = performance.now();
  const canvas = await rasterizePage(req.page, { widthPx: req.widthPx ?? A4_300DPI_WIDTH });
  const t1 = performance.now();
  const jpeg = await canvasToJpeg(canvas, req.jpegQuality ?? 0.92);
  const t2 = performance.now();
  const pdf = buildImagePdf(jpeg, { title: pdfBaseName(req.name), lang: req.lang });
  const blob = new Blob([pdf as BlobPart], { type: 'application/pdf' });
  const t3 = performance.now();
  const result: ImagePdfResult = {
    blob,
    filename: pdfFileName(req.name),
    widthPx: canvas.width,
    heightPx: canvas.height,
    jpegBytes: jpeg.length,
    timings: { rasterize: t1 - t0, encode: t2 - t1, write: t3 - t2, total: t3 - t0 },
  };
  // Release the large backing store promptly on memory-constrained phones.
  canvas.width = 0;
  canvas.height = 0;
  return result;
}
