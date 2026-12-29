// The Express app, shared by the local server (server.js) and the Cloudflare Worker (worker.js).
// The entry file passes in what it can provide: storage, the admin page files, the export
// font CSS, and whether this runtime serves the public/ folder itself from disk.
import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import path from 'node:path';
import {
  SITE_NAME, SITE_TAGLINE, CATEGORIES, FONT_IDS, LAYER_TYPES, mmToUnits,
} from './config.js';

const COOKIE_NAME = 'nk_admin';
const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));

// ---------------------------------------------------------------------------
// Helpers used by the entry files
// ---------------------------------------------------------------------------

// Fonts for export: inline the font files as data URLs, so PNG/PDF shows Bangla and English text.
// readFont(name) must return the font file bytes (Buffer / Uint8Array / ArrayBuffer).
export function buildEmbedFontsCss(cssText, readFont) {
  return cssText.replace(/url\('\.\/([^']+)'\)/g, (_m, file) => {
    const safe = path.basename(file);
    const data = readFont(safe);
    const mime = safe.endsWith('.woff2') ? 'font/woff2' : 'font/ttf';
    return `url('data:${mime};base64,${Buffer.from(data).toString('base64')}')`;
  });
}

export function notFoundPageHtml() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page not found · ${SITE_NAME}</title><link rel="stylesheet" href="/css/site.css"></head>
<body class="plain-page"><main class="plain-box"><div class="brand-mark">◆</div><h1>Page not found</h1>
<p>The page you asked for is not here.</p><a class="btn btn-primary" href="/">Go to the templates</a></main></body></html>`;
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

// ---------------------------------------------------------------------------
// Validation: never trust the browser. Build a clean template from safe parts.
// ---------------------------------------------------------------------------
const COLOR_RE = /^(@[a-z0-9_]{1,24}|#[0-9a-fA-F]{3,8}|none|transparent|rgba?\([0-9.,\s%]{3,40}\))$/;
const TOKEN_RE = /^[a-z0-9_]{1,24}$/i;
const UPLOAD_SRC_RE = /^\/uploads\/[A-Za-z0-9._-]{1,120}$/;
const ID_RE = /^[a-z0-9_-]{1,48}$/i;
const UPLOAD_NAME_RE = /^[A-Za-z0-9._-]{1,120}$/;

function bad(message) { throw Object.assign(new Error(message), { status: 400 }); }
function cleanStr(v, max) {
  if (typeof v !== 'string') return '';
  return v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, max);
}
function num(v, min, max, fallback, field) {
  const n = Number(v);
  if (!Number.isFinite(n)) {
    if (fallback !== undefined) return fallback;
    bad(`${field} must be a number.`);
  }
  return Math.min(max, Math.max(min, n));
}
function color(v, fallback = '#000000') {
  if (typeof v !== 'string') return fallback;
  const s = v.trim();
  return COLOR_RE.test(s) ? s : fallback;
}
function colorOrNone(v, fallback = 'none') {
  if (typeof v !== 'string') return fallback;
  const s = v.trim();
  return COLOR_RE.test(s) ? s : fallback;
}
function uploadSrc(v) {
  return typeof v === 'string' && UPLOAD_SRC_RE.test(v.trim()) ? v.trim() : '';
}

function sanitizeLayer(raw, index) {
  if (!raw || typeof raw !== 'object') bad(`Layer ${index + 1} is not valid.`);
  const type = String(raw.type || '');
  if (!LAYER_TYPES.includes(type)) bad(`Layer ${index + 1} has an unknown type.`);
  const id = typeof raw.id === 'string' && ID_RE.test(raw.id) ? raw.id : `layer-${index + 1}`;
  const base = {
    id,
    type,
    label: cleanStr(raw.label, 60) || `${type[0].toUpperCase()}${type.slice(1)} ${index + 1}`,
    x: num(raw.x, -60000, 60000, 0),
    y: num(raw.y, -60000, 60000, 0),
    rotate: num(raw.rotate, -360, 360, 0),
    opacity: num(raw.opacity, 0, 1, 1),
    deco: raw.deco === true,
  };
  if (type === 'rect' || type === 'ellipse') {
    return {
      ...base,
      w: num(raw.w, 1, 60000, 100),
      h: num(raw.h, 1, 60000, 100),
      fill: colorOrNone(raw.fill, 'none'),
      stroke: colorOrNone(raw.stroke, 'none'),
      strokeWidth: num(raw.strokeWidth, 0, 600, 0),
      radius: num(raw.radius, 0, 30000, 0),
    };
  }
  if (type === 'text') {
    const layer = {
      ...base,
      w: num(raw.w, 10, 60000, 400),
      text: cleanStr(raw.text, 800),
      font: FONT_IDS.includes(raw.font) ? raw.font : 'bengali',
      size: num(raw.size, 4, 4000, 40),
      weight: num(raw.weight, 300, 900, 400),
      color: color(raw.color, '#111111'),
      align: ['left', 'center', 'right'].includes(raw.align) ? raw.align : 'left',
      lineHeight: num(raw.lineHeight, 0.8, 3, 1.25),
      letterSpacing: num(raw.letterSpacing, -20, 300, 0),
      box: null,
    };
    if (raw.box && typeof raw.box === 'object') {
      layer.box = {
        fill: color(raw.box.fill, '#000000'),
        padY: num(raw.box.padY, 0, 600, 0),
        padX: num(raw.box.padX, 0, 600, 0),
        radius: num(raw.box.radius, 0, 4000, 0),
      };
    }
    return layer;
  }
  // image
  return {
    ...base,
    w: num(raw.w, 10, 60000, 100),
    h: num(raw.h, 10, 60000, 100),
    src: uploadSrc(raw.src),
    fit: raw.fit === 'contain' ? 'contain' : 'cover',
    radius: num(raw.radius, 0, 30000, 0),
    placeholder: ['photo', 'logo', 'none'].includes(raw.placeholder) ? raw.placeholder : 'photo',
  };
}

function sanitizeTemplate(raw) {
  if (!raw || typeof raw !== 'object') bad('Template data is missing.');
  const name = cleanStr(raw.name, 80).trim();
  if (!name) bad('Please give the template a name.');
  const category = String(raw.category || '');
  if (!CATEGORY_IDS.has(category)) bad('Please pick a valid category.');
  const description = cleanStr(raw.description, 200).trim();
  const widthMm = num(raw.widthMm, 20, 6000, 210, 'Width');
  const heightMm = num(raw.heightMm, 20, 6000, 297, 'Height');

  const bgRaw = raw.background && typeof raw.background === 'object' ? raw.background : {};
  const bgType = ['solid', 'gradient', 'image'].includes(bgRaw.type) ? bgRaw.type : 'solid';
  const background = {
    type: bgType,
    color: color(bgRaw.color, '#ffffff'),
    from: color(bgRaw.from, '#ffffff'),
    to: color(bgRaw.to, '#dddddd'),
    angle: num(bgRaw.angle, 0, 360, 135),
    src: uploadSrc(bgRaw.src),
  };

  const palette = {};
  const paletteLabels = {};
  const rawPalette = raw.palette && typeof raw.palette === 'object' ? raw.palette : {};
  const rawLabels = raw.paletteLabels && typeof raw.paletteLabels === 'object' ? raw.paletteLabels : {};
  for (const key of Object.keys(rawPalette).slice(0, 16)) {
    if (!TOKEN_RE.test(key)) continue;
    palette[key] = color(rawPalette[key], '#000000');
    paletteLabels[key] = cleanStr(rawLabels[key], 40) || key;
  }

  if (!Array.isArray(raw.layers)) bad('Template layers are missing.');
  if (raw.layers.length > 120) bad('This template has too many layers (max 120).');
  const usedIds = new Set();
  const layers = raw.layers.map((l, i) => {
    const layer = sanitizeLayer(l, i);
    let id = layer.id;
    let n = 2;
    while (usedIds.has(id)) id = `${layer.id}-${n++}`;
    layer.id = id;
    usedIds.add(id);
    return layer;
  });

  return {
    name,
    category,
    description,
    widthMm: Math.round(widthMm * 10) / 10,
    heightMm: Math.round(heightMm * 10) / 10,
    width: mmToUnits(widthMm),
    height: mmToUnits(heightMm),
    background,
    palette,
    paletteLabels,
    layers,
  };
}

// ---------------------------------------------------------------------------
// The app
// ---------------------------------------------------------------------------
export function createApp({ cfg, store, adminFiles, embedFontsCss, serveStatic = false }) {
  const ADMIN_PATH = cfg.adminPath;
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // -------------------------------------------------------------------------
  // Admin password + login cookie
  // The password is never stored; only a keyed hash of it stays in memory.
  // (A fast keyed hash keeps login within the CPU limit of Cloudflare's free plan.)
  // -------------------------------------------------------------------------
  // Built on first use: Cloudflare Workers do not allow random values at the top level.
  let passwordSalt = null;
  let passwordKey = null;
  let sessionSecret = '';
  function ensureAuth() {
    if (passwordSalt) return;
    passwordSalt = crypto.randomBytes(16);
    passwordKey = crypto.createHmac('sha256', passwordSalt).update(cfg.adminPassword).digest();
    sessionSecret = cfg.sessionSecret
      || crypto.createHash('sha256').update(`noksha-session|${cfg.adminPassword}`).digest('hex');
  }

  function checkPassword(input) {
    ensureAuth();
    if (typeof input !== 'string' || input.length === 0 || input.length > 200) return false;
    const key = crypto.createHmac('sha256', passwordSalt).update(input).digest();
    return safeEqual(key, passwordKey);
  }

  function signSession() {
    ensureAuth();
    const payload = Buffer.from(JSON.stringify({
      exp: Date.now() + cfg.sessionHours * 3600 * 1000,
      n: crypto.randomBytes(8).toString('hex'),
    })).toString('base64url');
    const sig = crypto.createHmac('sha256', sessionSecret).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifySession(token) {
    ensureAuth();
    if (!token || typeof token !== 'string' || !token.includes('.')) return false;
    const [payload, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', sessionSecret).update(payload).digest('base64url');
    if (!safeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      return typeof data.exp === 'number' && data.exp > Date.now();
    } catch {
      return false;
    }
  }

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
    return verifySession(readCookie(req, COOKIE_NAME));
  }

  function requireAdmin(req, res, next) {
    res.set('Cache-Control', 'no-store');
    if (!isAdmin(req)) return res.status(401).json({ error: 'Please log in again.' });
    next();
  }

  // Simple login throttle: 10 wrong passwords per IP per 15 minutes.
  const loginAttempts = new Map();
  function isThrottled(ip) {
    const rec = loginAttempts.get(ip);
    if (!rec) return false;
    if (rec.resetAt < Date.now()) { loginAttempts.delete(ip); return false; }
    return rec.count >= 10;
  }
  function noteFailedLogin(ip) {
    const now = Date.now();
    const rec = loginAttempts.get(ip);
    if (!rec || rec.resetAt < now) loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    else rec.count += 1;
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
  // On Cloudflare the public/ folder is served as Workers Static Assets instead.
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

  // Uploaded images (stored on disk locally, or in KV on Cloudflare).
  app.get('/uploads/:name', async (req, res, next) => {
    try {
      const name = req.params.name;
      if (!UPLOAD_NAME_RE.test(name)) return res.status(404).type('txt').send('Not found');
      const file = await store.getUpload(name);
      if (!file) return res.status(404).type('txt').send('Not found');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.type(file.contentType).send(file.data);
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

  app.post(`${ADMIN_PATH}/api/login`, adminJson, (req, res) => {
    res.set('Cache-Control', 'no-store');
    const ip = req.ip || 'unknown';
    if (isThrottled(ip)) {
      return res.status(429).json({ error: 'Too many tries. Please wait 15 minutes and try again.' });
    }
    const password = req.body && req.body.password;
    if (!checkPassword(password)) {
      noteFailedLogin(ip);
      return res.status(401).json({ error: 'Wrong password. Please try again.' });
    }
    loginAttempts.delete(ip);
    res.setHeader('Set-Cookie', cookieHeader(req, signSession(), cfg.sessionHours * 3600));
    res.json({ ok: true });
  });

  app.post(`${ADMIN_PATH}/api/logout`, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.setHeader('Set-Cookie', cookieHeader(req, '', 0));
    res.json({ ok: true });
  });

  app.get(`${ADMIN_PATH}/api/session`, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ authed: isAdmin(req), adminPath: ADMIN_PATH, siteName: SITE_NAME });
  });

  app.get(`${ADMIN_PATH}/api/templates`, requireAdmin, async (req, res, next) => {
    try {
      res.json({ categories: CATEGORIES, templates: await store.listTemplates() });
    } catch (err) { next(err); }
  });

  app.post(`${ADMIN_PATH}/api/templates`, requireAdmin, adminJson, async (req, res, next) => {
    try {
      if ((await store.listTemplates()).length >= 200) bad('Template limit reached (200). Delete one first.');
      const clean = sanitizeTemplate(req.body);
      const saved = await store.createTemplate(clean);
      return res.status(201).json({ template: saved });
    } catch (err) { return next(err); }
  });

  app.put(`${ADMIN_PATH}/api/templates/:id`, requireAdmin, adminJson, async (req, res, next) => {
    try {
      if (!(await store.getTemplate(req.params.id))) bad('Template not found. It may have been deleted.');
      const clean = sanitizeTemplate(req.body);
      const saved = await store.updateTemplate(req.params.id, clean);
      res.json({ template: saved });
    } catch (err) { next(err); }
  });

  app.delete(`${ADMIN_PATH}/api/templates/:id`, requireAdmin, async (req, res, next) => {
    try {
      const ok = await store.deleteTemplate(req.params.id);
      if (!ok) bad('Template not found.');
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

  function sniffImage(buf) {
    if (!buf || buf.length < 12) return null;
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
    if (buf.subarray(0, 4).toString('ascii') === 'GIF8') return 'gif';
    if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
    return null;
  }

  app.post(`${ADMIN_PATH}/api/upload`, requireAdmin, (req, res, next) => {
    upload.single('file')(req, res, async (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') return next(Object.assign(new Error('That image is bigger than 10 MB. Please use a smaller one.'), { status: 400 }));
        return next(err);
      }
      try {
        if (!req.file) bad('Please choose an image file.');
        const kind = sniffImage(req.file.buffer);
        if (!kind) bad('This file is not a supported image.');
        const name = `img-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}.${kind}`;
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
