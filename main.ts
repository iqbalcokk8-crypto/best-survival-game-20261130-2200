// main.ts — TIDELIGHT hand-in for make.fun best-survival-game-20261130-2200.
// Node 22, standard library only. Copies game/ and screenshots/ from this
// repository into the output directory and writes dossier.json with
// buildDossier from vendor/makefun-game.ts. The output directory is
// MAKEFUN_OUTPUT_DIR outside the grader, /output inside it.
//
// The copy is deterministic: entries are walked in sorted order, only plain
// files and directories are copied, and the dossier bytes are whatever
// buildDossier writes from the copied tree, so two runs write identical bytes.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

function copyTreeInto(sourceDir: string, targetDir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const stack: Array<[string, string]> = [[sourceDir, targetDir]];
  while (stack.length > 0) {
    const [from, to] = stack.pop()!;
    mkdirSync(to, { recursive: true });
    const entries = readdirSync(from, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const entry of entries) {
      const src = join(from, entry.name);
      const dst = join(to, entry.name);
      if (entry.isDirectory()) {
        stack.push([src, dst]);
      } else if (entry.isFile()) {
        cpSync(src, dst);
        files += 1;
        bytes += statSync(src).size;
      } else {
        throw new Error(`main.ts: ${src} is not a plain file or directory`);
      }
    }
  }
  return { files, bytes };
}

function requireDir(path: string, label: string): void {
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    throw new Error(`main.ts: ${label} is missing (expected a directory at ${path})`);
  }
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  requireDir(gameDir, 'game/');
  requireDir(shotsDir, 'screenshots/');

  // Start from a clean output tree so stale files from an earlier run
  // can never leak into the hand-in.
  rmSync(join(OUTPUT_DIR, 'game'), { recursive: true, force: true });
  rmSync(join(OUTPUT_DIR, 'screenshots'), { recursive: true, force: true });
  rmSync(join(OUTPUT_DIR, 'dossier.json'), { force: true });
  mkdirSync(OUTPUT_DIR, { recursive: true });

  const game = copyTreeInto(gameDir, join(OUTPUT_DIR, 'game'));
  const shots = copyTreeInto(shotsDir, join(OUTPUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);

  // Keep the run report on stdout only; the bytes on disk are the entry.
  const indexHtml = readFileSync(join(OUTPUT_DIR, 'game', 'index.html'));
  console.log(
    `TIDELIGHT hand-in: game/ ${game.files} files (${game.bytes} bytes), ` +
      `screenshots/ ${shots.files} files (${shots.bytes} bytes), ` +
      `index.html ${indexHtml.length} bytes, dossier.json ${dossier.length} bytes -> ${OUTPUT_DIR}`,
  );
}

main();
