import type { Group } from 'three';
import type { HeroId } from '../core/heroes.ts';
import { PartBuilder, type Triple } from './parts.ts';
import { assemble } from './rig.ts';
import { ball, box, cone, disc, gem, hairCap, hoop, lump, tube } from './shapes.ts';

export type HeroLook = { color: string; hair: string; hairDark: string; eyes: string; skin: string; cloth: string; trim: string; /** Sides of the matching floor marker. */ sides: number };

export const HERO_LOOKS: Record<HeroId, HeroLook> = {
  rill: { color: '#ff8a3d', hair: '#ff7a2f', hairDark: '#d9501f', eyes: '#d8482a', skin: '#ffd9bd', cloth: '#2f3f78', trim: '#ffd35c', sides: 3 },
  nim: { color: '#4cc3ff', hair: '#56c8ff', hairDark: '#2b8fe0', eyes: '#2a7be0', skin: '#ffe2cf', cloth: '#f4f6ff', trim: '#ff6fa8', sides: 4 },
  moss: { color: '#8be04e', hair: '#7ccb4a', hairDark: '#4c9a3c', eyes: '#3f8f3a', skin: '#d99a6c', cloth: '#7a4a2c', trim: '#ffe08a', sides: 24 },
  sable: { color: '#c78bff', hair: '#3f2f6e', hairDark: '#2b1f52', eyes: '#a34dff', skin: '#f6dcd8', cloth: '#5a2f86', trim: '#ffcf5e', sides: 6 },
};

const HEAD = 0.235;
const HEAD_Y = 0.2;

/** Puts something on the curved front of the face. */
function onFace(yaw: number, y: number, lift: number): { at: Triple; rotate: Triple } {
  const radius = Math.sqrt(HEAD ** 2 - (y - HEAD_Y) ** 2) * 0.97 + lift;
  return { at: [Math.sin(yaw) * radius, y, Math.cos(yaw) * radius], rotate: [0, yaw, 0] };
}

function face(head: PartBuilder, look: HeroLook) {
  head.solid(ball, look.skin, { at: [0, HEAD_Y, 0], scale: [HEAD, HEAD * 0.96, HEAD * 0.95], smooth: true });
  for (const side of [-1, 1]) {
    const yaw = side * 0.42, y = 0.185;
    head.flat(disc, '#ffffff', { ...onFace(yaw, y, 0.004), scale: [0.056, 0.072, 1] });
    head.flat(disc, look.eyes, { ...onFace(yaw * 0.95, y - 0.006, 0.008), scale: [0.043, 0.062, 1] });
    head.flat(disc, '#1c1030', { ...onFace(yaw * 0.95, y + 0.006, 0.011), scale: [0.024, 0.038, 1] });
    head.flat(disc, '#ffffff', { ...onFace(yaw * 0.95 + 0.07, y + 0.026, 0.015), scale: [0.017, 0.02, 1] });
    const lash = onFace(yaw, y + 0.068, 0.012);
    head.flat(box, '#1c1030', { at: lash.at, rotate: [0, yaw, side * -0.12], scale: [0.115, 0.022, 0.006] });
    head.flat(disc, '#ff9d94', { ...onFace(side * 0.72, 0.115, 0.005), scale: [0.032, 0.016, 1] });
  }
  head.flat(disc, '#8c3040', { ...onFace(0, 0.092, 0.006), scale: [0.026, 0.013, 1] });
}

/** A lock of hair: a cone from `at` pointing along the rotation. */
const lock = (head: PartBuilder, color: string, at: Triple, rotate: Triple, length: number, width = 0.07) =>
  head.solid(cone, color, { at, rotate, scale: [width, length, width * 0.75] });

function fringe(head: PartBuilder, color: string, lengths: number[]) {
  lengths.forEach((length, i) => {
    const yaw = (i / (lengths.length - 1) - 0.5) * 1.9;
    lock(head, color, [Math.sin(yaw) * 0.225, 0.345 - length * 0.3, Math.cos(yaw) * 0.222], [Math.PI - 0.12, -yaw, 0], length, 0.068);
  });
}

function cap(head: PartBuilder, color: string) {
  head.solid(hairCap, color, { at: [0, HEAD_Y + 0.015, -0.018], rotate: [-0.42, 0, 0], scale: [0.262, 0.262, 0.262] });
}

