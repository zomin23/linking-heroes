import { BALANCE } from './balance.ts';
import { canReachGoal, createBoard, cutOffBy, isComplete, type Board, type Lane } from './board.ts';
import { HEROES, HERO_IDS, type HeroId } from './heroes.ts';
import { attackArea } from './patterns.ts';
import { createRandom, randomItem, shuffled, type Random } from './random.ts';
import { applyReward, rollRewards, type Reward } from './rewards.ts';

export type Hero = { id: HeroId; hp: number; maxHp: number; damage: number };
export type EnemyKind = 'disco-zombie';
export type Enemy = { id: number; kind: EnemyKind; hp: number; maxHp: number; damage: number };

export type Hit = { enemy: number; damage: number; lethal: boolean };
export type Strike = { enemy: number; hero: HeroId; damage: number; lethal: boolean };

/**
 * battle: heroes are taking routes. counter: the round is over and enemies strike next.
 * reward and recruit: choices between stages. defeat: nobody is left standing.
 */
export type Phase = 'battle' | 'counter' | 'reward' | 'recruit' | 'defeat';

export type Run = {
  random: Random;
  phase: Phase;
  stage: number;
  cleared: number;
  party: Hero[];
  enemies: Enemy[];
  board: Board;
  rewards: Reward[];
  recruits: HeroId[];
};

export const standing = (run: Run) => run.party.filter(hero => hero.hp > 0);
const aliveEnemies = (run: Run) => run.enemies.filter(enemy => enemy.hp > 0);
export const heroById = (run: Run, id: HeroId) => run.party.find(hero => hero.id === id)!;

function recruitHero(id: HeroId): Hero {
  const { health, damage } = HEROES[id];
  return { id, hp: health, maxHp: health, damage };
}

export function createRun(seed: number): Run {
  const run: Run = {
    random: createRandom(seed),
    phase: 'battle',
    stage: 0,
    cleared: 0,
    party: [recruitHero(BALANCE.startingHero)],
    enemies: [],
    board: { size: 0, lanes: [], enemies: new Map() },
    rewards: [],
    recruits: [],
  };
  startStage(run);
  return run;
}

function startStage(run: Run) {
  run.stage++;
  const { zombie } = BALANCE;
  const hp = zombie.health(run.stage);
  run.enemies = Array.from({ length: zombie.count(run.stage, standing(run).length) }, (_, id) => (
    { id, kind: 'disco-zombie', hp, maxHp: hp, damage: zombie.damage(run.stage) }
  ));
  startRound(run);
}

function startRound(run: Run) {
  const heroes = standing(run).map(hero => hero.id);
  run.board = createBoard(BALANCE.boardSize[heroes.length - 1], heroes, aliveEnemies(run).map(enemy => enemy.id), run.random);
  run.phase = 'battle';
}

/** What releasing this lane's current route would do. */
export function previewRoute(run: Run, lane: Lane) {
  const { board } = run;
  const hero = heroById(run, lane.hero);
  const area = attackArea(HEROES[lane.hero].pattern, lane.route, board.size);
  const damage = hero.damage + Math.min(BALANCE.maxTileBonus, Math.max(0, lane.route.length - 2) * BALANCE.damagePerTile);
  const hits: Hit[] = [];
  if (lane.route.length > 1) {
    for (const [cell, id] of board.enemies) {
      const { hp } = run.enemies[id];
      if (hp > 0 && area.has(cell)) hits.push({ enemy: id, damage: Math.min(hp, damage), lethal: damage >= hp });
    }
  }
  return { area, hits, cutOff: isComplete(lane) ? cutOffBy(board, lane) : [] };
}

/** Uses a finished route. Returns the hits, or undefined if the route isn't legal yet. */
export function playRoute(run: Run, lane: Lane): Hit[] | undefined {
  if (run.phase !== 'battle' || lane.spent || !isComplete(lane)) return;
  const { hits } = previewRoute(run, lane);
  for (const hit of hits) run.enemies[hit.enemy].hp -= hit.damage;
  lane.spent = true;

  if (!aliveEnemies(run).length) {
    run.cleared = run.stage;
    run.rewards = rollRewards(run.party, run.random);
    run.phase = 'reward';
  } else if (!run.board.lanes.some(other => !other.spent && canReachGoal(run.board, other))) {
    run.phase = 'counter';
  }
  return hits;
}

/** Every surviving enemy strikes a random standing hero, then a new round begins. */
export function counterAttack(run: Run): Strike[] {
  if (run.phase !== 'counter') return [];
  const strikes: Strike[] = [];
  for (const enemy of aliveEnemies(run)) {
    const targets = standing(run);
    if (!targets.length) break;
    const hero = randomItem(targets, run.random);
    const damage = Math.min(hero.hp, enemy.damage);
    hero.hp -= damage;
    strikes.push({ enemy: enemy.id, hero: hero.id, damage, lethal: hero.hp <= 0 });
  }
  if (standing(run).length) startRound(run);
  else run.phase = 'defeat';
  return strikes;
}

export function takeReward(run: Run, index: number) {
  const reward = run.rewards[index];
  if (run.phase !== 'reward' || !reward) return;
  applyReward(run.party, reward);
  run.rewards = [];

  const available = HERO_IDS.filter(id => !run.party.some(hero => hero.id === id));
  if (BALANCE.isRecruitStage(run.stage) && available.length && standing(run).length < BALANCE.maxParty) {
    run.recruits = shuffled(available, run.random).slice(0, 2);
    run.phase = 'recruit';
  } else {
    startStage(run);
  }
}

export function takeRecruit(run: Run, index: number) {
  const id = run.recruits[index];
  if (run.phase !== 'recruit' || !id) return;
  run.party.push(recruitHero(id));
  run.recruits = [];
  startStage(run);
}
