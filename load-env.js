// Local server only: load settings from .env when the file exists.
// Node 20.12+ has process.loadEnvFile built in, so no extra package is needed.
// (On Cloudflare Pages the settings come from wrangler.jsonc and project secrets instead.)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch (err) {
    console.warn('[config] Could not read .env:', err.message);
  }
}
