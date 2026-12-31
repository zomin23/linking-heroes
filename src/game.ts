import { canReachGoal, extendRoute, isComplete, startRoute, type Lane } from './core/board.ts';
import { counterAttack, createRun, playRoute, previewRoute, takeRecruit, takeReward, type Run } from './core/run.ts';
import type { HeroId } from './core/heroes.ts';
import type { FloorState } from './scene/board-floor.ts';
import type { Model, ModelId } from './scene/models.ts';
import { takePortraits } from './scene/portraits.ts';
import { World } from './scene/world.ts';
import { Hud } from './ui/hud.ts';
import { Screens } from './ui/screens.ts';

const BEST_KEY = 'linking-heroes-best';

/** Connects the rules to the scene, the interface and the player's finger. */
export class Game {
  run: Run = createRun(newSeed());
  readonly world: World;
  private readonly hud: Hud;
  private readonly screens: Screens;
  private lane?: Lane;
  private pointer?: { id: number; x: number; y: number };
  /** True while something is animating, so input waits. */
  private busy = true;

  constructor(root: HTMLElement, models: Record<ModelId, Model>) {
    const canvas = document.createElement('canvas');
    root.append(canvas);
    const portraits = takePortraits(models);
    this.world = new World(canvas, models);
    this.hud = new Hud(root, portraits);
    this.screens = new Screens(root, portraits);
    this.world.onFrame = () => this.hud.follow(this.world);

    const layout = () => this.world.resize(this.hud.boardZone());
    new ResizeObserver(layout).observe(root);
    canvas.addEventListener('pointerdown', this.grab);
    canvas.addEventListener('pointermove', this.drag);
    canvas.addEventListener('pointerup', this.release);
    canvas.addEventListener('pointercancel', this.drop);

    this.hud.update(this.run);
    layout();
    void this.world.deal(this.run, this.floorState());
    this.screens.title(loadBest(), () => void this.beginStage());
  }

  private async restart() {
    this.run = createRun(newSeed());
    this.hud.update(this.run);
    await this.world.deal(this.run, this.floorState());
    await this.beginStage();
  }

  private async beginStage() {
    this.hud.update(this.run);
    this.hud.banner(`Stage ${this.run.stage}`);
    if (this.run.stage === 1) this.hud.hint('Drag Rill to the matching symbol');
    this.busy = false;
  }

  // Drawing a route -------------------------------------------------------

  private grab = (event: PointerEvent) => {
    if (this.busy || this.pointer || !event.isPrimary) return;
    const cell = this.world.cellAt(event.clientX, event.clientY);
    const lanes = this.run.board.lanes.filter(lane => !lane.spent);
    const figure = this.world.heroAt(event.clientX, event.clientY);
    const lane = lanes.find(l => l.start === cell) ?? lanes.find(l => l.hero === figure);
    if (!lane || !canReachGoal(this.run.board, lane)) return;
    (event.target as Element).setPointerCapture(event.pointerId);
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.lane = lane;
    startRoute(lane);
    this.refresh();
  };

  private drag = (event: PointerEvent) => {
    const { pointer, lane } = this;
    if (!pointer || !lane || pointer.id !== event.pointerId) return;
    // Fill in the points between events, so quick swipes don't skip tiles.
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
    let changed = false;
    for (let i = 1; i <= steps; i++) {
      const cell = this.world.cellAt(pointer.x + dx * i / steps, pointer.y + dy * i / steps);
      if (cell >= 0 && extendRoute(this.run.board, lane, cell)) changed = true;
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (changed) this.refresh();
  };

  private release = (event: PointerEvent) => {
    if (this.pointer?.id !== event.pointerId) return;
    this.drag(event);
    const { lane } = this;
    this.pointer = undefined;
    this.lane = undefined;
    if (lane && isComplete(lane)) void this.resolve(lane);
    else this.drop();
  };

  private drop = () => {
    for (const lane of this.run.board.lanes) if (!lane.spent) lane.route = [];
    this.pointer = undefined;
    this.lane = undefined;
    this.refresh();
  };

  private refresh() {
    const preview = this.lane && previewRoute(this.run, this.lane);
    this.world.light(this.floorState(this.lane, preview));
    this.hud.update(this.run, this.lane?.hero, preview);
  }

  private floorState(lane?: Lane, preview?: ReturnType<typeof previewRoute>): FloorState {
    const { board } = this.run;
    const spent = new Map<number, HeroId>();
    for (const other of board.lanes) if (other.spent && other !== lane) for (const cell of other.route) spent.set(cell, other.hero);
    if (!lane || !preview) return { markers: board.lanes, spent };
    const hit = new Set(preview.hits.map(({ enemy }) => enemy));
    const targets = [...board.enemies].filter(([, id]) => hit.has(id)).map(([cell]) => cell);
    return { markers: board.lanes, spent, active: { hero: lane.hero, route: lane.route, area: preview.area, targets } };
  }

  // Playing it out --------------------------------------------------------

  private async resolve(lane: Lane) {
    this.busy = true;
    this.hud.hint();
    const { run, world, hud } = this;
    const preview = previewRoute(run, lane);
    const lit = this.floorState(lane, preview);
    world.light(lit);
    hud.update(run, lane.hero);
    await world.walk(lane.hero, lane.route);
    const hits = playRoute(run, lane) ?? [];
    world.light(lit);
    await world.attack(lane.hero, hits, () => {
      for (const hit of hits) hud.popEnemy(world, hit.enemy, hit.lethal ? 'KO!' : `-${hit.damage}`);
      if (!hits.length) hud.popHero(world, lane.hero, 'Miss');
      hud.update(run);
    });
    world.light(this.floorState());

    if (run.phase === 'counter') await this.counter();
    if (run.phase === 'battle') this.busy = false;
    else if (run.phase === 'reward') await this.clearStage();
    else if (run.phase === 'defeat') this.defeat();
  }

  private async counter() {
    const { run, world, hud } = this;
    await world.tweens.wait(0.25);
    const shown = new Map(run.party.map(hero => [hero.id, hero.hp]));
    for (const { enemy, hero, damage, lethal } of counterAttack(run)) {
      await world.strikeHero(enemy, hero, lethal, () => {
        shown.set(hero, shown.get(hero)! - damage);
        hud.updateParty(run, shown);
        hud.popHero(world, hero, `-${damage}`);
      });
    }
    if (run.phase !== 'battle') return;
    hud.update(run);
    await world.deal(run, this.floorState());
  }

  private async clearStage() {
    const { run, world, hud, screens } = this;
    saveBest(run.cleared);
    hud.banner('Clear!');
    await world.tweens.wait(0.9);
    screens.rewards(run, async index => {
      takeReward(run, index);
      hud.update(run);
      if (run.phase === 'recruit') screens.recruits(run, pick => { takeRecruit(run, pick); void this.nextStage(); });
      else await this.nextStage();
    });
  }

  private async nextStage() {
    this.hud.update(this.run);
    await this.world.deal(this.run, this.floorState());
    await this.beginStage();
  }

  private defeat() {
    this.screens.defeat(this.run, loadBest(), () => void this.restart());
  }
}

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}

function saveBest(cleared: number) {
  try { if (cleared > loadBest()) localStorage.setItem(BEST_KEY, String(cleared)); } catch { /* Private browsing: no record. */ }
}
