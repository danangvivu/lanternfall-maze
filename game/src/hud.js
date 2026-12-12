// The frame around the maze: timed and counted run on top, a map that fills
// as you go on the right, tools and legend beneath it, screens over it all.

import { BOARD, FLOORS, PALETTE, SIDEBAR, VIEW } from './config.js';
import { isWall, tileKey } from './maze.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function drawHud(ctx, game) {
  drawTopBar(ctx, game);
  drawSidebar(ctx, game);
  if (game.message && game.time < game.messageUntil && game.screen === 'playing') drawMessage(ctx, game);
}

function drawTopBar(ctx, game) {
  panel(ctx, 18, 14, VIEW.width - 36, 66);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 27px Georgia, serif';
  ctx.fillText('🏮 LANTERNFALL MAZE', 36, 44);
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '600 14.5px Georgia, serif';
  ctx.fillText(`Floor ${game.floorIndex + 1}/7 · ${game.spec.name} · seed ${game.seed}`, 37, 67);

  const stats = [
    ['⏱ TIME', game.formatTime(game.floorTime), game.floorTime <= game.spec.par ? PALETTE.exit : PALETTE.ember],
    ['PAR', game.formatTime(game.spec.par), PALETTE.parchment],
    ['👣 STEPS', String(game.totalSteps), PALETTE.parchment],
    ['🔑 KEYS', `${game.keysHeld}/${game.keysNeeded}`, game.keysHeld >= game.keysNeeded ? PALETTE.exit : PALETTE.key],
    ['💎 GEMS', String(game.totalGems), PALETTE.gem],
    ['SCORE', game.score.toLocaleString('en-US'), PALETTE.gold],
  ];
  let x = 470;
  for (const [label, value, color] of stats) {
    ctx.fillStyle = PALETTE.faintText;
    ctx.font = '700 11.5px Georgia, serif';
    ctx.fillText(label, x, 36);
    ctx.fillStyle = color;
    ctx.font = '900 25px Georgia, serif';
    ctx.fillText(value, x, 66);
    x += label === 'SCORE' ? 118 : 104;
  }
  // Hearts, top right.
  ctx.textAlign = 'right';
  ctx.font = '24px Georgia, serif';
  let hearts = '';
  for (let i = 0; i < 5; i++) hearts += i < game.hearts ? '♥' : '♡';
  ctx.fillStyle = PALETTE.heart;
  ctx.fillText(hearts, VIEW.width - 36, 46);
  ctx.fillStyle = PALETTE.faintText;
  ctx.font = '700 11.5px Georgia, serif';
  ctx.fillText(game.audio.muted ? 'MUTED (M)' : 'SOUND ON (M)', VIEW.width - 36, 67);
  ctx.textAlign = 'left';
}

function drawSidebar(ctx, game) {
  panel(ctx, SIDEBAR.x, SIDEBAR.y, SIDEBAR.w, SIDEBAR.h);
  const x = SIDEBAR.x + 18;
  let y = SIDEBAR.y + 30;
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '900 19px Georgia, serif';
  ctx.fillText('🗺  MAP — fills as you explore', x, y);
  y += 12;
  const mapH = drawMinimap(ctx, game, x, y, SIDEBAR.w - 36);
  y += mapH + 22;

  const exploredPct = Math.round(game.exploredFraction() * 100);
  const floodPct = Math.round(game.floodFraction() * 100);
  bar(ctx, x, y, SIDEBAR.w - 36, `Explored ${exploredPct}%`, game.exploredFraction(), PALETTE.gold);
  y += 32;
  bar(ctx, x, y, SIDEBAR.w - 36, `🌊 Flood ${floodPct}% of floor drowned`, game.floodFraction(), PALETTE.flood);
  y += 40;

  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '900 18px Georgia, serif';
  ctx.fillText('🧰 TOOLS — they change the route', x, y);
  y += 24;
  const tools = [
    ['💣 Bomb × ' + game.bombs, 'Space — crack the faced wall'],
    ['🧭 Compass × ' + game.compassCharges, 'C — pulse the way to the door'],
    ['✏️ Chalk ' + (game.chalk ? 'set ✓' : '—'), 'Q mark · E rope back to it'],
    ['✦ Flare × ' + game.flares, 'F — blind sentries around you'],
    ['🏃 Sprint', 'Shift — stamina ' + Math.round(game.player.stamina * 100) + '%'],
  ];
  for (const [name, how] of tools) {
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '700 15.5px Georgia, serif';
    ctx.fillText(name, x, y);
    ctx.fillStyle = PALETTE.dimText;
    ctx.font = '14px Georgia, serif';
    ctx.fillText(how, x + 138, y);
    y += 21;
  }
  y += 6;
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '900 18px Georgia, serif';
  ctx.fillText('🎯 THE RUN', x, y);
  y += 23;
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '14.5px Georgia, serif';
  const lines = [
    `Find ${game.keysNeeded} brass key(s) in dead ends,`,
    'then reach the green Crown Door',
    'before the flood takes the floor.',
    `${game.sentries.length} sentry(ies) hunt your light.`,
    'WASD / arrows / click to walk.',
    'P pause · R restart floor · H help',
  ];
  for (const line of lines) { ctx.fillText(line, x, y); y += 18.5; }
}

