// Builds generated/pages-assets.json for the Cloudflare Pages worker (public/_worker.js).
// Cloudflare cannot read project files from disk at run time, so the admin panel files
// (which are not public), the site HTML pages and the fonts CSS are packed into one JSON
// file that the worker imports.
// Run it before "wrangler pages dev" / "wrangler pages deploy"; the npm scripts do this
// for you. For deployments from GitHub in the Pages dashboard, set the build command to:
//   node tools/build-pages-assets.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const bundle = {
  html: read('admin/admin.html'),
  js: read('admin/admin.js'),
  css: read('admin/admin.css'),
  fontsCss: read('public/fonts/fonts.css'),
  indexHtml: read('public/index.html'),
  editorHtml: read('public/editor.html'),
};

const outDir = path.join(root, 'generated');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'pages-assets.json'), JSON.stringify(bundle));
console.log(`[pages-assets] Wrote generated/pages-assets.json (${JSON.stringify(bundle).length} bytes).`);
