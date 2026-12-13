# Emberdeep — Torchlit Maze of the Sunken Temple

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/UpTo1M/emberdeep-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/UpTo1M/emberdeep-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entry for the [make.fun "Make the best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

A complete, original maze game for the browser. Explore three procedurally
generated temple depths by torchlight: fog of war hides the maze, your minimap
fills in as you walk, and every run is timed and step-counted.

## How to play

- **Goal:** find the ember key 🗝, then escape through the glowing EXIT gate
  before the timer runs out.
- **Move:** WASD / arrow keys, or click a neighbouring cell.
- **Gold idols** 🪙 add score; **torches** widen your sight for 20 seconds.
- **Combo:** grab idols in quick succession to multiply payouts up to ×5 —
  the combo meter and floating score popups track your chain live.
- A **quest arrow** orbits your explorer pointing at the key, then the gate;
  the panel counts the exact steps remaining, and your **footprint trail**
  is drawn on the minimap as it fills in.
- **H** summons a hint wisp toward your current objective, **P** pauses,
  **R** restarts the depth, **Enter** confirms menus.
- Score rewards speed and idols, and docks a point per step — efficient routes win.
  Each depth ends with a **star rating** (escape, speed, idol hunting) and confetti.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # http://localhost:8080
```

No network requests, no build step, no external assets — art and sound are
drawn and synthesized in code (canvas + WebAudio).

## Structure

- `game/src/maze.js` — recursive-backtracker maze generation, braided loops, BFS placement
- `game/src/state.js` — rules: movement, key/gate logic, timer, scoring
- `game/src/render.js` — torchlit rendering, fog of war, minimap, HUD, screens
- `game/src/input.js` — keyboard + mouse stepping
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — deterministic screenshot scenes driven by a pathfinding autopilot
- `main.ts` — hand-in program that builds the dossier

MIT licensed. Built for the make.fun "Make the best maze game" bounty.
