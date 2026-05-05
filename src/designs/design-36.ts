import { DESIGN_36_SVG } from './design-36-svg';
import { Design } from './types';

export const design36: Design = {
  id: 36,
  label: 'Дизайн #36',
  svg: DESIGN_36_SVG,
  pageWidthMm: 1800,
  pageHeightMm: 100,
  slots: {
    class: { width: 50, height: 50, baseFontSize: 40, strokeRatio: 0.1, padding: 0.7 },
    'main-text': { width: 700, height: 80, baseFontSize: 65, strokeRatio: 0.1, padding: 0.92 },
    name: { width: 700, height: 30, baseFontSize: 25, strokeRatio: 0.1, padding: 0.9 },
    school: { width: 700, height: 22, baseFontSize: 16, strokeRatio: 0.2, padding: 0.9 },
  },
  defaults: {
    mainText: 'Uzdik kualik iegeri 2026',
    school: '№179 orta mektep',
    class: '11',
  },
};
