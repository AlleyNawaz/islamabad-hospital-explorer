import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Distance = require('../../js/distance.js');

test('haversineKm returns 0 for identical coordinates', () => {
  assert.equal(Distance.haversineKm(33.702269, 73.052529, 33.702269, 73.052529), 0);
});

test('haversineKm is symmetric between PIMS and Shifa International Hospital', () => {
  const pims = [33.702269, 73.052529];
  const shifa = [33.675943, 73.066548];
  const d1 = Distance.haversineKm(pims[0], pims[1], shifa[0], shifa[1]);
  const d2 = Distance.haversineKm(shifa[0], shifa[1], pims[0], pims[1]);
  assert.ok(Math.abs(d1 - d2) < 1e-12);
  // PIMS (G-8/3) to Shifa (H-8/4) straight-line distance is ~3.20 km
  assert.ok(d1 > 3.0 && d1 < 3.4, `Expected ~3.2 km, received ${d1}`);
});

test('haversineKm matches known 1 degree equator arc (~111.195 km) and antipodal stability', () => {
  const deg = Distance.haversineKm(0, 0, 0, 1);
  assert.ok(Math.abs(deg - 111.195) < 0.05, `Expected ~111.195 km, received ${deg}`);

  const antipode = Distance.haversineKm(0, 0, 0, 180);
  assert.ok(Number.isFinite(antipode));
  assert.ok(Math.abs(antipode - Math.PI * Distance.EARTH_RADIUS_KM) < 0.05);
});

test('haversineKm throws on invalid or non-finite coordinates', () => {
  assert.throws(() => Distance.haversineKm(NaN, 73.0, 33.7, 73.0));
  assert.throws(() => Distance.haversineKm(95, 73.0, 33.7, 73.0));
  assert.throws(() => Distance.haversineKm(33.7, 185, 33.7, 73.0));
});

test('computeHospitalDistances converts GeoJSON [lng, lat] correctly, uses stable tie-breaking, and does not mutate input', () => {
  const features = [
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [73.066548, 33.675943] },
      properties: { hospital_id: 'B', hospital_name: 'Beta Hospital' }
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [73.052529, 33.702269] },
      properties: { hospital_id: 'A', hospital_name: 'Alpha Hospital' }
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [73.052529, 33.702269] },
      properties: { hospital_id: 'C', hospital_name: 'Aaron Hospital' }
    }
  ];

  const originalFirstId = features[0].properties.hospital_id;
  const result = Distance.computeHospitalDistances(33.702269, 73.052529, features);

  // Input array not mutated
  assert.equal(features[0].properties.hospital_id, originalFirstId);
  // Tie between A and C broken alphabetically by hospital_name ("Aaron" before "Alpha")
  assert.equal(result.nearestHospitalId, 'C');
  assert.equal(result.sortedByDistance[0].properties.hospital_id, 'C');
  assert.equal(result.sortedByDistance[1].properties.hospital_id, 'A');
  assert.equal(result.sortedByDistance[2].properties.hospital_id, 'B');
});

test('isOutsideIslamabad distinguishes Islamabad vs distant cities', () => {
  assert.equal(Distance.isOutsideIslamabad(33.6844, 73.0479), false);
  assert.equal(Distance.isOutsideIslamabad(31.5204, 74.3587), true); // Lahore
});
