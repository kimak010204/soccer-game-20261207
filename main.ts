// main.ts — entrypoint for the Azure Strikers Soccer entry.
//
// Copies game/ and screenshots/ from this repository into the output
// directory (MAKEFUN_OUTPUT_DIR, default /output) and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Node 22, standard library only, no network, deterministic: two runs
// write byte-identical output.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));

function outputDir(): string {
  const env = process.env.MAKEFUN_OUTPUT_DIR;
  return env && env.length > 0 ? resolve(env) : '/output';
}

function main(): void {
  const out = outputDir();
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');

  if (!existsSync(gameDir)) {
    throw new Error('main.ts: game/ directory missing from repository');
  }
  if (!existsSync(shotsDir)) {
    throw new Error('main.ts: screenshots/ directory missing from repository');
  }

  // Start from a clean output directory so stale files can never leak
  // into a run and break determinism.
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  // Copy the playable game and the screenshots, preserving file modes.
  cpSync(gameDir, join(out, 'game'), { recursive: true });
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

  // The dossier is built from what was just copied, so it always
  // describes exactly the files handed in.
  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);

  console.log(`main.ts: wrote ${out} (game/ + screenshots/ + dossier.json)`);
}

main();
