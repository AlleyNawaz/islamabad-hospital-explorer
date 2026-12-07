/*
 * Data layer for Islamabad Hospital Explorer.
 * Handles external GeoJSON retrieval via jQuery $.ajax(), atomic schema validation,
 * safe URL sanitization, deterministic sorting, and pure filter helpers.
 */
(function (root) {
  'use strict';

  var App = root.IslamabadHospitals || {};

  var DEFAULT_BOUNDS = {
    minLat: 33.45,
    maxLat: 33.90,
    minLng: 72.75,
    maxLng: 73.45
  };

  var VALID_CATEGORIES = ['Public', 'Private', 'Unknown'];

  function getBounds() {
    if (App.Config && App.Config.ICT_SANITY_BOUNDS) {
      return App.Config.ICT_SANITY_BOUNDS;
    }
    return DEFAULT_BOUNDS;
  }

  /**
   * Parses and validates an external website URL.
   * Only allows https: URLs; returns null for missing, malformed, or unsafe schemes.
   */
  function sanitizeHttpsUrl(rawUrl) {
    if (typeof rawUrl !== 'string') {
      return null;
    }
    var trimmed = rawUrl.trim();
    if (!trimmed) {
      return null;
    }
    try {
      var parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') {
        return null;
      }
      return parsed.href;
    } catch (_err) {
      return null;
    }
  }

  function normalizeText(value) {
    if (typeof value !== 'string') {
      return '';
    }
    return value
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function validateFeature(feature, index, seenIds, bounds) {
    var prefix = 'Feature at index ' + index;

    if (!feature || typeof feature !== 'object' || Array.isArray(feature)) {
      throw new Error(prefix + ' must be an object.');
    }
    if (feature.type !== 'Feature') {
      throw new Error(prefix + ' must have type "Feature".');
    }

    var geom = feature.geometry;
    if (!geom || typeof geom !== 'object' || geom.type !== 'Point') {
      throw new Error(prefix + ' must have Point geometry.');
    }
    if (!Array.isArray(geom.coordinates) || geom.coordinates.length !== 2) {
      throw new Error(prefix + ' must have [longitude, latitude] coordinates.');
    }

    var lng = geom.coordinates[0];
    var lat = geom.coordinates[1];
    if (
      typeof lng !== 'number' ||
      typeof lat !== 'number' ||
      !Number.isFinite(lng) ||
      !Number.isFinite(lat)
    ) {
      throw new Error(prefix + ' contains non-finite coordinates.');
    }

    if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
      throw new Error(prefix + ' coordinates are outside WGS84 bounds.');
    }

    // Detect likely [latitude, longitude] reversal instead of GeoJSON [longitude, latitude]
    var looksReversed =
      lng >= bounds.minLat &&
      lng <= bounds.maxLat &&
      lat >= bounds.minLng &&
      lat <= bounds.maxLng;
    if (looksReversed) {
      throw new Error(prefix + ' coordinates appear reversed ([lat, lng] instead of [lng, lat]).');
    }

    if (
      lng < bounds.minLng ||
      lng > bounds.maxLng ||
      lat < bounds.minLat ||
      lat > bounds.maxLat
    ) {
      throw new Error(prefix + ' coordinates fall outside Islamabad sanity bounds.');
    }

    var props = feature.properties;
    if (!props || typeof props !== 'object' || Array.isArray(props)) {
      throw new Error(prefix + ' must contain a properties object.');
    }

    if (typeof props.hospital_id !== 'string' || !props.hospital_id.trim()) {
      throw new Error(prefix + ' is missing a non-empty hospital_id.');
    }
    var hospitalId = props.hospital_id.trim();
    if (seenIds[hospitalId]) {
      throw new Error('Duplicate hospital_id "' + hospitalId + '" detected.');
    }
    seenIds[hospitalId] = true;

    if (typeof props.hospital_name !== 'string' || !props.hospital_name.trim()) {
      throw new Error(prefix + ' (' + hospitalId + ') is missing a non-empty hospital_name.');
    }
    var hospitalName = props.hospital_name.trim();

    if (
      typeof props.hospital_type !== 'string' ||
      VALID_CATEGORIES.indexOf(props.hospital_type) === -1
    ) {
      throw new Error(
        prefix + ' (' + hospitalId + ') has unsupported hospital_type "' + String(props.hospital_type) + '".'
      );
    }

    if (props.address !== null && props.address !== undefined && typeof props.address !== 'string') {
      throw new Error(prefix + ' (' + hospitalId + ') address must be a string or null.');
    }
    var address = typeof props.address === 'string' && props.address.trim() ? props.address.trim() : null;

    var aliases = [];
    if (Array.isArray(props.aliases)) {
      for (var i = 0; i < props.aliases.length; i += 1) {
        if (typeof props.aliases[i] === 'string' && props.aliases[i].trim()) {
          aliases.push(props.aliases[i].trim());
        }
      }
    }

    var sector = typeof props.sector === 'string' && props.sector.trim() ? props.sector.trim() : null;
    var website = sanitizeHttpsUrl(props.website);
    var sourceIds = Array.isArray(props.source_ids)
      ? props.source_ids.filter(function (item) {
          return typeof item === 'string' && item.trim().length > 0;
        })
      : [];
    var coordinateMethod =
      typeof props.coordinate_method === 'string' && props.coordinate_method.trim()
        ? props.coordinate_method.trim()
        : null;
    var checkedOn =
      typeof props.checked_on === 'string' && props.checked_on.trim() ? props.checked_on.trim() : null;
    var locationPrecision =
      typeof props.location_precision === 'string' && props.location_precision.trim()
        ? props.location_precision.trim()
        : null;
    var osmId = typeof props.osm_id === 'string' && props.osm_id.trim() ? props.osm_id.trim() : null;

    return {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [lng, lat]
      },
      properties: {
        hospital_id: hospitalId,
        hospital_name: hospitalName,
        hospital_type: props.hospital_type,
        address: address,
        aliases: aliases,
        sector: sector,
        website: website,
        source_ids: sourceIds,
        osm_id: osmId,
        coordinate_method: coordinateMethod,
        checked_on: checkedOn,
        location_precision: locationPrecision
      }
    };
  }

  /**
   * Atomically validates an entire GeoJSON FeatureCollection payload.
   * Throws an Error if any record fails validation so partial invalid data is never rendered.
   */
  function validateHospitalCollection(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('GeoJSON payload must be a JSON object.');
    }
    if (raw.type !== 'FeatureCollection') {
      throw new Error('GeoJSON root type must be "FeatureCollection".');
    }
    if (!Array.isArray(raw.features)) {
      throw new Error('GeoJSON "features" must be an array.');
    }

    var bounds = getBounds();
    var seenIds = Object.create(null);
    var normalized = [];

    for (var i = 0; i < raw.features.length; i += 1) {
      normalized.push(validateFeature(raw.features[i], i, seenIds, bounds));
    }

    normalized.sort(compareHospitalsByName);

    return {
      type: 'FeatureCollection',
      features: normalized
    };
  }

  function compareHospitalsByName(a, b) {
    var nameA = a.properties.hospital_name.toLowerCase();
    var nameB = b.properties.hospital_name.toLowerCase();
    if (nameA < nameB) {
      return -1;
    }
    if (nameA > nameB) {
      return 1;
    }
    if (a.properties.hospital_id < b.properties.hospital_id) {
      return -1;
    }
    if (a.properties.hospital_id > b.properties.hospital_id) {
      return 1;
    }
    return 0;
  }

  function getHospitalById(features, id) {
    if (!Array.isArray(features) || !id) {
      return null;
    }
    for (var i = 0; i < features.length; i += 1) {
      if (features[i].properties.hospital_id === id) {
        return features[i];
      }
    }
    return null;
  }

  /**
   * Filters hospitals using literal substring matching (never unescaped regex)
   * combined with ownership category using AND semantics.
   */
  function filterHospitals(features, filters) {
    if (!Array.isArray(features)) {
      return [];
    }
    var opts = filters || {};
    var category = opts.category || 'All';
    var normalizedQuery = normalizeText(opts.query || '');

    return features.filter(function (feature) {
      var p = feature.properties;

      if (category !== 'All' && p.hospital_type !== category) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      var searchableParts = [
        p.hospital_name,
        p.hospital_type,
        p.address || '',
        p.sector || '',
        (p.aliases || []).join(' ')
      ];
      var haystack = normalizeText(searchableParts.join(' '));
      return haystack.indexOf(normalizedQuery) !== -1;
    });
  }

  function computeCategoryCounts(features) {
    var counts = { All: 0, Public: 0, Private: 0, Unknown: 0 };
    if (!Array.isArray(features)) {
      return counts;
    }
    counts.All = features.length;
    for (var i = 0; i < features.length; i += 1) {
      var cat = features[i].properties.hospital_type;
      if (Object.prototype.hasOwnProperty.call(counts, cat)) {
        counts[cat] += 1;
      }
    }
    return counts;
  }

  function buildExportGeoJSON(features, filters) {
    var opts = filters || {};
    var safeFeatures = Array.isArray(features)
      ? features.map(function (f) {
          return {
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [f.geometry.coordinates[0], f.geometry.coordinates[1]]
            },
            properties: Object.assign({}, f.properties)
          };
        })
      : [];

    return {
      type: 'FeatureCollection',
      metadata: {
        project: 'Islamabad Hospital Explorer',
        geographic_scope: 'Islamabad Capital Territory (ICT), Pakistan',
        exported_at: new Date().toISOString(),
        record_count: safeFeatures.length,
        filter_category: opts.category || 'All',
        filter_query: opts.query ? String(opts.query).trim() : '',
        attribution: 'Map and spatial data (c) OpenStreetMap contributors',
        license: 'ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/)'
      },
      features: safeFeatures
    };
  }

  function buildExportFilename(filters) {
    var opts = filters || {};
    var catSlug = String(opts.category || 'all')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '');
    var hasQuery = Boolean(opts.query && String(opts.query).trim());
    var suffix = hasQuery ? catSlug + '-filtered' : catSlug || 'all';
    return 'islamabad-hospitals-' + suffix + '.geojson';
  }

  /**
   * Loads the external GeoJSON file asynchronously using full jQuery $.ajax().
   * Required by REQ-05: uses GET and dataType: 'json' with a finite timeout.
   */
  function requestHospitals(options) {
    var $ = root.jQuery;
    if (!$ || typeof $.ajax !== 'function') {
      throw new Error('Full jQuery with $.ajax() is required to load hospital data.');
    }

    var opts = options || {};
    var config = App.Config || {};
    var url = opts.url || config.DATA_URL || './data/hospitals.geojson';
    var timeout = typeof opts.timeout === 'number' ? opts.timeout : config.REQUEST_TIMEOUT_MS || 15000;

    return $.ajax({
      url: url,
      method: 'GET',
      dataType: 'json',
      timeout: timeout,
      cache: opts.forceReload ? false : true
    });
  }

  var DataModule = {
    validateHospitalCollection: validateHospitalCollection,
    sanitizeHttpsUrl: sanitizeHttpsUrl,
    normalizeText: normalizeText,
    compareHospitalsByName: compareHospitalsByName,
    getHospitalById: getHospitalById,
    filterHospitals: filterHospitals,
    computeCategoryCounts: computeCategoryCounts,
    buildExportGeoJSON: buildExportGeoJSON,
    buildExportFilename: buildExportFilename,
    requestHospitals: requestHospitals
  };

  App.Data = DataModule;
  root.IslamabadHospitals = App;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = DataModule;
  }
})(typeof window !== 'undefined' ? window : globalThis);
