# Requirements Traceability Matrix

Maps every non-negotiable course requirement (`REQ-01` through `REQ-18`) from the approved academic proposal (`Islamabad Hospitals`) to implementation files, test IDs, evidence, and verified status.

| Requirement | Summary | Implementation Files / Functions | Verification Test IDs | Evidence | Status |
|---|---|---|---|---|---|
| REQ-01 | Semantic HTML5 webpage with map container | `index.html` | T-001, T-019 | Pending Phase B/G | Planned |
| REQ-02 | Separate CSS3 responsive dashboard stylesheets | `css/style.css` | T-018, T-019 | Pending Phase B/G | Planned |
| REQ-03 | Readable modular JavaScript application logic | `js/config.js`, `js/data.js`, `js/map.js`, `js/ui.js`, `js/main.js` | T-001 to T-030 | Pending Phase B-G | Planned |
| REQ-04 | Full jQuery (including AJAX) for real DOM events | `assets/vendor/jquery/`, `js/main.js`, `js/ui.js` | T-003, T-015, T-016 | Pending Phase B/D | Planned |
| REQ-05 | Main request uses `$.ajax()` to `data/hospitals.geojson` | `js/data.js` (`requestHospitals`) | T-004, T-009 to T-014, T-030 | Pending Phase D/G | Planned |
| REQ-06 | Real external GeoJSON file with hospital Point features | `data/hospitals.geojson` | T-005, T-026 | Pending Phase C | Planned |
| REQ-07 | Leaflet.js interactive map, markers, popups, updates | `assets/vendor/leaflet/`, `js/map.js` | T-002, T-006, T-007, T-008, T-012 | Pending Phase B/D | Planned |
| REQ-08 | OpenStreetMap basemap with visible attribution | `js/map.js`, `css/style.css` | T-002, T-018, T-020 | Pending Phase B/G | Planned |
| REQ-09 | Map initializes on Islamabad before hospital data request | `js/map.js` (`initMap`), `js/main.js` (`initApp`) | T-001, T-002 | Pending Phase B/G | Planned |
| REQ-10 | Explicit `Load hospitals` button triggers AJAX without page refresh | `index.html`, `js/main.js` (`loadHospitals`) | T-003, T-004, T-008 | Pending Phase D/G | Planned |
| REQ-11 | Meaningful marker popups (name, type, address, location) | `js/map.js` (`buildPopupContent`) | T-007, T-021 | Pending Phase D/G | Planned |
| REQ-12 | Failed request handling with visible error and working retry | `js/main.js`, `js/ui.js` | T-009, T-010, T-011, T-013, T-030 | Pending Phase D/G | Planned |
| REQ-13 | Separate HTML, CSS, JS, and GeoJSON files documented | Repo layout, `README.md`, `docs/architecture.md` | T-025 | Pending Phase H | Planned |
| REQ-14 | Publicly sourced or manually verified Islamabad hospital data | `data/hospitals.geojson`, `data/SOURCES.md`, `data/metadata.json` | T-005, T-026 | Pending Phase C | Planned |
| REQ-15 | Actual test results, evidence, final report, and demo guide | `docs/testing-report.md`, `docs/demonstration.md`, private submission pack | T-027, T-029 | Pending Phase G/H | Planned |
| REQ-16 | Client-side static HTTP hosting (no database server) | `vercel.json`, `scripts/build-static.mjs` | T-024, T-025 | Pending Phase I | Planned |
| REQ-17 | Explanation of how HTML/CSS/JS/jQuery/AJAX/JSON/GeoJSON/Leaflet connect | `docs/architecture.md`, `docs/viva-guide.md`, private report | T-029 | Pending Phase H | Planned |
| REQ-18 | Conceptual, logical, and physical system design | `docs/architecture.md`, private report | T-029 | Pending Phase H | Planned |
