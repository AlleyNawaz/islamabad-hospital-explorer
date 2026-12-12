#!/usr/bin/env node
/**
 * Reproducible offline geographic data preprocessor for Islamabad Hospital Explorer.
 *
 * 1. Downloads public-domain Mapzen / AWS Open Data Terrarium elevation tiles (Z=11,
 *    SRTM 30m source for Pakistan) covering the modeled Islamabad extent
 *    (72.92 E .. 73.24 E, 33.51 N .. 33.80 N) and resamples bilinearly into a compact
 *    129 x 129 meters-elevation grid: assets/landing/islamabad-dem.json.
 * 2. Downloads simplified OpenStreetMap (ODbL 1.0) motorway/trunk/primary road lines
 *    and Rawal Lake water polygons via Overpass API into:
 *    assets/landing/islamabad-vectors.json.
 *
 * Uses Node built-ins only (fetch + node:zlib); zero extra runtime dependencies.
 * Run only during offline asset preparation — never invoked by the browser at runtime.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, 'assets', 'landing');

const EXTENT = {
  west: 72.92,
  east: 73.24,
  south: 33.51,
  north: 33.80
};

const ZOOM = 11;
const GRID_SIZE = 129; // 128 x 128 cells -> 129 x 129 elevation vertices

function lngToTileXFloat(lng, z) {
  return ((lng + 180) / 360) * Math.pow(2, z);
}

function latToTileYFloat(lat, z) {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * Math.pow(2, z);
}

/**
 * Minimal RFC 2083 PNG decoder supporting 8-bit RGB (colorType 2) & RGBA (colorType 6)
 * Terrarium elevation tiles using Node's native zlib.inflateSync.
 */
function decodePngRgb(buf) {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i += 1) {
    if (buf[i] !== sig[i]) throw new Error('Invalid PNG signature');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks = [];

  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + len;
    if (type === 'IHDR') {
      width = buf.readUInt32BE(dataStart);
      height = buf.readUInt32BE(dataStart + 4);
      bitDepth = buf[dataStart + 8];
      colorType = buf[dataStart + 9];
    } else if (type === 'IDAT') {
      idatChunks.push(buf.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`Unsupported PNG format: bitDepth=${bitDepth}, colorType=${colorType}`);
  }

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const out = new Uint8Array(width * height * bpp);

  function paeth(a, b, c) {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
  }

  let inPos = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[inPos++];
    const rowStart = y * stride;
    const prevRow = (y - 1) * stride;

    for (let x = 0; x < stride; x += 1) {
      const val = raw[inPos++];
      const a = x >= bpp ? out[rowStart + x - bpp] : 0;
      const b = y > 0 ? out[prevRow + x] : 0;
      const c = y > 0 && x >= bpp ? out[prevRow + x - bpp] : 0;

      let recon = val;
      if (filter === 1) recon = (val + a) & 0xff;
      else if (filter === 2) recon = (val + b) & 0xff;
      else if (filter === 3) recon = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) recon = (val + paeth(a, b, c)) & 0xff;
      out[rowStart + x] = recon;
    }
  }

  return { width, height, bpp, data: out };
}

function decodeTerrariumMeters(r, g, b) {
  return r * 256 + g + b / 256 - 32768;
}

