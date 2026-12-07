# Classroom Demonstration Script

Use this 5-minute walkthrough to demonstrate every course requirement (`REQ-01` through `REQ-18`) clearly during evaluation.

## Before Presenting (2-Minute Setup)

1. Open a terminal in the project folder (`islamabad-hospital-explorer`).
2. Start the local HTTP server (no database or Node required):
   ```bash
   python3 -m http.server 8000 --bind 127.0.0.1
   ```
3. Open `http://127.0.0.1:8000/` in Chrome, Brave, or Edge.
4. Open **DevTools -> Network** tab (`F12` or `Cmd+Option+I`), filter by `Fetch/XHR`, and check **Preserve log** off so requests are clear.

## Live Demo Sequence

### Step 1: Initial Page Load and Basemap (REQ-01, REQ-02, REQ-08, REQ-09)
- Show the clean GIS dashboard: compact header, idle status (`Load hospital locations to explore the map.`), disabled search/filter controls, and live OpenStreetMap basemap centered on Islamabad with metric scale bar and OpenStreetMap attribution.
- Point to the **Network** tab: confirm **no `hospitals.geojson` request has fired yet** and zero hospital markers exist on the map.

### Step 2: Explicit jQuery AJAX Click-to-Load (REQ-04, REQ-05, REQ-06, REQ-10)
- Click **Load hospitals**.
- Point immediately to the **Network** tab:
  - A single asynchronous `GET` request to `./data/hospitals.geojson` returns **HTTP 200**.
  - Click the request in DevTools -> **Response** tab to show the real RFC 7946 `FeatureCollection` JSON with `[longitude, latitude]` coordinates.
  - Emphasize that **no page reload occurred**.
- Show the map automatically fitting to the **23 verified Islamabad hospitals**, with shape-and-color-coded markers (`P` teal square = Public, `V` blue circle = Private, `?` slate diamond = Unknown).

### Step 3: Marker Popups and Bidirectional Synchronization (REQ-07, REQ-11, P1)
- Click **Pakistan Institute of Medical Sciences (PIMS)** in the directory list.
- Show the map focusing on Sector G-8/3, highlighting the marker, opening the popup (name, Public badge, address, WGS84 coordinates, campus centroid precision note, verified official HTTPS link), and displaying the accessible detail card in the sidebar.
- Click a different marker directly on the map (for example, **Shifa International Hospital** in H-8/4) to show the directory updating in reverse without page reload.

### Step 4: Search, Category Filters, and GeoJSON Export (P1 / P2)
- Click **Private (12)** to filter both markers and directory to 12 private hospitals.
- Type `F-10` in the search box to narrow to **Maroof International Hospital** (`1 of 23`).
- Click **Clear filters** and note in the Network tab that filtering operates purely in memory with **zero additional network requests**.
- Optionally demonstrate **Use my location** (explicit permission prompt, straight-line Haversine distance labeled `Straight-line distance (approx.)`, Clear location) and **Download GeoJSON**.

### Step 5: Controlled Failure and Recovery (REQ-12, T-009, T-013, T-030)
- In **DevTools -> Network**, right-click `hospitals.geojson` and select **Block request URL** (or temporarily toggle Network throttling to **Offline**).
- Click **Reload data**:
  - Show that previously loaded valid markers remain visible with a clear warning banner (`Refresh failed. Showing previously loaded hospital locations.`) and a **Try again** button (T-030).
  - Or refresh the page while blocked and click **Load hospitals** to show the clean initial error state (`Could not load hospital data...`) and **Try again** button (T-009).
- Unblock the URL in DevTools, click **Try again**, and confirm immediate recovery back to `23 loaded` (T-013).

### Step 6: File Structure, Data Provenance, and Limitations (REQ-13, REQ-14)
- Open the **Data sources** dialog to highlight OpenStreetMap ODbL attribution, Islamabad Capital Territory scope, and honest caveats (educational sample, no live bed counts, not an emergency dispatch tool).
- Briefly show the separated file tree (`index.html`, `css/style.css`, `js/*.js`, `data/hospitals.geojson`, `assets/vendor/`).

## Classroom Contingency (Limited or Offline Wi-Fi)

Because jQuery 3.8.0 and Leaflet 1.9.4 are vendored locally under `assets/vendor/` and `data/hospitals.geojson` is served locally, clicking **Load hospitals**, filtering, searching, popups, and the directory all continue working even if classroom internet drops. When OpenStreetMap tiles cannot load, the app displays a separate basemap warning (`The background map is temporarily unavailable. Hospital data may still be accessible.`) while markers and directory remain interactive. Verified real-OSM screenshots in `docs/screenshots/` provide backup visual evidence.
