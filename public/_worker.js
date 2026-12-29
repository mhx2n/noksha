// Cloudflare Pages Advanced Mode worker (public/_worker.js). It runs for every request
// on the .pages.dev site. Deploy with: npm run deploy, or connect the GitHub repo in
// the Pages dashboard (see README).
// - public/ is served as static files by Cloudflare Pages (env.ASSETS).
// - Templates and uploaded images live in one KV namespace (binding: NOKSHA_KV).
// - Validation and login security come from core.js (same rules as the local server).
// No Express here: Cloudflare's Pages bundler cannot run Node HTTP servers, so this file
// uses the plain fetch API only.
import { readConfig, SITE_NAME, SITE_TAGLINE, CATEGORIES } from '../config.js';
import { createKvStore } from '../kv-store.js';
import {
  COOKIE_NAME, MAX_TEMPLATE_BYTES, UPLOAD_NAME_RE, httpError, sanitizeTemplate, sniffImage,
  createSecurity, createLoginThrottle, makeUploadName, notFoundPageHtml, buildEmbedFontsCss,
} from '../core.js';
// Admin panel files + site pages + fonts CSS, packed by tools/build-pages-assets.mjs.
// Admin files are not in public/, so visitors can never fetch them directly.
import pageAssets from '../generated/pages-assets.json';
import seed from '../seed/templates.json';

const UPLOAD_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const NO_STORE = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...NO_STORE, ...headers },
  });
}
function text(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff', ...headers },
  });
}
function html(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'x-content-type-options': 'nosniff', ...headers },
  });
}

// Everything is set up on the first request: Cloudflare does not allow I/O at the top level.
let runtime = null;
function getRuntime(env) {
  if (!runtime) {
    const cfg = readConfig(env);
    runtime = {
      cfg,
      adminPath: cfg.adminPath,
      store: createKvStore({ kv: env.NOKSHA_KV, seed }),
      sec: createSecurity({ cfg }),
      throttle: createLoginThrottle(),
      adminPageHtml: pageAssets.html.replace('__ADMIN_BASE__', `${cfg.adminPath}/`),
      notFoundHtml: notFoundPageHtml(),
      embedCss: null,
      fontsCss: pageAssets.fontsCss,
    };
  }
  return runtime;
}

// Export fonts: read the font files from the static assets once, then keep the CSS in memory.
function getEmbedFontsCss(env, rt) {
  if (!rt.embedCss) {
    rt.embedCss = (async () => {
      const css = rt.fontsCss;
      const names = [...new Set([...css.matchAll(/url\('\.\/([^']+)'\)/g)].map((m) => m[1]))];
      const files = {};
      await Promise.all(names.map(async (name) => {
        const res = await env.ASSETS.fetch(new Request(`https://assets.internal/fonts/${name}`));
        files[name] = new Uint8Array(await res.arrayBuffer());
      }));
      return buildEmbedFontsCss(css, (name) => files[name] || new Uint8Array());
    })().catch((err) => { rt.embedCss = null; throw err; });
  }
  return rt.embedCss;
}

function readCookie(request, name) {
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i === -1) continue;
    if (part.slice(0, i).trim() === name) {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return ''; }
    }
  }
  return '';
}

function sessionCookie(url, adminPath, value, maxAgeSeconds) {
  const bits = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    `Path=${adminPath}/`,
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (url.protocol === 'https:') bits.push('Secure');
  return bits.join('; ');
}

async function readJson(request) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_TEMPLATE_BYTES) throw httpError(413, 'Request is too large.');
  const body = await request.text();
  if (body.length > MAX_TEMPLATE_BYTES) throw httpError(413, 'Request is too large.');
  try { return JSON.parse(body); } catch { throw httpError(400, 'Invalid JSON.'); }
}

