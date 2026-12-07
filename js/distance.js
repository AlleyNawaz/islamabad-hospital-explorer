/*
 * Pure spatial distance utilities for Islamabad Hospital Explorer.
 * Implements Haversine great-circle straight-line distance in kilometers.
 * Note: Straight-line distance is geometric only, not road driving distance or travel time.
 */
(function (root) {
  'use strict';

  var App = root.IslamabadHospitals || {};
  // Mean Earth radius in kilometers (IUGG WGS84 mean radius approximation)
  var EARTH_RADIUS_KM = 6371.0088;

  function toRadians(degrees) {
    return (degrees * Math.PI) / 180;
  }

  function isValidLatLng(lat, lng) {
    return (
      typeof lat === 'number' &&
      typeof lng === 'number' &&
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    );
  }

  /**
   * Computes great-circle straight-line distance in kilometers between two WGS84 points.
   * Formula: a = sin^2(dLat/2) + cos(lat1) * cos(lat2) * sin^2(dLng/2); d = 2R * atan2(sqrt(a), sqrt(1-a))
   */
  function haversineKm(lat1, lng1, lat2, lng2) {
    if (!isValidLatLng(lat1, lng1) || !isValidLatLng(lat2, lng2)) {
      throw new Error('Invalid WGS84 coordinates supplied to haversineKm.');
    }

    var phi1 = toRadians(lat1);
    var phi2 = toRadians(lat2);
    var deltaPhi = toRadians(lat2 - lat1);
    var deltaLambda = toRadians(lng2 - lng1);

    var sinHalfPhi = Math.sin(deltaPhi / 2);
    var sinHalfLambda = Math.sin(deltaLambda / 2);

    var aRaw =
      sinHalfPhi * sinHalfPhi +
      Math.cos(phi1) * Math.cos(phi2) * sinHalfLambda * sinHalfLambda;

    // Clamp intermediate value to [0, 1] for floating-point stability at antipodal points
    var a = Math.min(1, Math.max(0, aRaw));
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return EARTH_RADIUS_KM * c;
  }

  /**
   * Computes straight-line distances from a user origin to each validated GeoJSON hospital feature.
   * Explicitly converts GeoJSON [longitude, latitude] order to (lat, lng) inputs.
   * Returns a new sorted copy without mutating the input array.
   */
  function computeHospitalDistances(userLat, userLng, features) {
    if (!isValidLatLng(userLat, userLng)) {
      throw new Error('Invalid user origin coordinates.');
    }
    if (!Array.isArray(features) || features.length === 0) {
      return {
        distancesById: Object.create(null),
        nearestHospitalId: null,
        nearestDistanceKm: null,
        sortedByDistance: []
      };
    }

    var distancesById = Object.create(null);
    var copy = features.slice();

    for (var i = 0; i < copy.length; i += 1) {
      var feat = copy[i];
      var lng = feat.geometry.coordinates[0];
      var lat = feat.geometry.coordinates[1];
      distancesById[feat.properties.hospital_id] = haversineKm(userLat, userLng, lat, lng);
    }

    copy.sort(function (a, b) {
      var idA = a.properties.hospital_id;
      var idB = b.properties.hospital_id;
      var distDiff = distancesById[idA] - distancesById[idB];
      if (Math.abs(distDiff) > 1e-9) {
        return distDiff;
      }
      var nameA = a.properties.hospital_name.toLowerCase();
      var nameB = b.properties.hospital_name.toLowerCase();
      if (nameA < nameB) {
        return -1;
      }
      if (nameA > nameB) {
        return 1;
      }
      return idA < idB ? -1 : idA > idB ? 1 : 0;
    });

    var nearestId = copy[0].properties.hospital_id;

    return {
      distancesById: distancesById,
      nearestHospitalId: nearestId,
      nearestDistanceKm: distancesById[nearestId],
      sortedByDistance: copy
    };
  }

  function isOutsideIslamabad(lat, lng, bounds) {
    var b =
      bounds ||
      (App.Config && App.Config.ICT_SANITY_BOUNDS) || {
        minLat: 33.45,
        maxLat: 33.90,
        minLng: 72.75,
        maxLng: 73.45
      };
    return lat < b.minLat || lat > b.maxLat || lng < b.minLng || lng > b.maxLng;
  }

  var DistanceModule = {
    EARTH_RADIUS_KM: EARTH_RADIUS_KM,
    isValidLatLng: isValidLatLng,
    haversineKm: haversineKm,
    computeHospitalDistances: computeHospitalDistances,
    isOutsideIslamabad: isOutsideIslamabad
  };

  App.Distance = DistanceModule;
  root.IslamabadHospitals = App;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = DistanceModule;
  }
})(typeof window !== 'undefined' ? window : globalThis);
