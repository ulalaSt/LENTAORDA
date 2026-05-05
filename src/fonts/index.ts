import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const andantinoPath = resolve(__dirname, 'KZ_Andantino_script.ttf');
const amoresaPath = resolve(__dirname, 'Amoresa.ttf');

export function getFontFiles(): string[] {
  return [andantinoPath, amoresaPath];
}

export const FONT_BUFFERS = {
  'Andantino script': readFileSync(andantinoPath),
  Amoresa: readFileSync(amoresaPath),
};

export type FontFamily = keyof typeof FONT_BUFFERS;
