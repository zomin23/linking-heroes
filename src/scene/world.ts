import {
  Color, DirectionalLight, HemisphereLight, InstancedMesh, Matrix4, MeshBasicMaterial, OctahedronGeometry, PerspectiveCamera, Plane, Raycaster,
  Scene, Vector2, Vector3, WebGLRenderer, type Mesh,
} from 'three';
import type { HeroId } from '../core/heroes.ts';
import { heroById, type Run } from '../core/run.ts';
import { Club, DanceFloor, DARK_FLOOR, cellPosition, floorMarker, type FloorState } from './dance-floor.ts';
import { poseHero, poseZombie } from './dances.ts';
import { HERO_LOOKS, heroModel } from './hero-models.ts';
import { Character } from './rig.ts';
import { Tweens, easeInOut, easeOut } from './tweens.ts';
import { discoZombieModel } from './zombie-model.ts';

export type Zone = { left: number; top: number; width: number; height: number };

const HERO_SCALE = 1.04;
const ZOMBIE_SCALE = 1;
/** Steep enough that the back rows are easy to reach, low enough to see faces. */
const CAMERA_ANGLE = 1.02;
const SPARKS = 60;

type HeroActor = { character: Character; state: 'idle' | 'run' | 'spent'; marker: Mesh; ring: Mesh };
type Spark = { position: Vector3; velocity: Vector3; life: number };

/** The 3D scene. It shows what it's told to and knows nothing about the rules. */
export class World {
  readonly tweens = new Tweens();
  /** Called after every frame, for labels that follow characters. */
  onFrame = () => {};

  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(28, 1, 1, 80);
  private readonly floor = new DanceFloor();
  private readonly club = new Club();
  private readonly heroes = new Map<HeroId, HeroActor>();
  private readonly zombies = new Map<number, Character>();
  private readonly sparks: Spark[] = [];
  private readonly sparkMesh = new InstancedMesh(new OctahedronGeometry(0.07), new MeshBasicMaterial(), SPARKS);
  private zone: Zone = { left: 0, top: 0, width: 1, height: 1 };
  private size = 4;
  private shake = 0;
  private time = 0;
  private last = 0;
  private stage = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.scene.background = new Color('#1d1138');
    const sun = new DirectionalLight('#fff4e6', 2.1);
    sun.position.set(-2.5, 6, 5);
    this.scene.add(new HemisphereLight('#ffffff', '#a08cff', 1.5), sun, this.floor.group, this.club.group, this.sparkMesh);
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
    const corners = [[-half, 0, half], [half, 0, half], [-half, 0, -half], [half, 0, -half], [-half + 0.5, 1.15, -half + 0.5], [half - 0.5, 1.15, -half + 0.5]];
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
  async deal(run: Run) {
    const { board } = run;
    if (this.size !== board.size) this.size = board.size;
    this.floor.resize(this.size);
    this.club.resize(this.size);
    this.fitCamera();
    this.light(DARK_FLOOR);

    if (run.stage !== this.stage) {
      for (const zombie of this.zombies.values()) this.scene.remove(zombie.root);
      this.zombies.clear();
      this.stage = run.stage;
    }
    for (const [id, actor] of this.heroes) {
      if (run.party.some(hero => hero.id === id && hero.hp > 0)) continue;
      this.scene.remove(actor.character.root, actor.marker, actor.ring);
      this.heroes.delete(id);
    }

    const moves: Promise<void>[] = [];
    for (const lane of board.lanes) {
      if (heroById(run, lane.hero).hp <= 0) continue;
      let actor = this.heroes.get(lane.hero);
      const isNew = !actor;
      if (!actor) {
        const { color, sides } = HERO_LOOKS[lane.hero];
        actor = { character: new Character(heroModel(lane.hero), HERO_SCALE), state: 'idle', marker: floorMarker(color, sides, false), ring: floorMarker(color, sides, true) };
        this.heroes.set(lane.hero, actor);
        this.scene.add(actor.character.root, actor.marker, actor.ring);
      }
      actor.state = 'idle';
      actor.character.model.rotation.y = 0;
      for (const [mesh, cell] of [[actor.marker, lane.start], [actor.ring, lane.goal]] as const) {
        const { x, z } = cellPosition(cell, this.size);
        mesh.position.set(x, mesh.position.y, z);
        mesh.visible = true;
      }
      moves.push(isNew ? this.dropIn(actor.character, lane.start) : this.hop(actor.character, lane.start, 0.4, 0.7));
    }
    for (const [cell, id] of board.enemies) {
      const zombie = this.zombies.get(id);
      if (zombie) moves.push(this.hop(zombie, cell, 0.4, 0.5));
      else {
        const arrival = new Character(discoZombieModel(), ZOMBIE_SCALE);
        this.zombies.set(id, arrival);
        this.scene.add(arrival.root);
        moves.push(this.dropIn(arrival, cell));
      }
    }
    await Promise.all(moves);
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
    this.floor.state = state;
  }

