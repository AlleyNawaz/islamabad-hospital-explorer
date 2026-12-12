/**
 * Three.js Hospital Markers Layer.
 * Projects the verified 23 Islamabad hospitals directly from /data/hospitals.geojson
 * onto the 3D relief using lightweight InstancedMesh geometry (4 draw calls total).
 */

import { getTerrainHeight, projectLatLng } from './terrain.js';

const CATEGORY_COLORS = {
  Public: 0x8bdcc0,
  Private: 0x60a5fa,
  Unknown: 0x94a3b8
};

const REGION_MATCHERS = {
  all: () => true,
  central: (p) => /^(G-6|G-7|G-8|G-9|F-7|F-8|F-10|E-8|E-9|Blue Area)/i.test(p.sector || ''),
  corridor: (p) => /^(H-8|H-11|H-13|I-12|G-10|G-11|G-13)/i.test(p.sector || ''),
  outer: (p) => /^Zone/i.test(p.sector || '')
};

/**
 * Fetches and validates the real hospital GeoJSON dataset.
 * Never fabricates fallback hospital coordinates if loading fails.
 */
export async function fetchVerifiedHospitals(url = '/data/hospitals.geojson') {
  const response = await fetch(url, { cache: 'default' });
  if (!response.ok) {
    throw new Error(`Failed to fetch hospital dataset (${response.status})`);
  }
  const data = await response.json();
  if (!data || data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
    throw new Error('Invalid hospital GeoJSON FeatureCollection');
  }
  return data.features.filter((f) => {
    const coords = f && f.geometry && f.geometry.coordinates;
    return (
      f.type === 'Feature' &&
      f.geometry.type === 'Point' &&
      Array.isArray(coords) &&
      coords.length === 2 &&
      Number.isFinite(coords[0]) &&
      Number.isFinite(coords[1]) &&
      f.properties &&
      typeof f.properties.hospital_name === 'string'
    );
  });
}

