/**
 * Stylized 3D Cartographic Relief Terrain for Islamabad Capital Territory.
 *
 * Projection:
 *   Local equirectangular tangent-plane projection centered on Islamabad reference
 *   coordinates (33.6844 N, 73.0479 E) with cos(33.6844 deg) longitudinal scaling.
 *   All 23 verified hospitals from /data/hospitals.geojson are projected through
 *   projectLatLng(lat, lng) so their relative spatial geometry stays faithful.
 *
 * Topography note:
 *   The terrain surface, Margalla Hills northern ridge, Rawal Lake depression, and
 *   rotated 26-degree arterial grid are procedural cartographic relief illustrations
 *   meant for visual orientation; the Leaflet explorer at /explore/ is authoritative.
 */

export const ISLAMABAD_ORIGIN = Object.freeze({
  lat: 33.6844,
  lng: 73.0479
});

const COS_REF_LAT = Math.cos((ISLAMABAD_ORIGIN.lat * Math.PI) / 180);
export const WORLD_SCALE = 88;

// Terrain slab dimensions & center (covers all 23 verified ICT hospitals + Margalla backdrop)
const TERRAIN_W = 46;
const TERRAIN_D = 44;
const TERRAIN_OFFSET_X = 2.0;
const TERRAIN_OFFSET_Z = 1.6;

// Islamabad sector grid orientation (~26 deg counterclockwise from E-W)
const GRID_ANGLE = (26 * Math.PI) / 180;
const COS_GRID = Math.cos(GRID_ANGLE);
const SIN_GRID = Math.sin(GRID_ANGLE);

export function projectLatLng(lat, lng) {
  const x = (lng - ISLAMABAD_ORIGIN.lng) * COS_REF_LAT * WORLD_SCALE;
  const z = -(lat - ISLAMABAD_ORIGIN.lat) * WORLD_SCALE;
  return { x, z };
}

