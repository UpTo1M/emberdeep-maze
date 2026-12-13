// Procedural temple maze: recursive-backtracker carving, a few braided loops,
// BFS distances for placing the exit, the ember key, coins and torches far apart.
import { makeRng, rngInt, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

function newCell(x, y) {
  return { x, y, walls: { n: true, e: true, s: true, w: true }, seen: false, dist: -1, item: null };
}

export function generateMaze(level, seed) {
  const rng = makeRng(seed * 7919 + level.cols * 131 + level.rows * 17);
  const cells = [];
  for (let y = 0; y < level.rows; y += 1) {
    for (let x = 0; x < level.cols; x += 1) cells.push(newCell(x, y));
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= level.cols || y >= level.rows ? null : cells[y * level.cols + x]);

  // Carve a perfect maze with an explicit stack.
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => { const n = at(cur.x + d.dx, cur.y + d.dy); return n && !n.seen; });
    if (options.length === 0) { stack.pop(); continue; }
    const dir = options[rngInt(rng, options.length)];
    const next = at(cur.x + dir.dx, cur.y + dir.dy);
    cur.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.seen = true;
    stack.push(next);
  }

  // Braid: knock down a few extra walls so loops reward exploration.
  for (let i = 0; i < level.braids; i += 1) {
    const cell = cells[rngInt(rng, cells.length)];
    const closed = DIRS.filter((d) => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    if (closed.length === 0) continue;
    const dir = closed[rngInt(rng, closed.length)];
    cell.walls[dir.wall] = false;
    at(cell.x + dir.dx, cell.y + dir.dy).walls[dir.opposite] = false;
  }

  // BFS distances from the entrance drive every placement below.
  const start = at(0, 0);
  start.dist = 0;
  const queue = [start];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const dir of DIRS) {
      if (cur.walls[dir.wall]) continue;
      const n = at(cur.x + dir.dx, cur.y + dir.dy);
      if (n && n.dist === -1) { n.dist = cur.dist + 1; queue.push(n); }
    }
  }

  const byDist = [...cells].sort((a, b) => b.dist - a.dist);
  const exit = byDist[0];
  exit.item = 'exit';
  // The ember key hides in a far dead end, off the direct exit route.
  const deadEnds = byDist.filter((c) => c !== exit && c !== start
    && Object.values(c.walls).filter(Boolean).length === 3);
  const keyCell = deadEnds[Math.min(2, deadEnds.length - 1)] || byDist[Math.floor(byDist.length / 3)];
  keyCell.item = 'key';

  const free = shuffle(rng, cells.filter((c) => !c.item && c !== start && c.dist > 3));
  let placed = 0;
  for (const cell of free) {
    if (placed < level.coins) { cell.item = 'coin'; placed += 1; }
    else if (placed < level.coins + level.torches) { cell.item = 'torch'; placed += 1; }
    else break;
  }

  return { cells, cols: level.cols, rows: level.rows, start, exit, keyCell, at };
}

/** Shortest path (list of cells) from `from` to `to`, for the hint wisp and screenshot autopilot. */
export function findPath(maze, from, to) {
  const prev = new Map();
  const queue = [from];
  prev.set(from, null);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur === to) break;
    for (const dir of DIRS) {
      if (cur.walls[dir.wall]) continue;
      const n = maze.at(cur.x + dir.dx, cur.y + dir.dy);
      if (n && !prev.has(n)) { prev.set(n, cur); queue.push(n); }
    }
  }
  if (!prev.has(to)) return [];
  const path = [];
  let cur = to;
  while (cur) { path.push(cur); cur = prev.get(cur); }
  return path.reverse();
}
