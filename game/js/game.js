// LEXOMANCY v3 — the game itself: screens, input, the timer, the
// clear-and-cascade loop, and every spell's effect on the board.

const ROUND_SECONDS = 120;
const CLEAR_MS = 320;
const CASCADE_MS = 200;
const BANNER_MS = 1500;
const SPELL_BANNER_MS = 2600;

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const screens = {
  howto: $('screen-howto'),
  game: $('screen-game'),
  finish: $('screen-finish'),
};

let grid = null;
let scoreState = null;
let grimoire = null;
let timeLeft = ROUND_SECONDS;
let phase = 'howto'; // 'howto' | 'playing' | 'over'
let busy = false;
let selected = null; // [r, c] or null
let cursor = [0, 0];
let timerId = null;
let bannerTimer = null;
let dragStart = null;

// What the playtest driver reads: live state, the last notable event,
// and a legal move finder that uses the game's own rules.
const lex = {
  version: 'v3',
  phase: () => phase,
  score: () => (scoreState ? scoreState.score : 0),
  combo: () => (scoreState ? scoreState.combo : 1),
  bestCombo: () => (scoreState ? scoreState.bestCombo : 1),
  timeLeft: () => timeLeft,
  level: () => (scoreState ? scoreState.level : 1),
  words: () => (scoreState ? scoreState.words : 0),
  letters: () => (grid ? gridLetters(grid) : []),
  cursor: () => cursor.slice(),
  settled: () => !busy && !!grid && grid.every((row) => row.every((cell) => cell !== null)),
  spellsCast: () => (scoreState ? scoreState.spellsCast.map((s) => s.name) : []),
  grimoireLit: () => (grimoire ? [...grimoire.cast] : []),
  grimoireReady: () => (grimoire ? grimoire.ready : false),
  lastEvent: null, // { kind, word, points, combo, score, at }
  findMove() {
    if (!grid || !grimoire) return null;
    const prefer = [];
    if (grimoire.ready) prefer.push(ARCANE_WORD);
    for (const name of SPELL_ORDER) {
      if (!grimoire.cast.has(name)) prefer.push(name);
    }
    for (const name of SPELL_ORDER) prefer.push(name);
    return findBestMove(grid, prefer);
  },
};
window.__lex = lex;

function showScreen(name) {
  for (const [key, el] of Object.entries(screens)) el.hidden = key !== name;
}

function showBanner(text, kind, holdMs) {
  const banner = $('banner');
  banner.textContent = text;
  banner.className = `banner${kind ? ` ${kind}` : ''}`;
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    banner.textContent = '';
    banner.className = 'banner';
  }, holdMs || BANNER_MS);
}

// ---------- rendering ----------

let tileEls = [];

function buildBoardDom() {
  const board = $('board');
  board.innerHTML = '';
  tileEls = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'tile';
      tile.dataset.r = String(r);
      tile.dataset.c = String(c);
      tile.setAttribute('role', 'gridcell');
      tile.setAttribute('aria-label', `row ${r + 1} column ${c + 1}`);
      tileEls.push(tile);
      board.appendChild(tile);
    }
  }
}

function renderBoard(highlight) {
  // highlight: { cells: Set('r,c'), cls: 'clearing' | 'spellcast' }
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const tile = tileEls[r * BOARD_SIZE + c];
      const letter = grid[r][c];
      tile.textContent = letter || '';
      tile.classList.toggle('selected', !!selected && selected[0] === r && selected[1] === c);
      tile.classList.toggle('cursor', phase === 'playing' && cursor[0] === r && cursor[1] === c);
      tile.classList.remove('clearing', 'spellcast');
      if (highlight && letter !== null) {
        const key = `${r},${c}`;
        if (highlight.cells.has(key)) tile.classList.add(highlight.cls);
      }
    }
  }
}

function renderHud() {
  $('hud-score').textContent = formatScore(scoreState.score);
  $('hud-combo').textContent = `x${scoreState.combo}`;
  $('hud-time').textContent = formatTime(timeLeft);
  $('hud-time').classList.toggle('rush', timeLeft <= RUSH_SECONDS && phase === 'playing');
  $('hud-level').textContent = String(scoreState.level);
  $('rush-badge').hidden = !(timeLeft <= RUSH_SECONDS && phase === 'playing');
}

