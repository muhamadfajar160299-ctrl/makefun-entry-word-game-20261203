// LEXOMANCY v3 — the hand-in (Node 22, standard library only): copy
// game/ and screenshots/ from beside this file to /output and write
// /output/dossier.json with the vendored make.fun library, so the judge
// reads the game exactly as it plays. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail fast, with a plain message, when the entry is incomplete: a
// missing page or an empty screenshots folder is a build mistake, and it
// is clearer to hear it here than from buildDossier's caps below.
const page = join(here, 'game', 'index.html');
if (!existsSync(page)) {
  console.error('main.ts: game/index.html is missing: the game is a directory of static files, its index.html at its root');
  process.exit(1);
}
const shotsDir = join(here, 'screenshots');
if (!existsSync(shotsDir)) {
  console.error('main.ts: screenshots/ is missing: an entry hands in 3 or 4 renders of its game, the first by name the cover');
  process.exit(1);
}

// The output directory is only ever created, never emptied: the grader
// hands us a fresh one, and a local run keeps whatever it already holds.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the dossier's bytes; the rest refuse an entry the scorer would refuse
// (more than 4 screenshots or one over 256 KiB; game/ past 993 entries or
// 48 MiB, or a path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
