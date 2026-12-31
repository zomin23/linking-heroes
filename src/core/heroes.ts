import type { Pattern } from './patterns.ts';

export type HeroId = 'rill' | 'nim' | 'moss' | 'sable';

export type HeroDefinition = {
  id: HeroId;
  name: string;
  pattern: Pattern;
  patternText: string;
  health: number;
  damage: number;
};

export const HEROES: Record<HeroId, HeroDefinition> = {
  rill: { id: 'rill', name: 'Rill', pattern: 'forward', patternText: 'Slashes two tiles ahead of every step', health: 40, damage: 9 },
  nim: { id: 'nim', name: 'Nim', pattern: 'sides', patternText: 'Hits both sides of every step', health: 32, damage: 9 },
  moss: { id: 'moss', name: 'Moss', pattern: 'finish', patternText: 'Bursts around the end of the route', health: 46, damage: 11 },
  sable: { id: 'sable', name: 'Sable', pattern: 'diagonal', patternText: 'Cuts diagonally along the route', health: 34, damage: 8 },
};

export const HERO_IDS = Object.keys(HEROES) as HeroId[];