function hash2D(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * valueNoise(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum;
}

function ridgeFbm(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    const n = valueNoise(x * freq, z * freq);
    const ridge = 1 - Math.abs(n * 2 - 1);
    sum += amp * ridge * ridge;
    freq *= 2.12;
    amp *= 0.48;
  }
  return sum;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic elevation field for the Islamabad relief illustration.
 * North-northwest rises into the Margalla Hills ridge; southeast dips into Rawal Lake.
 */
export function getTerrainHeight(x, z) {
  // Rotate into Islamabad's real SW-NE axis (u = along foothills NE, v = toward Margalla NW)
  const u = x * COS_GRID - z * SIN_GRID;
  const v = -(x * SIN_GRID + z * COS_GRID);

  // Margalla Hills escarpment rising north of Sector E-9 / E-8 / F-7 / F-6
  const foothillStart = 3.2 + Math.sin(u * 0.18) * 1.15;
  const margallaMask = smoothstep(foothillStart, foothillStart + 8.5, v);
  const secondarySpur = smoothstep(foothillStart - 1.4, foothillStart + 3.2, v) * 0.45;
  const ridgeDetail = ridgeFbm(u * 0.16 + 3.4, v * 0.22 + 1.2, 4);
  const mountainHeight = (margallaMask * 4.45 + secondarySpur) * (0.58 + ridgeDetail * 0.85);

  // Subtle eastern Murree/Bhara Kahu foothills swell
  const eastHillsMask = smoothstep(9.5, 19.5, x) * smoothstep(3.5, -9.0, z);
  const eastHills = eastHillsMask * (1.2 + ridgeFbm(x * 0.18, z * 0.18, 3) * 1.1);

  // Shakarparian gentle wooded knoll south of Zero Point
  const spDx = x - 2.3;
  const spDz = z - 0.1;
  const shakarparian = Math.exp(-(spDx * spDx * 0.28 + spDz * spDz * 0.42)) * 0.62;

  // Rawal Lake basin depression southeast of G-6 / F-6
  const lakeDx = (x - 5.6) / 2.6;
  const lakeDz = (z + 0.9) / 1.75;
  const lakeDist = lakeDx * lakeDx + lakeDz * lakeDz;
  const lakeDepression = Math.exp(-lakeDist * 1.75) * 0.48;

  // Gentle basin undulation across urban sectors
  const plainUndulation = (fbm(x * 0.11 + 8.1, z * 0.11 + 4.7, 3) - 0.45) * 0.34;
  const northSlope = smoothstep(-8, 5, v) * 0.36;

  // Soft outer taper so edges blend smoothly into distant fog
  const edgeX = smoothstep(TERRAIN_W * 0.5, TERRAIN_W * 0.36, Math.abs(x - TERRAIN_OFFSET_X));
  const edgeZ = smoothstep(TERRAIN_D * 0.5, TERRAIN_D * 0.36, Math.abs(z - TERRAIN_OFFSET_Z));
  const edgeFade = edgeX * edgeZ;

  const rawHeight =
    (mountainHeight + eastHills + shakarparian + northSlope + plainUndulation - lakeDepression) *
    (0.32 + 0.68 * edgeFade);

  return Math.max(-0.28, rawHeight);
}

/**
 * Extracts real elevation isolines via marching squares directly from the terrain height grid.
 */
function buildContourGeometry(THREE, gridX, gridZ, heights, xs, zs, levels) {
  const majorPositions = [];
  const minorPositions = [];

  function interp(v0, v1, level) {
    const denom = v1 - v0;
    if (Math.abs(denom) < 1e-6) return 0.5;
    return (level - v0) / denom;
  }

  for (let li = 0; li < levels.length; li += 1) {
    const level = levels[li];
    const target = li % 3 === 0 ? majorPositions : minorPositions;
    const yLift = level + 0.032;

    for (let iz = 0; iz < gridZ; iz += 1) {
      for (let ix = 0; ix < gridX; ix += 1) {
        const i00 = iz * (gridX + 1) + ix;
        const i10 = i00 + 1;
        const i01 = i00 + (gridX + 1);
        const i11 = i01 + 1;

        const h00 = heights[i00];
        const h10 = heights[i10];
        const h11 = heights[i11];
        const h01 = heights[i01];

        let mask = 0;
        if (h00 >= level) mask |= 1;
        if (h10 >= level) mask |= 2;
        if (h11 >= level) mask |= 4;
        if (h01 >= level) mask |= 8;
        if (mask === 0 || mask === 15) continue;

        const x0 = xs[ix];
        const x1 = xs[ix + 1];
        const z0 = zs[iz];
        const z1 = zs[iz + 1];

        const pts = [];
        // Edge 0: bottom (00 -> 10)
        if (((mask & 1) !== 0) !== ((mask & 2) !== 0)) {
          const t = interp(h00, h10, level);
          pts.push([x0 + (x1 - x0) * t, z0]);
        }
        // Edge 1: right (10 -> 11)
        if (((mask & 2) !== 0) !== ((mask & 4) !== 0)) {
          const t = interp(h10, h11, level);
          pts.push([x1, z0 + (z1 - z0) * t]);
        }
        // Edge 2: top (01 -> 11)
        if (((mask & 8) !== 0) !== ((mask & 4) !== 0)) {
          const t = interp(h01, h11, level);
          pts.push([x0 + (x1 - x0) * t, z1]);
        }
        // Edge 3: left (00 -> 01)
        if (((mask & 1) !== 0) !== ((mask & 8) !== 0)) {
          const t = interp(h00, h01, level);
          pts.push([x0, z0 + (z1 - z0) * t]);
        }

        if (pts.length >= 2) {
          target.push(pts[0][0], yLift, pts[0][1], pts[1][0], yLift, pts[1][1]);
        }
        if (pts.length === 4) {
          target.push(pts[2][0], yLift, pts[2][1], pts[3][0], yLift, pts[3][1]);
        }
      }
    }
  }

  const majorGeo = new THREE.BufferGeometry();
  majorGeo.setAttribute('position', new THREE.Float32BufferAttribute(majorPositions, 3));

  const minorGeo = new THREE.BufferGeometry();
  minorGeo.setAttribute('position', new THREE.Float32BufferAttribute(minorPositions, 3));

  return { majorGeo, minorGeo };
}

/**
 * Builds Islamabad's stylized rotated CDA sector arterial grid & WGS84 reference graticule.
 */
function buildRoadAndGridGeometries(THREE) {
  const majorRoads = [];
  const minorRoads = [];
  const graticule = [];

  function pushTerrainPolyline(target, points) {
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const ya = getTerrainHeight(a[0], a[1]) + 0.042;
      const yb = getTerrainHeight(b[0], b[1]) + 0.042;
      target.push(a[0], ya, a[1], b[0], yb, b[1]);
    }
  }

  // Convert local rotated CDA sector coordinates (u, v) back to world (x, z)
  function uvToWorld(u, v) {
    const x = u * COS_GRID - v * SIN_GRID;
    const z = -(u * SIN_GRID + v * COS_GRID);
    return [x, z];
  }

  // Stylized Islamabad E/F/G/H/I sector avenues (u along SW-NE, v along SE-NW)
  const vAvenues = [-5.2, -3.6, -2.0, -0.4, 1.2, 2.7];
  const uMin = -7.8;
  const uMax = 6.2;
  const steps = 36;

  vAvenues.forEach((v, idx) => {
    const pts = [];
    for (let s = 0; s <= steps; s += 1) {
      const u = uMin + ((uMax - uMin) * s) / steps;
      pts.push(uvToWorld(u, v));
    }
    const isMajor = idx === 1 || idx === 3 || idx === 5;
    pushTerrainPolyline(isMajor ? majorRoads : minorRoads, pts);
  });

  const uCrossings = [-6.8, -5.0, -3.2, -1.4, 0.4, 2.2, 4.0, 5.6];
  const vMin = -5.6;
  const vMax = 3.0;
  const crossSteps = 22;

  uCrossings.forEach((u, idx) => {
    const pts = [];
    for (let s = 0; s <= crossSteps; s += 1) {
      const v = vMin + ((vMax - vMin) * s) / crossSteps;
      pts.push(uvToWorld(u, v));
    }
    const isMajor = idx === 3 || idx === 5;
    pushTerrainPolyline(isMajor ? majorRoads : minorRoads, pts);
  });

  // Stylized Srinagar / Murree & Islamabad Expressway corridors reaching outer zones
  const expressway = [];
  for (let s = 0; s <= 28; s += 1) {
    const t = s / 28;
    const x = 1.6 + t * 12.2;
    const z = -1.2 + t * 14.8 + Math.sin(t * Math.PI) * 1.1;
    expressway.push([x, z]);
  }
  pushTerrainPolyline(majorRoads, expressway);

  const murreeRoad = [];
  for (let s = 0; s <= 24; s += 1) {
    const t = s / 24;
    const x = 3.2 + t * 10.6;
    const z = -2.8 - t * 4.4 + Math.sin(t * Math.PI) * 0.6;
    murreeRoad.push([x, z]);
  }
  pushTerrainPolyline(majorRoads, murreeRoad);

  // Subtle WGS84 reference graticule lines (0.05 deg intervals across ICT)
  for (let lng = 72.90; lng <= 73.25; lng += 0.05) {
    const pts = [];
    for (let lat = 33.50; lat <= 33.82; lat += 0.02) {
      const p = projectLatLng(lat, lng);
      pts.push([p.x, p.z]);
    }
    pushTerrainPolyline(graticule, pts);
  }
  for (let lat = 33.52; lat <= 33.80; lat += 0.04) {
    const pts = [];
    for (let lng = 72.88; lng <= 73.26; lng += 0.025) {
      const p = projectLatLng(lat, lng);
      pts.push([p.x, p.z]);
    }
    pushTerrainPolyline(graticule, pts);
  }

  const majorGeo = new THREE.BufferGeometry();
  majorGeo.setAttribute('position', new THREE.Float32BufferAttribute(majorRoads, 3));

  const minorGeo = new THREE.BufferGeometry();
  minorGeo.setAttribute('position', new THREE.Float32BufferAttribute(minorRoads, 3));

  const graticuleGeo = new THREE.BufferGeometry();
  graticuleGeo.setAttribute('position', new THREE.Float32BufferAttribute(graticule, 3));

  return { majorGeo, minorGeo, graticuleGeo };
}

