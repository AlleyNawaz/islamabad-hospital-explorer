/**
 * Single Reusable Three.js Scene & Scheduler for Architectural Atlas.
 *
 * Uses strictly ONE WebGLRenderer shared cleanly between the Hero model shell (light ivory)
 * and the Interactive Atlas Exhibit shell (deep forest #122F29). When neither shell is
 * visible or when the tab is hidden / motion is paused, continuous rendering stops completely.
 */

import * as THREE from '/assets/vendor/three/three.module.min.js';
import { buildArchitecturalTerrain } from './terrain.js';
import { createHospitalMarkers } from './markers.js';
import { createAtlasCameraController } from './camera.js';

export function isWebGLAvailable() {
  try {
    const c = document.createElement('canvas');
    const gl =
      c.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      c.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch (_err) {
    return false;
  }
}

export function createArchitecturalAtlasScene(options) {
  const {
    heroShellEl,
    atlasShellEl,
    dem,
    vectors,
    store,
    isReducedMotion,
    onHoverTooltip,
    onStatusChange
  } = options;

  if (!heroShellEl || !isWebGLAvailable()) {
    if (typeof onStatusChange === 'function') onStatusChange('fallback');
    return null;
  }

  const isLowTier = window.matchMedia('(max-width: 820px)').matches;
  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'atlas-webgl-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (_err) {
    if (typeof onStatusChange === 'function') onStatusChange('fallback');
    return null;
  }

  let dprCap = isLowTier ? 1.25 : 1.5;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = !isLowTier;
  if (!isLowTier) {
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.background = null;

  const camera = new THREE.PerspectiveCamera(36, 1.22, 0.5, 140);

  // Daylight architectural exhibition lighting rig (raking warm key from upper-left + soft sky fill)
  const hemiLight = new THREE.HemisphereLight(0xfbfaf5, 0xc2c6ba, 0.96);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff7e8, 1.72);
  keyLight.position.set(-18, 16, 15);
  if (!isLowTier) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 6;
    keyLight.shadow.camera.far = 56;
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    keyLight.shadow.bias = -0.0008;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xd4e2dc, 0.58);
  rimLight.position.set(16, 11, -15);
  scene.add(rimLight);

  const terrain = buildArchitecturalTerrain(THREE, dem, vectors, { isLowTier });
  scene.add(terrain.group);

  const cameraCtrl = createAtlasCameraController(THREE, camera, terrain.bounds);

  let markers = null;
  let activeHost = 'hero'; // hero | atlas | none
  let activeShell = heroShellEl;
  let atlasPreset = 'overview'; // overview | top
  let reduced = Boolean(isReducedMotion());
  let disposed = false;
  let contextLost = false;
  let rafId = 0;
  let lastTimestamp = performance.now();
  let totalElapsed = 0;
  let revealElapsed = reduced ? 1.0 : 0;
  let heroVisibleRatio = 1;
  let atlasVisibleRatio = 0;
  let frameSamples = [];

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let pointerDownX = 0;
  let pointerDownY = 0;

  function mountInto(targetName) {
    const nextShell = targetName === 'atlas' && atlasShellEl ? atlasShellEl : heroShellEl;
    if (activeShell === nextShell && canvas.parentElement === nextShell) return;

    // Reveal static poster in previous shell before moving canvas
    if (activeShell && activeShell !== nextShell) {
      activeShell.classList.remove('is-webgl-live');
    }

    activeHost = targetName;
    activeShell = nextShell;
    nextShell.appendChild(canvas);

    const isDark = targetName === 'atlas';
    hemiLight.intensity = isDark ? 0.96 : 0.96;
    keyLight.intensity = isDark ? 1.66 : 1.72;
    terrain.setExhibitTheme(isDark ? 'dark' : 'light');

    syncCameraMode(true);
    resizeToActiveShell();
    renderSingleFrame(0.016);
    nextShell.classList.add('is-webgl-live');
  }

  function syncCameraMode(immediate = false) {
    if (activeHost === 'hero') {
      cameraCtrl.setMode('hero', { immediate });
      return;
    }
    const snap = store.getSnapshot();
    if (snap.selectedId && markers) {
      const item = markers.getItemById(snap.selectedId);
      if (item && item.visible) {
        cameraCtrl.setMode('exhibit-focus', {
          focusPoint: { x: item.x, y: item.y, z: item.z },
          immediate
        });
        return;
      }
    }
    cameraCtrl.setMode(atlasPreset === 'top' ? 'exhibit-top' : 'exhibit-overview', { immediate });
  }

  function resizeToActiveShell() {
    if (!activeShell || disposed || contextLost) return;
    const rect = activeShell.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function renderSingleFrame(dt) {
    if (disposed || contextLost || !activeShell) return;
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));

    if (!reduced) {
      totalElapsed += clampedDt;
      revealElapsed = Math.min(1.0, revealElapsed + clampedDt);
    } else {
      revealElapsed = 1.0;
    }

    const allowPointer = activeHost === 'hero' && !isCoarsePointer && !reduced;
    cameraCtrl.update(totalElapsed, clampedDt, camera.aspect, reduced, allowPointer);

    if (markers) {
      markers.update(clampedDt, Math.min(1, revealElapsed / 0.72), reduced);
    }

    renderer.render(scene, camera);
  }

  function loop(now) {
    if (disposed || contextLost || document.hidden || activeHost === 'none' || reduced) {
      rafId = 0;
      return;
    }

    const dt = (now - lastTimestamp) / 1000;
    lastTimestamp = now;

    // Adaptive DPR safeguard if sustained frame cost exceeds budget on low-end GPUs
    frameSamples.push(dt * 1000);
    if (frameSamples.length >= 45) {
      const avg = frameSamples.reduce((a, b) => a + b, 0) / frameSamples.length;
      if (avg > 42 && dprCap > 1.0) {
        dprCap = 1.0;
        resizeToActiveShell();
      }
      frameSamples = [];
    }

    renderSingleFrame(dt);
    rafId = window.requestAnimationFrame(loop);
  }

  function startLoop() {
    if (disposed || contextLost || document.hidden || activeHost === 'none') return;
    if (reduced) {
      renderSingleFrame(0.016);
      return;
    }
    if (!rafId) {
      lastTimestamp = performance.now();
      rafId = window.requestAnimationFrame(loop);
    }
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function attachRecords(records) {
    if (disposed) return;
    if (markers) {
      scene.remove(markers.group);
      markers.dispose();
      markers = null;
    }
    markers = createHospitalMarkers(THREE, records, terrain.projection);
    markers.syncState(store.getSnapshot());
    scene.add(markers.group);
    syncCameraMode(reduced);
    renderSingleFrame(0.016);
  }

  // Subscribe to single selection/filter store
  const unsubscribe = store.subscribe((snap, reason) => {
    if (reason === 'loaded') {
      attachRecords(snap.records);
      return;
    }
    if (markers) {
      markers.syncState(snap);
    }
    if (reason.startsWith('select:') || reason === 'filter') {
      syncCameraMode(reduced);
      if (reduced) {
        renderSingleFrame(0.016);
      } else {
        startLoop();
      }
    } else if (reason === 'hover' && reduced) {
      renderSingleFrame(0.016);
    }
  });

  // If dataset already loaded before scene finished mounting
  const initialSnap = store.getSnapshot();
  if (initialSnap.status === 'ready') {
    attachRecords(initialSnap.records);
  }

  // Observe both shells so the single WebGLRenderer lives in whichever one is visible
  function evaluateVisibleHost() {
    if (disposed || contextLost) return;
    if (atlasVisibleRatio > 0.28 && atlasVisibleRatio >= heroVisibleRatio) {
      mountInto('atlas');
      startLoop();
    } else if (heroVisibleRatio > 0.12) {
      mountInto('hero');
      startLoop();
    } else {
      activeHost = 'none';
      stopLoop();
    }
  }

  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.target === heroShellEl) heroVisibleRatio = entry.intersectionRatio;
        if (entry.target === atlasShellEl) atlasVisibleRatio = entry.intersectionRatio;
      }
      evaluateVisibleHost();
    },
    { threshold: [0, 0.15, 0.3, 0.6] }
  );
  visibilityObserver.observe(heroShellEl);
  if (atlasShellEl) visibilityObserver.observe(atlasShellEl);

  const resizeObserver = new ResizeObserver(() => {
    resizeToActiveShell();
    if (reduced) renderSingleFrame(0.016);
  });
  resizeObserver.observe(heroShellEl);
  if (atlasShellEl) resizeObserver.observe(atlasShellEl);

  // Subtle hero scroll mapping (local hero progress 0 -> 1, no document hijack)
  function handleScroll() {
    if (disposed || contextLost || activeHost !== 'hero') return;
    const heroSec = document.getElementById('hero');
    if (!heroSec) return;
    const rect = heroSec.getBoundingClientRect();
    const total = Math.max(1, rect.height);
    const progress = Math.max(0, Math.min(1, -rect.top / total));
    cameraCtrl.setHeroScrollProgress(progress);
    if (reduced) renderSingleFrame(0.016);
  }

  // Raycast helper using exact canvas bounding rect
  function pickAtClient(clientX, clientY) {
    if (!markers || markers.pickTargets.length === 0 || disposed || contextLost) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(markers.pickTargets, false);
    for (const hit of hits) {
      if (hit.object && hit.object.visible && hit.object.userData && hit.object.userData.hospitalId) {
        return hit.object.userData.hospitalId;
      }
    }
    return null;
  }

  function handleCanvasPointerMove(event) {
    if (isCoarsePointer || disposed || contextLost) return;
    const rect = canvas.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    cameraCtrl.setPointer(nx, ny);

    const hitId = pickAtClient(event.clientX, event.clientY);
    store.setHovered(hitId);
    canvas.style.cursor = hitId ? 'pointer' : 'default';

    if (typeof onHoverTooltip === 'function') {
      if (hitId) {
        const item = markers && markers.getItemById(hitId);
        onHoverTooltip(item ? item.record : null, event.clientX - rect.left, event.clientY - rect.top, activeHost);
      } else {
        onHoverTooltip(null, 0, 0, activeHost);
      }
    }
  }

  function handleCanvasPointerLeave() {
    cameraCtrl.resetPointer();
    store.setHovered(null);
    canvas.style.cursor = 'default';
    if (typeof onHoverTooltip === 'function') onHoverTooltip(null, 0, 0, activeHost);
  }

  function handleCanvasPointerDown(event) {
    pointerDownX = event.clientX;
    pointerDownY = event.clientY;
  }

  function handleCanvasClick(event) {
    if (disposed || contextLost) return;
    if (Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY) > 8) return;
    const hitId = pickAtClient(event.clientX, event.clientY);
    if (hitId) {
      store.selectHospital(hitId, 'canvas');
    }
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      stopLoop();
    } else {
      evaluateVisibleHost();
    }
  }

  function handleContextLost(event) {
    event.preventDefault();
    contextLost = true;
    stopLoop();
    if (heroShellEl) heroShellEl.classList.remove('is-webgl-live');
    if (atlasShellEl) atlasShellEl.classList.remove('is-webgl-live');
    if (typeof onStatusChange === 'function') onStatusChange('context-lost');
  }

  function handleContextRestored() {
    contextLost = false;
    if (activeShell) activeShell.classList.add('is-webgl-live');
    if (typeof onStatusChange === 'function') onStatusChange('ready');
    startLoop();
  }

  window.addEventListener('scroll', handleScroll, { passive: true });
  document.addEventListener('visibilitychange', handleVisibilityChange);
  canvas.addEventListener('pointermove', handleCanvasPointerMove, { passive: true });
  canvas.addEventListener('pointerleave', handleCanvasPointerLeave);
  canvas.addEventListener('pointerdown', handleCanvasPointerDown, { passive: true });
  canvas.addEventListener('click', handleCanvasClick);
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);

  // Initial mount into Hero shell
  mountInto('hero');
  if (typeof onStatusChange === 'function') onStatusChange('ready');
  startLoop();

  function setReducedMotion(nextReduced) {
    reduced = Boolean(nextReduced);
    if (reduced) {
      stopLoop();
      revealElapsed = 1.0;
      renderSingleFrame(0.016);
    } else {
      startLoop();
    }
  }

  function setAtlasPreset(presetName) {
    atlasPreset = presetName === 'top' ? 'top' : 'overview';
    if (presetName === 'reset') {
      atlasPreset = 'overview';
      store.selectHospital(null, 'reset');
    }
    syncCameraMode(reduced);
    if (reduced) renderSingleFrame(0.016);
    else startLoop();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopLoop();
    unsubscribe();
    visibilityObserver.disconnect();
    resizeObserver.disconnect();
    window.removeEventListener('scroll', handleScroll);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    canvas.removeEventListener('pointermove', handleCanvasPointerMove);
    canvas.removeEventListener('pointerleave', handleCanvasPointerLeave);
    canvas.removeEventListener('pointerdown', handleCanvasPointerDown);
    canvas.removeEventListener('click', handleCanvasClick);
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored);
    if (canvas.parentElement) canvas.parentElement.removeChild(canvas);

    terrain.dispose();
    if (markers) markers.dispose();
    renderer.dispose();
  }

  window.addEventListener('pagehide', dispose, { once: true });

  return {
    setReducedMotion,
    setAtlasPreset,
    getTelemetry: () => ({
      webglReady: !contextLost && !disposed,
      activeHost,
      cameraMode: cameraCtrl.getMode(),
      markerCount: markers ? markers.items.length : 0,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      dpr: renderer.getPixelRatio(),
      reducedMotion: reduced
    }),
    dispose
  };
}
