// Rules and helpers shared by the local server (app.js) and the Cloudflare Pages
// worker (public/_worker.js): template validation, admin auth, upload checks.
// This file uses only Web APIs (no Node-only modules), so it runs in both places.
import { SITE_NAME, CATEGORIES, FONT_IDS, LAYER_TYPES, mmToUnits } from './config.js';

export const COOKIE_NAME = 'nk_admin';
export const MAX_TEMPLATE_BYTES = 3 * 1024 * 1024;
export const UPLOAD_NAME_RE = /^[A-Za-z0-9._-]{1,120}$/;
const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}
function bad(message) { throw httpError(400, message); }

// ---------------------------------------------------------------------------
// Small helpers used by the entry files
// ---------------------------------------------------------------------------

// Fonts for export: inline the font files as data URLs, so PNG/PDF shows Bangla and English text.
// readFont(name) must return the font file bytes (Uint8Array / Buffer / ArrayBuffer).
export function buildEmbedFontsCss(cssText, readFont) {
  return cssText.replace(/url\('\.\/([^']+)'\)/g, (_m, file) => {
    const safe = String(file).split(/[\\/]/).pop();
    const data = readFont(safe) || new Uint8Array();
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    const mime = safe.endsWith('.woff2') ? 'font/woff2' : 'font/ttf';
    return `url('data:${mime};base64,${btoa(bin)}')`;
  });
}

export function notFoundPageHtml() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page not found · ${SITE_NAME}</title><link rel="stylesheet" href="/css/site.css"></head>
<body class="plain-page"><main class="plain-box"><div class="brand-mark">◆</div><h1>Page not found</h1>
<p>The page you asked for is not here.</p><a class="btn btn-primary" href="/">Go to the templates</a></main></body></html>`;
}

function randomBytes(n) {
  const out = new Uint8Array(n);
  crypto.getRandomValues(out);
  return out;
}

export function makeUploadName(kind) {
  const rand = [...randomBytes(4)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `img-${Date.now().toString(36)}-${rand}.${kind}`;
}

export function sniffImage(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (String.fromCharCode(buf[0], buf[1], buf[2], buf[3]) === 'GIF8') return 'gif';
  if (String.fromCharCode(buf[0], buf[1], buf[2], buf[3]) === 'RIFF'
    && String.fromCharCode(buf[8], buf[9], buf[10], buf[11]) === 'WEBP') return 'webp';
  return null;
}

// ---------------------------------------------------------------------------
// Admin login security (Web Crypto HMAC-SHA256: works in Node.js 20+ and Cloudflare)
// The password is never stored; only a keyed hash of it stays in memory.
// (A fast keyed hash keeps login within the CPU limit of Cloudflare's free plan.)
// ---------------------------------------------------------------------------
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}
function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(str) {
  let s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}
async function hmac(keyBytes, dataBytes) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, dataBytes));
}

// Built on first use: Cloudflare does not allow random values at the top level.
export function createSecurity({ cfg }) {
  let ready = null;
  function ensure() {
    if (!ready) {
      ready = (async () => {
        const salt = randomBytes(16);
        const passwordKey = await hmac(salt, encoder.encode(cfg.adminPassword));
        const sessionSecret = cfg.sessionSecret
          ? encoder.encode(cfg.sessionSecret)
          : await hmac(encoder.encode('noksha-session'), encoder.encode(cfg.adminPassword));
        return { salt, passwordKey, sessionSecret };
      })().catch((err) => { ready = null; throw err; });
    }
    return ready;
  }

  async function checkPassword(input) {
    if (typeof input !== 'string' || input.length === 0 || input.length > 200) return false;
    const { salt, passwordKey } = await ensure();
    return safeEqual(await hmac(salt, encoder.encode(input)), passwordKey);
  }

  async function signSession() {
    const { sessionSecret } = await ensure();
    const payload = toBase64Url(encoder.encode(JSON.stringify({
      exp: Date.now() + cfg.sessionHours * 3600 * 1000,
      n: toBase64Url(randomBytes(8)),
    })));
    const sig = toBase64Url(await hmac(sessionSecret, encoder.encode(payload)));
    return `${payload}.${sig}`;
  }

  async function verifySession(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) return false;
    const [payload, sig] = token.split('.');
    const { sessionSecret } = await ensure();
    const expected = toBase64Url(await hmac(sessionSecret, encoder.encode(payload)));
    if (!safeEqual(encoder.encode(sig), encoder.encode(expected))) return false;
    try {
      const data = JSON.parse(decoder.decode(fromBase64Url(payload)));
      return typeof data.exp === 'number' && data.exp > Date.now();
    } catch {
      return false;
    }
  }

  return { checkPassword, signSession, verifySession };
}

// Simple login throttle: 10 wrong passwords per IP per 15 minutes.
export function createLoginThrottle() {
  const attempts = new Map();
  return {
    isThrottled(ip) {
      const rec = attempts.get(ip);
      if (!rec) return false;
      if (rec.resetAt < Date.now()) { attempts.delete(ip); return false; }
      return rec.count >= 10;
    },
    noteFailed(ip) {
      const now = Date.now();
      const rec = attempts.get(ip);
      if (!rec || rec.resetAt < now) attempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
      else rec.count += 1;
    },
    clear(ip) { attempts.delete(ip); },
  };
}

// ---------------------------------------------------------------------------
// Validation: never trust the browser. Build a clean template from safe parts.
// ---------------------------------------------------------------------------
const COLOR_RE = /^(@[a-z0-9_]{1,24}|#[0-9a-fA-F]{3,8}|none|transparent|rgba?\([0-9.,\s%]{3,40}\))$/;
const TOKEN_RE = /^[a-z0-9_]{1,24}$/i;
const UPLOAD_SRC_RE = /^\/uploads\/[A-Za-z0-9._-]{1,120}$/;
const ID_RE = /^[a-z0-9_-]{1,48}$/i;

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

export function sanitizeTemplate(raw) {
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
