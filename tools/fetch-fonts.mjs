// One-time helper for maintainers: rebuilds public/fonts from Google Fonts.
// The font files are already included in the project, so you only need this if
// you want to update them. Needs internet access.
// Run: node tools/fetch-fonts.mjs
import fs from 'node:fs';
import path from 'node:path';

const outDir = 'public/fonts';
fs.mkdirSync(outDir, { recursive: true });

const cssUrl = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600;700&family=Noto+Serif+Bengali:wght@600;700&display=swap';
const ua = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const res = await fetch(cssUrl, { headers: { 'User-Agent': ua } });
if (!res.ok) throw new Error(`Could not fetch Google Fonts CSS (${res.status})`);
const css = await res.text();

// Group the same file across weights: Google serves one variable file per subset.
const re = /\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{([^}]+)\}/g;
const unique = new Map();
let m;
while ((m = re.exec(css))) {
  const sub = m[1];
  const body = m[2];
  const fam = /font-family:\s*'([^']+)'/.exec(body)[1];
  const weight = +/font-weight:\s*(\d+)/.exec(body)[1];
  const url = /url\(([^)]+)\)/.exec(body)[1];
  if (!unique.has(url)) unique.set(url, { fam, sub, url, blocks: [], min: weight, max: weight, file: '' });
  const e = unique.get(url);
  e.blocks.push(body);
  e.min = Math.min(e.min, weight);
  e.max = Math.max(e.max, weight);
}

let cssOut = '/* Local fonts. Noto Sans/Serif Bengali include Bangla + Latin. Built by tools/fetch-fonts.mjs */\n';
for (const e of unique.values()) {
  e.file = `${e.fam.replace(/\s+/g, '')}-${e.min}-${e.sub}.woff2`;
  const fontRes = await fetch(e.url);
  if (!fontRes.ok) throw new Error(`Failed ${e.url}: ${fontRes.status}`);
  fs.writeFileSync(path.join(outDir, e.file), Buffer.from(await fontRes.arrayBuffer()));
  const range = /unicode-range:\s*([^;]+);/.exec(e.blocks[0])?.[1] || '';
  cssOut += `@font-face { font-family: '${e.fam}'; font-style: normal; font-weight: ${e.min} ${e.max}; font-display: swap; src: url('./${e.file}') format('woff2');${range ? ` unicode-range: ${range};` : ''} }\n`;
  console.log('saved', e.file);
}

// Poppins has static files in the Google Fonts repository (Latin only).
const poppinsBase = 'https://raw.githubusercontent.com/google/fonts/main/ofl/poppins';
for (const [file, weight] of [['Poppins-Regular.ttf', 400], ['Poppins-SemiBold.ttf', 600], ['Poppins-Bold.ttf', 700]]) {
  const r = await fetch(`${poppinsBase}/${file}`);
  if (!r.ok) throw new Error(`Failed ${file}: ${r.status}`);
  fs.writeFileSync(path.join(outDir, file), Buffer.from(await r.arrayBuffer()));
  cssOut += `@font-face { font-family: 'Poppins'; font-style: normal; font-weight: ${weight}; font-display: swap; src: url('./${file}') format('truetype'); }\n`;
  console.log('saved', file);
}

// Anton has one static display face (Latin only; Bangla falls back to Noto Sans Bengali).
const antonUrl = 'https://raw.githubusercontent.com/google/fonts/main/ofl/anton/Anton-Regular.ttf';
const antonRes = await fetch(antonUrl);
if (!antonRes.ok) throw new Error(`Failed Anton-Regular.ttf: ${antonRes.status}`);
fs.writeFileSync(path.join(outDir, 'Anton-Regular.ttf'), Buffer.from(await antonRes.arrayBuffer()));
cssOut += "\n@font-face { font-family: 'Anton'; font-style: normal; font-weight: 400 700; font-display: swap; src: url('./Anton-Regular.ttf') format('truetype'); }\n";
console.log('saved Anton-Regular.ttf');

fs.writeFileSync(path.join(outDir, 'fonts.css'), cssOut);
console.log('fonts.css written');
