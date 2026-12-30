// Menyusun css/app.css untuk server produksi. Dijalankan hanya saat image Docker dibuat (lihat Dockerfile);
// di laptop halaman tetap memakai Tailwind Play CDN, tanpa build step.
//
//   node docker/build-css.mjs <folder aplikasi> <folder kerja berisi node_modules tailwindcss>
//
// 1. js/tailwind-setup.js dijalankan dengan `document` tiruan, supaya tema dan CSS-nya hanya ditulis di satu tempat.
// 2. Tailwind menyusun CSS dari tema itu dan dari class yang dipakai di html/, php/, dan js/.
// 3. Dua tag <script> Tailwind di setiap halaman diganti satu <link rel="stylesheet">.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

const app = resolve(process.argv[2] ?? '.');
const work = resolve(process.argv[3] ?? '.');
const files = (dir) => readdirSync(join(app, dir), { withFileTypes: true })
  .flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]));

// 1. Tema + CSS dari js/tailwind-setup.js
const context = {
  tailwind: {},
  document: { createElement: () => ({}), head: { append: (el) => { context.style = el; }, appendChild: (el) => { context.style = el; } } },
};
runInNewContext(readFileSync(join(app, 'js/tailwind-setup.js'), 'utf8'), context);
if (!context.style?.textContent) throw new Error('js/tailwind-setup.js tidak menghasilkan CSS.');

// Isi "@layer components" dikeluarkan dari layer: di dalam layer, class yang namanya disusun JavaScript
// (misalnya `badge-${tone}`) akan dibuang Tailwind karena tidak ditemukan utuh di kode.
const { before, inside, after } = unwrap(context.style.textContent, '@layer components {');
writeFileSync(join(work, 'input.css'), `@tailwind base;\n@tailwind components;\n${before}\n${inside}\n@tailwind utilities;\n${after}`);

/** Memisahkan isi blok yang diawali `opening` dari CSS sebelum dan sesudahnya. */
function unwrap(text, opening) {
  const from = text.indexOf(opening);
  if (from < 0) throw new Error(`"${opening}" tidak ditemukan di js/tailwind-setup.js.`);
  const open = from + opening.length - 1;
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    if (text[i] === '}' && --depth === 0) {
      return { before: text.slice(0, from), inside: text.slice(open + 1, i), after: text.slice(i + 1) };
    }
  }
  throw new Error('Kurung kurawal di js/tailwind-setup.js tidak seimbang.');
}

// 2. Susun
const content = ['html/**/*.html', 'php/**/*.php', 'js/**/*.js', 'index.html'].map((glob) => join(app, glob));
writeFileSync(join(work, 'tailwind.config.cjs'), `module.exports = ${JSON.stringify({ ...context.tailwind.config, content }, null, 2)};`);
execFileSync(join(work, 'node_modules/.bin/tailwindcss'),
  ['-c', 'tailwind.config.cjs', '-i', 'input.css', '-o', join(app, 'css/app.css'), '--minify'], { cwd: work, stdio: 'inherit' });

// 3. Ganti tag <script> di setiap halaman
const TAGS = /[ \t]*<script src="https:\/\/cdn\.tailwindcss\.com\/[^"]*"><\/script>\s*<script src="([./]*)js\/tailwind-setup\.js"><\/script>[^\n]*/;
let pages = 0;
for (const file of ['index.html', ...files('html'), ...files('php')].filter((f) => /\.(html|php)$/.test(f))) {
  const path = join(app, file);
  const html = readFileSync(path, 'utf8');
  if (!TAGS.test(html)) continue;
  writeFileSync(path, html.replace(TAGS, '  <link rel="stylesheet" href="$1css/app.css">'));
  pages++;
}
console.log(`css/app.css ${(statSync(join(app, 'css/app.css')).size / 1024).toFixed(0)} KB, dipakai ${pages} halaman (${relative(process.cwd(), app) || '.'})`);