const HAIR: Record<HeroId, (head: PartBuilder, look: HeroLook) => void> = {
  rill(head, { hair, hairDark, trim }) {
    cap(head, hair);
    fringe(head, hair, [0.17, 0.13, 0.19, 0.12, 0.16]);
    lock(head, hair, [0, 0.52, -0.02], [-0.35, 0, 0], 0.3, 0.1);
    lock(head, hair, [0.15, 0.48, -0.03], [-0.3, 0, -0.65], 0.29, 0.09);
    lock(head, hair, [-0.15, 0.48, -0.03], [-0.3, 0, 0.65], 0.29, 0.09);
    lock(head, hairDark, [0.25, 0.34, -0.08], [-0.4, 0, -1.25], 0.26, 0.085);
    lock(head, hairDark, [-0.25, 0.34, -0.08], [-0.4, 0, 1.25], 0.26, 0.085);
    lock(head, hairDark, [0, 0.4, -0.24], [-1.2, 0, 0], 0.3, 0.11);
    head.solid(tube(0.258, 0.262, 0.04, 10), trim, { at: [0, 0.31, 0.004], rotate: [-0.12, 0, 0], outline: 0.008 });
  },
  nim(head, { hair, hairDark, trim }) {
    cap(head, hair);
    fringe(head, hair, [0.2, 0.14, 0.16, 0.14, 0.2]);
    for (const side of [-1, 1]) {
      head.solid(hoop, trim, { at: [side * 0.25, 0.36, -0.05], rotate: [0, Math.PI / 2, 0], scale: [0.055, 0.055, 0.055], outline: 0.008 });
      head.solid(lump, hair, { at: [side * 0.33, 0.29, -0.06], scale: [0.09, 0.12, 0.09] });
      lock(head, hairDark, [side * 0.38, 0.08, -0.06], [Math.PI, 0, side * -0.22], 0.4, 0.085);
    }
    lock(head, hair, [0.03, 0.49, 0], [0.3, 0, -0.5], 0.14, 0.03);
  },
  moss(head, { hair, hairDark }) {
    cap(head, hair);
    fringe(head, hair, [0.15, 0.17, 0.15, 0.17, 0.15]);
    for (const [x, y, z, size] of [[0.2, 0.3, -0.1, 0.13], [-0.2, 0.3, -0.1, 0.13], [0, 0.4, -0.12, 0.16], [0.11, 0.42, 0.02, 0.12], [-0.12, 0.41, 0.02, 0.12], [0, 0.2, -0.2, 0.15]]) {
      head.solid(lump, y > 0.35 ? hair : hairDark, { at: [x, y, z], scale: [size, size, size] });
    }
    head.solid(tube(0.012, 0.016, 0.12, 5), '#4c9a3c', { at: [0, 0.57, -0.02], outline: 0.008 });
    for (const side of [-1, 1]) head.solid(gem, '#c8f56a', { at: [side * 0.075, 0.635, -0.02], rotate: [0, 0, side * 0.5], scale: [0.085, 0.025, 0.05], outline: 0.01 });
  },
  sable(head, { hair, hairDark, trim }) {
    cap(head, hair);
    fringe(head, hair, [0.24, 0.15, 0.15, 0.15, 0.24]);
    head.solid(tube(0.2, 0.27, 0.46, 8), hairDark, { at: [0, 0.07, -0.13], scale: [1, 1, 0.55] });
    for (const side of [-1, 1]) lock(head, hair, [side * 0.235, 0.1, 0.05], [Math.PI, 0, side * -0.08], 0.36, 0.06);
    // Two small horns and a moon clip.
    for (const side of [-1, 1]) lock(head, trim, [side * 0.13, 0.485, 0.04], [0.1, 0, side * -0.35], 0.17, 0.042);
  },
};

function torso(id: HeroId, { cloth, trim, color, skin }: HeroLook) {
  const part = new PartBuilder();
  part.solid(tube(0.045, 0.05, 0.08, 6), skin, { at: [0, 0.3, 0], outline: 0 });
  part.solid(tube(0.1, 0.13, 0.28, 7), cloth, { at: [0, 0.15, 0], scale: [1, 1, 0.8] });
  part.solid(tube(0.137, 0.14, 0.04, 7), trim, { at: [0, 0.05, 0], scale: [1, 1, 0.82], outline: 0.008 });
  if (id === 'rill') {
    part.solid(tube(0.1, 0.13, 0.07, 7), '#e8463c', { at: [0, 0.285, 0] });
    part.solid(cone, '#e8463c', { at: [0.1, 0.2, -0.17], rotate: [Math.PI - 0.7, 0.4, 0], scale: [0.06, 0.32, 0.03] });
  } else if (id === 'nim' || id === 'sable') {
    part.solid(tube(0.12, 0.21, 0.14, 8), color, { at: [0, 0.0, 0] });
    part.solid(gem, id === 'nim' ? trim : '#ffcf5e', { at: [0, 0.24, 0.1], scale: [0.045, 0.04, 0.03], outline: 0.008 });
  } else {
    part.solid(box, '#fff0c9', { at: [0, 0.15, 0.09], scale: [0.13, 0.17, 0.04], outline: 0.008 });
  }
  return part.build();
}

