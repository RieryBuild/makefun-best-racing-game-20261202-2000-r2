# TROPICAL ISLAND GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/RieryBuild/makefun-best-racing-game-20261202-2000-r2/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/RieryBuild/makefun-best-racing-game-20261202-2000-r2/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down 2D canvas racer around a tropical island. Eight cars, three laps, one lagoon loop — and a beach shortcut that is only faster when the tide is out.

## Play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open http://localhost:8080). No network request, no build step, no third-party packages: vanilla JavaScript + canvas only.

- **Drive:** Arrow keys / WASD to steer and throttle, Down / S to brake, Space to handbrake-drift.
- **Race:** 8 cars, 3 laps. The first lap is a standing start from the grid; the race ends when you cross the line.
- **Tide:** the lagoon tide runs on a 75-second cycle. At low tide the beach shortcut is dry sand (fast); at high tide it floods and becomes water (slow). The tide gauge in the HUD shows where the cycle is. Time the shortcut, or stay on the asphalt.
- **Shortcut:** a sand chord across the north of the island bypasses about 1,300 px of loop for about 800 px of sand. It is faster dry, a trap flooded. The AI cars take it when they are mid-field and it is dry.
- **Slipstream:** tuck in behind a car within 130 px and you gain 12% top speed. The HUD shows a slipstream indicator when you are drafting.
- **Surfaces:** coral asphalt (fast), wooden pier bridge (a touch slower), beach sand (fast when dry), lagoon water (slow), grass (slow). Going wide costs time; the tyre stacks in the runoff punish it further.

## What you see

- A full island circuit readable from one screenshot: turquoise lagoon, sand beach, palm groves, a dormant volcano peak, resort huts on the south beach, and a wooden pier bridge on the east side.
- HUD: position, lap, race time, best lap, speed in km/h, slipstream indicator, tide gauge, minimap, and a position tower with gaps in metres.
- Title, countdown, pause, and results screens. The results screen shows the finish order and each car's best lap.

## How it is built

- `game/index.html` — the page, a single canvas.
- `game/src/` — the game, plain ES modules: `config.js` (track, cars, palette), `track.js` (Catmull-Rom spline, surfaces, tide, shortcut, lap progress), `physics.js` (fixed-timestep car physics, drift, slipstream, collisions), `ai.js` (racing line, corner braking, shortcut decisions, overtaking, rubber-banding), `render.js` (pre-rendered island, animated water, cars, skid and spray), `hud.js`, `screens.js`, `input.js`, `race.js`, `shots.js`, `main.js`.
- `game/src/random.js` — a seeded RNG (mulberry32) so the race is deterministic for a fixed seed.
- `test-logic.mjs` — the Node logic test: track validation, tide, and a full 8-car 3-lap race (all cars finish, drafting, shortcut, drift, water hazard). Run it with `node test-logic.mjs`.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library.
- `serve.ts` — a tiny static server for local play (`node serve.ts`).

## Screenshots

Four real renders of the game's own code in a browser, taken with `shot.mjs` (see `shots.json` for the `?shot=` query each one uses): the full island circuit from above, a race in progress, the beach shortcut at low tide, and the finish line with the volcano-island silhouette.

## License

MIT. See `LICENSE`.
