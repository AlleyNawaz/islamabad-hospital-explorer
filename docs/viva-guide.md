# Viva Preparation Guide (Practice Questions)

*Note: These questions are student practice prompts prepared for CS-343 Web Technologies oral defense. They are not official instructor exam questions.*

## How to Explain the Code Without Memorizing It

Instead of memorizing line numbers, trace ONE user action from start to finish through the six JavaScript files:

1. **Startup (`js/main.js` -> `js/map.js`):** When the DOM finishes loading, jQuery runs `$(function () { initApp(); })`. `initApp()` binds button listeners and calls `App.Map.initMap('hospital-map')`, which creates ONE Leaflet map centered on Islamabad (`App.Config.MAP_CENTER`) and adds OpenStreetMap tiles. No hospital data is requested yet.
2. **Button Click (`js/main.js` -> `js/data.js`):** When the user clicks `#load-hospitals-btn`, jQuery's `.on('click', ...)` calls `loadHospitals()`. It guards against overlapping requests, sets state to `loading`, and calls `App.Data.requestHospitals()`, which executes `$.ajax({ url: './data/hospitals.geojson', method: 'GET', dataType: 'json', timeout: 15000 })`.
3. **Atomic Validation (`js/data.js`):** Inside `.done(rawPayload)`, `validateHospitalCollection(rawPayload)` checks that the payload is a GeoJSON `FeatureCollection` of `Point` features with finite `[longitude, latitude]` coordinates inside Islamabad bounds, unique `hospital_id` values, valid categories (`Public`, `Private`, `Unknown`), and safe `https://` website URLs. If any feature is broken, it throws before touching the map.
4. **Rendering (`js/main.js` -> `js/ui.js` & `js/map.js`):** Valid features are saved in `state.allFeatures`. `applyFilters()` computes `state.visibleFeatures` and passes the exact same array to `App.UI.renderDirectory(state)` (safe `.text()` list items) and `App.Map.renderHospitals(state.visibleFeatures)` (`L.geoJSON()` with shape-coded icons and `document.createElement` + `textContent` popups).
5. **Interaction & Sync:** Clicking a directory button calls `selectHospital(id, 'directory')`, which calls `App.Map.focusHospital(id)` to pan and open the popup. Clicking a map marker invokes the `onMarkerSelect(id)` callback in `js/main.js`, which highlights the directory item without creating an infinite loop.

---

## 42 Practice Viva Questions and Concise Answers

### HTML5, CSS3, and Responsive Design

1. **Why use semantic HTML5 elements (`header`, `nav`, `main`, `aside`, `section`, `dialog`) instead of plain `<div>` tags?**
   Semantic landmarks give screen readers, keyboard users, and developers clear page structure (`index.html`), improve accessibility, and allow native `<dialog>` modal Escape-key dismissal without extra libraries.

2. **How does the layout adapt from desktop to mobile?**
   In `css/style.css`, desktop (`> 768px`) uses a two-column CSS Grid (`350px` scrollable sidebar + full-height map) with locked viewport height so the map stays visible while browsing. On mobile (`<= 768px`), the grid stacks to one column and enables the `Map view` / `Hospital list` tab bar with minimum 44px touch targets.

3. **Why did you use `min-height: 100vh` followed by `min-height: 100dvh`?**
   `100dvh` accounts for dynamic mobile browser toolbars, while placing `100vh` first provides a safe fallback for older browsers.

4. **How do you prevent color from being the only indicator of hospital category?**
   Each category combines color, geometric shape, and a letter glyph (`js/map.js`, `css/style.css`): Public is a teal square (`P`), Private is a blue circle (`V`), and Unknown is a slate diamond (`?`), documented in the Map Legend.

5. **How does the application respect `prefers-reduced-motion`?**
   `css/style.css` disables CSS transitions inside `@media (prefers-reduced-motion: reduce)`, and `js/map.js` (`prefersReducedMotion()`) passes `animate: false` to Leaflet's `setView()` and `fitBounds()`.

