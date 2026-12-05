// LEXOMANCY — configuration: one job, every tunable number of the game.
// Board, clock, scoring, combo, levels and the six spell words live here
// so the rest of the game reads them instead of hiding magic numbers.
export const ROWS = 6;
export const COLS = 6;
export const MIN_WORD = 3;
export const MAX_WORD = 6;
export const TIME_LIMIT = 120; // seconds per game
export const RUSH_AT = 20; // last 20 seconds: double points
export const POINTS_PER_LETTER = 10;
export const MEGA_LEN = 6; // a 6-letter word is a MEGA WORD
export const MEGA_BONUS = 50;
export const COMBO_WINDOW_MS = 4000; // clears closer than this build combo
export const MAX_COMBO = 12;
export const CLEAR_HOLD_MS = 900; // cleared tiles glow before they fall
export const CASCADE_LIMIT = 5; // refills may chain this many times

// Score thresholds that open the next level. Each level drops rarer
// letters (Q, Z, J, X) into the refill bag.
export const LEVELS = [0, 1000, 2500, 4500, 7000];

// The six spell words. Spelling one casts its effect on the board.
// effect: what game.js does. bonus: flat points on top of the word.
// blurb: the one line the Spellbook shows the player.
export const SPELLS = {
  FIRE: { effect: 'burnRow', bonus: 50, blurb: 'burns the whole row' },
  RAIN: { effect: 'vowelRain', bonus: 30, blurb: 'next refill is all vowels' },
  FROST: { effect: 'freeze', bonus: 30, blurb: '+15 seconds on the clock' },
  WIND: { effect: 'shuffle', bonus: 30, blurb: 'shuffles the board, free' },
  GOLD: { effect: 'golden', bonus: 30, blurb: 'your next word scores triple' },
  BOMB: { effect: 'blast', bonus: 30, blurb: 'blasts a 3 x 3 block' },
};
