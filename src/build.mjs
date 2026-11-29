import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build, transform } from 'esbuild';
import JavaScriptObfuscator from 'javascript-obfuscator';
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
function writeModule(name, code) {
  const hash = createHash('sha256').update(code).digest('hex').slice(0, 16);
  const filename = name + '.' + hash + '.js';
  writeFileSync(join(next, filename), code);
  return './' + filename;
}

try {
  const entryPage = join(source, 'index.html');
  cpSync(source, next, {
    recursive: true,
    filter: path => path !== entryPage && !path.endsWith('.js') && !path.endsWith('.map')
  });

  cpSync(join(root, 'LICENSE'), join(next, 'LICENSE'));

  // Keep the renderer's public exports and its license intact.
  const engine = await transform(readFileSync(join(source, 'vendor/three.module.js'), 'utf8'), {
    format: 'esm', target: 'es2022', minify: true, legalComments: 'inline'
  });
  const engineURL = writeModule('three', engine.code);
  const bundle = await build({
    entryPoints: [join(source, 'game.js')],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    minify: true,
    plugins: [{
      name: 'vendored-three',
      setup(plugin) {
        plugin.onResolve({ filter: /^\.\/vendor\/three\.module\.js$/ }, () => ({ path: engineURL, external: true }));
      }
    }]
  });
  const code = JavaScriptObfuscator.obfuscate(bundle.outputFiles[0].text, {
    target: 'browser-no-eval',
    seed: 2026,
    ignoreImports: true,
    renameGlobals: true,
    stringArrayThreshold: 0.65,
    sourceMap: false
  }).getObfuscatedCode();
  const gameURL = writeModule('game', code);
  const html = readFileSync(entryPage, 'utf8');
  const entry = /(<script type="module" src=")\.\/game\.js(?:\?[^"]*)?("><\/script>)/;
  if (!entry.test(html)) throw new Error('Game module entry missing from index.html');
  writeFileSync(join(next, 'index.html'), html.replace(entry, '$1' + gameURL + '$2'));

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
