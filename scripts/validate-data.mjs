#!/usr/bin/env node
/**
 * Build-time GeoJSON and metadata validator for Islamabad Hospital Explorer.
 * Validates RFC 7946 structure, WGS84 [lng, lat] ordering, ICT geographic bounds,
 * required fields, unique stable IDs, safe HTTPS URLs, and privacy hygiene.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const VALID_CATEGORIES = new Set(['Public', 'Private', 'Unknown']);
const ICT_BOUNDS = {
  minLng: 72.75,
  maxLng: 73.45,
  minLat: 33.45,
  maxLat: 33.90
};

const PRIVATE_ID_PATTERN =
  /\b(?:cms[\s_-]*id|student[\s_-]*id|reg(?:istration)?[\s_-]*no\.?)\s*[:#-]?\s*\d{5,8}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[0-9A-Za-z]{36}/i;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function validateHospitalGeoJSON(rawData, options = {}) {
  const { requireSources = true, allowEmpty = false } = options;
  const errors = [];
  const warnings = [];
  const countsByCategory = { Public: 0, Private: 0, Unknown: 0 };

  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
    errors.push('Root GeoJSON payload must be a JSON object.');
    return { valid: false, errors, warnings, count: 0, countsByCategory };
  }

  if (rawData.type !== 'FeatureCollection') {
    errors.push(`Root "type" must be "FeatureCollection", received "${String(rawData.type)}".`);
  }

  if (!Array.isArray(rawData.features)) {
    errors.push('Root "features" must be an array.');
    return { valid: false, errors, warnings, count: 0, countsByCategory };
  }

  if (!allowEmpty && rawData.features.length === 0) {
    errors.push('Production dataset must contain at least one verified hospital feature.');
  }

  const seenIds = new Set();

  rawData.features.forEach((feature, index) => {
    const label = `features[${index}]`;
    if (!feature || typeof feature !== 'object' || Array.isArray(feature)) {
      errors.push(`${label}: feature must be an object.`);
      return;
    }

    if (feature.type !== 'Feature') {
      errors.push(`${label}: "type" must be "Feature".`);
    }

    const geom = feature.geometry;
    if (!geom || typeof geom !== 'object' || geom.type !== 'Point') {
      errors.push(`${label}: geometry must be a Point.`);
    } else if (!Array.isArray(geom.coordinates) || geom.coordinates.length !== 2) {
      errors.push(`${label}: Point coordinates must be a 2-element [longitude, latitude] array.`);
    } else {
      const [lng, lat] = geom.coordinates;
      if (typeof lng !== 'number' || typeof lat !== 'number' || !Number.isFinite(lng) || !Number.isFinite(lat)) {
        errors.push(`${label}: coordinates must be finite numbers.`);
      } else if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
        errors.push(`${label}: coordinates [${lng}, ${lat}] are outside WGS84 world bounds.`);
      } else {
        const looksReversed =
          lng >= ICT_BOUNDS.minLat &&
          lng <= ICT_BOUNDS.maxLat &&
          lat >= ICT_BOUNDS.minLng &&
          lat <= ICT_BOUNDS.maxLng;
        if (looksReversed) {
          errors.push(
            `${label}: coordinates [${lng}, ${lat}] appear reversed ([lat, lng] instead of GeoJSON [lng, lat]).`
          );
        } else if (
          lng < ICT_BOUNDS.minLng ||
          lng > ICT_BOUNDS.maxLng ||
          lat < ICT_BOUNDS.minLat ||
          lat > ICT_BOUNDS.maxLat
        ) {
          errors.push(
            `${label}: coordinates [${lng}, ${lat}] fall outside documented Islamabad Capital Territory sanity bounds.`
          );
        }
      }
    }

    const props = feature.properties;
    if (!props || typeof props !== 'object' || Array.isArray(props)) {
      errors.push(`${label}: "properties" must be an object.`);
      return;
    }

    const id = props.hospital_id;
    if (typeof id !== 'string' || id.trim().length === 0) {
      errors.push(`${label}: "hospital_id" must be a non-empty string.`);
    } else if (seenIds.has(id.trim())) {
      errors.push(`${label}: duplicate hospital_id "${id.trim()}".`);
    } else {
      seenIds.add(id.trim());
    }

    const name = props.hospital_name;
    if (typeof name !== 'string' || name.trim().length === 0) {
      errors.push(`${label}: "hospital_name" must be a non-empty string.`);
    }

    const type = props.hospital_type;
    if (typeof type !== 'string' || !VALID_CATEGORIES.has(type)) {
      errors.push(
        `${label} (${id || 'no-id'}): "hospital_type" must be one of Public, Private, or Unknown; received "${String(type)}".`
      );
    } else {
      countsByCategory[type] += 1;
    }

    if (props.address !== null && typeof props.address !== 'string') {
      errors.push(`${label} (${id || 'no-id'}): "address" must be a string or null.`);
    } else if (typeof props.address === 'string' && /\brawalpindi\b/i.test(props.address)) {
      errors.push(`${label} (${id || 'no-id'}): address references Rawalpindi, outside Islamabad ICT scope.`);
    }

    if (props.aliases !== undefined) {
      if (!Array.isArray(props.aliases) || props.aliases.some((a) => typeof a !== 'string' || !a.trim())) {
        errors.push(`${label} (${id || 'no-id'}): "aliases" must be an array of non-empty strings.`);
      }
    }

    if (props.sector !== undefined && props.sector !== null && typeof props.sector !== 'string') {
      errors.push(`${label} (${id || 'no-id'}): "sector" must be a string or null.`);
    }

    if (props.website !== undefined && props.website !== null) {
      if (typeof props.website !== 'string') {
        errors.push(`${label} (${id || 'no-id'}): "website" must be an HTTPS URL string or null.`);
      } else {
        try {
          const parsed = new URL(props.website);
          if (parsed.protocol !== 'https:') {
            errors.push(`${label} (${id || 'no-id'}): "website" must use https:// protocol.`);
          }
        } catch {
          errors.push(`${label} (${id || 'no-id'}): "website" is not a valid URL.`);
        }
      }
    }

    if (requireSources) {
      if (!Array.isArray(props.source_ids) || props.source_ids.length === 0) {
        errors.push(`${label} (${id || 'no-id'}): "source_ids" must be a non-empty array.`);
      }
      if (typeof props.coordinate_method !== 'string' || !props.coordinate_method.trim()) {
        errors.push(`${label} (${id || 'no-id'}): "coordinate_method" must be a non-empty string.`);
      }
      if (typeof props.checked_on !== 'string' || !ISO_DATE_PATTERN.test(props.checked_on)) {
        errors.push(`${label} (${id || 'no-id'}): "checked_on" must be an ISO YYYY-MM-DD date.`);
      }
    }

    const serialized = JSON.stringify(feature);
    if (PRIVATE_ID_PATTERN.test(serialized)) {
      errors.push(`${label}: contains a private academic identifier.`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    count: rawData.features.length,
    countsByCategory
  };
}

export function validateMetadata(metadata, geojsonResult) {
  const errors = [];
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return ['metadata.json must be a JSON object.'];
  }
  const requiredStrings = ['project_name', 'geographic_scope', 'dataset_version', 'build_date', 'license'];
  for (const key of requiredStrings) {
    if (typeof metadata[key] !== 'string' || !metadata[key].trim()) {
      errors.push(`metadata.json missing required string field "${key}".`);
    }
  }
  if (metadata.record_count !== geojsonResult.count) {
    errors.push(
      `metadata.json record_count (${metadata.record_count}) does not match GeoJSON feature count (${geojsonResult.count}).`
    );
  }
  if (!Array.isArray(metadata.sources) || metadata.sources.length === 0) {
    errors.push('metadata.json must list at least one documented source.');
  }
  return errors;
}

function runCli() {
  const targetPath = process.argv[2]
    ? path.resolve(process.cwd(), process.argv[2])
    : path.join(ROOT_DIR, 'data', 'hospitals.geojson');
  const metadataPath = path.join(ROOT_DIR, 'data', 'metadata.json');

  if (!fs.existsSync(targetPath)) {
    console.error(`FAIL: GeoJSON file not found at ${targetPath}`);
    process.exit(1);
  }

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
  } catch (err) {
    console.error(`FAIL: Invalid JSON in ${targetPath}: ${err.message}`);
    process.exit(1);
  }

  const result = validateHospitalGeoJSON(parsed, { requireSources: true, allowEmpty: false });
  const allErrors = [...result.errors];

  if (!process.argv[2] && fs.existsSync(metadataPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
      allErrors.push(...validateMetadata(meta, result));
    } catch (err) {
      allErrors.push(`metadata.json is invalid JSON: ${err.message}`);
    }
  }

  if (allErrors.length > 0) {
    console.error(`FAIL: Validation failed with ${allErrors.length} error(s):`);
    for (const err of allErrors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `PASS: ${path.relative(ROOT_DIR, targetPath)} validated (${result.count} records: ` +
      `${result.countsByCategory.Public} Public, ${result.countsByCategory.Private} Private, ` +
      `${result.countsByCategory.Unknown} Unknown).`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runCli();
}
