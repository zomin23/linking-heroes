// Plays many runs with a simple bot to sanity-check the balance: npm run simulate -- 300
import { canReachGoal, extendRoute, isComplete, startRoute, type Lane } from '../src/core/board.ts';
import { neighbors } from '../src/core/grid.ts';
import { counterAttack, createRun, playRoute, previewRoute, takeRecruit, takeReward, type Run } from '../src/core/run.ts';

const runs = Number(process.argv[2] ?? 200);

/** Tries a sample of routes and keeps the one that deals the most without cutting friends off. */
function chooseRoute(run: Run, lane: Lane, random: () => number): number[] {
  let best: number[] = [], bestScore = -Infinity;
  for (let attempt = 0; attempt < 60; attempt++) {
    startRoute(lane);
    for (let step = 0; step < 60 && !isComplete(lane); step++) {
      const options = neighbors(lane.route.at(-1)!, run.board.size).filter(cell => !lane.route.includes(cell));
      if (!options.length || !extendRoute(run.board, lane, options[Math.floor(random() * options.length)])) continue;
    }
    if (!isComplete(lane)) continue;
    const { hits, cutOff } = previewRoute(run, lane);
    const score = hits.reduce((sum, hit) => sum + hit.damage + (hit.lethal ? 8 : 0), 0) - cutOff.length * 12;
    if (score > bestScore) { bestScore = score; best = [...lane.route]; }
  }
  return best;
}

const results: number[] = [];
let rounds = 0;
for (let seed = 1; seed <= runs; seed++) {
  const run = createRun(seed);
  while (run.phase !== 'defeat' && run.stage < 60) {
    if (run.phase === 'reward') takeReward(run, 0);
    else if (run.phase === 'recruit') takeRecruit(run, 0);
    else if (run.phase === 'counter') { rounds++; counterAttack(run); }
    else {
      const lane = run.board.lanes.find(l => !l.spent && canReachGoal(run.board, l))!;
      const route = chooseRoute(run, lane, run.random);
      if (!route.length) { startRoute(lane); continue; }
      lane.route = route;
      playRoute(run, lane);
    }
  }
  results.push(run.cleared);
}
results.sort((a, b) => a - b);
const at = (share: number) => results[Math.floor((results.length - 1) * share)];
console.log(`${runs} runs. Stages cleared: worst ${at(0)}, 25% ${at(.25)}, median ${at(.5)}, 75% ${at(.75)}, best ${at(1)}.`);
console.log(`Counter rounds per cleared stage: ${(rounds / results.reduce((a, b) => a + b, 0)).toFixed(2)}`);
