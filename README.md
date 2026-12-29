# Noksha

**Pick a template. Make it yours. Download it ready to print.**

Noksha is a small website for students in Bangladesh. Anyone can open a ready-made design template (assignment cover, banner, photo card, X banner, reception backdrop, event poster, story/status), change the text, colours, font and photos, see the result live, and download it as **PNG** or **PDF at print size**. The starter set includes green freshers' reception, farewell and circuit-poster designs for university events.

There is also a hidden **admin panel** to add, edit and delete templates. Changes show up on the site at once and are saved on the server.

- Stack: **Node.js + Express** (one small server), plain HTML/CSS/JS in the browser, and a JSON file for data. No database, no build step, no frontend framework.
- Bangla and English text work everywhere, including exported PNG/PDF files (fonts are embedded).
- Export happens in the browser, so user photos never leave the user's device.

---

## 1. Run it on your computer

You need **Node.js 20.12 or newer** (Node 22 LTS is a good choice). Get it from <https://nodejs.org>.

```bash
npm install
npm start
```

Then open:

| What | Address |
| --- | --- |
| User site (gallery) | <http://localhost:3000> |
| Admin panel (default) | <http://localhost:3000/admineditarea> |
| Default admin password | `noksha-admin` |

To stop the server, press `Ctrl + C` in the terminal.

> `npm run dev` starts the server and restarts it when you edit server files.
>
> `npm run dev:pages` runs the Cloudflare Pages version on your computer at <http://localhost:8787> (using `wrangler`). It needs no Cloudflare account. Its data is kept in a local test copy, not in `data/`. Restart it after code changes.

---

## 2. Change the admin path and password

All settings are read from environment variables, and you can put them in a file called `.env` in the project folder.

```bash
cp .env.example .env      # Windows: copy .env.example .env
```

Edit `.env`:

```ini
PORT=3000
ADMIN_PATH=/admineditarea
ADMIN_PASSWORD=noksha-admin
```

Then restart the server (`Ctrl + C`, then `npm start`).

**Change the admin path.** Set `ADMIN_PATH` to any word you like, for example:

```ini
ADMIN_PATH=/my-hidden-panel
```

The admin panel is then at `http://localhost:3000/my-hidden-panel` (with or without the last `/`). The old path stops working. Rules for the value: letters, numbers, `-`, `_` and `/` only. It cannot be `/`, and it cannot start with `/api`, `/uploads`, `/css`, `/js`, `/fonts`, `/vendor`, `/assets` or `/design`. The setting lives in **`config.js`** (default `/admineditarea`).

**Change the admin password.** Set `ADMIN_PASSWORD` to a long password you do not use anywhere else.

- If there is **no `.env` file**, the defaults are `/admineditarea` and `noksha-admin`.
- The password is **never put in the page code**. It is checked on the server, and the server sets a signed, HTTP-only login cookie that lasts 12 hours.
- Wrong passwords are limited to 10 tries per 15 minutes per IP address.
- The admin link does not appear on any user page. Admin files live in the `admin/` folder, which is only served under `ADMIN_PATH`.

---

## 3. How to use the site

### For users

1. Open the home page and pick a template type (or search).
2. Press **Customise**. The editor opens with a live preview.
3. Click a text or photo on the preview, or pick it from the list on the right (or below, on a phone).
   - **Text:** change the words (Bangla or English), font, size, weight, alignment, colour and line spacing.
   - **Photo / logo:** upload your own image, choose "Fill the frame" or "Fit inside", change the corner roundness, or remove it to get the placeholder back.
   - **Theme colours:** change a colour once and every part of the design that uses it updates.
   - **Move / resize:** drag an element on the preview. Drag the round handle to resize it. The **Left / Right / Up / Down** buttons nudge it by a small step.
4. Press **Download PNG** or **Download PDF**. **Reset** puts the original template back.

### For the admin

1. Open `http://localhost:3000/admineditarea` and enter the admin password.
2. Pick a template on the left to edit it, or press **New template**.
3. In the editor you can change:
   - **Template details:** name, category (which gallery group it belongs to), description, and size in millimetres. Changing the size scales all elements to fit.
   - **Background:** solid colour, gradient, or an uploaded image.
   - **Theme colours:** rename, add, remove or change colours.
   - **Text fields:** add, edit or remove text fields, and set the default text, font, size, weight, alignment, colour and position.
   - **Photos and logos:** upload a default image, pick the placeholder style, and set the fit, corners and position.
   - **Advanced:** edit the raw layers as JSON (for decorative shapes and fine control).
