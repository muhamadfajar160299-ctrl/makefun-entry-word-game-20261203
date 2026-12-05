// LEXOMANCY — input: mouse and keyboard, the two ways a player plays.
// Mouse: click a tile, then click its neighbour — or drag from one tile
// to the next. Keyboard: arrows move the cursor, Space picks a tile up,
// and an arrow while a tile is picked up swaps it that way.
import { ROWS, COLS } from './config.js';

export function attachInput(game, ui, sound) {
  const boardEl = document.getElementById('board');
  let dragFrom = null;

  function repaint() {
    ui.drawBoard(game.grid, game.input.selected, game.input.cursor);
  }

  function cellOf(target) {
    const tile = target.closest ? target.closest('.tile') : null;
    if (!tile) return null;
    return { r: Number(tile.dataset.r), c: Number(tile.dataset.c) };
  }

  function adjacent(a, b) {
    return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
  }

  async function actOn(cell) {
    if (game.state !== 'playing') return;
    const selected = game.input.selected;
    if (!selected) {
      game.input.selected = cell;
      sound.select();
      repaint();
      return;
    }
    if (selected.r === cell.r && selected.c === cell.c) {
      game.input.selected = null;
      repaint();
      return;
    }
    if (adjacent(selected, cell)) {
      const from = selected;
      game.input.selected = null;
      repaint();
      await game.trySwap(from.r, from.c, cell.r, cell.c);
      repaint();
      return;
    }
    game.input.selected = cell;
    sound.select();
    repaint();
  }

  boardEl.addEventListener('pointerdown', (event) => {
    const cell = cellOf(event.target);
    if (!cell) return;
    dragFrom = cell;
    event.preventDefault();
  });

  boardEl.addEventListener('pointerup', (event) => {
    const cell = cellOf(event.target);
    if (!cell) {
      dragFrom = null;
      return;
    }
    if (dragFrom && (dragFrom.r !== cell.r || dragFrom.c !== cell.c)) {
      const from = dragFrom;
      dragFrom = null;
      if (adjacent(from, cell)) {
        game.input.selected = null;
        repaint();
        game.trySwap(from.r, from.c, cell.r, cell.c).then(() => repaint());
        return;
      }
    }
    dragFrom = null;
    actOn(cell);
  });

  boardEl.addEventListener('pointerleave', () => {
    dragFrom = null;
  });

  document.addEventListener('keydown', (event) => {
    if (game.state !== 'playing') return;
    const cursor = game.input.cursor;
    const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (event.key === ' ') {
      event.preventDefault();
      const selected = game.input.selected;
      if (selected && selected.r === cursor.r && selected.c === cursor.c) {
        game.input.selected = null;
      } else {
        game.input.selected = { r: cursor.r, c: cursor.c };
        sound.select();
      }
      repaint();
      return;
    }
    if (event.key === 'Escape') {
      game.input.selected = null;
      repaint();
      return;
    }
    const dir = arrows[event.key];
    if (!dir) return;
    event.preventDefault();
    const selected = game.input.selected;
    if (selected) {
      const r2 = selected.r + dir[0];
      const c2 = selected.c + dir[1];
      if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) return;
      game.input.selected = null;
      game.input.cursor = { r: r2, c: c2 };
      repaint();
      game.trySwap(selected.r, selected.c, r2, c2).then(() => repaint());
      return;
    }
    cursor.r = Math.max(0, Math.min(ROWS - 1, cursor.r + dir[0]));
    cursor.c = Math.max(0, Math.min(COLS - 1, cursor.c + dir[1]));
    repaint();
  });
}