async function handleUpload(request, rt) {
  let form;
  try { form = await request.formData(); } catch { throw httpError(400, 'Please choose an image file.'); }
  const file = form.get('file');
  if (!file || typeof file === 'string') throw httpError(400, 'Please choose an image file.');
  if (file.size > MAX_UPLOAD_BYTES) throw httpError(400, 'That image is bigger than 10 MB. Please use a smaller one.');
  const type = file.type || '';
  if (!UPLOAD_TYPES.includes(type)) throw httpError(400, 'Please upload a PNG, JPG, WEBP or GIF image.');
  const data = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(data);
  if (!kind) throw httpError(400, 'This file is not a supported image.');
  const name = makeUploadName(kind);
  await rt.store.putUpload(name, data, type);
  return json({ url: `/uploads/${name}`, size: file.size }, 201);
}

async function handleApp(request, url, env, rt) {
  const method = request.method;
  const p = url.pathname;
  const { adminPath, store, sec, throttle } = rt;

  // Fonts for PNG/PDF export.
  if (p === '/fonts-embed.css') {
    if (method !== 'GET' && method !== 'HEAD') return text('Not found', 404);
    return new Response(await getEmbedFontsCss(env, rt), {
      headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' },
    });
  }

  // Admin-uploaded images.
  if (p.startsWith('/uploads/')) {
    if (method !== 'GET' && method !== 'HEAD') return text('Not found', 404);
    let name = '';
    try { name = decodeURIComponent(p.slice('/uploads/'.length)); } catch { name = ''; }
    if (!UPLOAD_NAME_RE.test(name)) return text('Not found', 404);
    const file = await store.getUpload(name);
    if (!file) return text('Not found', 404);
    return new Response(file.data, {
      headers: { 'content-type': file.contentType, 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' },
    });
  }

  // Public API used by the gallery and the editor.
  if (p === '/api/site') {
    if (method !== 'GET' && method !== 'HEAD') return json({ error: 'Not found.' }, 404);
    return json({
      site: { name: SITE_NAME, tagline: SITE_TAGLINE },
      categories: CATEGORIES,
      templates: await store.listTemplates(),
    });
  }
  if (p.startsWith('/api/')) return json({ error: 'Not found.' }, 404);

  // -------------------------------------------------------------------------
  // Admin panel (only under adminPath)
  // -------------------------------------------------------------------------
  if (p === adminPath || p === `${adminPath}/`) {
    if (method !== 'GET' && method !== 'HEAD') return text('Not found', 404);
    return html(rt.adminPageHtml, 200, { 'cache-control': 'no-store' });
  }
  if (p === `${adminPath}/assets/admin.js` || p === `${adminPath}/assets/admin.css`) {
    if (method !== 'GET' && method !== 'HEAD') return text('Not found', 404);
    const isJs = p.endsWith('.js');
    return new Response(isJs ? pageAssets.js : pageAssets.css, {
      headers: {
        'content-type': isJs ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      },
    });
  }

  if (p === `${adminPath}/api/login`) {
    if (method !== 'POST') return json({ error: 'Not found.' }, 404);
    const ip = request.headers.get('cf-connecting-ip')
      || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
    if (throttle.isThrottled(ip)) {
      return json({ error: 'Too many tries. Please wait 15 minutes and try again.' }, 429);
    }
    let body = null;
    try { body = await readJson(request); } catch { body = null; }
    const password = body && body.password;
    if (!(await sec.checkPassword(password))) {
      throttle.noteFailed(ip);
      return json({ error: 'Wrong password. Please try again.' }, 401);
    }
    throttle.clear(ip);
    return json({ ok: true }, 200, {
      'set-cookie': sessionCookie(url, adminPath, await sec.signSession(), rt.cfg.sessionHours * 3600),
    });
  }

  if (p === `${adminPath}/api/logout`) {
    if (method !== 'POST') return json({ error: 'Not found.' }, 404);
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(url, adminPath, '', 0) });
  }

  if (p === `${adminPath}/api/session`) {
    if (method !== 'GET' && method !== 'HEAD') return json({ error: 'Not found.' }, 404);
    const authed = await sec.verifySession(readCookie(request, COOKIE_NAME));
    return json({ authed, adminPath, siteName: SITE_NAME });
  }

  if (p === `${adminPath}/api/templates` || p.startsWith(`${adminPath}/api/templates/`) || p === `${adminPath}/api/upload`) {
    const authed = await sec.verifySession(readCookie(request, COOKIE_NAME));
    if (!authed) return json({ error: 'Please log in again.' }, 401);

    if (p === `${adminPath}/api/templates` && (method === 'GET' || method === 'HEAD')) {
      return json({ categories: CATEGORIES, templates: await store.listTemplates() });
    }

    if (p === `${adminPath}/api/templates` && method === 'POST') {
      if ((await store.listTemplates()).length >= 200) {
        throw httpError(400, 'Template limit reached (200). Delete one first.');
      }
      const clean = sanitizeTemplate(await readJson(request));
      const saved = await store.createTemplate(clean);
      return json({ template: saved }, 201);
    }

    if (p.startsWith(`${adminPath}/api/templates/`)) {
      let id = '';
      try { id = decodeURIComponent(p.slice(`${adminPath}/api/templates/`.length)); } catch { id = ''; }
      if (!id || id.includes('/')) return json({ error: 'Not found.' }, 404);
      if (method === 'PUT') {
        if (!(await store.getTemplate(id))) throw httpError(400, 'Template not found. It may have been deleted.');
        const clean = sanitizeTemplate(await readJson(request));
        const saved = await store.updateTemplate(id, clean);
        return json({ template: saved });
      }
      if (method === 'DELETE') {
        const ok = await store.deleteTemplate(id);
        if (!ok) throw httpError(400, 'Template not found.');
        return json({ ok: true });
      }
    }

    if (p === `${adminPath}/api/upload` && method === 'POST') {
      return handleUpload(request, rt);
    }
    return json({ error: 'Not found.' }, 404);
  }

  // Anything under the admin path that is not a real admin route: plain 404.
  if (p === adminPath || p.startsWith(`${adminPath}/`)) return text('Not found', 404);

  return text('Not found', 404);
}

