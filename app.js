// The Express app for the local Node.js server (server.js).
// The Cloudflare Pages worker (public/_worker.js) uses the same validation and login
// rules from core.js, so both runtimes behave the same way.
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import { SITE_NAME, SITE_TAGLINE, CATEGORIES } from './config.js';
import {
  COOKIE_NAME, sanitizeTemplate, sniffImage, createSecurity, createLoginThrottle,
  makeUploadName, notFoundPageHtml, UPLOAD_NAME_RE,
} from './core.js';

export { buildEmbedFontsCss } from './core.js';

// ---------------------------------------------------------------------------
// The app
// ---------------------------------------------------------------------------
export function createApp({ cfg, store, adminFiles, embedFontsCss, serveStatic = false }) {
  const ADMIN_PATH = cfg.adminPath;
  const app = express();
  const sec = createSecurity({ cfg });
  const throttle = createLoginThrottle();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // -------------------------------------------------------------------------
  // Login cookie helpers (the password check and session signing live in core.js)
  // -------------------------------------------------------------------------
  function readCookie(req, name) {
    for (const part of (req.headers.cookie || '').split(';')) {
      const i = part.indexOf('=');
      if (i === -1) continue;
      if (part.slice(0, i).trim() === name) {
        try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return ''; }
      }
    }
    return '';
  }

  function cookieHeader(req, value, maxAgeSeconds) {
    const bits = [
      `${COOKIE_NAME}=${encodeURIComponent(value)}`,
      `Path=${ADMIN_PATH}/`,
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${maxAgeSeconds}`,
    ];
    if (req.secure) bits.push('Secure');
    return bits.join('; ');
  }

  function isAdmin(req) {
    return sec.verifySession(readCookie(req, COOKIE_NAME));
  }

  async function requireAdmin(req, res, next) {
    res.set('Cache-Control', 'no-store');
    try {
      if (!(await isAdmin(req))) return res.status(401).json({ error: 'Please log in again.' });
      return next();
    } catch (err) { return next(err); }
  }

  // -------------------------------------------------------------------------
  // Middleware
  // -------------------------------------------------------------------------
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  // Public static files (site pages, CSS, JS, fonts, vendor libs).
  // Admin files are NOT in /public, so they are not reachable from the site root.
  // On Cloudflare Pages the public/ folder is served as static files instead.
  if (serveStatic) {
    app.use(express.static(cfg.publicDir, { index: false, dotfiles: 'deny', redirect: false }));
  }

  app.get('/fonts-embed.css', async (req, res, next) => {
    try {
      res.type('text/css').set('Cache-Control', 'public, max-age=3600').send(await embedFontsCss());
    } catch (err) { next(err); }
  });

  if (serveStatic) {
    app.get('/', (req, res) => res.sendFile(path.join(cfg.publicDir, 'index.html')));
    app.get('/design/:id', (req, res) => res.sendFile(path.join(cfg.publicDir, 'editor.html')));
  }

  // Uploaded images (stored on disk locally).
  app.get('/uploads/:name', async (req, res, next) => {
    try {
      const name = req.params.name;
      if (!UPLOAD_NAME_RE.test(name)) return res.status(404).type('txt').send('Not found');
      const file = await store.getUpload(name);
      if (!file) return res.status(404).type('txt').send('Not found');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.type(file.contentType).send(Buffer.from(file.data));
    } catch (err) { next(err); }
  });

  // Public API used by the gallery and the editor.
  app.get('/api/site', async (req, res, next) => {
    try {
      res.set('Cache-Control', 'no-store');
      res.json({
        site: { name: SITE_NAME, tagline: SITE_TAGLINE },
        categories: CATEGORIES,
        templates: await store.listTemplates(),
      });
    } catch (err) { next(err); }
  });

  // -------------------------------------------------------------------------
  // Admin panel (only under ADMIN_PATH)
  // -------------------------------------------------------------------------
  const adminJson = express.json({ limit: '3mb' });

  // The admin page can be opened with or without a trailing slash.
  // A <base> tag makes its relative asset and API links always use ADMIN_PATH/.
  const adminPageHtml = adminFiles.html.replace('__ADMIN_BASE__', `${ADMIN_PATH}/`);

  // Express route matching ignores a trailing slash, so this one route covers both forms.
  app.get(ADMIN_PATH, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.type('html').send(adminPageHtml);
  });
  app.get(`${ADMIN_PATH}/assets/:file`, (req, res) => {
    const allowed = { 'admin.js': ['text/javascript', adminFiles.js], 'admin.css': ['text/css', adminFiles.css] };
    const entry = allowed[req.params.file];
    if (!entry) return res.status(404).end();
    res.set('Cache-Control', 'no-store');
    res.type(entry[0]).send(entry[1]);
  });

  app.post(`${ADMIN_PATH}/api/login`, adminJson, async (req, res, next) => {
    try {
      res.set('Cache-Control', 'no-store');
      const ip = req.ip || 'unknown';
      if (throttle.isThrottled(ip)) {
        return res.status(429).json({ error: 'Too many tries. Please wait 15 minutes and try again.' });
      }
      const password = req.body && req.body.password;
      if (!(await sec.checkPassword(password))) {
        throttle.noteFailed(ip);
        return res.status(401).json({ error: 'Wrong password. Please try again.' });
      }
      throttle.clear(ip);
      res.setHeader('Set-Cookie', cookieHeader(req, await sec.signSession(), cfg.sessionHours * 3600));
      return res.json({ ok: true });
    } catch (err) { return next(err); }
  });

  app.post(`${ADMIN_PATH}/api/logout`, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.setHeader('Set-Cookie', cookieHeader(req, '', 0));
    res.json({ ok: true });
  });

  app.get(`${ADMIN_PATH}/api/session`, async (req, res, next) => {
    try {
      res.set('Cache-Control', 'no-store');
      res.json({ authed: await isAdmin(req), adminPath: ADMIN_PATH, siteName: SITE_NAME });
    } catch (err) { next(err); }
  });

  app.get(`${ADMIN_PATH}/api/templates`, requireAdmin, async (req, res, next) => {
    try {
      res.json({ categories: CATEGORIES, templates: await store.listTemplates() });
    } catch (err) { next(err); }
  });

  app.post(`${ADMIN_PATH}/api/templates`, requireAdmin, adminJson, async (req, res, next) => {
    try {
      if ((await store.listTemplates()).length >= 200) throw Object.assign(new Error('Template limit reached (200). Delete one first.'), { status: 400 });
      const clean = sanitizeTemplate(req.body);
      const saved = await store.createTemplate(clean);
      return res.status(201).json({ template: saved });
    } catch (err) { return next(err); }
  });

  app.put(`${ADMIN_PATH}/api/templates/:id`, requireAdmin, adminJson, async (req, res, next) => {
    try {
      if (!(await store.getTemplate(req.params.id))) throw Object.assign(new Error('Template not found. It may have been deleted.'), { status: 400 });
      const clean = sanitizeTemplate(req.body);
      const saved = await store.updateTemplate(req.params.id, clean);
      res.json({ template: saved });
    } catch (err) { next(err); }
  });

  app.delete(`${ADMIN_PATH}/api/templates/:id`, requireAdmin, async (req, res, next) => {
    try {
      const ok = await store.deleteTemplate(req.params.id);
      if (!ok) throw Object.assign(new Error('Template not found.'), { status: 400 });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // Upload for logo, photo or background images.
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    fileFilter(req, file, cb) {
      const ok = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.mimetype);
      cb(ok ? null : Object.assign(new Error('Please upload a PNG, JPG, WEBP or GIF image.'), { status: 400 }), ok);
    },
  });

  app.post(`${ADMIN_PATH}/api/upload`, requireAdmin, (req, res, next) => {
    upload.single('file')(req, res, async (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') return next(Object.assign(new Error('That image is bigger than 10 MB. Please use a smaller one.'), { status: 400 }));
        return next(err);
      }
      try {
        if (!req.file) throw Object.assign(new Error('Please choose an image file.'), { status: 400 });
        const kind = sniffImage(req.file.buffer);
        if (!kind) throw Object.assign(new Error('This file is not a supported image.'), { status: 400 });
        const name = makeUploadName(kind);
        await store.putUpload(name, req.file.buffer, req.file.mimetype);
        res.status(201).json({ url: `/uploads/${name}`, size: req.file.size });
      } catch (e) { next(e); }
    });
  });

  // Anything under the admin path that is not a real admin route: plain 404.
  app.use(ADMIN_PATH, (req, res) => res.status(404).type('txt').send('Not found'));

  // -------------------------------------------------------------------------
  // 404 and error handling
  // -------------------------------------------------------------------------
  app.use((req, res) => {
    if (req.path.startsWith('/api/') || /\/api\//.test(req.path)) {
      return res.status(404).json({ error: 'Not found.' });
    }
    res.status(404).type('html').send(notFoundPageHtml());
  });

  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    const status = err.status || (err.type === 'entity.too.large' ? 413 : 500);
    const message = status === 500 ? 'Something went wrong on the server. Please try again.' : err.message;
    if (status === 500) console.error('[error]', err);
    if (req.path.startsWith('/api/') || /\/api\//.test(req.path)) {
      return res.status(status).json({ error: message });
    }
    res.status(status).type('txt').send(message);
  });

  return app;
}
