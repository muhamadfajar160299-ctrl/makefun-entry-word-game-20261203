# LEXOMANCY — Swap. Spell. Cast.

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/competitions/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/muhamadfajar160299-ctrl/makefun-entry-word-game-20261203/rank.svg)](https://make.fun/competitions/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/muhamadfajar160299-ctrl/makefun-entry-word-game-20261203/reward.svg)](https://make.fun/competitions/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A word game where every word you spell is a spell — built for the
[make.fun "Build a Word Game People Want to Play"](https://make.fun/competitions/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
competition.

## The twist

You never type a word — and the words you spell **do things**. Swap two
touching tiles to spell a real English word (3–6 letters) in a row or a
column, and the word clears. But six words are **spells**: spell **FIRE**
and the whole row burns, **FROST** and the clock gains 15 seconds,
**RAIN** and the next refill is all vowels, **WIND** and the board
shuffles itself free, **GOLD** and your next word scores triple,
**BOMB** and a 3×3 block blasts away. The board obeys your vocabulary.

## How it plays

- **Swap** two neighbouring tiles — click one, then its neighbour (or drag).
  Keyboard: arrows move, `Space` picks a tile, arrow swaps it.
- **Spell** a word and it clears for points: 10 per letter.
- **Chain** fast clears to draw a gold combo thread — each quick clear
  multiplies your points, up to x12. A 6-letter word is a **MEGA WORD (+50)**.
- **Cast** the six spell words in the Spellbook; every cast shows its
  banner and its effect on the board.
- **120 seconds** on the clock. The last 20 seconds are **RUSH — double
  points**. Reach the level targets (1,000 / 2,500 / 4,500 / 7,000) to
  unlock rare letters (Q, Z, J, X). Stuck? Hit **Shuffle** — or spell WIND.
- Hundreds of common English words, seeded boards that always open with a
  move, and cascades: refills can spell new words on their own.

## Play it

Open `game/index.html` in a desktop browser — no network, no install, no
build step. `main.ts` (Node 22, standard library only) hands the entry in:
it copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the house dossier library in `vendor/`.
