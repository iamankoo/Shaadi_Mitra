/** Royal Dark Plain / रॉयल डार्क सादा — navy, gold double border and side diamonds, no header. */
import { defineTemplate } from './define';

export const template3 = defineTemplate('template-3', {
  sourceAsset: 'template 3.png',
  tone: 'dark',
  palette: {
    page: '#00071b',
    title: '#e8b04a',
    heading: '#e8b04a',
    label: '#d6933c',
    value: '#f6ead7',
    rule: '#d6933c',
    photoBorder: '#d6933c',
    photoFill: '#101a33',
  },
  artworkHeader: null,
  safeArea: { top: 25, right: 24, bottom: 30, left: 24 },
  title: { sizePt: 28, spaceAfterMm: 6 },
  sectionGapMm: 6,
  labelWidthMm: 44,
  photo: { widthMm: 38, heightMm: 48, offsetTopMm: 11, radiusMm: 2, borderMm: 0.6 },
});
