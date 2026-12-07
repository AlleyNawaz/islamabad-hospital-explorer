# Requirements Traceability Matrix

Maps every non-negotiable course requirement (`REQ-01` through `REQ-18`) from the approved academic proposal (`Islamabad Hospitals`) to implementation files, test IDs, evidence, and verified status.

| Requirement | Summary | Implementation Files / Functions | Verification Test IDs | Evidence | Status |
|---|---|---|---|---|---|
| REQ-01 | Semantic HTML5 webpage with map container | `index.html` (`#hospital-map`, landmarks, native `<dialog>`) | T-001, T-019 | `tests/e2e/mvp.spec.mjs`, `docs/screenshots/01-initial-idle-desktop.png` | Verified |
| REQ-02 | Separate CSS3 responsive dashboard stylesheets | `css/style.css` (WCAG AA tokens, grid, mobile tabs) | T-018, T-019 | `tests/e2e/features-and-a11y.spec.mjs`, `docs/screenshots/06-mobile-map-390px.png` | Verified |
| REQ-03 | Readable modular JavaScript application logic | `js/config.js`, `js/data.js`, `js/distance.js`, `js/map.js`, `js/ui.js`, `js/main.js` | T-001 to T-030 | 14 Node unit tests + 13 Playwright E2E tests passing | Verified |
| REQ-04 | Full jQuery (including AJAX) for real DOM events | `assets/vendor/jquery/jquery-3.8.0.min.js`, `js/main.js`, `js/ui.js` | T-003, T-015, T-016 | `tests/e2e/mvp.spec.mjs`, `tests/e2e/features-and-a11y.spec.mjs` | Verified |
| REQ-05 | Main request uses `$.ajax()` to `data/hospitals.geojson` | `js/data.js` (`requestHospitals`) | T-004, T-009 to T-014, T-030 | Server HTTP log `GET /data/hospitals.geojson 200`, `tests/e2e/mvp.spec.mjs` | Verified |
| REQ-06 | Real external GeoJSON file with hospital Point features | `data/hospitals.geojson` (23 ICT records), `data/metadata.json` | T-005, T-026 | `npm run validate` PASS, `data/SOURCES.md` | Verified |
| REQ-07 | Leaflet.js interactive map, markers, popups, updates | `assets/vendor/leaflet/`, `js/map.js` (`initMap`, `renderHospitals`, `focusHospital`) | T-002, T-006, T-007, T-008, T-012 | `tests/e2e/mvp.spec.mjs`, `docs/screenshots/02-loaded-markers-desktop.png` | Verified |
| REQ-08 | OpenStreetMap basemap with visible attribution | `js/map.js`, `css/style.css`, `THIRD_PARTY_NOTICES.md` | T-002, T-018, T-020 | 30 real OSM tiles loaded, visible attribution in all 8 screenshots | Verified |
| REQ-09 | Map initializes on Islamabad before hospital data request | `js/map.js` (`initMap`), `js/main.js` (`initApp`) | T-001, T-002 | `geojsonRequests.length === 0` before click (`tests/e2e/mvp.spec.mjs`) | Verified |
| REQ-10 | Explicit `Load hospitals` button triggers AJAX without page refresh | `index.html`, `js/main.js` (`loadHospitals`) | T-003, T-004, T-008 | `window.__noReloadSentinel === 'alive'` across AJAX load | Verified |
| REQ-11 | Meaningful marker popups (name, type, address, location) | `js/map.js` (`buildPopupContent`) | T-007, T-021 | `docs/screenshots/03-popup-and-details-desktop.png`, XSS test PASS | Verified |
| REQ-12 | Failed request handling with visible error and working retry | `js/main.js` (`loadHospitals`), `js/ui.js` (`renderStatus`) | T-009, T-010, T-011, T-013, T-030 | `tests/e2e/mvp.spec.mjs`, `docs/screenshots/05-error-retry-state.png` | Verified |
| REQ-13 | Separate HTML, CSS, JS, and GeoJSON files documented | Repository structure, `README.md`, `docs/architecture.md` | T-025, T-029 | File tree verified in `README.md` and `docs/architecture.md` | Verified |
| REQ-14 | Publicly sourced or manually verified Islamabad hospital data | `data/hospitals.geojson`, `data/SOURCES.md`, `data/LICENSE.md` | T-005, T-026 | All 23 records verified via OpenStreetMap Nominatim ICT lookup on 2026-12-07 | Verified |
| REQ-15 | Actual test results, evidence, final report, and demo guide | `docs/testing-report.md`, `docs/demonstration.md`, external private submission pack | T-027, T-029 | Automated test outputs + 8 real screenshots + private report/slides | Verified |
| REQ-16 | Client-side static HTTP hosting (no database server) | `vercel.json`, `scripts/build-static.mjs`, `docs/deployment.md` | T-024, T-025 | Verified live at `https://islamabad-hospital-explorer.vercel.app/` (24 allowlisted files in `dist/`, auto-deploy from `main`) | Verified |
| REQ-17 | Explanation of how HTML/CSS/JS/jQuery/AJAX/JSON/GeoJSON/Leaflet connect | `docs/architecture.md`, `docs/viva-guide.md`, private final report | T-029 | Section 5 of `docs/architecture.md` + 42 practice Q&A in `docs/viva-guide.md` | Verified |
| REQ-18 | Conceptual, logical, and physical system design | `docs/architecture.md`, private final report | T-029 | Mermaid diagrams in `docs/architecture.md` | Verified |
