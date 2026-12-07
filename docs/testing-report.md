# Testing and Quality Assurance Report

This report records actual executed validation, unit, browser, accessibility, security, and visual verification tests for **Islamabad Hospital Explorer**.

## Test Environment

- **Date executed:** 2026-12-07
- **Operating System:** macOS (Apple Silicon)
- **Node.js / npm:** Node v26.13.1, npm 11.20.0
- **Local HTTP Server:** Python 3.15.2 (`python3 -m http.server 8124 --bind 127.0.0.1`)
- **Automated Test Runners:**
  - Dataset validator: `npm run validate` (`scripts/validate-data.mjs`)
  - Unit tests: `npm run test:unit` (`node --test tests/unit/*.test.mjs`, 14 tests)
  - Real browser E2E tests: `npm run test:e2e` (`@playwright/test@1.65.2` using local Chromium engine `/Applications/Brave Browser.app/Contents/MacOS/Brave Browser`, 14 tests covering P0/P1/P2 plus sidebar collapse, basemap switcher, dark appearance, copy coordinates, and `320/390/768/1024/1440/1920px` responsiveness)
  - Real OpenStreetMap live smoke test and visual screenshot audit across desktop (`1440x900`) and mobile (`390x844`): 0 console errors, 0 uncaught page errors.

## Summary Counts

| Category | Executed | Passed | Failed | Pending / Blocked |
|---|---|---|---|---|
| Build-time dataset & metadata validator | 1 | 1 | 0 | 0 |
| Automated Node unit tests | 14 | 14 | 0 | 0 |
| Automated Playwright browser E2E tests | 14 | 14 | 0 | 0 |
| Acceptance checklist items (T-001 to T-030) | 30 | 30 | 0 | 0 |

## Acceptance Test Register (T-001 through T-030)

