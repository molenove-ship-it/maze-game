// Hedge-maze generation and route-finding, pure logic with no DOM: a seeded
// recursive-backtracker carves the corridors, a braid pass knocks extra gaps
// in dead ends so routes can loop, and breadth-first search measures every
// corridor so keys, gems, thorns and wisps land where a run must earn them.
import { pick, randomInt, shuffle } from './random.js';

export const WALL = 1;
export const FLOOR = 0;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Grow one maze. `cols`/`rows` count logical cells; the tile grid is
 * (2*cols+1) x (2*rows+1) with walls on even coordinates. The keeper starts
 * in the south-west cell and the Ember Gate stands in the north-east cell.
 */
export function generateMaze(random, cols, rows, braid) {
  const width = cols * 2 + 1;
  const height = rows * 2 + 1;
  const tiles = new Uint8Array(width * height).fill(WALL);
  const at = (x, y) => y * width + x;

  // Recursive backtracker over the logical cells, iterative so big mazes
  // cannot overflow the stack.
  const visited = new Uint8Array(cols * rows);
  const stack = [[0, rows - 1]];
  visited[(rows - 1) * cols] = 1;
  tiles[at(1, height - 2)] = FLOOR;
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx]) {
        options.push([nx, ny, dx, dy]);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [nx, ny, dx, dy] = pick(random, options);
    tiles[at(cx * 2 + 1 + dx, cy * 2 + 1 + dy)] = FLOOR; // knock the hedge between
    tiles[at(nx * 2 + 1, ny * 2 + 1)] = FLOOR;
    visited[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }

  // Braid: open a share of dead ends into loops, so a wrong turn can still
  // become a shortcut instead of always being a walk back.
  for (let cy = 0; cy < rows; cy += 1) {
    for (let cx = 0; cx < cols; cx += 1) {
      const tx = cx * 2 + 1;
      const ty = cy * 2 + 1;
      let open = 0;
      const closed = [];
      for (const [dx, dy] of DIRS) {
        if (tiles[at(tx + dx, ty + dy)] === FLOOR) open += 1;
        else if (tx + dx * 2 > 0 && ty + dy * 2 > 0 && tx + dx * 2 < width - 1 && ty + dy * 2 < height - 1) {
          closed.push([dx, dy]);
        }
      }
      if (open === 1 && closed.length > 0 && random() < braid) {
        const [dx, dy] = pick(random, closed);
        tiles[at(tx + dx, ty + dy)] = FLOOR;
      }
    }
  }

  const start = { x: 1, y: height - 2 };
  const exit = { x: width - 2, y: 1 };
  return { tiles, width, height, cols, rows, start, exit };
}

export function isWall(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) return true;
  return maze.tiles[y * maze.width + x] === WALL;
}

/** Breadth-first distances (in tiles) from one floor tile; -1 = unreachable. */
export function bfsDistances(maze, from) {
  const dist = new Int32Array(maze.width * maze.height).fill(-1);
  const queue = [from.y * maze.width + from.x];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const index = queue[head];
    const x = index % maze.width;
    const y = (index / maze.width) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.width || ny >= maze.height) continue;
      const next = ny * maze.width + nx;
      if (dist[next] !== -1 || maze.tiles[next] === WALL) continue;
      dist[next] = dist[index] + 1;
      queue.push(next);
    }
  }
  return dist;
}

/** Shortest corridor route between two tiles, as a list of tiles (inclusive). */
export function bfsPath(maze, from, to) {
  const dist = bfsDistances(maze, to);
  const here = dist[from.y * maze.width + from.x];
  if (here < 0) return null;
  const path = [{ x: from.x, y: from.y }];
  let x = from.x;
  let y = from.y;
  while (x !== to.x || y !== to.y) {
    const d = dist[y * maze.width + x];
    let moved = false;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.width || ny >= maze.height) continue;
      if (dist[ny * maze.width + nx] === d - 1) {
        x = nx;
        y = ny;
        moved = true;
        break;
      }
    }
    if (!moved) return null;
    path.push({ x, y });
  }
  return path;
}

/** Every floor tile, shuffled with the seeded generator. */
export function shuffledFloorTiles(random, maze) {
  const floors = [];
  for (let y = 1; y < maze.height - 1; y += 1) {
    for (let x = 1; x < maze.width - 1; x += 1) {
      if (maze.tiles[y * maze.width + x] === FLOOR) floors.push({ x, y });
    }
  }
  return shuffle(random, floors);
}

/**
 * Choose `count` floor tiles at least `minDist` corridor-steps from `from`,
 * spread apart from each other, never on a reserved tile. Farthest-first
 * sampling keeps keys in the maze's far corners instead of one lucky corridor.
 */
export function placeSpread(random, maze, distFrom, count, minDist, reserved, maxDist = Infinity) {
  const taken = new Set(reserved.map((t) => t.y * maze.width + t.x));
  const candidates = shuffledFloorTiles(random, maze)
    .filter((t) => distFrom[t.y * maze.width + t.x] >= minDist
      && distFrom[t.y * maze.width + t.x] <= maxDist && !taken.has(t.y * maze.width + t.x));
  candidates.sort((a, b) => distFrom[b.y * maze.width + b.x] - distFrom[a.y * maze.width + a.x]);
  const chosen = [];
  // Take from the far half, keeping chosen tiles a few corridors apart.
  const pool = candidates.slice(0, Math.max(count * 6, count));
  shuffle(random, pool);
  for (const tile of pool) {
    if (chosen.length >= count) break;
    if (chosen.every((c) => Math.abs(c.x - tile.x) + Math.abs(c.y - tile.y) >= 7)) chosen.push(tile);
  }
  for (const tile of candidates) {
    if (chosen.length >= count) break;
    if (!chosen.includes(tile)) chosen.push(tile);
  }
  return chosen;
}

/** A random floor tile at least `minDist` steps from `from` (wisp patrols). */
export function randomFarTile(random, maze, distFrom, minDist) {
  const floors = shuffledFloorTiles(random, maze)
    .filter((t) => distFrom[t.y * maze.width + t.x] >= minDist);
  if (floors.length === 0) return { x: maze.exit.x, y: maze.exit.y };
  return floors[randomInt(random, floors.length)];
}
