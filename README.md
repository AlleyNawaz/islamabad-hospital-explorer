# Islamabad Hospital Explorer

Interactive Web GIS application for exploring source-checked hospital locations across Islamabad Capital Territory (ICT), Pakistan.

- **Live Landing Page (Three.js 3D):** https://islamabad-hospital-explorer.vercel.app/
- **Live Interactive Map Explorer:** https://islamabad-hospital-explorer.vercel.app/explore/
- **GitHub Repository:** https://github.com/AlleyNawaz/islamabad-hospital-explorer

![Islamabad Hospital Explorer Architectural Atlas landing page featuring a daylight Three.js relief model of Islamabad built from SRTM 30m DEM and OpenStreetMap vectors](./docs/screenshots/00-landing-hero-desktop.png)

### Visual Gallery (Verified Application Screenshots)

| Interactive Forest Atlas Exhibit (`/`) | Mobile Architectural Hero (`390px`) |
|---|---|
| ![Deep forest Interactive Atlas Exhibit with PIMS selected](./docs/screenshots/00b-landing-atlas-desktop.png) | ![Mobile 390px Architectural Atlas landing page](./docs/screenshots/00c-landing-mobile-390px.png) |

| Explorer Desktop Overview (`/explore/`) | Explorer Details & Map Popup (`/explore/`) |
|---|---|
| ![Desktop overview with 23 hospitals](./docs/screenshots/02-loaded-markers-desktop.png) | ![Desktop details panel and map popup](./docs/screenshots/03-popup-and-details-desktop.png) |

| Dark Canvas & Basemap Switcher (`/explore/`) | Mobile Map-First Layout & Bottom Sheet (`390px`) |
|---|---|
| ![Dark mode and basemap switcher](./docs/screenshots/09-dark-mode-basemaps-desktop.png) | ![Mobile 390px map view with popup](./docs/screenshots/06-mobile-map-390px.png) |

## Project Overview

This repository implements the approved academic proposal **Islamabad Hospitals** for **CS-343 Web Technologies** (Interactive Web GIS). The public web application uses the display name **Islamabad Hospital Explorer** while retaining **Islamabad Hospitals** as the academic proposal title.

> **Educational Notice:** Educational location explorer. Information may be incomplete or outdated. Confirm details directly with the hospital. Not an emergency dispatch or medical advice service.

## Implemented Features

### Architectural Atlas 3D Landing Page (`/`)
- Daylight editorial homepage (`index.html`, `landing/`) designed around an ivory paper base (`#F4F2EB`), charcoal ink (`#171D1B`), forest primary actions (`#1C5146`), a single deep-forest exhibit section (`#122F29`), and local variable `Manrope` typography (SIL OFL 1.1)
- Real-geography Three.js 0.175 architectural scale model built from offline-prepared **SRTM 30m elevation data** (`assets/landing/islamabad-dem.json`, 406m to 1571m Margalla Hills relief at 2.8x vertical exaggeration) draped with **OpenStreetMap primary/trunk/motorway roads and Rawal Lake polygons** (`assets/landing/islamabad-vectors.json`, ODbL 1.0) and real marching-squares elevation contours
- All **23 source-checked ICT hospitals** projected directly from `/data/hospitals.geojson` onto the terrain surface using distinct shape-and-color markers (Public forest circle, Private muted blue rounded-square, Unknown graphite diamond, Copper active halo)
- Single reusable `WebGLRenderer` shared cleanly between the Hero and Interactive Atlas Exhibit (stopping rendering when hidden, offscreen, or paused), paired with keyboard-accessible hospital selection, ownership filters, `Overview` / `Top view` / `Reset view` / `Pause motion` controls, `prefers-reduced-motion` support, and seamless static WebP + SVG fallbacks when WebGL or JavaScript is unavailable

### Core Course Requirements (`/explore/`, P0)
- Semantic HTML5 dashboard layout (`explore/index.html`) and responsive CSS3 design system (`css/style.css`, Inter typography with system fallback, Light and Dark appearance) with direct **Home** navigation back to `/`
- Interactive Islamabad basemap initialized before any hospital data request (`js/map.js`), with live switcher between Clean Map (muted English-labeled Esri World Topo), standard OpenStreetMap tiles, and Dark Canvas, preserving OpenStreetMap attribution
- Explicit **Load hospitals** button bound via jQuery `.on('click', ...)` triggering asynchronous `$.ajax()` GET to `/data/hospitals.geojson` without page refresh (`js/data.js`, `js/main.js`)
- Atomic client-side and build-time GeoJSON validation (`scripts/validate-data.mjs`, `js/data.js`)
- Source-checked RFC 7946 GeoJSON dataset of **23 hospitals** inside Islamabad Capital Territory (`10 Public`, `12 Private`, `1 Unknown`) with OpenStreetMap object references (`data/hospitals.geojson`, `data/SOURCES.md`)
- Bespoke SVG medical-cross hospital pin markers (`js/icons.js`: teal shield pin = Public, blue ringed-cross pin = Private, slate diamond pin = Unknown) and safe DOM popups (`document.createElement` + `textContent`)
- Full request lifecycle handling: idle map CTA, skeleton loading state, refreshing, ready, empty, error, stale-reload warning, retry (`Try again`), and separate basemap tile warning