function renderSpellbook() {
  for (const li of document.querySelectorAll('#spellbook-list li')) {
    li.classList.toggle('cast', grimoire.cast.has(li.dataset.spell));
  }
}

function renderGrimoire() {
  const slots = $('grimoire-slots');
  slots.innerHTML = '';
  for (const name of SPELL_ORDER) {
    const slot = document.createElement('div');
    slot.className = `grimoire-slot${grimoire.cast.has(name) ? ' lit' : ''}`;
    slot.textContent = name;
    slots.appendChild(slot);
  }
  const line = $('arcane-line');
  if (grimoire.ready) {
    line.textContent = 'ARCANE READY! Spell ARCANE to clear the whole board +150.';
    line.classList.add('ready');
  } else {
    line.textContent = `Cast all six spells to unlock ARCANE (${grimoireCount(grimoire)}/6).`;
    line.classList.remove('ready');
  }
}

function renderTopWords() {
  const list = $('topwords-list');
  list.innerHTML = '';
  if (scoreState.topWords.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No words yet — spell one!';
    list.appendChild(li);
    return;
  }
  for (const { word, points } of scoreState.topWords) {
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = word;
    const span = document.createElement('span');
    span.textContent = ` +${points}`;
    li.appendChild(b);
    li.appendChild(span);
    list.appendChild(li);
  }
}

function renderAll() {
  renderBoard();
  renderHud();
  renderSpellbook();
  renderGrimoire();
  renderTopWords();
}

// ---------- flow ----------

function startGame() {
  // A focused START / CAST AGAIN button would re-fire on Space or Enter
  // during play and restart the round: take focus off it first.
  if (document.activeElement) document.activeElement.blur();
  scoreState = makeScore();
  grimoire = makeGrimoire();
  timeLeft = ROUND_SECONDS;
  phase = 'playing';
  busy = false;
  selected = null;
  cursor = [0, 0];
  lex.lastEvent = null;
  grid = newBoard(1);
  buildBoardDom();
  showScreen('game');
  renderAll();
  showBanner('Spell a word to begin — the board holds an opening move.', '');
  if (timerId) clearInterval(timerId);
  timerId = setInterval(tick, 1000);
}

function tick() {
  if (phase !== 'playing') return;
  timeLeft -= 1;
  if (timeLeft <= 0) {
    timeLeft = 0;
    renderHud();
    finishGame();
    return;
  }
  renderHud();
}

function finishGame() {
  phase = 'over';
  if (timerId) { clearInterval(timerId); timerId = null; }
  $('final-score').textContent = formatScore(scoreState.score);
  $('stat-words').textContent = String(scoreState.words);
  $('stat-longest').textContent = scoreState.longestWord || '—';
  $('stat-combo').textContent = `x${scoreState.bestCombo}`;
  $('stat-bestword').textContent = scoreState.bestWord
    ? `${scoreState.bestWord.word} +${scoreState.bestWord.points}`
    : '—';
  $('stat-spells').textContent = String(scoreState.spellsCast.length);
  $('stat-bestspell').textContent = scoreState.bestSpell
    ? `${scoreState.bestSpell.name} +${scoreState.bestSpell.points}`
    : '—';
  const list = $('finish-topwords');
  list.innerHTML = '';
  for (const { word, points } of scoreState.topWords) {
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = word;
    const span = document.createElement('span');
    span.textContent = ` +${points}`;
    li.appendChild(b);
    li.appendChild(span);
    list.appendChild(li);
  }
  if (scoreState.topWords.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No words this round.';
    list.appendChild(li);
  }
  showScreen('finish');
}

// ---------- swaps and clears ----------

