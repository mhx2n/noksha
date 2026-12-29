// Local Node.js server: serves the public site, the template API, and the hidden admin panel.
// Start with: npm start
// Data is saved in ./data on disk. (For Cloudflare Pages, see public/_worker.js.)
import './load-env.js';
import fs from 'node:fs';
import path from 'node:path';
import { readConfig, SITE_NAME } from './config.js';
import { createFileStore } from './store.js';
import { createApp, buildEmbedFontsCss } from './app.js';

const cfg = readConfig(process.env);

const store = createFileStore(cfg);
await store.init();

const adminFiles = {
  html: fs.readFileSync(path.join(cfg.adminDir, 'admin.html'), 'utf8'),
  js: fs.readFileSync(path.join(cfg.adminDir, 'admin.js'), 'utf8'),
  css: fs.readFileSync(path.join(cfg.adminDir, 'admin.css'), 'utf8'),
};

const fontsCss = fs.readFileSync(path.join(cfg.fontsDir, 'fonts.css'), 'utf8');
const embedCss = buildEmbedFontsCss(fontsCss, (name) => fs.readFileSync(path.join(cfg.fontsDir, name)));

const app = createApp({
  cfg,
  store,
  adminFiles,
  embedFontsCss: async () => embedCss,
  serveStatic: true,
});

app.listen(cfg.port, '0.0.0.0', () => {
  console.log(`\n  ${SITE_NAME} is running`);
  console.log(`  Site:   http://localhost:${cfg.port}`);
  console.log(`  Admin:  http://localhost:${cfg.port}${cfg.adminPath}/`);
  console.log(`  Data:   ${cfg.dataDir}`);
  if (cfg.usingDefaultPassword) {
    console.log('  NOTE: You are using the default admin password. Set ADMIN_PASSWORD in .env before putting the site online.');
  }
  console.log('');
});
