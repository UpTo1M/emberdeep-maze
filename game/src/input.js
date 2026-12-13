// Keyboard + mouse input: WASD/arrows step, clicking a neighbour cell steps toward it.
import { boardOrigin } from './render.js';

const KEY_DIRS = {
  ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
};

export function attachInput(canvas, handlers) {
  const held = new Set();
  window.addEventListener('keydown', (e) => {
    if (KEY_DIRS[e.code] !== undefined) { held.add(KEY_DIRS[e.code]); e.preventDefault(); }
    if (e.code === 'Enter' || e.code === 'Space') { handlers.confirm(); e.preventDefault(); }
    if (e.code === 'KeyP') handlers.pause();
    if (e.code === 'KeyR') handlers.restart();
    if (e.code === 'KeyH') handlers.hint();
  });
  window.addEventListener('keyup', (e) => {
    if (KEY_DIRS[e.code] !== undefined) held.delete(KEY_DIRS[e.code]);
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    handlers.click(x, y);
  });
  return {
    heldDir() { return held.size ? [...held][held.size - 1] : -1; },
  };
}

/** Which direction (0-3) a board click asks for, or -1 when it is not a neighbour step. */
export function clickDirection(state, px, py) {
  const { x: ox, y: oy, s } = boardOrigin(state);
  const cx = Math.floor((px - ox) / s); const cy = Math.floor((py - oy) / s);
  const dx = cx - state.player.x; const dy = cy - state.player.y;
  if (dx === 0 && dy === -1) return 0;
  if (dx === 1 && dy === 0) return 1;
  if (dx === 0 && dy === 1) return 2;
  if (dx === -1 && dy === 0) return 3;
  if (Math.abs(dx) + Math.abs(dy) > 1) {
    // A farther click steps along the dominant axis — forgiving mouse play.
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 1 : 3;
    return dy > 0 ? 2 : 0;
  }
  return -1;
}
