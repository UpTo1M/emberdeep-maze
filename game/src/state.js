// Game state and rules: move through the maze, fetch the ember key, escape before dark.
import { LEVELS, SCORE, PLAYER } from './config.js';
import { generateMaze, DIRS } from './maze.js';

export const SCREEN = { TITLE: 'title', PLAY: 'play', PAUSED: 'paused', CLEAR: 'clear', OVER: 'over', VICTORY: 'victory' };

export function newGame(seed) {
  const state = {
    seed, screen: SCREEN.TITLE, levelIndex: 0, score: 0, totalSteps: 0, totalCoins: 0,
    maze: null, player: { x: 0, y: 0 }, explored: new Set(), trail: [],
    timeLeft: 0, steps: 0, coins: 0, hasKey: false, torchUntil: 0, elapsed: 0,
    message: '', messageUntil: 0, lastMoveAt: -1, finishedAt: 0,
  };
  loadLevel(state, 0);
  return state;
}

export function loadLevel(state, index) {
  const level = LEVELS[index];
  state.levelIndex = index;
  state.maze = generateMaze(level, state.seed + index * 101);
  state.player = { x: 0, y: 0 };
  state.explored = new Set();
  state.trail = [{ x: 0, y: 0 }];
  state.timeLeft = level.time;
  state.steps = 0;
  state.coins = 0;
  state.hasKey = false;
  state.torchUntil = 0;
  state.elapsed = 0;
  reveal(state);
  say(state, `${level.name} — find the ember key, then the glowing gate.`);
}

export function say(state, text) {
  state.message = text;
  state.messageUntil = state.elapsed + 4;
}

export function sightRadius(state) {
  return state.elapsed < state.torchUntil ? PLAYER.torchRadius : PLAYER.sightRadius;
}

export function reveal(state) {
  const r = Math.ceil(sightRadius(state));
  for (let y = state.player.y - r; y <= state.player.y + r; y += 1) {
    for (let x = state.player.x - r; x <= state.player.x + r; x += 1) {
      const cell = state.maze.at(x, y);
      if (!cell) continue;
      const d = Math.hypot(x - state.player.x, y - state.player.y);
      if (d <= sightRadius(state) + 0.4) state.explored.add(cell);
    }
  }
}

/** Try to step one cell. Returns 'moved' | 'bump' | 'clear' | 'locked'. */
export function tryMove(state, dirIndex) {
  if (state.screen !== SCREEN.PLAY) return 'bump';
  if (state.elapsed - state.lastMoveAt < PLAYER.moveCooldown) return 'bump';
  const dir = DIRS[dirIndex];
  const cell = state.maze.at(state.player.x, state.player.y);
  if (cell.walls[dir.wall]) return 'bump';
  const next = state.maze.at(state.player.x + dir.dx, state.player.y + dir.dy);
  if (!next) return 'bump';
  state.lastMoveAt = state.elapsed;
  state.player = { x: next.x, y: next.y };
  state.steps += 1;
  state.totalSteps += 1;
  state.score = Math.max(0, state.score - SCORE.stepPenalty);
  state.trail.push({ x: next.x, y: next.y });
  reveal(state);

  if (next.item === 'coin') {
    next.item = null; state.coins += 1; state.totalCoins += 1;
    state.score += SCORE.coin; say(state, `Gold idol +${SCORE.coin}`);
    return 'coin';
  }
  if (next.item === 'torch') {
    next.item = null; state.torchUntil = state.elapsed + 20;
    state.score += SCORE.torch; say(state, 'Torch lit — sight widened for 20s.');
    return 'torch';
  }
  if (next.item === 'key') {
    next.item = null; state.hasKey = true;
    state.score += SCORE.key; say(state, 'Ember key claimed! The exit gate can open now.');
    return 'key';
  }
  if (next.item === 'exit') {
    if (!state.hasKey) { say(state, 'The gate is sealed — it needs the ember key.'); return 'locked'; }
    const bonus = SCORE.levelClear + Math.round(state.timeLeft) * SCORE.timeBonusPerSecond;
    state.score += bonus;
    state.finishedAt = state.elapsed;
    state.screen = state.levelIndex >= LEVELS.length - 1 ? SCREEN.VICTORY : SCREEN.CLEAR;
    return 'clear';
  }
  return 'moved';
}

export function tick(state, dt) {
  if (state.screen !== SCREEN.PLAY) return null;
  state.elapsed += dt;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.screen = SCREEN.OVER;
    return 'timeout';
  }
  return null;
}
