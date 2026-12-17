# CASI Appliances - Interactive House (V1.0)

A living 3D isometric Canadian house where visitors watch a virtual family, **break appliances for fun**, call a
**virtual CASI technician**, share the funny result, and **book a real technician**.

> Break It Virtually. Fix It Professionally.

Stack: React 18, TypeScript, Vite, Three.js, React Three Fiber, Drei, Zustand, GSAP. No backend is required.
All 3D content is generated in code (see [LICENSES.md](LICENSES.md)).

---

## 0. Publish it on GitHub Pages (about 10 minutes, no programming)

You need a free GitHub account. You do **not** need to install anything if you use the website upload.

**A. Create the repository**
1. Sign in at https://github.com, click the **+** in the top-right corner, choose **New repository**.
2. Name it, for example, `casi-interactive-house`. Choose **Public**. Do **not** tick "Add a README". Click **Create repository**.

**B. Put the files in it**

*Option 1 - easiest, in the browser:* on the new empty repository page click **uploading an existing file**, unzip the project
folder on your computer, then drag **everything inside the folder** (including the hidden `.github` folder - on Windows
turn on "Hidden items" in the Explorer *View* menu, on Mac press Cmd+Shift+. in Finder) into the page, and click **Commit changes**.
Do not upload the `node_modules` folder if you ever see one. The `.github/workflows/pages.yml` file **must** be included;
if the browser upload skips the `.github` folder, use Option 2.

*Option 2 - with Git (3 commands, in a terminal inside the project folder):*
```bash
git init -b main
git add -A && git commit -m "CASI Interactive House"
git remote add origin https://github.com/YOUR-USERNAME/casi-interactive-house.git
git push -u origin main
```

**C. Turn on Pages**
1. In the repository click **Settings** -> **Pages** (left menu).
2. Under **Build and deployment** -> **Source**, choose **GitHub Actions**. (Nothing else to fill in.)
3. Click the **Actions** tab. A workflow called **Deploy to GitHub Pages** is running (yellow dot). If it is not, open it and press **Run workflow**.
4. After 1-3 minutes it turns green. Go back to **Settings -> Pages**: the address of your site is shown at the top, normally
   `https://YOUR-USERNAME.github.io/casi-interactive-house/`. Open it - the house should load.

