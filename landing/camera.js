/**
 * Single Camera Rig Controller for Architectural Atlas.
 * Computes safe framing from the model's exact 3D bounding box so the raised limestone
 * slab, Margalla Hills crest, shadows, and hospital markers stay cleanly framed on
 * every desktop, tablet, mobile, and ultrawide viewport without cropping.
 */

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function createAtlasCameraController(THREE, camera, modelBounds) {
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  modelBounds.getCenter(center);
  modelBounds.getSize(size);
  const boundingRadius = Math.hypot(size.x * 0.5, size.z * 0.5) * 1.06;

  // One canonical camera state (spherical coordinates around target)
  const curTarget = new THREE.Vector3(center.x, 0.15, center.z);
  const dstTarget = curTarget.clone();

  let curYaw = degToRad(-38);
  let curElev = degToRad(36);
  let curDistMult = 1.04;

  let dstYaw = curYaw;
  let dstElev = curElev;
  let dstDistMult = curDistMult;

  let pointerX = 0;
  let pointerY = 0;
  let smoothPointerX = 0;
  let smoothPointerY = 0;

  let mode = 'hero'; // hero | exhibit-overview | exhibit-top | exhibit-focus
  let focusWorldPos = null;
  let heroScrollProgress = 0;
  let entranceElapsed = 0;

  const camPos = new THREE.Vector3();

  function computeBaseDistance(aspect) {
    const vFov = degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.5, aspect));
    const minHalfFov = Math.min(vFov / 2, hFov / 2);
    // Keep entire raised architectural slab occupying ~82-88% of canvas shell with shadow margin
    return (boundingRadius / Math.sin(minHalfFov)) * 0.85;
  }

  function setMode(nextMode, options = {}) {
    mode = nextMode;
    if (options.focusPoint) {
      focusWorldPos = options.focusPoint;
    } else if (nextMode !== 'exhibit-focus') {
      focusWorldPos = null;
    }
    if (options.immediate) {
      applyTargets(0, true);
    }
  }

  function setHeroScrollProgress(progress) {
    heroScrollProgress = Math.max(0, Math.min(1, progress));
  }

  function setPointer(nx, ny) {
    pointerX = Math.max(-1, Math.min(1, nx));
    pointerY = Math.max(-1, Math.min(1, ny));
  }

  function resetPointer() {
    pointerX = 0;
    pointerY = 0;
  }

  function applyTargets(elapsed, reducedMotion) {
    if (mode === 'hero') {
      // Gentle entrance settle (<= 4 deg over 680ms) + restrained hero scroll yaw (<= 10 deg)
      const settle = reducedMotion ? 1 : Math.min(1, entranceElapsed / 0.72);
      const settleEase = 1 - Math.pow(1 - settle, 3);
      const settleOffset = (1 - settleEase) * degToRad(-4.0);
      const scrollYaw = reducedMotion ? 0 : heroScrollProgress * degToRad(10.0);
      const scrollElev = reducedMotion ? 0 : heroScrollProgress * degToRad(4.5);
      const scrollDist = reducedMotion ? 0 : heroScrollProgress * -0.08;
      // Subtle slow idle orbit (max +/-2.4 deg over 14s cycle)
      const idleYaw = reducedMotion ? 0 : Math.sin(elapsed * 0.44) * degToRad(2.4);

      dstTarget.set(center.x, 0.22, center.z - 0.12);
      dstYaw = degToRad(-36) + settleOffset + scrollYaw + idleYaw;
      dstElev = degToRad(32.5) + scrollElev;
      dstDistMult = 1.0 + scrollDist;
    } else if (mode === 'exhibit-top') {
      dstTarget.set(center.x, 0.1, center.z);
      dstYaw = degToRad(-6);
      dstElev = degToRad(74);
      dstDistMult = 0.98;
    } else if (mode === 'exhibit-focus' && focusWorldPos) {
      // Gently bias target toward selected hospital while keeping entire slab cleanly framed
      dstTarget.set(
        center.x + (focusWorldPos.x - center.x) * 0.18,
        focusWorldPos.y + 0.1,
        center.z + (focusWorldPos.z - center.z) * 0.16
      );
      dstYaw = degToRad(-33);
      dstElev = degToRad(36.5);
      dstDistMult = 0.99;
    } else {
      // exhibit-overview
      const idleYaw = reducedMotion ? 0 : Math.sin(elapsed * 0.36) * degToRad(2.0);
      dstTarget.set(center.x, 0.2, center.z - 0.1);
      dstYaw = degToRad(-40) + idleYaw;
      dstElev = degToRad(33.5);
      dstDistMult = 1.0;
    }
  }

  function update(elapsed, dt, aspect, reducedMotion, allowPointer) {
    if (!reducedMotion) {
      entranceElapsed = Math.min(1.0, entranceElapsed + dt);
    } else {
      entranceElapsed = 1.0;
    }

    applyTargets(elapsed, reducedMotion);

    const pDamp = reducedMotion ? 1 : 1 - Math.exp(-5.0 * dt);
    const tx = allowPointer && !reducedMotion ? pointerX : 0;
    const ty = allowPointer && !reducedMotion ? pointerY : 0;
    smoothPointerX += (tx - smoothPointerX) * pDamp;
    smoothPointerY += (ty - smoothPointerY) * pDamp;

    const finalYaw = dstYaw + smoothPointerX * degToRad(2.4);
    const finalElev = Math.max(
      degToRad(24),
      Math.min(degToRad(82), dstElev - smoothPointerY * degToRad(1.8))
    );

    const damp = reducedMotion ? 1 : 1 - Math.exp(-6.2 * dt);
    curTarget.lerp(dstTarget, damp);
    curYaw += (finalYaw - curYaw) * damp;
    curElev += (finalElev - curElev) * damp;
    curDistMult += (dstDistMult - curDistMult) * damp;

    const dist = computeBaseDistance(aspect) * curDistMult;
    const horiz = dist * Math.cos(curElev);

    camPos.set(
      curTarget.x + horiz * Math.sin(curYaw),
      curTarget.y + dist * Math.sin(curElev),
      curTarget.z + horiz * Math.cos(curYaw)
    );

    camera.position.copy(camPos);
    camera.lookAt(curTarget);
  }

  function isSettled() {
    return (
      Math.abs(dstYaw - curYaw) < 0.001 &&
      Math.abs(dstElev - curElev) < 0.001 &&
      Math.abs(dstDistMult - curDistMult) < 0.001 &&
      curTarget.distanceTo(dstTarget) < 0.005
    );
  }

  return {
    setMode,
    setHeroScrollProgress,
    setPointer,
    resetPointer,
    update,
    isSettled,
    getMode: () => mode
  };
}
