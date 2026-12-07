# System Architecture: Islamabad Hospital Explorer

This document describes the conceptual, logical, physical, and four-layer architecture of **Islamabad Hospital Explorer** (implementing the CS-343 Web Technologies proposal **Islamabad Hospitals**).

## 1. Four-Layer Web GIS Architecture

The application keeps a clean client-side static architecture with no database server or backend framework required:

1. **Presentation Layer (`index.html`, `css/style.css`):** Semantic HTML5 landmarks (`header`, `nav`, `main`, `aside`, `section`, native `<dialog>`), full-viewport responsive CSS3 grid layout, accessible labels, WCAG AA contrast tokens, and a mobile Map/List tab switcher.
2. **Application Controller & UI Layer (`js/main.js`, `js/ui.js`, `js/config.js`):** jQuery DOM-ready initialization (`$(function () { ... })`), one-time event bindings, explicit finite state machine (`idle`, `loading`, `refreshing`, `ready`, `empty`, `error`, `stale`), request generation guards, safe `.text()` DOM updates, and dialog focus restoration.
3. **Data & Spatial Processing Layer (`js/data.js`, `js/distance.js`, `data/hospitals.geojson`, `data/metadata.json`):** External RFC 7946 GeoJSON dataset fetched via jQuery `$.ajax()`, atomic browser schema and coordinate validator, HTTPS URL sanitizer, literal search and category filter engine, pure Haversine straight-line distance utility, and filtered GeoJSON exporter.
4. **Mapping & Basemap Layer (`js/map.js`, Leaflet 1.9.4, OpenStreetMap tiles):** Single Leaflet map instance centered on Islamabad, OpenStreetMap tile layer with separate tile-error handling, metric scale bar, shape-and-color-coded hospital markers via `L.geoJSON()`, safe DOM popup construction, isolated user-location layer, and bounds/reset controls.

## 2. Conceptual Architecture (User and Data Flow)

```mermaid
flowchart LR
    User["User (Browser)"] -->|"1. Opens page"| App["HTML5 + CSS3 + Leaflet Map"]
    App -->|"2. Loads Islamabad basemap"| OSM["OpenStreetMap Tile Service"]
    User -->|"3. Clicks Load hospitals"| JQ["jQuery Click Handler & $.ajax()"]
    JQ -->|"4. HTTP GET (no page reload)"| GeoJSON["External data/hospitals.geojson"]
    GeoJSON -->|"5. JSON Response"| Val["Atomic GeoJSON Validator (js/data.js)"]
    Val -->|"6a. Valid"| Render["Leaflet L.geoJSON() + Directory UI"]
    Val -->|"6b. Invalid / HTTP Error"| Error["Visible Error / Stale Warning + Retry"]
```

## 3. Logical Component Architecture

```mermaid
flowchart TD
    Config["js/config.js (Constants, Bounds, UI Copy)"]
    Main["js/main.js (State Machine & jQuery Event Controller)"]
    Data["js/data.js ($.ajax, Validation, Filtering, Export)"]
    Distance["js/distance.js (Pure Haversine Straight-Line Distance)"]
    Map["js/map.js (Leaflet Map, Markers, Popups, User Layer)"]
    UI["js/ui.js (Status, Filters, Directory, Detail Panel)"]

    Main --> Config
    Main --> Data
    Main --> Distance
    Main --> Map
    Main --> UI
    Data --> Config
    Map --> Config
    Map --> Data
    UI --> Config
    UI --> Data
    Map -. "onMarkerSelect / onTileStatusChange callbacks" .-> Main
```

There are no circular dependencies between `js/map.js` and `js/ui.js`: `js/map.js` notifies `js/main.js` through explicit callbacks (`onMarkerSelect`, `onTileStatusChange`, `onPointerMove`), and `js/main.js` coordinates updates across both layers from a single source of truth (`state`).

## 4. Physical Architecture (Files and Static Hosting)

```mermaid
flowchart LR
    subgraph StaticHost["Static HTTP Host (Vercel dist/ or python3 http.server)"]
        HTML["index.html"]
        CSS["css/style.css"]
        JS["js/*.js (6 modules)"]
        Vendor["assets/vendor/ (jQuery 3.8.0 + Leaflet 1.9.4)"]
        DataFiles["data/hospitals.geojson + metadata.json"]
    end

    subgraph Browser["Client Browser (Desktop or Mobile)"]
        DOM["HTML5 DOM + jQuery Engine"]
        Leaflet["Leaflet Web Mercator Map Engine"]
    end

    subgraph External["Public Tile Service"]
        Tiles["https://tile.openstreetmap.org/{z}/{x}/{y}.png"]
    end

    StaticHost -->|"HTTPS / Local HTTP GET"| Browser
    Leaflet -->|"Tile PNG requests"| Tiles
```

## 5. How the Mandatory Technologies Work Together (REQ-17)

- **HTML5 (`index.html`)** provides the semantic containers (`#hospital-map`, `#load-hospitals-btn`, `#directory-body`, `<dialog>`) and loads stylesheets and deferred scripts in dependency order.
- **CSS3 (`css/style.css`)** styles the split-pane GIS workspace, responsive mobile tabs, WCAG AA palette, shape-differentiated markers, and reduced-motion rules.
- **JavaScript (`js/*.js`)** structures the application into clean IIFE modules under `window.IslamabadHospitals`, handling validation, state transitions, filtering, distance math, and DOM construction.
- **jQuery 3.8.0 (full build)** binds DOM events (`$('#load-hospitals-btn').on('click', ...)`, search inputs, delegated directory clicks), updates UI state safely with `.text()` and `.prop()`, and executes the asynchronous `$.ajax()` request.
- **AJAX (`$.ajax()`)** is the asynchronous HTTP request technique (not a programming language, and it uses JSON here rather than XML) that fetches `./data/hospitals.geojson` in the background without refreshing the page.
- **JSON & GeoJSON (RFC 7946)** provide the standardized data interchange format (`FeatureCollection` of `Point` features with `[longitude, latitude]` WGS84 coordinates and typed hospital `properties`).
- **Leaflet.js 1.9.4 & OpenStreetMap** project WGS84 coordinates onto a Web Mercator (EPSG:3857) slippy map, display OSM background tiles with attribution, plot hospital markers via `L.geoJSON()`, and render safe DOM popups on interaction.
