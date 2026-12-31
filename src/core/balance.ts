/** Every number worth tuning between playtests lives here or in heroes.ts. */
export const BALANCE = {
  startingHero: 'rill',
  maxParty: 3,
  /** Board edge length for 1, 2 and 3 standing heroes. */
  boardSize: [4, 5, 6],

  /** A hero can join after clearing stages 2, 5, 8... */
  isRecruitStage: (stage: number) => stage % 3 === 2,

  /** Each tile walked past the first adds this much damage, up to the cap. */
  damagePerTile: 1,
  maxTileBonus: 6,

  zombie: {
    count: (stage: number, party: number) => Math.min(5, party + (stage >= 2 ? 1 : 0) + (stage % 4 === 0 ? 1 : 0)),
    health: (stage: number) => Math.round(14 + stage * 3.5),
    damage: (stage: number) => Math.round(4 + stage * 0.6),
  },

  rewards: {
    healShare: 0.5,
    partyDamage: 2,
    partyHealth: 8,
    soloDamage: 5,
    reviveShare: 0.5,
  },
} as const;
