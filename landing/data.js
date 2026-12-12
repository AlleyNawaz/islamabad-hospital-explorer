/**
 * Shared client-side data loader & single selection store for the Architectural Atlas landing page.
 * Reads /data/hospitals.geojson as the sole source of hospital identities, categories,
 * counts, and coordinates, with zero hardcoded totals or duplicated arrays.
 */

const VALID_TYPES = new Set(['Public', 'Private', 'Unknown']);

export function sanitizeHttpsUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch (_err) {
    return null;
  }
}

export async function loadHospitalDataset(url = '/data/hospitals.geojson') {
  const res = await fetch(url, { cache: 'default' });
  if (!res.ok) {
    throw new Error(`Hospital dataset unavailable (HTTP ${res.status})`);
  }
  const json = await res.json();
  if (!json || json.type !== 'FeatureCollection' || !Array.isArray(json.features)) {
    throw new Error('Hospital dataset is not a valid GeoJSON FeatureCollection');
  }

  const seen = new Set();
  const records = [];

  for (const feature of json.features) {
    if (!feature || feature.type !== 'Feature') continue;
    const geom = feature.geometry;
    const props = feature.properties;
    if (!geom || geom.type !== 'Point' || !Array.isArray(geom.coordinates) || geom.coordinates.length !== 2) {
      continue;
    }
    const [lng, lat] = geom.coordinates;
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
    if (!props || typeof props.hospital_id !== 'string' || typeof props.hospital_name !== 'string') continue;

    const id = props.hospital_id.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const type = VALID_TYPES.has(props.hospital_type) ? props.hospital_type : 'Unknown';
    records.push({
      id,
      name: props.hospital_name.trim(),
      type,
      sector: typeof props.sector === 'string' && props.sector.trim() ? props.sector.trim() : null,
      address: typeof props.address === 'string' && props.address.trim() ? props.address.trim() : null,
      website: sanitizeHttpsUrl(props.website),
      osmId: typeof props.osm_id === 'string' && props.osm_id.trim() ? props.osm_id.trim() : null,
      checkedOn: typeof props.checked_on === 'string' && props.checked_on.trim() ? props.checked_on.trim() : null,
      precision: typeof props.location_precision === 'string' ? props.location_precision : null,
      lng,
      lat
    });
  }

  records.sort((a, b) => a.name.localeCompare(b.name));

  const counts = { All: records.length, Public: 0, Private: 0, Unknown: 0 };
  for (const r of records) {
    counts[r.type] = (counts[r.type] || 0) + 1;
  }

  const latestChecked = records.reduce(
    (latest, r) => (r.checkedOn && (!latest || r.checkedOn > latest) ? r.checkedOn : latest),
    null
  );

  return { records, counts, checkedOn: latestChecked };
}

export async function loadTerrainAssets() {
  const [demRes, vecRes] = await Promise.all([
    fetch('/assets/landing/islamabad-dem.json', { cache: 'default' }),
    fetch('/assets/landing/islamabad-vectors.json', { cache: 'default' }).catch(() => null)
  ]);

  if (!demRes.ok) {
    throw new Error(`Elevation DEM unavailable (HTTP ${demRes.status})`);
  }
  const dem = await demRes.json();
  let vectors = null;
  if (vecRes && vecRes.ok) {
    try {
      vectors = await vecRes.json();
    } catch (_err) {
      vectors = null;
    }
  }
  return { dem, vectors };
}

/**
 * Single lightweight selection & filter store shared by 3D markers and accessible DOM controls.
 */
export function createAtlasStore() {
  const state = {
    status: 'loading', // loading | ready | error
    errorMessage: null,
    records: [],
    counts: { All: 0, Public: 0, Private: 0, Unknown: 0 },
    checkedOn: null,
    category: 'All',
    selectedId: null,
    hoveredId: null
  };

  const listeners = new Set();

  function emit(reason) {
    const snap = getSnapshot();
    for (const fn of listeners) {
      fn(snap, reason);
    }
  }

  function getVisibleRecords() {
    if (state.category === 'All') return state.records;
    return state.records.filter((r) => r.type === state.category);
  }

  function getSelectedRecord() {
    if (!state.selectedId) return null;
    return state.records.find((r) => r.id === state.selectedId) || null;
  }

  function getSnapshot() {
    const visible = getVisibleRecords();
    return {
      status: state.status,
      errorMessage: state.errorMessage,
      records: state.records,
      visibleRecords: visible,
      counts: state.counts,
      checkedOn: state.checkedOn,
      category: state.category,
      selectedId: state.selectedId,
      selectedRecord: getSelectedRecord(),
      hoveredId: state.hoveredId
    };
  }

  return {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setLoaded(dataset) {
      state.status = 'ready';
      state.errorMessage = null;
      state.records = dataset.records;
      state.counts = dataset.counts;
      state.checkedOn = dataset.checkedOn;
      emit('loaded');
    },
    setError(message) {
      state.status = 'error';
      state.errorMessage = message;
      state.records = [];
      state.counts = { All: 0, Public: 0, Private: 0, Unknown: 0 };
      state.selectedId = null;
      emit('error');
    },
    setCategory(nextCategory) {
      const cat = nextCategory === 'All' || VALID_TYPES.has(nextCategory) ? nextCategory : 'All';
      if (state.category === cat) return;
      state.category = cat;
      // Clear selection if hidden by filter
      if (state.selectedId && !getVisibleRecords().some((r) => r.id === state.selectedId)) {
        state.selectedId = null;
      }
      emit('filter');
    },
    selectHospital(id, source = 'ui') {
      const next = id && state.records.some((r) => r.id === id) ? id : null;
      if (state.selectedId === next && source !== 'force') return;
      state.selectedId = next;
      emit(`select:${source}`);
    },
    setHovered(id) {
      const next = id || null;
      if (state.hoveredId === next) return;
      state.hoveredId = next;
      emit('hover');
    },
    getSnapshot
  };
}
