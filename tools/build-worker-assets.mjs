// Builds generated/worker-assets.json for the Cloudflare Worker (worker.js).
// Workers cannot read files from disk, so the admin panel files (which are not public)
// and the fonts CSS are packed into one JSON file that the Worker imports.
// Wrangler runs this automatically before "wrangler dev" and "wrangler deploy"
// (see the "build" section in wrangler.jsonc).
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
};

const outDir = path.join(root, 'generated');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'worker-assets.json'), JSON.stringify(bundle));
console.log(`[worker-assets] Wrote generated/worker-assets.json (${JSON.stringify(bundle).length} bytes).`);
