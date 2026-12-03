// WORDLOOM config — one place for every tuning knob.
export const CONFIG = {
  GRID: 6,                 // 6x6 board
  ROUND_SECONDS: 120,      // one full game
  RUSH_SECONDS: 20,        // last 20s: double points
  COMBO_WINDOW_MS: 4000,   // clears inside this window raise the combo
  MIN_WORD: 3,             // shortest word that clears
  MAX_WORD: 6,             // longest word the board can hold
  MEGA_MIN: 6,             // a 6-letter word is a MEGA WORD
  MEGA_BONUS: 50,          // extra points for a MEGA WORD
  POINTS_PER_LETTER: 10,   // base points per letter of a cleared word
  RUSH_MULT: 2,            // points multiplier during RUSH
  // Letter weights (Scrabble-like frequency, vowels boosted so words form).
  LETTER_WEIGHTS: {
    E: 12, A: 9, I: 9, O: 8, N: 6, R: 6, T: 6, L: 4, S: 4, U: 4, D: 4,
    G: 3, B: 2, C: 2, M: 2, P: 2, F: 2, H: 2, V: 2, W: 2, Y: 2, K: 1,
    J: 1, X: 1, Q: 1, Z: 1,
  },
  // Words the board plants at the start so the first moves are always there.
  SEED_WORDS: ["CAT", "DOG", "SUN", "STAR", "MOON", "FISH", "BIRD", "CAKE", "GAME", "WORD", "PLAY", "BOOK", "TREE", "RAIN", "WIND", "FIRE", "GOLD", "BLUE", "FAST", "JUMP", "KING", "LOVE", "TIME", "ROAD", "SONG", "BEAR", "LION", "ROSE", "STAR"],
};

// Seeded RNG (mulberry32) — deterministic boards from ?seed=.
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickWeighted(rng, weights) {
  let total = 0;
  for (const k in weights) total += weights[k];
  let roll = rng() * total;
  for (const k in weights) {
    roll -= weights[k];
    if (roll <= 0) return k;
  }
  return "E";
}