4. Press **Save template**. The change is live in the gallery at once.
5. Use **Copy** to duplicate a template, and **Delete** to remove one.

---

## 4. Where data is stored

```
data/
  templates.json    all templates (the admin panel writes this file)
  uploads/          images uploaded in the admin panel (= /uploads/... on the site)
```

- Everything in `data/` is plain files. **Back up this folder** to keep your templates.
- On first start, `data/templates.json` is created from `seed/templates.json` (the 11 starter templates).
- To go back to the starter templates, stop the server, delete `data/templates.json` (and `data/uploads/` if you want), and start the server again.
- On **Cloudflare Pages**, this `data/` folder is not used. Templates are kept in the KV namespace under `templates.json`, and uploads under `uploads/...`.
- User edits in the editor are **not** sent to the server. A user's uploaded photo stays in their browser and goes straight into their download.

---

## 5. Export quality

- **PNG:** made at up to 6000 px on the long side (for example, A4 comes out at 4242 × 6000 px). Good for sharing and for printing.
- **PDF:** the page is the exact print size in millimetres (A4 = 210 × 297 mm, X banner = 800 × 2000 mm, and so on). Small items like the photo card get about 340 dpi, A4 and posters about 200 dpi, and very large banners use a 4096 px long side (normal for banners that are read from a distance).
- Fonts and images are inlined before drawing, so **Bangla text is never turned into boxes** in the downloads.
- The fonts are included in `public/fonts/`: **Noto Sans Bengali**, **Noto Serif Bengali**, **Poppins** and **Anton** for big poster headlines (all SIL Open Font License). `tools/fetch-fonts.mjs` can download them again if needed.

---

## 6. Put it online

You can put Noksha online in two ways:

- **Cloudflare Pages** (free plan, gives you a `https://<name>.pages.dev` address, no server to look after). Templates are saved in Cloudflare KV.
- **A Node.js host with a persistent disk** (Render, Railway, Fly.io, a VPS, cPanel with Node support). Templates are saved in `data/` on the disk.

### Option 1: Cloudflare Pages (free plan, `.pages.dev` address)

Cloudflare Pages has **no disk**, so this project includes a Pages worker (`public/_worker.js`). It handles the API, admin panel, uploads and export fonts. `public/` is served as static files. Templates and uploaded images are saved in **Cloudflare KV** (a small key-value store). The site, editor, admin panel and downloads work the same way. You get a free address like `https://noksha.pages.dev`.

#### A. Deploy from the Cloudflare dashboard (no terminal needed)

1. Push this project to GitHub (see "Upload updates to GitHub" below).
2. In the Cloudflare dashboard open **Workers & Pages → KV** and press **Create a namespace**. Name it `noksha`, open it, and copy its **ID**.
3. Paste that ID into **`wrangler.jsonc`**, replacing the 32 zeros, then push again:

```jsonc
"kv_namespaces": [
  { "binding": "NOKSHA_KV", "id": "paste-the-id-here" }
]
```

4. In **Workers & Pages → Create → Pages → Connect to Git**, pick your repository (`mhx2n/noksha`) and the `main` branch.
5. Build settings:
   - Framework preset: **None**
   - Build command: `node tools/build-pages-assets.mjs`
   - Build output directory: `public`
6. Press **Save and Deploy**. The first build takes about a minute.
7. Open the new Pages project → **Settings → Variables and Secrets** and add (for Production, and Preview if you use it):
   - `ADMIN_PASSWORD` = your strong password (type: Secret)
   - `SESSION_SECRET` = any long random text (type: Secret)
   - `ADMIN_PATH` = your secret admin path, for example `/my-hidden-panel` (optional; the default `/admineditarea` is already set in `wrangler.jsonc`)
