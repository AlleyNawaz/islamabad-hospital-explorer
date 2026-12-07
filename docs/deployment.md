# Deployment and Release Guide

**Islamabad Hospital Explorer** is a plain client-side static Web GIS application (HTML5, CSS3, vanilla JavaScript, vendored full jQuery 3.8.0, vendored Leaflet 1.9.4, and external RFC 7946 GeoJSON). It requires no database server or Node.js runtime in production.

## 1. Local Development Startup (No Build Required)

From the repository root, start any local static HTTP server bound to localhost:

- **macOS / Linux:**
  ```bash
  python3 -m http.server 8000 --bind 127.0.0.1
  ```
- **Windows (PowerShell or Command Prompt):**
  ```powershell
  python -m http.server 8000 --bind 127.0.0.1
  ```
- **VS Code Live Server:** Open the repository folder in VS Code and select **Go Live** on `index.html`.

Open `http://127.0.0.1:8000/` (or `http://localhost:8000/`).

### Why `file://` Fails for AJAX

Double-clicking `index.html` opens the page under the `file://` origin. Modern browsers enforce same-origin and CORS restrictions on `file://` XMLHttpRequest calls, blocking `$.ajax()` requests to `./data/hospitals.geojson`. The page detects `window.location.protocol === 'file:'` and displays a warning banner with the local HTTP command.

## 2. Allowlisted Static Production Build (`dist/`)

Node.js is used strictly as build/QA tooling to generate an allowlisted `dist/` directory containing only public runtime assets:

```bash
node scripts/build-static.mjs
```

The build script:
1. Validates `data/hospitals.geojson` and `data/metadata.json` using `scripts/validate-data.mjs`.
2. Verifies all mandatory runtime files exist (`index.html`, `css/style.css`, `js/*.js`, `data/*`, `assets/icons/favicon.svg`, `assets/vendor/jquery/*`, `assets/vendor/leaflet/*`, `THIRD_PARTY_NOTICES.md`).
3. Cleanly regenerates `dist/` using an explicit file allowlist.
4. Scans `dist/` to reject forbidden files (`.env`, `tests/`, `docs/`, `scripts/`, `private/`, `*.pdf`, `*.zip`) and private academic identifiers.

To test the built `dist/` folder locally over HTTP:

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Then open `http://127.0.0.1:8080/` and verify `http://127.0.0.1:8080/data/hospitals.geojson` returns valid JSON (`Content-Type: application/json` or `application/geo+json`, HTTP 200).

## 3. Vercel Static Configuration (`vercel.json`)

The repository root includes `vercel.json`:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": null,
  "buildCommand": "node scripts/build-static.mjs",
  "outputDirectory": "dist"
}
```

Key deployment safeguards:
- **Framework Preset:** `Other` (`"framework": null`); never migrates to Next.js or another framework.
- **No SPA Catch-All Rewrite:** Missing routes or missing data files return genuine HTTP 404 responses instead of masking errors with `index.html`.
- **Relative Asset Paths:** All HTML, CSS, JS, and AJAX URLs use `./` relative paths so the site works both at a root domain and under a repository subpath.
- **Exclusion Rules:** `.vercelignore` and `.gitignore` exclude `tests/`, `docs/`, `node_modules/`, `package.json`, `.env*`, `.vercel/`, and all private academic files; `scripts/` stays available during `buildCommand` (`node scripts/build-static.mjs`) and is excluded from the published `dist/` output directory by allowlist.

## 4. Connecting GitHub to Vercel (Automatic Deployments)

1. Sign in to Vercel with the authorized GitHub account.
2. Select **Add New -> Project** and import `AlleyNawaz/islamabad-hospital-explorer`.
3. Confirm settings:
   - **Project Name:** `islamabad-hospital-explorer`
   - **Framework Preset:** `Other`
   - **Root Directory:** `.`
   - **Build Command:** `node scripts/build-static.mjs` (read automatically from `vercel.json`)
   - **Output Directory:** `dist`
   - **Production Branch:** `main`
4. Deploy and wait until deployment status shows **Ready**.
5. Future pushes to `main` trigger automatic production deployments; pushes to feature branches create preview deployments.

## 5. Production Verification Checklist and Rollback

After a deployment reaches **Ready**:
1. Open the live HTTPS deployment URL and verify initial idle map load with zero hospital AJAX requests before clicking `Load hospitals`.
2. Request `<production-url>/data/hospitals.geojson` and verify HTTP 200 with valid JSON (`FeatureCollection`, 23 features).
3. Click `Load hospitals`, verify 23 markers, open a popup, test search/category filters, verify `Data sources` dialog, and check mobile layout.
4. Verify a non-existent path such as `<production-url>/data/nonexistent.geojson` returns HTTP 404 (not an HTML fallback).
5. **Rollback:** If a regression reaches production, promote the last verified deployment in Vercel (**Deployments -> Instant Rollback**) or push an authorized `git revert <commit>` to `main`; never rewrite public Git history.

## 6. Verification Record

- **Date verified:** 2026-12-07
- **Hosting Platform:** Vercel (`ali-nawazs-projects` / project `islamabad-hospital-explorer`)
- **Production URL:** `https://islamabad-hospital-explorer.vercel.app/`
- **GitHub Integration:** Connected to `AlleyNawaz/islamabad-hospital-explorer` (`main` branch, automatic production deployments enabled)
- **Initial Successful Production Deployment:** Commit `78209a2` (`fix(deploy): keep build scripts available for Vercel build`)
- **Automatic Redeployment Verified:** Commit `281716a` (`fix(ui): anchor legend at bottom right and prevent popup clipping`) automatically built and deployed to `https://islamabad-hospital-explorer.vercel.app/` on push to `main` (verified live asset updates in `css/style.css` and `js/map.js`).
- **Live HTTP & Hygiene Checks (11/11 PASS):**
  - `GET /` -> HTTP `200` (`text/html`)
  - `GET /data/hospitals.geojson` -> HTTP `200` (`application/geo+json`, valid `FeatureCollection`, 23 features)
  - `GET /data/metadata.json` -> HTTP `200` (`application/json`)
  - `GET /assets/vendor/jquery/jquery-3.8.0.min.js`, `/assets/vendor/leaflet/leaflet.js`, `/assets/icons/favicon.svg` -> HTTP `200`
  - `GET /data/nonexistent.geojson`, `/scripts/build-static.mjs`, `/tests/e2e/mvp.spec.mjs`, `/docs/PROGRESS.md`, `/package.json` -> genuine HTTP `404`
- **Live Browser End-to-End Verification (`1440x900`, `1024x800`, `390x844`):**
  - Initial idle load: 0 markers and 0 hospital AJAX calls before click.
  - `Load hospitals` -> 23 markers, 23 directory rows, status `23 loaded`, button `Reload data`.
  - PIMS popup and detail panel unobstructed at `1440x900` and `1024x800` (zero clipping, zero toolbar/legend overlap).
  - Category filters (`Public` 10, `Private` 12, `Unknown` 1, `All` 23), search (`Shifa` 1), zero-match inline reset, `Data sources` and `Usage guide` dialogs, `Fit results`, `Reset view`, `Legend` toggle, opt-in geolocation (`PIMS` nearest with straight-line disclaimer), `Download GeoJSON` (23 features), non-duplicating reload, and mobile `390x844` List/Map switching (`0px` overflow) all passed with `0` console errors and `0` uncaught page errors.
