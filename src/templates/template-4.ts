/** Royal Dark Traditional / रॉयल डार्क पारंपरिक — navy, gold border, Ganesha header. */
import { defineTemplate } from './define';

export const template4 = defineTemplate('template-4', {
  sourceAsset: 'template 4.png',
  tone: 'dark',
  palette: {
    page: '#000616',
    title: '#e8b04a',
    heading: '#e8b04a',
    label: '#d6933c',
    value: '#f6ead7',
    rule: '#d6933c',
    photoBorder: '#d6933c',
    photoFill: '#101a33',
  },
  // The invocation line ends at 47.3 mm; corner ornaments allow text between 45 and 269 mm.
  artworkHeader: { bottomMm: 47.3 },
  safeArea: { top: 51, right: 24, bottom: 30, left: 24 },
  title: { sizePt: 23, spaceAfterMm: 3 },
  sectionGapMm: 4,
  labelWidthMm: 43,
  photo: { widthMm: 36, heightMm: 46, offsetTopMm: 10, radiusMm: 2, borderMm: 0.6 },
});
