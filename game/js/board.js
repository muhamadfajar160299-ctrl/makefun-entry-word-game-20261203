// LEXOMANCY v3 — the board: a 6x6 grid of letters, the words it holds,
// and the swaps that spell them. No DOM here: this file only knows letters.

const BOARD_SIZE = 6;
const MIN_WORD = 3;
const MAX_WORD = 6;

// Letter weights, roughly English frequency. Rare letters (Q Z J X) only
// join the refill pool at higher levels, so the opening board stays kind.
const LETTER_BAG = [
  ['E', 12], ['A', 9], ['I', 9], ['O', 8], ['N', 7], ['R', 7], ['T', 7],
  ['L', 6], ['S', 6], ['U', 6], ['D', 5], ['G', 4], ['B', 3], ['C', 3],
  ['M', 3], ['P', 3], ['F', 2], ['H', 2], ['V', 2], ['W', 2], ['Y', 2],
  ['K', 1],
];
const RARE_BAG = [['Q', 1], ['Z', 1], ['J', 1], ['X', 1]];

function pickLetter(level, rainVowels) {
  if (rainVowels) {
    const vowels = ['A', 'E', 'I', 'O', 'U'];
    return vowels[Math.floor(Math.random() * vowels.length)];
  }
  let bag = LETTER_BAG;
  if (level >= 3) bag = LETTER_BAG.concat(RARE_BAG);
  let total = 0;
  for (const [, w] of bag) total += w;
  let roll = Math.random() * total;
  for (const [letter, w] of bag) {
    roll -= w;
    if (roll <= 0) return letter;
  }
  return 'E';
}

function emptyGrid() {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
}

function gridLetters(grid) {
  return grid.map((row) => row.join(''));
}

function gridCopy(grid) {
  return grid.map((row) => row.slice());
}

// All words on the board: every maximal filled run of 3-6 letters in a row
// or column that is a real word, plus the longest real sub-word inside a
// longer run (so FIRE inside FIREX still counts). Returns
// [{ word, cells: [[r, c], ...], horizontal: true|false }].
function findWords(grid) {
  const found = [];
  const seen = new Set();
  const scanRun = (letters, cells, horizontal) => {
    // Walk the run left to right, taking the longest real word at each
    // spot, so CATDOG clears as CAT + DOG and FIREX clears as FIRE.
    let i = 0;
    while (i < letters.length) {
      let matched = null;
      for (let len = Math.min(MAX_WORD, letters.length - i); len >= MIN_WORD; len--) {
        const word = letters.slice(i, i + len);
        if (WORD_SET.has(word)) { matched = { word, len }; break; }
      }
      if (matched) {
        const wordCells = cells.slice(i, i + matched.len);
        const key = wordCells.map(([r, c]) => `${r},${c}`).join('|');
        if (!seen.has(key)) {
          seen.add(key);
          found.push({ word: matched.word, cells: wordCells, horizontal });
        }
        i += matched.len;
      } else {
        i++;
      }
    }
  };
  for (let r = 0; r < BOARD_SIZE; r++) {
    const row = grid[r];
    let start = 0;
    while (start < BOARD_SIZE) {
      if (row[start] === null) { start++; continue; }
      let end = start;
      while (end < BOARD_SIZE && row[end] !== null) end++;
      const letters = row.slice(start, end).join('');
      const cells = [];
      for (let c = start; c < end; c++) cells.push([r, c]);
      scanRun(letters, cells, true);
      start = end;
    }
  }
  for (let c = 0; c < BOARD_SIZE; c++) {
    let start = 0;
    while (start < BOARD_SIZE) {
      if (grid[start][c] === null) { start++; continue; }
      let end = start;
      while (end < BOARD_SIZE && grid[end][c] !== null) end++;
      let letters = '';
      const cells = [];
      for (let r = start; r < end; r++) { letters += grid[r][c]; cells.push([r, c]); }
      scanRun(letters, cells, false);
      start = end;
    }
  }
  return found;
}

function adjacent(a, b) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
}

