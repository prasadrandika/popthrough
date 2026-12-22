// npm run build: src/ -> docs/ (what GitHub Pages serves)
import { build } from 'esbuild';
import { copyFileSync, readFileSync, writeFileSync, rmSync, mkdirSync, readdirSync } from 'node:fs';
mkdirSync('docs', { recursive: true }); for (const f of readdirSync('docs')) if (f.endsWith('.js')) rmSync('docs/' + f);
const common = { bundle: true, minify: true, target: 'es2022', legalComments: 'none' };
await build({ ...common, entryPoints: ['src/main.js'], outfile: 'docs/main.js', format: 'esm' });
const w = await build({ ...common, entryPoints: ['src/worker.js'], format: 'iife', write: false });
writeFileSync('docs/worker.js', readFileSync('src/aruco.js', 'utf8') + '\n' + w.outputFiles[0].text);
copyFileSync('src/aruco.js', 'docs/aruco.js'); copyFileSync('src/index.html', 'docs/index.html'); writeFileSync('docs/.nojekyll', '');
