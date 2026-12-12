// The whole run as pure logic, no DOM and no drawing: keeper movement with
// hedge collision, stamina and lantern flare, keys and moonstones, thorn
// patches, patrolling wisps, the explored-map reveal, clock, steps, score
// and the win. step() advances one fixed tick and returns event flags, so
// the browser shell, the screenshot autopilot and the Node tests all drive
// exactly the same rules.
import { KEEPER, LEVELS, SCORE, WISP } from './config.js';
import { bfsDistances, bfsPath, generateMaze, isWall, placeSpread, randomFarTile } from './maze.js';
import { createRandom } from './random.js';

export const EVENT_GEM = 1;
export const EVENT_KEY = 2;
export const EVENT_UNLOCKED = 4;    // last key taken: the Ember Gate opens
export const EVENT_WISP_HIT = 8;
export const EVENT_FLARE = 16;
export const EVENT_LOCKED = 32;     // bumped the gate without every key
export const EVENT_WIN = 64;
export const EVENT_STEP = 128;      // entered a new tile (footstep)

const centre = (tile) => ({ x: tile.x + 0.5, y: tile.y + 0.5 });

/** Seconds a clean run should take: the key route at a brisk walk, plus slack. */
function parSeconds(routeTiles) {
  return Math.round(routeTiles / 4.1 + 14);
}

/**
 * Start a run of maze `levelIndex` (0-based, wraps past the last with the
 * same size but a fresh seed) from `seed`. `carry` keeps score across mazes.
 */
export function createRun(seed, levelIndex = 0, carry = null) {
  const spec = LEVELS[Math.min(levelIndex, LEVELS.length - 1)];
  const random = createRandom((seed ^ Math.imul(levelIndex + 1, 0x85ebca6b)) | 0);
  const maze = generateMaze(random, spec.cols, spec.rows, spec.braid);
  const distStart = bfsDistances(maze, maze.start);
  const solution = bfsPath(maze, maze.start, maze.exit) || [];

  // Keys hide far from the start and apart from each other; the par clock is
  // priced on the honest route start -> each key -> gate.
  const keyReach = Math.round(spec.cols * spec.rows * 0.38);
  const keyTiles = placeSpread(random, maze, distStart, spec.keys, 14, [maze.start, maze.exit], keyReach);
  let routeTiles = solution.length;
  {
    let from = maze.start;
    let total = 0;
    for (const key of [...keyTiles, maze.exit]) {
      const leg = bfsPath(maze, from, key);
      total += leg ? leg.length - 1 : 0;
      from = key;
    }
    routeTiles = Math.max(routeTiles, total);
  }
  const reserved = [maze.start, maze.exit, ...keyTiles];
  const gemTiles = placeSpread(random, maze, distStart, spec.gems, 5, reserved);
  const thornTiles = placeSpread(random, maze, distStart, spec.thorns, 8, [...reserved, ...gemTiles]);
  const thorns = new Set(thornTiles.map((t) => t.y * maze.width + t.x));

  const wisps = [];
  const wispHomes = placeSpread(random, maze, distStart, spec.wisps, 16, reserved);
  for (const home of wispHomes) {
    wisps.push({
      ...centre(home), home, path: null, pathIndex: 0,
      mode: 'patrol', repath: 0, flee: 0, bob: random() * Math.PI * 2,
    });
  }

  const state = {
    seed, levelIndex, spec, maze, random,
    keeper: {
      ...centre(maze.start), facing: 1, moving: false, sprinting: false,
      stamina: KEEPER.staminaMax, winded: false, stun: 0, invulnerable: 0,
      flareCooldown: 0, flareAge: 99, tileX: maze.start.x, tileY: maze.start.y,
    },
    keys: keyTiles.map((tile) => ({ ...tile, taken: false })),
    gems: gemTiles.map((tile) => ({ ...tile, taken: false })),
    thorns, wisps,
    explored: new Uint8Array(maze.width * maze.height),
    exploredCount: 0,
    floorCount: 0,
    elapsed: 0, penalty: 0, steps: 0,
    score: carry ? carry.score : 0,
    totalTime: carry ? carry.totalTime : 0,
    totalSteps: carry ? carry.totalSteps : 0,
    gemsTaken: 0, keysTaken: 0, wispHits: 0,
    par: parSeconds(routeTiles),
    routeTiles,
    won: false, winBonus: 0, rating: 0,
    message: '', messageAge: 99,
    lockedCooldown: 0,
    particles: [],
  };
  for (let i = 0; i < maze.tiles.length; i += 1) if (maze.tiles[i] === 0) state.floorCount += 1;
  revealAround(state, KEEPER.revealRadius);
  return state;
}

