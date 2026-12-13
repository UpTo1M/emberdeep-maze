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
    combo: 0, comboUntil: 0, bestCombo: 0, popups: [], facing: 1,
    stars: 0, clearBonus: 0, timeBonus: 0,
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
  state.combo = 0;
  state.comboUntil = 0;
  state.popups = [];
  state.facing = 1;
  state.stars = 0;
  reveal(state);
  say(state, `${level.name} — find the ember key, then the glowing gate.`);
}

export function say(state, text) {
  state.message = text;
  state.messageUntil = state.elapsed + 4;
}

/** Floating score text that rises from a cell and fades (rendered by render.js). */
export function popup(state, x, y, text, color, life = 1.6) {
  state.popups.push({ x, y, text, color, at: state.elapsed, life });
  if (state.popups.length > 8) state.popups.shift();
}

/** The cell the quest arrow points at: the key first, then the exit gate. */
export function objective(state) {
  return state.hasKey ? state.maze.exit : state.maze.keyCell;
}

/** Current idol multiplier while a combo chain is alive (1 when cold). */
export function comboMultiplier(state) {
  return state.elapsed < state.comboUntil ? Math.min(Math.max(state.combo, 1), SCORE.comboMax) : 1;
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
  state.facing = dirIndex;
  state.player = { x: next.x, y: next.y };
  state.steps += 1;
  state.totalSteps += 1;
  state.score = Math.max(0, state.score - SCORE.stepPenalty);
  state.trail.push({ x: next.x, y: next.y });
  reveal(state);

  if (next.item === 'coin') {
    next.item = null; state.coins += 1; state.totalCoins += 1;
    // Combo chain: idols grabbed within the window multiply the payout.
    state.combo = state.elapsed < state.comboUntil ? state.combo + 1 : 1;
    state.comboUntil = state.elapsed + SCORE.comboWindow;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const mult = comboMultiplier(state);
    const gain = SCORE.coin * mult;
    state.score += gain;
    popup(state, next.x, next.y, mult > 1 ? `+${gain}  ×${mult} COMBO` : `+${gain}`, '#ffd94d');
    say(state, mult > 1 ? `Gold idol +${gain} — combo ×${mult}!` : `Gold idol +${gain}`);
    return 'coin';
  }
  if (next.item === 'torch') {
    next.item = null; state.torchUntil = state.elapsed + 20;
    state.score += SCORE.torch;
    popup(state, next.x, next.y, `+${SCORE.torch} SIGHT!`, '#3fe0c5');
    say(state, 'Torch lit — sight widened for 20s.');
    return 'torch';
  }
  if (next.item === 'key') {
    next.item = null; state.hasKey = true;
    state.score += SCORE.key;
    popup(state, next.x, next.y, `🗝 +${SCORE.key} KEY!`, '#ffd94d', 2.4);
    say(state, 'Ember key claimed! The exit gate can open now.');
    return 'key';
  }
  if (next.item === 'exit') {
    if (!state.hasKey) { say(state, 'The gate is sealed — it needs the ember key.'); return 'locked'; }
    const level = LEVELS[state.levelIndex];
    state.timeBonus = Math.round(state.timeLeft) * SCORE.timeBonusPerSecond;
    state.clearBonus = SCORE.levelClear + state.timeBonus;
    state.score += state.clearBonus;
    // Star rating: one for escaping, one for speed, one for idol hunting.
    state.stars = 1
      + (state.timeLeft >= level.time * 0.35 ? 1 : 0)
      + (state.coins >= Math.ceil(level.coins / 2) ? 1 : 0);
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
  if (state.elapsed >= state.comboUntil) state.combo = 0;
  state.popups = state.popups.filter((p) => state.elapsed - p.at < p.life);
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.screen = SCREEN.OVER;
    return 'timeout';
  }
  return null;
}
