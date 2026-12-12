/**
 * Architectural Scale Model Terrain Builder for Islamabad Capital Territory.
 *
 * Uses a single consistent equirectangular local projection derived from the real
 * SRTM 30m DEM extent (assets/landing/islamabad-dem.json):
 *   west: 72.92 E .. east: 73.24 E (~29.65 km)
 *   south: 33.51 N .. north: 33.80 N (~32.07 km)
 * Horizontal scale: 1 world unit = 1.8532 km identically along X (East) and Z (South).
 * Vertical scale:   2.8x elevation exaggeration above min DEM elevation (406m).
 *
 * Draped with lawful OpenStreetMap primary/trunk/motorway roads and Rawal Lake water
 * polygon (assets/landing/islamabad-vectors.json, ODbL 1.0) plus real marching-squares
 * 100m elevation contours. Zero fabricated buildings or invented roads.
 */

const WORLD_WIDTH = 16.0;
const VERTICAL_EXAGGERATION = 2.8;
const SLAB_DEPTH = 0.82;

export function createTerrainProjection(dem) {
  const { west, east, south, north } = dem.extent;
  const centerLat = (south + north) / 2;
  const widthKm = (east - west) * 111.32 * Math.cos((centerLat * Math.PI) / 180);
  const depthKm = (north - south) * 110.574;
  const kmPerUnit = widthKm / WORLD_WIDTH;
  const worldDepth = depthKm / kmPerUnit;

  const gridSize = dem.grid_size;
  const elevations = dem.elevations;
  const minM = dem.min_elevation_m;
  const maxM = dem.max_elevation_m;

  function projectLonLat(lng, lat) {
    const u = (lng - west) / (east - west);
    const v = (north - lat) / (north - south);
    const x = (u - 0.5) * WORLD_WIDTH;
    const z = (v - 0.5) * worldDepth;
    return { x, z, u, v, inside: u >= 0 && u <= 1 && v >= 0 && v <= 1 };
  }

  function sampleMetersByUV(u, v) {
    const cu = Math.max(0, Math.min(1, u));
    const cv = Math.max(0, Math.min(1, v));
    const gx = cu * (gridSize - 1);
    const gz = cv * (gridSize - 1);
    const ix0 = Math.floor(gx);
    const iz0 = Math.floor(gz);
    const ix1 = Math.min(gridSize - 1, ix0 + 1);
    const iz1 = Math.min(gridSize - 1, iz0 + 1);
    const fx = gx - ix0;
    const fz = gz - iz0;

    const h00 = elevations[iz0 * gridSize + ix0];
    const h10 = elevations[iz0 * gridSize + ix1];
    const h01 = elevations[iz1 * gridSize + ix0];
    const h11 = elevations[iz1 * gridSize + ix1];

    return (
      h00 * (1 - fx) * (1 - fz) +
      h10 * fx * (1 - fz) +
      h01 * (1 - fx) * fz +
      h11 * fx * fz
    );
  }

  function metersToWorldY(elevM) {
    const deltaKm = (elevM - minM) / 1000;
    return (deltaKm / kmPerUnit) * VERTICAL_EXAGGERATION;
  }

  function sampleWorldHeight(x, z) {
    const u = x / WORLD_WIDTH + 0.5;
    const v = z / worldDepth + 0.5;
    return metersToWorldY(sampleMetersByUV(u, v));
  }

  function projectPointToSurface(lng, lat) {
    const p = projectLonLat(lng, lat);
    const elevM = sampleMetersByUV(p.u, p.v);
    const y = metersToWorldY(elevM);
    return { x: p.x, y, z: p.z, elevM, inside: p.inside };
  }

  return {
    extent: dem.extent,
    worldWidth: WORLD_WIDTH,
    worldDepth,
    kmPerUnit,
    minM,
    maxM,
    slabDepth: SLAB_DEPTH,
    exaggeration: VERTICAL_EXAGGERATION,
    projectLonLat,
    sampleMetersByUV,
    sampleWorldHeight,
    metersToWorldY,
    projectPointToSurface
  };
}