  async walk(id: HeroId, route: readonly number[]) {
    const actor = this.heroes.get(id)!;
    const { model } = actor.character;
    actor.state = 'run';
    actor.marker.visible = false;
    for (let i = 1; i < route.length; i++) {
      const from = cellPosition(route[i - 1], this.size), to = cellPosition(route[i], this.size);
      model.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      await this.hop(actor.character, route[i], 0.12, 0.14);
    }
    model.rotation.y = 0;
    actor.ring.visible = false;
    actor.state = 'spent';
  }

  /** The attack lands: the area flashes and every target reels, or falls apart. */
  async strikeEnemies(hits: readonly { enemy: number; lethal: boolean }[], color: string) {
    this.shake = hits.length ? 0.09 : 0.03;
    const flash = this.tweens.run(0.3, t => { this.floor.flash = 1 - t; });
    await Promise.all([flash, ...hits.map(async ({ enemy, lethal }) => {
      const zombie = this.zombies.get(enemy)!;
      this.burst(zombie.root.position, color, lethal ? 14 : 6);
      await this.reel(zombie);
      if (!lethal) return;
      await this.tweens.run(0.35, t => {
        zombie.model.rotation.y = t * 9;
        zombie.body.position.y = t * 0.9;
        zombie.root.scale.setScalar(Math.max(0.01, 1 - t));
      }, easeInOut);
      this.zombies.delete(enemy);
      this.scene.remove(zombie.root);
    })]);
  }

  private async reel(character: Character) {
    character.flash(true);
    await this.tweens.run(0.22, t => {
      if (t > 0.35) character.flash(false);
      const squash = Math.sin(t * Math.PI);
      character.root.scale.set(1 + squash * 0.25, 1 - squash * 0.3, 1 + squash * 0.25);
    });
    character.root.scale.setScalar(1);
  }

  /** A zombie dances into its target and back. */
  async strikeHero(enemy: number, id: HeroId, lethal: boolean) {
    const zombie = this.zombies.get(enemy)!, hero = this.heroes.get(id)!.character;
    const home = zombie.root.position.clone(), goal = hero.root.position.clone().lerp(home, 0.3 / Math.max(0.3, hero.root.position.distanceTo(home)));
    const move = (from: Vector3, to: Vector3) => (t: number) => {
      zombie.root.position.lerpVectors(from, to, t);
      zombie.body.position.y = Math.sin(t * Math.PI) * 0.45;
    };
    await this.tweens.run(0.2, move(home, goal), easeInOut);
    this.shake = 0.07;
    this.burst(hero.root.position, '#ff5f7a', 6);
    await Promise.all([this.reel(hero), this.tweens.run(0.22, move(goal, home), easeOut)]);
    if (lethal) {
      await this.tweens.run(0.4, t => {
        hero.model.rotation.x = -t * 1.4;
        hero.root.scale.setScalar(Math.max(0.01, 1 - Math.max(0, t - 0.5) * 2));
      }, easeOut);
    }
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
      this.sparkMesh.setMatrixAt(i, matrix.makeScale(spark.life, spark.life * 1.6, spark.life).setPosition(spark.position));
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
    for (const [id, { character }] of this.heroes) {
      const head = this.toScreen(character.root.position.clone().setY(1)), feet = this.toScreen(character.root.position.clone());
      if (y > head.y && y < feet.y && Math.abs(x - feet.x) < (feet.y - head.y) * 0.45) return id;
    }
  }

  enemyScreen(id: number, spot: 'feet' | 'head') {
    const zombie = this.zombies.get(id);
    if (!zombie) return;
    const point = zombie.root.position.clone();
    return this.toScreen(spot === 'feet' ? point.add(new Vector3(0, 0, 0.36)) : point.add(new Vector3(0, 1.1, -0.45)));
  }

  heroScreen(id: HeroId) {
    const actor = this.heroes.get(id);
    return actor && this.toScreen(actor.character.root.position.clone().add(new Vector3(0, 1.1, -0.45)));
  }

  private frame = (now: number) => {
    requestAnimationFrame(this.frame);
    const delta = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += delta;
    this.tweens.update(delta);
    for (const { character, state, ring } of this.heroes.values()) {
      poseHero(character, this.time, state);
      ring.scale.setScalar(1 + Math.sin(this.time * 4) * 0.06);
    }
    for (const zombie of this.zombies.values()) poseZombie(zombie, this.time);
    this.floor.update(this.time);
    this.club.update(this.time);
    this.updateSparks(delta);
    this.shake = Math.max(0, this.shake - delta * 0.35);
    this.scene.position.set((Math.random() - 0.5) * this.shake, 0, (Math.random() - 0.5) * this.shake);
    this.renderer.render(this.scene, this.camera);
    this.onFrame();
  };
}
