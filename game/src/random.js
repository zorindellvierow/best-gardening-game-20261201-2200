// A small seeded random generator (mulberry32) so a screenshot seed always grows
// the same garden, and the live game can take a fresh seed each visit.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    /** A float in [0, 1). */
    next,
    /** An integer in [0, max). */
    int(max) {
      return Math.floor(next() * max);
    },
    /** An integer in [min, max]. */
    range(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    /** True with the given probability. */
    chance(p) {
      return next() < p;
    },
    /** One element of the array, or undefined when it is empty. */
    pick(list) {
      return list.length === 0 ? undefined : list[Math.floor(next() * list.length)];
    },
  };
}
