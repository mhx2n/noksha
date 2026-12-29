# Noksha

**Pick a template. Make it yours. Download it ready to print.**

Noksha is a small website for students in Bangladesh. Anyone can open a ready-made design template (assignment cover, banner, photo card, X banner, reception backdrop, event poster), change the text, colours, font and photos, see the result live, and download it as **PNG** or **PDF at print size**.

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
- On first start, `data/templates.json` is created from `seed/templates.json` (the 6 starter templates).
- To go back to the starter templates, stop the server, delete `data/templates.json` (and `data/uploads/` if you want), and start the server again.
- User edits in the editor are **not** sent to the server. A user's uploaded photo stays in their browser and goes straight into their download.

---

## 5. Export quality

- **PNG:** made at up to 6000 px on the long side (for example, A4 comes out at 4242 × 6000 px). Good for sharing and for printing.
- **PDF:** the page is the exact print size in millimetres (A4 = 210 × 297 mm, X banner = 800 × 2000 mm, and so on). Small items like the photo card get about 340 dpi, A4 and posters about 200 dpi, and very large banners use a 4096 px long side (normal for banners that are read from a distance).
- Fonts and images are inlined before drawing, so **Bangla text is never turned into boxes** in the downloads.
- The fonts are included in `public/fonts/`: **Noto Sans Bengali**, **Noto Serif Bengali** and **Poppins** (all SIL Open Font License). `tools/fetch-fonts.mjs` can download them again if needed.

---

## 6. Put it online

Noksha is a normal Node.js server, so it runs on any host that can run Node: Render, Railway, Fly.io, a VPS, or cPanel with Node support.

**Important:** the site needs a **persistent disk** for the `data/` folder (templates and uploaded images). Without one, changes made in the admin panel are lost when the server restarts or redeploys. Do not use a serverless/static-only host.

### Example: Render.com (free to start, has disks)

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
| `server.js` | The web server: public pages, public API, admin API, login, uploads, validation |
| `config.js` | All settings in one place: admin path, password, port, data folder, categories |
| `store.js` | Reads and writes `data/templates.json` safely |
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

**The page loads but the template preview is empty.** Open the browser console and check for errors. Make sure you ran `npm install` and started the server with `npm start`.

**"Port 3000 is already in use".** Another program is using the port. Set `PORT=3001` in `.env` and open `http://localhost:3001`.

**I forgot the admin password.** Open `.env` (or your host's environment settings) and set a new `ADMIN_PASSWORD`, then restart the server.

**I opened the admin page and typed the wrong password many times.** Wait 15 minutes, or restart the server to clear the limit.

**Can users see other users' photos?** No. User photos never go to the server. Only admin uploads are stored in `data/uploads/`.

**Are the templates really editable in Bangla?** Yes. Type Bangla in any text field. Use "Noto Sans Bengali" or "Noto Serif Bengali" for the best look. Both the preview and the PNG/PDF downloads show Bangla correctly.

**How do I rename the site?** Change `SITE_NAME` in `config.js`. The name in the page headings is in `public/index.html` and `public/editor.html`.
