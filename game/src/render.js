// Drawing the drowned maze: stone walls with lit tops, animated flood water,
// a lantern radius that reveals, explored corridors that stay dimly mapped.

import { BOARD, FLOOR_TINTS, PALETTE } from './config.js';
import { isWall, tileKey } from './maze.js';

export function boardGeometry(spec) {
  const tile = Math.floor(Math.min(BOARD.w / spec.cols, BOARD.h / spec.rows));
  const w = tile * spec.cols, h = tile * spec.rows;
  return { tile, x: BOARD.x + (BOARD.w - w) / 2, y: BOARD.y + (BOARD.h - h) / 2, w, h };
}

export function tileToPx(geo, x, y) {
  return [geo.x + x * geo.tile, geo.y + y * geo.tile, geo.tile];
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

export function drawBoard(ctx, game) {
  const geo = boardGeometry(game.spec);
  const [wallTop, wallFace, floorTone] = FLOOR_TINTS[game.spec.hue];
  const shakeX = game.shake ? (Math.random() - 0.5) * game.shake * 22 : 0;
  const shakeY = game.shake ? (Math.random() - 0.5) * game.shake * 22 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Board plinth.
  ctx.fillStyle = '#0d1526';
  roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  const lantern = game.lanternRadius();
  const px = game.player.x, py = game.player.y;

  for (let y = 0; y < game.spec.rows; y++) {
    for (let x = 0; x < game.spec.cols; x++) {
      const [tx, ty, tile] = tileToPx(geo, x, y);
      const explored = game.explored.has(tileKey(x, y));
      const dist = Math.hypot(x + 0.5 - px, y + 0.5 - py);
      const lit = Math.max(0, 1 - dist / lantern);
      if (!explored && lit <= 0.02) {
        ctx.fillStyle = '#05080f';
        ctx.fillRect(tx, ty, tile + 1, tile + 1);
        continue;
      }
      if (isWall(game.maze, x, y)) {
        drawWall(ctx, game, x, y, tx, ty, tile, wallTop, wallFace, lit, explored);
      } else {
        drawFloor(ctx, game, x, y, tx, ty, tile, floorTone, lit, explored);
      }
    }
  }

  drawCompassPath(ctx, game, geo);
  drawClickPath(ctx, game, geo);
  drawExitGate(ctx, game, geo);
  drawPickups(ctx, game, geo);
  drawChalkMark(ctx, game, geo);
  for (const sentry of game.sentries) drawSentry(ctx, game, geo, sentry);
  drawPlayer(ctx, game, geo);
  game.particles.draw(ctx, (x, y) => tileToPx(geo, x, y));
  drawLanternGlow(ctx, game, geo);
  ctx.restore();
  return geo;
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * factor);
  const g = Math.min(255, ((n >> 8) & 255) * factor);
  const b = Math.min(255, (n & 255) * factor);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function drawWall(ctx, game, x, y, tx, ty, tile, wallTop, wallFace, lit, explored) {
  const base = explored ? 0.78 : 0.30;
  const light = base + lit * 0.95;
  const openBelow = !isWall(game.maze, x, y + 1);
  ctx.fillStyle = shade(wallFace, light * 0.72);
  ctx.fillRect(tx, ty, tile + 1, tile + 1);
  const capH = tile * (openBelow ? 0.78 : 0.92);
  ctx.fillStyle = shade(wallTop, light);
  roundRect(ctx, tx + 1.5, ty + 1.5, tile - 3, capH - 2, Math.min(6, tile * 0.16));
  ctx.fill();
  ctx.fillStyle = shade('#ffffff', 0.10 + lit * 0.14);
  ctx.fillRect(tx + 3, ty + 3, tile - 6, Math.max(2, tile * 0.07));
  // Brick seams, deterministic per tile so the stonework never flickers.
  ctx.strokeStyle = `rgba(5,8,15,${0.18 + lit * 0.2})`;
  ctx.lineWidth = 1;
  const seam = ((x * 31 + y * 17) % 3) / 3;
  ctx.beginPath();
  ctx.moveTo(tx + tile * (0.25 + seam * 0.5), ty + 2);
  ctx.lineTo(tx + tile * (0.25 + seam * 0.5), ty + capH - 3);
  ctx.stroke();
  if (game.isFlooded(x, y + 1) && openBelow) {
    ctx.fillStyle = 'rgba(46,159,216,0.35)';
    ctx.fillRect(tx, ty + tile * 0.8, tile + 1, tile * 0.2);
  }
}

function drawFloor(ctx, game, x, y, tx, ty, tile, floorTone, lit, explored) {
  const checker = (x + y) % 2 === 0;
  const base = explored ? 0.92 : 0.35;
  ctx.fillStyle = shade(floorTone, (base + lit * 0.9) * (checker ? 1.12 : 0.92));
  ctx.fillRect(tx, ty, tile + 1, tile + 1);
  // Flagstone cracks on a few tiles.
  if ((x * 13 + y * 29) % 7 === 0) {
    ctx.strokeStyle = `rgba(0,0,0,${0.15 + lit * 0.2})`;
    ctx.beginPath();
    ctx.moveTo(tx + tile * 0.2, ty + tile * 0.75);
    ctx.lineTo(tx + tile * 0.5, ty + tile * 0.45);
    ctx.lineTo(tx + tile * 0.78, ty + tile * 0.62);
    ctx.stroke();
  }
  ctx.strokeStyle = `rgba(255,236,190,${0.10 + lit * 0.22})`;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(tx + 1, ty + 1, tile - 2, tile - 2);
  if (game.isFlooded(x, y)) drawFloodTile(ctx, game, x, y, tx, ty, tile, lit);
  else {
    const arrival = game.floodArrival(x, y) - game.floorTime;
    if (arrival < 6 && arrival > 0) {
      // The next tiles to drown shimmer first: a readable warning, not a surprise.
      const pulse = 0.10 + 0.10 * Math.sin(game.time * 6 + x + y);
      ctx.fillStyle = `rgba(46,159,216,${pulse})`;
      ctx.fillRect(tx, ty, tile + 1, tile + 1);
    }
  }
  if (x === game.start[0] && y === game.start[1]) {
    ctx.fillStyle = `rgba(243,229,195,${0.35 + lit * 0.4})`;
    ctx.font = `700 ${tile * 0.34}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('IN', tx + tile / 2, ty + tile * 0.66);
  }
}

function drawFloodTile(ctx, game, x, y, tx, ty, tile, lit) {
  const wave = Math.sin(game.time * 3.2 + x * 1.3 + y * 0.9) * tile * 0.05;
  const depth = Math.min(1, (game.floorTime - game.floodArrival(x, y)) / 18 + 0.55);
  ctx.fillStyle = shade(PALETTE.floodDeep, 0.55 + lit * 0.75);
  ctx.fillRect(tx, ty, tile + 1, tile + 1);
  ctx.fillStyle = `rgba(46,159,216,${0.35 + depth * 0.4})`;
  ctx.beginPath();
  ctx.moveTo(tx, ty + tile * 0.32 + wave);
  for (let i = 0; i <= 4; i++) {
    ctx.lineTo(tx + (tile * i) / 4, ty + tile * 0.32 + Math.sin(game.time * 4 + x * 2 + i * 1.6) * tile * 0.05);
  }
  ctx.lineTo(tx + tile, ty + tile);
  ctx.lineTo(tx, ty + tile);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(191,233,255,${0.35 + lit * 0.45})`;
  ctx.lineWidth = Math.max(1, tile * 0.045);
  ctx.beginPath();
  ctx.moveTo(tx + tile * 0.12, ty + tile * (0.42 + 0.05 * Math.sin(game.time * 5 + x)));
  ctx.quadraticCurveTo(tx + tile * 0.5, ty + tile * 0.34, tx + tile * 0.88, ty + tile * 0.44);
  ctx.stroke();
}

function visible(game, x, y) {
  return game.explored.has(tileKey(x, y))
    || Math.hypot(x + 0.5 - game.player.x, y + 0.5 - game.player.y) < game.lanternRadius();
}

function drawExitGate(ctx, game, geo) {
  const [ex, ey] = game.exit;
  if (!visible(game, ex, ey) && game.compassUntil <= game.time) {
    // A faint green breathing glow hints the door's corner of the dark.
    const [tx, ty, tile] = tileToPx(geo, ex, ey);
    const pulse = 0.05 + 0.04 * Math.sin(game.time * 2.4);
    const grad = ctx.createRadialGradient(tx + tile / 2, ty + tile / 2, 2, tx + tile / 2, ty + tile / 2, tile * 2.2);
    grad.addColorStop(0, `rgba(125,255,138,${pulse})`);
    grad.addColorStop(1, 'rgba(125,255,138,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(tx - tile * 2, ty - tile * 2, tile * 5, tile * 5);
    return;
  }
  const [tx, ty, tile] = tileToPx(geo, ex, ey);
  const open = game.keysHeld >= game.keysNeeded;
  const cx = tx + tile / 2, cy = ty + tile / 2;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, tile * 1.7);
  glow.addColorStop(0, open ? 'rgba(125,255,138,0.55)' : 'rgba(255,201,77,0.40)');
  glow.addColorStop(1, 'rgba(125,255,138,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(tx - tile * 1.6, ty - tile * 1.6, tile * 4.2, tile * 4.2);
  // Arched Crown Door with bars that lift when every key is held.
  ctx.fillStyle = open ? '#1d5c33' : '#4a3a16';
  ctx.beginPath();
  ctx.moveTo(tx + tile * 0.14, ty + tile * 0.96);
  ctx.lineTo(tx + tile * 0.14, ty + tile * 0.42);
  ctx.quadraticCurveTo(cx, ty - tile * 0.08, tx + tile * 0.86, ty + tile * 0.42);
  ctx.lineTo(tx + tile * 0.86, ty + tile * 0.96);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = open ? PALETTE.exit : PALETTE.gold;
  ctx.lineWidth = Math.max(2, tile * 0.07);
  ctx.stroke();
  ctx.strokeStyle = open ? 'rgba(125,255,138,0.85)' : 'rgba(255,217,77,0.9)';
  ctx.lineWidth = Math.max(1.6, tile * 0.05);
  const lift = open ? tile * 0.55 : 0;
  for (let i = 0; i < 4; i++) {
    const bx = tx + tile * (0.30 + i * 0.14);
    ctx.beginPath();
    ctx.moveTo(bx, ty + tile * 0.30 - lift * 0.4);
    ctx.lineTo(bx, ty + tile * 0.94 - lift);
    ctx.stroke();
  }
  ctx.fillStyle = open ? PALETTE.exit : PALETTE.gold;
  ctx.font = `800 ${Math.max(10, tile * 0.30)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(open ? 'OPEN' : `EXIT ${game.keysHeld}/${game.keysNeeded}`, cx, ty - tile * 0.10);
}

function drawPickups(ctx, game, geo) {
  const bob = Math.sin(game.time * 3.4) * 0.05;
  for (const key of game.keys) {
    if (key.taken || !visible(game, key.x, key.y)) continue;
    const [tx, ty, tile] = tileToPx(geo, key.x, key.y + bob);
    const cx = tx + tile / 2, cy = ty + tile / 2;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, tile * 0.85);
    glow.addColorStop(0, 'rgba(255,217,77,0.55)');
    glow.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(tx - tile * 0.4, ty - tile * 0.4, tile * 1.8, tile * 1.8);
    ctx.strokeStyle = PALETTE.key;
    ctx.lineWidth = Math.max(2.4, tile * 0.10);
    ctx.beginPath(); ctx.arc(cx - tile * 0.14, cy - tile * 0.14, tile * 0.17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - tile * 0.02, cy - tile * 0.02);
    ctx.lineTo(cx + tile * 0.30, cy + tile * 0.30);
    ctx.moveTo(cx + tile * 0.18, cy + tile * 0.30);
    ctx.lineTo(cx + tile * 0.30, cy + tile * 0.18);
    ctx.moveTo(cx + tile * 0.08, cy + tile * 0.20);
    ctx.lineTo(cx + tile * 0.20, cy + tile * 0.08);
    ctx.stroke();
  }
  for (const gem of game.gems) {
    if (gem.taken || !visible(game, gem.x, gem.y)) continue;
    const [tx, ty, tile] = tileToPx(geo, gem.x, gem.y - bob);
    const cx = tx + tile / 2, cy = ty + tile / 2, r = tile * 0.24;
    ctx.fillStyle = PALETTE.gem;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.75, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.75, cy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.38, cy - r * 0.1); ctx.lineTo(cx, cy + r * 0.25); ctx.lineTo(cx - r * 0.38, cy - r * 0.1);
    ctx.closePath(); ctx.fill();
  }
  const icons = { oil: ['#ffc94d', 'OIL'], bomb: ['#ff7a45', 'BOMB'], compass: ['#bfe9ff', 'N'], heart: ['#ff5d73', '♥'], flare: ['#ffd66e', '✦'] };
  for (const item of game.pickups) {
    if (item.taken || !visible(game, item.x, item.y)) continue;
    const [tx, ty, tile] = tileToPx(geo, item.x, item.y + bob);
    const cx = tx + tile / 2, cy = ty + tile / 2;
    const [color, label] = icons[item.kind];
    ctx.fillStyle = 'rgba(10,16,32,0.82)';
    ctx.beginPath(); ctx.arc(cx, cy, tile * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = `800 ${Math.max(9, tile * (label.length > 2 ? 0.24 : 0.36))}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + tile * 0.13);
  }
}

function drawChalkMark(ctx, game, geo) {
  if (!game.chalk) return;
  const [tx, ty, tile] = tileToPx(geo, game.chalk.x, game.chalk.y);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = Math.max(2, tile * 0.07);
  ctx.beginPath();
  ctx.moveTo(tx + tile * 0.22, ty + tile * 0.22);
  ctx.lineTo(tx + tile * 0.78, ty + tile * 0.78);
  ctx.moveTo(tx + tile * 0.78, ty + tile * 0.22);
  ctx.lineTo(tx + tile * 0.22, ty + tile * 0.78);
  ctx.stroke();
  ctx.font = `700 ${Math.max(9, tile * 0.26)}px Georgia, serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText('ROPE', tx + tile / 2, ty + tile * 1.02);
}

function drawCompassPath(ctx, game, geo) {
  if (game.compassUntil <= game.time || !game.compassPath.length) return;
  const alpha = Math.min(1, (game.compassUntil - game.time) / 1.2);
  ctx.fillStyle = `rgba(191,233,255,${0.85 * alpha})`;
  game.compassPath.forEach(([x, y], i) => {
    if (i % 2) return;
    const [tx, ty, tile] = tileToPx(geo, x, y);
    ctx.beginPath();
    ctx.arc(tx + tile / 2, ty + tile / 2, Math.max(2.4, tile * 0.11), 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawClickPath(ctx, game, geo) {
  if (!game.path.length) return;
  ctx.fillStyle = 'rgba(255,201,77,0.75)';
  for (const [x, y] of game.path) {
    const [tx, ty, tile] = tileToPx(geo, x, y);
    ctx.beginPath();
    ctx.arc(tx + tile / 2, ty + tile / 2, Math.max(2, tile * 0.08), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSentry(ctx, game, geo, sentry) {
  const tileX = Math.floor(sentry.x), tileY = Math.floor(sentry.y);
  if (!visible(game, tileX, tileY)) return;
  const [tx, ty, tile] = tileToPx(geo, sentry.x - 0.5, sentry.y - 0.5);
  const cx = tx + tile / 2;
  const hover = Math.sin(sentry.phase) * tile * 0.05;
  const cy = ty + tile / 2 + hover;
  const hunting = sentry.state === 'hunt';
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, tile * 0.95);
  glow.addColorStop(0, hunting ? 'rgba(255,93,115,0.55)' : 'rgba(200,107,255,0.42)');
  glow.addColorStop(1, 'rgba(200,107,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(tx - tile * 0.5, ty - tile * 0.5, tile * 2, tile * 2);
  // Hooded wisp body with a tattered hem.
  ctx.fillStyle = hunting ? '#7a1f3d' : '#4a2a7a';
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.30, cy + tile * 0.36);
  ctx.quadraticCurveTo(cx - tile * 0.34, cy - tile * 0.34, cx, cy - tile * 0.42);
  ctx.quadraticCurveTo(cx + tile * 0.34, cy - tile * 0.34, cx + tile * 0.30, cy + tile * 0.36);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(cx + tile * (0.22 - i * 0.15), cy + tile * (0.24 + (i % 2) * 0.14));
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = hunting ? PALETTE.heart : PALETTE.sentry;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Eyes: white slits that flare red on the hunt, plus a warning mark.
  ctx.fillStyle = hunting ? '#ffd7de' : '#e9dcff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * tile * 0.12, cy - tile * 0.10, tile * 0.055, tile * 0.10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (hunting) {
    ctx.fillStyle = PALETTE.heart;
    ctx.font = `900 ${tile * 0.5}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', cx, cy - tile * 0.52);
  }
  if (sentry.stunned > 0) {
    ctx.fillStyle = '#ffd66e';
    ctx.font = `900 ${tile * 0.42}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('✦ ✦', cx, cy - tile * 0.52);
  }
}

function drawPlayer(ctx, game, geo) {
  const [tx, ty, tile] = tileToPx(geo, game.player.x - 0.5, game.player.y - 0.5);
  const cx = tx + tile / 2;
  const bob = game.player.moving ? Math.abs(Math.sin(game.player.bobPhase)) * tile * 0.06 : 0;
  const cy = ty + tile / 2 - bob;
  if (game.player.invulnerable > 0 && Math.floor(game.time * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  // Bright keeper ring: the player must read instantly even shrunk small.
  ctx.strokeStyle = 'rgba(255,217,77,0.95)';
  ctx.lineWidth = Math.max(2.4, tile * 0.075);
  ctx.beginPath(); ctx.arc(cx, cy, tile * 0.46, 0, Math.PI * 2); ctx.stroke();
  // Shadow, cloak, hood, face.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, ty + tile * 0.88, tile * 0.30, tile * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b8562a';
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.30, cy + tile * 0.40);
  ctx.quadraticCurveTo(cx - tile * 0.32, cy - tile * 0.30, cx, cy - tile * 0.40);
  ctx.quadraticCurveTo(cx + tile * 0.32, cy - tile * 0.30, cx + tile * 0.30, cy + tile * 0.40);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7a3416'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f3e5c3';
  ctx.beginPath(); ctx.arc(cx, cy - tile * 0.14, tile * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20304f';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(cx + side * tile * 0.07, cy - tile * 0.15, tile * 0.028, 0, Math.PI * 2); ctx.fill();
  }
  // The lantern itself, swung toward the facing side.
  const swing = { east: [0.42, 0.10], west: [-0.42, 0.10], south: [0.30, 0.34], north: [-0.30, -0.28] }[game.player.facing];
  const lx = cx + swing[0] * tile, ly = cy + swing[1] * tile;
  ctx.strokeStyle = '#5a3a16'; ctx.lineWidth = Math.max(2, tile * 0.05);
  ctx.beginPath(); ctx.moveTo(cx + swing[0] * tile * 0.5, cy + tile * 0.12); ctx.lineTo(lx, ly - tile * 0.16); ctx.stroke();
  const flame = 0.9 + 0.18 * Math.sin(game.time * 11) + 0.08 * Math.sin(game.time * 23);
  const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, tile * 0.75 * flame);
  glow.addColorStop(0, 'rgba(255,214,110,0.85)');
  glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - tile * 0.8, ly - tile * 0.8, tile * 1.6, tile * 1.6);
  ctx.fillStyle = '#3a2a12';
  roundRect(ctx, lx - tile * 0.11, ly - tile * 0.16, tile * 0.22, tile * 0.32, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd66e';
  ctx.beginPath(); ctx.ellipse(lx, ly, tile * 0.06, tile * 0.11 * flame, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  // Flood-exposure ring: how long you may stand in the water.
  if (game.player.floodExposure > 0.05) {
    ctx.strokeStyle = PALETTE.flood;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, tile * 0.52, -Math.PI / 2, -Math.PI / 2 + (game.player.floodExposure / 1.1) * Math.PI * 2);
    ctx.stroke();
  }
}

function drawLanternGlow(ctx, game, geo) {
  const [px, py, tile] = tileToPx(geo, game.player.x, game.player.y);
  const radius = game.lanternRadius() * tile;
  const grad = ctx.createRadialGradient(px, py, radius * 0.25, px, py, radius * 1.25);
  grad.addColorStop(0, 'rgba(255,190,90,0.10)');
  grad.addColorStop(0.7, 'rgba(255,170,70,0.05)');
  grad.addColorStop(1, 'rgba(4,6,12,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
}
