/** Shubh Aarambh / शुभ आरंभ — white, brown-gold corners, Ganesha header and watermark. */
import { defineTemplate } from './define';

export const template1 = defineTemplate('template-1', {
  sourceAsset: 'template 1.png',
  tone: 'light',
  palette: {
    page: '#ffffff',
    title: '#6f0616',
    heading: '#6f0616',
    label: '#822e21',
    value: '#2a1410',
    rule: '#9c6a14',
    photoBorder: '#9c6a14',
    photoFill: '#f6eee2',
  },
  // The invocation line ends at 40.7 mm; corner ornaments allow text between 31 and 265 mm.
  artworkHeader: { bottomMm: 40.7 },
  safeArea: { top: 45, right: 24, bottom: 34, left: 24 },
  title: { sizePt: 23, spaceAfterMm: 3 },
  sectionGapMm: 4,
  labelWidthMm: 43,
  photo: { widthMm: 36, heightMm: 46, offsetTopMm: 10, radiusMm: 2, borderMm: 0.6 },
});
