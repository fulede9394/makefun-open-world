// Embervale — The Lantern Road: hand-in program.
//
// The game itself is the static site under game/ (index.html plus plain
// scripts, no build step, no network). This program copies game/ and
// screenshots/ next to the output directory and writes dossier.json with
// the vendored make.fun library, exactly as the bounty asks.
//
//   node main.ts                          -> writes /output (grader)
//   MAKEFUN_OUTPUT_DIR=out node main.ts   -> writes ./out (local check)

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: 160 KiB of source text in the dossier, at most four
// screenshots of 256 KiB, and a roomy ceiling on the game tree itself.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearContents(dir: string): void {
  // Empty a directory without removing the directory itself: the grader
  // mounts /output, so the folder must survive between runs.
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function stage(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  clearContents(to);
  cpSync(from, to, { recursive: true });
}

mkdirSync(out, { recursive: true });
stage(join(here, 'game'), join(out, 'game'));
stage(join(here, 'screenshots'), join(out, 'screenshots'));

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter(name => !name.startsWith('.'));
  console.log(`Embervale handed in: game/ + ${shots.length} screenshots + dossier.json (${dossier.length} bytes) -> ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