6. **How is keyboard accessibility supported for users who cannot drag the map?**
   Every action uses native `<button>` or `<a href>` elements with visible `:focus-visible` outlines, a skip link jumps straight to `#main-workspace`, the hospital directory lets keyboard users select any hospital with `Tab` and `Enter`, and `#selected-detail-panel` shows full hospital metadata outside the map canvas.

### JavaScript Architecture and State Management

7. **Why organize JavaScript into six files under `window.IslamabadHospitals` instead of one file?**
   Separating `config.js`, `data.js`, `distance.js`, `map.js`, `ui.js`, and `main.js` keeps each responsibility clear, avoids polluting global variables via IIFEs, and lets pure functions (`js/data.js`, `js/distance.js`) run directly in Node unit tests.

8. **Why use plain HTML/CSS/JS/jQuery/Leaflet instead of React or Next.js?**
   The CS-343 proposal specifically requires HTML5, CSS3, JavaScript, jQuery AJAX, GeoJSON, and Leaflet. Keeping the runtime framework-free satisfies the syllabus directly and keeps the app deployable as pure static files.

9. **What states exist in the application state machine (`js/main.js`)?**
   Seven explicit states: `idle`, `loading`, `refreshing`, `ready`, `empty`, `error`, and `stale` (when a reload fails after a prior successful load). Basemap tile status (`tileStatus`) and user location (`locationStatus`) are tracked separately so tile outages never masquerade as dataset errors.

10. **How do you prevent circular dependencies between the map and the directory?**
    `js/map.js` never imports or calls `js/ui.js`. When a user clicks a marker, `js/map.js` invokes the `onMarkerSelect` callback passed by `js/main.js`, which updates both layers centrally.

11. **What prevents stale AJAX responses or double-clicks from corrupting UI state?**
    `loadHospitals()` in `js/main.js` checks `if (state.activeRequest) return;` to block concurrent clicks and increments `state.requestGeneration`. Every `.done()`, `.fail()`, and `.always()` handler verifies `currentGeneration === state.requestGeneration` before changing state.

### jQuery and AJAX

12. **Why is the full build of jQuery 3.8.0 required instead of `jquery.slim.min.js`?**
    The slim build removes the AJAX module (`$.ajax()`). Since REQ-05 mandates `$.ajax()` for loading `data/hospitals.geojson`, only the full build (`assets/vendor/jquery/jquery-3.8.0.min.js`) works.

13. **Is AJAX a programming language? Does it require XML?**
    No. AJAX (Asynchronous JavaScript and XML) is a browser technique for sending HTTP requests in the background and updating the DOM without reloading the whole page. Despite the historical name, modern AJAX commonly transfers JSON or GeoJSON rather than XML.

14. **Walk through the `$.ajax()` call in `js/data.js`.**
    `requestHospitals()` calls `$.ajax({ url: './data/hospitals.geojson', method: 'GET', dataType: 'json', timeout: 15000 })`. It returns a jqXHR promise handled by `.done()`, `.fail()`, and `.always()` in `js/main.js`.

15. **What is the difference between a `.fail()` `parsererror` and an HTTP 404 failure?**
    HTTP 404 happens when the server cannot find the file (`xhr.status === 404`), showing the connection/server error copy. A `parsererror` happens when the server returns HTTP 200 but the body is broken JSON (tested in T-010), showing the unreadable-dataset message.

16. **Why use delegated event binding (`$('#directory-body').on('click', '.hospital-item-btn', ...)`)?**
    Directory buttons are destroyed and rebuilt whenever filters change. Binding once on the stable parent `#directory-body` avoids memory leaks and duplicate click handlers.

17. **Why does the app NOT auto-load hospitals when the page opens?**
    REQ-09 and REQ-10 of the approved proposal specify an explicit `Load hospitals` workflow so evaluators can observe the initial basemap first, open DevTools Network, click the button, and verify the live asynchronous GET request without page refresh.

18. **Why does double-clicking `index.html` (`file://`) often break AJAX?**
    Browsers treat `file://` pages as opaque origins and block cross-file XMLHttpRequest reads for security. Running `python3 -m http.server 8000 --bind 127.0.0.1` serves all files over a proper `http://127.0.0.1:8000` origin.

