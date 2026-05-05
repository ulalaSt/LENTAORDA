import { DESIGN_21_SVG } from './design-21-svg';
import { Design } from './types';

export const design21: Design = {
  id: 21,
  label: 'Дизайн #21',
  svg: DESIGN_21_SVG,
  pageWidthMm: 1800,
  pageHeightMm: 100,
  slots: {
    class: { width: 90, height: 35, baseFontSize: 20, strokeRatio: 0.1, padding: 0.85 },
    'main-text': { width: 280, height: 80, baseFontSize: 50, strokeRatio: 0.1, padding: 0.92 },
    name: { width: 230, height: 28, baseFontSize: 24, strokeRatio: 0.1, padding: 0.9 },
  },
  defaults: {
    mainText: 'Class teacher',
    school: '',
    class: '9 synyp',
  },
};
