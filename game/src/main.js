// Boot and the frame loop. Fit the 1280x720 stage to the window, run the game,
// and expose a small playtest handle so automated checks can drive real input.

import { VIEW } from './config.js';
import { LanternfallGame } from './game.js';
import { LanternAudio } from './audio.js';
import { Input } from './input.js';
import { boardGeometry, drawBoard } from './render.js';
import { drawHud, drawScreen } from './hud.js';
import { stageShot } from './shots.js';
import { hashSeed } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const seed = seedParam ? hashSeed(seedParam) % 900000 + 100000 : 20261212;

const audio = new LanternAudio();
const game = new LanternfallGame(seed, audio);
const input = new Input(canvas, game, audio, boardGeometry);

const shot = params.get('shot');
if (shot) stageShot(game, shot);

function fitStage() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitStage);
fitStage();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt, input.state);
  ctx.fillStyle = '#070b16';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawBoard(ctx, game);
  drawHud(ctx, game);
  drawScreen(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Playtest handle: lets a headless browser verify the first minute for real —
// start the run, walk the solution, read the counted state back.
window.__lanternfall = {
  game,
  start: () => game.startRun(),
  state: () => ({
    screen: game.screen,
    floor: game.floorIndex + 1,
    floorName: game.spec.name,
    keysHeld: game.keysHeld,
    keysNeeded: game.keysNeeded,
    hearts: game.hearts,
    steps: game.totalSteps,
    score: game.score,
    gems: game.totalGems,
    playerTile: [game.player.tileX, game.player.tileY],
    exit: game.exit,
    floodFraction: game.floodFraction(),
    exploredFraction: game.exploredFraction(),
    sentries: game.sentries.length,
  }),
};
