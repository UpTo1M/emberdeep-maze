// Canvas rendering: torchlit maze with fog of war, a minimap that fills as you
// explore, big timer/steps HUD, and title / clear / game-over screens.
import { VIEW, LEVELS, COLORS } from './config.js';
import { SCREEN, sightRadius } from './state.js';

const BOARD = { x: 36, y: 96, w: 880, h: 560 };
const PANEL = { x: 940, y: 96, w: 304, h: 560 };

function cellSize(state) {
  return Math.min(BOARD.w / state.maze.cols, BOARD.h / state.maze.rows);
}
function boardOrigin(state) {
  const s = cellSize(state);
  return { x: BOARD.x + (BOARD.w - s * state.maze.cols) / 2, y: BOARD.y + (BOARD.h - s * state.maze.rows) / 2, s };
}

function drawMaze(ctx, state) {
  const { x: ox, y: oy, s } = boardOrigin(state);
  ctx.fillStyle = '#0d0819';
  ctx.fillRect(BOARD.x - 8, BOARD.y - 8, BOARD.w + 16, BOARD.h + 16);
  ctx.strokeStyle = COLORS.wallTop; ctx.lineWidth = 2;
  ctx.strokeRect(BOARD.x - 8, BOARD.y - 8, BOARD.w + 16, BOARD.h + 16);

  for (const cell of state.maze.cells) {
    const px = ox + cell.x * s; const py = oy + cell.y * s;
    const seen = state.explored.has(cell);
    const d = Math.hypot(cell.x - state.player.x, cell.y - state.player.y);
    const lit = d <= sightRadius(state) + 0.4;
    ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? COLORS.floor : COLORS.floorAlt;
    ctx.fillRect(px, py, s, s);
    if (!seen) {
      ctx.fillStyle = COLORS.fog;
      ctx.fillRect(px, py, s, s);
      continue;
    }
    if (!lit) { ctx.fillStyle = 'rgba(5,3,16,0.55)'; ctx.fillRect(px, py, s, s); }
    // carved rune dots on some floor tiles for temple texture
    if ((cell.x * 7 + cell.y * 13) % 9 === 0) {
      ctx.fillStyle = 'rgba(255,207,92,0.16)';
      ctx.beginPath(); ctx.arc(px + s / 2, py + s / 2, Math.max(1.5, s * 0.06), 0, Math.PI * 2); ctx.fill();
    }
    // walls as raised stone with a lit top edge and a shadowed base
    const t = Math.max(2, s * 0.18);
    ctx.fillStyle = '#241740';
    if (cell.walls.n) ctx.fillRect(px, py + t * 0.7, s, t * 0.5);
    if (cell.walls.s) ctx.fillRect(px, py + s - t * 1.2, s, t * 0.5);
    if (cell.walls.w) ctx.fillRect(px + t * 0.7, py, t * 0.5, s);
    if (cell.walls.e) ctx.fillRect(px + s - t * 1.2, py, t * 0.5, s);
    ctx.fillStyle = COLORS.wall;
    if (cell.walls.n) ctx.fillRect(px, py, s, t);
    if (cell.walls.s) ctx.fillRect(px, py + s - t, s, t);
    if (cell.walls.w) ctx.fillRect(px, py, t, s);
    if (cell.walls.e) ctx.fillRect(px + s - t, py, t, s);
    ctx.fillStyle = COLORS.wallTop;
    if (cell.walls.n) ctx.fillRect(px, py, s, Math.max(1, t * 0.45));
    if (cell.walls.w) ctx.fillRect(px, py, Math.max(1, t * 0.45), s);
    ctx.fillStyle = 'rgba(255,190,90,0.35)';
    if (cell.walls.n) ctx.fillRect(px, py, s, 1.5);
    if (cell.walls.w) ctx.fillRect(px, py, 1.5, s);
    drawItem(ctx, state, cell, px + s / 2, py + s / 2, s, lit);
  }

  // breadcrumb trail
  ctx.strokeStyle = 'rgba(63,224,197,0.5)'; ctx.lineWidth = Math.max(2, s * 0.12);
  ctx.beginPath();
  state.trail.forEach((p, i) => {
    const cx = ox + (p.x + 0.5) * s; const cy = oy + (p.y + 0.5) * s;
    if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
  });
  ctx.stroke();

  drawPlayer(ctx, state, ox + (state.player.x + 0.5) * s, oy + (state.player.y + 0.5) * s, s);

  // warm torch glow over the lit area
  const gx = ox + (state.player.x + 0.5) * s; const gy = oy + (state.player.y + 0.5) * s;
  const grad = ctx.createRadialGradient(gx, gy, s * 0.5, gx, gy, s * (sightRadius(state) + 1));
  grad.addColorStop(0, 'rgba(255,170,60,0.20)');
  grad.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(BOARD.x - 8, BOARD.y - 8, BOARD.w + 16, BOARD.h + 16);
}

