// Maze generation: recursive backtracker for the skeleton, braiding for loops,
// BFS for distances, dead ends, the solution path and the flood's arrival clock.

import { mulberry32, shuffled } from './rng.js';

export const DIRS = [
  { dx: 1, dy: 0, name: 'east' }, { dx: -1, dy: 0, name: 'west' },
  { dx: 0, dy: 1, name: 'south' }, { dx: 0, dy: -1, name: 'north' },
];

export function tileKey(x, y) { return x + ',' + y; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function isWall(maze, x, y) { return !inBounds(maze, x, y) || maze.walls[y][x] === 1; }

export function generateMaze(cols, rows, seed, braid) {
  const rng = mulberry32(seed);
  // Cells live on odd coordinates; walls fill everything else first.
  const walls = Array.from({ length: rows }, () => Array(cols).fill(1));
  const cellCols = Math.floor((cols - 1) / 2);
  const cellRows = Math.floor((rows - 1) / 2);
  const visited = Array.from({ length: cellRows }, () => Array(cellCols).fill(false));
  const stack = [[0, 0]];
  visited[0][0] = true;
  walls[1][1] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cx + d.dx, ny = cy + d.dy;
      if (nx >= 0 && ny >= 0 && nx < cellCols && ny < cellRows && !visited[ny][nx]) {
        options.push([nx, ny, d]);
      }
    }
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, d] = options[Math.floor(rng() * options.length)];
    visited[ny][nx] = true;
    walls[cy * 2 + 1 + d.dy][cx * 2 + 1 + d.dx] = 0;
    walls[ny * 2 + 1][nx * 2 + 1] = 0;
    stack.push([nx, ny]);
  }
  // Braid: knock through some dead-end walls so wrong turns can loop back
  // instead of always ending in a full backtrack — at a flood-time price.
  const deadEnds = findDeadEnds({ cols, rows, walls });
  for (const [x, y] of shuffled(rng, deadEnds)) {
    if (rng() > braid) continue;
    const candidates = DIRS.filter((d) => {
      const wx = x + d.dx, wy = y + d.dy, bx = x + d.dx * 2, by = y + d.dy * 2;
      return inBounds({ cols, rows }, bx, by) && walls[wy][wx] === 1 && walls[by][bx] === 0;
    });
    if (candidates.length) {
      const d = candidates[Math.floor(rng() * candidates.length)];
      walls[y + d.dy][x + d.dx] = 0;
    }
  }
  return { cols, rows, walls, rng };
}

export function openNeighbours(maze, x, y) {
  const out = [];
  for (const d of DIRS) {
    const nx = x + d.dx, ny = y + d.dy;
    if (!isWall(maze, nx, ny)) out.push([nx, ny]);
  }
  return out;
}

export function bfsDistances(maze, sx, sy) {
  const dist = Array.from({ length: maze.rows }, () => Array(maze.cols).fill(-1));
  const queue = [[sx, sy]];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [nx, ny] of openNeighbours(maze, x, y)) {
      if (dist[ny][nx] === -1) { dist[ny][nx] = dist[y][x] + 1; queue.push([nx, ny]); }
    }
  }
  return dist;
}

export function bfsPath(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [[sx, sy]];
  const prev = new Map([[tileKey(sx, sy), null]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [nx, ny] of openNeighbours(maze, x, y)) {
      const k = tileKey(nx, ny);
      if (prev.has(k)) continue;
      prev.set(k, [x, y]);
      if (nx === tx && ny === ty) {
        const path = [[nx, ny]];
        let cur = [x, y];
        while (cur) { path.push(cur); cur = prev.get(tileKey(cur[0], cur[1])); }
        return path.reverse();
      }
      queue.push([nx, ny]);
    }
  }
  return [];
}

export function findDeadEnds(maze) {
  const ends = [];
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      if (maze.walls[y][x] === 0 && openNeighbours(maze, x, y).length === 1) ends.push([x, y]);
    }
  }
  return ends;
}

export function farthestTile(maze, dist, avoid) {
  let best = null, bestDist = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (dist[y][x] > bestDist && !avoid.has(tileKey(x, y))) {
        bestDist = dist[y][x]; best = [x, y];
      }
    }
  }
  return best;
}
