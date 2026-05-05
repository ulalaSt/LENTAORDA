import { Design, SlotBox } from '../designs/types';

export interface TemplateData {
  class: string;
  mainText: string;
  name: string;
  school: string;
}

const ANDANTINO_AVG_GLYPH_WIDTH = 0.55;

export function renderTemplate(design: Design, data: TemplateData): string {
  let svg = design.svg;
  for (const [slot, value] of [
    ['class', data.class],
    ['main-text', data.mainText],
    ['name', data.name],
    ['school', data.school],
  ] as const) {
    const box = design.slots[slot];
    if (!box) continue;
    svg = replaceSlot(svg, slot, value, box);
  }
  return svg;
}

function replaceSlot(svg: string, slot: string, value: string, box: SlotBox): string {
  const pattern = new RegExp(
    `(<text[^>]*data-slot="${slot}"[^>]*?)font-size="([^"]+)"([^>]*?)>[^<]*</text>`,
  );
  const escaped = value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const fitted = fitFontSize(value, box);
  const stroke = (fitted * box.strokeRatio).toFixed(2);

  return svg.replace(pattern, (_match, before, _origSize, after) => {
    const cleanedAfter = after.replace(/\sstroke-width="[^"]*"/, '');
    return `${before}font-size="${fitted}"${cleanedAfter} stroke-width="${stroke}">${escaped}</text>`;
  });
}

function fitFontSize(text: string, box: SlotBox): number {
  if (!text.trim()) return box.baseFontSize;
  const availW = box.width * box.padding;
  const estimatedWidth = text.length * box.baseFontSize * ANDANTINO_AVG_GLYPH_WIDTH;
  if (estimatedWidth <= availW) return box.baseFontSize;
  return Math.max(6, Math.floor((availW / estimatedWidth) * box.baseFontSize));
}
