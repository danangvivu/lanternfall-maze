// Lanternfall Maze core: 7 floors of rising water, brass keys and sentries.
// A wrong turn costs flood-time; a dead end pays a gem; the gate wants every key.

import { FLOORS, PLAYER, TOOLS } from './config.js';
import { generateMaze, bfsDistances, bfsPath, findDeadEnds, isWall, tileKey } from './maze.js';
import { findPath, hasLineOfSight } from './pathfind.js';
import { shuffled } from './rng.js';
import { Particles } from './particles.js';

export class LanternfallGame {
  constructor(seed, audio) {
    this.seed = seed;
    this.audio = audio;
    this.particles = new Particles();
    this.screen = 'title'; // title | playing | floorclear | gameover | victory | paused-from-playing
    this.paused = false;
    this.showHelp = false;
    this.time = 0;
    this.resetRun();
  }

  resetRun() {
    this.floorIndex = 0;
    this.score = 0;
    this.totalSteps = 0;
    this.totalGems = 0;
    this.totalKeys = 0;
    this.runTime = 0;
    this.hearts = PLAYER.hearts;
    this.bombs = TOOLS.bombsStart;
    this.compassCharges = TOOLS.compassStart;
    this.flares = 3;
    this.floorsCleared = [];
    this.loadFloor(0);
  }

  loadFloor(index) {
    const spec = FLOORS[index];
    this.spec = spec;
    const maze = generateMaze(spec.cols, spec.rows, this.seed + index * 7919, spec.braid);
    this.maze = maze;
    const rng = maze.rng;
    this.start = [1, 1];
    const distFromStart = bfsDistances(maze, 1, 1);
    // The Crown Door sits on the farthest reachable tile from the entrance.
    let exit = [spec.cols - 2, spec.rows - 2], best = -1;
    for (let y = 0; y < spec.rows; y++) for (let x = 0; x < spec.cols; x++) {
      if (distFromStart[y][x] > best) { best = distFromStart[y][x]; exit = [x, y]; }
    }
    this.exit = exit;
    this.solution = bfsPath(maze, 1, 1, exit[0], exit[1]);
    const onSolution = new Set(this.solution.map(([x, y]) => tileKey(x, y)));
    const deadEnds = shuffled(rng, findDeadEnds(maze)
      .filter(([x, y]) => !(x === 1 && y === 1) && !(x === exit[0] && y === exit[1])));
    const taken = new Set([tileKey(1, 1), tileKey(exit[0], exit[1])]);
    const claim = ([x, y]) => { taken.add(tileKey(x, y)); return { x, y, taken: false }; };

    // Keys hide in the farthest dead ends, off the solution path when possible:
    // finding the door is never enough, the floor makes you detour for it.
    const keySpots = deadEnds
      .filter(([x, y]) => !onSolution.has(tileKey(x, y)))
      .sort((a, b) => distFromStart[b[1]][b[0]] - distFromStart[a[1]][a[0]]);
    this.keys = [];
    for (const spot of [...keySpots, ...deadEnds]) {
      if (this.keys.length >= spec.keys) break;
      if (!taken.has(tileKey(spot[0], spot[1]))) this.keys.push(claim(spot));
    }
    if (this.keys.length < spec.keys) {
      // A heavily braided floor can run out of dead ends: keys then hide on
      // the farthest open tiles instead, so every floor always has its keys.
      const farTiles = [];
      for (let y = 1; y < spec.rows - 1; y++) for (let x = 1; x < spec.cols - 1; x++) {
        if (!isWall(maze, x, y) && !taken.has(tileKey(x, y))) farTiles.push([x, y]);
      }
      farTiles.sort((a, b) => distFromStart[b[1]][b[0]] - distFromStart[a[1]][a[0]]);
      for (const spot of farTiles) {
        if (this.keys.length >= spec.keys) break;
        this.keys.push(claim(spot));
      }
    }
    this.keysNeeded = this.keys.length;
    this.keysHeld = 0;

    // Gems pay for exploring the remaining dead ends; oil widens the lantern.
    this.gems = [];
    for (const spot of deadEnds) {
      if (this.gems.length >= spec.gems) break;
      if (!taken.has(tileKey(spot[0], spot[1]))) this.gems.push(claim(spot));
    }
    const openTiles = [];
    for (let y = 1; y < spec.rows - 1; y++) for (let x = 1; x < spec.cols - 1; x++) {
      if (!isWall(maze, x, y) && !taken.has(tileKey(x, y)) && distFromStart[y][x] > 6) openTiles.push([x, y]);
    }
    const shuffledOpen = shuffled(rng, openTiles);
    this.pickups = [];
    const pickupKinds = ['oil', 'flare', 'bomb', 'compass', 'heart', 'flare'];
    for (let i = 0; i < Math.min(pickupKinds.length, shuffledOpen.length); i++) {
      const item = claim(shuffledOpen[i]);
      item.kind = pickupKinds[i];
      this.pickups.push(item);
    }

    // Sentries start far from the entrance, spread along the deep corridors.
    this.sentries = [];
    const sentrySpots = shuffledOpen
      .filter(([x, y]) => distFromStart[y][x] > (spec.cols + spec.rows) * 0.55)
      .sort((a, b) => distFromStart[b[1]][b[0]] - distFromStart[a[1]][a[1]]);
    for (let i = 0; i < spec.sentries && i < sentrySpots.length; i++) {
      const [x, y] = sentrySpots[Math.floor((i * sentrySpots.length) / Math.max(1, spec.sentries))];
      this.sentries.push({
        x: x + 0.5, y: y + 0.5, homeX: x, homeY: y,
        path: [], pathIndex: 0, repath: Math.random() * 0.5,
        state: 'patrol', speed: 1.72 + index * 0.11, phase: rng() * Math.PI * 2, memory: 0, lastSeen: null,
      });
    }

    // The flood clock: water reaches a tile after floodDelay + BFS distance * floodEvery.
    this.floodDist = distFromStart;
    this.floorTime = 0;
    this.player = {
      x: 1.5, y: 1.5, tileX: 1, tileY: 1, facing: 'east',
      invulnerable: 0, floodExposure: 0, stamina: 1, moving: false, bobPhase: 0,
    };
    this.path = [];
    this.explored = new Set();
    this.chalk = null;
    this.compassUntil = -1;
    this.compassPath = [];
    this.message = '';
    this.messageUntil = 0;
    this.shake = 0;
    this.gateWarnedAt = -10;
    this.revealAroundPlayer();
  }

