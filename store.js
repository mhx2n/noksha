// Small JSON file store for templates. Data lives in ./data/templates.json
// so it survives restarts and is easy to back up or move to a server.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR, UPLOAD_DIR, TEMPLATES_FILE, SEED_FILE } from './config.js';

let templates = [];
let writeChain = Promise.resolve();

export function newId(prefix = 'tpl') {
  return `${prefix}-${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;
}

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export function initStore() {
  ensureDirs();
  if (!fs.existsSync(TEMPLATES_FILE)) {
    let seed = [];
    try {
      seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
    } catch (err) {
      console.warn('[store] Could not read seed templates:', err.message);
    }
    fs.writeFileSync(TEMPLATES_FILE, JSON.stringify(seed, null, 2));
    console.log(`[store] Created data file from seed (${seed.length} templates).`);
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(TEMPLATES_FILE, 'utf8'));
    templates = Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    const backup = `${TEMPLATES_FILE}.broken-${Date.now()}`;
    fs.copyFileSync(TEMPLATES_FILE, backup);
    console.error(`[store] templates.json was not valid JSON. Backup saved to ${backup}`);
    templates = [];
  }
}

function persist() {
  const snapshot = JSON.stringify(templates, null, 2);
  writeChain = writeChain.then(async () => {
    const tmp = `${TEMPLATES_FILE}.${process.pid}.tmp`;
    await fsp.writeFile(tmp, snapshot, 'utf8');
    await fsp.rename(tmp, TEMPLATES_FILE);
  });
  return writeChain;
}

export function listTemplates() {
  return templates.map((t) => structuredClone(t));
}

export function getTemplate(id) {
  const t = templates.find((x) => x.id === id);
  return t ? structuredClone(t) : null;
}

export async function createTemplate(tpl) {
  const now = new Date().toISOString();
  const saved = { ...tpl, id: tpl.id || newId(), createdAt: now, updatedAt: now };
  templates.push(saved);
  await persist();
  return structuredClone(saved);
}

export async function updateTemplate(id, tpl) {
  const i = templates.findIndex((x) => x.id === id);
  if (i === -1) return null;
  const saved = {
    ...tpl,
    id,
    createdAt: templates[i].createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  templates[i] = saved;
  await persist();
  return structuredClone(saved);
}

export async function deleteTemplate(id) {
  const i = templates.findIndex((x) => x.id === id);
  if (i === -1) return false;
  templates.splice(i, 1);
  await persist();
  return true;
}

export { UPLOAD_DIR };
