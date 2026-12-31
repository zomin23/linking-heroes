import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, type Vector3 } from 'three';
import type { HeroId } from '../core/heroes.ts';
import { HERO_COLORS } from './pixels.ts';
import type { Tweens } from './tweens.ts';

type Style = { radius: number; width: number; sweep: number; height: number; lift: 'upright' | 'level'; reach: number };

/** Each hero's swing leaves its own mark. */
const STYLES: Record<HeroId, Style> = {
  rill: { radius: 0.95, width: 0.34, sweep: 2.5, height: 0.6, lift: 'upright', reach: 0.1 },
  nim: { radius: 0.8, width: 0.2, sweep: 5.6, height: 0.72, lift: 'level', reach: 0 },
  moss: { radius: 0.75, width: 0.26, sweep: 6.28, height: 0.08, lift: 'level', reach: 0.45 },
  sable: { radius: 1.15, width: 0.42, sweep: 3.6, height: 0.6, lift: 'level', reach: 0.1 },
};
const SEGMENTS = 14;

/** A flat crescent in the XY plane, centered on +X. `thickness` 0–1 thins it out as it fades. */
function crescent({ radius, width, sweep }: Style, thickness: number) {
  const points: number[] = [], index: number[] = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS, angle = (t - 0.5) * sweep;
    const depth = width * thickness * (sweep > 6 ? 1 : Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.7);
    for (const r of [radius, radius - depth]) points.push(Math.cos(angle) * r, Math.sin(angle) * r, 0);
    if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Three drawn frames of a slash, like a smear in 2D animation. */
export async function slash(id: HeroId, parent: { add(group: Group): unknown; remove(group: Group): unknown }, at: Vector3, facing: number, tweens: Tweens) {
  const style = STYLES[id];
  const group = new Group(), arc = new Group();
  const outer = new MeshBasicMaterial({ color: HERO_COLORS[id], side: DoubleSide }), core = new MeshBasicMaterial({ color: '#ffffff', side: DoubleSide });
  const frames = [1, 0.6, 0.25].map(thickness => {
    const frame = new Group();
    const glow = new Mesh(crescent(style, thickness), outer), heart = new Mesh(crescent({ ...style, radius: style.radius - style.width * 0.12 }, thickness * 0.55), core);
    heart.position.z = style.lift === 'level' ? 0.01 : 0;
    if (style.lift === 'upright') { glow.renderOrder = 1; heart.renderOrder = 2; core.depthTest = outer.depthTest = false; }
    frame.add(glow, heart);
    arc.add(frame);
    return frame;
  });
  // +X of the crescent points where the hero is facing.
  group.rotation.y = facing - Math.PI / 2;
  if (style.lift === 'level') arc.rotation.x = -Math.PI / 2;
  arc.position.set(style.reach, style.height, 0);
  group.position.copy(at);
  group.add(arc);
  parent.add(group);
  await tweens.run(0.25, t => {
    const current = Math.min(frames.length - 1, Math.floor(t * frames.length));
    frames.forEach((frame, i) => { frame.visible = i === current; });
    arc.scale.setScalar(1 + current * 0.12);
  });
  parent.remove(group);
  for (const frame of frames) for (const mesh of frame.children) (mesh as Mesh).geometry.dispose();
  outer.dispose();
  core.dispose();
}