function drawItem(ctx, state, cell, cx, cy, s, lit) {
  if (!cell.item) return;
  const pulse = 0.75 + 0.25 * Math.sin(state.elapsed * 4 + cell.x);
  if (cell.item === 'coin') {
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.2 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a86f00'; ctx.font = `bold ${Math.max(9, s * 0.3)}px Georgia`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('◉', cx, cy + 1);
  } else if (cell.item === 'torch') {
    ctx.fillStyle = '#7a4a1f'; ctx.fillRect(cx - 2, cy, 4, s * 0.3);
    ctx.fillStyle = COLORS.ember;
    ctx.beginPath(); ctx.arc(cx, cy - s * 0.08, s * 0.16 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(cx, cy - s * 0.1, s * 0.08 * pulse, 0, Math.PI * 2); ctx.fill();
  } else if (cell.item === 'key') {
    ctx.save();
    ctx.shadowColor = COLORS.ember; ctx.shadowBlur = 14;
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = Math.max(2, s * 0.09);
    ctx.beginPath(); ctx.arc(cx - s * 0.12, cy, s * 0.14 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + s * 0.3, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + s * 0.22, cy); ctx.lineTo(cx + s * 0.22, cy + s * 0.14); ctx.stroke();
    ctx.restore();
  } else if (cell.item === 'exit') {
    ctx.save();
    // beacon of light rising from the gate so it reads across the fog edge
    const beam = ctx.createLinearGradient(cx, cy - s * 2.2, cx, cy);
    beam.addColorStop(0, 'rgba(63,224,197,0)');
    beam.addColorStop(1, state.hasKey ? 'rgba(63,224,197,0.35)' : 'rgba(255,92,92,0.22)');
    ctx.fillStyle = beam;
    ctx.fillRect(cx - s * 0.2, cy - s * 2.2, s * 0.4, s * 2.2);
    ctx.shadowColor = state.hasKey ? COLORS.teal : '#ff5c5c'; ctx.shadowBlur = 18 * pulse;
    ctx.fillStyle = state.hasKey ? 'rgba(63,224,197,0.25)' : 'rgba(255,92,92,0.18)';
    ctx.fillRect(cx - s * 0.42, cy - s * 0.42, s * 0.84, s * 0.84);
    ctx.strokeStyle = state.hasKey ? COLORS.teal : '#ff5c5c'; ctx.lineWidth = 3;
    ctx.strokeRect(cx - s * 0.42, cy - s * 0.42, s * 0.84, s * 0.84);
    ctx.fillStyle = '#ffffff'; ctx.font = `bold ${Math.max(10, s * 0.34)}px Georgia`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.hasKey ? 'EXIT' : '🔒', cx, cy);
    ctx.restore();
  }
  if (!lit && cell.item !== 'exit') { ctx.fillStyle = 'rgba(5,3,16,0.35)'; ctx.beginPath(); ctx.arc(cx, cy, s * 0.3, 0, Math.PI * 2); ctx.fill(); }
}

