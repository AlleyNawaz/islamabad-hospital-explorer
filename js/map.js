/*
 * Mapping layer for Islamabad Hospital Explorer.
 * Owns the single Leaflet map instance, OpenStreetMap basemap, and tile error monitoring.
 */
(function (global) {
  'use strict';

  var App = global.IslamabadHospitals || {};
  var mapInstance = null;
  var basemapLayer = null;
  var tileErrorCount = 0;
  var tileLoadCount = 0;

  function prefersReducedMotion() {
    return (
      typeof global.matchMedia === 'function' &&
      global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function initMap(containerId, callbacks) {
    if (mapInstance) {
      return mapInstance;
    }

    var config = App.Config;
    var cb = callbacks || {};

    mapInstance = global.L.map(containerId, {
      center: config.MAP_CENTER,
      zoom: config.MAP_INITIAL_ZOOM,
      minZoom: config.MAP_MIN_ZOOM,
      maxZoom: config.MAP_MAX_ZOOM,
      zoomControl: true,
      attributionControl: true
    });

    basemapLayer = global.L.tileLayer(config.OSM_TILE_URL, {
      maxZoom: config.MAP_MAX_ZOOM,
      attribution: config.OSM_ATTRIBUTION,
      crossOrigin: false
    });

    basemapLayer.on('tileerror', function () {
      tileErrorCount += 1;
      if (typeof cb.onTileStatusChange === 'function') {
        cb.onTileStatusChange('error', { errors: tileErrorCount, loaded: tileLoadCount });
      }
    });

    basemapLayer.on('tileload', function () {
      tileLoadCount += 1;
      if (typeof cb.onTileStatusChange === 'function') {
        cb.onTileStatusChange('ok', { errors: tileErrorCount, loaded: tileLoadCount });
      }
    });

    basemapLayer.addTo(mapInstance);

    // Metric scale appropriate for Pakistan GIS users
    global.L.control.scale({ metric: true, imperial: false, position: 'bottomleft' }).addTo(mapInstance);

    return mapInstance;
  }

  function resetView() {
    if (!mapInstance) {
      return;
    }
    var config = App.Config;
    mapInstance.setView(config.MAP_CENTER, config.MAP_INITIAL_ZOOM, {
      animate: !prefersReducedMotion()
    });
  }

  function invalidateSize() {
    if (mapInstance) {
      mapInstance.invalidateSize(false);
    }
  }

  function getMap() {
    return mapInstance;
  }

  App.Map = {
    initMap: initMap,
    resetView: resetView,
    invalidateSize: invalidateSize,
    getMap: getMap,
    prefersReducedMotion: prefersReducedMotion
  };

  global.IslamabadHospitals = App;
})(window);