  floodArrival(x, y) {
    const d = this.floodDist[y]?.[x];
    if (d === undefined || d < 0) return Infinity;
    return this.spec.floodDelay + d * this.spec.floodEvery;
  }

  isFlooded(x, y) { return this.floorTime >= this.floodArrival(x, y); }

  floodFraction() {
    let flooded = 0, open = 0;
    for (let y = 0; y < this.spec.rows; y++) for (let x = 0; x < this.spec.cols; x++) {
      if (!isWall(this.maze, x, y)) { open++; if (this.isFlooded(x, y)) flooded++; }
    }
    return open ? flooded / open : 0;
  }

  lanternRadius() {
    return PLAYER.lanternTiles + (this.oilUntil > this.time ? 1.5 : 0);
  }

  revealAroundPlayer() {
    const radius = PLAYER.exploredLanternTiles + (this.oilUntil > this.time ? 1.5 : 0);
    const px = Math.floor(this.player.x), py = Math.floor(this.player.y);
    const r = Math.ceil(radius);
    for (let y = py - r; y <= py + r; y++) for (let x = px - r; x <= px + r; x++) {
      if (x < 0 || y < 0 || x >= this.spec.cols || y >= this.spec.rows) continue;
      const dx = x + 0.5 - this.player.x, dy = y + 0.5 - this.player.y;
      if (dx * dx + dy * dy <= radius * radius) this.explored.add(tileKey(x, y));
    }
  }

  exploredFraction() {
    let open = 0, seen = 0;
    for (let y = 0; y < this.spec.rows; y++) for (let x = 0; x < this.spec.cols; x++) {
      if (!isWall(this.maze, x, y)) { open++; if (this.explored.has(tileKey(x, y))) seen++; }
    }
    return open ? seen / open : 0;
  }

  say(text, seconds = 3.2) {
    this.message = text;
    this.messageUntil = this.time + seconds;
  }

  startRun() {
    this.resetRun();
    this.screen = 'playing';
    this.paused = false;
    this.say(`Floor 1 — ${this.spec.name}. Find ${this.keysNeeded} brass key, then the glowing Crown Door.`, 4.5);
  }

  // --- movement -----------------------------------------------------------
  collides(x, y) {
    const r = PLAYER.radius;
    const corners = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
    return corners.some(([cx, cy]) => isWall(this.maze, Math.floor(cx), Math.floor(cy)));
  }

