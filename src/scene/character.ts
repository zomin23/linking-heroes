import { AnimationMixer, CircleGeometry, Group, LoopOnce, LoopRepeat, Mesh, MeshBasicMaterial, type AnimationAction, type Object3D, type Texture } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { EXPRESSIONS, flashMaterial, type ClipName, type Expression, type Model } from './models.ts';

/** Models are 1.7 units tall. */
const SCALE = 0.74;
/** Characters lean back a little so the high camera sees faces instead of haircuts. */
const LEAN = -0.3;

const FACES: Partial<Record<ClipName, Expression>> = { attack: 'fierce', hurt: 'blink', down: 'blink', done: 'done' };

const shadowShape = new CircleGeometry(0.2, 8).rotateX(-Math.PI / 2);
const shadowMaterial = new MeshBasicMaterial({ color: '#05030c', transparent: true, opacity: 0.5, depthWrite: false });

/** Placed on a tile: `root` moves and squashes, `body` hops, `model` turns and plays frame-by-frame clips. */
export class Character {
  readonly root = new Group();
  readonly body = new Group();
  readonly model: Object3D;
  private readonly mixer: AnimationMixer;
  private readonly skins: Mesh[] = [];
  private readonly face: Texture;
  private readonly faceMaterial: MeshBasicMaterial;
  private faces: Mesh[] = [];
  private blinkIn = 1 + Math.random() * 3;
  private current?: AnimationAction;
  private rest: ClipName = 'idle';
  private held = false;

  constructor(private readonly source: Model, lean = LEAN) {
    this.model = clone(source.scene);
    this.model.scale.setScalar(SCALE);
    this.face = source.face.clone();
    this.faceMaterial = new MeshBasicMaterial({ map: this.face });
    this.model.traverse(node => {
      if (node.name === 'skin') this.skins.push(node as Mesh);
      if (node.name === 'face') this.faces.push(node as Mesh);
    });
    for (const mesh of this.faces) mesh.material = this.faceMaterial;
    this.body.rotation.x = lean;
    this.body.add(this.model);
    const shadow = new Mesh(shadowShape, shadowMaterial);
    shadow.position.y = 0.035;
    this.root.add(shadow, this.body);
    this.mixer = new AnimationMixer(this.model);
    this.mixer.addEventListener('finished', () => { if (!this.held) this.loop(this.rest); });
    this.loop('idle');
    this.mixer.update(Math.random() * 2);
  }

  /** Repeats a clip, and returns to it after one-off clips. */
  loop(name: ClipName) {
    this.rest = name;
    this.start(name)?.setLoop(LoopRepeat, Infinity);
  }

  /** Plays a clip once. `hold` keeps its last frame, for characters who won't get up. */
  once(name: ClipName, hold = false) {
    this.held = hold;
    const action = this.start(name)?.setLoop(LoopOnce, 1);
    if (action) action.clampWhenFinished = true;
  }

  private start(name: ClipName) {
    const clip = this.source.clips.get(name);
    if (!clip) return;
    const action = this.mixer.clipAction(clip);
    if (action === this.current && action.isRunning()) return action;
    this.current?.stop();
    this.current = action;
    this.show(FACES[name] ?? 'open');
    return action.reset().play();
  }

  private show(expression: Expression) {
    this.face.offset.y = -EXPRESSIONS.indexOf(expression) / EXPRESSIONS.length;
  }

  /** Holds the first frame of a clip, for portraits. */
  freeze(name: ClipName) {
    this.loop(name);
    this.mixer.setTime(0);
  }

  update(delta: number) {
    this.mixer.update(delta);
    if (this.current?.getClip().name !== 'idle') return;
    this.blinkIn -= delta;
    if (this.blinkIn < -0.13) this.blinkIn = 1.5 + Math.random() * 3;
    this.show(this.blinkIn < 0 ? 'blink' : 'open');
  }

  flash(on: boolean) {
    for (const mesh of this.skins) mesh.material = on ? flashMaterial : this.source.skin;
    for (const mesh of this.faces) mesh.material = on ? flashMaterial : this.faceMaterial;
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.face.dispose();
    this.faceMaterial.dispose();
  }
}
