# Project Progress: Islamabad Hospital Explorer

This file tracks actual completed milestones, verification checks, and resume instructions. It contains no private credentials, CMS IDs, or personal contact details.

## Current State

- **Active Phase:** Phase H (Documentation) completed; transitioning to Phase I (Allowlisted `dist/` static build, clean run, private submission archive, and authorized Vercel production deployment).
- **Repository:** `https://github.com/AlleyNawaz/islamabad-hospital-explorer` (branch `main`)
- **Latest Verified Automated Checks:**
  - `npm run validate`: PASS (23 records: 10 Public, 12 Private, 1 Unknown)
  - `npm run test:unit`: 14 / 14 PASS
  - `npm run test:e2e`: 13 / 13 PASS (real Chromium engine)
  - Real-OSM visual audit across 8 screenshots: 0 console errors, 0 uncaught page errors
- **Production Deployment:** Ready for Phase I allowlisted build and Vercel deployment.

## Completed Phases

- **Phase A (Inspect & Initialize):** Initialized repository, exclusion rules (`.gitignore`, `.vercelignore`), governance docs, and verified GitHub remote `AlleyNawaz/islamabad-hospital-explorer`.
- **Phase B (Skeleton & Dependencies):** Vendored pinned full jQuery 3.8.0 (MIT) and Leaflet 1.9.4 (BSD-2-Clause), created semantic `index.html`, WCAG AA responsive `css/style.css`, `js/config.js`, `js/map.js`, and `js/main.js`.
- **Phase C (Source-Checked Data):** Verified 23 real Islamabad Capital Territory hospital campuses via OpenStreetMap Nominatim API (`state = Islamabad Capital Territory`) and official institutional web references on `2026-12-07`; wrote `data/hospitals.geojson`, `data/metadata.json`, `data/SOURCES.md`, `data/LICENSE.md`, and `scripts/validate-data.mjs`.
- **Phase D (P0 MVP):** Implemented `js/data.js` (`$.ajax()`, atomic validator, HTTPS URL sanitizer), shape-and-color-coded Leaflet markers with safe DOM popups, `js/ui.js`, explicit `Load hospitals` / `Reload data` lifecycle, error/retry, empty state, and stale-refresh retention; verified with Playwright E2E and unit tests.
- **Phase E (P1 Enhancements):** Added literal search, ownership category filters (`All`, `Public`, `Private`, `Unknown`), synchronized hospital directory, detail panel, GIS toolbar (`Fit results`, `Reset view`, collapsible `Legend`, WGS84 readout), and responsive mobile Map/List tab switcher.
- **Phase F (P2 Enhancements):** Added pure Haversine straight-line distance (`js/distance.js` + 6 unit tests), opt-in `Use my location` user marker layer and nearest-visible-hospital callout, and RFC 7946 filtered GeoJSON download with ODbL metadata.
- **Phase G (QA & Antislop Visual Audit):** Ran full unit + E2E suites, inspected 8 real desktop/mobile screenshots, fixed `[hidden]` flex display override, locked desktop viewport height, moved mobile map toolbar above map canvas for unobstructed popups, and added `assets/icons/favicon.svg` (achieving 0 console errors).
- **Phase H (Documentation):** Completed `README.md`, `docs/architecture.md`, `docs/data-dictionary.md`, `docs/testing-report.md`, `docs/deployment.md`, `docs/demonstration.md`, `docs/viva-guide.md`, and updated `docs/TRACEABILITY.md`.

## Remaining Phase

- **Phase I (Release & Deployment):** Run `node scripts/build-static.mjs`, verify `dist/` over local HTTP (T-024/T-025), commit `scripts/build-static.mjs` and `vercel.json`, create private submission pack + PDFs + verified archive outside the repo, deploy to Vercel, verify live HTTPS production URL, and update `README.md` / `docs/deployment.md` with the verified live URL.

## How to Resume

1. Run `git status --short --branch` and `git log --oneline -15`.
2. Run `npm run validate && npm run test:unit && npm run test:e2e`.
3. Run `node scripts/build-static.mjs` and serve `dist/` with `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist`.