  movePlayer(dx, dy, dt, sprinting) {
    const speed = sprinting && this.player.stamina > 0.02 ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    const length = Math.hypot(dx, dy);
    if (!length) { this.player.moving = false; return; }
    dx /= length; dy /= length;
    if (Math.abs(dx) > Math.abs(dy)) this.player.facing = dx > 0 ? 'east' : 'west';
    else this.player.facing = dy > 0 ? 'south' : 'north';
    const stepX = dx * speed * dt, stepY = dy * speed * dt;
    let moved = false;
    if (!this.collides(this.player.x + stepX, this.player.y)) { this.player.x += stepX; moved = true; }
    if (!this.collides(this.player.x, this.player.y + stepY)) { this.player.y += stepY; moved = true; }
    this.player.moving = moved;
    if (moved) {
      this.player.bobPhase += dt * (sprinting ? 13 : 9.5);
      if (Math.random() < dt * 14) this.particles.trail(this.player.x, this.player.y - 0.15, '#ffc94d');
      if (sprinting) this.player.stamina = Math.max(0, this.player.stamina - dt * 0.38);
    }
    const tileX = Math.floor(this.player.x), tileY = Math.floor(this.player.y);
    if (tileX !== this.player.tileX || tileY !== this.player.tileY) {
      this.player.tileX = tileX; this.player.tileY = tileY;
      this.totalSteps++;
      this.audio.step();
      this.onEnterTile(tileX, tileY);
    }
    this.revealAroundPlayer();
  }

  followPath(dt, sprinting) {
    if (!this.path.length) return false;
    const [tx, ty] = this.path[0];
    const dx = tx + 0.5 - this.player.x, dy = ty + 0.5 - this.player.y;
    if (Math.hypot(dx, dy) < 0.08) { this.path.shift(); return this.path.length > 0; }
    this.movePlayer(dx, dy, dt, sprinting);
    return true;
  }

  walkTo(tileX, tileY) {
    if (isWall(this.maze, tileX, tileY)) return false;
    const path = findPath(this.maze, this.player.tileX, this.player.tileY, tileX, tileY);
    if (!path.length) return false;
    this.path = path.slice(1);
    return true;
  }

  onEnterTile(x, y) {
    for (const key of this.keys) {
      if (!key.taken && key.x === x && key.y === y) {
        key.taken = true; this.keysHeld++; this.totalKeys++;
        this.score += TOOLS.score.key;
        this.audio.key();
        this.particles.burst(x + 0.5, y + 0.5, 26, '#ffd94d', 2.4, 0.8);
        this.particles.floatText(x + 0.5, y, `KEY ${this.keysHeld}/${this.keysNeeded}`, '#ffd94d');
        this.say(this.keysHeld >= this.keysNeeded
          ? 'Every key is yours — the Crown Door is open. Run for the green glow!'
          : `Brass key ${this.keysHeld} of ${this.keysNeeded}. ${this.keysNeeded - this.keysHeld} still hidden in the dead ends.`);
      }
    }
    for (const gem of this.gems) {
      if (!gem.taken && gem.x === x && gem.y === y) {
        gem.taken = true; this.totalGems++;
        this.score += TOOLS.score.gem;
        this.audio.gem();
        this.particles.burst(x + 0.5, y + 0.5, 14, '#5ef2c8', 1.8, 0.6);
        this.particles.floatText(x + 0.5, y, '+50', '#5ef2c8');
      }
    }
    for (const item of this.pickups) {
      if (item.taken || item.x !== x || item.y !== y) continue;
      item.taken = true;
      if (item.kind === 'oil') {
        this.oilUntil = this.time + 25; this.score += TOOLS.score.oil; this.audio.oil();
        this.say('Lantern oil — your light reaches half again as far for 25 seconds.');
        this.particles.floatText(x + 0.5, y, 'OIL +LIGHT', '#ffc94d');
      } else if (item.kind === 'bomb') {
        this.bombs++; this.audio.gem();
        this.say(`A powder bomb. You carry ${this.bombs} — Space cracks the wall you face.`);
        this.particles.floatText(x + 0.5, y, '+1 BOMB', '#ff7a45');
      } else if (item.kind === 'compass') {
        this.compassCharges++; this.audio.compass();
        this.say(`A tide-compass charge. C pulses the way to the Crown Door (${this.compassCharges} held).`);
        this.particles.floatText(x + 0.5, y, '+1 COMPASS', '#bfe9ff');
      } else if (item.kind === 'flare') {
        this.flares++; this.audio.compass();
        this.say(`A lantern flare. F blinds every sentry near you (${this.flares} held).`);
        this.particles.floatText(x + 0.5, y, '+1 FLARE', '#ffd66e');
      } else if (item.kind === 'heart') {
        this.hearts = Math.min(5, this.hearts + 1); this.score += TOOLS.score.heart; this.audio.heart();
        this.say('A warm heart. The lantern burns steadier.');
        this.particles.floatText(x + 0.5, y, '+1 HEART', '#ff5d73');
      }
      this.particles.burst(x + 0.5, y + 0.5, 16, '#f3e5c3', 1.9, 0.7);
    }
    if (x === this.exit[0] && y === this.exit[1]) {
      if (this.keysHeld >= this.keysNeeded) this.clearFloor();
      else if (this.time - this.gateWarnedAt > 2.5) {
        this.gateWarnedAt = this.time;
        this.audio.gateLocked();
        this.shake = Math.max(this.shake, 0.18);
        this.say(`The Crown Door is locked — ${this.keysNeeded - this.keysHeld} brass key(s) still missing. Check the map's dead ends.`);
      }
    }
  }