function bar(ctx, x, y, w, label, fraction, color) {
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = '700 13.5px Georgia, serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#0a1020';
  roundRect(ctx, x, y + 6, w, 11, 5);
  ctx.fill();
  ctx.fillStyle = color;
  if (fraction > 0.01) {
    roundRect(ctx, x, y + 6, Math.max(10, w * Math.min(1, fraction)), 11, 5);
    ctx.fill();
  }
}

function drawMinimap(ctx, game, x, y, maxW) {
  const cell = Math.floor(Math.min(maxW / game.spec.cols, 196 / game.spec.rows));
  const w = cell * game.spec.cols, h = cell * game.spec.rows;
  const ox = x + (maxW - w) / 2;
  ctx.fillStyle = '#070d1a';
  roundRect(ctx, ox - 5, y - 5, w + 10, h + 10, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  for (let ty = 0; ty < game.spec.rows; ty++) {
    for (let tx = 0; tx < game.spec.cols; tx++) {
      if (!game.explored.has(tileKey(tx, ty))) continue;
      const flooded = game.isFlooded(tx, ty);
      ctx.fillStyle = isWall(game.maze, tx, ty)
        ? '#42557f'
        : flooded ? PALETTE.flood : '#2a3a5f';
      ctx.fillRect(ox + tx * cell, y + ty * cell, cell - 0.5, cell - 0.5);
    }
  }
  const dot = (tx, ty, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (tx + 0.5) * cell, y + (ty + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const key of game.keys) if (!key.taken && game.explored.has(tileKey(key.x, key.y))) dot(key.x, key.y, PALETTE.key, cell * 0.42);
  for (const gem of game.gems) if (!gem.taken && game.explored.has(tileKey(gem.x, gem.y))) dot(gem.x, gem.y, PALETTE.gem, cell * 0.26);
  if (game.chalk) dot(game.chalk.x, game.chalk.y, '#ffffff', cell * 0.34);
  // The door always breathes on the map edge of your knowledge once seen,
  // and as a green star once the compass has pulsed.
  if (game.explored.has(tileKey(game.exit[0], game.exit[1])) || game.compassUntil > game.time) {
    dot(game.exit[0], game.exit[1], PALETTE.exit, cell * 0.55);
    ctx.strokeStyle = PALETTE.exit;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ox + (game.exit[0] + 0.5) * cell, y + (game.exit[1] + 0.5) * cell, cell * 0.8, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const sentry of game.sentries) {
    if (game.explored.has(tileKey(Math.floor(sentry.x), Math.floor(sentry.y)))) {
      dot(Math.floor(sentry.x), Math.floor(sentry.y), sentry.state === 'hunt' ? PALETTE.heart : PALETTE.sentry, cell * 0.4);
    }
  }
  dot(game.player.tileX, game.player.tileY, '#ffffff', cell * 0.5);
  dot(game.player.tileX, game.player.tileY, PALETTE.gold, cell * 0.34);
  return h + 10;
}

function drawMessage(ctx, game) {
  const alpha = Math.min(1, (game.messageUntil - game.time) / 0.6);
  ctx.globalAlpha = alpha;
  ctx.font = '700 17.5px Georgia, serif';
  const w = Math.min(BOARD.w - 30, ctx.measureText(game.message).width + 44);
  const x = BOARD.x + (BOARD.w - w) / 2;
  const y = BOARD.y + BOARD.h - 52;
  ctx.fillStyle = 'rgba(10,16,32,0.92)';
  roundRect(ctx, x, y, w, 40, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.textAlign = 'center';
  ctx.fillText(game.message, BOARD.x + BOARD.w / 2, y + 26, BOARD.w - 60);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

// --- screens --------------------------------------------------------------
export function drawScreen(ctx, game) {
  if (game.showHelp) return drawHelp(ctx, game);
  if (game.paused && game.screen === 'playing') return overlay(ctx, game, '⏸ PAUSED', [
    'The flood waits with you. This once.',
    '', 'P / Esc — resume      R — restart floor      H — help',
  ]);
  if (game.screen === 'title') return drawTitle(ctx, game);
  if (game.screen === 'floorclear') {
    const done = game.floorsCleared[game.floorsCleared.length - 1];
    const next = FLOORS[game.floorIndex + 1];
    return overlay(ctx, game, `✨ FLOOR ${done.floor} CLEARED — ${done.name}`, [
      `Time ${game.formatTime(done.time)} against par ${game.formatTime(done.par)}`
        + (done.bonus ? `  ·  par bonus +${done.bonus}` : '  ·  no par bonus, the flood was close'),
      `Score ${game.score.toLocaleString('en-US')} · ${game.totalSteps} steps · ${game.totalGems} gems · ${game.hearts} hearts`,
      '',
      `Next: Floor ${game.floorIndex + 2} — ${next.name}`,
      next.blurb,
      '',
      'Press ENTER to descend',
    ]);
  }
  if (game.screen === 'gameover') {
    return overlay(ctx, game, '🌊 THE FLOOD KEEPS THE LANTERN', [
      `You reached Floor ${game.floorIndex + 1} — ${game.spec.name}.`,
      `Score ${game.score.toLocaleString('en-US')} · ${game.totalSteps} steps · ${game.totalGems} gems · ${game.totalKeys} keys`,
      `Survived ${game.formatTime(game.runTime)} across ${game.floorsCleared.length} cleared floor(s).`,
      '',
      'Press ENTER to relight and run it again',
    ]);
  }
  if (game.screen === 'victory') {
    const stars = '★'.repeat(game.starsForRun()) + '☆'.repeat(3 - game.starsForRun());
    const lines = [
      `You climbed all 7 floors and outran the rising flood.  ${stars}`,
      '',
      ...game.floorsCleared.map((f) =>
        `Floor ${f.floor} ${f.name} — ${game.formatTime(f.time)} / par ${game.formatTime(f.par)}${f.bonus ? `  (+${f.bonus})` : ''}`),
      '',
      `FINAL SCORE ${game.score.toLocaleString('en-US')} · ${game.totalSteps} steps · ${game.totalGems} gems · ${game.totalKeys}/18 keys · ${game.formatTime(game.runTime)}`,
      '',
      'Press ENTER to run a new seed',
    ];
    return overlay(ctx, game, '🏆 LANTERNFALL CROWN — YOU ESCAPED', lines);
  }
}

function overlay(ctx, game, title, lines) {
  ctx.fillStyle = 'rgba(5,8,15,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 820, h = 120 + lines.length * 30;
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 33px Georgia, serif';
  ctx.fillText(title, VIEW.width / 2, y + 56, w - 50);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '600 18.5px Georgia, serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 102 + i * 30, w - 60));
  ctx.textAlign = 'left';
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(5,8,15,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 880, h = 560;
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.font = '54px Georgia, serif';
  ctx.fillText('🏮', VIEW.width / 2, y + 72);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 52px Georgia, serif';
  ctx.fillText('LANTERNFALL MAZE', VIEW.width / 2, y + 130);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = 'italic 600 21px Georgia, serif';
  ctx.fillText('7 floors · 18 brass keys · 22 sentries · 1 rising flood', VIEW.width / 2, y + 166);
  ctx.font = '600 18px Georgia, serif';
  ctx.fillStyle = PALETTE.dimText;
  const lines = [
    'You are the last lantern-keeper in a drowned tower.',
    'Each floor hides its brass keys in dead ends — the Crown Door',
    'opens only when every key is yours, and the flood is already',
    'climbing the stairs behind you. Wrong turns cost water-time;',
    'dead ends pay gems. Sentries hunt your light.',
    '',
    'WASD / arrows / click — walk      Shift — sprint',
    'Space — bomb a wall      C — compass pulse to the door',
    'Q — chalk mark      E — rope back      F — flare blinds sentries',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 212 + i * 27));
  const pulse = 0.75 + 0.25 * Math.sin(game.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.exit;
  ctx.font = '900 27px Georgia, serif';
  ctx.fillText('▶  Press ENTER or click to light the lantern', VIEW.width / 2, y + h - 42);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawHelp(ctx, game) {
  overlay(ctx, game, '🏮 HOW TO SURVIVE LANTERNFALL', [
    'Goal: on each of 7 floors, collect every brass key (dead ends),',
    'then reach the green Crown Door before the flood drowns the floor.',
    'The map on the right fills in as your lantern explores.',
    '',
    'WASD / arrows / mouse click — move (click pathfinds for you)',
    'Shift — sprint (stamina) · Space — bomb the wall you face',
    'C — compass pulse shows the shortest way to the door',
    'Q — chalk mark · E — rope back · F — flare blinds sentries',
    'P / Esc — pause · R — restart floor · M — mute · H — close help',
    '',
    'Water warns before it arrives: shimmering tiles drown next.',
    'Standing in flood or touching a sentry costs a heart.',
    'Gems +50 · Keys +150 · Floor +400 · Beat par for bonus.',
  ]);
}
