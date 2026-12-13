// Deterministic Mulberry32 PRNG for reproducible tactical battles and screenshots.

export function createRng(seed = 101) {
  let state = (seed >>> 0) || 1;

  function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function int(min, max) {
    return min + Math.floor(next() * (max - min + 1));
  }

  function pick(list) {
    return list[Math.floor(next() * list.length)];
  }

  return { next, int, pick, getSeed: () => state };
}
