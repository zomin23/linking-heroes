import {
  Color, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera, Plane, PlaneGeometry, Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three';
import type { HeroId } from '../core/heroes.ts';
import type { Run } from '../core/run.ts';
import { BoardFloor, EMPTY_FLOOR, cellPosition, type FloorState } from './board-floor.ts';
import { Character } from './character.ts';
import { Club } from './club.ts';
import type { Model, ModelId } from './models.ts';
import { HERO_COLORS } from './pixels.ts';
import { lights } from './portraits.ts';
import { slash } from './slashes.ts';
import { Tweens, easeInOut, easeOut } from './tweens.ts';

export type Zone = { left: number; top: number; width: number; height: number };

/** One frame of the characters' 12 fps animations. */
const FRAME = 1 / 12;
/** Steep enough that the back rows are easy to reach, low enough to see faces. */
const CAMERA_ANGLE = 0.95;
const SPARKS = 60;

type Spark = { position: Vector3; velocity: Vector3; life: number };

/** The 3D scene. It shows what it's told to and knows nothing about the rules. */
export class World {
  readonly tweens = new Tweens();
  /** Called after every frame, for labels that follow characters. */
  onFrame = () => {};

  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(28, 1, 1, 80);
  private readonly floor = new BoardFloor();
  private readonly club = new Club();
  private readonly heroes = new Map<HeroId, Character>();
  private readonly zombies = new Map<number, Character>();
  private readonly sparks: Spark[] = [];
  private readonly sparkMesh = new InstancedMesh(new PlaneGeometry(0.11, 0.11), new MeshBasicMaterial(), SPARKS);
  private zone: Zone = { left: 0, top: 0, width: 1, height: 1 };
  private size = 4;
  private shake = 0;
  private time = 0;
  private last = 0;
  private stage = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly models: Record<ModelId, Model>) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.scene.background = new Color('#17112b');
    this.scene.add(...lights(), this.floor.group, this.club.group, this.sparkMesh);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.count = 0;
    requestAnimationFrame(this.frame);
  }

  /** Fits the board into the free part of the screen between the HUD and the party. */
  resize(zone: Zone) {
    this.zone = zone;
    const { clientWidth: width, clientHeight: height } = this.canvas;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.renderer.setSize(width, height, false);
    this.fitCamera();
  }

  private fitCamera() {
    const { camera, zone, size } = this;
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    const half = size / 2 + 0.1;
    const corners = [[-half, 0, half], [half, 0, half], [-half, 0, -half], [half, 0, -half], [-half + 0.6, 1.25, -half + 0.2], [half - 0.6, 1.25, -half + 0.2]];
    camera.aspect = width / height;
    camera.clearViewOffset();
    const measure = (distance: number) => {
      camera.position.set(0, Math.sin(CAMERA_ANGLE) * distance, Math.cos(CAMERA_ANGLE) * distance);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const points = corners.map(([x, y, z]) => this.toScreen(new Vector3(x, y, z)));
      const xs = points.map(p => p.x), ys = points.map(p => p.y);
      return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
    };
    let near = 4, far = 70;
    for (let i = 0; i < 24; i++) {
      const middle = (near + far) / 2, box = measure(middle);
      if (box.right - box.left > zone.width || box.bottom - box.top > zone.height) near = middle;
      else far = middle;
    }
    const box = measure(far);
    camera.setViewOffset(width, height,
      (box.left + box.right) / 2 - (zone.left + zone.width / 2), (box.top + box.bottom) / 2 - (zone.top + zone.height / 2), width, height);
  }

  private toScreen(point: Vector3) {
    point.project(this.camera);
    return { x: (point.x + 1) / 2 * this.canvas.clientWidth, y: (1 - point.y) / 2 * this.canvas.clientHeight };
  }

  /** Brings the scene in line with a freshly dealt board. New arrivals drop in, everyone else hops to their tile. */
  async deal(run: Run, floor: FloorState = EMPTY_FLOOR) {
    const { board } = run;
    if (this.size !== board.size) this.size = board.size;
    this.floor.resize(this.size);
    this.club.resize(this.size);
    this.fitCamera();
    this.light(floor);

    if (run.stage !== this.stage) {
      for (const zombie of this.zombies.values()) this.remove(zombie);
      this.zombies.clear();
      this.stage = run.stage;
    }
    for (const [id, hero] of this.heroes) {
      if (run.party.some(member => member.id === id && member.hp > 0)) continue;
      this.remove(hero);
      this.heroes.delete(id);
    }

    const moves: Promise<void>[] = [];
    for (const lane of board.lanes) {
      const hero = this.heroes.get(lane.hero);
      if (hero) {
        hero.loop('idle');
        hero.model.rotation.y = 0;
        moves.push(this.hop(hero, lane.start, 0.4, 0.6));
      } else moves.push(this.dropIn(this.add(this.heroes, lane.hero, lane.hero), lane.start));
    }
    for (const [cell, id] of board.enemies) {
      const zombie = this.zombies.get(id);
      moves.push(zombie ? this.hop(zombie, cell, 0.4, 0.5) : this.dropIn(this.add(this.zombies, id, run.enemies[id].kind), cell));
    }
    await Promise.all(moves);
  }

  private add<Id>(group: Map<Id, Character>, id: Id, model: ModelId) {
    const character = new Character(this.models[model]);
    group.set(id, character);
    this.scene.add(character.root);
    return character;
  }

  private remove(character: Character) {
    this.scene.remove(character.root);
    character.dispose();
  }

  private dropIn(character: Character, cell: number) {
    const { x, z } = cellPosition(cell, this.size);
    character.root.position.set(x, 0, z);
    return this.tweens.run(0.4, t => {
      character.body.position.y = (1 - t) * 3;
      character.root.scale.setScalar(Math.max(0.01, Math.min(1, t * 2)));
    }, easeOut);
  }

  private hop(character: Character, cell: number, seconds: number, height: number) {
    const from = character.root.position.clone(), to = cellPosition(cell, this.size);
    return this.tweens.run(seconds, t => {
      character.root.position.set(from.x + (to.x - from.x) * t, 0, from.z + (to.z - from.z) * t);
      character.body.position.y = Math.sin(t * Math.PI) * height;
    });
  }

  light(state: FloorState) {
    this.floor.show(state);
  }

  async walk(id: HeroId, route: readonly number[]) {
    const hero = this.heroes.get(id)!;
    hero.loop('run');
    for (let i = 1; i < route.length; i++) {
      this.face(hero, cellPosition(route[i], this.size));
      await this.hop(hero, route[i], 0.15, 0);
    }
    hero.loop('done');
  }

  private face({ model, root }: Character, { x, z }: { x: number; z: number }) {
    model.rotation.y = Math.atan2(x - root.position.x, z - root.position.z);
  }

  /** The hero swings, the area flashes, and every target reels or goes down. */
  async attack(id: HeroId, hits: readonly { enemy: number; lethal: boolean }[], onImpact: () => void) {
    const hero = this.heroes.get(id)!;
    // Swing towards the middle of whoever is being hit.
    const targets = hits.map(({ enemy }) => this.zombies.get(enemy)!.root.position);
    if (targets.length) this.face(hero, targets.reduce((sum, at) => sum.add(at), new Vector3()).divideScalar(targets.length));
    hero.once('attack');
    await this.tweens.wait(FRAME * 4);
    onImpact();
    this.shake = hits.length ? 0.09 : 0.02;
    for (const at of targets) this.streak(hero.root.position, at, HERO_COLORS[id]);
    const flash = this.tweens.run(0.3, t => this.floor.flash(1 - t));
    const mark = slash(id, this.scene, hero.root.position, hero.model.rotation.y, this.tweens);
    await Promise.all([flash, mark, ...hits.map(async ({ enemy, lethal }) => {
      const zombie = this.zombies.get(enemy)!;
      this.burst(zombie.root.position, HERO_COLORS[id], lethal ? 14 : 6);
      await this.reel(zombie, lethal);
      if (!lethal) return;
      await this.vanish(zombie);
      this.remove(zombie);
      this.zombies.delete(enemy);
    })]);
    hero.model.rotation.y = 0;
  }

  private async reel(character: Character, lethal: boolean) {
    character.flash(true);
    character.once(lethal ? 'down' : 'hurt', lethal);
    await this.tweens.wait(FRAME);
    character.flash(false);
    await this.tweens.wait(FRAME * (lethal ? 6 : 3));
  }

  /** Blinks out, like any good arcade enemy. */
  private async vanish({ root }: Character) {
    await this.tweens.run(FRAME * 6, t => { root.visible = Math.floor(t * 6) % 2 === 1; });
    root.visible = false;
  }

  /** A zombie lunges at its target, then goes back to dancing on its own tile. */
  async strikeHero(enemy: number, id: HeroId, lethal: boolean, onImpact: () => void) {
    const zombie = this.zombies.get(enemy)!, hero = this.heroes.get(id)!;
    const home = zombie.root.position.clone(), target = hero.root.position;
    const goal = target.clone().lerp(home, Math.min(1, 0.5 / target.distanceTo(home)));
    const move = (from: Vector3, to: Vector3) => (t: number) => {
      zombie.root.position.lerpVectors(from, to, t);
      zombie.body.position.y = Math.sin(t * Math.PI) * 0.4;
    };
    this.face(zombie, target);
    zombie.once('attack');
    await this.tweens.run(FRAME * 3, move(home, goal), easeInOut);
    onImpact();
    this.shake = 0.07;
    this.burst(target, '#ff4040', 6);
    await this.reel(hero, lethal);
    zombie.model.rotation.y = 0;
    await Promise.all([this.tweens.run(0.2, move(goal, home), easeOut), lethal && this.vanish(hero)]);
  }

  /** Sparks along the line to a target, so hits at a distance still connect. */
  private streak(from: Vector3, to: Vector3, color: string) {
    for (let t = 0.3; t < 1; t += 0.22) this.burst(from.clone().lerp(to, t), color, 2);
  }

  private burst(at: Vector3, color: string, count: number) {
    const tint = new Color(color);
    for (let i = 0; i < count; i++) {
      const slot = this.sparks.length < SPARKS ? this.sparks.length : Math.floor(Math.random() * SPARKS);
      const angle = Math.random() * Math.PI * 2, speed = 1.5 + Math.random() * 2.5;
      this.sparks[slot] = { position: at.clone().setY(0.6), velocity: new Vector3(Math.cos(angle) * speed, 2 + Math.random() * 3, Math.sin(angle) * speed), life: 1 };
      this.sparkMesh.setColorAt(slot, i % 3 ? tint : new Color('#fff6c9'));
    }
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
  }

  private updateSparks(delta: number) {
    const matrix = new Matrix4();
    this.sparks.forEach((spark, i) => {
      spark.life = Math.max(0, spark.life - delta * 1.8);
      spark.velocity.y -= 9 * delta;
      spark.position.addScaledVector(spark.velocity, delta);
      this.sparkMesh.setMatrixAt(i, matrix.makeRotationX(-0.9).scale(new Vector3(spark.life, spark.life, 1)).setPosition(spark.position));
    });
    this.sparkMesh.count = this.sparks.length;
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparks.every(spark => !spark.life)) this.sparks.length = 0;
  }

  /** The board cell under a screen point, or -1. */
  cellAt(x: number, y: number) {
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(x / this.canvas.clientWidth * 2 - 1, 1 - y / this.canvas.clientHeight * 2), this.camera);
    const point = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3());
    if (!point) return -1;
    const col = Math.floor(point.x + this.size / 2), line = Math.floor(point.z + this.size / 2);
    return col < 0 || line < 0 || col >= this.size || line >= this.size ? -1 : line * this.size + col;
  }

  /** The hero whose figure is under a screen point. Figures are taller than their tile, so people grab the body too. */
  heroAt(x: number, y: number): HeroId | undefined {
    for (const [id, character] of this.heroes) {
      const head = this.toScreen(character.root.position.clone().add(new Vector3(0, 1.2, -0.38))), feet = this.toScreen(character.root.position.clone());
      if (y > head.y && y < feet.y && Math.abs(x - feet.x) < (feet.y - head.y) * 0.35) return id;
    }
  }

  enemyScreen(id: number, spot: 'feet' | 'head') {
    const zombie = this.zombies.get(id);
    if (!zombie) return;
    const point = zombie.root.position.clone();
    return this.toScreen(spot === 'feet' ? point.add(new Vector3(0, 0, 0.4)) : point.add(new Vector3(0, 1.3, -0.45)));
  }

  heroScreen(id: HeroId) {
    const hero = this.heroes.get(id);
    return hero && this.toScreen(hero.root.position.clone().add(new Vector3(0, 1.3, -0.45)));
  }

  private frame = (now: number) => {
    requestAnimationFrame(this.frame);
    const delta = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += delta;
    this.tweens.update(delta);
    for (const character of [...this.heroes.values(), ...this.zombies.values()]) character.update(delta);
    this.club.update(this.time);
    this.updateSparks(delta);
    this.shake = Math.max(0, this.shake - delta * 0.35);
    this.scene.position.set((Math.random() - 0.5) * this.shake, 0, (Math.random() - 0.5) * this.shake);
    this.renderer.render(this.scene, this.camera);
    this.onFrame();
  };
}
