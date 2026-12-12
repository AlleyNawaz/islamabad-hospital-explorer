/**
 * Main Three.js Scene Orchestrator for Islamabad Hospital Explorer Landing Page.
 * Progressive initialization, adaptive DPR, pointer raycasting on real hospital beacons,
 * visibility/reduced-motion pause, WebGL context-loss fallback, and full GPU disposal.
 */

import * as THREE from '/assets/vendor/three/three.module.min.js';
import { buildTerrainGroup } from './terrain.js';
import { buildMarkersController, fetchVerifiedHospitals } from './markers.js';
import { createCameraRig } from './camera.js';

export function isWebGLAvailable() {
  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      testCanvas.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch (_err) {
    return false;
  }
}

export function createLandingScene(options) {
  const {
    stageEl,
    canvasEl,
    isReducedMotion,
    onChapterChange,
    onMarkerSelect,
    onReady,
    onFallback
  } = options;

  if (!stageEl || !canvasEl || !isWebGLAvailable()) {
    if (typeof onFallback === 'function') onFallback('webgl-unavailable');
    return null;
  }

  const isMobile = window.matchMedia('(max-width: 820px)').matches;
  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvasEl,
      antialias: !isMobile,
      alpha: false,
      powerPreference: 'high-performance'
    });
  } catch (_err) {
    if (typeof onFallback === 'function') onFallback('renderer-init-failed');
    return null;
  }

  const maxDpr = isMobile ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x081817);
  scene.fog = new THREE.FogExp2(0x081817, 0.0235);

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 46 : 39,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.2,
    120
  );

  // Sculptural 3-point nocturnal cartographic lighting
  const hemiLight = new THREE.HemisphereLight(0x4a7d6f, 0x061211, 0.88);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xeef7f3, 1.55);
  keyLight.position.set(16, 22, 12);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x8bdcc0, 1.15);
  rimLight.position.set(-14, 11, -18);
  scene.add(rimLight);

  const terrain = buildTerrainGroup(THREE, { isMobile });
  scene.add(terrain.group);

  const cameraRig = createCameraRig(THREE, camera, { isMobile });

  let markers = null;
  let disposed = false;
  let contextLost = false;
  let rafId = 0;
  let lastChapter = '';
  let reduced = Boolean(isReducedMotion());
  let revealElapsed = reduced ? 1.4 : 0;
  let lastTimestamp = performance.now();
  let totalElapsed = 0;

  // Pre-allocated raycasting objects for desktop marker interaction
  const raycaster = new THREE.Raycaster();
  const ndcPointer = new THREE.Vector2(-99, -99);
  let pointerDownX = 0;
  let pointerDownY = 0;

  // Load verified hospital dataset asynchronously without blocking hero display
  fetchVerifiedHospitals('/data/hospitals.geojson')
    .then((features) => {
      if (disposed) return;
      markers = buildMarkersController(THREE, features);
      scene.add(markers.group);
      if (reduced) {
        renderSingleStaticFrame();
      }
    })
    .catch((err) => {
      if (window.console && typeof window.console.warn === 'function') {
        window.console.warn('Landing 3D markers skipped:', err.message);
      }
    });

  function renderFrame(dt) {
    if (disposed || contextLost) return;

    if (!reduced) {
      totalElapsed += dt;
      revealElapsed = Math.min(1.4, revealElapsed + dt);
    } else {
      revealElapsed = 1.4;
    }

    const revealProgress = Math.min(1, revealElapsed / 1.35);
    const camState = cameraRig.update(totalElapsed, dt, reduced);

    terrain.setContourBoost(camState.contourBoost);
    terrain.updateReveal(revealProgress);

    if (markers) {
      markers.update(totalElapsed, dt, revealProgress, camState.markerEmphasis, reduced);
    }

    if (camState.chapterId !== lastChapter) {
      lastChapter = camState.chapterId;
      stageEl.setAttribute('data-chapter', lastChapter);
      if (typeof onChapterChange === 'function') {
        onChapterChange(lastChapter);
      }
    }

    renderer.render(scene, camera);
  }

  function renderSingleStaticFrame() {
    renderFrame(0.016);
  }

  function loop(now) {
    if (disposed || contextLost || document.hidden || reduced) {
      rafId = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
    lastTimestamp = now;
    renderFrame(dt);
    rafId = window.requestAnimationFrame(loop);
  }

  function startLoop() {
    if (disposed || contextLost || document.hidden) return;
    if (reduced) {
      renderSingleStaticFrame();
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

  function handleResize() {
    if (disposed || contextLost) return;
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(w, h, false);
    if (reduced) {
      renderSingleStaticFrame();
    }
  }

  function handleScroll() {
    if (reduced && !disposed && !contextLost) {
      renderSingleStaticFrame();
    }
  }

  function pickAtClientPoint(clientX, clientY) {
    if (!markers || markers.pickTargets.length === 0 || disposed || contextLost) return -1;
    ndcPointer.x = (clientX / window.innerWidth) * 2 - 1;
    ndcPointer.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndcPointer, camera);
    const hits = raycaster.intersectObjects(markers.pickTargets, false);
    if (hits.length > 0 && typeof hits[0].instanceId === 'number') {
      return hits[0].instanceId;
    }
    return -1;
  }

  function handlePointerMove(event) {
    if (isCoarsePointer || disposed || contextLost) return;
    const nx = (event.clientX / window.innerWidth) * 2 - 1;
    const ny = (event.clientY / window.innerHeight) * 2 - 1;
    cameraRig.setPointer(nx, ny);

    // Only raycast when cursor is over open scene canvas (not over UI controls/panels)
    const targetTag = event.target && event.target.closest
      ? event.target.closest('a, button, header, footer, .connected-panel, .capability-detail, .preview-frame, .scene-inspector, .mobile-drawer')
      : null;

    if (targetTag) {
      if (markers) markers.setHoveredIndex(-1);
      stageEl.classList.remove('is-hovering-marker');
      return;
    }

    const hitIdx = pickAtClientPoint(event.clientX, event.clientY);
    if (markers) {
      markers.setHoveredIndex(hitIdx);
    }
    stageEl.classList.toggle('is-hovering-marker', hitIdx !== -1);
    if (reduced) {
      renderSingleStaticFrame();
    }
  }

  function handlePointerDown(event) {
    pointerDownX = event.clientX;
    pointerDownY = event.clientY;
  }

  function handleClick(event) {
    if (disposed || contextLost) return;
    const moveDist = Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY);
    if (moveDist > 8) return;

    const overUi = event.target && event.target.closest
      ? event.target.closest('a, button, header, footer, .connected-panel, .capability-detail, .preview-frame, .scene-inspector, .mobile-drawer')
      : null;
    if (overUi) return;

    const hitIdx = pickAtClientPoint(event.clientX, event.clientY);
    if (hitIdx !== -1 && markers) {
      markers.setSelectedIndex(hitIdx);
      const item = markers.getItem(hitIdx);
      if (item && typeof onMarkerSelect === 'function') {
        onMarkerSelect(item.feature);
      }
      if (reduced) renderSingleStaticFrame();
    }
  }

  function handleVisibility() {
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
    }
  }

  function handleContextLost(event) {
    event.preventDefault();
    contextLost = true;
    stopLoop();
    stageEl.classList.remove('is-webgl-ready');
    if (typeof onFallback === 'function') onFallback('context-lost');
  }

  function handleContextRestored() {
    contextLost = false;
    stageEl.classList.add('is-webgl-ready');
    startLoop();
  }

  window.addEventListener('resize', handleResize, { passive: true });
  window.addEventListener('scroll', handleScroll, { passive: true });
  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('pointerdown', handlePointerDown, { passive: true });
  window.addEventListener('click', handleClick);
  document.addEventListener('visibilitychange', handleVisibility);
  canvasEl.addEventListener('webglcontextlost', handleContextLost);
  canvasEl.addEventListener('webglcontextrestored', handleContextRestored);

  // Render initial frame and transition smoothly from static SVG fallback to live WebGL
  renderSingleStaticFrame();
  stageEl.classList.add('is-webgl-ready');
  if (typeof onReady === 'function') onReady();
  startLoop();

  function setReducedMotion(nextReduced) {
    reduced = Boolean(nextReduced);
    if (reduced) {
      stopLoop();
      revealElapsed = 1.4;
      renderSingleStaticFrame();
    } else {
      startLoop();
    }
  }

  function setRegionFocus(regionKey) {
    cameraRig.setRegionOverride(regionKey === 'all' ? null : regionKey);
    if (markers) markers.setRegionFocus(regionKey);
    if (reduced) renderSingleStaticFrame();
  }

  function setHighlightCategory(category) {
    if (markers) markers.setHighlightCategory(category);
    if (reduced) renderSingleStaticFrame();
  }

  function clearSelectedMarker() {
    if (markers) {
      markers.setSelectedIndex(-1);
      if (reduced) renderSingleStaticFrame();
    }
  }

  function triggerLaunchDive() {
    cameraRig.triggerLaunchDive();
    if (reduced) {
      renderSingleStaticFrame();
    } else {
      startLoop();
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopLoop();
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('scroll', handleScroll);
    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerdown', handlePointerDown);
    window.removeEventListener('click', handleClick);
    document.removeEventListener('visibilitychange', handleVisibility);
    canvasEl.removeEventListener('webglcontextlost', handleContextLost);
    canvasEl.removeEventListener('webglcontextrestored', handleContextRestored);

    terrain.dispose();
    if (markers) markers.dispose();
    renderer.dispose();
  }

  window.addEventListener('pagehide', dispose, { once: true });

  return {
    setReducedMotion,
    setRegionFocus,
    setHighlightCategory,
    clearSelectedMarker,
    triggerLaunchDive,
    getStatus: () => ({
      webglReady: stageEl.classList.contains('is-webgl-ready'),
      markerCount: markers ? markers.count : 0,
      chapter: cameraRig.getActiveChapter(),
      reducedMotion: reduced
    }),
    dispose
  };
}