/** Mark every tile within `radius` of the keeper as mapped; returns new count. */
export function revealAround(state, radius) {
  const { maze, keeper } = state;
  const r = Math.ceil(radius);
  const cx = Math.floor(keeper.x);
  const cy = Math.floor(keeper.y);
  let fresh = 0;
  for (let y = cy - r; y <= cy + r; y += 1) {
    for (let x = cx - r; x <= cx + r; x += 1) {
      if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) continue;
      const dx = x + 0.5 - keeper.x;
      const dy = y + 0.5 - keeper.y;
      if (dx * dx + dy * dy > radius * radius) continue;
      const index = y * maze.width + x;
      if (!state.explored[index]) {
        state.explored[index] = 1;
        state.exploredCount += 1;
        fresh += 1;
      }
    }
  }
  return fresh;
}

export function exploredPercent(state) {
  return Math.round((state.exploredCount / state.maze.tiles.length) * 100);
}

function collides(state, x, y) {
  const r = KEEPER.radius;
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r);
  const y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      if (!isWall(state.maze, tx, ty)) continue;
      const nearX = Math.max(tx, Math.min(x, tx + 1));
      const nearY = Math.max(ty, Math.min(y, ty + 1));
      const dx = x - nearX;
      const dy = y - nearY;
      if (dx * dx + dy * dy < r * r) return true;
    }
  }
  return false;
}

function burst(state, x, y, kind, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + state.elapsed;
    state.particles.push({
      x, y, kind, age: 0, life: 0.55 + (i % 5) * 0.07,
      vx: Math.cos(angle) * (1.1 + (i % 3) * 0.5),
      vy: Math.sin(angle) * (1.1 + (i % 3) * 0.5) - 0.7,
    });
  }
}

function say(state, message) {
  state.message = message;
  state.messageAge = 0;
}

function stepWisp(state, wisp, dt) {
  const keeper = state.keeper;
  const distToKeeper = Math.hypot(keeper.x - wisp.x, keeper.y - wisp.y);
  wisp.bob += dt * 3.1;
  if (wisp.flee > 0) wisp.flee -= dt;
  wisp.repath -= dt;

  const wantMode = wisp.flee > 0 ? 'flee'
    : distToKeeper < WISP.senseRadius && !state.won ? 'chase' : 'patrol';
  if (wantMode !== wisp.mode || wisp.repath <= 0 || !wisp.path || wisp.pathIndex >= wisp.path.length) {
    wisp.mode = wantMode;
    wisp.repath = wantMode === 'chase' ? 0.45 : 2.5;
    const here = { x: Math.floor(wisp.x), y: Math.floor(wisp.y) };
    let target;
    if (wantMode === 'chase') {
      target = { x: Math.floor(keeper.x), y: Math.floor(keeper.y) };
    } else if (wantMode === 'flee') {
      const away = bfsDistances(state.maze, { x: Math.floor(keeper.x), y: Math.floor(keeper.y) });
      target = randomFarTile(state.random, state.maze, away, 9);
    } else {
      const fromHere = bfsDistances(state.maze, here);
      target = randomFarTile(state.random, state.maze, fromHere, 8);
    }
    wisp.path = bfsPath(state.maze, here, target);
    wisp.pathIndex = wisp.path && wisp.path.length > 1 ? 1 : 0;
  }
  if (!wisp.path || wisp.pathIndex >= wisp.path.length) return;
  const goal = centre(wisp.path[wisp.pathIndex]);
  const dx = goal.x - wisp.x;
  const dy = goal.y - wisp.y;
  const distance = Math.hypot(dx, dy);
  const speed = wisp.mode === 'chase' ? WISP.chaseSpeed
    : wisp.mode === 'flee' ? WISP.fleeSpeed : WISP.patrolSpeed;
  if (distance < 0.06) {
    wisp.pathIndex += 1;
    return;
  }
  const travel = Math.min(distance, speed * dt);
  wisp.x += (dx / distance) * travel;
  wisp.y += (dy / distance) * travel;
}

