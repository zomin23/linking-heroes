import { BALANCE } from './balance.ts';
import { HEROES, type HeroId } from './heroes.ts';
import { randomItem, shuffled, type Random } from './random.ts';
import type { Hero } from './run.ts';

export type Reward =
  | { kind: 'heal' | 'damage' | 'health' }
  | { kind: 'solo' | 'revive'; hero: HeroId };

const { rewards: values } = BALANCE;

export function rollRewards(party: Hero[], random: Random): Reward[] {
  const standing = party.filter(hero => hero.hp > 0);
  const fallen = party.filter(hero => hero.hp <= 0);
  const pool: Reward[] = [{ kind: 'heal' }, { kind: 'damage' }, { kind: 'health' }, { kind: 'solo', hero: randomItem(standing, random).id }];
  const picks = shuffled(pool, random).slice(0, 3);
  // Losing a hero hurts enough, so the way back is always on offer.
  const roomToRevive = standing.length < BALANCE.maxParty;
  if (fallen.length && roomToRevive) picks[2] = { kind: 'revive', hero: randomItem(fallen, random).id };
  return picks;
}

export function applyReward(party: Hero[], reward: Reward) {
  const standing = party.filter(hero => hero.hp > 0);
  switch (reward.kind) {
    case 'heal':
      for (const hero of standing) hero.hp = Math.min(hero.maxHp, hero.hp + Math.round(hero.maxHp * values.healShare));
      break;
    case 'damage':
      for (const hero of standing) hero.damage += values.partyDamage;
      break;
    case 'health':
      for (const hero of standing) {
        hero.maxHp += values.partyHealth;
        hero.hp += values.partyHealth;
      }
      break;
    case 'solo':
      for (const hero of party) if (hero.id === reward.hero) hero.damage += values.soloDamage;
      break;
    case 'revive':
      for (const hero of party) if (hero.id === reward.hero) hero.hp = Math.round(hero.maxHp * values.reviveShare);
      break;
  }
}

export function describeReward(reward: Reward): { title: string; text: string } {
  switch (reward.kind) {
    case 'heal': return { title: 'Snack break', text: `Everyone heals ${values.healShare * 100}% of their max HP` };
    case 'damage': return { title: 'Turn it up', text: `Everyone deals +${values.partyDamage} damage` };
    case 'health': return { title: 'Second wind', text: `Everyone gains +${values.partyHealth} max HP` };
    case 'solo': return { title: 'Spotlight', text: `${HEROES[reward.hero].name} deals +${values.soloDamage} damage` };
    case 'revive': return { title: 'Encore', text: `${HEROES[reward.hero].name} gets back up with half HP` };
  }
}
