/**
 * Main entry point for the Islamabad Hospital Explorer Architectural Atlas landing page.
 * Coordinates dataset loading, dynamic provenance counts, accessible Atlas Exhibit controls,
 * mobile navigation disclosure, motion preferences, and the single reusable 3D scene.
 */

import { loadHospitalDataset, loadTerrainAssets, createAtlasStore } from './data.js';
import { createMotionController } from './motion.js';
import { createArchitecturalAtlasScene, isWebGLAvailable } from './scene.js';

function shapeClassForType(type) {
  if (type === 'Public') return 'shape-dot shape-public';
  if (type === 'Private') return 'shape-dot shape-private';
  return 'shape-dot shape-unknown';
}

function formatCoord(lat, lng) {
  return `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`;
}

function initMobileMenu() {
  const toggleBtn = document.getElementById('mobile-menu-toggle');
  const panel = document.getElementById('mobile-nav-panel');
  if (!toggleBtn || !panel) return;

  function setOpen(open, restoreFocus = false) {
    toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    panel.hidden = !open;
    if (!open && restoreFocus) {
      toggleBtn.focus();
    }
  }

  toggleBtn.addEventListener('click', () => {
    const isOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
    setOpen(!isOpen, false);
  });

  panel.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (link) {
      setOpen(false, false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggleBtn.getAttribute('aria-expanded') === 'true') {
      setOpen(false, true);
    }
  });
}

function renderProvenance(snap) {
  const totalEl = document.getElementById('prov-total');
  const pubEl = document.getElementById('prov-public');
  const privEl = document.getElementById('prov-private');
  const unkEl = document.getElementById('prov-unknown');
  const checkedEl = document.getElementById('prov-checked');

  if (snap.status === 'error') {
    if (totalEl) totalEl.textContent = 'Data unavailable';
    if (pubEl) pubEl.textContent = '--';
    if (privEl) privEl.textContent = '--';
    if (unkEl) unkEl.textContent = '--';
    if (checkedEl) checkedEl.textContent = 'Unavailable';
    return;
  }

  if (snap.status !== 'ready') return;

  if (totalEl) totalEl.textContent = `${snap.counts.All} mapped facilities`;
  if (pubEl) pubEl.textContent = `${snap.counts.Public} Public`;
  if (privEl) privEl.textContent = `${snap.counts.Private} Private`;
  if (unkEl) unkEl.textContent = `${snap.counts.Unknown} Unknown`;
  if (checkedEl) {
    checkedEl.textContent = snap.checkedOn ? `Checked ${snap.checkedOn}` : 'Source-checked';
  }
}

function renderFilterCounts(snap) {
  const buttons = document.querySelectorAll('[data-category-filter]');
  for (const btn of buttons) {
    const cat = btn.dataset.categoryFilter;
    btn.setAttribute('aria-pressed', snap.category === cat ? 'true' : 'false');
    const countSpan = btn.querySelector('.filter-count');
    if (countSpan) {
      countSpan.textContent = snap.status === 'ready' ? String(snap.counts[cat] ?? 0) : '--';
    }
  }
}

function renderInspectorDetail(snap) {
  const emptyEl = document.getElementById('detail-empty');
  const cardEl = document.getElementById('detail-card');
  const nameEl = document.getElementById('detail-name');
  const shapeEl = document.getElementById('detail-type-shape');
  const typeTextEl = document.getElementById('detail-type-text');
  const metaListEl = document.getElementById('detail-meta');
  const siteLinkEl = document.getElementById('detail-website-link');

  if (!emptyEl || !cardEl) return;

  if (snap.status === 'error') {
    cardEl.hidden = true;
    emptyEl.hidden = false;
    emptyEl.textContent = 'Hospital dataset unavailable. You can still open the full map explorer.';
    return;
  }

  const rec = snap.selectedRecord;
  if (!rec) {
    cardEl.hidden = true;
    emptyEl.hidden = false;
    emptyEl.textContent = 'Select a hospital to see its details.';
    return;
  }

  emptyEl.hidden = true;
  cardEl.hidden = false;

  if (nameEl) nameEl.textContent = rec.name;
  if (shapeEl) shapeEl.className = shapeClassForType(rec.type);
  if (typeTextEl) typeTextEl.textContent = `${rec.type} ownership`;

  if (metaListEl) {
    metaListEl.textContent = '';

    function appendRow(label, value, isMono = false) {
      if (!value) return;
      const row = document.createElement('div');
      row.className = 'detail-meta-row';
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      if (isMono) dd.className = 'mono';
      row.append(dt, dd);
      metaListEl.appendChild(row);
    }

    appendRow('Sector', rec.sector);
    appendRow('Address', rec.address);
    appendRow('Location', formatCoord(rec.lat, rec.lng), true);
    if (rec.precision) {
      appendRow('Precision', rec.precision.replace(/_/g, ' '));
    }
    if (rec.checkedOn) {
      appendRow('Checked', rec.checkedOn, true);
    }
  }

  if (siteLinkEl) {
    if (rec.website) {
      siteLinkEl.href = rec.website;
      siteLinkEl.hidden = false;
    } else {
      siteLinkEl.removeAttribute('href');
      siteLinkEl.hidden = true;
    }
  }
}

