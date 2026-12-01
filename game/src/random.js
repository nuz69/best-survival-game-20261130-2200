// Seeded random number generator (Mulberry32)
// Returns a function that produces deterministic pseudo-random numbers in [0, 1)

export function createRandom(seed = 12345) {
  let s = (seed === undefined || seed === null ? 12345 : Number(seed)) >>> 0;
  // Ensure non-zero seed state
  if (s === 0) s = 0x6d2b79f5;
  const rng = function random() {
    let t = (s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.int = function(min, max) {
    return Math.floor(rng() * (max - min + 1)) + min;
  };
  rng.float = function(min, max) {
    return rng() * (max - min) + min;
  };
  return rng;
}