**D. Use your own domain (for example casiappliances.ca) - optional**
1. **Settings -> Pages -> Custom domain**: type the domain and click **Save**.
2. At the company that sells you the domain (DNS settings) add the records GitHub shows you (for a main domain
   four `A` records to GitHub's IP addresses, or for `www` a `CNAME` to `YOUR-USERNAME.github.io`). GitHub lists the exact values in its
   [custom domain guide](https://docs.github.com/pages/configuring-a-custom-domain-for-your-github-pages-site).
3. Tick **Enforce HTTPS** once it becomes available (can take up to an hour).
4. Open `src/config/site.config.ts` in GitHub (pencil icon), make sure `company.siteUrl` is your final address, and **Commit**. The site rebuilds itself.

**E. Changing anything later:** edit the file in GitHub (pencil icon) -> **Commit changes**. The Actions tab rebuilds and republishes in 1-3 minutes.
Prices and appliance texts are in `src/config/services.config.ts`; contacts, the booking webhook and statistics are in `src/config/site.config.ts`.

If the Actions run shows a red cross: click it, open the failed step and send the text to your developer. The most common cause is
Pages not being set to **GitHub Actions** in step C2.

---

## 1. Run it locally

Requirements: Node.js 20+.

```bash
npm install
npm run dev          # http://localhost:5173
```

Production build and preview:

```bash
npm run build        # type-checks, then builds to dist/
npm run preview      # http://127.0.0.1:4173
```

Useful URL options (also handy for testing): `?quality=low|medium|high`, `?fallback=1` (no-WebGL page),
`?debug` (exposes `window.__casi` test hooks).

## 2. Editing the site (no programming needed)

Everything the owner edits is in **two commented files**:

| File | What it controls |
| --- | --- |
| `src/config/site.config.ts` | company name/slogan/colours, **contacts**, social links, **booking webhook**, **stats API**, **Buy Me a Coffee URL**, credit line, game speed, breakdown frequency, who lives in the house, SEO texts |
| `src/config/services.config.ts` | which appliance types you really repair, **prices** (`null` = "Request a Quote"), and the "real repair" text shown on each appliance card |

After editing run `npm run build` (or just push to GitHub - see Hosting).
**Nothing is invented**: anything left empty is hidden or shown honestly as "not available yet".

### Items the owner still has to supply

| Item | Where | Until supplied |
| --- | --- | --- |
| Phone, email, address, hours, service areas | `contact` in `site.config.ts` | Not shown. Booking fallback says "contact details have not been published yet" |
| Real prices (diagnostic fee, repair from) | `services.config.ts` | "Request a Quote" |
| Which appliance types are really serviced | `serviced` in `services.config.ts` | Coffee machine and toaster are marked virtual-only; the rest default to serviced - **please confirm** |
| Booking webhook (Make.com) | `integrations.bookingWebhookUrl` | The form never pretends to send: it says the request was **not** sent and shows your phone/email |
| Statistics API | `integrations.statsApiUrl` | Global/online numbers show "-" and "not connected" |
| Buy Me a Coffee URL | `integrations.buyMeACoffeeUrl` | Button hidden |
| Your analytics / stats snippet | `public/owner-stats.js` (loaded on every page) | Empty slot |
| Official logo | `company.logoUrl` (put the file in `public/`) | Generated placeholder logo |
| Social links, canonical domain, OG image | `social`, `company.siteUrl`, `public/og-image.png` | Not shown / defaults |

## 3. Booking form -> Make.com

Set `integrations.bookingWebhookUrl` to a Make "Custom webhook" URL (a public form-style endpoint; never put secret
keys in the config - it is public). The form sends **POST multipart/form-data** with the fields:
`name, phone, email, city, postalCode, applianceType, brand, model, problem, preferredDate, source, page`
and up to three image files `photo1..photo3`. A `2xx` answer is shown as success; anything else (or a network error)
is shown as a failure with your phone/email as the alternative. The endpoint must allow browser calls (CORS) -
Make webhooks do.

## 4. Statistics

* **Local counters** (this browser, `localStorage`): visits, interactive sessions, appliances broken, technicians
  called, repairs completed, shares, bookings, average session duration. Shown in the Statistics panel.
* **Global / online counters** need your own small API. Set `integrations.statsApiUrl` (no trailing slash needed):
  * `GET  {api}/stats` -> `{"onlineVisitors":0,"totalVisitors":0,"interactiveSessions":0,"appliancesBroken":0,"techniciansCalled":0,"repairsCompleted":0,"shares":0,"bookingRequests":0,"avgSessionSeconds":0}` (any field may be `null`)
  * `POST {api}/heartbeat` `{sessionId}` every 30 s while the page is open (use it to count online visitors)
  * `POST {api}/event` `{type, sessionId, ...}` for key events (`appliance_broken`, `technician_called`, `repair_completed`, `share`, `booking_submitted`, ...)
  Without it the panel honestly shows "-" and "Global statistics are not connected yet".
* **Your own analytics module:** paste your snippet into `public/owner-stats.js`. The site also fires browser events
  `casi:event` (and pushes `window.dataLayer` events named `casi_<event>` when GTM exists):
  `window.addEventListener('casi:event', e => console.log(e.detail))`.

## 5. Share links (deep links)

| Link | Result |
| --- | --- |
| `?break=washer,dishwasher` | starts with those appliances broken (names: fridge, freezer, oven, cooktop, hood, dishwasher, microwave, coffee, toaster, washer, dryer, garageFridge, garageFreezer) |
| `?disaster=1` | starts in Disaster Mode |
| `?focus=fridge` | selects and zooms to an appliance |
| `?time=night` / `day` / `18` | sets the time of day |
| `?walls=off\|half\|full` | wall mode |
| `?book=1&appliance=dryer` | opens the booking form prefilled |
| `?challenge=3` | "A friend broke 3 appliances. Can you break more?" banner |

The Share dialog builds these automatically from the current scene.

## 6. Replacing procedural models with real GLB files

Every object is created through the asset registry (`src/assets/registry.ts`). To swap one for a GLB: put the file in
`public/models/`, then add one line to `src/assets/overrides.ts` (see the comments there). Game logic, animation hooks
and pathfinding footprints are untouched. Record the licence of each file in `LICENSES.md`.

## 7. Project map

```
src/config/      owner-editable config (site, services/prices)
src/core/        store (Zustand), appliance catalogue, stats, events, quality detection
src/world/       house layout data, doors, navigation grid + A* pathfinding
src/sim/         game clock, character agents, schedules, breakdown engine, technician sequence
src/assets/      procedural builders (appliances, furniture, outdoor, characters), registry, textures
src/scene/       React Three Fiber scene (walls, furniture, effects, lighting, camera, characters, van)
src/ui/          HUD, dock, appliance card, booking, share card, stats, fallback page
vite-plugins/    SEO injection (meta tags, JSON-LD, sitemap, robots, privacy/terms pages)
scripts/e2e.mjs  Playwright end-to-end verification
```

## 8. Performance

Quality is detected automatically (low/medium/high) from device cores, memory and touch; the game lowers it
by itself if the frame rate stays under ~24 fps. Static furniture is frozen and shared geometry/materials are reused,
particles are instanced and capped per quality level, and only a few effect sets run at once. Phones get a collapsible
control panel and a lighter render. If WebGL is unavailable a plain page with services and the booking form is shown.

## 9. Tests

```bash
npm run build && npm run preview &    # terminal 1
npm run e2e                           # terminal 2: desktop + mobile, screenshots/videos in ./e2e-results
```

The e2e run drives headless Chrome (software GL) through camera, wall modes, clock, every appliance breakdown,
technician multi-repair, Disaster Mode, share image/download, deep links, booking (including mocked webhook success
and failure), stats, the WebGL fallback, and fails on any console error or warning.
Set `CHROME_PATH` if Chrome is not at `/usr/local/bin/google-chrome`.

## 10. Hosting notes

* **GitHub Pages** - see section 0. The workflow is `.github/workflows/pages.yml`. Asset paths are relative (`base: './'`), so the same
  build works at `https://user.github.io/repo/`, on a custom domain, and when opened from any folder.
* **Custom domain** - section 0, step D. Keep `company.siteUrl` in `site.config.ts` equal to the final address so canonical links, the sitemap and
  share cards use it.
* **Any other host (Netlify, Cloudflare Pages, S3, your own server)** - run `npm run build` and upload the `dist/` folder. No server code is needed.
  To serve from a fixed sub-path, build with `VITE_BASE=/sub/path/ npm run build`.

## 11. SEO and legal

`index.html` receives title, description, Open Graph, Twitter tags, canonical URL and a Schema.org
`HomeAndConstructionBusiness` block (only fields you filled in) at build time; a crawlable list of the repaired
appliances is in the page HTML; `sitemap.xml`, `robots.txt`, `privacy.html` and `terms.html` are generated.
**Have the privacy policy and terms reviewed by the owner/lawyer** - they are plain templates describing what the
site actually does (local counters, optional booking form).

## 12. Languages

UI strings live in `src/i18n/en.ts`. To add a language, copy it (e.g. `fr.ts`), translate, register it in
`src/i18n/index.ts` and set `seo.language`. (Appliance texts in `src/core/appliances.ts` and the booking/stat labels
are still English-only in V1.0.)

---
Designed & Developed by Denis Lop