function renderHospitalSelectors(snap, store) {
  const listEl = document.getElementById('hospital-selector-list');
  const countEl = document.getElementById('inspector-list-count');
  const mobileSelect = document.getElementById('mobile-hospital-select');

  if (countEl) {
    countEl.textContent =
      snap.status === 'ready'
        ? `${snap.visibleRecords.length} of ${snap.counts.All}`
        : snap.status === 'error'
          ? 'Unavailable'
          : 'Loading...';
  }

  if (listEl) {
    listEl.textContent = '';
    if (snap.status === 'error') {
      const li = document.createElement('li');
      li.className = 'detail-empty';
      li.style.padding = '12px 4px';
      li.textContent = 'No hospital records available.';
      listEl.appendChild(li);
    } else if (snap.status === 'ready' && snap.visibleRecords.length === 0) {
      const li = document.createElement('li');
      li.className = 'detail-empty';
      li.style.padding = '12px 4px';
      li.textContent = 'No matching records';
      listEl.appendChild(li);
    } else {
      for (const rec of snap.visibleRecords) {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hospital-row-btn';
        btn.dataset.hospitalId = rec.id;
        btn.setAttribute('aria-pressed', snap.selectedId === rec.id ? 'true' : 'false');

        const main = document.createElement('span');
        main.className = 'hospital-row-main';

        const dot = document.createElement('span');
        dot.className = shapeClassForType(rec.type);
        dot.setAttribute('aria-hidden', 'true');

        const nameSpan = document.createElement('span');
        nameSpan.className = 'hospital-row-name';
        nameSpan.textContent = rec.name;

        main.append(dot, nameSpan);
        btn.appendChild(main);

        if (rec.sector) {
          const secSpan = document.createElement('span');
          secSpan.className = 'hospital-row-sector';
          secSpan.textContent = rec.sector;
          btn.appendChild(secSpan);
        }

        btn.addEventListener('click', () => {
          store.selectHospital(rec.id, 'list');
        });

        li.appendChild(btn);
        listEl.appendChild(li);
      }
    }
  }

  if (mobileSelect) {
    mobileSelect.textContent = '';
    const blank = document.createElement('option');
    blank.value = '';
    blank.textContent =
      snap.status === 'error'
        ? 'Dataset unavailable'
        : snap.visibleRecords.length === 0
          ? 'No matching records'
          : `Select a hospital (${snap.visibleRecords.length})`;
    mobileSelect.appendChild(blank);

    for (const rec of snap.visibleRecords) {
      const opt = document.createElement('option');
      opt.value = rec.id;
      opt.textContent = rec.sector ? `${rec.name} (${rec.sector})` : rec.name;
      mobileSelect.appendChild(opt);
    }
    mobileSelect.value = snap.selectedId || '';
  }
}

function updateSelectedRowHighlight(selectedId) {
  const rows = document.querySelectorAll('.hospital-row-btn');
  for (const row of rows) {
    const isSel = row.dataset.hospitalId === selectedId;
    row.setAttribute('aria-pressed', isSel ? 'true' : 'false');
    if (isSel) {
      row.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }
  }
  const mobileSelect = document.getElementById('mobile-hospital-select');
  if (mobileSelect) {
    mobileSelect.value = selectedId || '';
  }
}

function updateSceneFallbackNotices(status) {
  const heroNotice = document.getElementById('hero-scene-status');
  const atlasNotice = document.getElementById('atlas-scene-status');
  const msg =
    status === 'fallback' || status === 'context-lost'
      ? 'The 3D preview is unavailable. You can still open the map.'
      : '';

  for (const el of [heroNotice, atlasNotice]) {
    if (!el) continue;
    el.textContent = msg;
    el.hidden = !msg;
  }
}

