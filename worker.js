// Cloudflare Workers entry. Deploy with: npm run deploy  (see README, section 7)
// - Templates and uploaded images live in one KV namespace (binding: NOKSHA_KV).
// - public/ is served as Workers Static Assets; this Worker runs first for every request.
// - API, admin panel, uploads and export fonts are handled by the same Express app as locally.
import { env } from 'cloudflare:workers';
import { handleAsNodeRequest } from 'cloudflare:node';
import { readConfig } from './config.js';
import { createKvStore } from './store.js';
import { createApp, buildEmbedFontsCss, notFoundPageHtml } from './app.js';
// Admin panel files + fonts CSS, packed by tools/build-worker-assets.mjs (Wrangler runs it
// before dev/deploy). Admin files are not in public/, so visitors can never fetch them directly.
import workerAssets from './generated/worker-assets.json';
import seed from './seed/templates.json';

const cfg = readConfig(env);

const store = createKvStore({ kv: env.NOKSHA_KV, seed });
// No store.init() here: Workers do not allow I/O at the top level. The KV store
// uses the starter templates until the first admin save writes them to KV.

// Export fonts: read the font files from the static assets once, then keep the CSS in memory.
let embedCssPromise;
function getEmbedFontsCss() {
  if (!embedCssPromise) {
    embedCssPromise = (async () => {
      const css = workerAssets.fontsCss;
      const names = [...new Set([...css.matchAll(/url\('\.\/([^']+)'\)/g)].map((m) => m[1]))];
      const files = {};
      await Promise.all(names.map(async (name) => {
        const res = await env.ASSETS.fetch(new Request(`https://assets.internal/fonts/${name}`));
        files[name] = new Uint8Array(await res.arrayBuffer());
      }));
      return buildEmbedFontsCss(css, (name) => files[name] || new Uint8Array());
    })().catch((err) => { embedCssPromise = undefined; throw err; });
  }
  return embedCssPromise;
}

const app = createApp({
  cfg,
  store,
  adminFiles: workerAssets,
  embedFontsCss: getEmbedFontsCss,
  serveStatic: false,
});
app.listen(3000);

function isAppPath(pathname) {
  if (pathname === '/api/site' || pathname.startsWith('/api/')) return true;
  if (pathname.startsWith('/uploads/')) return true;
  if (pathname === '/fonts-embed.css') return true;
  if (pathname === cfg.adminPath || pathname === `${cfg.adminPath}/` || pathname.startsWith(`${cfg.adminPath}/`)) return true;
  return false;
}

const notFoundHtml = notFoundPageHtml();

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const { pathname } = url;

    // API, admin panel, uploads and export fonts are handled by the Express app.
    if (isAppPath(pathname)) return handleAsNodeRequest(3000, request);

    // /design/<id> opens the editor page (public/editor.html).
    if (pathname === '/design' || pathname.startsWith('/design/')) {
      return env.ASSETS.fetch(new Request(new URL('/editor.html', url).toString(), request));
    }

    // The home page is public/index.html (static assets are served as-is, see html_handling).
    if (pathname === '/') {
      return env.ASSETS.fetch(new Request(new URL('/index.html', url).toString(), request));
    }

    // Everything else is a static file from public/ (index.html, CSS, JS, fonts, vendor).
    const res = await env.ASSETS.fetch(request);
    if (res.status === 404) {
      return new Response(notFoundHtml, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
    return res;
  },
};
