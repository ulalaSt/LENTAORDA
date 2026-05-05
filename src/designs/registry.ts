import { design36 } from './design-36';
import { design21 } from './design-21';
import { Design } from './types';

export const DESIGNS: Record<number, Design> = {
  21: design21,
  36: design36,
};

export function getDesign(id: number): Design | undefined {
  return DESIGNS[id];
}

export function listDesigns(): Design[] {
  return Object.values(DESIGNS).sort((a, b) => a.id - b.id);
}
