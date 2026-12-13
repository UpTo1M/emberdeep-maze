// Emberdeep hand-in program: copies the playable game and its screenshots to
// the output directory and writes the dossier the judge reads.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
if (join(root, 'game') === join(output, 'game')) throw new Error('Output must be outside the source root');
const copy = (name: string) => cpSync(join(root, name), join(output, name), { recursive: true });
mkdirSync(output, { recursive: true });
copy('game');
mkdirSync(join(output, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) copy('screenshots');
writeFileSync(join(output, 'dossier.json'), buildDossier(output, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
}));
console.log('Emberdeep dossier written to', join(output, 'dossier.json'));
