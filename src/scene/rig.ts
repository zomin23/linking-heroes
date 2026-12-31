import { CircleGeometry, Group, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { flashMaterial, toonMaterial } from './parts.ts';

const JOINTS = ['torso', 'head', 'armL', 'armR', 'legL', 'legR'] as const;
export type Joint = (typeof JOINTS)[number];
export type Joints = Record<Joint, Group>;

/** Heights are in tiles. Everyone shares this chibi skeleton: a big head on a small body. */
export const SKELETON: Record<Joint, [number, number, number]> = {
  torso: [0, 0.27, 0],
  head: [0, 0.57, 0],
  armL: [0.15, 0.53, 0],
  armR: [-0.15, 0.53, 0],
  legL: [0.075, 0.28, 0],
  legR: [-0.075, 0.28, 0],
};

/** Characters lean back a little so the high camera sees faces instead of haircuts. */
const LEAN = -0.36;

const shadowShape = new CircleGeometry(0.3, 16).rotateX(-Math.PI / 2);
const shadowMaterial = new MeshBasicMaterial({ color: '#0a0518', transparent: true, opacity: 0.45, depthWrite: false });

/** Joints for a model. The parts are built once and shared by every clone. */
export function assemble(parts: Joints): Group {
  const model = new Group();
  for (const name of JOINTS) {
    parts[name].name = name;
    parts[name].position.set(...SKELETON[name]);
    model.add(parts[name]);
  }
  return model;
}

/** Placed on a tile: `root` moves and hops, `model` turns and dances. */
export class Character {
  readonly root = new Group();
  readonly body = new Group();
  readonly model: Group;
  readonly joints: Joints;
  readonly phase = Math.random() * 10;
  private readonly solids: Mesh[] = [];

  constructor(template: Group, scale = 1) {
    this.model = template.clone();
    this.joints = Object.fromEntries(JOINTS.map(name => [name, this.model.getObjectByName(name)])) as Joints;
    this.model.traverse((node: Object3D) => { if (node.name === 'solid') this.solids.push(node as Mesh); });
    this.body.rotation.x = LEAN;
    this.body.scale.setScalar(scale);
    this.body.add(this.model);
    const shadow = new Mesh(shadowShape, shadowMaterial);
    shadow.position.y = 0.012;
    this.root.add(shadow, this.body);
  }

  flash(on: boolean) {
    for (const mesh of this.solids) mesh.material = on ? flashMaterial : toonMaterial;
  }
}
