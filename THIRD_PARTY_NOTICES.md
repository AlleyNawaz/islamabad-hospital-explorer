# Third-Party Notices and Licenses

This application vendors pinned browser distribution builds of its runtime libraries under `assets/vendor/` so the site works reliably on static hosting and local classroom servers without external script CDNs.

## Runtime Libraries

### jQuery 3.8.0 (Full Build)
- **Location:** `assets/vendor/jquery/jquery-3.8.0.min.js`
- **License:** MIT License (`assets/vendor/jquery/LICENSE.txt`)
- **Upstream:** https://jquery.com/ (npm package `jquery@3.8.0`)
- **Purpose:** DOM event binding, accessible state manipulation, and asynchronous `$.ajax()` GeoJSON loading.

### Leaflet 1.9.4
- **Location:** `assets/vendor/leaflet/leaflet.js`, `assets/vendor/leaflet/leaflet.css`, `assets/vendor/leaflet/images/`
- **License:** BSD 2-Clause License (`assets/vendor/leaflet/LICENSE`)
- **Upstream:** https://leafletjs.com/ (npm package `leaflet@1.9.4`)
- **Purpose:** Interactive Web GIS slippy map, GeoJSON vector layer rendering, hospital markers, popups, scale bar, and bounds controls.

### Three.js 0.175.0
- **Location:** `assets/vendor/three/three.module.min.js`, `assets/vendor/three/three.core.min.js`
- **License:** MIT License (`assets/vendor/three/LICENSE`)
- **Upstream:** https://threejs.org/ (npm package `three@0.175.0`)
- **Purpose:** Interactive 3D architectural relief model and hospital markers on the landing page (`/`). Loaded only on the landing page; not loaded on `/explore/`.

### Manrope Variable Font (Latin WOFF2)
- **Location:** `assets/fonts/manrope-latin-var.woff2`
- **License:** SIL Open Font License 1.1 (`assets/fonts/OFL-Manrope.txt`)
- **Upstream:** https://github.com/sharanda/manrope (Google Fonts v23 Latin variable subset)
- **Purpose:** Primary sans-serif typography on the landing page (`/`).

## Basemap, Terrain, and Geographic Data Attribution

### Elevation Terrain Data (AWS Open Data / Mapzen Terrain Tiles)
- **Offline Prepared Grid:** `assets/landing/islamabad-dem.json` (generated reproducibly via `scripts/prepare-terrain.mjs`)
- **Upstream Source:** AWS Open Data Registry / Mapzen Terrarium Elevation Tiles (`https://registry.opendata.aws/terrain-tiles/`, SRTM 30m source for Islamabad region, accessed 2026-12-12)
- **License:** Public domain SRTM data / Mapzen Terrain Tiles open attribution (https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
- **Usage Note:** Resampled to a 129 x 129 elevation grid covering 72.92 E to 73.24 E, 33.51 N to 33.80 N with documented vertical relief exaggeration for the 3D architectural scale model.

### OpenStreetMap Tiles, Vectors, and Contributors
- **Basemap Tile Service:** `https://tile.openstreetmap.org/{z}/{x}/{y}.png`
- **Offline Derived Vectors:** `assets/landing/islamabad-vectors.json` (simplified motorway/trunk/primary road lines and Rawal Lake water outline prepared via OpenStreetMap Overpass API, accessed 2026-12-12)
- **Attribution:** `Map data &copy; OpenStreetMap contributors` (https://www.openstreetmap.org/copyright)
- **Data License:** Open Database License (ODbL 1.0)
- **Usage Note:** Tiles are loaded directly from OpenStreetMap in the user's browser in accordance with the OpenStreetMap Tile Usage Policy (https://operations.osmfoundation.org/policies/tiles/). No tiles are prefetched, bulk-downloaded, or redistributed in this repository.
- **Hospital Dataset Attribution:** See `data/SOURCES.md` and `data/LICENSE.md` for per-record provenance and licensing details.
