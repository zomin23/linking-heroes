import { SKELETON, type Character } from './rig.ts';

const BEAT = 60 / 112;

/** Heroes: a light breathing idle, or a run cycle while they follow a route. */
export function poseHero({ joints, phase }: Character, time: number, state: 'idle' | 'run' | 'spent') {
  const { torso, head, armL, armR, legL, legR } = joints;
  const breath = Math.sin(time * 2.4 + phase);
  const run = state === 'run' ? Math.sin(time * 22) : 0;
  const tired = state === 'spent' ? 0.32 : 0;
  torso.rotation.x = state === 'run' ? 0.25 : 0;
  torso.scale.y = 1 + breath * 0.02;
  head.position.y = SKELETON.head[1] + breath * 0.008;
  head.rotation.set(tired + (state === 'run' ? 0.1 : 0), state === 'idle' ? Math.sin(time * 0.7 + phase) * 0.18 : 0, 0);
  armL.rotation.set(run * 1.1, 0, 0.32 + breath * 0.05);
  armR.rotation.set(state === 'run' ? -0.9 : -run * 1.1, 0, -0.32 - breath * 0.05);
  legL.rotation.x = -run * 0.9;
  legR.rotation.x = run * 0.9;
}

/** The zombie never stops dancing: hips on every beat, and a new pointing arm every two bars. */
export function poseZombie({ joints, model, phase }: Character, time: number) {
  const { torso, head, armL, armR, legL, legR } = joints;
  const beat = time / BEAT;
  const sway = Math.sin(beat * Math.PI);
  const bounce = Math.abs(Math.cos(beat * Math.PI));
  const leftPoints = Math.floor(beat / 4 + phase) % 2 === 0;
  const pump = 0.25 * Math.sin(beat * Math.PI * 2);
  model.position.set(sway * 0.035, bounce * 0.03, 0);
  model.rotation.z = -sway * 0.07;
  torso.rotation.z = sway * 0.1;
  head.rotation.set(0.05 + bounce * 0.1, sway * 0.15, sway * 0.14);
  const point = 2.55 + pump, hip = 0.75;
  armL.rotation.z = leftPoints ? point : hip;
  armR.rotation.z = leftPoints ? -hip : -point;
  legL.rotation.z = 0.14 + Math.max(0, sway) * 0.22;
  legR.rotation.z = -0.14 + Math.min(0, sway) * 0.22;
}
