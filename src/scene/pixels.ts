import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three';
import type { HeroId } from '../core/heroes.ts';

/** Each hero's color and symbol. Everything on the board that belongs to them uses both. */
export const HERO_COLORS: Record<HeroId, string> = { rill: '#ff8a1f', nim: '#22b8ff', moss: '#7be03a', sable: '#ff5ccf' };

const GLYPHS: Record<HeroId, string[]> = {
  rill: ['....##....', '....##....', '...####...', '...####...', '..######..', '..######..', '.########.', '.########.', '##########', '##########'],
  nim: ['....##....', '...####...', '..######..', '.########.', '##########', '##########', '.########.', '..######..', '...####...', '....##....'],
  moss: ['...####...', '.########.', '.########.', '##########', '##########', '##########', '##########', '.########.', '.########.', '...####...'],
  sable: ['...####...', '.#####....', '.####.....', '####......', '####......', '####.....#', '#####...##', '.########.', '.########.', '...####...'],
};

type Pen = (x: number, y: number, width: number, height: number, color: string) => void;

export function pixelCanvas(width: number, height: number, draw: (pen: Pen) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  draw((x, y, w, h, color) => { context.fillStyle = color; context.fillRect(x, y, w, h); });
  return canvas;
}

export function pixelTexture(width: number, height: number, draw: (pen: Pen) => void) {
  const texture = new CanvasTexture(pixelCanvas(width, height, draw));
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function drawGlyph(pen: Pen, hero: HeroId, left: number, top: number, color: string) {
  GLYPHS[hero].forEach((line, y) => [...line].forEach((mark, x) => { if (mark === '#') pen(left + x, top + y, 1, 1, color); }));
}

export const glyphUrl = (hero: HeroId) => pixelCanvas(12, 12, pen => {
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) drawGlyph(pen, hero, x, y, '#1c1030');
  drawGlyph(pen, hero, 1, 1, HERO_COLORS[hero]);
}).toDataURL();
