# Data Dictionary and Spatial Standards

This document defines the schema, validation policy, coordinate reference system (CRS), and geographic scope of `data/hospitals.geojson` and `data/metadata.json`.

## 1. Geographic Scope and Coordinate Standards

- **Operational Scope:** Islamabad Capital Territory (ICT), Pakistan.
- **Scope Boundary Enforcement:** Every published hospital record was verified against OpenStreetMap via the Nominatim API (`addressdetails=1`, confirming `state` = Islamabad Capital Territory) on `2026-12-07` and bounded within ICT WGS84 sanity coordinates (`longitude 72.75 to 73.45`, `latitude 33.45 to 33.90`). Facilities in Rawalpindi (outside ICT) are explicitly excluded.
- **Coordinate Reference System (CRS):** WGS84 geographic decimal degrees (EPSG:4326), compliant with RFC 7946 GeoJSON (no legacy `crs` member).
- **Coordinate Order:** Strictly `[longitude, latitude]` inside GeoJSON `geometry.coordinates` (for example, `[73.052529, 33.702269]` for PIMS). By contrast, Leaflet viewport APIs such as `map.setView()` accept `[latitude, longitude]` (`[33.6844, 73.0479]`), while `L.geoJSON()` converts GeoJSON `[longitude, latitude]` automatically.
- **Map Projection Note:** Source hospital coordinates are stored in geographic WGS84 (EPSG:4326), whereas Leaflet renders OpenStreetMap slippy tiles in Spherical Web Mercator (EPSG:3857).

## 2. GeoJSON Feature Schema (`data/hospitals.geojson`)

Root object: `{"type": "FeatureCollection", "features": [ ... ]}`. Each element in `features` is an RFC 7946 `Feature` with `geometry.type === "Point"`.

| Field Path | Type | Required / Nullable | Allowed Values / Format | Description | Example | Validation Rules |
|---|---|---|---|---|---|---|
| `type` | string | Required | `"Feature"` | GeoJSON feature discriminator | `"Feature"` | Must equal `"Feature"` |
| `geometry.type` | string | Required | `"Point"` | Geometry type | `"Point"` | Must equal `"Point"` |
| `geometry.coordinates` | `[number, number]` | Required | `[lng, lat]` finite WGS84 | Hospital representative point | `[73.052529, 33.702269]` | Exactly 2 finite numbers; within ICT bounds; rejects reversed `[lat, lng]` |
| `properties.hospital_id` | string | Required | Non-empty unique string (`ISB-HOSP-NNN`) | Stable project identifier independent of array order | `"ISB-HOSP-001"` | Non-empty; strictly unique across collection |
| `properties.hospital_name` | string | Required | Non-empty string | Verified hospital display name | `"Pakistan Institute of Medical Sciences (PIMS)"` | Non-empty trimmed string |
| `properties.hospital_type` | string | Required | `"Public"`, `"Private"`, `"Unknown"` | Ownership classification | `"Public"` | Strict enum; invalid categories fail atomic validation |
| `properties.address` | string or null | Required key (nullable) | String or `null` | Street, sector, and city address | `"Ibn-e-Sina Road, Sector G-8/3, Islamabad"` | String or `null`; build validator rejects Rawalpindi references |
| `properties.aliases` | string[] | Optional | Array of non-empty strings | Common abbreviations or alternative names for search | `["PIMS", "Islamabad Hospital"]` | Optional array; non-empty strings only |
| `properties.sector` | string or null | Optional (nullable) | String or `null` | Islamabad sector or ICT zone | `"G-8/3"` | String or `null` |
| `properties.website` | string or null | Optional (nullable) | `https://` URL or `null` | Official institutional website | `"https://www.pims.gov.pk/"` | Must parse with `https:` protocol; unsafe schemes rejected |
| `properties.source_ids` | string[] | Required in build | Array of ledger IDs in `data/SOURCES.md` | Provenance links | `["SRC-OSM", "SRC-PIMS"]` | Non-empty array in production release |
| `properties.osm_id` | string or null | Optional (nullable) | `node/<id>` or `way/<id>` | Verifiable OpenStreetMap object reference | `"way/22328601"` | Documented in `data/SOURCES.md` |
| `properties.coordinate_method` | string | Required in build | Non-empty string | How representative point was derived | `"OSM campus centroid"` | Non-empty string |
| `properties.checked_on` | string | Required in build | ISO date `YYYY-MM-DD` | Actual source verification date | `"2026-12-07"` | Matches `/^\d{4}-\d{2}-\d{2}$/` |
| `properties.location_precision` | string or null | Optional (nullable) | `"campus_centroid"`, `"building_centroid"`, `"building_point"` | Spatial precision indicator | `"campus_centroid"` | Displayed transparently in popups |

## 3. Metadata Contract (`data/metadata.json`)

| Field | Description |
|---|---|
| `project_name` | Public web application name (`Islamabad Hospital Explorer`) |
| `academic_proposal_title` | Original approved proposal title (`Islamabad Hospitals`) |
| `geographic_scope` | `Islamabad Capital Territory (ICT), Pakistan` |
| `dataset_version` | Semantic version (`1.0.0`) |
| `build_date` / `checked_on` | ISO date of verification (`2026-12-07`) |
| `record_count` | Exact feature count (`23`), cross-checked against `hospitals.geojson` during validation |
| `category_counts` | Exact breakdown (`10 Public`, `12 Private`, `1 Unknown`) |
| `license` / `attribution` | ODbL 1.0 data license and OpenStreetMap contributor attribution |
| `sources` / `caveats` | Source summaries and explicit non-emergency educational caveats |

## 4. Validation and Failure Policy

- **Build-Time Gate (`scripts/validate-data.mjs`):** Validates schema, finite `[lng, lat]` coordinates, ICT scope, uniqueness, strict category enum, HTTPS websites, metadata count parity, and zero leaked private academic identifiers.
- **Browser Runtime Gate (`js/data.js`):** Re-validates every AJAX response atomically before updating application state or Leaflet layers. If a reload fails, previously loaded valid markers remain visible with an explicit stale-data warning and retry option.
