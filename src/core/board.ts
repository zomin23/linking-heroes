import { neighbors } from './grid.ts';
import type { HeroId } from './heroes.ts';
import { shuffled, type Random } from './random.ts';

/** One hero's turn on the board: where they stand, the ring they must reach, and the route drawn so far. */
export type Lane = { hero: HeroId; start: number; goal: number; route: number[]; spent: boolean };
export type Board = { size: number; lanes: Lane[]; /** Cell → enemy id. */ enemies: Map<number, number> };

/**
 * Builds a board around a hidden set of routes that don't overlap. Enemies stand on
 * those routes, so there is always a way for the party to reach every one of them.
 */
export function createBoard(size: number, heroes: HeroId[], enemies: number[], random: Random): Board {
  const length = Math.max(4, Math.ceil(enemies.length / heroes.length) + 2);
  const lengths = heroes.map(() => length + Math.floor(random() * 2));
  // Longer routes add variety, but on a crowded board only the minimum may fit.
  const routes = placeRoutes(size, lengths, random) ?? placeRoutes(size, heroes.map(() => length), random);
  if (!routes) throw new Error(`No room for ${heroes.length} heroes on a ${size}×${size} board`);

  const spots = shuffled(routes.flatMap(route => route.slice(1, -1)), random);
  return {
    size,
    lanes: heroes.map((hero, i) => ({ hero, start: routes[i][0], goal: routes[i].at(-1)!, route: [], spent: false })),
    enemies: new Map(enemies.map((id, i) => [spots[i], id])),
  };
}

function placeRoutes(size: number, lengths: number[], random: Random): number[][] | undefined {
  const cells = Array.from({ length: size * size }, (_, cell) => cell);
  const starts = shuffled(cells, random);
  const steps = cells.map(cell => shuffled(neighbors(cell, size), random));

  function* walks(path: number[], length: number, taken: Set<number>): Generator<number[]> {
    if (path.length === length) {
      // A ring right next to its hero would make the shortest route trivial.
      if (!steps[path[0]].includes(path.at(-1)!)) yield path;
      return;
    }
    for (const next of steps[path.at(-1)!]) {
      if (!taken.has(next) && !path.includes(next)) yield* walks([...path, next], length, taken);
    }
  }

  function place(placed: number[][]): number[][] | undefined {
    if (placed.length === lengths.length) return placed;
    const taken = new Set(placed.flat());
    for (const start of starts) {
      if (taken.has(start)) continue;
      for (const route of walks([start], lengths[placed.length], taken)) {
        const result = place([...placed, route]);
        if (result) return result;
      }
    }
  }
  return place([]);
}

/** Cells this lane can't enter: used routes, and the starts and rings of the other heroes. */
function blockedFor(board: Board, lane: Lane, extra: readonly number[] = []): Set<number> {
  const blocked = new Set(extra);
  for (const other of board.lanes) {
    if (other === lane) continue;
    blocked.add(other.start).add(other.goal);
    if (other.spent) other.route.forEach(cell => blocked.add(cell));
  }
  return blocked;
}

export const isComplete = (lane: Lane) => lane.route.length > 1 && lane.route.at(-1) === lane.goal;

export function startRoute(lane: Lane) {
  if (!lane.spent) lane.route = [lane.start];
}

/** Moves the route's tip to a neighboring cell. Stepping back onto the route shortens it. */
export function extendRoute(board: Board, lane: Lane, cell: number): boolean {
  const tip = lane.route.at(-1);
  if (tip === undefined || lane.spent) return false;
  const visited = lane.route.indexOf(cell);
  if (visited >= 0) {
    if (cell === tip) return false;
    lane.route.length = visited + 1;
    return true;
  }
  if (isComplete(lane) || !neighbors(tip, board.size).includes(cell) || blockedFor(board, lane).has(cell)) return false;
  lane.route.push(cell);
  return true;
}

export function canReachGoal(board: Board, lane: Lane, extraBlocked: readonly number[] = []): boolean {
  const blocked = blockedFor(board, lane, extraBlocked);
  const queue = [lane.start];
  const seen = new Set(queue);
  for (const cell of queue) {
    if (cell === lane.goal) return true;
    for (const next of neighbors(cell, board.size)) {
      if (seen.has(next) || blocked.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return false;
}

/** Heroes still waiting to move who would have no way to their ring once `lane`'s route is used. */
export function cutOffBy(board: Board, lane: Lane): HeroId[] {
  return board.lanes
    .filter(other => other !== lane && !other.spent && !canReachGoal(board, other, lane.route))
    .map(other => other.hero);
}