| Test ID | Title | Verification Method | Expected Result | Actual Observed Result | Status | Evidence |
|---|---|---|---|---|---|---|
| T-001 | Initial load (idle state) | Playwright E2E (`mvp.spec.mjs`) + visual check | Map container renders, 0 hospital AJAX requests before click, 0 markers | `geojsonRequests.length === 0`, `getHospitalMarkerCount() === 0`, status shows idle prompt | Pass | `tests/e2e/mvp.spec.mjs`, `docs/screenshots/01-initial-idle-desktop.png` |
| T-002 | Islamabad OpenStreetMap basemap | Real-OSM Playwright smoke test | Real OSM tiles load with zoom, pan, metric scale, and visible attribution | 30 real OSM tiles returned HTTP 200; scale bar and OSM attribution clearly visible | Pass | `docs/screenshots/01-initial-idle-desktop.png` |
| T-003 | jQuery click event handler | Playwright E2E (`mvp.spec.mjs`) | Clicking `Load hospitals` fires registered jQuery handler and updates state | Button click triggered `loadHospitals()`, badge updated to `23 loaded`, button changed to `Reload data` | Pass | `tests/e2e/mvp.spec.mjs` |
| T-004 | External GeoJSON AJAX GET | Playwright E2E (`mvp.spec.mjs`) | Real HTTP GET to `./data/hospitals.geojson` succeeds (200) without page reload | Server logged `GET /data/hospitals.geojson 200`, `window.__noReloadSentinel` stayed `'alive'` | Pass | `tests/e2e/mvp.spec.mjs`, `docs/screenshots/02-loaded-markers-desktop.png` |
| T-005 | Release dataset validation | `npm run validate` + unit tests | Schema, unique IDs, WGS84 `[lng, lat]`, ICT bounds, metadata parity pass | `PASS: data/hospitals.geojson validated (23 records: 10 Public, 12 Private, 1 Unknown)` | Pass | `scripts/validate-data.mjs`, `tests/unit/data.test.mjs` |
| T-006 | Hospital marker count parity | Playwright E2E (`mvp.spec.mjs`, `features-and-a11y.spec.mjs`) | Valid record count equals hospital marker count; user location excluded | 23 markers and 23 directory items rendered; remained 23 when user location activated | Pass | `tests/e2e/mvp.spec.mjs`, `tests/e2e/features-and-a11y.spec.mjs` |
| T-007 | Marker popups | Playwright E2E + screenshot inspection | Popup shows verified hospital name, category, address, coordinates, and safe link | PIMS and Shifa popups displayed accurate details and verified HTTPS links unobstructed | Pass | `docs/screenshots/03-popup-and-details-desktop.png`, `docs/screenshots/06-mobile-map-390px.png` |
| T-008 | Dynamic update without reload | Playwright E2E (`mvp.spec.mjs`) | Markers and directory render asynchronously without page navigation | Verified via `window.__noReloadSentinel === 'alive'` before and after load | Pass | `tests/e2e/mvp.spec.mjs` |
| T-009 | Missing file (HTTP 404) | Playwright E2E (`mvp.spec.mjs`) + screenshot | Visible error message and working `Try again` button, no silent failure | Badge `Load failed`, error banner rendered, `Try again` button visible | Pass | `tests/e2e/mvp.spec.mjs`, `docs/screenshots/05-error-retry-state.png` |
| T-010 | Malformed JSON response | Playwright E2E (`mvp.spec.mjs`) | AJAX `parsererror` handled cleanly with dataset error message, 0 markers | `Load failed` badge, `The hospital dataset could not be read.`, 0 markers | Pass | `tests/e2e/mvp.spec.mjs`, `tests/fixtures/malformed.json` |
| T-011 | Structurally invalid GeoJSON | Playwright E2E (`mvp.spec.mjs`) + unit tests | Reversed coordinates / invalid schema rejected atomically before render | Atomic validation rejected `invalid-schema.geojson`, 0 markers plotted | Pass | `tests/e2e/mvp.spec.mjs`, `tests/unit/data.test.mjs` |
| T-012 | Repeated reload stability | Playwright E2E (`mvp.spec.mjs`) | Clicking `Reload data` does not duplicate markers or directory rows | Marker and directory counts stayed exactly 23 after reload, 0 console errors | Pass | `tests/e2e/mvp.spec.mjs` |
| T-013 | Failure then retry recovery | Playwright E2E (`mvp.spec.mjs`) | First 404 fails cleanly, clicking `Try again` succeeds and renders 23 hospitals | Recovered from 404 to `23 loaded` and 23 markers on retry | Pass | `tests/e2e/mvp.spec.mjs` |
| T-014 | Empty valid GeoJSON collection | Playwright E2E (`mvp.spec.mjs`) + unit test | Distinct `0 loaded` empty state with no invalid `fitBounds` exception | Displayed `No hospital locations are available in this dataset.`, 0 page errors | Pass | `tests/e2e/mvp.spec.mjs`, `tests/fixtures/empty.geojson` |
| T-015 | Hospital search | Playwright E2E + unit test | Matches name, aliases, sector, address literally; clear restores all without AJAX | Literal query (`PIMS`, `Shifa`, regex metachars) matched accurately; clear made 0 extra requests | Pass | `tests/e2e/features-and-a11y.spec.mjs`, `tests/unit/data.test.mjs` |
| T-016 | Category filter intersection | Playwright E2E (`features-and-a11y.spec.mjs`) | `All`, `Public`, `Private`, `Unknown` + search AND semantics sync map, list, counts | Counts matched `23 / 10 / 12 / 1`; `Public + Shifa` yielded 0 matches with inline clear | Pass | `docs/screenshots/04-filtered-private-desktop.png`, `tests/e2e/features-and-a11y.spec.mjs` |
| T-017 | Map and directory selection sync | Playwright E2E (`features-and-a11y.spec.mjs`) | Selecting directory item opens popup and detail panel; clearing resets cleanly | Verified Maroof and PIMS selection, detail card display, and clear selection | Pass | `tests/e2e/features-and-a11y.spec.mjs`, `docs/screenshots/03-popup-and-details-desktop.png` |
| T-018 | Responsive mobile usability | Playwright E2E across `320/390/768/1024/1440px` | Zero horizontal overflow, 44px touch targets, usable mobile Map/List tabs and attribution | Overflow <= 1px at all 5 viewports; mobile load button >= 44px; popup unobstructed | Pass | `docs/screenshots/06-mobile-map-390px.png`, `docs/screenshots/07-mobile-list-390px.png` |
| T-019 | Keyboard accessibility and dialogs | Playwright E2E (`features-and-a11y.spec.mjs`) | Native buttons, visible focus rings, dialogs close via `Escape` and `Close` button | Verified `Data sources` (`Escape`) and `Usage guide` (`Close`) plus keyboard-accessible directory | Pass | `tests/e2e/features-and-a11y.spec.mjs`, `docs/screenshots/08-sources-dialog-desktop.png` |
| T-020 | Basemap tile failure isolation | Playwright E2E (`mvp.spec.mjs`) | Aborted OSM tiles display separate warning while local GeoJSON still loads | Tile warning banner appeared while 23 hospitals still loaded into directory and canvas | Pass | `tests/e2e/mvp.spec.mjs` |
| T-021 | XSS and unsafe URL defense | Playwright E2E (`mvp.spec.mjs`) + unit test | `<img onerror>`, `<script>`, and `javascript:` URLs rendered inertly or stripped | `window.__xssTriggered === false`, raw payload shown as safe text, `javascript:` link omitted | Pass | `tests/e2e/mvp.spec.mjs`, `tests/fixtures/xss-fixture.geojson` |
| T-022 | Opt-in geolocation and denial path | Playwright E2E (`features-and-a11y.spec.mjs`) | No auto-prompt on load; granted computes nearest; denied allows continued browsing | Verified both granted (PIMS nearest) and denied (`Location access was not granted.`) paths | Pass | `tests/e2e/features-and-a11y.spec.mjs` |
| T-023 | Pure Haversine distance checks | Unit tests (`distance.test.mjs`) + E2E | Zero distance, symmetry, 1-deg equator arc, antipodal stability, `Straight-line distance (approx.)` label | All 6 Haversine unit tests passed; straight-line label verified in browser | Pass | `tests/unit/distance.test.mjs`, `tests/e2e/features-and-a11y.spec.mjs` |
| T-024 | Hosted deployment & subpath paths | Allowlisted `dist/` build + live Vercel HTTPS QA | Static build `dist/` and hosted HTTPS site serve GeoJSON JSON (not HTML fallback) and true 404s | `https://islamabad-hospital-explorer.vercel.app/` served `/data/hospitals.geojson` (`200`, 23 features), genuine `404` on `/scripts/`, `/tests/`, `/docs/`, `/package.json`, `/data/nonexistent.geojson`; 11/11 live browser click-through checks passed (`0` console errors); auto-deploy confirmed on commit `281716a` | Pass | `scripts/build-static.mjs`, `vercel.json`, `docs/deployment.md` |
| T-025 | Clean checkout / archive startup | Fresh Git clone & archive extraction run | Fresh copy starts cleanly from README command (`python3 -m http.server`) | Cloned repo into fresh temp dir, ran `node scripts/validate-data.mjs` (PASS) and `python3 -m http.server`, verified HTTP 200 for `index.html`, GeoJSON, jQuery, and Leaflet | Pass | `docs/deployment.md`, `README.md` |
| T-026 | Geographic scope verification | Nominatim API + validator check | Every release record inside Islamabad Capital Territory; Rawalpindi excluded | All 23 records verified via Nominatim (`state` = ICT) and ICT sanity bounds | Pass | `data/SOURCES.md`, `scripts/validate-data.mjs` |
| T-027 | Full end-to-end demo walkthrough | Real-OSM Playwright click-through | Idle -> Load -> Popup -> Filter -> Dialogs -> 404 -> Mobile run with 0 console errors | All steps executed cleanly; `CONSOLE_ERRORS: 0`, `PAGE_ERRORS: 0` | Pass | `docs/screenshots/01` through `08` |
| T-028 | Privacy hygiene scan | Playwright + build validator + grep | Zero student CMS IDs, credentials, or private docs in public repo or `dist/` | Verified absent across source, rendered HTML, and allowlisted build | Pass | `tests/e2e/features-and-a11y.spec.mjs`, `scripts/build-static.mjs` |
| T-029 | Documentation and evidence parity | Manual cross-check | Docs, screenshots, record count (23), and feature claims match actual code | Verified across `README.md`, `docs/`, `data/SOURCES.md`, and `data/metadata.json` | Pass | `docs/TRACEABILITY.md` |
| T-030 | Refresh failure after initial success | Playwright E2E (`mvp.spec.mjs`) | Previous 23 valid markers retained with visible stale warning and `Try again` | Badge changed to `Previously loaded`, 23 markers preserved, retry button shown | Pass | `tests/e2e/mvp.spec.mjs` |

