// WORDLOOM render — DOM tiles, HUD, and the three screens (menu / play / results).
import { CONFIG } from "./config.js";

const N = CONFIG.GRID;
const VOWELS = new Set(["A", "E", "I", "O", "U"]);

export class Render {
  constructor() {
    this.gridEl = document.getElementById("grid");
    this.scoreEl = document.getElementById("score");
    this.timeEl = document.getElementById("time");
    this.comboEl = document.getElementById("combo");
    this.wordsEl = document.getElementById("words");
    this.foundEl = document.getElementById("found");
    this.menuEl = document.getElementById("menu");
    this.playEl = document.getElementById("play");
    this.resultsEl = document.getElementById("results");
    this.rushEl = document.getElementById("rush");
    this.tiles = [];
    this.buildGrid();
  }

  buildGrid() {
    this.gridEl.innerHTML = "";
    this.tiles = [];
    for (let r = 0; r < N; r++) {
      const row = [];
      for (let c = 0; c < N; c++) {
        const d = document.createElement("div");
        d.className = "tile";
        d.dataset.r = r;
        d.dataset.c = c;
        d.textContent = "";
        this.gridEl.appendChild(d);
        row.push(d);
      }
      this.tiles.push(row);
    }
  }

  // Full redraw of letters + classes.
  draw(board, selected, cursor) {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const t = this.tiles[r][c];
        const letter = board.letter(r, c);
        t.textContent = letter;
        t.classList.toggle("vowel", VOWELS.has(letter));
        t.classList.toggle("selected", !!selected && selected.r === r && selected.c === c);
        t.classList.toggle("cursor", cursor.r === r && cursor.c === c);
        t.classList.remove("clearing");
      }
    }
  }

  // Flash the tiles of words that are about to clear.
  flash(cells) {
    for (const { r, c } of cells) this.tiles[r][c].classList.add("clearing");
  }

  // Score pop: a floating +N label over a cell.
  pop(r, c, text) {
    const t = this.tiles[r][c];
    const s = document.createElement("div");
    s.className = "pop";
    s.textContent = text;
    t.appendChild(s);
    setTimeout(() => s.remove(), 900);
  }

  setScore(n) { this.scoreEl.textContent = n.toLocaleString("en-US"); }

  setTime(sec) {
    const m = Math.floor(sec / 60), s = sec % 60;
    this.timeEl.textContent = m + ":" + String(s).padStart(2, "0");
    this.timeEl.classList.toggle("low", sec <= 10);
  }

  setCombo(n) {
    this.comboEl.textContent = n > 1 ? "COMBO x" + n : "";
    this.comboEl.classList.toggle("hot", n >= 3);
  }

  setRush(on) { this.rushEl.classList.toggle("on", on); }

  setWords(words) {
    // words: [{word, points}] newest first, show the last 8.
    this.wordsEl.innerHTML = "";
    const list = words.slice(-8).reverse();
    for (const w of list) {
      const li = document.createElement("li");
      const b = document.createElement("b");
      b.textContent = w.word;
      li.appendChild(b);
      li.appendChild(document.createTextNode("  +" + w.points));
      this.wordsEl.appendChild(li);
    }
    this.foundEl.textContent = words.length;
  }

  show(screen) {
    this.menuEl.classList.toggle("hidden", screen !== "menu");
    this.playEl.classList.toggle("hidden", screen !== "play");
    this.resultsEl.classList.toggle("hidden", screen !== "results");
  }

  fillResults(stats) {
    document.getElementById("final-score").textContent = stats.score.toLocaleString("en-US");
    document.getElementById("final-words").textContent = stats.words.length;
    document.getElementById("final-longest").textContent = stats.longest || "—";
    document.getElementById("final-combo").textContent = "x" + stats.bestCombo;
    document.getElementById("final-best").textContent = stats.bestWord ? stats.bestWord.word + " (+" + stats.bestWord.points + ")" : "—";
    const list = document.getElementById("final-list");
    list.innerHTML = "";
    const sorted = [...stats.words].sort((a, b) => b.points - a.points).slice(0, 10);
    for (const w of sorted) {
      const li = document.createElement("li");
      li.textContent = w.word + "  +" + w.points;
      list.appendChild(li);
    }
    document.getElementById("final-title").textContent = stats.score >= 1500 ? "LOOM MASTER!" : stats.score >= 800 ? "WORD WEAVER!" : "GOOD LOOMING!";
  }
}
