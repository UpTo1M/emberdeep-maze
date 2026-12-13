// Canvas rendering: torchlit maze with fog of war, a minimap that fills as you
// explore, big timer/steps HUD, and title / clear / game-over screens.
import { VIEW, LEVELS, COLORS, SCORE } from './config.js';
import { SCREEN, sightRadius, objective, comboMultiplier } from './state.js';
import { findPath, DIRS } from './maze.js';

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
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 3;
  ctx.strokeRect(BOARD.x - 8, BOARD.y - 8, BOARD.w + 16, BOARD.h + 16);
  ctx.strokeStyle = COLORS.wallTop; ctx.lineWidth = 1.5;
  ctx.strokeRect(BOARD.x - 13, BOARD.y - 13, BOARD.w + 26, BOARD.h + 26);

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
      // faint dust motes in the dark so unexplored ground reads as fog, not void
      if ((cell.x * 31 + cell.y * 17) % 5 === 0) {
        ctx.fillStyle = 'rgba(160,130,220,0.20)';
        ctx.beginPath();
        ctx.arc(px + s * (0.3 + ((cell.x * 7) % 4) * 0.12), py + s * (0.35 + ((cell.y * 5) % 3) * 0.15), Math.max(1, s * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
      continue;
    }
    if (!lit) { ctx.fillStyle = 'rgba(5,3,16,0.42)'; ctx.fillRect(px, py, s, s); }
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
    if (cell.walls.n) ctx.fillRect(px, py, s, Math.max(1.5, t * 0.55));
    if (cell.walls.w) ctx.fillRect(px, py, Math.max(1.5, t * 0.55), s);
    ctx.fillStyle = lit ? 'rgba(255,205,110,0.65)' : 'rgba(255,190,90,0.30)';
    if (cell.walls.n) ctx.fillRect(px, py, s, 2);
    if (cell.walls.w) ctx.fillRect(px, py, 2, s);
    // corner studs where two walls meet, so junctions read at a glance
    ctx.fillStyle = 'rgba(255,217,77,0.5)';
    if (cell.walls.n && cell.walls.w) ctx.fillRect(px, py, 3, 3);
    if (cell.walls.n && cell.walls.e) ctx.fillRect(px + s - 3, py, 3, 3);
    if (cell.walls.s && cell.walls.w) ctx.fillRect(px, py + s - 3, 3, 3);
    if (cell.walls.s && cell.walls.e) ctx.fillRect(px + s - 3, py + s - 3, 3, 3);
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
  drawQuestArrow(ctx, state, ox, oy, s);
  drawPopups(ctx, state, ox, oy, s);

  // ring marking the edge of torchlight, so the lit radius is unmistakable
  ctx.save();
  ctx.strokeStyle = 'rgba(255,180,80,0.35)'; ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(ox + (state.player.x + 0.5) * s, oy + (state.player.y + 0.5) * s, s * (sightRadius(state) + 0.4), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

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
  // soft shadow so the explorer lifts off the floor tiles
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.3, s * 0.24, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = '#ffb84d'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.22, s * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath(); ctx.arc(cx, cy + s * 0.14, s * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4ead2';
  ctx.beginPath(); ctx.arc(cx, cy + s * 0.02, s * 0.12, 0, Math.PI * 2); ctx.fill();
  // hood point toward the last step, so facing reads instantly
  const dir = DIRS[state.facing] || DIRS[1];
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(cx + dir.dx * s * 0.34, cy + dir.dy * s * 0.34);
  ctx.lineTo(cx - dir.dy * s * 0.13 + dir.dx * s * 0.1, cy + dir.dx * s * 0.13 + dir.dy * s * 0.1);
  ctx.lineTo(cx + dir.dy * s * 0.13 + dir.dx * s * 0.1, cy - dir.dx * s * 0.13 + dir.dy * s * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** Small arrow orbiting the explorer, pointing at the current objective. */
function drawQuestArrow(ctx, state, ox, oy, s) {
  if (state.screen !== SCREEN.PLAY) return;
  const target = objective(state);
  if (!target) return;
  const cx = ox + (state.player.x + 0.5) * s; const cy = oy + (state.player.y + 0.5) * s;
  const ang = Math.atan2(target.y - state.player.y, target.x - state.player.x);
  const bob = Math.sin(state.elapsed * 3) * s * 0.05;
  const ax = cx + Math.cos(ang) * s * 0.62; const ay = cy + Math.sin(ang) * s * 0.62 + bob;
  ctx.save();
  ctx.translate(ax, ay); ctx.rotate(ang);
  ctx.shadowColor = state.hasKey ? COLORS.teal : COLORS.gold; ctx.shadowBlur = 10;
  ctx.fillStyle = state.hasKey ? COLORS.teal : COLORS.gold;
  ctx.beginPath();
  ctx.moveTo(s * 0.2, 0); ctx.lineTo(-s * 0.12, -s * 0.13); ctx.lineTo(-s * 0.12, s * 0.13);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** Rising score popups (+50, ×3 COMBO, KEY!) that fade as they float up. */
function drawPopups(ctx, state, ox, oy, s) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const p of state.popups) {
    const age = state.elapsed - p.at;
    if (age < 0 || age > p.life) continue;
    const f = age / p.life;
    const px = ox + (p.x + 0.5) * s;
    const py = oy + (p.y + 0.5) * s - f * s * 1.1;
    ctx.globalAlpha = 1 - f * f;
    ctx.font = `bold ${Math.max(15, s * 0.42)}px Georgia`;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,5,20,0.85)';
    ctx.strokeText(p.text, px, py);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, px, py);
  }
  ctx.restore();
}

function drawMinimap(ctx, state) {
  const mx = PANEL.x + 16; const my = PANEL.y + 196; const mw = PANEL.w - 32; const mh = 178;
  ctx.fillStyle = '#0d0819'; ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2; ctx.strokeRect(mx, my, mw, mh);
  const s = Math.min(mw / state.maze.cols, mh / state.maze.rows);
  const ox = mx + (mw - s * state.maze.cols) / 2; const oy = my + (mh - s * state.maze.rows) / 2;
  for (const cell of state.maze.cells) {
    const px = ox + cell.x * s; const py = oy + cell.y * s;
    if (!state.explored.has(cell)) {
      // unexplored ground stays a faint dotted grid — the fill-in is obvious
      ctx.fillStyle = 'rgba(120,95,180,0.16)';
      ctx.fillRect(px + s * 0.3, py + s * 0.3, Math.max(1, s * 0.4), Math.max(1, s * 0.4));
      continue;
    }
    // explored cells glow warm near the explorer and cool with distance
    const d = Math.hypot(cell.x - state.player.x, cell.y - state.player.y);
    const warm = Math.max(0, 1 - d / 14);
    ctx.fillStyle = cell.item === 'exit' ? COLORS.teal
      : cell.item === 'key' ? COLORS.gold
        : `rgb(${Math.round(92 + warm * 130)},${Math.round(70 + warm * 92)},${Math.round(140 - warm * 60)})`;
    ctx.fillRect(px, py, Math.max(1.5, s - 0.5), Math.max(1.5, s - 0.5));
  }
  // footprint trail: every step you have taken, drawn on the map
  ctx.save();
  ctx.strokeStyle = 'rgba(63,224,197,0.9)'; ctx.lineWidth = Math.max(1.5, s * 0.22);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  state.trail.forEach((p, i) => {
    const cx = ox + (p.x + 0.5) * s; const cy = oy + (p.y + 0.5) * s;
    if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
  });
  ctx.stroke();
  ctx.restore();
  // explorer marker with a pulsing ring
  const px = ox + (state.player.x + 0.5) * s; const py = oy + (state.player.y + 0.5) * s;
  const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 4);
  ctx.strokeStyle = `rgba(255,255,255,${0.35 + pulse * 0.4})`; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(px, py, Math.max(4, s * (0.55 + pulse * 0.25)), 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px, py, Math.max(2.5, s * 0.38), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.ink; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('MAP — fills as you explore', mx, my - 10);
  const pct = Math.round((state.explored.size / state.maze.cells.length) * 100);
  ctx.font = 'bold 14px Georgia'; ctx.fillStyle = '#e8dcff';
  ctx.fillText(`Explored ${pct}%`, mx, my + mh + 24);
  // explored progress bar
  const bx = mx + 108; const bw = mw - 108;
  ctx.fillStyle = '#241740'; ctx.fillRect(bx, my + mh + 14, bw, 10);
  ctx.fillStyle = COLORS.teal; ctx.fillRect(bx, my + mh + 14, (bw * pct) / 100, 10);
  ctx.strokeStyle = COLORS.wallTop; ctx.lineWidth = 1; ctx.strokeRect(bx, my + mh + 14, bw, 10);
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
  // depth pips: cleared depths burn gold, the current one pulses
  for (let i = 0; i < LEVELS.length; i += 1) {
    const cx = 318 + i * 26; const cy = 30;
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    if (i < state.levelIndex) { ctx.fillStyle = COLORS.gold; ctx.fill(); }
    else if (i === state.levelIndex) {
      ctx.fillStyle = COLORS.ember; ctx.fill();
      ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 2; ctx.stroke();
    } else { ctx.strokeStyle = '#57407e'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  ctx.fillStyle = '#cbb8ff'; ctx.font = '13px Georgia'; ctx.textAlign = 'left';
  ctx.fillText(`DEPTH ${state.levelIndex + 1} OF ${LEVELS.length}`, 310, 58);
  // big timer in a pill with a draining progress bar underneath
  const urgent = state.timeLeft <= 20 && state.screen === SCREEN.PLAY;
  const pulse = urgent ? 0.65 + 0.35 * Math.sin(state.elapsed * 8) : 1;
  const tx = 500; const tw = 220;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = urgent ? '#3d0f14' : '#1c1332';
  roundRect(ctx, tx, 6, tw, 52, 14); ctx.fill();
  ctx.strokeStyle = urgent ? '#ff6b6b' : COLORS.gold; ctx.lineWidth = 2.5;
  roundRect(ctx, tx, 6, tw, 52, 14); ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = urgent ? '#ff6b6b' : COLORS.ink; ctx.font = 'bold 42px Georgia';
  ctx.fillText(`⏱ ${fmtTime(Math.max(0, state.timeLeft))}`, tx + tw / 2, 33);
  const frac = Math.max(0, Math.min(1, state.timeLeft / LEVELS[state.levelIndex].time));
  ctx.fillStyle = '#241740'; ctx.fillRect(tx, 64, tw, 8);
  ctx.fillStyle = urgent ? '#ff6b6b' : frac < 0.4 ? COLORS.ember : COLORS.teal;
  ctx.fillRect(tx, 64, tw * frac, 8);
  ctx.fillStyle = '#cbb8ff'; ctx.font = '12px Georgia';
  ctx.fillText('TIME LEFT', tx + tw / 2, 80);
  ctx.fillStyle = COLORS.ink; ctx.font = 'bold 32px Georgia';
  ctx.fillText(`${state.steps}`, 790, 34);
  ctx.fillStyle = '#cbb8ff'; ctx.font = '15px Georgia'; ctx.fillText('STEPS', 790, 64);
  ctx.fillStyle = COLORS.gold; ctx.font = 'bold 32px Georgia';
  ctx.fillText(`${state.score}`, 930, 34);
  ctx.fillStyle = '#cbb8ff'; ctx.font = '15px Georgia'; ctx.fillText('SCORE', 930, 64);
  // live combo badge under the score while a chain is burning
  const mult = comboMultiplier(state);
  if (mult > 1) {
    ctx.fillStyle = '#3d1e05'; roundRect(ctx, 872, 58, 116, 22, 11); ctx.fill();
    ctx.strokeStyle = COLORS.ember; ctx.lineWidth = 1.5; roundRect(ctx, 872, 58, 116, 22, 11); ctx.stroke();
    ctx.fillStyle = '#ffb84d'; ctx.font = 'bold 15px Georgia';
    ctx.fillText(`🔥 COMBO ×${mult}`, 930, 70);
  }
  ctx.textAlign = 'right'; ctx.fillStyle = state.hasKey ? COLORS.gold : '#a68fd6'; ctx.font = 'bold 22px Georgia';
  ctx.fillText(state.hasKey ? '🗝 KEY HELD' : '🗝 find the key', 1244, 34);
  ctx.fillStyle = '#cbb8ff'; ctx.font = '15px Georgia';
  ctx.fillText(`🪙 ${state.totalCoins} idols`, 1244, 64);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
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
  // live distance to the objective, counted along the real maze path
  const target = objective(state);
  const path = target ? findPath(state.maze, state.maze.at(state.player.x, state.player.y), target) : [];
  ctx.fillStyle = state.hasKey ? COLORS.teal : COLORS.gold; ctx.font = 'bold 15px Georgia';
  ctx.fillText(`➤ ${state.hasKey ? 'Gate' : 'Key'}: ${Math.max(0, path.length - 1)} steps away`, PANEL.x + 16, PANEL.y + 118);
  // combo chain meter: grab idols fast to keep the multiplier burning
  const mult = comboMultiplier(state);
  const comboFrac = mult > 1 ? Math.max(0, (state.comboUntil - state.elapsed) / SCORE.comboWindow) : 0;
  ctx.font = 'bold 16px Georgia';
  ctx.fillStyle = mult > 1 ? '#ffb84d' : '#8d7bb5';
  ctx.fillText(mult > 1 ? `🔥 COMBO ×${mult} — keep grabbing idols!` : '○ Combo: grab idols fast for ×2…×5', PANEL.x + 16, PANEL.y + 146);
  ctx.fillStyle = '#241740'; ctx.fillRect(PANEL.x + 16, PANEL.y + 156, PANEL.w - 32, 9);
  if (mult > 1) { ctx.fillStyle = COLORS.ember; ctx.fillRect(PANEL.x + 16, PANEL.y + 156, (PANEL.w - 32) * comboFrac, 9); }
  ctx.strokeStyle = COLORS.wallTop; ctx.lineWidth = 1; ctx.strokeRect(PANEL.x + 16, PANEL.y + 156, PANEL.w - 32, 9);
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

function overlay(ctx, title, lines, accent, decorate) {
  ctx.fillStyle = 'rgba(5,3,14,0.82)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (decorate) decorate(ctx);
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = accent; ctx.shadowBlur = 24;
  ctx.fillStyle = accent; ctx.font = 'bold 64px Georgia';
  ctx.fillText(title, VIEW.width / 2, 220);
  ctx.restore();
  ctx.fillStyle = COLORS.ink; ctx.font = '22px Georgia';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 290 + i * 36));
}

/** Falling confetti for clear/victory screens (phase from the wall clock). */
function drawConfetti(ctx) {
  const t = Date.now() / 1000;
  const palette = [COLORS.gold, COLORS.teal, COLORS.ember, '#cbb8ff', '#ff8fb2'];
  ctx.save();
  for (let i = 0; i < 110; i += 1) {
    const speed = 55 + (i % 5) * 22;
    const x = ((i * 137.5 + Math.sin(t * 1.3 + i) * 24) % (VIEW.width + 40)) - 20;
    const y = ((i * 89 + t * speed) % (VIEW.height + 40)) - 20;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(t * (1 + (i % 3) * 0.7) + i);
    ctx.globalAlpha = 0.55 + (i % 4) * 0.12;
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  ctx.restore();
}

/** Rising embers behind the title screen. */
function drawEmbers(ctx) {
  const t = Date.now() / 1000;
  ctx.save();
  for (let i = 0; i < 46; i += 1) {
    const speed = 26 + (i % 4) * 14;
    const x = ((i * 173.3 + Math.sin(t * 0.9 + i * 2.1) * 30) % (VIEW.width + 20)) - 10;
    const y = VIEW.height - ((i * 97 + t * speed) % (VIEW.height + 30));
    ctx.globalAlpha = 0.35 + (i % 3) * 0.2;
    ctx.fillStyle = i % 3 === 0 ? COLORS.gold : COLORS.ember;
    ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** Three-star rating row: earned stars burn gold, the rest stay dim. */
function drawStars(ctx, state, cy) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 58px Georgia';
  for (let i = 0; i < 3; i += 1) {
    const cx = VIEW.width / 2 + (i - 1) * 84;
    const earned = i < state.stars;
    ctx.shadowColor = earned ? COLORS.gold : 'transparent';
    ctx.shadowBlur = earned ? 22 : 0;
    ctx.fillStyle = earned ? COLORS.gold : 'rgba(140,120,180,0.35)';
    ctx.fillText('★', cx, cy);
  }
  ctx.restore();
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
      'Grab idols fast to build a 🔥 combo up to ×5!',
      '', 'WASD / Arrows / Click to move · H hint · P pause · R restart',
      '', 'Press ENTER or click START',
    ], COLORS.gold, drawEmbers);
    ctx.fillStyle = COLORS.ember; ctx.fillRect(VIEW.width / 2 - 110, 608, 220, 54);
    ctx.fillStyle = '#1a0d00'; ctx.font = 'bold 26px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('▶ START', VIEW.width / 2, 636);
  } else if (state.screen === SCREEN.PAUSED) {
    overlay(ctx, 'PAUSED', ['Press P or ENTER to keep exploring.', 'R restarts this depth.'], COLORS.teal);
  } else if (state.screen === SCREEN.CLEAR) {
    overlay(ctx, '🎉 DEPTH CLEARED!', [
      `${LEVELS[state.levelIndex].name} escaped in ${fmtTime(state.finishedAt)} · ${state.steps} steps`,
      `Clear bonus +${state.clearBonus} (time bonus +${state.timeBonus}) · Best combo ×${Math.max(1, state.bestCombo)}`,
      `Score ${state.score} · Idols ${state.totalCoins}`,
      '', '', 'Press ENTER for the next depth',
    ], COLORS.teal, drawConfetti);
    drawStars(ctx, state, 425);
  } else if (state.screen === SCREEN.VICTORY) {
    overlay(ctx, '🏆 TEMPLE MASTERED!', [
      `You escaped all three depths of Emberdeep.`,
      `Final score ${state.score} · Total steps ${state.totalSteps} · Idols ${state.totalCoins}`,
      `Best combo ×${Math.max(1, state.bestCombo)} · Final clear bonus +${state.clearBonus}`,
      '', '', 'Press ENTER to play again with a new temple',
    ], COLORS.gold, drawConfetti);
    drawStars(ctx, state, 425);
  } else if (state.screen === SCREEN.OVER) {
    overlay(ctx, 'THE DARK WINS…', [
      `Time ran out in ${LEVELS[state.levelIndex].name}.`,
      `Score ${state.score} · Steps ${state.steps} · Idols ${state.totalCoins}`,
      '', 'Press ENTER to retry this depth',
    ], '#ff6b6b');
  }
}

export { BOARD, boardOrigin, cellSize };
