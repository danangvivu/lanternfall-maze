// Keyboard and mouse: WASD/arrows walk, click pathfinds, tools on Space/C/Q/E.

export class Input {
  constructor(canvas, game, audio, boardGeometry) {
    this.keys = new Set();
    this.game = game;
    this.audio = audio;
    this.canvas = canvas;
    this.boardGeometry = boardGeometry;
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.keys.delete(event.key.toLowerCase()));
    canvas.addEventListener('pointerdown', (event) => this.onPointer(event));
  }

  get state() {
    const k = this.keys;
    return {
      dx: (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0),
      dy: (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0),
      sprint: k.has('shift'),
    };
  }

  onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    this.keys.add(key);
    this.audio.ensureStarted();
    const game = this.game;
    if (key === 'enter') {
      if (game.screen === 'title' || game.screen === 'gameover') game.startRun();
      else if (game.screen === 'floorclear') game.nextFloor();
      else if (game.screen === 'victory') { game.seed = (game.seed * 1103515245 + 12345) >>> 0; game.startRun(); }
      return;
    }
    if (key === 'h') { game.showHelp = !game.showHelp; return; }
    if (key === 'm') { game.say(game.audio.toggleMute() ? 'Sound off.' : 'Sound on.'); return; }
    if (key === 'p' || key === 'escape') {
      if (game.screen === 'playing') game.paused = !game.paused;
      return;
    }
    if (key === 'r' && (game.screen === 'playing' || game.screen === 'gameover')) {
      const floor = game.floorIndex;
      game.hearts = Math.max(game.hearts, 2);
      game.loadFloor(floor);
      game.screen = 'playing';
      game.paused = false;
      game.say(`Floor ${floor + 1} again — ${game.spec.name}. The flood resets its clock.`);
      return;
    }
    if (game.screen !== 'playing' || game.paused) return;
    if (key === ' ') game.useBomb();
    else if (key === 'c') game.useCompass();
    else if (key === 'q') game.useChalk();
    else if (key === 'e') game.useRope();
    else if (key === 'f') game.useFlare();
  }

  onPointer(event) {
    this.audio.ensureStarted();
    const game = this.game;
    if (game.screen === 'title' || game.screen === 'gameover') { game.startRun(); return; }
    if (game.screen === 'floorclear') { game.nextFloor(); return; }
    if (game.screen === 'victory') { game.seed = (game.seed * 1103515245 + 12345) >>> 0; game.startRun(); return; }
    if (game.screen !== 'playing' || game.paused) return;
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    const geo = this.boardGeometry(game.spec);
    const tileX = Math.floor((px - geo.x) / geo.tile);
    const tileY = Math.floor((py - geo.y) / geo.tile);
    if (game.walkTo(tileX, tileY)) {
      game.particles.burst(tileX + 0.5, tileY + 0.5, 8, '#ffc94d', 1.2, 0.45, 0.5);
    }
  }
}
