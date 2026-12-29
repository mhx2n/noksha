// Template storage. Two versions with the same interface:
//   createFileStore(cfg)  -> local server: data/templates.json + data/uploads/ on disk
//   createKvStore({...})  -> Cloudflare Worker: one KV namespace (templates.json + uploads/...)
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export function newId(prefix = 'tpl') {
  return `${prefix}-${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;
}

const IMAGE_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};
export function imageTypeForName(name) {
  const ext = String(name).split('.').pop().toLowerCase();
  return IMAGE_TYPES[ext] || 'application/octet-stream';
}

function clone(value) {
  return structuredClone(value);
}

// ---------------------------------------------------------------------------
// Local disk store (server.js)
// ---------------------------------------------------------------------------
export function createFileStore(cfg) {
  const { dataDir, uploadDir, templatesFile, seedFile } = cfg;
  let templates = [];
  let writeChain = Promise.resolve();

  function persist() {
    const snapshot = JSON.stringify(templates, null, 2);
    writeChain = writeChain.then(async () => {
      const tmp = `${templatesFile}.${process.pid}.tmp`;
      await fsp.writeFile(tmp, snapshot, 'utf8');
      await fsp.rename(tmp, templatesFile);
    });
    return writeChain;
  }

  return {
    kind: 'files',

    async init() {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.mkdirSync(uploadDir, { recursive: true });
      if (!fs.existsSync(templatesFile)) {
        let seed = [];
        try {
          seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
        } catch (err) {
          console.warn('[store] Could not read seed templates:', err.message);
        }
        fs.writeFileSync(templatesFile, JSON.stringify(seed, null, 2));
        console.log(`[store] Created data file from seed (${seed.length} templates).`);
      }
      try {
        const parsed = JSON.parse(fs.readFileSync(templatesFile, 'utf8'));
        templates = Array.isArray(parsed) ? parsed : [];
      } catch (err) {
        const backup = `${templatesFile}.broken-${Date.now()}`;
        fs.copyFileSync(templatesFile, backup);
        console.error(`[store] templates.json was not valid JSON. Backup saved to ${backup}`);
        templates = [];
      }
    },

    async listTemplates() {
      return templates.map((t) => clone(t));
    },

    async getTemplate(id) {
      const t = templates.find((x) => x.id === id);
      return t ? clone(t) : null;
    },

    async createTemplate(tpl) {
      const now = new Date().toISOString();
      const saved = { ...tpl, id: tpl.id || newId(), createdAt: now, updatedAt: now };
      templates.push(saved);
      await persist();
      return clone(saved);
    },

    async updateTemplate(id, tpl) {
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
      return clone(saved);
    },

    async deleteTemplate(id) {
      const i = templates.findIndex((x) => x.id === id);
      if (i === -1) return false;
      templates.splice(i, 1);
      await persist();
      return true;
    },

    async putUpload(name, data) {
      await fsp.writeFile(path.join(uploadDir, name), data);
    },

    async getUpload(name) {
      try {
        const data = await fsp.readFile(path.join(uploadDir, name));
        return { data, contentType: imageTypeForName(name) };
      } catch (err) {
        if (err.code === 'ENOENT' || err.code === 'EISDIR' || err.code === 'ENOTDIR') return null;
        throw err;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Cloudflare KV store (worker.js)
// No disk exists on Workers, so templates and uploads live in a KV namespace.
// ---------------------------------------------------------------------------
const TEMPLATES_KEY = 'templates.json';
const UPLOAD_PREFIX = 'uploads/';
// KV keeps a copy at the edge for a short time. 30 seconds is the lowest allowed value,
// so admin changes can take up to about half a minute to show everywhere.
const READ_CACHE_SECONDS = 30;

export function createKvStore({ kv, seed = [] }) {
  if (!kv) {
    throw new Error('The NOKSHA_KV binding is missing. Create the KV namespace and add it to wrangler.jsonc.');
  }
  let writeChain = Promise.resolve();
  // After a save in this Worker, read from memory for a short time so the admin sees the
  // new list at once (KV copies at the edge can stay old for a few seconds).
  let recent = null;

  // Workers do not allow I/O at the top level, so nothing is read or written at start-up.
  // If the key is still missing, the starter templates from seed/ are used until the first save.
  async function readAll() {
    if (recent && Date.now() - recent.at < READ_CACHE_SECONDS * 1000) return recent.list;
    const list = await kv.get(TEMPLATES_KEY, { type: 'json', cacheTtl: READ_CACHE_SECONDS });
    if (Array.isArray(list)) return list;
    return Array.isArray(seed) ? seed.map((t) => clone(t)) : [];
  }

  function writeAll(list) {
    const snapshot = JSON.stringify(list, null, 2);
    recent = { list, at: Date.now() };
    writeChain = writeChain.catch(() => {}).then(() => kv.put(TEMPLATES_KEY, snapshot));
    return writeChain;
  }

  return {
    kind: 'kv',

    async init() {
      const existing = await kv.get(TEMPLATES_KEY, { type: 'json' });
      if (!Array.isArray(existing)) {
        const list = Array.isArray(seed) ? seed : [];
        await kv.put(TEMPLATES_KEY, JSON.stringify(list, null, 2));
      }
    },

    async listTemplates() {
      return (await readAll()).map((t) => clone(t));
    },

    async getTemplate(id) {
      const t = (await readAll()).find((x) => x.id === id);
      return t ? clone(t) : null;
    },

    async createTemplate(tpl) {
      const list = (await readAll()).slice();
      const now = new Date().toISOString();
      const saved = { ...tpl, id: tpl.id || newId(), createdAt: now, updatedAt: now };
      list.push(saved);
      await writeAll(list);
      return clone(saved);
    },

    async updateTemplate(id, tpl) {
      const list = (await readAll()).slice();
      const i = list.findIndex((x) => x.id === id);
      if (i === -1) return null;
      const saved = {
        ...tpl,
        id,
        createdAt: list[i].createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      list[i] = saved;
      await writeAll(list);
      return clone(saved);
    },

    async deleteTemplate(id) {
      const list = (await readAll()).slice();
      const i = list.findIndex((x) => x.id === id);
      if (i === -1) return false;
      list.splice(i, 1);
      await writeAll(list);
      return true;
    },

    async putUpload(name, data, contentType) {
      await kv.put(UPLOAD_PREFIX + name, data, {
        metadata: { contentType: contentType || imageTypeForName(name) },
      });
    },

    async getUpload(name) {
      const { value, metadata } = await kv.getWithMetadata(UPLOAD_PREFIX + name, { type: 'arrayBuffer' });
      if (!value) return null;
      return {
        data: Buffer.from(value),
        contentType: (metadata && metadata.contentType) || imageTypeForName(name),
      };
    },
  };
}
