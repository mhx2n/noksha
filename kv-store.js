// Cloudflare KV store for the Pages worker (public/_worker.js).
// Cloudflare Pages has no disk, so templates and uploads live in one KV namespace.
// This file uses only Web APIs (no Node-only modules), so it bundles cleanly for Pages.
const TEMPLATES_KEY = 'templates.json';
const UPLOAD_PREFIX = 'uploads/';
// KV keeps a copy at the edge for a short time. 30 seconds is the lowest allowed value,
// so admin changes can take up to about half a minute to show everywhere.
const READ_CACHE_SECONDS = 30;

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

export function newId(prefix = 'tpl') {
  const r = new Uint8Array(3);
  crypto.getRandomValues(r);
  const hex = [...r].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}-${Date.now().toString(36)}${hex}`;
}

function clone(value) {
  return structuredClone(value);
}

export function createKvStore({ kv, seed = [] }) {
  if (!kv) {
    throw new Error('The NOKSHA_KV binding is missing. Create the KV namespace and add it to wrangler.jsonc.');
  }
  let writeChain = Promise.resolve();
  // After a save in this worker, read from memory for a short time so the admin sees the
  // new list at once (KV copies at the edge can stay old for a few seconds).
  let recent = null;

  // Cloudflare does not allow I/O at the top level, so nothing is read or written at start-up.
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
        data: new Uint8Array(value),
        contentType: (metadata && metadata.contentType) || imageTypeForName(name),
      };
    },
  };
}
