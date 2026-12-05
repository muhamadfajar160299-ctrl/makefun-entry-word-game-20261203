// LEXOMANCY — the entrypoint: hands the game in. It copies game/ and
// screenshots/ from this repository into the output directory and writes
// dossier.json with the house dossier library in vendor/.
// Node 22, standard library only. Paths come from this file's own
// location (the grader runs with cwd /), and the output directory is
// only ever created, never deleted.
import { cpSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Pre-flight: the four screenshots must exist and each stay under the
// 256 KiB cap the house enforces. Fail loudly here instead of handing
// the grader a submission that cannot score.
const SHOT_MAX_BYTES = 262144;
const shots = readdirSync(join(here, 'screenshots')).filter((f) => f.endsWith('.jpg')).sort();
if (shots.length !== 4) throw new Error(`expected 4 screenshots, found ${shots.length}`);
for (const shot of shots) {
  const size = statSync(join(here, 'screenshots', shot)).size;
  if (size > SHOT_MAX_BYTES) throw new Error(`screenshot ${shot} is ${size} bytes, over the ${SHOT_MAX_BYTES} cap`);
}

mkdirSync(join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  }),
);
