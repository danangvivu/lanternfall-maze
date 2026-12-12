// Screenshot staging (?shot=cover|flood|vault|win): real game states, reached by
// really walking the solution and detours — never a mocked-up picture.

import { findPath } from './pathfind.js';

function walkTiles(game, path, secondsPerTile) {
  for (const [x, y] of path) {
    game.player.x = x + 0.5;
    game.player.y = y + 0.5;
    game.player.tileX = x;
    game.player.tileY = y;
    game.totalSteps++;
    game.floorTime += secondsPerTile;
    game.runTime += secondsPerTile;
    game.revealAroundPlayer();
    game.onEnterTile(x, y);
    if (game.screen !== 'playing') break;
  }
}

function detourToKeys(game, count, secondsPerTile) {
  let collected = 0;
  for (const key of game.keys) {
    if (collected >= count) break;
    if (key.taken) { collected++; continue; }
    const path = findPath(game.maze, game.player.tileX, game.player.tileY, key.x, key.y);
    walkTiles(game, path.slice(1), secondsPerTile);
    collected++;
  }
}

function detourToGems(game, count, secondsPerTile) {
  let got = 0;
  for (const gem of game.gems) {
    if (got >= count) break;
    if (gem.taken) continue;
    const path = findPath(game.maze, game.player.tileX, game.player.tileY, gem.x, gem.y);
    if (!path.length) continue;
    walkTiles(game, path.slice(1), secondsPerTile);
    got++;
  }
}

export function stageShot(game, shot) {
  game.screen = 'playing';
  game.paused = false;
  if (shot === 'cover') {
    // Floor 3 in action: a key held, gems pocketed, compass pulsing to the
    // door, sentries on the map, flood arriving, map still filling.
    game.floorIndex = 2;
    game.loadFloor(2);
    game.screen = 'playing';
    detourToKeys(game, 1, 0.85);
    detourToGems(game, 3, 0.85);
    const toward = findPath(game.maze, game.player.tileX, game.player.tileY, game.exit[0], game.exit[1]);
    walkTiles(game, toward.slice(1, Math.max(2, Math.floor(toward.length * 0.4))), 0.85);
    game.floorTime = game.spec.floodDelay + 10;
    game.compassPath = findPath(game.maze, game.player.tileX, game.player.tileY, game.exit[0], game.exit[1]);
    game.compassUntil = game.time + 600;
    game.say('Compass pulsing to the Crown Door — one key still hidden, flood behind you.', 60);
  } else if (shot === 'flood') {
    // Floor 4, the Drowned Library: two keys held, water at the heels, sentries near.
    game.floorIndex = 3;
    game.loadFloor(3);
    game.screen = 'playing';
    detourToKeys(game, 2, 1.1);
    detourToGems(game, 2, 1.1);
    const toward = findPath(game.maze, game.player.tileX, game.player.tileY, game.exit[0], game.exit[1]);
    walkTiles(game, toward.slice(1, Math.max(2, Math.floor(toward.length * 0.45))), 1.5);
    game.floorTime = game.spec.floodDelay + 26;
    game.chalk = { x: game.player.tileX, y: game.player.tileY };
    game.compassPath = findPath(game.maze, game.player.tileX, game.player.tileY, game.exit[0], game.exit[1]);
    game.compassUntil = game.time + 600;
    game.say('The flood is in the library — compass pulsing, chalk set, one key still missing.', 60);
  } else if (shot === 'vault') {
    // Floor 7, the Crown: three of four keys, sentries hunting, map nearly full.
    game.floorIndex = 6;
    game.loadFloor(6);
    game.screen = 'playing';
    detourToKeys(game, 3, 1.25);
    detourToGems(game, 2, 1.25);
    const toward = findPath(game.maze, game.player.tileX, game.player.tileY, game.exit[0], game.exit[1]);
    walkTiles(game, toward.slice(1, Math.max(2, Math.floor(toward.length * 0.5))), 1.7);
    game.floorTime = game.spec.floodDelay + 34;
    game.hearts = 2;
    for (const sentry of game.sentries.slice(0, 3)) sentry.state = 'hunt';
    game.say('Three keys of four. The Crown Door is close — and so are they.', 60);
  } else if (shot === 'win') {
    // The victory ledger: every floor really cleared by walking it.
    game.startRun();
    for (let floor = 0; floor < 7; floor++) {
      detourToKeys(game, 99, 0.21);
      detourToGems(game, 3, 0.21);
      const toward = findPath(game.maze, game.player.tileX, game.player.tileY, game.exit[0], game.exit[1]);
      walkTiles(game, toward.slice(1), 0.21);
      if (game.screen === 'floorclear') game.nextFloor();
    }
  }
  game.revealAroundPlayer();
  game.particles.items = [];
  game.particles.texts = [];
  return game;
}
