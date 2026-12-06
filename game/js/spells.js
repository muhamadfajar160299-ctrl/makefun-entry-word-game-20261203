// LEXOMANCY v3 — the spells: six magic words, each with an effect and a
// price in points, plus the GRIMOIRE that binds them into one long goal.

const SPELL_ORDER = ['FIRE', 'RAIN', 'FROST', 'WIND', 'GOLD', 'BOMB'];

const SPELLS = {
  FIRE: {
    points: 50,
    effect: 'fire',
    blurb: 'burns a full row',
    cast: 'FIRE! The row goes up in flames.',
  },
  RAIN: {
    points: 30,
    effect: 'rain',
    blurb: 'next refill is all vowels',
    cast: 'RAIN! Vowels pour from the sky.',
  },
  FROST: {
    points: 30,
    effect: 'frost',
    blurb: '+15 seconds',
    cast: 'FROST! Time freezes for 15 seconds.',
  },
  WIND: {
    points: 30,
    effect: 'wind',
    blurb: 'shuffles the board, free',
    cast: 'WIND! The board spins into a new shape.',
  },
  GOLD: {
    points: 30,
    effect: 'gold',
    blurb: 'your next word is worth x3',
    cast: 'GOLD! Your next word is worth triple.',
  },
  BOMB: {
    points: 30,
    effect: 'bomb',
    blurb: 'blasts a 3x3 block',
    cast: 'BOMB! A 3x3 block explodes.',
  },
};

const ARCANE_WORD = 'ARCANE';
const ARCANE_BONUS = 150;

function isSpellWord(word) {
  return Object.prototype.hasOwnProperty.call(SPELLS, word);
}

function spellOf(word) {
  return SPELLS[word] || null;
}

// The grimoire: one slot per spell, lit when that spell has been cast
// this round. Cast all six and ARCANE wakes up.
function makeGrimoire() {
  return { cast: new Set(), ready: false };
}

function grimoireLight(grimoire, spell) {
  grimoire.cast.add(spell);
  if (SPELL_ORDER.every((name) => grimoire.cast.has(name))) grimoire.ready = true;
}

function grimoireReset(grimoire) {
  grimoire.cast.clear();
  grimoire.ready = false;
}

function grimoireCount(grimoire) {
  return grimoire.cast.size;
}