function arm({ cloth, skin, color }: HeroLook, bareArms: boolean) {
  const part = new PartBuilder();
  part.solid(tube(0.05, 0.042, 0.13, 6), bareArms ? skin : cloth, { at: [0, -0.05, 0] });
  part.solid(tube(0.045, 0.05, 0.08, 6), color, { at: [0, -0.14, 0] });
  part.solid(gem, skin, { at: [0, -0.205, 0], scale: [0.045, 0.045, 0.045] });
  return part;
}

function addWeapon(part: PartBuilder, id: HeroId, { trim, color }: HeroLook) {
  const hand: Triple = [0, -0.21, 0];
  // Long weapons tilt outward, away from the face.
  const tilt = 0.85;
  const alongHandle = (distance: number, side = 0): Triple =>
    [-Math.sin(tilt) * distance + Math.cos(tilt) * side, -0.21 + Math.cos(tilt) * distance + Math.sin(tilt) * side, 0.05];
  if (id === 'rill') {
    part.solid(tube(0.016, 0.016, 0.12, 5), '#5b3423', { at: hand, rotate: [Math.PI / 2, 0, 0], outline: 0.008 });
    part.solid(box, trim, { at: [0, -0.21, 0.07], scale: [0.13, 0.035, 0.03], outline: 0.008 });
    part.solid(box, '#eaf4ff', { at: [0, -0.21, 0.26], scale: [0.06, 0.022, 0.36] });
    part.solid(cone, '#eaf4ff', { at: [0, -0.21, 0.48], rotate: [Math.PI / 2, 0, 0], scale: [0.035, 0.09, 0.015] });
  } else if (id === 'nim') {
    part.solid(hoop, '#ffe27a', { at: [0, -0.22, 0.06], rotate: [0, Math.PI / 2, 0], scale: [0.12, 0.12, 0.09] });
  } else if (id === 'moss') {
    part.solid(tube(0.02, 0.02, 0.5, 5), '#8a5a34', { at: alongHandle(0.09), rotate: [0, 0, tilt], outline: 0.01 });
    part.solid(tube(0.1, 0.1, 0.22, 7), '#b9834f', { at: alongHandle(0.35), rotate: [Math.PI / 2, 0, 0] });
  } else {
    part.solid(tube(0.016, 0.016, 0.62, 5), '#2b1f52', { at: alongHandle(0.11), rotate: [0, 0, tilt], outline: 0.01 });
    part.solid(cone, color, { at: alongHandle(0.39, -0.12), rotate: [0, 0, tilt + 1.9], scale: [0.065, 0.32, 0.025] });
  }
}

function leg(id: HeroId, { cloth, skin, trim, color }: HeroLook) {
  const part = new PartBuilder();
  const bare = id === 'nim' || id === 'sable';
  part.solid(tube(0.055, 0.05, 0.15, 6), bare ? skin : cloth, { at: [0, -0.07, 0] });
  part.solid(tube(0.055, 0.062, 0.1, 6), bare ? color : trim, { at: [0, -0.18, 0] });
  part.solid(box, bare ? color : '#5b3423', { at: [0, -0.245, 0.02], scale: [0.105, 0.055, 0.16] });
  return part.build();
}

function buildHero(id: HeroId): Group {
  const look = HERO_LOOKS[id];
  const head = new PartBuilder();
  face(head, look);
  HAIR[id](head, look);
  const armR = arm(look, id === 'rill' || id === 'moss');
  addWeapon(armR, id, look);
  return assemble({
    torso: torso(id, look),
    head: head.build(),
    armL: arm(look, id === 'rill' || id === 'moss').build(),
    armR: armR.build(),
    legL: leg(id, look),
    legR: leg(id, look),
  });
}

const cache = new Map<HeroId, Group>();
export function heroModel(id: HeroId): Group {
  let model = cache.get(id);
  if (!model) cache.set(id, model = buildHero(id));
  return model;
}
