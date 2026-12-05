// LEXOMANCY — boot: reads the page's query (?seed= for a repeatable
// board, ?t= for a shorter clock, ?spell= to plant one spell word one
// swap away), builds the game, and wires the buttons.
import { LexomancyGame } from './game.js';
import { createUI } from './render.js';
import { attachInput } from './input.js';
import { createSound } from './audio.js';
import { WORD_SET } from './words.js';

const params = new URLSearchParams(window.location.search);
const seed = params.has('seed') ? Number(params.get('seed')) || 7 : undefined;
const timeLimit = params.has('t') ? Math.max(5, Number(params.get('t')) || 120) : undefined;
const spellParam = (params.get('spell') || '').toUpperCase();
const spellWord = spellParam.length >= 3 && spellParam.length <= 6 && WORD_SET.has(spellParam) ? spellParam : null;

const ui = createUI();
const sound = createSound();
const game = new LexomancyGame({ ui, sound, seed, timeLimit, spellWord });
attachInput(game, ui, sound);

ui.drawBoard(game.grid, null, game.input.cursor);
ui.drawHUD(game);

document.getElementById('start-btn').addEventListener('click', () => game.start());
document.getElementById('again-btn').addEventListener('click', () => game.start());
document.getElementById('shuffle-btn').addEventListener('click', () => game.shuffle());
document.getElementById('menu-btn').addEventListener('click', () => {
  clearInterval(game.timer);
  game.state = 'menu';
  ui.showScreen('menu');
});
const soundBtn = document.getElementById('sound-btn');
soundBtn.addEventListener('click', () => {
  const on = sound.toggle();
  soundBtn.textContent = `SOUND: ${on ? 'ON' : 'OFF'}`;
});

// The handle the playtest and the screenshot driver use.
window.__lexomancy = {
  get state() { return game.state; },
  get score() { return game.score; },
  get words() { return game.words; },
  get bestCombo() { return game.bestCombo; },
  get timeLeft() { return game.timeLeft; },
  get level() { return game.level; },
  board: game.board,
  input: game.input,
  start: () => game.start(),
  trySwap: (r1, c1, r2, c2) => game.trySwap(r1, c1, r2, c2),
  game,
};
