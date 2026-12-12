// Lanternfall Maze — every number the game runs on, in one place.
// 7 named floors, 18 brass keys, 22 sentries, 1 flood that never stops rising.

export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 24, y: 92, w: 856, h: 604 };
export const SIDEBAR = { x: 900, y: 92, w: 356, h: 604 };

export const PALETTE = {
  ink: '#0a1020', panel: '#101a30', panelEdge: '#2b3d63',
  parchment: '#f3e5c3', dimText: '#9db2d8', faintText: '#63779f',
  wallTop: '#4a5f8f', wallFace: '#2c3c63', wallEdge: '#7188b8',
  floorA: '#1b2745', floorB: '#16203a', explored: '#141e36',
  gold: '#ffc94d', goldDeep: '#e08a1e', ember: '#ff7a45',
  flood: '#2e9fd8', floodDeep: '#1668a8', foam: '#bfe9ff',
  heart: '#ff5d73', gem: '#5ef2c8', key: '#ffd94d',
  sentry: '#c86bff', exit: '#7dff8a', chalk: '#ffffff',
};

export const FLOORS = [
  { name: 'The Sunken Gate',   cols: 15, rows: 11, keys: 1, sentries: 0, gems: 6,  braid: 0.10,
    floodDelay: 26, floodEvery: 1.15, par: 30,  hue: 0,
    blurb: 'One brass key. The water is still only thinking about it.' },
  { name: 'Cistern Steps',    cols: 17, rows: 13, keys: 2, sentries: 1, gems: 8,  braid: 0.12,
    floodDelay: 24, floodEvery: 1.05, par: 40,  hue: 1,
    blurb: 'A sentry walks the cistern. It does not like lanterns.' },
  { name: 'The Chalk Gallery', cols: 19, rows: 13, keys: 2, sentries: 2, gems: 9, braid: 0.14,
    floodDelay: 22, floodEvery: 0.98, par: 50,  hue: 2,
    blurb: 'Mark your turns with chalk. Rope back when the flood argues.' },
  { name: 'Drowned Library',  cols: 21, rows: 15, keys: 3, sentries: 3, gems: 11, braid: 0.15,
    floodDelay: 20, floodEvery: 0.92, par: 62, hue: 3,
    blurb: 'Three keys among the shelves. The flood reads over your shoulder.' },
  { name: 'The Bell Shaft',   cols: 23, rows: 15, keys: 3, sentries: 4, gems: 12, braid: 0.16,
    floodDelay: 18, floodEvery: 0.86, par: 72, hue: 4,
    blurb: 'Bombs crack the old walls. Every shortcut costs one.' },
  { name: 'Vault of Tides',   cols: 25, rows: 17, keys: 3, sentries: 5, gems: 14, braid: 0.17,
    floodDelay: 16, floodEvery: 0.80, par: 85, hue: 5,
    blurb: 'Five sentries, three keys, and the tide coming up the stairs.' },
  { name: 'Lanternfall Crown', cols: 27, rows: 19, keys: 4, sentries: 7, gems: 18, braid: 0.18,
    floodDelay: 14, floodEvery: 0.74, par: 105, hue: 6,
    blurb: 'Four keys to the Crown Door. Outrun the whole drowned dark.' },
];

export const PLAYER = {
  radius: 0.30, walkSpeed: 4.6, sprintSpeed: 6.8,
  hearts: 4, lanternTiles: 3.4, exploredLanternTiles: 2.7,
  invulnerableSeconds: 2.0, floodGraceSeconds: 1.1,
};

export const TOOLS = {
  bombsStart: 2, compassStart: 3, chalkMarks: 1,
  score: { gem: 50, key: 150, oil: 25, heart: 25, floorClear: 400, parBonusPerSecond: 10 },
};

export const FLOOR_TINTS = [
  ['#232f4d', '#141d33', '#8a744e'], ['#1f3448', '#12202f', '#7d7a52'],
  ['#2c2748', '#1a1730', '#8a6a7d'], ['#33261a', '#201710', '#9a7d4e'],
  ['#1f3a2c', '#12241b', '#7d8a52'], ['#3a2133', '#241422', '#9a6a7d'],
  ['#3d2c17', '#261b0e', '#a8894e'],
];
