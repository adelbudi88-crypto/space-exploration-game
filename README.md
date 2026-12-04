# STARHAUL — Salvage Runs in the Vela Drift

[![competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/adelbudi88-crypto/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/adelbudi88-crypto/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A complete 2D space exploration game for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200): fly a salvage ship across the Vela Drift, pick routes where fuel and time are the decision, scan sites, haul ore and data, and bank the quota at Haven Dock before the clock — and the solar flare — run out.

## How to play

- **Star chart**: click a site to fly there. Every route shows its fuel cost before you leave.
- **Flight**: Arrow keys / WASD thrust and steer (thrust burns fuel, coasting drifts), SPACE brakes.
- **Scan**: press **S** near a site — the scan answers with the yield and any anomaly.
- **Collect**: press **E** when landed. **Deliver + refuel**: press **E** at Haven Dock.
- **Rover**: land on Brine Flats to drive the rover (A/D) over crystals, **R** returns to orbit.
- **Win**: deliver **200 ORE** and **8 DATA** before the 3:00 clock ends. Fuel at zero strands you.

## What is in the game

- `game/src/world.js` — the run: clock, fuel, quota, flare, rover, win/lose.
- `game/src/map.js` — the Vela Drift: ten named sites, route costs, the DATA unlock chain.
- `game/src/ship.js` — thrust and drift physics with visible fuel burn.
- `game/src/scan.js` — the scanner: a scan that answers, blinded by solar flares.
- `game/src/log.js` — the discovery log.
- `game/src/render.js` — every pixel: starfield, chart, HUD, log, banner, end screen.
- `game/src/input.js` — keyboard and mouse.
- `game/src/shots.js` — the deterministic screenshot scenes.
- `game/src/config.js` — every tuning number. `game/src/random.js` — the seeded random source.

## Run it

Serve `game/` with any static server and open `index.html` in desktop Chrome. No network requests, no build step. Screenshots live in `screenshots/` (the first by name is the cover).

Entry for the make.fun bounty `best-space-exploration-game-20261204-1200` ($175, 50 paid, no entry fee).
