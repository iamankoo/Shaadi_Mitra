/** Royal Maroon / रॉयल मरून — white, maroon double border with floral corners, no header. */
import { defineTemplate } from './define';

export const template2 = defineTemplate('template-2', {
  sourceAsset: 'template 2.png',
  tone: 'light',
  palette: {
    page: '#ffffff',
    title: '#6b0610',
    heading: '#6b0610',
    label: '#7a1620',
    value: '#2a1410',
    rule: '#6b0610',
    photoBorder: '#6b0610',
    photoFill: '#f6ecec',
  },
  artworkHeader: null,
  safeArea: { top: 24, right: 23, bottom: 26, left: 23 },
  title: { sizePt: 28, spaceAfterMm: 6 },
  sectionGapMm: 6,
  labelWidthMm: 44,
  photo: { widthMm: 38, heightMm: 48, offsetTopMm: 11, radiusMm: 2, borderMm: 0.6 },
});
