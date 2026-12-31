import type { Group } from 'three';
import { PartBuilder } from './parts.ts';
import { assemble, type Joints } from './rig.ts';
import { ball, box, cone, disc, gem, hoop, lump, star, tube } from './shapes.ts';

const SKIN = '#8fd67a', SKIN_DARK = '#5da65a', SUIT = '#fff1dc', SHIRT = '#ff4f9a', GOLD = '#ffcc3d', AFRO = '#8a3fe0', INK = '#1c1030';
const fiveStar = star(5, 0.5);

let template: Group | undefined;

export function discoZombieModel(): Group {
  if (template) return template;

  const head = new PartBuilder();
  head.solid(ball, SKIN, { at: [0, 0.19, 0], scale: [0.235, 0.225, 0.215], smooth: true });
  // The afro: a big lump with smaller ones around its rim.
  head.solid(lump, AFRO, { at: [0, 0.38, -0.15], scale: [0.33, 0.27, 0.24] });
  for (let i = 0; i < 7; i++) {
    const angle = -0.25 + i / 6 * (Math.PI + 0.5);
    head.solid(lump, i % 2 ? AFRO : '#a157f2', { at: [Math.cos(angle) * 0.29, 0.36 + Math.sin(angle) * 0.2, -0.13], scale: [0.11, 0.11, 0.12] });
  }
  // Star shades, one lens slipping down.
  for (const side of [-1, 1]) {
    const at: [number, number, number] = [side * 0.1, side > 0 ? 0.215 : 0.195, 0.232];
    head.flat(fiveStar, INK, { at, rotate: [0, side * 0.3, side * 0.1], scale: [0.118, 0.118, 1] });
    head.flat(fiveStar, side > 0 ? '#ffe14d' : '#ff5fb0', { at: [at[0], at[1], at[2] + 0.006], rotate: [0, side * 0.3, side * 0.1], scale: [0.09, 0.09, 1] });
    head.flat(disc, '#ffffff', { at: [at[0] + 0.02, at[1] + 0.025, at[2] + 0.014], scale: [0.013, 0.02, 1] });
    head.solid(box, SUIT, { at: [side * 0.21, 0.13, 0.03], scale: [0.02, 0.1, 0.06], outline: 0 });
  }
  // A crooked groan with one good tooth, and stitches on the cheek.
  head.flat(disc, INK, { at: [0.01, 0.07, 0.192], rotate: [0.35, 0, 0.1], scale: [0.07, 0.036, 1] });
  head.flat(box, '#ffffff', { at: [0.035, 0.087, 0.204], rotate: [0.35, 0, 0], scale: [0.024, 0.026, 0.004] });
  head.flat(box, SKIN_DARK, { at: [-0.145, 0.1, 0.172], rotate: [0, -0.7, 0.6], scale: [0.07, 0.01, 0.004] });
  head.flat(box, SKIN_DARK, { at: [-0.145, 0.1, 0.174], rotate: [0, -0.7, -0.9], scale: [0.03, 0.01, 0.004] });

  const torso = new PartBuilder();
  torso.solid(tube(0.045, 0.05, 0.09, 6), SKIN, { at: [0, 0.3, 0], outline: 0 });
  torso.solid(tube(0.15, 0.11, 0.29, 7), SUIT, { at: [0, 0.145, 0], scale: [1, 1, 0.75] });
  torso.solid(cone, SKIN, { at: [0, 0.19, 0.075], rotate: [Math.PI, 0, 0], scale: [0.075, 0.22, 0.05], outline: 0 });
  for (const side of [-1, 1]) {
    torso.solid(cone, SHIRT, { at: [side * 0.095, 0.26, 0.09], rotate: [0.3, 0, side * -1.9], scale: [0.05, 0.17, 0.02], outline: 0.01 });
  }
  torso.solid(gem, GOLD, { at: [0, 0.14, 0.135], scale: [0.04, 0.04, 0.02], outline: 0.01 });
  torso.solid(tube(0.12, 0.12, 0.045, 7), SHIRT, { at: [0, 0.015, 0], scale: [1, 1, 0.8], outline: 0.008 });
  torso.solid(box, GOLD, { at: [0, 0.015, 0.1], scale: [0.065, 0.055, 0.02], outline: 0.008 });

  const arm = () => {
    const part = new PartBuilder();
    part.solid(tube(0.05, 0.045, 0.13, 6), SUIT, { at: [0, -0.05, 0] });
    part.solid(tube(0.045, 0.085, 0.09, 7), SUIT, { at: [0, -0.145, 0] });
    part.solid(gem, SKIN, { at: [0, -0.215, 0], scale: [0.048, 0.05, 0.045] });
    // Always pointing at the ceiling, or at you.
    part.solid(tube(0.014, 0.016, 0.09, 5), SKIN, { at: [0, -0.28, 0], outline: 0.01 });
    return part;
  };
  const armL = arm().solid(hoop, GOLD, { at: [0, -0.185, 0], rotate: [Math.PI / 2, 0, 0], scale: [0.05, 0.05, 0.05], outline: 0 });

  const leg = () => {
    const part = new PartBuilder();
    part.solid(tube(0.06, 0.05, 0.12, 6), SUIT, { at: [0, -0.05, 0] });
    part.solid(tube(0.05, 0.115, 0.13, 7), SUIT, { at: [0, -0.165, 0] });
    part.solid(box, SHIRT, { at: [0, -0.25, 0.03], scale: [0.1, 0.05, 0.17] });
    return part.build();
  };

  const parts: Joints = { torso: torso.build(), head: head.build(), armL: armL.build(), armR: arm().build(), legL: leg(), legR: leg() };
  return template = assemble(parts);
}
