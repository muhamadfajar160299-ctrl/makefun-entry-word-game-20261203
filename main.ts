// WORDLOOM hand-in — copies the game and its screenshots to the output
// directory, then writes the dossier the judge reads.
//
// The grader runs this with Node 22, the repository read-only at /bot and
// a writable /output. Outside the grader, MAKEFUN_OUTPUT_DIR stands in
// for /output. Everything is resolved from this file's own location, never
// from the working directory, and the output directory is only ever
// created, never deleted.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// The dossier's source text is capped at 160 KiB (see the competition rules).
const TEXT_MAX_BYTES = 163840;

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

for (const dir of ["game", "screenshots"]) {
  if (!existsSync(join(root, dir))) throw new Error("WORDLOOM hand-in: missing " + dir + "/ in " + root);
}

mkdirSync(out, { recursive: true });
mkdirSync(join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });

cpSync(join(root, "game"), join(out, "game"), { recursive: true });
cpSync(join(root, "screenshots"), join(out, "screenshots"), { recursive: true });

const dossier = buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES });
writeFileSync(join(out, "dossier.json"), dossier);
console.log("WORDLOOM dossier written:", dossier.length, "bytes ->", join(out, "dossier.json"));