### JSON, GeoJSON, Coordinates, and GIS Concepts

19. **What is the difference between JSON and GeoJSON?**
    JSON is a general key-value data format. GeoJSON (RFC 7946) is a standardized geographic schema built on JSON using specific types (`FeatureCollection`, `Feature`, `Point`) with `geometry` and `properties` fields.

20. **What coordinate order does GeoJSON require, and what happens if you reverse it?**
    RFC 7946 requires `[longitude, latitude]` (for example, `[73.052529, 33.702269]` for PIMS). Reversing it to `[33.70, 73.05]` plots Islamabad hospitals in the Arctic/northern Russia! Both `scripts/validate-data.mjs` and `js/data.js` explicitly detect and reject reversed coordinates.

21. **Why does `js/config.js` write `MAP_CENTER` as `[33.6844, 73.0479]` while `data/hospitals.geojson` writes `[73.052529, 33.702269]`?**
    Leaflet's own JavaScript APIs (`L.map`, `setView`, `L.marker`) take `[latitude, longitude]`, whereas GeoJSON follows `[longitude, latitude]`. `L.geoJSON()` handles the conversion automatically when creating markers.

22. **What is the difference between WGS84 (EPSG:4326) and Web Mercator (EPSG:3857)?**
    WGS84 (EPSG:4326) is a spherical/ellipsoidal geographic coordinate system measured in decimal degrees of latitude and longitude, used to store coordinates in GeoJSON. Web Mercator (EPSG:3857) is a projected flat 2D coordinate system used by Leaflet and OpenStreetMap to display square map tiles on screen.

23. **Why is there no `crs` property inside `data/hospitals.geojson`?**
    RFC 7946 removed the legacy `crs` member and mandates WGS84 decimal degrees by default for interoperability.

24. **Why do you store `hospital_id` as a stable string (`ISB-HOSP-001`) instead of using array indices?**
    Array indices shift when records are filtered, sorted, or updated. A stable ID keeps marker selection (`markerById`), directory selection (`state.selectedId`), and reload state consistent.

### Leaflet and OpenStreetMap

25. **How does `js/map.js` prevent duplicate markers when the user clicks `Reload data`?**
    `renderHospitals()` calls `clearHospitals()` first, which calls `mapInstance.removeLayer(hospitalLayer)` and resets `markerById` before adding the new `L.geoJSON()` layer. Basemap, scale control, and `userLocationLayer` remain untouched.

26. **What happens if the GeoJSON contains zero features (`features: []`)?**
    `js/main.js` sets state to `empty`, clears the hospital layer, and never calls `fitBounds()` on an empty layer (which would otherwise throw an invalid bounds error). For a single feature, `fitHospitals()` calls `setView()` with `MAP_SINGLE_FOCUS_ZOOM` (`15`).

27. **How does the app handle OpenStreetMap tile failures separately from GeoJSON failures?**
    `basemapLayer.on('tileerror', ...)` triggers `updateTileWarning('error')`, displaying `#tile-warning-banner` without altering hospital dataset state. Users can still load and browse the local hospital directory even if tiles are unreachable.

28. **Why do you not prefetch or bundle OpenStreetMap tiles locally?**
    The OpenStreetMap Tile Usage Policy prohibits bulk downloading or redistributing tiles. Instead, Leaflet fetches tiles on demand with visible attribution (`Map data (c) OpenStreetMap contributors`).

### Filtering, Geolocation, Distance, and Export

29. **How do search and category filtering work together?**
    `App.Data.filterHospitals()` applies AND logic: a hospital must match the active category (`All`, `Public`, `Private`, or `Unknown`) AND contain the trimmed, lowercase, diacritic-folded search string literally across `hospital_name`, `hospital_type`, `address`, `sector`, or `aliases`.

30. **Why match search queries with `indexOf` instead of `new RegExp(query)`?**
    Passing user input directly to `new RegExp()` can throw syntax errors or cause unexpected matches when users type characters like `(PIMS)` or `[G-8]`. Literal substring matching is deterministic and safe.