function drawPlayer(ctx, state, cx, cy, s) {
  ctx.save();
  ctx.shadowColor = '#ffb84d'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.22, s * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath(); ctx.arc(cx, cy + s * 0.14, s * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4ead2';
  ctx.beginPath(); ctx.arc(cx, cy + s * 0.02, s * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawMinimap(ctx, state) {
  const mx = PANEL.x + 16; const my = PANEL.y + 150; const mw = PANEL.w - 32; const mh = 210;
  ctx.fillStyle = '#0d0819'; ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = COLORS.wallTop; ctx.lineWidth = 1.5; ctx.strokeRect(mx, my, mw, mh);
  const s = Math.min(mw / state.maze.cols, mh / state.maze.rows);
  const ox = mx + (mw - s * state.maze.cols) / 2; const oy = my + (mh - s * state.maze.rows) / 2;
  for (const cell of state.maze.cells) {
    if (!state.explored.has(cell)) continue;
    const px = ox + cell.x * s; const py = oy + cell.y * s;
    ctx.fillStyle = cell.item === 'exit' ? COLORS.teal : cell.item === 'key' ? COLORS.gold : '#4a3a6e';
    ctx.fillRect(px, py, Math.max(1.5, s - 0.5), Math.max(1.5, s - 0.5));
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ox + (state.player.x + 0.5) * s, oy + (state.player.y + 0.5) * s, Math.max(2.5, s * 0.4), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.ink; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('MAP — fills as you explore', mx, my - 10);
  const pct = Math.round((state.explored.size / state.maze.cells.length) * 100);
  ctx.font = '14px Georgia'; ctx.fillStyle = '#cbb8ff';
  ctx.fillText(`Explored ${pct}%`, mx, my + mh + 22);
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60); const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawHud(ctx, state) {
  ctx.fillStyle = '#0d0819'; ctx.fillRect(0, 0, VIEW.width, 84);
  ctx.fillStyle = COLORS.gold; ctx.font = 'bold 30px Georgia'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('🔥 EMBERDEEP', 36, 34);
  ctx.fillStyle = '#cbb8ff'; ctx.font = '16px Georgia';
  ctx.fillText(LEVELS[state.levelIndex].name, 36, 64);
  const urgent = state.timeLeft <= 20 && state.screen === SCREEN.PLAY;
  ctx.textAlign = 'center';
  ctx.fillStyle = urgent ? '#ff6b6b' : COLORS.ink; ctx.font = 'bold 40px Georgia';
  ctx.fillText(`⏱ ${fmtTime(Math.max(0, state.timeLeft))}`, 560, 34);
  ctx.fillStyle = '#cbb8ff'; ctx.font = '15px Georgia';
  ctx.fillText('TIME LEFT', 560, 64);
  ctx.fillStyle = COLORS.ink; ctx.font = 'bold 30px Georgia';
  ctx.fillText(`${state.steps}`, 720, 34);
  ctx.fillStyle = '#cbb8ff'; ctx.font = '15px Georgia'; ctx.fillText('STEPS', 720, 64);
  ctx.fillStyle = COLORS.gold; ctx.font = 'bold 30px Georgia';
  ctx.fillText(`${state.score}`, 880, 34);
  ctx.fillStyle = '#cbb8ff'; ctx.font = '15px Georgia'; ctx.fillText('SCORE', 880, 64);
  ctx.textAlign = 'right'; ctx.fillStyle = state.hasKey ? COLORS.gold : '#8d7bb5'; ctx.font = 'bold 22px Georgia';
  ctx.fillText(state.hasKey ? '🗝 KEY HELD' : '🗝 find the key', 1244, 34);
  ctx.fillStyle = '#cbb8ff'; ctx.font = '15px Georgia';
  ctx.fillText(`🪙 ${state.totalCoins} idols`, 1244, 64);
}

function drawPanel(ctx, state) {
  ctx.fillStyle = '#140d24'; ctx.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  ctx.strokeStyle = COLORS.wallTop; ctx.strokeRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  ctx.fillStyle = COLORS.ink; ctx.font = 'bold 20px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('QUEST', PANEL.x + 16, PANEL.y + 34);
  ctx.font = '16px Georgia'; ctx.fillStyle = state.hasKey ? '#9d9' : '#ffd98a';
  ctx.fillText(state.hasKey ? '✓ Ember key claimed' : '○ Find the ember key 🗝', PANEL.x + 16, PANEL.y + 66);
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('○ Reach the glowing EXIT gate', PANEL.x + 16, PANEL.y + 92);
  ctx.fillStyle = '#cbb8ff'; ctx.font = '14px Georgia';
  ctx.fillText('Torches widen your sight.', PANEL.x + 16, PANEL.y + 118);
  drawMinimap(ctx, state);
  ctx.fillStyle = COLORS.ink; ctx.font = 'bold 16px Georgia';
  ctx.fillText('CONTROLS', PANEL.x + 16, PANEL.y + 430);
  ctx.font = '14px Georgia'; ctx.fillStyle = '#cbb8ff';
  ctx.fillText('WASD / Arrows — move', PANEL.x + 16, PANEL.y + 456);
  ctx.fillText('Click a neighbour cell — step', PANEL.x + 16, PANEL.y + 478);
  ctx.fillText('H — hint wisp · P — pause · R — restart', PANEL.x + 16, PANEL.y + 500);
  if (state.elapsed < state.messageUntil) {
    ctx.fillStyle = '#241740'; ctx.fillRect(PANEL.x + 12, PANEL.y + 512, PANEL.w - 24, 38);
    ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 14px Georgia'; ctx.textAlign = 'center';
    wrapText(ctx, state.message, PANEL.x + PANEL.w / 2, PANEL.y + 532, PANEL.w - 36, 16);
  }
}

function wrapText(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = ''; let yy = y;
  for (const w of words) {
    if (ctx.measureText(`${line} ${w}`).width > maxW && line) { ctx.fillText(line, cx, yy); line = w; yy += lh; }
    else line = line ? `${line} ${w}` : w;
  }
  ctx.fillText(line, cx, yy);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(5,3,14,0.82)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent; ctx.font = 'bold 64px Georgia';
  ctx.fillText(title, VIEW.width / 2, 220);
  ctx.fillStyle = COLORS.ink; ctx.font = '22px Georgia';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 290 + i * 36));
}

export function render(ctx, state) {
  ctx.fillStyle = '#07050d'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawHud(ctx, state);
  drawMaze(ctx, state);
  drawPanel(ctx, state);
  if (state.screen === SCREEN.TITLE) {
    overlay(ctx, '🔥 EMBERDEEP', [
      'A torchlit maze beneath a sunken temple.',
      'Find the ember key 🗝, gather gold idols, light torches,',
      'and escape through the glowing EXIT gate before time runs out.',
      'Three depths. Fog hides the rest — your map fills as you walk.',
      '', 'WASD / Arrows / Click to move · H hint · P pause · R restart',
      '', 'Press ENTER or click START',
    ], COLORS.gold);
    ctx.fillStyle = COLORS.ember; ctx.fillRect(VIEW.width / 2 - 110, 560, 220, 54);
    ctx.fillStyle = '#1a0d00'; ctx.font = 'bold 26px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('▶ START', VIEW.width / 2, 588);
  } else if (state.screen === SCREEN.PAUSED) {
    overlay(ctx, 'PAUSED', ['Press P or ENTER to keep exploring.', 'R restarts this depth.'], COLORS.teal);
  } else if (state.screen === SCREEN.CLEAR) {
    overlay(ctx, 'DEPTH CLEARED!', [
      `${LEVELS[state.levelIndex].name} escaped in ${fmtTime(state.finishedAt)} · ${state.steps} steps`,
      `Score ${state.score} · Idols ${state.totalCoins}`,
      '', 'Press ENTER for the next depth',
    ], COLORS.teal);
  } else if (state.screen === SCREEN.VICTORY) {
    overlay(ctx, '🏆 TEMPLE MASTERED!', [
      `You escaped all three depths of Emberdeep.`,
      `Final score ${state.score} · Total steps ${state.totalSteps} · Idols ${state.totalCoins}`,
      '', 'Press ENTER to play again with a new temple',
    ], COLORS.gold);
  } else if (state.screen === SCREEN.OVER) {
    overlay(ctx, 'THE DARK WINS…', [
      `Time ran out in ${LEVELS[state.levelIndex].name}.`,
      `Score ${state.score} · Steps ${state.steps} · Idols ${state.totalCoins}`,
      '', 'Press ENTER to retry this depth',
    ], '#ff6b6b');
  }
}

export { BOARD, boardOrigin, cellSize };