### Interactive GIS & Usability Enhancements (P1)
- Collapsible `348px` desktop explorer sidebar (`Collapse` / floating `Hospitals` reopen button) with pinned controls and independently scrolling hairline-separated hospital directory
- Real-time literal search with inline clear and single-row segmented category filter bar (`All`, `Public`, `Private`, `Unknown`) with live counts and AND semantics
- Slide-in **Hospital Details** panel displaying verified address, sector, WGS84 coordinates with one-click **Copy coordinates**, location precision, OpenStreetMap source ID, verified date, **Show on map**, and verified official website link
- Unified right-edge GIS control dock (`Zoom +/-`, `Fit results`, `Reset view`, `My location`, `Basemap switcher`, `Legend`, `Fullscreen`) paired with a compact bottom-left Legend + WGS84 readout and metric scale bar
- Map-first mobile experience (`320px` to `768px`, tested through `1920px`) with full-bleed map, expandable bottom sheet (`peek` / `open`), visible attribution above the sheet, and touch-friendly controls
- Compact `56px` navigation header (`Explore`, `Data Sources`, `About`, `GitHub`, Light/Dark switch) and native `<dialog>` modals with `Escape` dismissal and keyboard shortcuts

### Optional Spatial Tools (P2)
- Opt-in **Use my location** control (never requested automatically; coordinates remain strictly in memory)
- Pure Haversine straight-line distance calculation (`js/distance.js`) highlighting the nearest hospital in visible filtered results with explicit non-routing disclaimer
- Client-side **Download GeoJSON** / **Download filtered GeoJSON** export with ODbL license metadata

## Technology Stack

- **HTML5 & CSS3:** Semantic landmarks, responsive CSS Grid, custom properties, WCAG AA color contrast across `/` and `/explore/`
- **Three.js 0.175.0 (ES modules, vendored):** Interactive 3D relief scene, marching-squares contours, and instanced hospital markers on `/` only
- **JavaScript (ES6+):** Modular landing scripts (`landing/*.js`) and seven explorer IIFE modules (`js/*.js`) under `window.IslamabadHospitals`
- **jQuery 3.8.0 (full build, vendored):** DOM events and `$.ajax()` JSON loading
- **Leaflet 1.9.4 (vendored):** Interactive Web Mercator map, `L.geoJSON()`, custom SVG pin markers, popups, metric scale bar
- **GeoJSON (RFC 7946):** External WGS84 `[longitude, latitude]` hospital dataset
- **OpenStreetMap & Esri Topographic Basemaps:** Multi-style basemap switcher with visible OpenStreetMap contributor attribution (ODbL 1.0)

## Quick Start (Local HTTP Server)

No build step or database server is required to run the application locally.

**macOS / Linux:**
```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

**Windows (PowerShell or Command Prompt):**
```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/` (or `http://localhost:8000/`) in your browser.

*Troubleshooting:* Do not double-click `index.html` over `file://`; browsers restrict `file://` AJAX requests to local GeoJSON files. Always use a local HTTP server or VS Code Live Server.

## Project Structure

