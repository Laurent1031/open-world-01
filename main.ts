// Lantern Vale v2 — hand-in program (Node 22, standard library only).
// v2 adds villager dialogue, landmark discovery, moving weather and
// procedural sound to the open world; this program's job is unchanged.
//
// The game itself is the static site under game/ (open game/index.html in a
// desktop browser; it needs no network and no build step). This program's
// only job is to deliver it: copy game/ and screenshots/ from beside this
// file into the output directory and write dossier.json there with the
// vendored make.fun library, which is the summary the judge reads.
//
// In the grader the output directory is /output. Locally, point
// MAKEFUN_OUTPUT_DIR at a scratch folder instead:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces, so a local run refuses exactly what the
// grader would: at most 4 screenshots of 256 KiB each, a bounded game tree,
// and a dossier text budget of 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  // One line of confirmation for a local run; the grader ignores stdout.
  console.log(`Lantern Vale v2 handed in: dossier.json (${dossier.length} bytes) in ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Lantern Vale refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
