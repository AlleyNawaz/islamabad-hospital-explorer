# Islamabad Hospital Explorer

Interactive Web GIS application for exploring source-checked hospital locations across Islamabad Capital Territory (ICT), Pakistan.

- **Live Production Website (Vercel):** https://islamabad-hospital-explorer.vercel.app/
- **GitHub Repository:** https://github.com/AlleyNawaz/islamabad-hospital-explorer

![Islamabad Hospital Explorer desktop view showing PIMS popup and synchronized directory](./docs/screenshots/03-popup-and-details-desktop.png)

## Project Overview

This repository implements the approved academic proposal **Islamabad Hospitals** for **CS-343 Web Technologies** (Interactive Web GIS). The public web application uses the display name **Islamabad Hospital Explorer** while retaining **Islamabad Hospitals** as the academic proposal title.

> **Educational Notice:** Educational location explorer. Information may be incomplete or outdated. Confirm details directly with the hospital. Not an emergency dispatch or medical advice service.

## Implemented Features

### Core Course Requirements (P0)
- Semantic HTML5 dashboard layout (`index.html`) and responsive CSS3 styling (`css/style.css`)
- OpenStreetMap basemap initialized on Islamabad before any hospital data request (`js/map.js`)
- Explicit **Load hospitals** button bound via jQuery `.on('click', ...)` triggering asynchronous `$.ajax()` GET to `./data/hospitals.geojson` without page refresh (`js/data.js`, `js/main.js`)
- Atomic client-side and build-time GeoJSON validation (`scripts/validate-data.mjs`, `js/data.js`)
- Source-checked RFC 7946 GeoJSON dataset of **23 hospitals** inside Islamabad Capital Territory (`10 Public`, `12 Private`, `1 Unknown`) with OpenStreetMap object references (`data/hospitals.geojson`, `data/SOURCES.md`)
- Shape-and-color-coded Leaflet markers (`P` teal square = Public, `V` blue circle = Private, `?` slate diamond = Unknown) and safe DOM popups (`document.createElement` + `textContent`)
- Full request lifecycle handling: idle, loading, refreshing, ready, empty, error, stale-reload warning, retry (`Try again`), and separate basemap tile warning

### Interactive GIS & Usability Enhancements (P1)
- Real-time literal search across hospital names, aliases, sectors, and addresses
- Ownership category filters (`All`, `Public`, `Private`, `Unknown`) with live counts and AND semantics
- Synchronized hospital directory and keyboard-accessible detail summary panel
- Floating GIS map toolbar (`Fit results`, `Reset view`, collapsible `Legend`, WGS84 pointer readout, metric scale bar)
- Responsive mobile layout (`320px` to `1440px`) with `Map view` / `Hospital list` tab switcher and 44px touch targets
- Accessible native `<dialog>` modals for **Data sources** and **Usage guide** (`Escape` dismissal and focus restoration)

### Optional Spatial Tools (P2)
- Opt-in **Use my location** control (never requested automatically; coordinates remain strictly in memory)
- Pure Haversine straight-line distance calculation (`js/distance.js`) highlighting the nearest hospital in visible filtered results with explicit non-routing disclaimer
- Client-side **Download GeoJSON** / **Download filtered GeoJSON** export with ODbL license metadata

## Technology Stack

- **HTML5 & CSS3:** Semantic structure, responsive CSS Grid, WCAG AA color contrast
- **JavaScript (ES6+):** Six modular IIFE files under `window.IslamabadHospitals`
- **jQuery 3.8.0 (full build, vendored):** DOM events and `$.ajax()` JSON loading
- **Leaflet 1.9.4 (vendored):** Interactive Web Mercator map, `L.geoJSON()`, markers, popups, scale bar
- **GeoJSON (RFC 7946):** External WGS84 `[longitude, latitude]` hospital dataset
- **OpenStreetMap:** Live basemap tiles with visible contributor attribution (ODbL 1.0)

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
  index.html                  # Semantic HTML5 application shell
  css/style.css               # Responsive cartographic dashboard styles
  js/
    config.js                 # Map defaults, ICT bounds, and UI copy constants
    data.js                   # jQuery $.ajax(), atomic validation, filters, GeoJSON export
    distance.js               # Pure Haversine straight-line distance helpers
    map.js                    # Leaflet map, OSM basemap, markers, safe popups, user layer
    ui.js                     # Safe DOM rendering for status, filters, directory, and details
    main.js                   # Application controller, state machine, and jQuery bindings
  data/
    hospitals.geojson         # 23 source-checked ICT hospital Point features (RFC 7946)
    metadata.json             # Dataset version, counts, scope, license, and caveats
    SOURCES.md                # Source ledger and per-record verification register
    LICENSE.md                # ODbL 1.0 spatial dataset license notice
  assets/
    icons/favicon.svg         # Minimal geometric favicon
    vendor/jquery/            # Pinned full jQuery 3.8.0 + MIT license
    vendor/leaflet/           # Pinned Leaflet 1.9.4 JS, CSS, images + BSD-2-Clause license
  scripts/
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
npm run test:e2e      # Run 13 Playwright real-browser E2E acceptance tests
npm run build         # Build allowlisted static release into dist/
```

## Data Sources, Attribution, and Limitations

- **Map & Spatial Data:** &copy; [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL 1.0). See [`data/SOURCES.md`](./data/SOURCES.md) and [`data/LICENSE.md`](./data/LICENSE.md).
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
