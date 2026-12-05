/**
 * The shape of one biodata template. All geometry is in millimetres on a 210 × 297 mm page, so
 * it is identical at every screen size, in print and in the future PDF export.
 */
import type { Lang, TemplateId } from '../state/schema';

export const PAGE = { widthMm: 210, heightMm: 297 } as const;

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Palette {
  /** Page colour behind the artwork (shows only while the image loads). */
  page: string;
  title: string;
  heading: string;
  label: string;
  value: string;
  rule: string;
  photoBorder: string;
  photoFill: string;
}

export interface PhotoSlot {
  widthMm: number;
  heightMm: number;
  /** Distance from the top of the personal-details block to the frame. */
  offsetTopMm: number;
  radiusMm: number;
  borderMm: number;
}

export interface BiodataTemplate {
  id: TemplateId;
  /** The owner's original design file this template is derived from (never modified). */
  sourceAsset: string;
  /** Display name per UI language (owner decision D19), taken from the dictionaries. */
  name: Record<Lang, string>;
  /** Derived copies made by `npm run assets`. */
  art: { screen: string; print: string; thumb: string };
  tone: 'light' | 'dark';
  palette: Palette;
  /** Header already painted in the artwork (Ganesha and invocation), if any. Never covered. */
  artworkHeader: { bottomMm: number } | null;
  /** Where live text and the photo may go: clear of the border, corner ornaments and header. */
  safeArea: Insets;
  title: { sizePt: number; spaceAfterMm: number };
  sectionGapMm: number;
  labelWidthMm: number;
  photo: PhotoSlot;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The content box (mm) described by a template's safe area. */
export function contentRect(t: Pick<BiodataTemplate, 'safeArea'>): Rect {
  const s = t.safeArea;
  return { x: s.left, y: s.top, width: PAGE.widthMm - s.left - s.right, height: PAGE.heightMm - s.top - s.bottom };
}
