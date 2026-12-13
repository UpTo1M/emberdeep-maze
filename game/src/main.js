// Emberdeep entry point: game loop, screen flow, hint wisp, screenshot scenes.
import { newGame, loadLevel, tryMove, tick, say, SCREEN } from './state.js';
import { render, boardOrigin as boardOriginOf } from './render.js';
import { attachInput, clickDirection } from './input.js';
import { findPath } from './maze.js';
import { sfx } from './audio.js';
import { setupShots } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let state = newGame(seed);
let hintPath = [];
let hintUntil = 0;

function announce(text) { if (statusEl) statusEl.textContent = text; }

function confirm() {
  sfx.click();
  if (state.screen === SCREEN.TITLE) { state.screen = SCREEN.PLAY; announce('Depth one. Find the ember key.'); }
  else if (state.screen === SCREEN.PAUSED) state.screen = SCREEN.PLAY;
  else if (state.screen === SCREEN.CLEAR) { loadLevel(state, state.levelIndex + 1); state.screen = SCREEN.PLAY; }
  else if (state.screen === SCREEN.OVER) { loadLevel(state, state.levelIndex); state.screen = SCREEN.PLAY; }
  else if (state.screen === SCREEN.VICTORY) { state = newGame(seed + 1000 + Math.floor(Math.random() * 1000)); state.screen = SCREEN.PLAY; }
}

function step(dir) {
  const result = tryMove(state, dir);
  if (result === 'moved') sfx.step();
  else if (result === 'bump') sfx.bump();
  else if (result === 'coin') sfx.coin(Math.min(Math.max(state.combo, 1), 5));
  else if (result === 'torch') sfx.torch();
  else if (result === 'key') { sfx.key(); announce('Ember key claimed. Head for the exit gate.'); }
  else if (result === 'locked') sfx.gate();
  else if (result === 'clear') { sfx.win(); announce('Depth cleared.'); }
  if (hintPath.length && result !== 'bump') hintPath = hintPath.slice(1);
}

const input = attachInput(canvas, {
  confirm,
  pause() { if (state.screen === SCREEN.PLAY) state.screen = SCREEN.PAUSED; else if (state.screen === SCREEN.PAUSED) state.screen = SCREEN.PLAY; },
  restart() { loadLevel(state, state.levelIndex); state.screen = SCREEN.PLAY; sfx.click(); },
  hint() {
    if (state.screen !== SCREEN.PLAY) return;
    const target = state.hasKey ? state.maze.exit : state.maze.keyCell;
    hintPath = findPath(state.maze, state.maze.at(state.player.x, state.player.y), target);
    hintUntil = state.elapsed + 6;
    say(state, state.hasKey ? 'The wisp drifts toward the gate…' : 'The wisp drifts toward the key…');
    sfx.torch();
  },
  click(x, y) {
    if (state.screen !== SCREEN.PLAY) { confirm(); return; }
    const dir = clickDirection(state, x, y);
    if (dir >= 0) step(dir);
  },
});

function drawHint() {
  if (!hintPath.length || state.elapsed > hintUntil || state.screen !== SCREEN.PLAY) return;
  // A drifting wisp of light traces the next few cells of the hinted route.
  const { x: ox, y: oy, s } = boardOriginOf(state);
  const t = (state.elapsed * 1.6) % Math.max(1, Math.min(hintPath.length - 1, 6));
  const i = Math.floor(t);
  const a = hintPath[i]; const b = hintPath[Math.min(i + 1, hintPath.length - 1)];
  if (!a || !b) return;
  const f = t - i;
  const cx = ox + (a.x + (b.x - a.x) * f + 0.5) * s;
  const cy = oy + (a.y + (b.y - a.y) * f + 0.5) * s;
  ctx.save();
  ctx.shadowColor = '#3fe0c5'; ctx.shadowBlur = 18;
  ctx.fillStyle = '#b8fff2';
  ctx.beginPath(); ctx.arc(cx, cy, Math.max(3, s * 0.14), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const dir = input.heldDir();
  if (dir >= 0 && state.screen === SCREEN.PLAY) step(dir);
  const event = tick(state, dt);
  if (event === 'timeout') { sfx.lose(); announce('Time ran out.'); }
  render(ctx, state);
  drawHint();
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) {
  setupShots(state, shot, { step, confirm, render: () => render(ctx, state) });
} else {
  requestAnimationFrame(frame);
}
render(ctx, state);
