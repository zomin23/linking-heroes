# Linking Heroes

A portrait puzzle roguelike for phones. Drag each hero to the tile with their symbol, hit everything along the way, and don't block your friends.

**Play the latest version:** https://zomin23.github.io/linking-heroes/

The game is built in small versions, each one playtested before the next is planned. See [docs/playtests.md](docs/playtests.md) for what's in each version and what we want to learn from it.

## Development

Needs Node.js 22.12 or newer.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server, also reachable from other devices on your network |
| `npm test` | Tests for the rules |
| `npm run build` | Type-checks and builds into `dist/` |
| `npm run art` | Rebuilds the characters with Blender 5 (needs `blender` on your PATH) |
| `npm run simulate -- 300` | A bot plays 300 runs and reports how far it gets, for balance |

Every push to `main` is tested, built and published to GitHub Pages. The version and commit are shown in the game's top corner.

## Code

- `src/core/`: the rules. No browser or graphics code, so they can be tested and simulated. Tuning numbers live in `balance.ts` and `heroes.ts`.
- `src/scene/`: the 3D world, built with three.js. `board-floor.ts` draws the colored tiles, `character.ts` plays the animations and changes expressions, `slashes.ts` draws the attack effects.
- `src/assets/`: character models, generated from `art/`. Don't edit them by hand.
- `art/`: Blender scripts for the characters: `kit.py` (modelling, pixel textures, skeleton), `characters.py` (looks) and `poses.py` (frame-by-frame animations).
- `src/ui/`: HUD and menus.
- `src/game.ts`: connects the three and handles touch input.
