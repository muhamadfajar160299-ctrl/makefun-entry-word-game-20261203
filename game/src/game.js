// WORDLOOM game — state machine: menu -> playing -> results.
// The twist: you never type a word. You SWAP the board to spell one.
// Every word you weave clears tiles, drops fresh letters, and builds a
// combo thread. Chain clears fast to raise the thread; the last 20 seconds
// are RUSH (double points). A 6-letter word is a MEGA WORD (+50).
import { CONFIG } from "./config.js";
import { Board } from "./board.js";
import { Input } from "./input.js";
import { Render } from "./render.js";
import { AudioFX } from "./audio.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Game {
  constructor() {
    this.render = new Render();
    this.audio = new AudioFX();
    this.input = new Input(this.render.gridEl);
    this.board = null;
    this.state = "menu"; // menu | playing | results
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.words = []; // [{word, points}]
    this.lastClearAt = 0;
    this.timeLeft = CONFIG.ROUND_SECONDS;
    this.timerId = null;
    this.busy = false; // true while a clear animation resolves
    this.seed = (Math.random() * 1e9) | 0;
    this.bind();
    this.render.show("menu");
    this.render.setScore(0);
    this.render.setTime(CONFIG.ROUND_SECONDS);
    this.render.setWords([]);
    this.render.setCombo(0);
    // Test/screenshot hooks (also handy for fair seeded play):
    // ?seed=N deterministic board, ?t=N seconds on the clock.
    const q = new URLSearchParams(location.search);
    if (q.get("seed")) this.seed = parseInt(q.get("seed"), 10) >>> 0;
    if (q.get("t")) this.timeLeft = Math.max(1, parseInt(q.get("t"), 10) | 0);
    window.__wordloom = this; // for playtests and screenshots
  }

  bind() {
    this.input.on("select", (sel) => {
      if (this.state !== "playing" || this.busy) return;
      this.audio.ensure();
      if (sel) this.audio.select();
      this.render.draw(this.board, sel, this.input.cursor);
    });
    this.input.on("cursor", (cur) => {
      if (this.state !== "playing") return;
      this.render.draw(this.board, this.input.selected, cur);
    });
    this.input.on("swap", (r1, c1, r2, c2) => this.trySwap(r1, c1, r2, c2));
    document.getElementById("start-btn").addEventListener("click", () => this.start());
    document.getElementById("again-btn").addEventListener("click", () => this.start());
    document.getElementById("mute-btn").addEventListener("click", (e) => {
      const muted = this.audio.toggleMute();
      e.target.textContent = muted ? "SOUND: OFF" : "SOUND: ON";
    });
    document.getElementById("shuffle-btn").addEventListener("click", () => this.shuffle());
    document.getElementById("menu-btn").addEventListener("click", () => this.toMenu());
  }

  start() {
    this.board = new Board(this.seed);
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.words = [];
    this.lastClearAt = 0;
    this.busy = false;
    this.timeLeft = (new URLSearchParams(location.search).get("t"))
      ? Math.max(1, parseInt(new URLSearchParams(location.search).get("t"), 10) | 0)
      : CONFIG.ROUND_SECONDS;
    this.input.clearSelection();
    this.input.setCursor(0, 0);
    this.state = "playing";
    this.render.show("play");
    this.render.draw(this.board, null, this.input.cursor);
    this.render.setScore(0);
    this.render.setTime(this.timeLeft);
    this.render.setWords([]);
    this.render.setCombo(0);
    this.render.setRush(false);
    this.audio.ensure();
    clearInterval(this.timerId);
    this.timerId = setInterval(() => this.tick(), 1000);
  }

  toMenu() {
    clearInterval(this.timerId);
    this.state = "menu";
    this.render.show("menu");
  }

  tick() {
    if (this.state !== "playing") return;
    this.timeLeft--;
    this.render.setTime(this.timeLeft);
    this.render.setRush(this.timeLeft <= CONFIG.RUSH_SECONDS && this.timeLeft > 0);
    if (this.timeLeft <= 10 && this.timeLeft > 0) this.audio.tick();
    if (this.timeLeft <= 0) this.finish();
  }

  shuffle() {
    if (this.state !== "playing" || this.busy) return;
    this.board.shuffle();
    this.input.clearSelection();
    this.render.draw(this.board, null, this.input.cursor);
    this.audio.swap();
  }

  async trySwap(r1, c1, r2, c2) {
    if (this.state !== "playing" || this.busy) return;
    if (!this.board.isAdjacent(r1, c1, r2, c2)) return;
    this.busy = true;
    this.audio.ensure();
    this.board.swap(r1, c1, r2, c2);
    this.render.draw(this.board, null, this.input.cursor);
    this.audio.swap();
    await sleep(120);
    let found = this.board.findWords();
    if (found.length === 0) {
      // No word: swap back, shake the board, small buzz.
      this.board.swap(r1, c1, r2, c2);
      this.audio.invalid();
      this.render.gridEl.classList.add("shake");
      setTimeout(() => this.render.gridEl.classList.remove("shake"), 300);
      this.render.draw(this.board, null, this.input.cursor);
      this.busy = false;
      return;
    }
    // Resolve clears, with cascades: refills can form new words on their own.
    let chain = 0;
    while (found.length > 0) {
      chain++;
      await this.resolveClear(found, chain);
      found = this.board.findWords();
    }
    // After everything settles, make sure a move still exists.
    if (!this.board.hasMove()) {
      this.board.shuffle();
      this.render.draw(this.board, null, this.input.cursor);
    }
    this.busy = false;
  }

  async resolveClear(found, chain) {
    const now = Date.now();
    // Combo: a clear inside the window raises the thread; else it restarts.
    this.combo = (now - this.lastClearAt <= CONFIG.COMBO_WINDOW_MS) ? this.combo + 1 : 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.lastClearAt = now;
    const rush = this.timeLeft <= CONFIG.RUSH_SECONDS;
    // Flash the words, then clear.
    const cells = [];
    for (const w of found) for (const c of w.cells) cells.push(c);
    this.render.flash(cells);
    this.audio.clear(this.combo);
    await sleep(260);
    let gained = 0;
    let mega = false;
    for (const w of found) {
      let pts = w.word.length * CONFIG.POINTS_PER_LETTER * this.combo * (chain > 1 ? chain : 1);
      if (rush) pts *= CONFIG.RUSH_MULT;
      if (w.word.length >= CONFIG.MEGA_MIN) { pts += CONFIG.MEGA_BONUS; mega = true; }
      gained += pts;
      this.words.push({ word: w.word, points: pts });
    }
    this.score += gained;
    this.render.setScore(this.score);
    this.render.setCombo(this.combo);
    this.render.setWords(this.words);
    const first = found[0].cells[0];
    this.render.pop(first.r, first.c, "+" + gained + (mega ? " MEGA!" : ""));
    if (mega) this.audio.mega();
    this.board.clearAndRefill(found);
    this.render.draw(this.board, null, this.input.cursor);
    await sleep(140);
  }

  finish() {
    clearInterval(this.timerId);
    this.state = "results";
    this.audio.win();
    const longest = this.words.reduce((a, w) => (w.word.length > a.length ? w.word : a), "");
    const bestWord = this.words.reduce((a, w) => (!a || w.points > a.points ? w : a), null);
    this.render.fillResults({
      score: this.score,
      words: this.words,
      longest,
      bestCombo: this.bestCombo,
      bestWord,
    });
    this.render.show("results");
  }
}