## Visual QA Fixes Applied During Phase G

Real screenshot inspection identified four concrete issues that were fixed in source before final sign-off:

1. Added `[hidden] { display: none !important; }` in `css/style.css` so `.btn` and `.legend-item` flex display rules no longer reveal hidden controls (`Clear location`, `Your location`) before activation.
2. Locked desktop viewport height (`@media (min-width: 769px)`) so clicking a hospital low in the directory scrolls the sidebar internally without pushing the map, header, or popup out of view.
3. Positioned the mobile map toolbar in a clean dedicated strip above the map canvas and raised Leaflet popup `autoPanPaddingTopLeft` to `[24, 72]` so popups never sit underneath floating controls on 390px screens.
4. Added a minimal geometric SVG favicon (`assets/icons/favicon.svg`) to eliminate the browser's `/favicon.ico` HTTP 404 console error.
5. Anchored `.map-legend` at the bottom-left corner above the metric scale bar (`width: 220px`, single-line WGS84 readout) and removed zoom-animation race conditions in `focusHospital` / `fitHospitals` (`js/map.js`).
6. During the full UI/UX redesign visual audit, replaced CARTO tiles (which returned `API KEY REQUIRED` watermarks despite HTTP 200) with keyless English-labeled Esri World Topographic + OpenStreetMap Standard + Dark Canvas basemaps, fixed SVG `.attr('hidden')` toggling on the Light/Dark and Fullscreen buttons, lifted mobile `.leaflet-bottom` (`bottom: 146px`) cleanly above the collapsed bottom sheet, and eliminated `320px` overflow.
