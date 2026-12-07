import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Data = require('../../js/data.js');

const ROOT = path.resolve(process.cwd());
const PROD_GEOJSON_PATH = path.join(ROOT, 'data', 'hospitals.geojson');

test('validates production Islamabad hospitals GeoJSON with 23 source-checked records', () => {
  const raw = JSON.parse(fs.readFileSync(PROD_GEOJSON_PATH, 'utf8'));
  const validated = Data.validateHospitalCollection(raw);
  assert.equal(validated.type, 'FeatureCollection');
  assert.equal(validated.features.length, 23);

  const counts = Data.computeCategoryCounts(validated.features);
  assert.equal(counts.All, 23);
  assert.equal(counts.Public, 10);
  assert.equal(counts.Private, 12);
  assert.equal(counts.Unknown, 1);
});

test('rejects reversed [lat, lng] coordinates explicitly', () => {
  const reversed = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [33.702269, 73.052529] },
        properties: {
          hospital_id: 'BAD-REV',
          hospital_name: 'Reversed Hospital',
          hospital_type: 'Public',
          address: null
        }
      }
    ]
  };
  assert.throws(() => Data.validateHospitalCollection(reversed), /reversed/i);
});

test('rejects duplicate hospital_id atomically', () => {
  const duplicate = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [73.0525, 33.7022] },
        properties: {
          hospital_id: 'DUP-01',
          hospital_name: 'First Hospital',
          hospital_type: 'Public',
          address: null
        }
      },
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [73.0665, 33.6759] },
        properties: {
          hospital_id: 'DUP-01',
          hospital_name: 'Second Hospital',
          hospital_type: 'Private',
          address: null
        }
      }
    ]
  };
  assert.throws(() => Data.validateHospitalCollection(duplicate), /Duplicate hospital_id/i);
});

test('rejects unsupported hospital_type and non-Point geometries', () => {
  const badCategory = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [73.0525, 33.7022] },
        properties: {
          hospital_id: 'BAD-CAT',
          hospital_name: 'Invalid Category Hospital',
          hospital_type: 'Clinic',
          address: null
        }
      }
    ]
  };
  assert.throws(() => Data.validateHospitalCollection(badCategory), /unsupported hospital_type/i);

  const badGeom = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [] },
        properties: {
          hospital_id: 'BAD-GEOM',
          hospital_name: 'Polygon Hospital',
          hospital_type: 'Public',
          address: null
        }
      }
    ]
  };
  assert.throws(() => Data.validateHospitalCollection(badGeom), /Point geometry/i);
});

test('accepts structurally valid empty FeatureCollection', () => {
  const res = Data.validateHospitalCollection({ type: 'FeatureCollection', features: [] });
  assert.deepEqual(res.features, []);
});

test('sanitizeHttpsUrl permits only https: URLs and rejects javascript:, http:, and malformed URLs', () => {
  assert.equal(Data.sanitizeHttpsUrl('https://www.pims.gov.pk/'), 'https://www.pims.gov.pk/');
  assert.equal(Data.sanitizeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(Data.sanitizeHttpsUrl('http://example.com'), null);
  assert.equal(Data.sanitizeHttpsUrl('data:text/html,<b>hi</b>'), null);
  assert.equal(Data.sanitizeHttpsUrl('not a url'), null);
  assert.equal(Data.sanitizeHttpsUrl(null), null);
});

test('filterHospitals combines literal query and category with AND semantics without regex pitfalls', () => {
  const raw = JSON.parse(fs.readFileSync(PROD_GEOJSON_PATH, 'utf8'));
  const { features } = Data.validateHospitalCollection(raw);

  const pims = Data.filterHospitals(features, { query: '  (PIMS)  ', category: 'Public' });
  assert.equal(pims.length, 1);
  assert.equal(pims[0].properties.hospital_id, 'ISB-HOSP-001');

  const mismatch = Data.filterHospitals(features, { query: 'PIMS', category: 'Private' });
  assert.equal(mismatch.length, 0);

  const regexChars = Data.filterHospitals(features, { query: '.*[a-z]+', category: 'All' });
  assert.equal(regexChars.length, 0);

  const byAlias = Data.filterHospitals(features, { query: 'FGPC', category: 'All' });
  assert.equal(byAlias.length, 1);
  assert.equal(byAlias[0].properties.hospital_id, 'ISB-HOSP-002');
});

test('buildExportGeoJSON preserves valid RFC 7946 features and ODbL metadata with sanitized filename', () => {
  const raw = JSON.parse(fs.readFileSync(PROD_GEOJSON_PATH, 'utf8'));
  const { features } = Data.validateHospitalCollection(raw);
  const publicOnly = Data.filterHospitals(features, { category: 'Public', query: '' });

  const exported = Data.buildExportGeoJSON(publicOnly, { category: 'Public', query: '' });
  assert.equal(exported.type, 'FeatureCollection');
  assert.equal(exported.features.length, 10);
  assert.equal(exported.metadata.record_count, 10);
  assert.match(exported.metadata.license, /ODbL/i);
  assert.equal(Data.buildExportFilename({ category: 'Public', query: '' }), 'islamabad-hospitals-public.geojson');
  assert.equal(
    Data.buildExportFilename({ category: 'All', query: '../evil<script>' }),
    'islamabad-hospitals-all-filtered.geojson'
  );
});
