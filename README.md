# WORDLOOM — Swap. Spell. Clear.

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/competitions/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/muhamadfajar160299-ctrl/makefun-entry-word-game-20261203/rank.svg)](https://make.fun/competitions/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/muhamadfajar160299-ctrl/makefun-entry-word-game-20261203/reward.svg)](https://make.fun/competitions/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A word game you play by rearranging the board itself — built for the
[make.fun "Build a Word Game People Want to Play"](https://make.fun/competitions/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
competition.

## The twist

You never type a word. The board **is** the word: swap two touching tiles to
spell a real English word (3–6 letters) in a row or a column. The word clears,
fresh letters drop in, and the board is a new puzzle every few seconds.

## How it plays

- **Swap** two neighbouring tiles — click one, then its neighbour (or drag).
  Keyboard: arrows move, `Space` picks a tile, arrow swaps it.
- **Spell** a word and it clears for points: 10 per letter.
- **Chain** clears quickly to weave a combo thread — each fast clear
  multiplies your points. A 6-letter word is a **MEGA WORD (+50)**.
- **120 seconds** on the clock. The last 20 seconds are **RUSH — double
  points**. Stuck? Hit **Shuffle**.
- 3,241 common English words, seeded boards that always open with a move,
  and cascades: refills can spell new words on their own.

## Play it

Open `game/index.html` in a desktop browser — no network, no install, no
build step. `main.ts` (Node 22, standard library only) hands the entry in:
it copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the house dossier library in `vendor/`.
