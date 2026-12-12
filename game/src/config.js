// Emberwick tuning: every number and colour the maze, keeper and wisps use.
// The stage is a fixed 1280x720 logical field: a scrolling maze view on the
// left and a parchment sidebar (map, clock, counters) on the right.
export const STAGE = { width: 1280, height: 720 };
export const VIEW = { x: 0, y: 0, width: 968, height: 720 };
export const SIDEBAR = { x: 968, width: 312 };
export const TILE = 46;                 // pixels per maze tile in the main view
export const STEP = 1 / 60;             // fixed simulation step, seconds

export const KEEPER = {
  radius: 0.30,                         // collision circle, in tiles
  walkSpeed: 4.35,                      // tiles per second
  sprintSpeed: 6.55,
  thornFactor: 0.52,                    // speed multiplier inside thorn patches
  staminaMax: 100,
  staminaDrain: 30,                     // per second while sprinting
  staminaRegen: 21,                     // per second while not sprinting
  staminaFloor: 14,                     // must recover past this to sprint again
  revealRadius: 2.9,                   // tiles of map the lantern uncovers
  flareRevealRadius: 5.2,
  flareCooldown: 6,                     // seconds between lantern flares
  flareScareRadius: 4.6,
  stunSeconds: 0.65,
  invulnerableSeconds: 2.2,
};

export const WISP = {
  patrolSpeed: 1.85,
  chaseSpeed: 2.95,
  fleeSpeed: 3.6,
  senseRadius: 4.4,                     // tiles at which a wisp notices you
  touchRadius: 0.52,
  timePenalty: 5,                       // seconds a wisp's touch adds to the clock
  scorePenalty: 60,
};

// One row per maze in the night's rounds; later mazes grow, lock harder and
// patrol thicker. cols/rows count logical cells (tiles are 2n+1).
export const LEVELS = [
  { name: 'First Hedge', cols: 17, rows: 12, keys: 2, gems: 14, wisps: 3, thorns: 7, braid: 0.34 },
  { name: 'Thorn Hollow', cols: 20, rows: 14, keys: 2, gems: 18, wisps: 4, thorns: 11, braid: 0.30 },
  { name: 'The Long Dark', cols: 23, rows: 16, keys: 3, gems: 22, wisps: 5, thorns: 15, braid: 0.27 },
  { name: 'Wispwood Deep', cols: 26, rows: 18, keys: 3, gems: 26, wisps: 6, thorns: 19, braid: 0.24 },
  { name: 'Emberwick Heart', cols: 30, rows: 20, keys: 4, gems: 32, wisps: 8, thorns: 25, braid: 0.22 },
];

export const SCORE = { gem: 100, key: 250, exploredTile: 1, parBonusPerSecond: 12 };

export const PALETTE = {
  night: '#0b1026',
  nightDeep: '#070b1c',
  path: '#2c3350',
  pathAlt: '#313a5c',
  pathEdge: '#454f78',
  hedge: '#173d2c',
  hedgeTop: '#1f5c3d',
  hedgeLeaf: '#2e8a57',
  hedgeGlow: '#57c47e',
  parchment: '#f3e3bc',
  parchmentDim: '#cdb586',
  ink: '#2a2118',
  gold: '#ffc94d',
  goldDeep: '#e08a1e',
  ember: '#ff9a3d',
  cloak: '#b8452e',
  cloakDark: '#8c3220',
  scarf: '#ffd166',
  skin: '#f2c79b',
  wisp: '#7fe7ff',
  wispDeep: '#2b7fd4',
  gem: '#6ff2c8',
  gemDeep: '#18a87c',
  thorn: '#7a4a8c',
  danger: '#ff6b5e',
  text: '#f6ecd4',
  muted: '#a9b4d6',
  panel: 'rgba(13,17,38,0.92)',
  panelEdge: '#5a6aa8',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'emberwick.best';
