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

## Basemap and Geographic Data Attribution

### OpenStreetMap Tiles and Contributors
- **Basemap Tile Service:** `https://tile.openstreetmap.org/{z}/{x}/{y}.png`
- **Attribution:** `Map data &copy; OpenStreetMap contributors` (https://www.openstreetmap.org/copyright)
- **Data License:** Open Database License (ODbL 1.0)
- **Usage Note:** Tiles are loaded directly from OpenStreetMap in the user's browser in accordance with the OpenStreetMap Tile Usage Policy (https://operations.osmfoundation.org/policies/tiles/). No tiles are prefetched, bulk-downloaded, or redistributed in this repository.
- **Hospital Dataset Attribution:** See `data/SOURCES.md` and `data/LICENSE.md` for per-record provenance and licensing details.
