import { Resvg } from '@resvg/resvg-js';
import PDFDocument from 'pdfkit';
import SVGtoPDF from 'svg-to-pdfkit';
import { renderTemplate, TemplateData } from './template';
import { getFontFiles, FONT_BUFFERS } from '../fonts';
import { Design } from '../designs/types';

const MM_TO_PT = 72 / 25.4;
const PREVIEW_BG_COLOR = '#023141';
const PREVIEW_PADDING = 60;
const PREVIEW_WIDTH = 2400;

export function svgToPng(svg: string, fontFiles: string[], pngWidth: number): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: pngWidth },
    font: { fontFiles, loadSystemFonts: false },
  });
  return resvg.render().asPng();
}

export async function generatePdf(
  design: Design,
  names: string[],
  opts: { class: string; mainText: string; school: string },
): Promise<Uint8Array> {
  const pageWidthPt = design.pageWidthMm * MM_TO_PT;
  const pageHeightPt = design.pageHeightMm * MM_TO_PT;

  const doc = new PDFDocument({
    size: [pageWidthPt, pageHeightPt],
    margin: 0,
    autoFirstPage: false,
  });

  doc.registerFont('Andantino script', FONT_BUFFERS['Andantino script']);
  doc.registerFont('Amoresa', FONT_BUFFERS.Amoresa);

  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<void>((resolve) => doc.on('end', () => resolve()));

  for (const name of names) {
    doc.addPage({ size: [pageWidthPt, pageHeightPt], margin: 0 });
    const svg = renderTemplate(design, {
      class: opts.class,
      mainText: opts.mainText,
      name,
      school: opts.school,
    });
    SVGtoPDF(doc, svg, 0, 0, {
      width: pageWidthPt,
      height: pageHeightPt,
      preserveAspectRatio: 'none',
      fontCallback: (family: string) => family,
    });
  }

  doc.end();
  await done;
  return new Uint8Array(Buffer.concat(chunks));
}

export function generatePreviewPng(
  design: Design,
  firstName: string,
  opts: { class: string; mainText: string; school: string },
): Buffer {
  const fonts = getFontFiles();
  const data: TemplateData = {
    class: opts.class,
    mainText: opts.mainText,
    name: firstName,
    school: opts.school,
  };
  const svg = renderTemplate(design, data);
  const wrapped = wrapWithBackground(
    svg,
    design.pageWidthMm,
    design.pageHeightMm,
    PREVIEW_PADDING,
    PREVIEW_BG_COLOR,
  );
  return svgToPng(wrapped, fonts, PREVIEW_WIDTH);
}

function wrapWithBackground(
  svg: string,
  width: number,
  height: number,
  padding: number,
  color: string,
): string {
  const totalW = width + padding * 2;
  const totalH = height + padding * 2;
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return `<svg width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}" xmlns="http://www.w3.org/2000/svg">
<rect width="${totalW}" height="${totalH}" fill="${color}"/>
<g transform="translate(${padding}, ${padding})">${inner}</g>
</svg>`;
}