/**
 * Low-profile architectural sector footprint blocks rendered in 1 InstancedMesh draw call.
 */
function buildUrbanBlocks(THREE, isMobile) {
  const countTarget = isMobile ? 120 : 240;
  const blocks = [];

  for (let i = 0; i < countTarget * 2 && blocks.length < countTarget; i += 1) {
    const r1 = hash2D(i * 1.37 + 11, 7.13);
    const r2 = hash2D(i * 2.19 + 5, 19.41);
    const r3 = hash2D(i * 3.11 + 2, 31.7);

    // Distribute inside the planned Islamabad urban grid (u: -7..5.5, v: -4.8..2.4)
    const u = -7.0 + r1 * 12.6;
    const v = -4.6 + r2 * 7.0;
    const x = u * COS_GRID - v * SIN_GRID;
    const z = -(u * SIN_GRID + v * COS_GRID);

    const h = getTerrainHeight(x, z);
    // Avoid steep Margalla slopes, Rawal Lake depression, and Shakarparian ridge
    if (h > 1.05 || h < -0.02) continue;

    const sx = 0.24 + r3 * 0.42;
    const sz = 0.22 + hash2D(i, 41.2) * 0.36;
    const sy = 0.08 + hash2D(i, 53.9) * 0.24;

    blocks.push({ x, y: h, z, sx, sy, sz });
  }

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const boxMat = new THREE.MeshStandardMaterial({
    color: 0x16322d,
    roughness: 0.84,
    metalness: 0.12,
    transparent: true,
    opacity: 0
  });

  const mesh = new THREE.InstancedMesh(boxGeo, boxMat, blocks.length);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < blocks.length; i += 1) {
    const b = blocks[i];
    dummy.position.set(b.x, b.y + b.sy * 0.45, b.z);
    dummy.rotation.set(0, -GRID_ANGLE, 0);
    dummy.scale.set(b.sx, b.sy, b.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;

  return { mesh, boxGeo, boxMat };
}

export function buildTerrainGroup(THREE, options = {}) {
  const isMobile = Boolean(options.isMobile);
  const group = new THREE.Group();
  const disposables = [];

  const segX = isMobile ? 64 : 112;
  const segZ = isMobile ? 64 : 112;

  const planeGeo = new THREE.PlaneGeometry(TERRAIN_W, TERRAIN_D, segX, segZ);
  planeGeo.rotateX(-Math.PI / 2);

  const pos = planeGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const heights = new Float32Array((segX + 1) * (segZ + 1));
  const xs = new Float32Array(segX + 1);
  const zs = new Float32Array(segZ + 1);

  const cLake = new THREE.Color(0x0c2e2e);
  const cPlain = new THREE.Color(0x16332e);
  const cFoothill = new THREE.Color(0x254b42);
  const cRidge = new THREE.Color(0x3f7364);
  const cPeak = new THREE.Color(0x66a895);
  const tempColor = new THREE.Color();

  for (let iz = 0; iz <= segZ; iz += 1) {
    const zVal = -TERRAIN_D / 2 + (TERRAIN_D * iz) / segZ + TERRAIN_OFFSET_Z;
    zs[iz] = zVal;
  }
  for (let ix = 0; ix <= segX; ix += 1) {
    const xVal = -TERRAIN_W / 2 + (TERRAIN_W * ix) / segX + TERRAIN_OFFSET_X;
    xs[ix] = xVal;
  }

  for (let i = 0; i < pos.count; i += 1) {
    const wx = pos.getX(i) + TERRAIN_OFFSET_X;
    const wz = pos.getZ(i) + TERRAIN_OFFSET_Z;
    const wy = getTerrainHeight(wx, wz);

    pos.setXYZ(i, wx, wy, wz);
    heights[i] = wy;

    // Elevation-driven nocturnal cartographic shading
    if (wy < 0.02) {
      tempColor.copy(cLake);
    } else if (wy < 0.75) {
      tempColor.copy(cPlain).lerp(cFoothill, wy / 0.75);
    } else if (wy < 2.4) {
      tempColor.copy(cFoothill).lerp(cRidge, (wy - 0.75) / 1.65);
    } else {
      tempColor.copy(cRidge).lerp(cPeak, Math.min(1, (wy - 2.4) / 2.6));
    }

    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  planeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  planeGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.06,
    transparent: true,
    opacity: 0
  });

  const terrainMesh = new THREE.Mesh(planeGeo, terrainMat);
  group.add(terrainMesh);
  disposables.push(planeGeo, terrainMat);

  // Rawal Lake subtle water plane inside the carved southeast basin
  const lakeGeo = new THREE.CircleGeometry(2.35, 32);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeMat = new THREE.MeshStandardMaterial({
    color: 0x0b3133,
    roughness: 0.24,
    metalness: 0.25,
    transparent: true,
    opacity: 0
  });
  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.position.set(5.55, -0.09, -0.92);
  lakeMesh.scale.set(1.12, 1, 0.72);
  group.add(lakeMesh);
  disposables.push(lakeGeo, lakeMat);

  // Real marching-squares contour lines extracted from the elevation field
  const contourLevels = [
    0.15, 0.35, 0.6, 0.9, 1.25, 1.65, 2.05, 2.5, 2.95, 3.45, 3.95, 4.45, 4.95
  ];
  const { majorGeo, minorGeo } = buildContourGeometry(
    THREE,
    segX,
    segZ,
    heights,
    xs,
    zs,
    contourLevels
  );

  const majorContourMat = new THREE.LineBasicMaterial({
    color: 0x7fd4ba,
    transparent: true,
    opacity: 0
  });
  const minorContourMat = new THREE.LineBasicMaterial({
    color: 0x457869,
    transparent: true,
    opacity: 0
  });

  group.add(new THREE.LineSegments(majorGeo, majorContourMat));
  group.add(new THREE.LineSegments(minorGeo, minorContourMat));
  disposables.push(majorGeo, minorGeo, majorContourMat, minorContourMat);

  // Stylized Islamabad sector arterials & WGS84 graticule
  const roads = buildRoadAndGridGeometries(THREE);
  const majorRoadMat = new THREE.LineBasicMaterial({
    color: 0x8bdcc0,
    transparent: true,
    opacity: 0
  });
  const minorRoadMat = new THREE.LineBasicMaterial({
    color: 0x4b7e70,
    transparent: true,
    opacity: 0
  });
  const graticuleMat = new THREE.LineBasicMaterial({
    color: 0x325e53,
    transparent: true,
    opacity: 0
  });

  group.add(new THREE.LineSegments(roads.majorGeo, majorRoadMat));
  group.add(new THREE.LineSegments(roads.minorGeo, minorRoadMat));
  group.add(new THREE.LineSegments(roads.graticuleGeo, graticuleMat));
  disposables.push(
    roads.majorGeo,
    roads.minorGeo,
    roads.graticuleGeo,
    majorRoadMat,
    minorRoadMat,
    graticuleMat
  );

  // Subtle architectural urban sector blocks
  const urban = buildUrbanBlocks(THREE, isMobile);
  group.add(urban.mesh);
  disposables.push(urban.boxGeo, urban.boxMat);

  let contourBoost = 1;

  function applyOpacities(revealProgress) {
    const t = Math.max(0, Math.min(1, revealProgress));
    const ease = 1 - Math.pow(1 - t, 3);
    const lineEase = smoothstep(0.15, 0.95, t);

    terrainMat.opacity = ease;
    lakeMat.opacity = ease * 0.94;
    urban.boxMat.opacity = smoothstep(0.28, 1.0, t) * 0.95;
    majorContourMat.opacity = lineEase * Math.min(0.92, 0.72 * contourBoost);
    minorContourMat.opacity = lineEase * Math.min(0.62, 0.38 * contourBoost);
    majorRoadMat.opacity = smoothstep(0.32, 1.0, t) * 0.56;
    minorRoadMat.opacity = smoothstep(0.38, 1.0, t) * 0.30;
    graticuleMat.opacity = smoothstep(0.2, 0.9, t) * Math.min(0.62, 0.32 * contourBoost);
  }

  function setContourBoost(boost) {
    contourBoost = boost;
  }

  function dispose() {
    for (let i = 0; i < disposables.length; i += 1) {
      if (typeof disposables[i].dispose === 'function') {
        disposables[i].dispose();
      }
    }
  }

  return {
    group,
    updateReveal: applyOpacities,
    setContourBoost,
    dispose
  };
}