async function prepareDem() {
  const minTx = Math.floor(lngToTileXFloat(EXTENT.west, ZOOM));
  const maxTx = Math.floor(lngToTileXFloat(EXTENT.east, ZOOM));
  const minTy = Math.floor(latToTileYFloat(EXTENT.north, ZOOM));
  const maxTy = Math.floor(latToTileYFloat(EXTENT.south, ZOOM));

  const tiles = new Map();
  const tileUrls = [];

  for (let ty = minTy; ty <= maxTy; ty += 1) {
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${ZOOM}/${tx}/${ty}.png`;
      tileUrls.push(url);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Terrarium fetch failed (${res.status}): ${url}`);
      const arrBuf = await res.arrayBuffer();
      tiles.set(`${tx}/${ty}`, decodePngRgb(Buffer.from(arrBuf)));
    }
  }

  function sampleMeters(lng, lat) {
    const txf = lngToTileXFloat(lng, ZOOM);
    const tyf = latToTileYFloat(lat, ZOOM);
    const pxGlobal = txf * 256;
    const pyGlobal = tyf * 256;

    const px0 = Math.floor(pxGlobal);
    const py0 = Math.floor(pyGlobal);
    const fx = pxGlobal - px0;
    const fy = pyGlobal - py0;

    function pixelMeters(px, py) {
      const tx = Math.floor(px / 256);
      const ty = Math.floor(py / 256);
      const tile = tiles.get(`${tx}/${ty}`);
      if (!tile) return 520;
      const lx = Math.max(0, Math.min(255, px - tx * 256));
      const ly = Math.max(0, Math.min(255, py - ty * 256));
      const idx = (ly * tile.width + lx) * tile.bpp;
      return decodeTerrariumMeters(tile.data[idx], tile.data[idx + 1], tile.data[idx + 2]);
    }

    const h00 = pixelMeters(px0, py0);
    const h10 = pixelMeters(px0 + 1, py0);
    const h01 = pixelMeters(px0, py0 + 1);
    const h11 = pixelMeters(px0 + 1, py0 + 1);

    return (
      h00 * (1 - fx) * (1 - fy) +
      h10 * fx * (1 - fy) +
      h01 * (1 - fx) * fy +
      h11 * fx * fy
    );
  }

  // Row 0 = North (EXTENT.north), Row GRID_SIZE-1 = South (EXTENT.south)
  const elevations = new Array(GRID_SIZE * GRID_SIZE);
  let minM = Infinity;
  let maxM = -Infinity;

  for (let iz = 0; iz < GRID_SIZE; iz += 1) {
    const lat = EXTENT.north - ((EXTENT.north - EXTENT.south) * iz) / (GRID_SIZE - 1);
    for (let ix = 0; ix < GRID_SIZE; ix += 1) {
      const lng = EXTENT.west + ((EXTENT.east - EXTENT.west) * ix) / (GRID_SIZE - 1);
      const m = Math.round(sampleMeters(lng, lat));
      elevations[iz * GRID_SIZE + ix] = m;
      if (m < minM) minM = m;
      if (m > maxM) maxM = m;
    }
  }

  const demPayload = {
    source: 'AWS Open Data Registry / Mapzen Terrarium Elevation Tiles (SRTM 30m)',
    source_url: 'https://registry.opendata.aws/terrain-tiles/',
    license: 'Public domain (SRTM) / Mapzen Terrain Tiles open attribution',
    accessed_on: new Date().toISOString().slice(0, 10),
    zoom: ZOOM,
    tile_count: tileUrls.length,
    crs: 'EPSG:4326',
    extent: EXTENT,
    grid_size: GRID_SIZE,
    min_elevation_m: minM,
    max_elevation_m: maxM,
    units: 'meters',
    elevations
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const demPath = path.join(OUT_DIR, 'islamabad-dem.json');
  fs.writeFileSync(demPath, JSON.stringify(demPayload), 'utf8');
  console.log(
    `DEM SAVED: ${demPath} (${(fs.statSync(demPath).size / 1024).toFixed(1)} KB) | min=${minM}m max=${maxM}m`
  );
}

/**
 * Douglas-Peucker line simplification in degree units to keep vector payload compact.
 */
