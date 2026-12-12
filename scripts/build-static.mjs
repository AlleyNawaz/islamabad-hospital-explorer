#!/usr/bin/env node
/**
 * Allowlisted static build script for Vercel deployment.
 * Validates the production GeoJSON dataset, copies only approved runtime web assets
 * into dist/, verifies privacy/allowlist hygiene, and prints the release inventory.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateHospitalGeoJSON, validateMetadata } from './validate-data.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const ALLOWLIST_FILES = [
  'index.html',
  'explore/index.html',
  'landing/styles.css',
  'landing/data.js',
  'landing/terrain.js',
  'landing/markers.js',
  'landing/camera.js',
  'landing/scene.js',
  'landing/motion.js',
  'landing/main.js',
  'css/style.css',
  'js/config.js',
  'js/icons.js',
  'js/data.js',
  'js/distance.js',
  'js/map.js',
  'js/ui.js',
  'js/main.js',
  'data/hospitals.geojson',
  'data/metadata.json',
  'data/SOURCES.md',
  'data/LICENSE.md',
  'assets/fonts/manrope-latin-var.woff2',
  'assets/fonts/OFL-Manrope.txt',
  'assets/icons/favicon.svg',
  'assets/landing/islamabad-dem.json',
  'assets/landing/islamabad-vectors.json',
  'assets/landing/atlas-hero-poster.webp',
  'assets/landing/atlas-exhibit-poster.webp',
  'assets/landing/explorer-preview.webp',
  'assets/vendor/three/three.module.min.js',
  'assets/vendor/three/three.core.min.js',
  'assets/vendor/three/LICENSE',
  'assets/vendor/jquery/jquery-3.8.0.min.js',
  'assets/vendor/jquery/LICENSE.txt',
  'assets/vendor/leaflet/leaflet.js',
  'assets/vendor/leaflet/leaflet.css',
  'assets/vendor/leaflet/LICENSE',
  'assets/vendor/leaflet/images/layers.png',
  'assets/vendor/leaflet/images/layers-2x.png',
  'assets/vendor/leaflet/images/marker-icon.png',
  'assets/vendor/leaflet/images/marker-icon-2x.png',
  'assets/vendor/leaflet/images/marker-shadow.png',
  'THIRD_PARTY_NOTICES.md'
];

const FORBIDDEN_PATH_PATTERNS = [
  /(^|\/)\.env/i,
  /(^|\/)private/i,
  /(^|\/)prompts/i,
  /(^|\/)tests\//i,
  /(^|\/)docs\//i,
  /(^|\/)scripts\//i,
  /Prompt.*\.md$/i,
  /\.pdf$/i,
  /\.zip$/i
];

const PRIVATE_ID_PATTERN =
  /\b(?:cms[\s_-]*id|student[\s_-]*id|reg(?:istration)?[\s_-]*no\.?)\s*[:#-]?\s*\d{5,8}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[0-9A-Za-z]{36}/i;
const TEXT_EXTENSIONS = new Set(['.html', '.css', '.js', '.json', '.geojson', '.md', '.txt']);

function validateDatasetBeforeBuild() {
  const geojsonPath = path.join(ROOT_DIR, 'data', 'hospitals.geojson');
  const metadataPath = path.join(ROOT_DIR, 'data', 'metadata.json');

  const rawGeo = JSON.parse(fs.readFileSync(geojsonPath, 'utf8'));
  const geoResult = validateHospitalGeoJSON(rawGeo, { requireSources: true, allowEmpty: false });
  if (!geoResult.valid) {
    throw new Error('GeoJSON validation failed:\n' + geoResult.errors.join('\n'));
  }

  const rawMeta = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
  const metaErrors = validateMetadata(rawMeta, geoResult);
  if (metaErrors.length > 0) {
    throw new Error('Metadata validation failed:\n' + metaErrors.join('\n'));
  }

  return geoResult;
}

function collectFiles(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, base));
    } else {
      out.push(path.relative(base, full).split(path.sep).join('/'));
    }
  }
  return out.sort();
}

function buildStatic() {
  const geoResult = validateDatasetBeforeBuild();

  // Verify every allowlisted source file exists before wiping dist/
  for (const relPath of ALLOWLIST_FILES) {
    const src = path.join(ROOT_DIR, relPath);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required runtime file: ${relPath}`);
    }
  }

  // Regenerate dist/ safely inside project root
  if (path.basename(DIST_DIR) !== 'dist' || path.dirname(DIST_DIR) !== ROOT_DIR) {
    throw new Error('Refusing to clean unexpected output directory.');
  }
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  for (const relPath of ALLOWLIST_FILES) {
    const src = path.join(ROOT_DIR, relPath);
    const dest = path.join(DIST_DIR, relPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }

  // Post-build hygiene and privacy verification on dist/
  const builtFiles = collectFiles(DIST_DIR);
  let totalBytes = 0;

  for (const relPath of builtFiles) {
    for (const pattern of FORBIDDEN_PATH_PATTERNS) {
      if (pattern.test(relPath)) {
        throw new Error(`Forbidden file leaked into dist/: ${relPath}`);
      }
    }
    const fullPath = path.join(DIST_DIR, relPath);
    const stat = fs.statSync(fullPath);
    totalBytes += stat.size;

    const ext = path.extname(relPath).toLowerCase();
    if (TEXT_EXTENSIONS.has(ext)) {
      const content = fs.readFileSync(fullPath, 'utf8');
      if (PRIVATE_ID_PATTERN.test(content)) {
        throw new Error(`Private academic identifier detected in dist/${relPath}`);
      }
    }
  }

  console.log(
    `BUILD PASS: ${builtFiles.length} allowlisted files copied to dist/ (${(totalBytes / 1024).toFixed(1)} KB).`
  );
  console.log(
    `DATASET PASS: ${geoResult.count} records (${geoResult.countsByCategory.Public} Public, ` +
      `${geoResult.countsByCategory.Private} Private, ${geoResult.countsByCategory.Unknown} Unknown).`
  );
  for (const file of builtFiles) {
    console.log(`  - dist/${file}`);
  }
}

buildStatic();
