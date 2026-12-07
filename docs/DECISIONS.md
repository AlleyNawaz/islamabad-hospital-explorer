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

## DEC-04: Antislop Design Read and Visual System
- **Design Read:** Reading this as an interactive Web GIS healthcare location dashboard for Islamabad residents, students, and GIS faculty, in a calm cartographic utility style, dial `ENERGY 1 / RHYTHM 2 / MOTION 1`.
- **Palette (R-29, R-25):** Deep teal `#123A36` (header/primary authority), primary teal `#087F70` (primary interactive actions and Public hospital category; darkened to `#06675B` where needed for >= 4.5:1 text contrast on white), category blue `#1B5E9A` (Private hospital markers and badges), neutral slate `#475569` (Unknown category), dark slate `#172B35` (primary body ink), crisp white `#FFFFFF` panels on `#F4F7F7` canvas with `#DCE5E5` structural borders.
- **Typography (R-06):** Native system sans-serif stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`) for instant zero-layout-shift rendering and crisp small-size map readability, with `font-variant-numeric: tabular-nums` on counts, coordinates, and distances.
- **Layout and Rhythm (R-05, R-03):** Compact single-row header (no decorative hero banner), 350px sidebar paired with dominant map canvas on desktop, collapsible or tabbed Map/List switch on mobile with minimum 44px touch targets and visible attribution at all breakpoints.
- **Category Encoding (R-39, Accessibility):** Markers combine color AND distinct geometric shapes/letters (Public = teal square badge `P`, Private = blue circle badge `V`, Unknown = slate diamond badge `?`) so ownership categories never depend on color alone.
- **No Unrequested Brand Assets (R-23):** Clean typographic brand title `Islamabad Hospital Explorer` with subtitle `Interactive Healthcare Location Map`, avoiding invented logos or stock imagery.
- **Copy Discipline (R-02, R-15, R-16):** Specific product actions (`Load hospitals`, `Reload data`, `Data sources`, `Usage guide`), zero em dashes, zero marketing buzzwords, and zero invented statistics.

## DEC-05: Strict Atomic GeoJSON Validation and Safe DOM Rendering
- **Decision:** Validate every GeoJSON response atomically (RFC 7946 `FeatureCollection`, `Point` geometry, finite `[longitude, latitude]` coordinates within Islamabad sanity bounds, unique nonempty `hospital_id`, nonempty `hospital_name`, strict category enum `Public | Private | Unknown`) before mutating map layers. Construct all popups and list items via DOM APIs / jQuery `.text()` rather than HTML interpolation.
- **Reason:** Prevents partial corrupt renders, protects against XSS from untrusted dataset fields, and keeps previously valid markers visible with a clear stale-data warning if a subsequent reload fails (T-030).

## DEC-06: Geographic Scope and Open-Data Provenance
- **Decision:** Operational geographic extent is Islamabad Capital Territory (ICT), Pakistan. Exclude Rawalpindi facilities (e.g., Benazir Bhutto Hospital, CMH Rawalpindi, Holy Family Hospital) and non-hospital clinics/pharmacies/labs.
- **Reason:** Keeps the dataset faithful to the proposal title (`Islamabad Hospitals`), avoids cross-boundary scope creep, and ensures every record carries verifiable OpenStreetMap object IDs and/or official institutional citations under documented ODbL/open attribution rules.

## DEC-07: Allowlisted Static Build for Vercel
- **Decision:** Use a dependency-free Node script `scripts/build-static.mjs` configured in `vercel.json` (`framework: null`, `outputDirectory: "dist"`) that validates `data/hospitals.geojson`, copies only runtime web assets into `dist/`, and explicitly rejects private files, prompts, tests, or secrets.
- **Reason:** Guarantees clean production releases without framework migration, preserves true HTTP 404 status for missing files (no SPA rewrite fallback), and prevents accidental publication of development or private academic artifacts.