async function trySwap(a, b) {
  if (phase !== 'playing' || busy) return false;
  if (!adjacent(a, b)) return false;
  const [r1, c1] = a;
  const [r2, c2] = b;
  const tmp = grid[r1][c1];
  grid[r1][c1] = grid[r2][c2];
  grid[r2][c2] = tmp;
  renderBoard();
  const words = findWords(grid);
  if (words.length === 0) {
    // No word: the tiles slide back, no points, combo falls.
    comboReset(scoreState);
    const tileA = tileEls[r1 * BOARD_SIZE + c1];
    const tileB = tileEls[r2 * BOARD_SIZE + c2];
    tileA.classList.add('invalid');
    tileB.classList.add('invalid');
    await sleep(300);
    const back = grid[r1][c1];
    grid[r1][c1] = grid[r2][c2];
    grid[r2][c2] = back;
    renderBoard();
    renderHud();
    return false;
  }
  busy = true;
  await resolveClears();
  busy = false;
  return true;
}

// Clear every word the board holds, then cascades, until the board is
// quiet. One batch scores at one combo; each batch lifts the combo.
async function resolveClears() {
  for (;;) {
    if (phase !== 'playing') break;
    const words = findWords(grid);
    if (words.length === 0) break;
    const rush = timeLeft <= RUSH_SECONDS;
    const clearCells = new Set();
    const spellCells = new Set();
    let windCast = false;
    let arcaneCast = false;
    let bannerText = '';
    let bannerKind = '';
    let bannerHold = BANNER_MS;

    for (const { word, cells } of words) {
      const { points, mega } = scoreWord(scoreState, word, scoreState.combo, rush);
      for (const [r, c] of cells) clearCells.add(`${r},${c}`);
      lex.lastEvent = { kind: mega ? 'mega' : 'word', word, points, combo: scoreState.combo, score: scoreState.score, at: Date.now() };
      bannerText = `${word} +${points} · combo x${scoreState.combo}`;
      bannerKind = mega ? 'mega' : '';
      if (mega) bannerText = `MEGA WORD! ${word} +${points}`;

      const def = spellOf(word);
      if (def) {
        const spellPoints = scoreSpell(scoreState, word, rush);
        grimoireLight(grimoire, word);
        for (const [r, c] of cells) spellCells.add(`${r},${c}`);
        lex.lastEvent = { kind: 'spell', word, points: spellPoints, combo: scoreState.combo, score: scoreState.score, at: Date.now() };
        bannerText = `${def.cast} +${spellPoints}`;
        bannerKind = 'spell';
        bannerHold = SPELL_BANNER_MS;
        if (def.effect === 'fire') {
          const row = cells[Math.floor(cells.length / 2)][0];
          for (let c = 0; c < BOARD_SIZE; c++) clearCells.add(`${row},${c}`);
        } else if (def.effect === 'bomb') {
          const [cr, cc] = cells[Math.floor(cells.length / 2)];
          for (let r = Math.max(0, cr - 1); r <= Math.min(BOARD_SIZE - 1, cr + 1); r++) {
            for (let c = Math.max(0, cc - 1); c <= Math.min(BOARD_SIZE - 1, cc + 1); c++) clearCells.add(`${r},${c}`);
          }
        } else if (def.effect === 'frost') {
          timeLeft += 15;
        } else if (def.effect === 'wind') {
          windCast = true;
        } else if (def.effect === 'rain') {
          scoreState.rainNext = true;
        } else if (def.effect === 'gold') {
          scoreState.goldActive = true;
        }
      }

      if (word === ARCANE_WORD && grimoire.ready) {
        const bonus = scoreArcane(scoreState, rush);
        arcaneCast = true;
        for (let r = 0; r < BOARD_SIZE; r++) {
          for (let c = 0; c < BOARD_SIZE; c++) clearCells.add(`${r},${c}`);
        }
        lex.lastEvent = { kind: 'arcane', word, points: bonus, combo: scoreState.combo, score: scoreState.score, at: Date.now() };
        bannerText = `ARCANE! The whole board clears. +${bonus}`;
        bannerKind = 'arcane';
        bannerHold = SPELL_BANNER_MS;
      }
    }

    showBanner(bannerText, bannerKind, bannerHold);
    renderHud();
    renderSpellbook();
    renderGrimoire();
    renderTopWords();
    renderBoard({ cells: spellCells.size > 0 ? new Set([...clearCells].filter((k) => spellCells.has(k))) : clearCells, cls: spellCells.size > 0 ? 'spellcast' : 'clearing' });
    if (spellCells.size > 0) {
      // Spell tiles glow gold; the rest of the clearing tiles lift away.
      for (const key of clearCells) {
        if (spellCells.has(key)) continue;
        const [r, c] = key.split(',').map(Number);
        tileEls[r * BOARD_SIZE + c].classList.add('clearing');
      }
    }
    await sleep(CLEAR_MS);

    for (const key of clearCells) {
      const [r, c] = key.split(',').map(Number);
      grid[r][c] = null;
    }
    if (arcaneCast) {
      grimoireReset(grimoire);
      showBanner('The grimoire resets — cast all six spells again.', 'arcane', SPELL_BANNER_MS);
      renderGrimoire();
      renderSpellbook();
    }
    if (windCast) {
      shuffleBoard(grid, scoreState.level);
    } else {
      const rain = scoreState.rainNext;
      scoreState.rainNext = false;
      settleBoard(grid, scoreState.level, rain);
    }
    comboAfterClear(scoreState);
    renderAll();
    await sleep(CASCADE_MS);

    if (!hasMove(grid)) {
      shuffleBoard(grid, scoreState.level);
      showBanner('No moves left — the board reshuffles.', '');
      renderAll();
    }
  }
}

