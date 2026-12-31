import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/core/balance.ts';
import { canReachGoal, createBoard, cutOffBy, extendRoute, isComplete, startRoute, type Board } from '../src/core/board.ts';
import { attackArea } from '../src/core/patterns.ts';
import { createRandom } from '../src/core/random.ts';
import { counterAttack, createRun, playRoute, previewRoute, takeRecruit, takeReward } from '../src/core/run.ts';

/** 3×3: Rill walks the top row, Nim walks the bottom row. */
const smallBoard = (): Board => ({
  size: 3,
  lanes: [
    { hero: 'rill', start: 0, goal: 2, route: [], spent: false },
    { hero: 'nim', start: 6, goal: 8, route: [], spent: false },
  ],
  enemies: new Map(),
});

describe('board', () => {
  it('always gives every hero a way to their ring and places every enemy', () => {
    for (let seed = 0; seed < 1500; seed++) {
      for (const heroes of [['rill'], ['rill', 'nim'], ['rill', 'nim', 'moss']] as const) {
        const enemies = Array.from({ length: 1 + seed % 5 }, (_, id) => id);
        const board = createBoard(BALANCE.boardSize[heroes.length - 1], [...heroes], enemies, createRandom(seed));
        expect(board.lanes.every(lane => canReachGoal(board, lane))).toBe(true);
        expect(board.enemies.size).toBe(enemies.length);
        const markers = board.lanes.flatMap(lane => [lane.start, lane.goal]);
        expect(new Set(markers).size).toBe(markers.length);
        expect(markers.some(cell => board.enemies.has(cell))).toBe(false);
      }
    }
  });

  it('extends, backtracks and stops at the ring', () => {
    const board = smallBoard(), [lane] = board.lanes;
    startRoute(lane);
    expect(extendRoute(board, lane, 4)).toBe(false);
    expect(extendRoute(board, lane, 1)).toBe(true);
    expect(extendRoute(board, lane, 4)).toBe(true);
    expect(extendRoute(board, lane, 1)).toBe(true);
    expect(lane.route).toEqual([0, 1]);
    expect(extendRoute(board, lane, 2)).toBe(true);
    expect(isComplete(lane)).toBe(true);
    expect(extendRoute(board, lane, 5)).toBe(false);
  });

  it('refuses other heroes\' markers and used routes', () => {
    const board = smallBoard(), [rill, nim] = board.lanes;
    startRoute(rill);
    extendRoute(board, rill, 3);
    expect(extendRoute(board, rill, 6)).toBe(false);
    rill.route = [0, 1, 2];
    rill.spent = true;
    startRoute(nim);
    extendRoute(board, nim, 7);
    extendRoute(board, nim, 4);
    expect(extendRoute(board, nim, 1)).toBe(false);
  });

  it('reports heroes a route would cut off', () => {
    const board: Board = { size: 3, enemies: new Map(), lanes: [
      { hero: 'rill', start: 3, goal: 5, route: [3, 4, 5], spent: false },
      { hero: 'nim', start: 1, goal: 7, route: [], spent: false },
    ] };
    expect(cutOffBy(board, board.lanes[0])).toEqual(['nim']);
  });
});

describe('attack patterns', () => {
  const area = (pattern: Parameters<typeof attackArea>[0], route: number[]) => [...attackArea(pattern, route, 4)].sort((a, b) => a - b);
  it('cover the right tiles and stay on the board', () => {
    expect(area('forward', [4, 5])).toEqual([4, 5, 6, 7]);
    expect(area('sides', [4, 5])).toEqual([1, 4, 5, 9]);
    expect(area('diagonal', [4, 5])).toEqual([0, 2, 4, 5, 8, 10]);
    expect(area('finish', [0, 1])).toEqual([0, 1, 2, 4, 5, 6]);
  });
});

describe('run', () => {
  const finishStage = (seed: number) => {
    const run = createRun(seed);
    run.enemies.forEach(enemy => { enemy.hp = 1; });
    const [lane] = run.board.lanes;
    run.board = { size: 3, enemies: new Map(run.enemies.map((enemy, i) => [i + 1, enemy.id])), lanes: [{ ...lane, start: 0, goal: 2, route: [0, 1, 2] }] };
    playRoute(run, run.board.lanes[0]);
    return run;
  };

  it('replays identically from the same seed', () => {
    expect(createRun(42).board).toEqual(createRun(42).board);
  });

  it('previews exactly what the route deals', () => {
    const run = createRun(1);
    const [enemy] = run.enemies;
    const lane = { hero: 'rill' as const, start: 0, goal: 2, route: [0, 1, 2], spent: false };
    run.board = { size: 3, enemies: new Map([[1, enemy.id]]), lanes: [lane] };
    const { hits } = previewRoute(run, lane);
    const before = enemy.hp;
    expect(playRoute(run, lane)).toEqual(hits);
    expect(enemy.hp).toBe(before - hits[0].damage);
    expect(hits[0].damage).toBe(10);
  });

  it('counters after everyone has moved, then deals a new board', () => {
    const run = createRun(1);
    const lane = { hero: 'rill' as const, start: 0, goal: 2, route: [0, 1, 2], spent: false };
    run.board = { size: 3, enemies: new Map([[8, 0]]), lanes: [lane] };
    playRoute(run, lane);
    expect(run.phase).toBe('counter');
    const strikes = counterAttack(run);
    expect(strikes).toHaveLength(1);
    expect(run.party[0].hp).toBe(run.party[0].maxHp - strikes[0].damage);
    expect(run.phase).toBe('battle');
    expect(run.board.lanes[0].spent).toBe(false);
  });

  it('ends when the last hero falls', () => {
    const run = createRun(1);
    run.party[0].hp = 1;
    run.phase = 'counter';
    expect(counterAttack(run)[0].lethal).toBe(true);
    expect(run.phase).toBe('defeat');
  });

  it('goes from a cleared stage to a reward, a recruit and a bigger board', () => {
    const run = finishStage(5);
    expect(run.phase).toBe('reward');
    expect(run.rewards).toHaveLength(3);
    run.stage = 2;
    takeReward(run, 0);
    expect(run.phase).toBe('recruit');
    takeRecruit(run, 0);
    expect(run).toMatchObject({ phase: 'battle', stage: 3 });
    expect(run.party).toHaveLength(2);
    expect(run.board.size).toBe(4);
  });
});