31. **How is distance calculated when the user clicks `Use my location`, and why is it NOT a driving route?**
    `js/distance.js` computes the Haversine great-circle formula (`d = 2R * atan2(sqrt(a), sqrt(1-a))`, `R = 6371.0088 km`) directly between two WGS84 points. It measures straight-line ("as the crow flies") distance and ignores roads, traffic, U-turns, or hospital readiness.

32. **How does the app protect user location privacy?**
    Geolocation is never requested on page load; it runs only after clicking `Use my location`, checks `isSecureContext`, stores coordinates strictly in memory (`state.userLocation`), never transmits or logs them, excludes the user marker from hospital counts and GeoJSON exports, and provides `Clear location`.

33. **How does `Download GeoJSON` work without a backend?**
    `App.Data.buildExportGeoJSON()` builds a clean RFC 7946 `FeatureCollection` from `state.visibleFeatures` with ODbL license metadata, creates an in-memory `Blob`, triggers a download via `URL.createObjectURL()`, and revokes the URL afterward.

### Security, Validation, Data Sources, and Hosting

34. **How does the application prevent Cross-Site Scripting (XSS) from untrusted GeoJSON fields?**
    All dynamic text in popups (`js/map.js`), directory rows (`js/ui.js`), and detail panels is inserted with `document.createElement` + `.textContent` or jQuery `.text()`, never `.html()` or `.innerHTML`. External websites pass through `sanitizeHttpsUrl()`, rejecting `javascript:` or `data:` schemes (verified by T-021).

35. **What does "atomic validation" mean, and why use it?**
    `validateHospitalCollection()` validates every feature in the response before changing `state.allFeatures` or map markers. If any record is corrupt, the entire bad payload is rejected so previously working markers stay intact (T-030) instead of rendering half-broken data.

36. **Why does this project not need a database server like PostgreSQL or MySQL?**
    The dataset is a small, read-only, curated spatial file (23 hospitals, ~12 KB). Serving static GeoJSON over HTTP eliminates database administration, speeds up response times, and matches REQ-16.

37. **Where did the hospital coordinates come from, and how were Rawalpindi hospitals excluded?**
    Every coordinate and OSM object ID (`node/*` or `way/*`) was verified live via OpenStreetMap's Nominatim API (`addressdetails=1`, confirming `state` = Islamabad Capital Territory) on 2026-12-07, cross-checked against official hospital websites in `data/SOURCES.md`, and bounded by ICT limits in `scripts/validate-data.mjs`.

38. **Why is the dataset license (ODbL 1.0) documented separately from the app libraries (MIT / BSD-2-Clause)?**
    OpenStreetMap-derived geographic data carries Open Database License (ODbL 1.0) share-alike and attribution terms (`data/LICENSE.md`), whereas jQuery (MIT) and Leaflet (BSD 2-Clause) are software libraries (`THIRD_PARTY_NOTICES.md`).

39. **Why keep jQuery and Leaflet in `assets/vendor/` instead of loading from a public CDN?**
    Vendoring pinned releases (`jquery@3.8.0`, `leaflet@1.9.4`) prevents broken classroom demos on restricted Wi-Fi, guarantees exact versions with license files, and avoids unverified external scripts.

40. **How does Vercel deploy the site cleanly without exposing tests or private files?**
    `vercel.json` runs `node scripts/build-static.mjs`, which validates `data/hospitals.geojson` and copies only an explicit allowlist of 24 runtime files into `dist/`. Tests, docs, scripts, and private academic files are never copied or published.

41. **Why must Vercel NOT have a catch-all SPA rewrite (`/* -> /index.html`) for this project?**
    A catch-all rewrite turns a missing `/data/hospitals.geojson` into an HTTP 200 HTML page, masking 404 failures as confusing JSON parse errors. Serving true static files preserves authentic HTTP 404 status codes.

42. **What are the honest limitations and future extensions of this application?**
    Limitations: curated 23-campus sample (not exhaustive), representative centroids rather than exact emergency doors, internet needed for OSM tiles, and no real-time beds, appointments, or medical advice. Future work (P3): road routing via a dedicated routing API, larger verified ICT rural health center coverage, and marker clustering if the dataset grows to hundreds of facilities.