/**
 * Advance one tick. `input` is {x, y, sprint, flare} with x/y in -1..1.
 * Returns EVENT_* flags for sound, announcements and screen changes.
 */
export function stepRun(state, dt, input) {
  if (state.won) return 0;
  let events = 0;
  const keeper = state.keeper;
  state.elapsed += dt;
  state.messageAge += dt;
  if (state.lockedCooldown > 0) state.lockedCooldown -= dt;
  if (keeper.invulnerable > 0) keeper.invulnerable -= dt;
  if (keeper.flareCooldown > 0) keeper.flareCooldown -= dt;
  keeper.flareAge += dt;

  // Lantern flare: a burst of light that maps a wide ring and scares wisps.
  if (input.flare && keeper.flareCooldown <= 0 && keeper.stun <= 0) {
    keeper.flareCooldown = KEEPER.flareCooldown;
    keeper.flareAge = 0;
    const fresh = revealAround(state, KEEPER.flareRevealRadius);
    state.score += fresh * SCORE.exploredTile;
    for (const wisp of state.wisps) {
      if (Math.hypot(wisp.x - keeper.x, wisp.y - keeper.y) < KEEPER.flareScareRadius) {
        wisp.flee = 3;
        wisp.repath = 0;
      }
    }
    burst(state, keeper.x, keeper.y, 'flare', 14);
    say(state, 'Lantern flare! The map drinks the light.');
    events |= EVENT_FLARE;
  }

  // Movement, axis-separated so the keeper slides along hedges.
  let mx = input.x;
  let my = input.y;
  const length = Math.hypot(mx, my);
  if (length > 1) { mx /= length; my /= length; }
  const onThorns = state.thorns.has(Math.floor(keeper.y) * state.maze.width + Math.floor(keeper.x));
  const wantsSprint = input.sprint && length > 0.1 && !keeper.winded && keeper.stamina > 0;
  keeper.sprinting = wantsSprint && keeper.stun <= 0;
  if (keeper.sprinting) {
    keeper.stamina = Math.max(0, keeper.stamina - KEEPER.staminaDrain * dt);
    if (keeper.stamina <= 0) keeper.winded = true;
  } else {
    keeper.stamina = Math.min(KEEPER.staminaMax, keeper.stamina + KEEPER.staminaRegen * dt);
    if (keeper.winded && keeper.stamina >= KEEPER.staminaFloor) keeper.winded = false;
  }
  keeper.moving = length > 0.1 && keeper.stun <= 0;
  if (keeper.stun > 0) keeper.stun -= dt;
  if (keeper.moving) {
    if (Math.abs(mx) > 0.05) keeper.facing = mx > 0 ? 1 : -1;
    const speed = (keeper.sprinting ? KEEPER.sprintSpeed : KEEPER.walkSpeed)
      * (onThorns ? KEEPER.thornFactor : 1);
    const nextX = keeper.x + mx * speed * dt;
    if (!collides(state, nextX, keeper.y)) keeper.x = nextX;
    const nextY = keeper.y + my * speed * dt;
    if (!collides(state, keeper.x, nextY)) keeper.y = nextY;
  }

  // Steps are counted in tiles entered; the map fills as the lantern passes.
  const tileX = Math.floor(keeper.x);
  const tileY = Math.floor(keeper.y);
  if (tileX !== keeper.tileX || tileY !== keeper.tileY) {
    keeper.tileX = tileX;
    keeper.tileY = tileY;
    state.steps += 1;
    events |= EVENT_STEP;
    const fresh = revealAround(state, KEEPER.revealRadius);
    state.score += fresh * SCORE.exploredTile;
  }

  // Pickups.
  for (const gem of state.gems) {
    if (!gem.taken && Math.hypot(gem.x + 0.5 - keeper.x, gem.y + 0.5 - keeper.y) < 0.55) {
      gem.taken = true;
      state.gemsTaken += 1;
      state.score += SCORE.gem;
      burst(state, gem.x + 0.5, gem.y + 0.5, 'gem', 12);
      say(state, `Moonstone ${state.gemsTaken} of ${state.gems.length}  ·  +${SCORE.gem}`);
      events |= EVENT_GEM;
    }
  }
  for (const key of state.keys) {
    if (!key.taken && Math.hypot(key.x + 0.5 - keeper.x, key.y + 0.5 - keeper.y) < 0.6) {
      key.taken = true;
      state.keysTaken += 1;
      state.score += SCORE.key;
      burst(state, key.x + 0.5, key.y + 0.5, 'key', 16);
      if (state.keysTaken >= state.keys.length) {
        say(state, 'The Ember Gate is open — follow the gold beacon!');
        events |= EVENT_UNLOCKED;
      } else {
        say(state, `Brass key ${state.keysTaken} of ${state.keys.length}  ·  +${SCORE.key}`);
      }
      events |= EVENT_KEY;
    }
  }

  // Wisps patrol, chase and touch.
  for (const wisp of state.wisps) {
    stepWisp(state, wisp, dt);
    if (keeper.invulnerable <= 0
      && Math.hypot(wisp.x - keeper.x, wisp.y - keeper.y) < WISP.touchRadius) {
      keeper.invulnerable = KEEPER.invulnerableSeconds;
      keeper.stun = KEEPER.stunSeconds;
      state.penalty += WISP.timePenalty;
      state.wispHits += 1;
      state.score = Math.max(0, state.score - WISP.scorePenalty);
      burst(state, keeper.x, keeper.y, 'hit', 14);
      say(state, `A wisp brushes past — +${WISP.timePenalty}s on the clock!`);
      events |= EVENT_WISP_HIT;
    }
  }

  // The Ember Gate.
  const exitDist = Math.hypot(state.maze.exit.x + 0.5 - keeper.x, state.maze.exit.y + 0.5 - keeper.y);
  if (exitDist < 0.62) {
    if (state.keysTaken >= state.keys.length) {
      state.won = true;
      const clock = state.elapsed + state.penalty;
      state.winBonus = Math.max(0, Math.round((state.par - clock) * SCORE.parBonusPerSecond));
      state.score += state.winBonus;
      state.rating = clock <= state.par && state.gemsTaken >= Math.ceil(state.gems.length / 2) ? 3
        : clock <= state.par * 1.45 ? 2 : 1;
      burst(state, keeper.x, keeper.y, 'win', 42);
      events |= EVENT_WIN;
    } else if (state.lockedCooldown <= 0) {
      state.lockedCooldown = 2.5;
      say(state, `Locked. The gate wants ${state.keys.length - state.keysTaken} more brass key${state.keys.length - state.keysTaken === 1 ? '' : 's'}.`);
      events |= EVENT_LOCKED;
    }
  }

  // Particles age out.
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 1.6 * dt;
    if (p.age >= p.life) state.particles.splice(i, 1);
  }
  return events;
}

/** Clock as the sidebar shows it: elapsed plus wisp penalties. */
export function clockSeconds(state) {
  return state.elapsed + state.penalty;
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/** Objective line for the sidebar, in the keeper's own priorities. */
export function objectiveText(state) {
  if (state.won) return 'Through the Ember Gate!';
  if (state.keysTaken < state.keys.length) {
    return `Find ${state.keys.length - state.keysTaken} more brass key${state.keys.length - state.keysTaken === 1 ? '' : 's'}`;
  }
  return 'Gate open — to the gold beacon!';
}