function isAppPath(pathname, cfg) {
  if (pathname === '/api/site' || pathname.startsWith('/api/')) return true;
  if (pathname.startsWith('/uploads/')) return true;
  if (pathname === '/fonts-embed.css') return true;
  const adminPath = cfg.adminPath;
  if (pathname === adminPath || pathname === `${adminPath}/` || pathname.startsWith(`${adminPath}/`)) return true;
  return false;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const rt = getRuntime(env);

    // API, admin panel, uploads and export fonts.
    if (isAppPath(pathname, rt.cfg)) {
      try {
        return await handleApp(request, url, env, rt);
      } catch (err) {
        const status = err && err.status ? err.status : 500;
        const message = status === 500 ? 'Something went wrong on the server. Please try again.' : err.message;
        if (status === 500) console.error('[error]', err);
        const isApi = pathname.startsWith('/api/') || pathname.includes('/api/');
        return isApi ? json({ error: message }, status) : text(message, status);
      }
    }

    // Site pages: served from the bundle, so the .pages.dev address has no redirects.
    if (pathname === '/' || pathname === '/index.html') return html(pageAssets.indexHtml, 200, { 'cache-control': 'no-cache' });
    if (pathname === '/design' || pathname.startsWith('/design/') || pathname === '/editor.html') {
      return html(pageAssets.editorHtml, 200, { 'cache-control': 'no-cache' });
    }

    // The Pages worker file itself and the static 404 page are not public pages.
    if (pathname === '/_worker.js' || pathname === '/404.html' || pathname === '/_routes.json') {
      return html(rt.notFoundHtml, 404, { 'cache-control': 'no-store' });
    }

    // Everything else is a static file from public/ (CSS, JS, fonts, vendor).
    const res = await env.ASSETS.fetch(request);
    if (res.status === 404) return html(rt.notFoundHtml, 404, { 'cache-control': 'no-store' });
    return res;
  },
};