// The best legal swap on this board, or null. Preference: a word that
// completes the grimoire first (ARCANE when ready, then an uncast spell),
// then any spell word, then the longest word. `prefer` is a Set of words
// to favour, in order, and `arcaneReady` puts ARCANE at the very front.
function findBestMove(grid, prefer) {
  const prefList = prefer ? [...prefer] : [];
  let best = null;
  let bestRank = -1;
  const rankOf = (word) => {
    const at = prefList.indexOf(word);
    if (at >= 0) return 1000 - at;
    if (isSpellWord(word)) return 500;
    return word.length * 10;
  };
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const r2 = r + dr;
        const c2 = c + dc;
        if (r2 >= BOARD_SIZE || c2 >= BOARD_SIZE) continue;
        const trial = gridCopy(grid);
        const tmp = trial[r][c];
        trial[r][c] = trial[r2][c2];
        trial[r2][c2] = tmp;
        const words = findWords(trial);
        for (const w of words) {
          const rank = rankOf(w.word);
          if (rank > bestRank) {
            bestRank = rank;
            best = { a: [r, c], b: [r2, c2], word: w.word };
          }
        }
      }
    }
  }
  return best;
}

function hasMove(grid) {
  return findBestMove(grid, null) !== null;
}

// Hide one spell word in the board, one swap away from being cast:
// the word's letters sit in a row with the last two transposed, so a
// single swap completes it. Every round opens with a spell to chase.
function seedSpell(grid) {
  const word = SPELL_ORDER[Math.floor(Math.random() * SPELL_ORDER.length)];
  const letters = word.split('');
  const last = letters.length - 1;
  const tmp = letters[last];
  letters[last] = letters[last - 1];
  letters[last - 1] = tmp;
  const r = Math.floor(Math.random() * BOARD_SIZE);
  const c0 = Math.floor(Math.random() * (BOARD_SIZE - letters.length + 1));
  for (let i = 0; i < letters.length; i++) grid[r][c0 + i] = letters[i];
}

// A fresh board that already holds at least one opening move.
function newBoard(level) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const grid = emptyGrid();
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) grid[r][c] = pickLetter(level, false);
    }
    seedSpell(grid);
    if (hasMove(grid)) return grid;
  }
  // Fallback: force an opening word into the top row.
  const grid = emptyGrid();
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) grid[r][c] = pickLetter(level, false);
  }
  const opener = 'CAT';
  for (let c = 0; c < opener.length; c++) grid[0][c] = opener[c];
  seedSpell(grid);
  return grid;
}

// Drop letters into the gaps, then refill the top with fresh letters.
// `rainVowels` makes the fresh letters vowels only (RAIN's gift).
// Refills also plant spell fragments: when a column has three or more
// empty cells, sometimes the lowest three fill with the start of a
// random spell word instead of random letters, so the board keeps
// offering a spell to complete instead of leaving the grimoire empty.
function settleBoard(grid, level, rainVowels) {
  for (let c = 0; c < BOARD_SIZE; c++) {
    let write = BOARD_SIZE - 1;
    for (let r = BOARD_SIZE - 1; r >= 0; r--) {
      if (grid[r][c] !== null) {
        grid[write][c] = grid[r][c];
        if (write !== r) grid[r][c] = null;
        write--;
      }
    }
    const empty = write + 1; // rows 0..write are empty
    let planted = false;
    if (empty >= 3 && Math.random() < 0.4) {
      const word = SPELL_ORDER[Math.floor(Math.random() * SPELL_ORDER.length)];
      const frag = word.split('').slice(0, 3);
      for (let i = 0; i < 3; i++) grid[write - 2 + i][c] = frag[i];
      planted = true;
    }
    for (let r = write; r >= 0; r--) {
      if (planted && r >= write - 2) continue;
      grid[r][c] = pickLetter(level, rainVowels);
    }
  }
}

// Shuffle the whole board (WIND), keeping at least one legal move.
function shuffleBoard(grid, level) {
  for (let attempt = 0; attempt < 200; attempt++) {
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) grid[r][c] = pickLetter(level, false);
    }
    if (hasMove(grid)) return;
  }
}
