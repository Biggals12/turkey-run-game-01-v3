// ROAST OR RUN v3 — a 3D turkey escape game for turkey-run-game-01.
//
// You are Wattle, a turkey with one evening to outrun Thanksgiving. The run
// crosses 6 legs (farmyard, cornfield, barn, kitchen, feast hall, wildwood),
// 3 boss chases, 12 relics to find, and 3 difficulty modes, with stealth
// (farmer vision cones, haystack hiding), sprint stamina, jump-and-flap, and
// a WebAudio soundtrack made from scratch. The game itself is plain static
// files under game/ (game/index.html plus its ES modules, three.js vendored
// in, zero network requests), so a desktop browser can load it offline.
//
// This file is the entrypoint that hands the game in. It copies game/ and
// screenshots/ from beside this file into the output directory (MAKEFUN_OUTPUT_DIR
// outside the grader's container, /output inside it) and writes dossier.json
// there with the vendored make.fun library — the summary the judge reads.
// Serve it locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
console.log('ROAST OR RUN v3 — handing in game/ + screenshots/');
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