async function initLandingPage() {
  initMobileMenu();

  const store = createAtlasStore();
  let sceneCtrl = null;
  let activePreset = 'overview';

  const motionCtrl = createMotionController({
    onChange(reduced) {
      if (sceneCtrl) sceneCtrl.setReducedMotion(reduced);
    }
  });

  // Wire category filter buttons
  const filterBtns = document.querySelectorAll('[data-category-filter]');
  for (const btn of filterBtns) {
    btn.addEventListener('click', () => {
      store.setCategory(btn.dataset.categoryFilter);
    });
  }

  // Wire clear selection button
  const clearBtn = document.getElementById('detail-clear-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      store.selectHospital(null, 'clear');
    });
  }

  // Wire compact mobile select
  const mobileSelect = document.getElementById('mobile-hospital-select');
  if (mobileSelect) {
    mobileSelect.addEventListener('change', () => {
      store.selectHospital(mobileSelect.value || null, 'select');
    });
  }

  // Wire Atlas view presets (Overview, Top view, Reset view)
  const overviewBtn = document.getElementById('btn-atlas-overview');
  const topBtn = document.getElementById('btn-atlas-top');
  const resetBtn = document.getElementById('btn-atlas-reset');

  function syncPresetButtons() {
    if (overviewBtn) overviewBtn.setAttribute('aria-pressed', activePreset === 'overview' ? 'true' : 'false');
    if (topBtn) topBtn.setAttribute('aria-pressed', activePreset === 'top' ? 'true' : 'false');
  }

  if (overviewBtn) {
    overviewBtn.addEventListener('click', () => {
      activePreset = 'overview';
      store.selectHospital(null, 'preset');
      if (sceneCtrl) sceneCtrl.setAtlasPreset('overview');
      syncPresetButtons();
    });
  }

  if (topBtn) {
    topBtn.addEventListener('click', () => {
      activePreset = 'top';
      store.selectHospital(null, 'preset');
      if (sceneCtrl) sceneCtrl.setAtlasPreset('top');
      syncPresetButtons();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      activePreset = 'overview';
      store.setCategory('All');
      store.selectHospital(null, 'reset');
      if (sceneCtrl) sceneCtrl.setAtlasPreset('reset');
      syncPresetButtons();
    });
  }

  // Keyboard Escape clears active hospital selection when focused inside the Atlas section
  const atlasSection = document.getElementById('atlas');
  if (atlasSection) {
    atlasSection.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && store.getSnapshot().selectedId) {
        store.selectHospital(null, 'escape');
      }
    });
  }

  // Subscribe DOM views to the single store
  store.subscribe((snap, reason) => {
    if (reason === 'loaded' || reason === 'error') {
      renderProvenance(snap);
      renderFilterCounts(snap);
      renderHospitalSelectors(snap, store);
      renderInspectorDetail(snap);
    } else if (reason === 'filter') {
      renderFilterCounts(snap);
      renderHospitalSelectors(snap, store);
      renderInspectorDetail(snap);
    } else if (reason.startsWith('select:')) {
      renderInspectorDetail(snap);
      updateSelectedRowHighlight(snap.selectedId);
      if (reason === 'select:canvas' && sceneCtrl) {
        const tel = sceneCtrl.getTelemetry();
        if (tel.activeHost === 'hero' && atlasSection) {
          atlasSection.scrollIntoView({ behavior: motionCtrl.isReduced() ? 'auto' : 'smooth' });
        }
      }
    }
  });

  // Load real verified GeoJSON dataset immediately for provenance & accessible directory
  loadHospitalDataset('/data/hospitals.geojson')
    .then((dataset) => {
      store.setLoaded(dataset);
    })
    .catch((err) => {
      store.setError(err instanceof Error ? err.message : 'Unable to load hospital dataset');
    });

  // Hover tooltip helper clamped inside whichever model shell hosts the canvas
  const heroTooltip = document.getElementById('hero-tooltip');
  const atlasTooltip = document.getElementById('atlas-tooltip');
  const heroShell = document.getElementById('hero-model-shell');
  const atlasShell = document.getElementById('atlas-model-shell');

  function handleHoverTooltip(record, x, y, hostName) {
    const activeTip = hostName === 'atlas' ? atlasTooltip : heroTooltip;
    const otherTip = hostName === 'atlas' ? heroTooltip : atlasTooltip;
    const shell = hostName === 'atlas' ? atlasShell : heroShell;

    if (otherTip) otherTip.hidden = true;
    if (!activeTip || !shell) return;

    if (!record) {
      activeTip.hidden = true;
      return;
    }

    const titleEl = activeTip.querySelector('.model-tooltip-title');
    const metaEl = activeTip.querySelector('.model-tooltip-meta');
    if (titleEl) titleEl.textContent = record.name;
    if (metaEl) {
      metaEl.textContent = record.sector ? `${record.type} · ${record.sector}` : record.type;
    }

    const rect = shell.getBoundingClientRect();
    const clampedX = Math.max(12, Math.min(rect.width - 230, x));
    const clampedY = Math.max(28, Math.min(rect.height - 28, y));
    activeTip.style.left = `${clampedX}px`;
    activeTip.style.top = `${clampedY}px`;
    activeTip.hidden = false;
  }

  // Initialize single reusable Three.js architectural scene progressively
  if (!isWebGLAvailable()) {
    updateSceneFallbackNotices('fallback');
    window.__ATLAS_TELEMETRY__ = () => ({ webglReady: false, fallback: true });
    return;
  }

  try {
    const { dem, vectors } = await loadTerrainAssets();
    sceneCtrl = createArchitecturalAtlasScene({
      heroShellEl: heroShell,
      atlasShellEl: atlasShell,
      dem,
      vectors,
      store,
      isReducedMotion: () => motionCtrl.isReduced(),
      onHoverTooltip: handleHoverTooltip,
      onStatusChange: updateSceneFallbackNotices
    });

    window.__ATLAS_TELEMETRY__ = () =>
      sceneCtrl ? sceneCtrl.getTelemetry() : { webglReady: false, fallback: true };
  } catch (_err) {
    updateSceneFallbackNotices('fallback');
    window.__ATLAS_TELEMETRY__ = () => ({ webglReady: false, fallback: true });
  }
}

initLandingPage();
