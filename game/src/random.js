// Seeded randomness (mulberry32 plus helpers): the same seed grows the same
// hedge, hides the same keys and deals the same wisps, which is what makes
// the screenshot scenes and the Node tests repeatable.
export function createRandom(seed) {
  let a = (seed | 0) || 0x9e3779b9;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, bound). */
export function randomInt(random, bound) {
  return Math.floor(random() * bound);
}

/** Pick one element of a non-empty list. */
export function pick(random, list) {
  return list[randomInt(random, list.length)];
}

/** In-place Fisher-Yates shuffle driven by the seeded generator. */
export function shuffle(random, list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = randomInt(random, i + 1);
    const held = list[i];
    list[i] = list[j];
    list[j] = held;
  }
  return list;
}

/** Stable 0..1 hash of a tile coordinate, for leaf speckle that never flickers. */
export function tileHash(x, y, salt = 0) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 7, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