8. Open **Settings → Bindings** and check there is a **KV namespace** binding named `NOKSHA_KV` that points to your namespace. Add it for Preview as well if you use preview deployments.
9. Open **Deployments → Retry deployment** (or push any small change) so the new variables and binding take effect.
10. Your site is at `https://<project-name>.pages.dev`. The admin panel is at that address plus `/admineditarea` (or your `ADMIN_PATH`).

`noksha.pages.dev` is a global name. If it is already taken, use another name (for example `noksha-design`) for the Pages project and set `"name"` in `wrangler.jsonc` to the same name.

#### B. Deploy from the terminal (Wrangler)

In the project folder:

```bash
npx wrangler login
npx wrangler kv namespace create NOKSHA_KV
npx wrangler pages project create noksha --production-branch main
```

Copy the `id` printed by the second command into **`wrangler.jsonc`**, replacing the 32 zeros. Then set the secrets (they are not written into any file):

```bash
npx wrangler pages secret put ADMIN_PASSWORD --project-name noksha
npx wrangler pages secret put SESSION_SECRET --project-name noksha
```

Then deploy:

```bash
npm run deploy
```

Wrangler prints your site address, for example `https://noksha.pages.dev`.

- To change the admin path on Cloudflare, edit `"ADMIN_PATH"` in **`wrangler.jsonc`** (or the Pages project's Variables and Secrets) and deploy again.
- After any code change: `tools/push-github.sh "what changed"` (or `git push`). With the dashboard setup, the push deploys the site by itself. With the terminal setup, also run `npm run deploy`.
- The free plan allows 100,000 Pages Function requests per day. KV allows 100,000 reads and 1,000 writes per day and 1 GB of storage, which is plenty for a template site.
- KV copies data to edge locations over time. After an admin save, the change is usually visible at once to the admin, and may take up to about one minute to show for visitors in other countries.
- The `data/` folder is not used on Cloudflare. To back up templates there, open the KV namespace in the Cloudflare dashboard (Workers & Pages → KV) and copy the value of `templates.json`.
- To use your own domain, add it in the Cloudflare dashboard → Workers & Pages → your Pages project → Custom domains.
- `npm run dev:pages` runs the Pages version on your computer (no Cloudflare account needed) at <http://localhost:8787>. Put `ADMIN_PASSWORD=...` and `SESSION_SECRET=...` in a `.dev.vars` file to test with your own password.

### Option 2: Render.com (free to start, has disks)

Noksha also runs as a normal Node.js server on any Node host that gives it a **persistent disk** for the `data/` folder (templates and uploaded images). Without a disk, admin changes are lost when the server restarts or redeploys.

1. Push this project to a GitHub repository (or upload it to Render).
2. In Render, choose **New → Web Service** and pick the repository.
3. Settings:
   - Runtime: **Node**
   - Build command: `npm install`
   - Start command: `npm start`
4. Add environment variables:
   - `ADMIN_PASSWORD` = your strong password
   - `ADMIN_PATH` = your secret path, for example `/my-hidden-panel`
   - `DATA_DIR` = `/var/data` (the path where you mount the disk)
   - `SESSION_SECRET` = any long random text (optional, but good)
5. Add a **Disk** (Render calls it a "Persistent Disk"): mount path `/var/data`, size 1 GB or more.
6. Deploy. Render gives you an HTTPS address. The site is at that address, and the admin panel is at `https://your-site.onrender.com/my-hidden-panel`.

### Upload updates to GitHub

Whenever files in this folder change (by you or by an AI helper), push the update with one command:

```bash
tools/push-github.sh                     # default message: "Update site files"
tools/push-github.sh "New poster"        # your own message
```

The script saves all changes as one commit and pushes it to the `main` branch of your GitHub repo.

- The first time, it asks for your repo address (`https://github.com/USERNAME/REPO.git`) and a **GitHub token**. Create the repo on GitHub as an **empty** repo (do not add a README or .gitignore).
- To make a token: GitHub → **Settings** → **Developer settings** → **Personal access tokens (classic)** → **Generate new token (classic)** → tick **repo** → copy it.
- The script never saves the token. After the first push, a plain `git push` also works.
- `.gitignore` keeps `node_modules/`, `.env` and `data/` out of GitHub. So admin edits (templates, uploads) in `data/` stay on the server only. To keep those too, back up the `data/` folder separately.

### Notes for any host

- The server listens on `0.0.0.0` and uses the `PORT` variable your host gives it.
- HTTPS (padlock) is handled by the host. Login cookies automatically get the `Secure` flag on HTTPS.
- If your host restarts the server, users stay logged in only when you set `SESSION_SECRET`; otherwise they just log in again.
- Never commit your `.env` file. It is already listed in `.gitignore`.

---

## 7. Project files

| File / folder | What it does |
| --- | --- |
| `server.js` | Local Node.js start file (`npm start`): serves `public/`, starts the app, saves data in `data/` |
| `app.js` | The Express app for the local server: public API, admin API, login, uploads, 404 handling |
| `public/_worker.js` | Cloudflare Pages worker (`npm run deploy`): same pages, API and admin panel on `.pages.dev`, data in KV |
| `core.js` | Rules shared by both versions: template validation, admin login security, upload checks |
| `config.js` | All settings in one place: admin path, password, port, data folder, categories |
| `store.js` | Local disk storage for templates and uploads (`data/`) |
| `kv-store.js` | Cloudflare KV storage for templates and uploads (used on Pages) |
| `wrangler.jsonc` | Cloudflare Pages settings: static folder, KV binding, admin path |
| `tools/build-pages-assets.mjs` | Packs admin files, site pages and fonts CSS for the Pages worker (build command for Pages) |
| `public/404.html` | Small 404 page so Cloudflare Pages does not answer unknown addresses with the home page |
| `admin/` | Admin panel page, styles and logic (only served under `ADMIN_PATH`) |
| `public/index.html`, `public/js/gallery.js` | Gallery page, grouped by template type, with search and filters |
| `public/editor.html`, `public/js/editor.js` | Template editor: live preview, click + drag, resize, text/colour/photo controls |
| `public/js/render.js` | Shared SVG renderer (used by the gallery, editor, admin preview and export) |
| `public/js/export.js` | Draws the design to a canvas and makes the PNG and PDF files |
| `public/css/site.css` | Site and editor styles |
| `public/fonts/` | Local fonts, including Noto Sans Bengali and Noto Serif Bengali |
| `public/vendor/jspdf.umd.min.js` | PDF library (jsPDF), bundled locally so the site works without a CDN |
| `seed/templates.json` | The 6 starter templates |
| `tools/make-seed.mjs` | Rebuilds `seed/templates.json` from readable definitions |
| `tools/fetch-fonts.mjs` | Rebuilds `public/fonts/` from Google Fonts |
| `tools/push-github.sh` | Saves changes as a commit and pushes them to GitHub |
| `data/` | Your live data: `templates.json` and `uploads/` (created on first start) |

API routes (all JSON):

- Public: `GET /api/site` (categories + templates), `GET /fonts-embed.css` (fonts for export)
- Admin (all under `ADMIN_PATH`, login required except `login`/`session`): `POST api/login`, `POST api/logout`, `GET api/session`, `GET api/templates`, `POST api/templates`, `PUT api/templates/:id`, `DELETE api/templates/:id`, `POST api/upload`

---

## 8. Common questions

**The page loads but the template preview is empty.** Open the browser console and check for errors. Make sure you ran `npm install` and started the server with `npm start` (or `npm run dev:pages` for the Cloudflare version).

**On Cloudflare Pages the site works but admin changes do not save.** Check the Pages project → Settings → Bindings has a KV namespace binding named `NOKSHA_KV`, then retry the deployment.

**"Port 3000 is already in use".** Another program is using the port. Set `PORT=3001` in `.env` and open `http://localhost:3001`.

**I forgot the admin password.** Open `.env` (or your host's environment settings) and set a new `ADMIN_PASSWORD`, then restart the server.

**I opened the admin page and typed the wrong password many times.** Wait 15 minutes, or restart the server to clear the limit.

**Can users see other users' photos?** No. User photos never go to the server. Only admin uploads are stored in `data/uploads/`.

**Are the templates really editable in Bangla?** Yes. Type Bangla in any text field. Use "Noto Sans Bengali" or "Noto Serif Bengali" for the best look. Both the preview and the PNG/PDF downloads show Bangla correctly.

**How do I rename the site?** Change `SITE_NAME` in `config.js`. The name in the page headings is in `public/index.html` and `public/editor.html`.
