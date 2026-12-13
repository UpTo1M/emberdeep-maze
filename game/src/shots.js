// Screenshot scenes (?shot=start|play|key|end): an autopilot walks the real
// shortest path through the actual maze rules, so every frame is a true render
// of gameplay — fog explored, minimap filled, timer and steps ticking.
import { findPath, DIRS } from './maze.js';
import { tick, SCREEN } from './state.js';

function dirBetween(a, b) {
  return DIRS.findIndex((d) => a.x + d.dx === b.x && a.y + d.dy === b.y);
}

function walkTo(state, target, step, maxSteps) {
  let guard = 0;
  while (guard < maxSteps) {
    const here = state.maze.at(state.player.x, state.player.y);
    if (here === target) break;
    const path = findPath(state.maze, here, target);
    if (path.length < 2) break;
    const dir = dirBetween(path[0], path[1]);
    if (dir < 0) break;
    step(dir);
    tick(state, 0.35);
    state.lastMoveAt = -10;
    guard += 1;
    if (state.screen !== SCREEN.PLAY) break;
  }
}

export function setupShots(state, shot, api) {
  if (shot === 'start') {
    state.screen = SCREEN.TITLE;
  } else if (shot === 'play') {
    api.confirm();
    // Explore toward the key for a while: fog lifts, minimap fills, coins tick.
    walkTo(state, state.maze.keyCell, api.step, 22);
    // Finish by chaining two idols so the frame catches a live ×2 combo + popup.
    for (let grab = 0; grab < 2; grab += 1) {
      const here = state.maze.at(state.player.x, state.player.y);
      const coins = state.maze.cells.filter((c) => c.item === 'coin');
      coins.sort((a, b) => findPath(state.maze, here, a).length - findPath(state.maze, here, b).length);
      if (!coins.length) break;
      walkTo(state, coins[0], api.step, 40);
    }
    tick(state, 0.4);
  } else if (shot === 'key') {
    api.confirm();
    walkTo(state, state.maze.keyCell, api.step, 400);
    walkTo(state, state.maze.exit, api.step, 10);
    tick(state, 0.6);
  } else if (shot === 'end') {
    api.confirm();
    walkTo(state, state.maze.keyCell, api.step, 400);
    walkTo(state, state.maze.exit, api.step, 400);
  }
  api.render();
  window.__shotReady = true;
}
