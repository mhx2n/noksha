// Local disk store for the Node.js server (server.js):
// data/templates.json + data/uploads/ on disk.
// The Cloudflare Pages worker uses kv-store.js instead.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { newId, imageTypeForName } from './kv-store.js';

function clone(value) {
  return structuredClone(value);
}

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