/**
 * Extracts clean marching-squares elevation contours directly from the real SRTM DEM grid.
 */
function buildRealContourGeometry(THREE, proj, sampleStep, contourMeters) {
  const segs = Math.floor(128 / sampleStep);
  const xs = new Float32Array(segs + 1);
  const zs = new Float32Array(segs + 1);
  const hs = new Float32Array((segs + 1) * (segs + 1));

  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    xs[i] = (t - 0.5) * proj.worldWidth;
    zs[i] = (t - 0.5) * proj.worldDepth;
  }
  for (let iz = 0; iz <= segs; iz += 1) {
    const v = iz / segs;
    for (let ix = 0; ix <= segs; ix += 1) {
      const u = ix / segs;
      hs[iz * (segs + 1) + ix] = proj.sampleMetersByUV(u, v);
    }
  }

  const positions = [];
  function interp(a, b, lvl) {
    const d = b - a;
    return Math.abs(d) < 1e-6 ? 0.5 : (lvl - a) / d;
  }

  for (const levelM of contourMeters) {
    const y = proj.metersToWorldY(levelM) + 0.015;
    for (let iz = 0; iz < segs; iz += 1) {
      for (let ix = 0; ix < segs; ix += 1) {
        const i00 = iz * (segs + 1) + ix;
        const h00 = hs[i00];
        const h10 = hs[i00 + 1];
        const h01 = hs[i00 + segs + 1];
        const h11 = hs[i00 + segs + 2];

        let mask = 0;
        if (h00 >= levelM) mask |= 1;
        if (h10 >= levelM) mask |= 2;
        if (h11 >= levelM) mask |= 4;
        if (h01 >= levelM) mask |= 8;
        if (mask === 0 || mask === 15) continue;

        const x0 = xs[ix];
        const x1 = xs[ix + 1];
        const z0 = zs[iz];
        const z1 = zs[iz + 1];

        const pts = [];
        if (((mask & 1) !== 0) !== ((mask & 2) !== 0)) {
          pts.push([x0 + (x1 - x0) * interp(h00, h10, levelM), z0]);
        }
        if (((mask & 2) !== 0) !== ((mask & 4) !== 0)) {
          pts.push([x1, z0 + (z1 - z0) * interp(h10, h11, levelM)]);
        }
        if (((mask & 8) !== 0) !== ((mask & 4) !== 0)) {
          pts.push([x0 + (x1 - x0) * interp(h01, h11, levelM), z1]);
        }
        if (((mask & 1) !== 0) !== ((mask & 8) !== 0)) {
          pts.push([x0, z0 + (z1 - z0) * interp(h00, h01, levelM)]);
        }

        if (pts.length >= 2) {
          positions.push(pts[0][0], y, pts[0][1], pts[1][0], y, pts[1][1]);
        }
        if (pts.length === 4) {
          positions.push(pts[2][0], y, pts[2][1], pts[3][0], y, pts[3][1]);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Extrudes the 4 clean limestone architectural plinth walls around the terrain top perimeter.
 */
function buildPlinthWallsGeometry(THREE, proj, segs) {
  const halfW = proj.worldWidth / 2;
  const halfD = proj.worldDepth / 2;
  const baseY = -SLAB_DEPTH;
  const positions = [];
  const normals = [];

  function addSide(samples, nx, nz) {
    for (let i = 0; i < samples.length - 1; i += 1) {
      const a = samples[i];
      const b = samples[i + 1];
      // Two triangles forming clean quad from top terrain edge down to flat plinth bottom
      positions.push(
        a.x, a.y, a.z,
        a.x, baseY, a.z,
        b.x, b.y, b.z,
        b.x, b.y, b.z,
        a.x, baseY, a.z,
        b.x, baseY, b.z
      );
      for (let k = 0; k < 6; k += 1) {
        normals.push(nx, 0, nz);
      }
    }
  }

  // South front edge (z = +halfD, x west -> east)
  const southEdge = [];
  for (let i = 0; i <= segs; i += 1) {
    const x = -halfW + (proj.worldWidth * i) / segs;
    southEdge.push({ x, z: halfD, y: proj.sampleWorldHeight(x, halfD) });
  }
  addSide(southEdge, 0, 1);

  // North back edge (z = -halfD, x east -> west)
  const northEdge = [];
  for (let i = segs; i >= 0; i -= 1) {
    const x = -halfW + (proj.worldWidth * i) / segs;
    northEdge.push({ x, z: -halfD, y: proj.sampleWorldHeight(x, -halfD) });
  }
  addSide(northEdge, 0, -1);

  // East right edge (x = +halfW, z south -> north)
  const eastEdge = [];
  for (let i = segs; i >= 0; i -= 1) {
    const z = -halfD + (proj.worldDepth * i) / segs;
    eastEdge.push({ x: halfW, z, y: proj.sampleWorldHeight(halfW, z) });
  }
  addSide(eastEdge, 1, 0);

  // West left edge (x = -halfW, z north -> south)
  const westEdge = [];
  for (let i = 0; i <= segs; i += 1) {
    const z = -halfD + (proj.worldDepth * i) / segs;
    westEdge.push({ x: -halfW, z, y: proj.sampleWorldHeight(-halfW, z) });
  }
  addSide(westEdge, -1, 0);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

/**
 * Soft museum-plinth contact shadow texture underneath the limestone slab.
 */
function buildContactShadow(THREE, proj) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Feathered rectangular architectural drop shadow
  ctx.save();
  ctx.filter = 'blur(20px)';
  ctx.fillStyle = 'rgba(20, 30, 26, 0.24)';
  ctx.fillRect(36, 36, size - 72, size - 72);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  const geo = new THREE.PlaneGeometry(proj.worldWidth * 1.24, proj.worldDepth * 1.24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0.32, -SLAB_DEPTH - 0.015, 0.36);
  return { mesh, geo, mat, tex };
}

/**
 * Drapes real simplified OpenStreetMap roads cleanly along the exact DEM surface height.
 */
function buildOsmRoadLines(THREE, proj, roadArrays) {
  const positions = [];
  const halfW = proj.worldWidth / 2 - 0.04;
  const halfD = proj.worldDepth / 2 - 0.04;

  for (const line of roadArrays) {
    if (!Array.isArray(line) || line.length < 2) continue;
    for (let i = 0; i < line.length - 1; i += 1) {
      const a = proj.projectLonLat(line[i][0], line[i][1]);
      const b = proj.projectLonLat(line[i + 1][0], line[i + 1][1]);
      if (
        Math.abs(a.x) > halfW ||
        Math.abs(a.z) > halfD ||
        Math.abs(b.x) > halfW ||
        Math.abs(b.z) > halfD
      ) {
        continue;
      }
      // Subdivide longer road segments so they hug terrain slopes smoothly
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.max(1, Math.min(8, Math.ceil(dist / 0.45)));
      for (let s = 0; s < steps; s += 1) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        const x0 = a.x + (b.x - a.x) * t0;
        const z0 = a.z + (b.z - a.z) * t0;
        const x1 = a.x + (b.x - a.x) * t1;
        const z1 = a.z + (b.z - a.z) * t1;
        const y0 = proj.sampleWorldHeight(x0, z0) + 0.022;
        const y1 = proj.sampleWorldHeight(x1, z1) + 0.022;
        positions.push(x0, y0, z0, x1, y1, z1);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds the real OpenStreetMap Rawal Lake water surface polygon on the DEM basin.
 */
function buildRawalLakeMeshes(THREE, proj, waterPolygons) {
  const meshes = [];
  const disposables = [];
  if (!Array.isArray(waterPolygons) || waterPolygons.length === 0) {
    return { meshes, disposables };
  }

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x7699a6,
    roughness: 0.42,
    metalness: 0.04
  });
  disposables.push(waterMat);

  for (const ring of waterPolygons) {
    if (!Array.isArray(ring) || ring.length < 4) continue;
    const shape = new THREE.Shape();
    let elevSum = 0;
    let validPts = 0;

    for (let i = 0; i < ring.length; i += 1) {
      const p = proj.projectPointToSurface(ring[i][0], ring[i][1]);
      // Shape lives in XY (+Z normal); use (x, -z) and rotateX(-PI/2) so normal points +Y and shape Y maps to +Z
      if (i === 0) shape.moveTo(p.x, -p.z);
      else shape.lineTo(p.x, -p.z);
      elevSum += p.y;
      validPts += 1;
    }

    if (validPts < 4) continue;
    const geo = new THREE.ShapeGeometry(shape, 1);
    geo.rotateX(-Math.PI / 2);
    const avgY = elevSum / validPts;
    const mesh = new THREE.Mesh(geo, waterMat);
    mesh.position.y = avgY + 0.02;
    meshes.push(mesh);
    disposables.push(geo);
  }

  return { meshes, disposables, waterMat };
}

/**
 * Builds the complete architectural scale model group from real SRTM DEM + OSM vectors.
 */
export function buildArchitecturalTerrain(THREE, dem, vectors, options = {}) {
  const isLowTier = Boolean(options.isLowTier);
  const proj = createTerrainProjection(dem);
  const group = new THREE.Group();
  const disposables = [];

  const segs = isLowTier ? 64 : 128;
  const topGeo = new THREE.PlaneGeometry(proj.worldWidth, proj.worldDepth, segs, segs);
  topGeo.rotateX(-Math.PI / 2);

  const posAttr = topGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  // Architectural limestone & botanical sage palette driven strictly by real elevation (meters)
  const cValley = new THREE.Color(0xe3e0d3);   // 406m–500m Soan valley floor
  const cPlain = new THREE.Color(0xebe8dc);    // 500m–610m Islamabad urban plain
  const cFoot = new THREE.Color(0xcbd4c0);     // 610m–780m Margalla foothills
  const cSlope = new THREE.Color(0xa2b598);    // 780m–1120m mid Margalla ridge
  const cCrest = new THREE.Color(0x7b9475);    // 1120m–1571m upper Pir Sohawa peaks
  const tmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i += 1) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const u = x / proj.worldWidth + 0.5;
    const v = z / proj.worldDepth + 0.5;
    const elevM = proj.sampleMetersByUV(u, v);
    const y = proj.metersToWorldY(elevM);
    posAttr.setY(i, y);

    if (elevM < 500) {
      tmp.copy(cValley).lerp(cPlain, Math.max(0, (elevM - 406) / 94));
    } else if (elevM < 610) {
      tmp.copy(cPlain).lerp(cFoot, (elevM - 500) / 110 * 0.25);
    } else if (elevM < 780) {
      tmp.copy(cPlain).lerp(cFoot, 0.25 + ((elevM - 610) / 170) * 0.75);
    } else if (elevM < 1120) {
      tmp.copy(cFoot).lerp(cSlope, (elevM - 780) / 340);
    } else {
      tmp.copy(cSlope).lerp(cCrest, Math.min(1, (elevM - 1120) / 451));
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  topGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  topGeo.computeVertexNormals();

  const topMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.0
  });
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.receiveShadow = !isLowTier;
  topMesh.castShadow = !isLowTier;
  group.add(topMesh);
  disposables.push(topGeo, topMat);

  // Solid limestone architectural plinth walls
  const wallsGeo = buildPlinthWallsGeometry(THREE, proj, segs);
  const wallsMat = new THREE.MeshStandardMaterial({
    color: 0xd6d7cb,
    roughness: 0.92,
    metalness: 0.0
  });
  const wallsMesh = new THREE.Mesh(wallsGeo, wallsMat);
  wallsMesh.castShadow = !isLowTier;
  wallsMesh.receiveShadow = !isLowTier;
  group.add(wallsMesh);
  disposables.push(wallsGeo, wallsMat);

  // Thin crisp architectural trim rule along bottom plinth edge
  const trimGeo = new THREE.EdgesGeometry(
    new THREE.BoxGeometry(proj.worldWidth, 0.02, proj.worldDepth)
  );
  const trimMat = new THREE.LineBasicMaterial({
    color: 0xb9bcb0,
    transparent: true,
    opacity: 0.65
  });
  const trimLine = new THREE.LineSegments(trimGeo, trimMat);
  trimLine.position.y = -SLAB_DEPTH;
  group.add(trimLine);
  disposables.push(trimGeo, trimMat);

  // Contact shadow plane on the exhibition ground
  const shadow = buildContactShadow(THREE, proj);
  group.add(shadow.mesh);
  disposables.push(shadow.geo, shadow.mat, shadow.tex);

  // Real SRTM marching-squares elevation contours (every 100m on desktop, 200m on mobile)
  const contourLevels = isLowTier
    ? [600, 800, 1000, 1200, 1400]
    : [550, 650, 750, 850, 950, 1050, 1150, 1250, 1350, 1450];
  const contourGeo = buildRealContourGeometry(THREE, proj, isLowTier ? 2 : 1, contourLevels);
  const contourMat = new THREE.LineBasicMaterial({
    color: 0x778976,
    transparent: true,
    opacity: 0.34
  });
  group.add(new THREE.LineSegments(contourGeo, contourMat));
  disposables.push(contourGeo, contourMat);

  // Real OpenStreetMap Rawal Lake polygon & simplified major road vectors
  let majorRoadMat = null;
  let primaryRoadMat = null;
  let waterMat = null;

  if (vectors) {
    const lake = buildRawalLakeMeshes(THREE, proj, vectors.water_polygons);
    waterMat = lake.waterMat || null;
    for (const m of lake.meshes) group.add(m);
    disposables.push(...lake.disposables);

    const majorGeo = buildOsmRoadLines(THREE, proj, vectors.major_roads || []);
    majorRoadMat = new THREE.LineBasicMaterial({
      color: 0x535d53,
      transparent: true,
      opacity: 0.72
    });
    group.add(new THREE.LineSegments(majorGeo, majorRoadMat));
    disposables.push(majorGeo, majorRoadMat);

    if (!isLowTier) {
      const primaryGeo = buildOsmRoadLines(THREE, proj, vectors.primary_roads || []);
      primaryRoadMat = new THREE.LineBasicMaterial({
        color: 0x899286,
        transparent: true,
        opacity: 0.42
      });
      group.add(new THREE.LineSegments(primaryGeo, primaryRoadMat));
      disposables.push(primaryGeo, primaryRoadMat);
    }
  }

  // Compute exact 3D bounding box for camera framing
  const bounds = new THREE.Box3(
    new THREE.Vector3(-proj.worldWidth / 2, -SLAB_DEPTH, -proj.worldDepth / 2),
    new THREE.Vector3(proj.worldWidth / 2, proj.metersToWorldY(proj.maxM) + 0.55, proj.worldDepth / 2)
  );

  function setExhibitTheme(mode) {
    const isDark = mode === 'dark';
    // Keep limestone plinth walls clearly articulated against both ivory paper and deep forest table
    wallsMat.color.setHex(isDark ? 0xaeb4a8 : 0xd6d7cb);
    trimMat.color.setHex(isDark ? 0xd2d8cc : 0xb5b8ac);
    shadow.mat.opacity = isDark ? 0.42 : 0.74;
    contourMat.color.setHex(isDark ? 0x688270 : 0x738672);
    contourMat.opacity = isDark ? 0.36 : 0.34;
    if (majorRoadMat) {
      majorRoadMat.color.setHex(isDark ? 0x4e5950 : 0x535d53);
    }
    if (primaryRoadMat) {
      primaryRoadMat.color.setHex(isDark ? 0x7a857b : 0x828c80);
    }
    if (waterMat) {
      waterMat.color.setHex(isDark ? 0x6c909d : 0x7699a6);
    }
  }

  function dispose() {
    for (const d of disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
  }

  return {
    group,
    projection: proj,
    bounds,
    setExhibitTheme,
    dispose
  };
}
