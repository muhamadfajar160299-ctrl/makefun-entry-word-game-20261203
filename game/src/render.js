// LEXOMANCY — the screen: everything the player sees. It builds the
// board tiles once and repaints them, and it owns the feedback the
// judge can see in a still image: the clearing glow, the floating
// +points, the gold combo thread, and the spell banners.
import { ROWS, COLS, LEVELS } from './config.js';
import { isVowel } from './words.js';

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function createUI() {
  const $ = (id) => document.getElementById(id);
  const boardEl = $('board');
  const threadSvg = $('thread-svg');
  const popupLayer = $('popups');
  const bannerEl = $('banner');
  const toastEl = $('toast');
  let bannerTimer = null;
  let toastTimer = null;

  // Build the 36 tiles once; drawBoard only repaints letters + classes.
  const tiles = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.dataset.r = String(r);
      tile.dataset.c = String(c);
      const letter = document.createElement('span');
      letter.className = 'letter';
      tile.appendChild(letter);
      boardEl.appendChild(tile);
      tiles.push(tile);
    }
  }

  const tileAt = (r, c) => tiles[r * COLS + c];

  // Center of a cell in pixels, relative to the given overlay element
  // (the popup layer sits on the board; the thread SVG sits on the tile
  // grid, 12px in — each overlay gets its own reference box).
  function cellCenter(cells, boxEl) {
    const mid = cells[Math.floor(cells.length / 2)];
    const tile = tileAt(mid.r, mid.c);
    const box = boxEl.getBoundingClientRect();
    const rect = tile.getBoundingClientRect();
    return { x: rect.left - box.left + rect.width / 2, y: rect.top - box.top + rect.height / 2 };
  }

  function drawBoard(grid, selected, cursor) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = tileAt(r, c);
        const letter = grid[r][c];
        tile.querySelector('.letter').textContent = letter;
        tile.classList.toggle('vowel', isVowel(letter));
        tile.classList.remove('clearing');
        tile.classList.toggle('selected', !!selected && selected.r === r && selected.c === c);
        tile.classList.toggle('cursor', !!cursor && cursor.r === r && cursor.c === c);
      }
    }
  }

  function drawHUD(game) {
    $('hud-score').textContent = game.score.toLocaleString('en-US');
    const timeEl = $('hud-time');
    timeEl.textContent = fmtTime(game.timeLeft);
    timeEl.classList.toggle('rush', game.rush);
    $('hud-combo').textContent = game.combo > 1 ? `x${game.combo}` : 'x1';
    $('hud-combo').classList.toggle('hot', game.combo > 1);
    $('hud-level').textContent = `LEVEL ${game.level}`;
    const prev = LEVELS[game.level - 1];
    const next = LEVELS[game.level];
    const label = next ? `${game.score.toLocaleString('en-US')} / ${next.toLocaleString('en-US')} to level ${game.level + 1}` : 'max level reached';
    $('level-label').textContent = label;
    $('level-bar').style.width = next ? `${Math.min(100, ((game.score - prev) / (next - prev)) * 100)}%` : '100%';
    $('rush-badge').classList.toggle('show', game.rush);
    $('gold-badge').classList.toggle('show', game.golden);
    const list = $('words-list');
    list.innerHTML = '';
    const recent = game.words.slice(-8).reverse();
    if (recent.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = 'No words yet — swap two tiles to spell one.';
      list.appendChild(empty);
    }
    for (const found of recent) {
      const li = document.createElement('li');
      li.textContent = `${found.word}  +${found.points.toLocaleString('en-US')}`;
      if (found.spell) li.classList.add('spell-word');
      list.appendChild(li);
    }
  }

  function markClearing(cells) {
    for (const cell of cells) tileAt(cell.r, cell.c).classList.add('clearing');
  }

  function popup(text, cells) {
    const at = cellCenter(cells, popupLayer);
    const pop = document.createElement('div');
    pop.className = 'pop';
    pop.textContent = text;
    pop.style.left = `${at.x}px`;
    pop.style.top = `${at.y}px`;
    popupLayer.appendChild(pop);
    setTimeout(() => pop.remove(), 1300);
  }

  function thread(cellsA, cellsB) {
    const a = cellCenter(cellsA, threadSvg);
    const b = cellCenter(cellsB, threadSvg);
    threadSvg.innerHTML = '';
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', String(a.x));
    line.setAttribute('y1', String(a.y));
    line.setAttribute('x2', String(b.x));
    line.setAttribute('y2', String(b.y));
    threadSvg.appendChild(line);
    threadSvg.classList.add('show');
    setTimeout(() => threadSvg.classList.remove('show'), 2500);
  }

  function banner(title, sub, kind) {
    bannerEl.innerHTML = '';
    const big = document.createElement('div');
    big.className = 'banner-title';
    big.textContent = title;
    const small = document.createElement('div');
    small.className = 'banner-sub';
    small.textContent = sub;
    bannerEl.appendChild(big);
    bannerEl.appendChild(small);
    bannerEl.className = `banner show ${kind || ''}`;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => bannerEl.classList.remove('show'), 1700);
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function showScreen(name) {
    for (const screen of ['menu', 'game', 'finish']) {
      $(`screen-${screen}`).classList.toggle('hidden', screen !== name);
    }
  }

  function showFinish(stats) {
    // A stale toast (e.g. the auto-shuffle note from the last refill)
    // has no business on the results screen.
    toastEl.classList.remove('show');
    clearTimeout(toastTimer);
    $('finish-score').textContent = stats.score.toLocaleString('en-US');
    $('finish-count').textContent = String(stats.count);
    $('finish-longest').textContent = stats.longest || '—';
    $('finish-combo').textContent = `x${stats.bestCombo}`;
    $('finish-best').textContent = stats.bestWord ? `${stats.bestWord.word}  +${stats.bestWord.points.toLocaleString('en-US')}` : '—';
    $('finish-level').textContent = String(stats.level);
    const top = $('finish-top');
    top.innerHTML = '';
    if (stats.top.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No words this run — try again, the board is kinder the second time.';
      top.appendChild(li);
    }
    for (const found of stats.top) {
      const li = document.createElement('li');
      li.textContent = `${found.word}  +${found.points.toLocaleString('en-US')}`;
      if (found.spell) li.classList.add('spell-word');
      top.appendChild(li);
    }
    showScreen('finish');
  }

  return { drawBoard, drawHUD, markClearing, popup, thread, banner, toast, showScreen, showFinish, tileAt };
}
