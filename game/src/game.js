// LEXOMANCY — the game itself: state machine, scoring, combo, timer,
// levels and the spell casting. It owns the board and the clock; the
// screen (render.js) only draws what this file tells it to.
import {
  ROWS, COLS, TIME_LIMIT, RUSH_AT, POINTS_PER_LETTER, MEGA_LEN, MEGA_BONUS,
  COMBO_WINDOW_MS, MAX_COMBO, CLEAR_HOLD_MS, CASCADE_LIMIT, LEVELS, SPELLS,
} from './config.js';
import { createBoard, createSpellBoard, findWords, swapCells, hasMove, refill, shuffleBoard } from './board.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function levelFor(score) {
  let level = 1;
  for (let i = 1; i < LEVELS.length; i++) if (score >= LEVELS[i]) level = i + 1;
  return level;
}

export class LexomancyGame {
  constructor({ ui, sound, seed, timeLimit, spellWord }) {
    this.ui = ui;
    this.sound = sound;
    this.seed = seed ?? Math.floor(Math.random() * 100000);
    this.timeLimit = timeLimit ?? TIME_LIMIT;
    this.spellWord = spellWord ?? null;
    this.state = 'menu';
    this.score = 0;
    this.words = [];
    this.combo = 1;
    this.bestCombo = 1;
    this.lastClearAt = 0;
    this.bestWord = null;
    this.level = 1;
    this.timeLeft = this.timeLimit;
    this.rush = false;
    this.golden = false; // next word scores triple (GOLD)
    this.vowelRain = false; // next refill is all vowels (RAIN)
    this.busy = false;
    this.timer = null;
    this.lastWordCells = null;
    const built = this.spellWord
      ? createSpellBoard(this.seed, 1, this.spellWord)
      : createBoard(this.seed, 1);
    this.grid = built.grid;
    this.rng = built.rng;
    this.input = { cursor: { r: 0, c: 0 }, selected: null };
  }

  // The debug handle the playtest and screenshot drivers use: the live
  // grid plus the same swap / findWords the game itself uses.
  get board() {
    const game = this;
    return {
      get grid() { return game.grid; },
      swap: (r1, c1, r2, c2) => swapCells(game.grid, r1, c1, r2, c2),
      findWords: () => findWords(game.grid),
    };
  }

