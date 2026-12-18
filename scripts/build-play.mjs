/* Copy the static play build into dist/ for GitHub Pages (Kodawari10/parrot-palm-play).
 * Paths stay relative so the site works from a project subpath. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

const files = [
  'index.html',
  'css/style.css',
  'js/logic.js',
  'js/maps.js',
  'js/art.js',
  'js/audio.js',
  'js/game.js',
  'js/install.js',
  'manifest.webmanifest',
  'sw.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'img/parrot-mango.webp',
  'img/parrot-pip.webp',
  'img/parrot-nova.webp',
  'img/parrot-lulu.webp',
  'img/parrot-sol.webp',
  'img/grove-coconut.webp',
  'img/palm-tree.webp',
  'img/map-coconut.webp',
  'img/map-starfruit.webp',
  'img/map-moonpearl.webp'
];

fs.rmSync(dist, { recursive: true, force: true });
for (const rel of files) {
  const from = path.join(root, rel);
  const to = path.join(dist, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
fs.writeFileSync(path.join(dist, 'README.md'), `# Parrot Island

Play it here: https://kodawari10.github.io/parrot-palm-play/

This folder is the static play build produced by \`scripts/build-play.mjs\`. It works on mobile and desktop, including from a GitHub Pages subpath, and offline once loaded.
`);

const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
if (/<\s*(?:script|link|img)[^>]+(?:src|href)\s*=\s*["']\//i.test(html)) {
  console.error('dist/index.html has a root-absolute asset path');
  process.exit(1);
}
console.log('play build:', dist);
