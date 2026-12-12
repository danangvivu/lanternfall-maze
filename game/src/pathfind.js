// A* over the tile grid: mouse clicks walk the lantern-keeper there,
// sentries hunt with it, and the compass pulse traces the way out.

import { isWall, openNeighbours, tileKey } from './maze.js';

export function findPath(maze, sx, sy, tx, ty) {
  if (isWall(maze, tx, ty)) return [];
  const open = [{ x: sx, y: sy, g: 0, f: Math.abs(tx - sx) + Math.abs(ty - sy) }];
  const cameFrom = new Map();
  const gScore = new Map([[tileKey(sx, sy), 0]]);
  const closed = new Set();
  while (open.length) {
    let bestIndex = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bestIndex].f) bestIndex = i;
    const cur = open.splice(bestIndex, 1)[0];
    const curKey = tileKey(cur.x, cur.y);
    if (cur.x === tx && cur.y === ty) {
      const path = [[cur.x, cur.y]];
      let k = curKey;
      while (cameFrom.has(k)) {
        const [px, py] = cameFrom.get(k);
        path.push([px, py]);
        k = tileKey(px, py);
      }
      return path.reverse();
    }
    if (closed.has(curKey)) continue;
    closed.add(curKey);
    for (const [nx, ny] of openNeighbours(maze, cur.x, cur.y)) {
      const g = cur.g + 1;
      const k = tileKey(nx, ny);
      if (g < (gScore.get(k) ?? Infinity)) {
        gScore.set(k, g);
        cameFrom.set(k, [cur.x, cur.y]);
        open.push({ x: nx, y: ny, g, f: g + Math.abs(tx - nx) + Math.abs(ty - ny) });
      }
    }
  }
  return [];
}

export function hasLineOfSight(maze, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
  if (steps === 0) return true;
  for (let i = 1; i < steps; i++) {
    const x = Math.floor(x0 + ((x1 - x0) * i) / steps);
    const y = Math.floor(y0 + ((y1 - y0) * i) / steps);
    if (isWall(maze, x, y)) return false;
  }
  return true;
}