  start() {
    if (this.state === 'playing') return;
    this.state = 'playing';
    this.score = 0;
    this.words = [];
    this.combo = 1;
    this.bestCombo = 1;
    this.lastClearAt = 0;
    this.bestWord = null;
    this.level = 1;
    this.timeLeft = this.timeLimit;
    this.rush = false;
    this.golden = false;
    this.vowelRain = false;
    this.lastWordCells = null;
    const built = this.spellWord
      ? createSpellBoard(this.seed, 1, this.spellWord)
      : createBoard(this.seed, 1);
    this.grid = built.grid;
    this.rng = built.rng;
    this.input.selected = null;
    this.ui.drawBoard(this.grid);
    this.ui.drawHUD(this);
    this.ui.showScreen('game');
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 1000);
  }

  tick() {
    if (this.state !== 'playing') return;
    this.timeLeft -= 1;
    if (!this.rush && this.timeLeft <= RUSH_AT && this.timeLeft > 0) {
      this.rush = true;
      this.ui.banner('RUSH', 'double points for the last 20 seconds', 'rush');
      this.sound.rush();
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.endGame();
      return;
    }
    this.ui.drawHUD(this);
  }

  endGame() {
    clearInterval(this.timer);
    this.state = 'over';
    this.sound.end();
    this.ui.drawHUD(this);
    const longest = this.words.reduce((best, w) => (w.word.length > best.length ? w.word : best), '');
    const top = [...this.words].sort((a, b) => b.points - a.points).slice(0, 5);
    this.ui.showFinish({
      score: this.score,
      count: this.words.length,
      longest,
      bestCombo: this.bestCombo,
      bestWord: this.bestWord,
      top,
      level: this.level,
    });
  }

  shuffle() {
    if (this.state !== 'playing' || this.busy) return;
    shuffleBoard(this.grid, this.rng, this.level);
    this.input.selected = null;
    this.sound.swap();
    this.ui.toast('The board reshuffles itself');
    this.ui.drawBoard(this.grid);
  }

  // One player swap. Returns { ok, points, words } — and false when the
  // swap spells nothing, in which case the tiles slide back, no points.
  async trySwap(r1, c1, r2, c2) {
    if (this.state !== 'playing' || this.busy) return { ok: false };
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return { ok: false };
    if (r1 < 0 || r1 >= ROWS || c1 < 0 || c1 >= COLS || r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) return { ok: false };
    this.busy = true;
    this.input.selected = null;
    swapCells(this.grid, r1, c1, r2, c2);
    const words = findWords(this.grid);
    if (words.length === 0) {
      swapCells(this.grid, r1, c1, r2, c2);
      this.sound.invalid();
      this.ui.drawBoard(this.grid);
      this.busy = false;
      return { ok: false, invalid: true };
    }
    this.sound.swap();
    const gained = await this.clearWords(words, true);
    this.busy = false;
    return { ok: true, points: gained.points, words: gained.words };
  }

  // Score one batch of found words, hold the glow so the feedback can be
  // seen (and screenshotted), then drop the refill in — and chase
  // cascades while the refill keeps spelling words on its own.
  async clearWords(words, byPlayer) {
    let totalPoints = 0;
    const clearedWords = [];
    const now = Date.now();
    this.combo = now - this.lastClearAt <= COMBO_WINDOW_MS ? Math.min(this.combo + 1, MAX_COMBO) : 1;
    this.lastClearAt = now;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;

    let cells = [];
    for (const w of words) {
      let points = w.word.length * POINTS_PER_LETTER * this.combo;
      if (this.rush) points *= 2;
      if (this.golden) points *= 3;
      let spell = null;
      if (byPlayer && SPELLS[w.word]) {
        spell = w.word;
        points += SPELLS[w.word].bonus;
      }
      if (w.word.length >= MEGA_LEN) points += MEGA_BONUS;
      totalPoints += points;
      this.score += points;
      const found = { word: w.word, points, spell, cells: w.cells };
      this.words.push(found);
      clearedWords.push(found);
      if (!this.bestWord || points > this.bestWord.points) this.bestWord = found;
      cells = cells.concat(w.cells);
      this.ui.markClearing(w.cells);
      this.ui.popup(`+${points}`, w.cells);
      if (this.lastWordCells) this.ui.thread(this.lastWordCells, w.cells);
      this.lastWordCells = w.cells;
      if (spell) {
        this.ui.banner(spell, `${SPELLS[spell].blurb}  (+${SPELLS[spell].bonus})`, 'spell');
        this.sound.spell();
      } else if (w.word.length >= MEGA_LEN) {
        this.ui.banner('MEGA WORD', `${w.word} — ${w.word.length} letters, +${MEGA_BONUS}`, 'mega');
        this.sound.mega();
      } else {
        this.sound.clear();
      }
    }
    if (this.golden) this.golden = false;
    this.ui.drawHUD(this);
    await sleep(CLEAR_HOLD_MS);

    // Spell side effects that change the board happen now, while the
    // glow is still on screen.
    let extraCells = [];
    for (const found of clearedWords) {
      if (!found.spell) continue;
      const spell = SPELLS[found.spell];
      if (spell.effect === 'burnRow') {
        const row = found.cells[0].r;
        for (let c = 0; c < COLS; c++) extraCells.push({ r: row, c });
      } else if (spell.effect === 'blast') {
        const mid = found.cells[Math.floor(found.cells.length / 2)];
        for (let r = Math.max(0, mid.r - 1); r <= Math.min(ROWS - 1, mid.r + 1); r++) {
          for (let c = Math.max(0, mid.c - 1); c <= Math.min(COLS - 1, mid.c + 1); c++) extraCells.push({ r, c });
        }
      } else if (spell.effect === 'freeze') {
        this.timeLeft += 15;
      } else if (spell.effect === 'shuffle') {
        shuffleBoard(this.grid, this.rng, this.level);
      } else if (spell.effect === 'golden') {
        this.golden = true;
      } else if (spell.effect === 'vowelRain') {
        this.vowelRain = true;
      }
    }
    const allCells = cells.concat(extraCells);
    const rain = this.vowelRain;
    this.vowelRain = false;
    refill(this.grid, allCells, this.rng, this.level, rain);
    this.ui.drawBoard(this.grid);
    this.ui.drawHUD(this);

    // Cascades: the refill may spell words by itself.
    let cascades = 0;
    while (cascades < CASCADE_LIMIT) {
      const next = findWords(this.grid);
      if (next.length === 0) break;
      cascades++;
      const again = await this.clearWords(next, false);
      totalPoints += again.points;
    }

    // A level opens when the score crosses its threshold.
    const newLevel = levelFor(this.score);
    if (newLevel > this.level) {
      this.level = newLevel;
      this.ui.banner(`LEVEL ${newLevel}`, 'rare letters join the board', 'level');
      this.sound.level();
      this.ui.drawHUD(this);
    }

    // A board with no move at all reshuffles itself, free.
    if (!hasMove(this.grid)) {
      shuffleBoard(this.grid, this.rng, this.level);
      this.ui.toast('No moves left — the board reshuffles itself');
      this.ui.drawBoard(this.grid);
    }
    return { points: totalPoints, words: clearedWords.map((w) => w.word) };
  }
}
