// LEXOMANCY v3 — scoring: points, combo, levels, and the round's record.

const POINTS_PER_LETTER = 10;
const MEGA_WORD_LEN = 6;
const MEGA_WORD_BONUS = 50;
const COMBO_MAX = 12;
const RUSH_SECONDS = 20;
const LEVEL_SCORES = [0, 1000, 2500, 4500, 7000];

function levelForScore(score) {
  let level = 1;
  for (let i = 0; i < LEVEL_SCORES.length; i++) {
    if (score >= LEVEL_SCORES[i]) level = i + 1;
  }
  return level;
}

function makeScore() {
  return {
    score: 0,
    combo: 1,
    bestCombo: 1,
    level: 1,
    words: 0,
    longestWord: '',
    bestWord: null, // { word, points }
    topWords: [], // [{ word, points }] best first, at most 5
    spellsCast: [], // [{ name, points }] in cast order
    bestSpell: null, // { name, points }
    goldActive: false,
    rainNext: false,
  };
}

// Score one cleared word. `combo` is the multiplier in force for this
// clear; `rush` doubles, `gold` triples. Returns the points gained.
function scoreWord(state, word, combo, rush) {
  let points = POINTS_PER_LETTER * word.length * combo;
  if (rush) points *= 2;
  if (state.goldActive) {
    points *= 3;
    state.goldActive = false;
  }
  const mega = word.length >= MEGA_WORD_LEN;
  if (mega) points += MEGA_WORD_BONUS;
  state.score += points;
  state.words += 1;
  if (word.length > state.longestWord.length) state.longestWord = word;
  if (!state.bestWord || points > state.bestWord.points) {
    state.bestWord = { word, points };
  }
  state.topWords.push({ word, points });
  state.topWords.sort((a, b) => b.points - a.points);
  state.topWords = state.topWords.slice(0, 5);
  state.level = levelForScore(state.score);
  return { points, mega };
}

function scoreSpell(state, name, rush) {
  const def = SPELLS[name];
  const points = rush ? def.points * 2 : def.points;
  state.score += points;
  state.spellsCast.push({ name, points });
  if (!state.bestSpell || points > state.bestSpell.points) {
    state.bestSpell = { name, points };
  }
  state.level = levelForScore(state.score);
  return points;
}

function scoreArcane(state, rush) {
  const points = rush ? ARCANE_BONUS * 2 : ARCANE_BONUS;
  state.score += points;
  state.spellsCast.push({ name: ARCANE_WORD, points });
  if (!state.bestSpell || points > state.bestSpell.points) {
    state.bestSpell = { name: ARCANE_WORD, points };
  }
  state.level = levelForScore(state.score);
  return points;
}

// The combo climbs with every clear and falls back to x1 on a wasted swap.
function comboAfterClear(state) {
  state.combo = Math.min(COMBO_MAX, state.combo + 1);
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;
}

function comboReset(state) {
  state.combo = 1;
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function formatScore(score) {
  return score.toLocaleString('en-US');
}