  clearFloor() {
    const parBonus = Math.max(0, Math.round((this.spec.par - this.floorTime) * TOOLS.score.parBonusPerSecond));
    const gained = TOOLS.score.floorClear + parBonus;
    this.score += gained;
    this.hearts = Math.min(5, this.hearts + 1); // the stair landing is warm: +1 heart
    this.floorsCleared.push({
      floor: this.floorIndex + 1, name: this.spec.name,
      time: this.floorTime, par: this.spec.par, bonus: parBonus,
    });
    this.audio.gateOpen();
    this.particles.burst(this.exit[0] + 0.5, this.exit[1] + 0.5, 70, '#7dff8a', 3.4, 1.3);
    this.particles.burst(this.player.x, this.player.y, 40, '#ffd94d', 2.6, 1.1);
    if (this.floorIndex >= FLOORS.length - 1) {
      this.screen = 'victory';
      this.audio.floorClear();
    } else {
      this.screen = 'floorclear';
      this.audio.floorClear();
    }
  }

  nextFloor() {
    this.floorIndex++;
    this.loadFloor(this.floorIndex);
    this.screen = 'playing';
    this.say(`Floor ${this.floorIndex + 1} — ${this.spec.name}. ${this.spec.blurb}`, 5);
  }

  hurtPlayer(reason) {
    if (this.player.invulnerable > 0 || this.screen !== 'playing') return;
    this.hearts--;
    this.player.invulnerable = PLAYER.invulnerableSeconds;
    for (const sentry of this.sentries) {
      sentry.memory = 0; sentry.state = 'patrol'; sentry.path = [];
      sentry.x = sentry.homeX + 0.5; sentry.y = sentry.homeY + 0.5; // a strike spends the wisp
    }
    this.shake = Math.max(this.shake, 0.45);
    this.audio.hurt();
    this.particles.burst(this.player.x, this.player.y, 24, '#ff5d73', 2.6, 0.8);
    if (this.hearts <= 0) {
      this.screen = 'gameover';
      this.audio.gameOver();
      return;
    }
    this.say(reason === 'flood'
      ? `The flood takes a heart (${this.hearts} left) and throws you back to dry stone.`
      : `A sentry strikes — ${this.hearts} heart(s) left. Break its line of sight.`);
    // Thrown back to the nearest dry, explored tile: a wrong turn costs ground.
    let bestTile = [1, 1], bestDist = Infinity;
    for (const k of this.explored) {
      const [x, y] = k.split(',').map(Number);
      if (isWall(this.maze, x, y) || this.isFlooded(x, y)) continue;
      const d = Math.hypot(x - this.player.tileX, y - this.player.tileY);
      if (d < bestDist && d > 0.5) { bestDist = d; bestTile = [x, y]; }
    }
    this.player.x = bestTile[0] + 0.5;
    this.player.y = bestTile[1] + 0.5;
    this.player.tileX = bestTile[0];
    this.player.tileY = bestTile[1];
    this.path = [];
    this.player.floodExposure = 0;
  }