function simplifyLine(pts, tol) {
  if (pts.length <= 2) return pts;
  const tolSq = tol * tol;

  function segDistSq(p, a, b) {
    let x = a[0];
    let y = a[1];
    let dx = b[0] - x;
    let dy = b[1] - y;
    if (dx !== 0 || dy !== 0) {
      const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) {
        x = b[0];
        y = b[1];
      } else if (t > 0) {
        x += dx * t;
        y += dy * t;
      }
    }
    dx = p[0] - x;
    dy = p[1] - y;
    return dx * dx + dy * dy;
  }

  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];

  while (stack.length > 0) {
    const [first, last] = stack.pop();
    let maxDist = 0;
    let idx = 0;
    for (let i = first + 1; i < last; i += 1) {
      const d = segDistSq(pts[i], pts[first], pts[last]);
      if (d > maxDist) {
        maxDist = d;
        idx = i;
      }
    }
    if (maxDist > tolSq) {
      keep[idx] = 1;
      stack.push([first, idx], [idx, last]);
    }
  }

  const out = [];
  for (let i = 0; i < pts.length; i += 1) {
    if (keep[i]) out.push([Number(pts[i][0].toFixed(5)), Number(pts[i][1].toFixed(5))]);
  }
  return out;
}

async function prepareOsmVectors() {
  const bbox = `${EXTENT.south},${EXTENT.west},${EXTENT.north},${EXTENT.east}`;
  const query = `[out:json][timeout:25];
(
  way["highway"~"^(motorway|trunk|primary)$"](${bbox});
  way["natural"="water"](33.67,73.09,33.74,73.17);
  relation["natural"="water"](33.67,73.09,33.74,73.17);
);
out geom;`;

  const res = await fetch('https://overpass.openstreetmap.fr/api/interpreter', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      'User-Agent': 'IslamabadHospitalExplorer-OfflinePrep/1.0'
    },
    body: `data=${encodeURIComponent(query)}`
  });

  if (!res.ok) {
    throw new Error(`Overpass API request failed (${res.status})`);
  }

  const json = await res.json();
  const majorRoads = [];
  const primaryRoads = [];
  const waterPolygons = [];

  for (const el of json.elements || []) {
    const tags = el.tags || {};
    if (el.type === 'way' && tags.highway && Array.isArray(el.geometry)) {
      const rawPts = el.geometry.map((g) => [g.lon, g.lat]);
      const simplified = simplifyLine(rawPts, 0.00085);
      if (simplified.length >= 2) {
        if (tags.highway === 'motorway' || tags.highway === 'trunk') {
          majorRoads.push(simplified);
        } else {
          primaryRoads.push(simplified);
        }
      }
    } else if (tags.natural === 'water') {
      if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 4) {
        const ring = simplifyLine(
          el.geometry.map((g) => [g.lon, g.lat]),
          0.00055
        );
        if (ring.length >= 4) waterPolygons.push(ring);
      } else if (el.type === 'relation' && Array.isArray(el.members)) {
        for (const m of el.members) {
          if (m.role === 'outer' && Array.isArray(m.geometry) && m.geometry.length >= 4) {
            const ring = simplifyLine(
              m.geometry.map((g) => [g.lon, g.lat]),
              0.00055
            );
            if (ring.length >= 4) waterPolygons.push(ring);
          }
        }
      }
    }
  }

  const vecPayload = {
    source: 'OpenStreetMap contributors via Overpass API',
    source_url: 'https://www.openstreetmap.org/copyright',
    license: 'ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/)',
    accessed_on: new Date().toISOString().slice(0, 10),
    crs: 'EPSG:4326',
    extent: EXTENT,
    major_roads: majorRoads,
    primary_roads: primaryRoads,
    water_polygons: waterPolygons
  };

  const vecPath = path.join(OUT_DIR, 'islamabad-vectors.json');
  fs.writeFileSync(vecPath, JSON.stringify(vecPayload), 'utf8');
  console.log(
    `VECTORS SAVED: ${vecPath} (${(fs.statSync(vecPath).size / 1024).toFixed(1)} KB) | major=${majorRoads.length} primary=${primaryRoads.length} water=${waterPolygons.length}`
  );
}

await prepareDem();
await prepareOsmVectors();