export function buildMarkersController(THREE, features) {
  const group = new THREE.Group();
  const count = features.length;
  const disposables = [];

  if (count === 0) {
    return {
      group,
      count: 0,
      items: [],
      pickTargets: [],
      update: () => {},
      setHoveredIndex: () => {},
      setSelectedIndex: () => {},
      setRegionFocus: () => {},
      setHighlightCategory: () => {},
      getItem: () => null,
      dispose: () => {}
    };
  }

  // Precompute projected terrain anchors for all 23 verified hospitals
  const items = features.map((feature, index) => {
    const [lng, lat] = feature.geometry.coordinates;
    const { x, z } = projectLatLng(lat, lng);
    const groundY = getTerrainHeight(x, z);
    const type = feature.properties.hospital_type || 'Unknown';
    const baseHeight = type === 'Public' ? 1.18 : type === 'Private' ? 1.02 : 0.88;
    return {
      index,
      feature,
      x,
      z,
      groundY,
      type,
      baseHeight,
      stagger: (index / Math.max(1, count - 1)) * 0.42,
      currentLift: 0
    };
  });

  // 1. Ground anchor rings (1 draw call)
  const ringGeo = new THREE.RingGeometry(0.16, 0.27, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85
  });
  const ringInst = new THREE.InstancedMesh(ringGeo, ringMat, count);

  // 2. Vertical light stems (1 draw call)
  const stemGeo = new THREE.CylinderGeometry(0.022, 0.036, 1, 8);
  stemGeo.translate(0, 0.5, 0);
  const stemMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72
  });
  const stemInst = new THREE.InstancedMesh(stemGeo, stemMat, count);

  // 3. Elevated architectural medical cross + beacon cap (2 lightweight InstancedMeshes)
  const headGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.075, 16);
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0.14,
    emissive: 0x0d5952,
    emissiveIntensity: 0.75
  });
  const headInst = new THREE.InstancedMesh(headGeo, headMat, count);

  const crossBarHGeo = new THREE.BoxGeometry(0.24, 0.098, 0.072);
  const crossBarVGeo = new THREE.BoxGeometry(0.072, 0.098, 0.24);
  const crossMat = new THREE.MeshBasicMaterial({ color: 0x061614 });
  const crossHInst = new THREE.InstancedMesh(crossBarHGeo, crossMat, count);
  const crossVInst = new THREE.InstancedMesh(crossBarVGeo, crossMat, count);

  // 4. Invisible generous raycast hit targets (1 draw call, zero visible cost)
  const hitGeo = new THREE.SphereGeometry(0.46, 10, 10);
  const hitMat = new THREE.MeshBasicMaterial({
    visible: false
  });
  const hitInst = new THREE.InstancedMesh(hitGeo, hitMat, count);

  // Active selection / hover precision ring (single non-instanced ring, only visible on hover/select)
  const focusRingGeo = new THREE.RingGeometry(0.34, 0.44, 32);
  focusRingGeo.rotateX(-Math.PI / 2);
  const focusRingMat = new THREE.MeshBasicMaterial({
    color: 0x8bdcc0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0
  });
  const focusRingMesh = new THREE.Mesh(focusRingGeo, focusRingMat);
  focusRingMesh.visible = false;

  group.add(ringInst, stemInst, headInst, crossHInst, crossVInst, hitInst, focusRingMesh);
  disposables.push(
    ringGeo,
    ringMat,
    stemGeo,
    stemMat,
    headGeo,
    headMat,
    crossBarHGeo,
    crossBarVGeo,
    crossMat,
    hitGeo,
    hitMat,
    focusRingGeo,
    focusRingMat
  );

  // Pre-allocated scratch objects to avoid any per-frame GC spikes
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const dimColor = new THREE.Color(0x284740);

  let hoveredIndex = -1;
  let selectedIndex = -1;
  let regionFocus = 'all';
  let highlightCategory = 'All';

  function isEmphasized(item) {
    const regionOk = (REGION_MATCHERS[regionFocus] || REGION_MATCHERS.all)(item.feature.properties);
    const catOk = highlightCategory === 'All' || item.type === highlightCategory;
    return regionOk && catOk;
  }

  function updateColors() {
    for (let i = 0; i < count; i += 1) {
      const item = items[i];
      const baseHex = CATEGORY_COLORS[item.type] || CATEGORY_COLORS.Unknown;
      const emphasized = isEmphasized(item);
      const isActive = i === hoveredIndex || i === selectedIndex;

      if (isActive) {
        color.setHex(0xf3f6f2);
      } else if (emphasized) {
        color.setHex(baseHex);
      } else {
        color.setHex(baseHex).lerp(dimColor, 0.72);
      }

      ringInst.setColorAt(i, color);
      stemInst.setColorAt(i, color);
      headInst.setColorAt(i, color);
    }

    if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;
    if (stemInst.instanceColor) stemInst.instanceColor.needsUpdate = true;
    if (headInst.instanceColor) headInst.instanceColor.needsUpdate = true;
  }

  updateColors();

  function update(elapsed, dt, revealProgress, markerEmphasis, reducedMotion) {
    const damp = reducedMotion ? 1 : 1 - Math.exp(-7.5 * dt);

    for (let i = 0; i < count; i += 1) {
      const item = items[i];
      const localReveal = Math.max(0, Math.min(1, (revealProgress - item.stagger) / 0.45));
      const easedReveal = 1 - Math.pow(1 - localReveal, 3);
      const emphasized = isEmphasized(item);
      const isActive = i === hoveredIndex || i === selectedIndex;

      const targetLift =
        easedReveal *
        (emphasized ? 1 : 0.45) *
        (0.68 + 0.55 * markerEmphasis) *
        (isActive ? 1.38 : 1);

      item.currentLift += (targetLift - item.currentLift) * damp;
      const stemH = Math.max(0.001, item.baseHeight * item.currentLift);
      const scaleFactor = Math.max(0.001, easedReveal);

      // Ground ring
      dummy.position.set(item.x, item.groundY + 0.048, item.z);
      dummy.rotation.set(0, 0, 0);
      const ringScale = scaleFactor * (isActive ? 1.45 : emphasized ? 1.0 : 0.75);
      dummy.scale.set(ringScale, ringScale, ringScale);
      dummy.updateMatrix();
      ringInst.setMatrixAt(i, dummy.matrix);

      // Vertical stem
      dummy.position.set(item.x, item.groundY + 0.04, item.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(isActive ? 1.35 : 1, stemH, isActive ? 1.35 : 1);
      dummy.updateMatrix();
      stemInst.setMatrixAt(i, dummy.matrix);

      // Elevated medical cross beacon medallion (facing gently toward viewer)
      const headY = item.groundY + 0.04 + stemH + 0.12;
      const rotY = reducedMotion ? 0.35 : elapsed * 0.32 + i * 0.28;
      const headScale = scaleFactor * (isActive ? 1.42 : emphasized ? 1.05 : 0.72);
      dummy.position.set(item.x, headY, item.z);
      dummy.rotation.set(Math.PI * 0.38, rotY, 0);
      dummy.scale.set(headScale, headScale, headScale);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);

      // Crisp medical cross relief protruding cleanly on both faces of the beacon medallion
      dummy.position.set(item.x, headY, item.z);
      dummy.rotation.set(Math.PI * 0.38, rotY, 0);
      dummy.scale.set(headScale, headScale, headScale);
      dummy.updateMatrix();
      crossHInst.setMatrixAt(i, dummy.matrix);
      crossVInst.setMatrixAt(i, dummy.matrix);

      // Hit sphere positioned around beacon top + mid-stem
      dummy.position.set(item.x, item.groundY + stemH * 0.75 + 0.2, item.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      hitInst.setMatrixAt(i, dummy.matrix);
    }

    ringInst.instanceMatrix.needsUpdate = true;
    stemInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    crossHInst.instanceMatrix.needsUpdate = true;
    crossVInst.instanceMatrix.needsUpdate = true;
    hitInst.instanceMatrix.needsUpdate = true;

    // Focus precision halo ring on hovered or selected marker only
    const focusIdx = selectedIndex !== -1 ? selectedIndex : hoveredIndex;
    if (focusIdx !== -1 && items[focusIdx]) {
      const target = items[focusIdx];
      focusRingMesh.visible = true;
      focusRingMesh.position.set(target.x, target.groundY + 0.056, target.z);
      const pulse = reducedMotion ? 1.0 : 1.0 + Math.sin(elapsed * 3.0) * 0.12;
      focusRingMesh.scale.set(pulse, pulse, pulse);
      focusRingMat.opacity = 0.85;
    } else {
      focusRingMesh.visible = false;
    }
  }

  function setHoveredIndex(nextIdx) {
    if (hoveredIndex === nextIdx) return;
    hoveredIndex = nextIdx;
    updateColors();
  }

  function setSelectedIndex(nextIdx) {
    if (selectedIndex === nextIdx) return;
    selectedIndex = nextIdx;
    updateColors();
  }

  function setRegionFocus(nextRegion) {
    if (regionFocus === nextRegion) return;
    regionFocus = nextRegion || 'all';
    updateColors();
  }

  function setHighlightCategory(nextCat) {
    if (highlightCategory === nextCat) return;
    highlightCategory = nextCat || 'All';
    updateColors();
  }

  function getItem(index) {
    return items[index] || null;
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
    count,
    items,
    pickTargets: [hitInst],
    update,
    setHoveredIndex,
    setSelectedIndex,
    setRegionFocus,
    setHighlightCategory,
    getItem,
    dispose
  };
}
