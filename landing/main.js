/**
 * Entrypoint for Islamabad Hospital Explorer landing page (/).
 * Mounts UI interactions immediately and initializes Three.js progressively.
 */

import { initLandingInteractions } from './animations.js';
import { createLandingScene } from './scene.js';

const stageEl = document.getElementById('scene-stage');
const canvasEl = document.getElementById('scene-canvas');
const inspectorEl = document.getElementById('scene-inspector');
const inspectorType = document.getElementById('inspector-type');
const inspectorName = document.getElementById('inspector-name');
const inspectorAddress = document.getElementById('inspector-address');
const inspectorCoords = document.getElementById('inspector-coords');
const inspectorCloseBtn = document.getElementById('inspector-close-btn');
const sceneHintEl = document.getElementById('scene-hint-note');

let sceneApi = null;

function closeInspector() {
  if (inspectorEl) {
    inspectorEl.hidden = true;
  }
  if (sceneApi) {
    sceneApi.clearSelectedMarker();
  }
}

function showInspector(feature) {
  if (!inspectorEl || !feature || !feature.properties || !feature.geometry) return;
  const props = feature.properties;
  const [lng, lat] = feature.geometry.coordinates;

  if (inspectorType) {
    inspectorType.textContent = `${props.hospital_type || 'Unknown'} hospital`;
    inspectorType.setAttribute('data-type', props.hospital_type || 'Unknown');
  }
  if (inspectorName) {
    inspectorName.textContent = props.hospital_name;
  }
  if (inspectorAddress) {
    const sectorText = props.sector ? `${props.sector} - ` : '';
    inspectorAddress.textContent = props.address || `${sectorText}Islamabad`;
  }
  if (inspectorCoords) {
    inspectorCoords.textContent = `${lat.toFixed(5)}° N, ${lng.toFixed(5)}° E`;
  }

  inspectorEl.hidden = false;
}

if (inspectorCloseBtn) {
  inspectorCloseBtn.addEventListener('click', closeInspector);
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && inspectorEl && !inspectorEl.hidden) {
    closeInspector();
  }
});

// Initialize UI interactions immediately without waiting for WebGL
const ui = initLandingInteractions({
  onReducedMotionChange: (nextReduced) => {
    if (sceneApi) sceneApi.setReducedMotion(nextReduced);
  },
  onRegionFocusChange: (regionKey) => {
    if (sceneApi) sceneApi.setRegionFocus(regionKey);
  },
  onCapabilityHighlight: (category) => {
    if (sceneApi) sceneApi.setHighlightCategory(category);
  },
  onLaunchTransition: () => {
    if (sceneApi) sceneApi.triggerLaunchDive();
  }
});

// Initialize Three.js scene progressively; leaves handcrafted SVG relief visible if WebGL is unavailable
sceneApi = createLandingScene({
  stageEl,
  canvasEl,
  isReducedMotion: () => ui.isReducedMotion(),
  onMarkerSelect: (feature) => {
    showInspector(feature);
  },
  onReady: () => {
    if (sceneHintEl) {
      sceneHintEl.textContent =
        'Stylized cartographic relief illustration · 23 verified WGS84 hospital pins (click any marker to inspect)';
    }
  },
  onFallback: () => {
    if (sceneHintEl) {
      sceneHintEl.textContent =
        'Static topographic illustration · 23 verified WGS84 hospital positions across Islamabad';
    }
  }
});

// Expose read-only diagnostics for automated verification
window.__IHE_LANDING__ = {
  getSceneStatus: () =>
    sceneApi
      ? sceneApi.getStatus()
      : { webglReady: false, markerCount: 0, chapter: 'hero', reducedMotion: ui.isReducedMotion() }
};
