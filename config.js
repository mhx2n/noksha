// All site settings live in this one file.
// The local server (server.js) reads them from .env / environment variables.
// The Cloudflare Pages worker (public/_worker.js) reads them from wrangler.jsonc
// "vars" and from the Pages project's Variables and Secrets.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE_NAME = 'Noksha';
export const SITE_TAGLINE = 'Pick a template. Make it yours. Download it ready to print.';

// ---------------------------------------------------------------------------
// Admin panel path (the "secret word" in the URL)
// ---------------------------------------------------------------------------
const RESERVED_PREFIXES = ['/api', '/uploads', '/css', '/js', '/fonts', '/vendor', '/assets', '/design'];
const DEFAULT_ADMIN_PATH = '/admineditarea';
const DEFAULT_ADMIN_PASSWORD = 'noksha-admin';

function normalizeAdminPath(raw) {
  let p = String(raw || '').trim() || DEFAULT_ADMIN_PATH;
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

export const SESSION_HOURS = 12;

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
  { id: 'story', name: 'Story / Status', hint: 'Vertical 9:16 poster for Facebook or WhatsApp stories', widthMm: 270, heightMm: 480 },
];

export const FONT_IDS = ['poppins', 'bengali', 'serif', 'anton'];
export const LAYER_TYPES = ['rect', 'ellipse', 'text', 'image'];

// Design units are pixels at 96 dpi. Print size is kept in millimetres.
export function mmToUnits(mm) {
  return Math.round((Number(mm) * 96) / 25.4);
}
export function unitsToMm(units) {
  return Math.round(((Number(units) * 25.4) / 96) * 10) / 10;
}

function projectRoot() {
  try {
    return path.dirname(fileURLToPath(import.meta.url));
  } catch {
    return process.cwd ? process.cwd() : '.';
  }
}

// Reads the settings from an environment object (process.env, or the Worker's env).
export function readConfig(env = process.env) {
  const root = projectRoot();
  const dataDir = path.resolve(root, env.DATA_DIR || 'data');
  const publicDir = path.join(root, 'public');
  const adminDir = path.join(root, 'admin');
  return {
    root,
    publicDir,
    adminDir,
    fontsDir: path.join(publicDir, 'fonts'),
    dataDir,
    uploadDir: path.join(dataDir, 'uploads'),
    templatesFile: path.join(dataDir, 'templates.json'),
    seedFile: path.join(root, 'seed', 'templates.json'),
    adminPath: normalizeAdminPath(env.ADMIN_PATH),
    adminPassword: env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD,
    usingDefaultPassword: !env.ADMIN_PASSWORD,
    sessionSecret: env.SESSION_SECRET || '',
    sessionHours: SESSION_HOURS,
    port: Number(env.PORT) || 3000,
  };
}
