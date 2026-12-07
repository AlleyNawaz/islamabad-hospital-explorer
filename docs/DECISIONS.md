# Engineering and Design Decisions

This log records key technical, geographic, UI/UX, and quality decisions along with the rationale for each choice.

## DEC-01: Plain Static Web GIS Stack (No Frontend Framework)
- **Decision:** Build using semantic HTML5, CSS3, modular vanilla JavaScript (IIFE namespace `window.IslamabadHospitals`), full jQuery, and Leaflet.js.
- **Reason:** Directly satisfies CS-343 Web Technologies course requirements (REQ-01 through REQ-18), keeps the codebase readable for undergraduate viva defense, and deploys cleanly as static files on Vercel with zero runtime server dependencies.

## DEC-02: Local Vendoring of Pinned jQuery and Leaflet Assets
- **Decision:** Vendor pinned stable browser builds of full jQuery and Leaflet (including Leaflet CSS and marker images, plus license texts) under `assets/vendor/`.
- **Reason:** Ensures reliable classroom and local demonstrations even on restricted campus Wi-Fi, avoids CDN integrity/outage surprises for scripts, and preserves full jQuery `$.ajax()` functionality (never the slim build).

## DEC-03: Explicit Click-to-Load Workflow Preserved
- **Decision:** Initialize the Islamabad OpenStreetMap view on page load, display a neutral idle state with a prominent `Load hospitals` button, and trigger `$.ajax()` for `./data/hospitals.geojson` only after user click.
- **Reason:** Matches REQ-09 and REQ-10 of the approved academic proposal so evaluators can inspect the DevTools Network tab before and after clicking `Load hospitals` without page refresh.

## DEC-04: Antislop Design Read and Redesigned Geospatial UI System
- **Design Read:** Reading this as a production-grade Web GIS healthcare location product for Islamabad residents, students, and GIS faculty, in a restrained Mapbox/CARTO/Linear-inspired cartographic utility style (with original Islamabad Hospital Explorer identity), dial `ENERGY 1 / RHYTHM 2 / MOTION 1`.
- **Palette (R-29, R-25):** Dark slate navigation `#0F172A`, primary teal `#0D9488` (graphical accents, brand emblem, Public markers) paired with `#0F766E` / `#115E59` for white-text buttons and links (`>= 5.1:1` WCAG AA), Private royal-blue `#1D4ED8`, Unknown slate `#475569`, primary ink `#0F172A`, secondary text `#64748B` (`4.76:1` on white), background `#F8FAFC`, surface `#FFFFFF`, borders `#E2E8F0`, plus full `html[data-theme="dark"]` tokens (`#020617` / `#0F172A` / `#0B1120`).
- **Typography (R-06):** `Inter` loaded non-blockingly (`display=swap`) with native system sans-serif fallback and `font-variant-numeric: tabular-nums` + monospace coordinates.
- **Layout and Rhythm (R-05, R-03):** Compact `56px` navigation header (`Explore`, `Data Sources`, `About`, `GitHub`, Light/Dark toggle), collapsible `348px` desktop sidebar with pinned controls and independently scrolling hairline-separated list + slide-in Hospital Details panel, unified right-edge vertical GIS control dock, and map-first mobile layout with expandable bottom sheet across `320px` through `1920px`.
- **Category Encoding & Iconography (R-04, R-23, R-39):** Per explicit user redesign brief, added a minimal healthcare+location SVG emblem (`assets/icons/favicon.svg` and header mark), a zero-dependency inline SVG stroke icon set (`js/icons.js`), and bespoke architectural SVG medical-cross hospital pins combining color + silhouette + symbol (Public = teal shield pin with medical cross, Private = blue teardrop pin with ringed cross, Unknown = slate diamond pin with `?`).
- **Keyless Multi-Basemap Strategy:** Default Clean Map uses keyless Esri World Topographic tiles (clean English street and sector labels over Margalla Hills terrain) alongside standard OpenStreetMap (`tile.openstreetmap.org`) and a low-glare Dark Canvas mode, preserving OpenStreetMap attribution at all breakpoints. (CARTO basemaps were rejected during visual review after returning `API KEY REQUIRED` watermark tiles.)
- **Copy Discipline (R-02, R-15, R-16):** Specific product actions (`Load hospitals`, `Reload data`, `Show on map`, `Copy`, `Data Sources`, `About`), zero em dashes, zero marketing buzzwords, and zero invented hospital fields.

## DEC-05: Strict Atomic GeoJSON Validation and Safe DOM Rendering
- **Decision:** Validate every GeoJSON response atomically (RFC 7946 `FeatureCollection`, `Point` geometry, finite `[longitude, latitude]` coordinates within Islamabad sanity bounds, unique nonempty `hospital_id`, nonempty `hospital_name`, strict category enum `Public | Private | Unknown`) before mutating map layers. Construct all popups and list items via DOM APIs / jQuery `.text()` rather than HTML interpolation.
- **Reason:** Prevents partial corrupt renders, protects against XSS from untrusted dataset fields, and keeps previously valid markers visible with a clear stale-data warning if a subsequent reload fails (T-030).

## DEC-06: Geographic Scope and Open-Data Provenance
- **Decision:** Operational geographic extent is Islamabad Capital Territory (ICT), Pakistan. Exclude Rawalpindi facilities (e.g., Benazir Bhutto Hospital, CMH Rawalpindi, Holy Family Hospital) and non-hospital clinics/pharmacies/labs.
- **Reason:** Keeps the dataset faithful to the proposal title (`Islamabad Hospitals`), avoids cross-boundary scope creep, and ensures every record carries verifiable OpenStreetMap object IDs and/or official institutional citations under documented ODbL/open attribution rules.

## DEC-07: Allowlisted Static Build for Vercel
- **Decision:** Use a dependency-free Node script `scripts/build-static.mjs` configured in `vercel.json` (`framework: null`, `outputDirectory: "dist"`) that validates `data/hospitals.geojson`, copies only runtime web assets into `dist/`, and explicitly rejects private files, prompts, tests, or secrets.
- **Reason:** Guarantees clean production releases without framework migration, preserves true HTTP 404 status for missing files (no SPA rewrite fallback), and prevents accidental publication of development or private academic artifacts.
