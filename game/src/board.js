// WORDLOOM board — the 6x6 letter grid, swaps, word scanning, clears, refills.
import { CONFIG, mulberry32, pickWeighted } from "./config.js";
import { WORDS } from "./words.js";

const N = CONFIG.GRID;

export class Board {
  constructor(seed) {
    this.rng = mulberry32(seed >>> 0 || (Math.random() * 1e9) | 0);
    this.grid = [];
    for (let r = 0; r < N; r++) this.grid.push(new Array(N).fill(""));
    this.seedGrid();
  }

  // Fill the board so it starts with NO complete word on it — words only
  // form when the player swaps — but at least one swap always makes a word.
  // The opening move is planted one swap away: e.g. C A [x] T in a row,
  // so swapping the two right tiles spells CAT.
  seedGrid() {
    // 1. Random fill.
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) this.grid[r][c] = this.randomLetter();
    }
    // 2. Scrub any word that formed by chance: re-roll one letter of each
    //    found word until the board is clean.
    for (let guard = 0; guard < 200 && this.findWords().length > 0; guard++) {
      for (const w of this.findWords()) {
        const cell = w.cells[Math.floor(this.rng() * w.cells.length)];
        this.grid[cell.r][cell.c] = this.randomLetter();
      }
    }
    // 3. If no move exists, plant a one-swap-away word and re-verify.
    const words = [...CONFIG.SEED_WORDS];
    for (let i = words.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [words[i], words[j]] = [words[j], words[i]];
    }
    for (let attempt = 0; attempt < 40 && !this.hasMove(); attempt++) {
      const w = words[attempt % words.length].slice(0, 3); // 3-letter plant
      const horiz = this.rng() < 0.5;
      const r = Math.floor(this.rng() * N);
      const c = Math.floor(this.rng() * (N - 3));
      // Pattern: W[0] W[1] X W[2]  (swap the last two -> word)
      const cells = [];
      for (let k = 0; k < 4; k++) {
        cells.push(horiz ? { r, c: c + k } : { r: c + k, c: r });
      }
      const saved = cells.map(({ r, c }) => this.grid[r][c]);
      this.grid[cells[0].r][cells[0].c] = w[0];
      this.grid[cells[1].r][cells[1].c] = w[1];
      this.grid[cells[2].r][cells[2].c] = this.randomLetter();
      this.grid[cells[3].r][cells[3].c] = w[2];
      // Keep it only if the board is still clean AND the plant made a move.
      const swapMakesWord = (() => {
        this.swap(cells[2].r, cells[2].c, cells[3].r, cells[3].c);
        const ok = this.findWords().some((f) => f.word === w);
        this.swap(cells[2].r, cells[2].c, cells[3].r, cells[3].c);
        return ok;
      })();
      if (this.findWords().length > 0 || !swapMakesWord) {
        cells.forEach(({ r, c }, i) => { this.grid[r][c] = saved[i]; });
      }
    }
    // 4. Last resort: if the board is still move-less, force CAT one-swap-away
    //    on the top row after scrubbing that row clean.
    if (!this.hasMove()) {
      for (let c = 0; c < 4; c++) this.grid[0][c] = "QXZJ"[c];
      this.grid[0][0] = "C"; this.grid[0][1] = "A";
      this.grid[0][2] = "Q"; this.grid[0][3] = "T";
      if (this.findWords().length > 0) this.grid[0][2] = "Z";
    }
  }

  randomLetter() {
    return pickWeighted(this.rng, CONFIG.LETTER_WEIGHTS);
  }

  letter(r, c) { return this.grid[r][c]; }

  inBounds(r, c) { return r >= 0 && r < N && c >= 0 && c < N; }

  isAdjacent(r1, c1, r2, c2) {
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
  }

  swap(r1, c1, r2, c2) {
    const t = this.grid[r1][c1];
    this.grid[r1][c1] = this.grid[r2][c2];
    this.grid[r2][c2] = t;
  }

  // Scan every row (left->right) and column (top->bottom) for contiguous
  // runs of 3+ letters that are real words. Returns [{word, cells, dir}].
  // A run longer than a word is split: the longest valid word wins per run.
  findWords() {
    const found = [];
    const seen = new Set();
    const scanLine = (cells) => {
      // cells: array of {r, c} in reading order; letters form a string.
      const s = cells.map(({ r, c }) => this.grid[r][c]).join("");
      // Try every contiguous slice of length 3..6, longest first.
      for (let len = CONFIG.MAX_WORD; len >= CONFIG.MIN_WORD; len--) {
        for (let i = 0; i + len <= s.length; i++) {
          const w = s.slice(i, i + len);
          if (!WORDS.has(w.toLowerCase())) continue;
          const key = cells.slice(i, i + len).map(({ r, c }) => r + "," + c).join("|");
          if (seen.has(key)) continue;
          // Skip if this word is inside a longer word already found on this line.
          let inside = false;
          for (const f of found) {
            if (f.lineKey === cells.map(({ r, c }) => r + "," + c).join("|")) {
              const fs = f.cells[0], fe = f.cells[f.cells.length - 1];
              const cs = cells[i], ce = cells[i + len - 1];
              const fStart = cells.findIndex(({ r, c }) => r === fs.r && c === fs.c);
              const fEnd = cells.findIndex(({ r, c }) => r === fe.r && c === fe.c);
              if (i >= fStart && i + len - 1 <= fEnd) { inside = true; break; }
            }
          }
          if (inside) continue;
          seen.add(key);
          found.push({
            word: w,
            cells: cells.slice(i, i + len),
            dir: cells.length > 1 && cells[0].r === cells[1].r ? "row" : "col",
            lineKey: cells.map(({ r, c }) => r + "," + c).join("|"),
          });
        }
      }
    };
    for (let r = 0; r < N; r++) {
      scanLine(Array.from({ length: N }, (_, c) => ({ r, c })));
    }
    for (let c = 0; c < N; c++) {
      scanLine(Array.from({ length: N }, (_, r) => ({ r, c })));
    }
    return found;
  }

  // Clear the given words' cells, drop tiles above, refill from the top.
  // Returns the list of cells that were cleared (for animation).
  clearAndRefill(words) {
    const cleared = [];
    const clearSet = new Set();
    for (const w of words) {
      for (const { r, c } of w.cells) {
        const k = r + "," + c;
        if (!clearSet.has(k)) { clearSet.add(k); cleared.push({ r, c }); }
      }
    }
    for (const { r, c } of cleared) this.grid[r][c] = "";
    // Drop: for each column, compact non-empty cells downward.
    for (let c = 0; c < N; c++) {
      let write = N - 1;
      for (let r = N - 1; r >= 0; r--) {
        if (this.grid[r][c] !== "") {
          this.grid[write][c] = this.grid[r][c];
          if (write !== r) this.grid[r][c] = "";
          write--;
        }
      }
      for (let r = write; r >= 0; r--) this.grid[r][c] = this.randomLetter();
    }
    return cleared;
  }

  // Is there any adjacent swap that forms a word? (dead-board detection)
  hasMove() {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
          const r2 = r + dr, c2 = c + dc;
          if (!this.inBounds(r2, c2)) continue;
          this.swap(r, c, r2, c2);
          const ok = this.findWords().length > 0;
          this.swap(r, c, r2, c2);
          if (ok) return true;
        }
      }
    }
    return false;
  }

  // Reshuffle letters until the board has a move (keeps the same letters).
  shuffle() {
    const letters = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) letters.push(this.grid[r][c]);
    for (let tries = 0; tries < 200; tries++) {
      for (let i = letters.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [letters[i], letters[j]] = [letters[j], letters[i]];
      }
      let k = 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) this.grid[r][c] = letters[k++];
      if (this.hasMove()) return true;
    }
    // Fallback: plant CAT on the top row.
    for (let k = 0; k < 3; k++) this.grid[0][k] = "CAT"[k];
    return true;
  }
}