  // --- tools --------------------------------------------------------------
  useBomb() {
    if (this.screen !== 'playing') return;
    const facing = { east: [1, 0], west: [-1, 0], south: [0, 1], north: [0, -1] }[this.player.facing];
    const wx = this.player.tileX + facing[0], wy = this.player.tileY + facing[1];
    if (this.bombs <= 0) { this.say('No bombs left. Dead ends and pickups hide more.'); return; }
    if (wx <= 0 || wy <= 0 || wx >= this.spec.cols - 1 || wy >= this.spec.rows - 1 || !isWall(this.maze, wx, wy)) {
      this.say('Face an inner wall to crack it with a bomb (Space).');
      return;
    }
    this.bombs--;
    this.maze.walls[wy][wx] = 0;
    this.floodDist = bfsDistances(this.maze, 1, 1);
    this.audio.bomb();
    this.shake = Math.max(this.shake, 0.55);
    this.particles.burst(wx + 0.5, wy + 0.5, 46, '#ff7a45', 3.6, 0.9);
    this.particles.burst(wx + 0.5, wy + 0.5, 26, '#9db2d8', 2.2, 1.1);
    this.say(`Wall cracked — a shortcut, bought with one of your ${this.bombs + 1} bombs.`);
    this.revealAroundPlayer();
  }

  useChalk() {
    if (this.screen !== 'playing') return;
    this.chalk = { x: this.player.tileX, y: this.player.tileY };
    this.audio.chalk();
    this.particles.burst(this.player.x, this.player.y + 0.25, 12, '#ffffff', 1.1, 0.5, 0.6);
    this.say('Chalk mark set. Press E anywhere to rope straight back to it.');
  }

  useRope() {
    if (this.screen !== 'playing') return;
    if (!this.chalk) { this.say('No chalk mark yet — Q marks the tile you stand on.'); return; }
    if (this.isFlooded(this.chalk.x, this.chalk.y)) {
      this.say('Your chalk mark is underwater. The rope finds nothing to hold.');
      return;
    }
    this.particles.burst(this.player.x, this.player.y, 30, '#ffffff', 2.4, 0.7, 0.4);
    this.player.x = this.chalk.x + 0.5;
    this.player.y = this.chalk.y + 0.5;
    this.player.tileX = this.chalk.x;
    this.player.tileY = this.chalk.y;
    this.path = [];
    this.audio.rope();
    this.particles.burst(this.player.x, this.player.y, 30, '#ffc94d', 2.4, 0.7, 0.4);
    this.say('Roped back to your chalk mark.');
    this.revealAroundPlayer();
  }

  useFlare() {
    if (this.screen !== 'playing') return;
    if (this.flares <= 0) { this.say('No flares left. The sentries know it too.'); return; }
    this.flares--;
    let stunned = 0;
    for (const sentry of this.sentries) {
      if (Math.hypot(sentry.x - this.player.x, sentry.y - this.player.y) < 4.2) {
        sentry.stunned = 3.2; sentry.memory = 0; sentry.state = 'patrol'; sentry.path = [];
        stunned++;
      }
    }
    this.audio.compass();
    this.particles.burst(this.player.x, this.player.y, 60, '#ffd66e', 4.2, 0.9, 0.2);
    this.shake = Math.max(this.shake, 0.22);
    this.say(stunned
      ? `Lantern flare — ${stunned} sentry(ies) blinded for 3 seconds. Run! (${this.flares} flares left)`
      : `Lantern flare into the dark — no sentry close enough. (${this.flares} left)`);
  }

  useCompass() {
    if (this.screen !== 'playing') return;
    if (this.compassCharges <= 0) { this.say('No compass charges left.'); return; }
    this.compassCharges--;
    this.compassPath = findPath(this.maze, this.player.tileX, this.player.tileY, this.exit[0], this.exit[1]);
    this.compassUntil = this.time + 3.5;
    this.audio.compass();
    this.say('The tide-compass pulses the shortest way to the Crown Door.');
  }

