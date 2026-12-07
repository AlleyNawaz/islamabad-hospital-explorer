/*
 * Application configuration constants for Islamabad Hospital Explorer.
 * Keeps map coordinates, tile attribution, validation bounds, and UI messages in one place.
 */
(function (global) {
  'use strict';

  var App = global.IslamabadHospitals || {};

  App.Config = Object.freeze({
    DATA_URL: './data/hospitals.geojson',
    METADATA_URL: './data/metadata.json',
    REQUEST_TIMEOUT_MS: 15000,

    // Map viewport center over Islamabad (overview reference point, not a hospital location)
    MAP_CENTER: [33.6844, 73.0479],
    MAP_INITIAL_ZOOM: 12,
    MAP_SINGLE_FOCUS_ZOOM: 15,
    MAP_MIN_ZOOM: 10,
    MAP_MAX_ZOOM: 19,

    OSM_TILE_URL: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    OSM_ATTRIBUTION:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',

    DEFAULT_BASEMAP: 'clean',
    BASEMAPS: {
      clean: {
        id: 'clean',
        label: 'Clean Map',
        description: 'Muted English labels & terrain',
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        subdomains: '',
        maxZoom: 18,
        darkFilter: false,
        attribution:
          'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> | &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
      },
      osm: {
        id: 'osm',
        label: 'OpenStreetMap',
        description: 'Standard OSM street tiles',
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        subdomains: '',
        maxZoom: 19,
        darkFilter: false,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
      },
      dark: {
        id: 'dark',
        label: 'Dark Canvas',
        description: 'Low-glare dark map with English labels',
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        subdomains: '',
        maxZoom: 18,
        darkFilter: true,
        attribution:
          'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> | &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
      }
    },

    GITHUB_URL: 'https://github.com/AlleyNawaz/islamabad-hospital-explorer',

    // Geographic sanity bounds covering Islamabad Capital Territory (ICT)
    ICT_SANITY_BOUNDS: {
      minLat: 33.45,
      maxLat: 33.90,
      minLng: 72.75,
      maxLng: 73.45
    },

    VALID_CATEGORIES: ['Public', 'Private', 'Unknown'],

    COPY: {
      IDLE: 'Load hospital locations to explore the map.',
      LOADING: 'Loading hospital locations...',
      REFRESHING: 'Refreshing hospital locations...',
      EMPTY: 'No hospital locations are available in this dataset.',
      NO_MATCHES: 'No hospitals match your search or filters.',
      REQUEST_ERROR: 'Could not load hospital data. Check your connection or local server and try again.',
      INVALID_DATA: 'The hospital dataset could not be read. Please try again or report the issue.',
      STALE_WARNING: 'Refresh failed. Showing previously loaded hospital locations.',
      TILE_ERROR: 'The background map is temporarily unavailable. Hospital data may still be accessible.',
      GEO_DENIED: 'Location access was not granted. You can still browse hospitals.',
      GEO_UNSUPPORTED: 'Your browser does not support location access.',
      GEO_INSECURE: 'Location requires HTTPS or localhost.',
      GEO_TIMEOUT: 'Location request timed out. You can still browse hospitals.',
      GEO_UNAVAILABLE: 'Your location could not be determined. You can still browse hospitals.',
      UNKNOWN_VALUE: 'Not available'
    }
  });

  global.IslamabadHospitals = App;
})(window);
