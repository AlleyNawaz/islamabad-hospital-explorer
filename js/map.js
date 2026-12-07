/*
 * Mapping layer for Islamabad Hospital Explorer.
 * Owns the single Leaflet map instance, multi-basemap switcher (CARTO Voyager,
 * OpenStreetMap Standard, Dark Canvas), bespoke SVG hospital pin markers,
 * safe DOM popups, and bounds/selection helpers.
 */
(function (global) {
  'use strict';

  var App = global.IslamabadHospitals || {};
  var mapInstance = null;
  var basemapLayer = null;
  var activeBasemapId = 'clean';
  var hospitalLayer = null;
  var userLocationLayer = null;
  var markerById = Object.create(null);
  var selectedHospitalId = null;
  var mapCallbacks = {};
  var tileErrorCount = 0;
  var tileLoadCount = 0;

  var CATEGORY_ICON_CONFIG = {
    Public: {
      className: 'hospital-marker-icon marker-public',
      glyph: '+'
    },
    Private: {
      className: 'hospital-marker-icon marker-private',
      glyph: '+'
    },
    Unknown: {
      className: 'hospital-marker-icon marker-unknown',
      glyph: '?'
    }
  };

  function prefersReducedMotion() {
    return (
      typeof global.matchMedia === 'function' &&
      global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function createCategoryIcon(hospitalType, isSelected) {
    var preset = CATEGORY_ICON_CONFIG[hospitalType] || CATEGORY_ICON_CONFIG.Unknown;
    var classes = preset.className + (isSelected ? ' is-selected' : '');

    // Static trusted SVG pin template; never interpolates untrusted dataset strings.
    var svgHtml =
      App.Icons && typeof App.Icons.getHospitalMarkerHtml === 'function'
        ? App.Icons.getHospitalMarkerHtml(hospitalType)
        : '<span class="marker-badge" aria-hidden="true">' + preset.glyph + '</span>';

    var html = '<div class="marker-pin-wrap">' + svgHtml + '</div>';

    return global.L.divIcon({
      className: classes,
      html: html,
      iconSize: [34, 42],
      iconAnchor: [17, 39],
      popupAnchor: [0, -37]
    });
  }

  function formatPrecisionLabel(precision) {
    if (precision === 'campus_centroid') {
      return 'Campus centroid (approximate)';
    }
    if (precision === 'building_centroid') {
      return 'Building centroid (approximate)';
    }
    if (precision === 'building_point') {
      return 'Mapped facility point';
    }
    return 'Representative location';
  }

  /**
   * Builds marker popup content using safe DOM nodes and textContent only.
   * Untrusted dataset values are never inserted via innerHTML.
   */
  function buildPopupContent(feature, distanceKm) {
    var props = feature.properties;
    var coords = feature.geometry.coordinates;
    var lng = coords[0];
    var lat = coords[1];
    var unknownLabel = (App.Config && App.Config.COPY.UNKNOWN_VALUE) || 'Not available';

    var container = global.document.createElement('div');
    container.className = 'hospital-popup';

    var header = global.document.createElement('div');
    header.className = 'popup-header';

    var catBadge = global.document.createElement('span');
    var safeCatKey =
      props.hospital_type === 'Public' || props.hospital_type === 'Private'
        ? props.hospital_type.toLowerCase()
        : 'unknown';
    catBadge.className = 'category-pill category-' + safeCatKey;
    catBadge.textContent = props.hospital_type;
    header.appendChild(catBadge);

    var title = global.document.createElement('h3');
    title.className = 'popup-title';
    title.textContent = props.hospital_name;
    header.appendChild(title);

    container.appendChild(header);

    var metaList = global.document.createElement('dl');
    metaList.className = 'popup-meta';

    function addMetaRow(labelText, valueText, extraClass) {
      var row = global.document.createElement('div');
      row.className = 'popup-meta-row';

      var dt = global.document.createElement('dt');
      dt.textContent = labelText;

      var dd = global.document.createElement('dd');
      if (extraClass) {
        dd.className = extraClass;
      }
      dd.textContent = valueText;

      row.appendChild(dt);
      row.appendChild(dd);
      metaList.appendChild(row);
    }

    addMetaRow('Address', props.address || unknownLabel);
    if (props.sector) {
      addMetaRow('Sector / Area', props.sector);
    }
    addMetaRow('Coordinates', lat.toFixed(5) + ' N, ' + lng.toFixed(5) + ' E', 'tabular-value mono-value');

    if (typeof distanceKm === 'number' && Number.isFinite(distanceKm)) {
      addMetaRow('Straight-line distance (approx.)', distanceKm.toFixed(2) + ' km', 'tabular-value');
    }

    addMetaRow('Location note', formatPrecisionLabel(props.location_precision));
    container.appendChild(metaList);

    var safeWebsite =
      App.Data && typeof App.Data.sanitizeHttpsUrl === 'function'
        ? App.Data.sanitizeHttpsUrl(props.website)
        : null;

    if (safeWebsite) {
      var linkRow = global.document.createElement('div');
      linkRow.className = 'popup-actions';

      var anchor = global.document.createElement('a');
      anchor.className = 'popup-link';
      anchor.href = safeWebsite;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.textContent = 'Visit official hospital website';

      linkRow.appendChild(anchor);
      container.appendChild(linkRow);
    }

    return container;
  }

  function resolveBasemapConfig(basemapId) {
    var config = App.Config || {};
    var catalog = config.BASEMAPS || {};
    if (basemapId && catalog[basemapId]) {
      return catalog[basemapId];
    }
    if (config.DEFAULT_BASEMAP && catalog[config.DEFAULT_BASEMAP]) {
      return catalog[config.DEFAULT_BASEMAP];
    }
    return {
      id: 'osm',
      url: config.OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      subdomains: '',
      maxZoom: config.MAP_MAX_ZOOM || 19,
      attribution: config.OSM_ATTRIBUTION || '&copy; OpenStreetMap contributors'
    };
  }

  function setBasemap(basemapId) {
    if (!mapInstance) {
      activeBasemapId = basemapId || activeBasemapId;
      return activeBasemapId;
    }

    var spec = resolveBasemapConfig(basemapId);
    activeBasemapId = spec.id;
    tileErrorCount = 0;
    tileLoadCount = 0;

    if (basemapLayer) {
      mapInstance.removeLayer(basemapLayer);
      basemapLayer = null;
    }

    var layerOpts = {
      maxZoom: spec.maxZoom || 19,
      attribution: spec.attribution,
      crossOrigin: false
    };
    if (spec.subdomains) {
      layerOpts.subdomains = spec.subdomains;
    }

    basemapLayer = global.L.tileLayer(spec.url, layerOpts);

    basemapLayer.on('tileerror', function () {
      tileErrorCount += 1;
      if (typeof mapCallbacks.onTileStatusChange === 'function') {
        mapCallbacks.onTileStatusChange('error', {
          errors: tileErrorCount,
          loaded: tileLoadCount
        });
      }
    });

    basemapLayer.on('tileload', function () {
      tileLoadCount += 1;
      if (typeof mapCallbacks.onTileStatusChange === 'function') {
        mapCallbacks.onTileStatusChange('ok', {
          errors: tileErrorCount,
          loaded: tileLoadCount
        });
      }
    });

    basemapLayer.addTo(mapInstance);
    if (typeof basemapLayer.bringToBack === 'function') {
      basemapLayer.bringToBack();
    }

    var mapContainer = mapInstance.getContainer();
    if (mapContainer && mapContainer.classList) {
      mapContainer.classList.toggle('is-dark-tiles', Boolean(spec.darkFilter));
    }

    if (typeof mapCallbacks.onBasemapChange === 'function') {
      mapCallbacks.onBasemapChange(activeBasemapId);
    }

    return activeBasemapId;
  }

  function getBasemapId() {
    return activeBasemapId;
  }

  function initMap(containerId, callbacks) {
    if (mapInstance) {
      return mapInstance;
    }

    var config = App.Config;
    mapCallbacks = callbacks || {};

    mapInstance = global.L.map(containerId, {
      center: config.MAP_CENTER,
      zoom: config.MAP_INITIAL_ZOOM,
      minZoom: config.MAP_MIN_ZOOM,
      maxZoom: config.MAP_MAX_ZOOM,
      zoomControl: false,
      attributionControl: true
    });

    var initialBasemap =
      (callbacks && callbacks.initialBasemap) || config.DEFAULT_BASEMAP || 'clean';
    setBasemap(initialBasemap);

    global.L.control
      .scale({ metric: true, imperial: false, position: 'bottomleft' })
      .addTo(mapInstance);

    mapInstance.on('mousemove', function (event) {
      if (typeof mapCallbacks.onPointerMove === 'function' && event.latlng) {
        mapCallbacks.onPointerMove(event.latlng.lat, event.latlng.lng);
      }
    });

    mapInstance.on('moveend', function () {
      if (typeof mapCallbacks.onPointerMove === 'function') {
        var center = mapInstance.getCenter();
        mapCallbacks.onPointerMove(center.lat, center.lng, true);
      }
    });

    return mapInstance;
  }

  function zoomIn() {
    if (mapInstance) {
      mapInstance.zoomIn();
    }
  }

  function zoomOut() {
    if (mapInstance) {
      mapInstance.zoomOut();
    }
  }

  function clearHospitals() {
    if (hospitalLayer && mapInstance) {
      mapInstance.removeLayer(hospitalLayer);
    }
    hospitalLayer = null;
    markerById = Object.create(null);
  }

  /**
   * Atomically replaces the hospital overlay layer from validated GeoJSON features.
   * Preserves basemap, scale bar, and any optional user location layer.
   */
  function renderHospitals(features, options) {
    if (!mapInstance) {
      return 0;
    }

    var opts = options || {};
    var distancesById = opts.distancesById || null;
    if (opts.selectedId !== undefined) {
      selectedHospitalId = opts.selectedId;
    }

    clearHospitals();

    if (!Array.isArray(features) || features.length === 0) {
      return 0;
    }

    var collection = {
      type: 'FeatureCollection',
      features: features
    };

    hospitalLayer = global.L.geoJSON(collection, {
      pointToLayer: function (feature, latlng) {
        var id = feature.properties.hospital_id;
        var isSelected = id === selectedHospitalId;
        var marker = global.L.marker(latlng, {
          icon: createCategoryIcon(feature.properties.hospital_type, isSelected),
          title: feature.properties.hospital_name,
          alt: feature.properties.hospital_name + ' (' + feature.properties.hospital_type + ')',
          keyboard: true
        });
        marker._hospitalFeature = feature;
        return marker;
      },
      onEachFeature: function (feature, layer) {
        var id = feature.properties.hospital_id;
        var distanceKm = distancesById ? distancesById[id] : undefined;
        markerById[id] = layer;

        layer.bindPopup(buildPopupContent(feature, distanceKm), {
          maxWidth: 280,
          minWidth: 215,
          autoPan: true,
          autoPanPaddingTopLeft: global.L.point(24, 64),
          autoPanPaddingBottomRight: global.L.point(68, 56)
        });

        layer.on('click', function () {
          setSelectedMarker(id);
          if (typeof mapCallbacks.onMarkerSelect === 'function') {
            mapCallbacks.onMarkerSelect(id);
          }
        });
      }
    });

    hospitalLayer.addTo(mapInstance);
    return Object.keys(markerById).length;
  }

  function setSelectedMarker(id) {
    var previousId = selectedHospitalId;
    selectedHospitalId = id || null;

    if (previousId && markerById[previousId]) {
      var prevMarker = markerById[previousId];
      prevMarker.setIcon(
        createCategoryIcon(prevMarker._hospitalFeature.properties.hospital_type, false)
      );
      prevMarker.setZIndexOffset(0);
    }

    if (selectedHospitalId && markerById[selectedHospitalId]) {
      var nextMarker = markerById[selectedHospitalId];
      nextMarker.setIcon(
        createCategoryIcon(nextMarker._hospitalFeature.properties.hospital_type, true)
      );
      nextMarker.setZIndexOffset(600);
    }
  }

  function focusHospital(id) {
    if (!mapInstance || !id || !markerById[id]) {
      return false;
    }
    var marker = markerById[id];
    var targetZoom = Math.max(mapInstance.getZoom(), App.Config.MAP_SINGLE_FOCUS_ZOOM);
    setSelectedMarker(id);

    function applyFocus() {
      if (!mapInstance || !markerById[id]) {
        return;
      }
      mapInstance.stop();
      mapInstance.setView(marker.getLatLng(), targetZoom, {
        animate: false
      });
      marker.openPopup();
    }

    if (mapInstance._animatingZoom) {
      mapInstance.once('zoomend', applyFocus);
    } else {
      applyFocus();
    }
    return true;
  }

  function fitHospitals() {
    if (!mapInstance || !hospitalLayer) {
      return false;
    }
    var ids = Object.keys(markerById);
    if (ids.length === 0) {
      return false;
    }
    if (ids.length === 1) {
      var singleMarker = markerById[ids[0]];
      mapInstance.stop();
      mapInstance.setView(singleMarker.getLatLng(), App.Config.MAP_SINGLE_FOCUS_ZOOM, {
        animate: false
      });
      return true;
    }
    var bounds = hospitalLayer.getBounds();
    if (!bounds || !bounds.isValid()) {
      return false;
    }
    mapInstance.stop();
    mapInstance.fitBounds(bounds, {
      paddingTopLeft: [42, 42],
      paddingBottomRight: [72, 48],
      maxZoom: App.Config.MAP_SINGLE_FOCUS_ZOOM,
      animate: false
    });
    return true;
  }

  function clearUserLocation() {
    if (userLocationLayer && mapInstance) {
      mapInstance.removeLayer(userLocationLayer);
    }
    userLocationLayer = null;
  }

  /**
   * Renders the user's opt-in browser position in a separate overlay layer.
   * Strictly isolated from hospitalLayer and hospital marker counts.
   */
  function setUserLocation(lat, lng, accuracyMeters) {
    if (!mapInstance) {
      return;
    }
    clearUserLocation();

    var layers = [];
    if (typeof accuracyMeters === 'number' && Number.isFinite(accuracyMeters) && accuracyMeters > 0) {
      layers.push(
        global.L.circle([lat, lng], {
          radius: Math.min(accuracyMeters, 2500),
          color: '#0D9488',
          weight: 1,
          fillColor: '#0D9488',
          fillOpacity: 0.12,
          interactive: false
        })
      );
    }

    var userDot = global.L.circleMarker([lat, lng], {
      radius: 7,
      color: '#FFFFFF',
      weight: 3,
      fillColor: '#0D9488',
      fillOpacity: 1
    });

    var popupEl = global.document.createElement('div');
    popupEl.className = 'hospital-popup';
    var titleEl = global.document.createElement('h3');
    titleEl.className = 'popup-title';
    titleEl.textContent = 'Your browser location';
    popupEl.appendChild(titleEl);
    var noteEl = global.document.createElement('p');
    noteEl.style.margin = '4px 0 0';
    noteEl.style.fontSize = '0.8125rem';
    noteEl.textContent = 'Used locally for approximate straight-line distances only.';
    popupEl.appendChild(noteEl);
    userDot.bindPopup(popupEl);

    layers.push(userDot);
    userLocationLayer = global.L.layerGroup(layers).addTo(mapInstance);
  }

  function resetView() {
    if (!mapInstance) {
      return;
    }
    mapInstance.stop();
    mapInstance.setView(App.Config.MAP_CENTER, App.Config.MAP_INITIAL_ZOOM, {
      animate: false
    });
  }

  function invalidateSize() {
    if (mapInstance) {
      mapInstance.invalidateSize(false);
    }
  }

  function getHospitalMarkerCount() {
    return Object.keys(markerById).length;
  }

  function getMap() {
    return mapInstance;
  }

  App.Map = {
    initMap: initMap,
    setBasemap: setBasemap,
    getBasemapId: getBasemapId,
    zoomIn: zoomIn,
    zoomOut: zoomOut,
    clearHospitals: clearHospitals,
    renderHospitals: renderHospitals,
    setSelectedMarker: setSelectedMarker,
    focusHospital: focusHospital,
    fitHospitals: fitHospitals,
    setUserLocation: setUserLocation,
    clearUserLocation: clearUserLocation,
    resetView: resetView,
    invalidateSize: invalidateSize,
    getHospitalMarkerCount: getHospitalMarkerCount,
    getMap: getMap,
    prefersReducedMotion: prefersReducedMotion
  };

  global.IslamabadHospitals = App;
})(window);
