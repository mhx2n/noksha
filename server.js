// Noksha server: serves the public site, the template API, and the hidden admin panel.
// Start with: npm start
import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  ROOT, ADMIN_PATH, ADMIN_PASSWORD, USING_DEFAULT_PASSWORD, SESSION_SECRET, SESSION_HOURS,
  PORT, DATA_DIR, UPLOAD_DIR, PUBLIC_DIR, ADMIN_DIR, FONTS_DIR,
  CATEGORIES, FONT_IDS, LAYER_TYPES, SITE_NAME, SITE_TAGLINE, mmToUnits,
} from './config.js';
import * as store from './store.js';

store.initStore();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const COOKIE_NAME = 'nk_admin';
const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));

// ---------------------------------------------------------------------------
// Admin password + login cookie
// The password is hashed in memory at start-up. It never goes to the browser.
// ---------------------------------------------------------------------------
const passwordSalt = crypto.randomBytes(16);
const passwordHash = crypto.scryptSync(ADMIN_PASSWORD, passwordSalt, 32);
const sessionSecret = SESSION_SECRET
  || crypto.createHash('sha256').update(`noksha-session|${ADMIN_PASSWORD}`).digest('hex');

function checkPassword(input) {
  if (typeof input !== 'string' || input.length === 0 || input.length > 200) return false;
  const hash = crypto.scryptSync(input, passwordSalt, 32);
  return crypto.timingSafeEqual(hash, passwordHash);
}

function signSession() {
  const payload = Buffer.from(JSON.stringify({
    exp: Date.now() + SESSION_HOURS * 3600 * 1000,
    n: crypto.randomBytes(8).toString('hex'),
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', sessionSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySession(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', sessionSecret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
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

// ---------------------------------------------------------------------------
// Validation: never trust the browser. Build a clean template from safe parts.
// ---------------------------------------------------------------------------
const COLOR_RE = /^(@[a-z0-9_]{1,24}|#[0-9a-fA-F]{3,8}|none|transparent|rgba?\([0-9.,\s%]{3,40}\))$/;
const TOKEN_RE = /^[a-z0-9_]{1,24}$/i;
const UPLOAD_SRC_RE = /^\/uploads\/[A-Za-z0-9._-]{1,120}$/;
const ID_RE = /^[a-z0-9_-]{1,48}$/i;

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
// Fonts for export: the same fonts as the page, inlined as data URLs so that
// PNG/PDF output shows Bangla and English text correctly.
// ---------------------------------------------------------------------------
const embedFontsCss = (() => {
  const css = fs.readFileSync(path.join(FONTS_DIR, 'fonts.css'), 'utf8');
  return css.replace(/url\('\.\/([^']+)'\)/g, (_m, file) => {
    const safe = path.basename(file);
    const data = fs.readFileSync(path.join(FONTS_DIR, safe));
    const mime = safe.endsWith('.woff2') ? 'font/woff2' : 'font/ttf';
    return `url('data:${mime};base64,${data.toString('base64')}')`;
  });
})();

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

// Public static files (site pages, CSS, JS, fonts, vendor libs).
// Admin files are NOT in /public, so they are not reachable from the site root.
app.use(express.static(PUBLIC_DIR, { index: false, dotfiles: 'deny', redirect: false }));

app.get('/fonts-embed.css', (req, res) => {
  res.type('text/css').set('Cache-Control', 'public, max-age=3600').send(embedFontsCss);
});

app.get('/', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));
app.get('/design/:id', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'editor.html')));

// Uploaded images.
app.use('/uploads', express.static(UPLOAD_DIR, {
  index: false,
  dotfiles: 'deny',
  redirect: false,
  setHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600');
  },
}));

// Public API used by the gallery and the editor.
app.get('/api/site', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    site: { name: SITE_NAME, tagline: SITE_TAGLINE },
    categories: CATEGORIES,
    templates: store.listTemplates(),
  });
});

// ---------------------------------------------------------------------------
// Admin panel (only under ADMIN_PATH)
// ---------------------------------------------------------------------------
const adminJson = express.json({ limit: '3mb' });

// The admin page can be opened with or without a trailing slash.
// A <base> tag makes its relative asset and API links always use ADMIN_PATH/.
const adminPageHtml = fs.readFileSync(path.join(ADMIN_DIR, 'admin.html'), 'utf8')
  .replace('__ADMIN_BASE__', `${ADMIN_PATH}/`);

// Express route matching ignores a trailing slash, so this one route covers both forms.
app.get(ADMIN_PATH, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.type('html').send(adminPageHtml);
});
app.get(`${ADMIN_PATH}/assets/:file`, (req, res) => {
  const allowed = { 'admin.js': 'text/javascript', 'admin.css': 'text/css' };
  const type = allowed[req.params.file];
  if (!type) return res.status(404).end();
  res.set('Cache-Control', 'no-store');
  res.type(type).sendFile(path.join(ADMIN_DIR, req.params.file));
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
  res.setHeader('Set-Cookie', cookieHeader(req, signSession(), SESSION_HOURS * 3600));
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

app.get(`${ADMIN_PATH}/api/templates`, requireAdmin, (req, res) => {
  res.json({ categories: CATEGORIES, templates: store.listTemplates() });
});

app.post(`${ADMIN_PATH}/api/templates`, requireAdmin, adminJson, async (req, res, next) => {
  try {
    if (store.listTemplates().length >= 200) bad('Template limit reached (200). Delete one first.');
    const clean = sanitizeTemplate(req.body);
    const saved = await store.createTemplate(clean);
    return res.status(201).json({ template: saved });
  } catch (err) { return next(err); }
});

app.put(`${ADMIN_PATH}/api/templates/:id`, requireAdmin, adminJson, async (req, res, next) => {
  try {
    if (!store.getTemplate(req.params.id)) bad('Template not found. It may have been deleted.');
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
      await fsp.writeFile(path.join(UPLOAD_DIR, name), req.file.buffer);
      res.status(201).json({ url: `/uploads/${name}`, size: req.file.size });
    } catch (e) { next(e); }
  });
});

// Anything under the admin path that is not a real admin route: plain 404.
app.use(ADMIN_PATH, (req, res) => res.status(404).type('txt').send('Not found'));

// ---------------------------------------------------------------------------
// 404 and error handling
// ---------------------------------------------------------------------------
const notFoundPage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page not found · ${SITE_NAME}</title><link rel="stylesheet" href="/css/site.css"></head>
<body class="plain-page"><main class="plain-box"><div class="brand-mark">◆</div><h1>Page not found</h1>
<p>The page you asked for is not here.</p><a class="btn btn-primary" href="/">Go to the templates</a></main></body></html>`;

app.use((req, res) => {
  if (req.path.startsWith('/api/') || /\/api\//.test(req.path)) {
    return res.status(404).json({ error: 'Not found.' });
  }
  res.status(404).type('html').send(notFoundPage);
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

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  ${SITE_NAME} is running`);
  console.log(`  Site:   http://localhost:${PORT}`);
  console.log(`  Admin:  http://localhost:${PORT}${ADMIN_PATH}/`);
  console.log(`  Data:   ${DATA_DIR}`);
  if (USING_DEFAULT_PASSWORD) {
    console.log('  NOTE: You are using the default admin password. Set ADMIN_PASSWORD in .env before putting the site online.');
  }
  console.log('');
});
