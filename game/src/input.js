// WORDLOOM input — mouse (click / drag) and keyboard (arrows + Space).
// Emits: onSelect(r, c), onSwap(r1, c1, r2, c2), onCursor(r, c).
import { CONFIG } from "./config.js";

const N = CONFIG.GRID;

export class Input {
  constructor(gridEl) {
    this.gridEl = gridEl;
    this.cursor = { r: 0, c: 0 };
    this.selected = null; // {r, c} or null
    this.handlers = { select: [], swap: [], cursor: [] };
    this.dragStart = null;
    this.bindMouse();
    this.bindKeys();
  }

  on(evt, fn) { this.handlers[evt].push(fn); }
  emit(evt, ...args) { for (const fn of this.handlers[evt]) fn(...args); }

  cellFromEvent(e) {
    const t = e.target.closest("[data-r]");
    if (!t) return null;
    return { r: parseInt(t.dataset.r, 10), c: parseInt(t.dataset.c, 10) };
  }

  bindMouse() {
    this.gridEl.addEventListener("pointerdown", (e) => {
      const cell = this.cellFromEvent(e);
      if (!cell) return;
      this.dragStart = cell;
      this.setCursor(cell.r, cell.c);
    });
    this.gridEl.addEventListener("pointerup", (e) => {
      const cell = this.cellFromEvent(e);
      if (!cell) { this.dragStart = null; return; }
      if (this.dragStart && (cell.r !== this.dragStart.r || cell.c !== this.dragStart.c)) {
        // Dragged onto another tile: swap if adjacent.
        if (this.isAdjacent(this.dragStart, cell)) {
          this.emit("swap", this.dragStart.r, this.dragStart.c, cell.r, cell.c);
          this.selected = null;
        }
      } else {
        // Plain click: select, or swap with the selected tile.
        this.clickCell(cell.r, cell.c);
      }
      this.dragStart = null;
    });
    this.gridEl.addEventListener("pointerleave", () => { this.dragStart = null; });
  }

  clickCell(r, c) {
    if (this.selected && this.selected.r === r && this.selected.c === c) {
      this.selected = null;
      this.emit("select", null);
      return;
    }
    if (this.selected && this.isAdjacent(this.selected, { r, c })) {
      const s = this.selected;
      this.selected = null;
      this.emit("swap", s.r, s.c, r, c);
      return;
    }
    this.selected = { r, c };
    this.setCursor(r, c);
    this.emit("select", { r, c });
  }

  bindKeys() {
    document.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const dr = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
        const dc = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        const nr = this.cursor.r + dr, nc = this.cursor.c + dc;
        if (nr < 0 || nr >= N || nc < 0 || nc >= N) return;
        if (this.selected) {
          // A tile is selected: arrow swaps it in that direction.
          const s = this.selected;
          this.selected = null;
          this.emit("swap", s.r, s.c, nr, nc);
          this.setCursor(nr, nc);
        } else {
          this.setCursor(nr, nc);
        }
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        this.clickCell(this.cursor.r, this.cursor.c);
      }
    });
  }

  setCursor(r, c) {
    this.cursor = { r, c };
    this.emit("cursor", { r, c });
  }

  isAdjacent(a, b) {
    return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
  }

  clearSelection() {
    this.selected = null;
    this.emit("select", null);
  }
}
