/**
 * Compact Precision Architectural Hospital Markers.
 *
 * Uses shared high-DPI camera-facing category tokens (no tall stalks, no rotating crosses,
 * no red-cross trademark imitation, no pulsing all markers):
 *   Public  -> Forest circle (#1C5146)
 *   Private -> Muted architectural blue rounded-square (#2B5B84)
 *   Unknown -> Graphite diamond (#555E5A)
 *   Active  -> Copper precision halo (#C75B39)
 */

function createMarkerTexture(THREE, kind) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Soft crisp outer shadow for figure-ground separation on both light paper and sage slopes
  ctx.save();
  ctx.shadowColor = 'rgba(23, 29, 27, 0.32)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  if (kind === 'Public') {
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fillStyle = '#1C5146';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#FAF9F5';
    ctx.stroke();
    ctx.restore();

    // Subtle crisp inner architectural center dot
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#FAF9F5';
    ctx.fill();
  } else if (kind === 'Private') {
    const r = 14;
    const w = 72;
    const x = cx - w / 2;
    const y = cy - w / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + w, r);
    ctx.arcTo(x + w, y + w, x, y + w, r);
    ctx.arcTo(x, y + w, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = '#2B5B84';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#FAF9F5';
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#FAF9F5';
    ctx.fillRect(cx - 8, cy - 8, 16, 16);
  } else {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 42);
    ctx.lineTo(cx + 42, cy);
    ctx.lineTo(cx, cy + 42);
    ctx.lineTo(cx - 42, cy);
    ctx.closePath();
    ctx.fillStyle = '#555E5A';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#FAF9F5';
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#FAF9F5';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHospitalMarkers(THREE, records, projection) {
  const group = new THREE.Group();
  const disposables = [];

  const textures = {
    Public: createMarkerTexture(THREE, 'Public'),
    Private: createMarkerTexture(THREE, 'Private'),
    Unknown: createMarkerTexture(THREE, 'Unknown')
  };
  disposables.push(textures.Public, textures.Private, textures.Unknown);

  // Shared precision brass/graphite anchor feet (tiny 0.16-unit grounding pins)
  const pinGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.18, 8);
  pinGeo.translate(0, 0.09, 0);
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0x3b4440,
    roughness: 0.65,
    metalness: 0.2
  });
  disposables.push(pinGeo, pinMat);

  // Shared ground contact ring
  const baseGeo = new THREE.RingGeometry(0.06, 0.11, 16);
  baseGeo.rotateX(-Math.PI / 2);
  const baseMat = new THREE.MeshBasicMaterial({
    color: 0x171d1b,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide
  });
  disposables.push(baseGeo, baseMat);

  // Copper selection halo ring (single instance, shown only on selected/hovered record)
  const haloGeo = new THREE.RingGeometry(0.24, 0.34, 32);
  haloGeo.rotateX(-Math.PI / 2);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xc75b39,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.visible = false;
  group.add(haloMesh);
  disposables.push(haloGeo, haloMat);

  const items = [];
  const spriteById = new Map();
  const pickTargets = [];

  const pinInst = new THREE.InstancedMesh(pinGeo, pinMat, Math.max(1, records.length));
  const baseInst = new THREE.InstancedMesh(baseGeo, baseMat, Math.max(1, records.length));
  group.add(pinInst, baseInst);

  const dummy = new THREE.Object3D();

  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    const pt = projection.projectPointToSurface(rec.lng, rec.lat);
    if (!pt.inside) continue;

    const mat = new THREE.SpriteMaterial({
      map: textures[rec.type] || textures.Unknown,
      transparent: true,
      depthTest: true,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(pt.x, pt.y + 0.29, pt.z);
    sprite.scale.set(0.56, 0.56, 1);
    sprite.userData = { hospitalId: rec.id, index: i };
    group.add(sprite);
    disposables.push(mat);

    const item = {
      id: rec.id,
      record: rec,
      index: i,
      x: pt.x,
      y: pt.y,
      z: pt.z,
      sprite,
      mat,
      visible: true,
      stagger: (i / Math.max(1, records.length - 1)) * 0.45,
      scaleCur: 0.001
    };
    items.push(item);
    spriteById.set(rec.id, item);
    pickTargets.push(sprite);
  }

  let selectedId = null;
  let hoveredId = null;
  let activeCategory = 'All';

  function syncState(snap) {
    activeCategory = snap.category || 'All';
    selectedId = snap.selectedId || null;
    hoveredId = snap.hoveredId || null;

    for (const item of items) {
      const visible = activeCategory === 'All' || item.record.type === activeCategory;
      item.visible = visible;
      item.sprite.visible = visible;
    }
  }

  function update(dt, revealProgress, reducedMotion) {
    const damp = reducedMotion ? 1 : 1 - Math.exp(-9.5 * dt);

    for (const item of items) {
      if (!item.visible) {
        dummy.position.set(item.x, -50, item.z);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        pinInst.setMatrixAt(item.index, dummy.matrix);
        baseInst.setMatrixAt(item.index, dummy.matrix);
        continue;
      }

      const localReveal = reducedMotion
        ? 1
        : Math.max(0, Math.min(1, (revealProgress - item.stagger) / 0.4));
      const eased = 1 - Math.pow(1 - localReveal, 3);

      const isSelected = item.id === selectedId;
      const isHovered = item.id === hoveredId;

      // Subtle, restrained sizing: ~18-22px normal, ~1.12x hovered, ~1.34x selected
      const targetScale = 0.63 * eased * (isSelected ? 1.34 : isHovered ? 1.12 : 1.0);
      item.scaleCur += (targetScale - item.scaleCur) * damp;
      const s = Math.max(0.001, item.scaleCur);

      const lift = isSelected ? 0.38 : isHovered ? 0.34 : 0.3;
      item.sprite.position.set(item.x, item.y + lift * eased, item.z);
      item.sprite.scale.set(s, s, 1);
      item.sprite.renderOrder = isSelected ? 20 : isHovered ? 15 : 5;
      item.mat.opacity = selectedId && !isSelected ? 0.72 : 1.0;

      // Ground pin foot
      dummy.position.set(item.x, item.y + 0.01, item.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, Math.max(0.001, eased), 1);
      dummy.updateMatrix();
      pinInst.setMatrixAt(item.index, dummy.matrix);

      // Ground contact ring
      dummy.position.set(item.x, item.y + 0.026, item.z);
      dummy.scale.set(eased, eased, eased);
      dummy.updateMatrix();
      baseInst.setMatrixAt(item.index, dummy.matrix);
    }

    pinInst.instanceMatrix.needsUpdate = true;
    baseInst.instanceMatrix.needsUpdate = true;

    // Precision Copper selection/hover halo ring
    const activeItem =
      (selectedId && spriteById.get(selectedId)) ||
      (hoveredId && spriteById.get(hoveredId)) ||
      null;

    if (activeItem && activeItem.visible) {
      haloMesh.visible = true;
      haloMesh.position.set(activeItem.x, activeItem.y + 0.036, activeItem.z);
      const hs = activeItem.id === selectedId ? 1.18 : 0.96;
      haloMesh.scale.set(hs, hs, hs);
    } else {
      haloMesh.visible = false;
    }
  }

  function getItemById(id) {
    return spriteById.get(id) || null;
  }

  function dispose() {
    for (const d of disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
  }

  return {
    group,
    items,
    pickTargets,
    syncState,
    update,
    getItemById,
    dispose
  };
}