  // --- per-frame ----------------------------------------------------------
  update(dt, input) {
    this.time += dt;
    this.particles.update(dt);
    this.shake = Math.max(0, this.shake - dt * 1.6);
    if (this.screen !== 'playing' || this.paused) return;

    this.floorTime += dt;
    this.runTime += dt;
    this.player.invulnerable = Math.max(0, this.player.invulnerable - dt);
    if (!input.sprint) this.player.stamina = Math.min(1, this.player.stamina + dt * 0.30);

    const manual = input.dx !== 0 || input.dy !== 0;
    if (manual) {
      this.path = [];
      this.movePlayer(input.dx, input.dy, dt, input.sprint);
    } else if (!this.followPath(dt, input.sprint)) {
      this.player.moving = false;
    }

    // Flood: standing in the water is a timer, not an instant death.
    if (this.isFlooded(this.player.tileX, this.player.tileY)) {
      this.player.floodExposure += dt;
      if (Math.random() < dt * 10) this.particles.burst(this.player.x, this.player.y + 0.3, 3, '#bfe9ff', 1.1, 0.5, 3);
      if (this.player.floodExposure > PLAYER.floodGraceSeconds) {
        this.audio.splash();
        this.hurtPlayer('flood');
      }
    } else {
      this.player.floodExposure = Math.max(0, this.player.floodExposure - dt * 2);
    }

    this.updateSentries(dt);
    const danger = Math.max(this.floodFraction(), this.sentries.some((s) => s.state === 'hunt') ? 0.8 : 0);
    this.audio.updateMusic(dt, danger);
  }

  updateSentries(dt) {
    for (const sentry of this.sentries) {
      if (sentry.stunned > 0) { sentry.stunned -= dt; sentry.phase += dt * 2; continue; }
      const distToPlayer = Math.hypot(sentry.x - this.player.x, sentry.y - this.player.y);
      const sees = distToPlayer < 5.2 && hasLineOfSight(
        this.maze, Math.floor(sentry.x), Math.floor(sentry.y), this.player.tileX, this.player.tileY);
      if (sees && sentry.state !== 'hunt') {
        this.audio.sentrySpot();
        sentry.spotPause = 0.55; // the '!' telegraph: a beat to turn and run
      }
      sentry.spotPause = Math.max(0, (sentry.spotPause ?? 0) - dt);
      // Fair hunters: they chase only what they can see, then drift home.
      // Breaking line of sight around a corner genuinely shakes them off.
      if (sees) { sentry.memory = 2.5; sentry.lastSeen = [this.player.tileX, this.player.tileY]; }
      else sentry.memory = Math.max(0, (sentry.memory ?? 0) - dt);
      sentry.state = sees ? 'hunt' : (sentry.memory > 0 ? 'stalk' : 'patrol');
      sentry.repath -= dt;
      if (sentry.repath <= 0 || !sentry.path.length) {
        sentry.repath = sentry.state === 'hunt' ? 0.45 : 1.6;
        let target;
        if (sentry.state === 'hunt') target = [this.player.tileX, this.player.tileY];
        else if (sentry.state === 'stalk') target = sentry.lastSeen ?? [sentry.homeX, sentry.homeY];
        else {
          const angle = Math.random() * Math.PI * 2;
          target = [
            Math.max(1, Math.min(this.spec.cols - 2, sentry.homeX + Math.round(Math.cos(angle) * 6))),
            Math.max(1, Math.min(this.spec.rows - 2, sentry.homeY + Math.round(Math.sin(angle) * 6))),
          ];
          if (isWall(this.maze, target[0], target[1])) target = [sentry.homeX, sentry.homeY];
        }
        sentry.path = findPath(this.maze, Math.floor(sentry.x), Math.floor(sentry.y), target[0], target[1]).slice(1);
        sentry.pathIndex = 0;
      }
      if (sentry.path.length && !(sentry.spotPause > 0)) {
        const [tx, ty] = sentry.path[0];
        const dx = tx + 0.5 - sentry.x, dy = ty + 0.5 - sentry.y;
        const d = Math.hypot(dx, dy);
        const speed = sentry.speed * (sentry.state === 'hunt' ? 1.28 : sentry.state === 'stalk' ? 0.95 : 0.55);
        if (d < 0.07) sentry.path.shift();
        else { sentry.x += (dx / d) * speed * dt; sentry.y += (dy / d) * speed * dt; }
      }
      sentry.phase += dt * 6;
      if (distToPlayer < 0.52) this.hurtPlayer('sentry');
    }
  }

  starsForRun() {
    const underPar = this.floorsCleared.filter((f) => f.time <= f.par).length;
    if (this.screen === 'victory' && underPar >= 5 && this.totalGems >= 12) return 3;
    if (this.screen === 'victory' && (underPar >= 2 || this.totalGems >= 8)) return 2;
    if (this.screen === 'victory') return 1;
    return 0;
  }

  formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }
}
