// Duskrunner: Golden Isle Air Rally — competition entrypoint (Node 22, standard library only).
//
// The game itself lives in game/ as plain static ES modules (three.js vendored
// under game/vendor/). This program stages the entry for the grader: it copies
// game/ and screenshots/ into the output directory and writes dossier.json via
// the kit's buildDossier library.
//
// Outside the grader, set MAKEFUN_OUTPUT_DIR to control where files land:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });

// Screenshots are optional at build time but the gate requires 3-4; refuse to
// stage an entry that would fail the screenshots row rather than ship a dud.
const shotsDir = join(repoRoot, 'screenshots');
const shotNames = existsSync(shotsDir) ? readdirSync(shotsDir) : [];
if (shotNames.length < 3) {
  console.error(`screenshots/ holds ${shotNames.length} image(s); the gate needs 3-4. Capture them first.`);
  process.exit(1);
}
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`Staged Duskrunner: Golden Isle Air Rally to ${outDir}: game/, screenshots/ (${shotNames.length}), dossier.json.`);
