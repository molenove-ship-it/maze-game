// Screenshot scenes behind ?shot=title|play|exit|win. Each one plays the real
// rules forward from a fresh run, steered by a route-finding autopilot that
// walks the corridors to the brass keys and the Ember Gate exactly as a
// player would — so every frame is a moment a real run passes through, and
// the same seed always stages the same frame.
import { STEP } from './config.js';
import { bfsDistances, bfsPath } from './maze.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createRun, stepRun } from './state.js';

/** Greedy honest route: nearest remaining key first, moonstone detours when close, gate last. */
function planRoute(state) {
  const legs = [];
  let from = { x: Math.floor(state.keeper.x), y: Math.floor(state.keeper.y) };
  const keysLeft = state.keys.filter((k) => !k.taken);
  const gemsLeft = state.gems.filter((g) => !g.taken);
  while (keysLeft.length > 0) {
    const dist = bfsDistances(state.maze, from);
    keysLeft.sort((a, b) => dist[a.y * state.maze.width + a.x] - dist[b.y * state.maze.width + b.x]);
    const key = keysLeft.shift();
    // A moonstone within a short detour of the way is worth the walk.
    const nearGem = gemsLeft
      .filter((g) => dist[g.y * state.maze.width + g.x] >= 0 && dist[g.y * state.maze.width + g.x] <= 7)
      .sort((a, b) => dist[a.y * state.maze.width + a.x] - dist[b.y * state.maze.width + b.x])[0];
    if (nearGem) {
      legs.push({ x: nearGem.x, y: nearGem.y });
      gemsLeft.splice(gemsLeft.indexOf(nearGem), 1);
    }
    legs.push({ x: key.x, y: key.y });
    from = key;
  }
  legs.push({ x: state.maze.exit.x, y: state.maze.exit.y });
  return legs;
}

/** One autopilot tick toward the head leg; returns true when the leg is reached. */
function driveTick(state, legs, flare) {
  const target = legs[0];
  const keeperTile = { x: Math.floor(state.keeper.x), y: Math.floor(state.keeper.y) };
  const path = bfsPath(state.maze, keeperTile, target);
  let waypoint = { x: target.x + 0.5, y: target.y + 0.5 };
  if (path && path.length > 1) {
    const stepTile = path[Math.min(2, path.length - 1)];
    waypoint = { x: stepTile.x + 0.5, y: stepTile.y + 0.5 };
  }
  const dx = waypoint.x - state.keeper.x;
  const dy = waypoint.y - state.keeper.y;
  const length = Math.hypot(dx, dy) || 1;
  stepRun(state, STEP, {
    x: dx / length, y: dy / length, sprint: state.keeper.stamina > 30, flare: Boolean(flare),
  });
  const reached = Math.hypot(target.x + 0.5 - state.keeper.x, target.y + 0.5 - state.keeper.y) < 0.45;
  if (reached) legs.shift();
  return reached;
}

function drive(state, legs, stopWhen, maxSeconds = 240) {
  const limit = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < limit; i += 1) {
    if (state.won || legs.length === 0 || stopWhen(state)) break;
    driveTick(state, legs, false);
  }
}

/** A final flare so the frame catches the light ring and the toast. */
function flareForFrame(state) {
  state.keeper.flareCooldown = 0;
  stepRun(state, STEP, { x: 0, y: 0, sprint: false, flare: true });
  for (let i = 0; i < 9; i += 1) stepRun(state, STEP, { x: 0, y: 0, sprint: false, flare: false });
}

/**
 * Stage the named scene for `seed` and return {state, screen, now} ready to
 * paint. Unknown names stage the title.
 */
export function stageShot(name, seed) {
  const state = createRun(seed, 0);
  const legs = planRoute(state);
  if (name === 'play') {
    // Mid-run: moonstones gathered, map filling, clock and steps counting.
    drive(state, legs, (s) => s.elapsed > 12 && s.gemsTaken >= 2);
    flareForFrame(state);
    return { state, screen: SCREEN_PLAY, now: state.elapsed };
  }
  if (name === 'exit') {
    // Every key found, keeper closing on the open, beacon-lit gate.
    drive(state, legs, (s) => s.keysTaken >= s.keys.length
      && Math.hypot(s.maze.exit.x + 0.5 - s.keeper.x, s.maze.exit.y + 0.5 - s.keeper.y) < 3.4);
    flareForFrame(state);
    return { state, screen: SCREEN_PLAY, now: state.elapsed };
  }
  if (name === 'win') {
    drive(state, legs, () => false);
    // Let the win burst bloom behind the panel.
    for (const p of state.particles) {
      p.age += 0.22;
      p.x += p.vx * 0.22;
      p.y += p.vy * 0.22;
    }
    return { state, screen: SCREEN_WIN, now: state.elapsed + 0.4 };
  }
  // Title: a few honest seconds in, so the map and counters already live
  // behind the how-to-play panel.
  drive(state, legs, (s) => s.elapsed > 7);
  return { state, screen: SCREEN_TITLE, now: state.elapsed };
}
