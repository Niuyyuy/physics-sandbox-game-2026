// A small seeded random source (mulberry32). The same seed always gives the
// same yard, the same tower wobble and the same screenshot scenes, which is
// what makes the staged ?shot= frames repeatable.

/** A function returning a fresh number in [0, 1) on every call, from `seed`. */
export function createRandom(seed) {
  let state = (seed | 0) >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seeded value in [min, max), for one-off placements from a random source. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** A seeded pick from a list, for one-off choices from a random source. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}
