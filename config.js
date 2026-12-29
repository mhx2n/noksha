// All site settings live in this one file.
// Change them with environment variables or a .env file (see .env.example).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(fileURLToPath(import.meta.url));

// Load .env when it exists. Node 20.12+ has this built in, so no extra package is needed.
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch (err) {
    console.warn('[config] Could not read .env:', err.message);
  }
}

export const SITE_NAME = 'Noksha';
export const SITE_TAGLINE = 'Pick a template. Make it yours. Download it ready to print.';

// ---------------------------------------------------------------------------
// Admin panel path (the "secret word" in the URL)
// ---------------------------------------------------------------------------
const RESERVED_PREFIXES = ['/api', '/uploads', '/css', '/js', '/fonts', '/vendor', '/assets', '/design'];

function normalizeAdminPath(raw) {
  let p = String(raw || '').trim() || '/admineditarea';
  if (!p.startsWith('/')) p = '/' + p;
  p = p.replace(/\/+$/, '');
  if (p === '') throw new Error('ADMIN_PATH cannot be the site root.');
  if (!/^\/[A-Za-z0-9_\-/]+$/.test(p)) {
    throw new Error('ADMIN_PATH may only use letters, numbers, "-", "_" and "/". Example: /admineditarea');
  }
  for (const prefix of RESERVED_PREFIXES) {
    if (p === prefix || p.startsWith(prefix + '/')) {
      throw new Error(`ADMIN_PATH cannot start with "${prefix}" because the site uses that address.`);
    }
  }
  return p;
}

export const ADMIN_PATH = normalizeAdminPath(process.env.ADMIN_PATH);
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'noksha-admin';
export const USING_DEFAULT_PASSWORD = !process.env.ADMIN_PASSWORD;
export const SESSION_SECRET = process.env.SESSION_SECRET || '';
export const SESSION_HOURS = 12;

export const PORT = Number(process.env.PORT) || 3000;
export const DATA_DIR = path.resolve(ROOT, process.env.DATA_DIR || 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const TEMPLATES_FILE = path.join(DATA_DIR, 'templates.json');
export const SEED_FILE = path.join(ROOT, 'seed', 'templates.json');
export const PUBLIC_DIR = path.join(ROOT, 'public');
export const ADMIN_DIR = path.join(ROOT, 'admin');
export const FONTS_DIR = path.join(PUBLIC_DIR, 'fonts');

// ---------------------------------------------------------------------------
// Template groups shown in the gallery. Admin picks one of these per template.
// widthMm / heightMm are the default print size for that group.
// ---------------------------------------------------------------------------
export const CATEGORIES = [
  { id: 'cover', name: 'Assignment Cover', hint: 'A4 portrait, university cover page', widthMm: 210, heightMm: 297 },
  { id: 'banner', name: 'Banner', hint: 'Horizontal banner for events and offers', widthMm: 1200, heightMm: 600 },
  { id: 'photo-card', name: 'Photo Card', hint: 'Portrait photo card with name and a short line', widthMm: 100, heightMm: 150 },
  { id: 'x-banner', name: 'X Banner', hint: 'Standing roll-up banner, tall (80 × 200 cm)', widthMm: 800, heightMm: 2000 },
  { id: 'reception-banner', name: 'Reception Banner', hint: 'Wide backdrop for a reception stage', widthMm: 2440, heightMm: 1220 },
  { id: 'event-poster', name: 'Event Poster', hint: 'Generic event poster (A3 portrait)', widthMm: 297, heightMm: 420 },
];

export const FONT_IDS = ['poppins', 'bengali', 'serif'];
export const LAYER_TYPES = ['rect', 'ellipse', 'text', 'image'];

// Design units are pixels at 96 dpi. Print size is kept in millimetres.
export function mmToUnits(mm) {
  return Math.round((Number(mm) * 96) / 25.4);
}
export function unitsToMm(units) {
  return Math.round(((Number(units) * 25.4) / 96) * 10) / 10;
}
