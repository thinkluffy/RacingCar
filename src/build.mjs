import { cpSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'src', 'game');
const destination = process.argv.includes('--sites') ? join(root, 'dist') : join(root, 'output', 'web');
const parent = dirname(destination);
mkdirSync(parent, { recursive: true });

const work = mkdtempSync(join(parent, '.build-'));
const next = join(work, 'next');
const previous = join(work, 'previous');
try {
  cpSync(source, next, { recursive: true });
  if (existsSync(destination)) renameSync(destination, previous);
  try {
    renameSync(next, destination);
  } catch (error) {
    if (existsSync(previous) && !existsSync(destination)) renameSync(previous, destination);
    throw error;
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log('Built static game in ' + destination);
