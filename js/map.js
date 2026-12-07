/*
 * Mapping layer for Islamabad Hospital Explorer.
 * Owns the single Leaflet map instance, OpenStreetMap basemap, validated GeoJSON
 * hospital marker layer, safe DOM popups, and bounds/selection helpers.
 */
(function (global) {
  'use strict';

  var App = global.IslamabadHospitals || {};
  var mapInstance = null;
  var basemapLayer = null;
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
      glyph: 'P'
    },
    Private: {
      className: 'hospital-marker-icon marker-private',
      glyph: 'V'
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
    // Fixed static HTML template only; never interpolate untrusted dataset text here.
    var html = '<span class="marker-badge" aria-hidden="true">' + preset.glyph + '</span>';

    return global.L.divIcon({
      className: classes,
      html: html,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      popupAnchor: [0, -16]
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

    var title = global.document.createElement('h3');
    title.className = 'popup-title';
    title.textContent = props.hospital_name;
    header.appendChild(title);

    var catBadge = global.document.createElement('span');
    var safeCatKey =
      props.hospital_type === 'Public' || props.hospital_type === 'Private'
        ? props.hospital_type.toLowerCase()
        : 'unknown';
    catBadge.className = 'category-pill category-' + safeCatKey;
    catBadge.textContent = props.hospital_type;
    header.appendChild(catBadge);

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
    addMetaRow(
      'Coordinates (WGS84)',
      lat.toFixed(5) + ' N, ' + lng.toFixed(5) + ' E',
      'tabular-value'
    );
    addMetaRow('Location note', formatPrecisionLabel(props.location_precision));

    if (typeof distanceKm === 'number' && Number.isFinite(distanceKm)) {
      addMetaRow(
        'Straight-line distance (approx.)',
        distanceKm.toFixed(2) + ' km',
        'tabular-value'
      );
    }

    container.appendChild(metaList);

    if (props.website && App.Data && App.Data.sanitizeHttpsUrl(props.website)) {
      var linkRow = global.document.createElement('div');
      linkRow.className = 'popup-actions';

      var link = global.document.createElement('a');
      link.className = 'popup-link';
      link.href = App.Data.sanitizeHttpsUrl(props.website);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Visit official hospital website';

      linkRow.appendChild(link);
      container.appendChild(linkRow);
    }

    return container;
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
          maxWidth: 290,
          minWidth: 210,
          autoPan: true,
          autoPanPaddingTopLeft: global.L.point(24, 76),
          autoPanPaddingBottomRight: global.L.point(24, 48)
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
      nextMarker.setZIndexOffset(500);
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
      padding: [36, 36],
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
          color: '#076D60',
          weight: 1,
          fillColor: '#087F70',
          fillOpacity: 0.12,
          interactive: false
        })
      );
    }

    var userDot = global.L.circleMarker([lat, lng], {
      radius: 8,
      color: '#FFFFFF',
      weight: 3,
      fillColor: '#0F766E',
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

  function getHospitalMarkerCount() {
    return Object.keys(markerById).length;
  }

  function getMap() {
    return mapInstance;
  }

  App.Map = {
    initMap: initMap,
    renderHospitals: renderHospitals,
    clearHospitals: clearHospitals,
    fitHospitals: fitHospitals,
    resetView: resetView,
    focusHospital: focusHospital,
    setSelectedMarker: setSelectedMarker,
    setUserLocation: setUserLocation,
    clearUserLocation: clearUserLocation,
    invalidateSize: invalidateSize,
    getHospitalMarkerCount: getHospitalMarkerCount,
    buildPopupContent: buildPopupContent,
    getMap: getMap,
    prefersReducedMotion: prefersReducedMotion
  };

  global.IslamabadHospitals = App;
})(window);