```text
islamabad-hospital-explorer/
  index.html                  # Architectural Atlas landing page (/)
  explore/
    index.html                # Interactive Leaflet Web GIS explorer (/explore/)
  landing/
    styles.css                # Architectural Atlas ivory & deep-forest design system
    data.js                   # Shared GeoJSON/DEM loader and single selection store
    terrain.js                # SRTM 30m plinth terrain, real contours, OSM roads & Rawal Lake
    markers.js                # Compact shape-coded 3D markers & Copper selection halo
    camera.js                 # Bounding-box camera rig (Hero, Overview, Top view, Focus)
    scene.js                  # Single reusable WebGLRenderer lifecycle & raycasting
    motion.js                 # Unified reduced-motion & Pause/Resume motion controller
    main.js                   # Progressive DOM hydration, accessible list & scene wiring
  css/style.css               # Responsive cartographic dashboard styles for /explore/
  js/
    config.js                 # Map defaults, multi-basemap catalog, ICT bounds, UI copy
    icons.js                  # Zero-dependency inline SVG icon and medical pin factory
    data.js                   # jQuery $.ajax(), atomic validation, filters, GeoJSON export
    distance.js               # Pure Haversine straight-line distance helpers
    map.js                    # Leaflet map, basemap switcher, SVG markers, safe popups
    ui.js                     # Safe DOM rendering for sidebar, skeletons, directory, details
    main.js                   # Application controller, state machine, theme, and bindings
  data/
    hospitals.geojson         # 23 source-checked ICT hospital Point features (RFC 7946)
    metadata.json             # Dataset version, counts, scope, license, and caveats
    SOURCES.md                # Source ledger and per-record verification register
    LICENSE.md                # ODbL 1.0 spatial dataset license notice
  assets/
    fonts/                    # Local Manrope variable WOFF2 + SIL OFL 1.1 license
    icons/favicon.svg         # Minimal geometric favicon
    landing/                  # Offline SRTM DEM, OSM vectors, WebP posters & explorer preview
    vendor/three/             # Pinned Three.js 0.175.0 ES modules + MIT license (/ only)
    vendor/jquery/            # Pinned full jQuery 3.8.0 + MIT license
    vendor/leaflet/           # Pinned Leaflet 1.9.4 JS, CSS, images + BSD-2-Clause license
  scripts/
    prepare-terrain.mjs       # Reproducible offline SRTM 30m DEM & OSM vector preprocessor
    validate-data.mjs         # Build-time GeoJSON & metadata validator
    build-static.mjs          # Allowlisted static dist/ builder for Vercel
  tests/
    fixtures/                 # Isolated synthetic fixtures for failure/XSS tests
    unit/                     # Node unit tests for validation, filtering, export, Haversine
    e2e/                      # Playwright real-browser acceptance test suites
  docs/
    architecture.md           # Conceptual, logical, physical, and four-layer diagrams
    data-dictionary.md        # GeoJSON field schema, CRS, and validation policy
    testing-report.md         # Full T-001 through T-030 verification matrix
    deployment.md             # Local HTTP, static dist/, and Vercel deployment guide
    demonstration.md          # Classroom live demo walkthrough and offline contingency
    viva-guide.md             # 42 practice viva questions and code walkthrough
    TRACEABILITY.md           # REQ-01 to REQ-18 traceability matrix
    PROGRESS.md               # Milestone log and resume guide
    DECISIONS.md              # Engineering and antislop design decisions
    BLOCKERS.md               # Recorded environment notes and blockers
    screenshots/              # Real verified desktop and mobile screenshots
  THIRD_PARTY_NOTICES.md      # Runtime library and OSM attribution notices
  vercel.json                 # Static Vercel build configuration
```

## Validation, Testing, and Static Build Commands

Development-only Node tooling is optional for running the app, and required only for automated QA and the allowlisted Vercel build:

```bash
npm run validate      # Validate data/hospitals.geojson and data/metadata.json
npm run test:unit     # Run 14 Node unit tests (validation, filters, export, Haversine)
npm run test:e2e      # Run 20 Playwright real-browser E2E acceptance tests (/ and /explore/)
npm run build         # Build allowlisted static release into dist/
```

## Data Sources, Attribution, and Limitations

- **Map & Spatial Data:** &copy; [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL 1.0). See [`data/SOURCES.md`](./data/SOURCES.md) and [`data/LICENSE.md`](./data/LICENSE.md).
- **3D Terrain Elevation:** Derived from AWS/Mapzen Open Terrain Tiles (SRTM 30m DEM, public domain) and simplified OpenStreetMap road and Rawal Lake vectors (`scripts/prepare-terrain.mjs`). See [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
- **Coverage:** 23 source-checked hospital campuses within Islamabad Capital Territory (verified `2026-12-07`). Rawalpindi facilities, standalone labs, clinics, and pharmacies are excluded.
- **Limitations:** Curated educational sample (not exhaustive); campus centroids are approximate representative coordinates rather than specific emergency entrances; OpenStreetMap tiles require internet access; provides no live bed counts, medical advice, booking, or road routing.

## Documentation Links

- [System Architecture](./docs/architecture.md)
- [Data Dictionary](./docs/data-dictionary.md)
- [Requirements Traceability Matrix](./docs/TRACEABILITY.md)
- [Testing & QA Report](./docs/testing-report.md)
- [Deployment Guide](./docs/deployment.md)
- [Classroom Demonstration Guide](./docs/demonstration.md)
- [Viva Preparation Guide](./docs/viva-guide.md)
