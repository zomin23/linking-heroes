import { AnimationMixer, CircleGeometry, Group, LoopOnce, LoopRepeat, Mesh, MeshBasicMaterial, type AnimationAction, type Object3D } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { flashMaterial, type ClipName, type Model } from './models.ts';

/** Models are 1.7 units tall. */
const SCALE = 0.74;
/** Characters lean back a little so the high camera sees faces instead of haircuts. */
const LEAN = -0.3;

const shadowShape = new CircleGeometry(0.2, 8).rotateX(-Math.PI / 2);
const shadowMaterial = new MeshBasicMaterial({ color: '#05030c', transparent: true, opacity: 0.5, depthWrite: false });

/** Placed on a tile: `root` moves and squashes, `body` hops, `model` turns and plays frame-by-frame clips. */
export class Character {
  readonly root = new Group();
  readonly body = new Group();
  readonly model: Object3D;
  private readonly mixer: AnimationMixer;
  private readonly skins: Mesh[] = [];
  private current?: AnimationAction;
  private rest: ClipName = 'idle';
  private held = false;

  constructor(private readonly source: Model, lean = LEAN) {
    this.model = clone(source.scene);
    this.model.scale.setScalar(SCALE);
    this.model.traverse(node => { if (node.name === 'skin') this.skins.push(node as Mesh); });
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
    return action.reset().play();
  }

  update(delta: number) {
    this.mixer.update(delta);
  }

  flash(on: boolean) {
    for (const mesh of this.skins) mesh.material = on ? flashMaterial : this.source.skin;
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
  }
}
