// LEXOMANCY — the board: pure grid logic, no DOM. A board is a 6x6
// array of single letters. This file knows how to build one, swap two
// touching tiles, find the real words on it, and clear + refill it.
// Everything here is deterministic given the rng, so a seed replays
// the same board — that is how the screenshots are reproducible.
import { ROWS, COLS, MIN_WORD, MAX_WORD } from './config.js';
import { WORD_SET, drawLetter, makeRng } from './words.js';

// A found word: its text, its direction, and the cells it covers.
export function findWords(grid) {
  const found = [];
  const take = (word, cells, dir) => {
    if (word.length < MIN_WORD || word.length > MAX_WORD) return;
    if (!WORD_SET.has(word)) return;
    found.push({ word, cells, dir });
  };
  // Rows, left to right: at each start take the longest real word.
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      let word = '';
      for (let len = 1; len <= MAX_WORD && c + len <= COLS; len++) {
        word += grid[r][c + len - 1];
        if (len >= MIN_WORD) take(word, Array.from({ length: len }, (_, i) => ({ r, c: c + i })), 'row');
      }
    }
  }
  // Columns, top to bottom, same rule.
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      let word = '';
      for (let len = 1; len <= MAX_WORD && r + len <= ROWS; len++) {
        word += grid[r + len - 1][c];
        if (len >= MIN_WORD) take(word, Array.from({ length: len }, (_, i) => ({ r: r + i, c })), 'col');
      }
    }
  }
  // Longest first, and never count the same cell twice.
  found.sort((a, b) => b.word.length - a.word.length);
  const used = new Set();
  const kept = [];
  for (const w of found) {
    const key = (cell) => `${cell.r},${cell.c}`;
    if (w.cells.some((cell) => used.has(key(cell)))) continue;
    w.cells.forEach((cell) => used.add(key(cell)));
    kept.push(w);
  }
  return kept;
}

export function swapCells(grid, r1, c1, r2, c2) {
  const t = grid[r1][c1];
  grid[r1][c1] = grid[r2][c2];
  grid[r2][c2] = t;
}

// Every swap a player could make, as [r1, c1, r2, c2].
export function allSwaps() {
  const out = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (c + 1 < COLS) out.push([r, c, r, c + 1]);
      if (r + 1 < ROWS) out.push([r, c, r + 1, c]);
    }
  }
  return out;
}

// True when some single swap spells a word.
export function hasMove(grid) {
  for (const [r1, c1, r2, c2] of allSwaps()) {
    swapCells(grid, r1, c1, r2, c2);
    const ok = findWords(grid).length > 0;
    swapCells(grid, r1, c1, r2, c2);
    if (ok) return true;
  }
  return false;
}

// The first swap that spells a word, or null when the board is stuck.
export function firstGoodSwap(grid) {
  for (const [r1, c1, r2, c2] of allSwaps()) {
    swapCells(grid, r1, c1, r2, c2);
    const words = findWords(grid);
    swapCells(grid, r1, c1, r2, c2);
    if (words.length > 0) return { swap: [r1, c1, r2, c2], words };
  }
  return null;
}

function randomGrid(rng, level) {
  const grid = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) row.push(drawLetter(rng, level));
    grid.push(row);
  }
  return grid;
}

// Plant a word in a row with its last two letters swapped, so one swap
// completes it. Used when a random board refuses to open, and for the
// ?spell= screenshot board.
function plantWord(grid, word, rng) {
  const r = Math.floor(rng() * ROWS);
  const c = Math.floor(rng() * (COLS - word.length + 1));
  const letters = word.split('');
  const last = letters.length - 1;
  const t = letters[last];
  letters[last] = letters[last - 1];
  letters[last - 1] = t;
  for (let i = 0; i < letters.length; i++) grid[r][c + i] = letters[i];
  return { r, c };
}

// A fresh board that always opens with a move. Random boards first;
// when none opens after 40 tries, a word is planted by hand.
export function createBoard(seed, level) {
  const rng = makeRng(seed);
  let grid = randomGrid(rng, level);
  let tries = 0;
  while (!hasMove(grid) && tries < 40) {
    grid = randomGrid(rng, level);
    tries++;
  }
  if (!hasMove(grid)) {
    const words = ['FIRE', 'RAIN', 'WIND', 'GOLD', 'BOMB', 'CAKE', 'FISH', 'MOON'];
    plantWord(grid, words[Math.floor(rng() * words.length)], rng);
  }
  return { grid, rng };
}

// A board built for one screenshot: the given spell word sits one swap
// away, so the driver can cast it on demand.
export function createSpellBoard(seed, level, spellWord) {
  const { grid, rng } = createBoard(seed, level);
  plantWord(grid, spellWord, rng);
  return { grid, rng };
}

// Drop the letters above each cleared cell down, and draw fresh letters
// at the top. vowelsOnly fills the new letters with vowels (RAIN).
export function refill(grid, cells, rng, level, vowelsOnly) {
  const cleared = new Set(cells.map((cell) => `${cell.r},${cell.c}`));
  for (let c = 0; c < COLS; c++) {
    const kept = [];
    for (let r = ROWS - 1; r >= 0; r--) {
      if (!cleared.has(`${r},${c}`)) kept.push(grid[r][c]);
    }
    let r = ROWS - 1;
    for (const letter of kept) {
      grid[r][c] = letter;
      r--;
    }
    while (r >= 0) {
      grid[r][c] = drawLetter(rng, level, vowelsOnly);
      r--;
    }
  }
}

// Shuffle every letter in place (WIND, and the manual Shuffle button).
export function shuffleBoard(grid, rng, level) {
  const letters = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) letters.push(grid[r][c]);
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = letters[i];
    letters[i] = letters[j];
    letters[j] = t;
  }
  let i = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) grid[r][c] = letters[i++];
  if (!hasMove(grid)) {
    const words = ['FIRE', 'RAIN', 'WIND', 'GOLD', 'BOMB', 'CAKE', 'FISH', 'MOON'];
    plantWord(grid, words[Math.floor(rng() * words.length)], rng);
  }
}