// ---------- input: mouse ----------

function tileFromEvent(event) {
  const tile = event.target.closest('.tile');
  if (!tile) return null;
  return [Number(tile.dataset.r), Number(tile.dataset.c)];
}

function onTileClick(pos) {
  if (phase !== 'playing' || busy) return;
  if (!selected) {
    selected = pos;
    cursor = pos;
    renderBoard();
    return;
  }
  if (selected[0] === pos[0] && selected[1] === pos[1]) {
    selected = null;
    renderBoard();
    return;
  }
  if (adjacent(selected, pos)) {
    const from = selected;
    selected = null;
    trySwap(from, pos);
  } else {
    selected = pos;
    cursor = pos;
    renderBoard();
  }
}

$('board').addEventListener('click', (event) => {
  const pos = tileFromEvent(event);
  if (pos) onTileClick(pos);
});

$('board').addEventListener('pointerdown', (event) => {
  const pos = tileFromEvent(event);
  if (pos) dragStart = pos;
});

$('board').addEventListener('pointerup', (event) => {
  if (!dragStart) return;
  const pos = tileFromEvent(event);
  const from = dragStart;
  dragStart = null;
  if (pos && (pos[0] !== from[0] || pos[1] !== from[1]) && adjacent(from, pos)) {
    selected = null;
    trySwap(from, pos);
  }
});

// ---------- input: keyboard ----------

document.addEventListener('keydown', (event) => {
  if (phase === 'howto' && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    startGame();
    return;
  }
  if (phase === 'over' && event.key === 'Enter') {
    event.preventDefault();
    startGame();
    return;
  }
  if (phase !== 'playing' || busy) return;
  const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (event.key in arrows) {
    event.preventDefault();
    const [dr, dc] = arrows[event.key];
    if (selected) {
      const target = [selected[0] + dr, selected[1] + dc];
      if (target[0] >= 0 && target[0] < BOARD_SIZE && target[1] >= 0 && target[1] < BOARD_SIZE) {
        const from = selected;
        selected = null;
        trySwap(from, target);
      }
    } else {
      cursor = [
        Math.min(BOARD_SIZE - 1, Math.max(0, cursor[0] + dr)),
        Math.min(BOARD_SIZE - 1, Math.max(0, cursor[1] + dc)),
      ];
      renderBoard();
    }
    return;
  }
  if (event.key === ' ') {
    event.preventDefault();
    if (!selected) {
      selected = cursor;
    } else if (selected[0] === cursor[0] && selected[1] === cursor[1]) {
      selected = null;
    } else {
      selected = cursor;
    }
    renderBoard();
  }
});

// ---------- buttons ----------

$('start-btn').addEventListener('click', startGame);
$('again-btn').addEventListener('click', startGame);
