/**
 * Landing page motion, scroll reveals, interactive feature specification switcher,
 * accessible mobile navigation drawer, reduced-motion control, and brief launch transition.
 */

const CAPABILITY_SPECS = {
  map: {
    eyebrow: 'Interactive cartography',
    title: 'Three keyless basemaps built on Leaflet 1.9.4',
    body: 'Switch between Clean Map (Esri World Topographic with Margalla relief), standard OpenStreetMap street tiles, and a low-glare Dark Canvas mode without API key lockouts.',
    specs: [
      ['Basemap options', 'Clean Map, OpenStreetMap, Dark Canvas'],
      ['Marker symbols', 'Distinct shapes for Public, Private, Unknown'],
      ['Navigation tools', 'Zoom, fit visible, reset view, fullscreen'],
      ['Attribution', 'Always visible across desktop and mobile']
    ],
    categoryHighlight: 'All'
  },
  search: {
    eyebrow: 'Instant lookup',
    title: 'Literal search across name, acronym, sector, and road',
    body: 'Type PIMS, SIH, G-8, Bhara Kahu, or part of a street name to narrow both the sidebar directory and Leaflet map markers immediately with zero extra network calls.',
    specs: [
      ['Indexed fields', 'Name, aliases, sector, street address, type'],
      ['Matching safety', 'Literal substring match (no raw regex pitfalls)'],
      ['Network cost', '0 extra AJAX calls while typing'],
      ['Empty state', 'Clear inline message with one-click reset']
    ],
    categoryHighlight: 'All'
  },
  filters: {
    eyebrow: 'Ownership transparency',
    title: 'Public, Private, and Unknown categories separated honestly',
    body: 'Filter hospitals by documented ownership using AND logic alongside search. Records without confirmed public ownership stay labeled Unknown rather than being guessed.',
    specs: [
      ['Public campuses', '10 verified federal & institutional hospitals'],
      ['Private campuses', '12 verified private & teaching hospitals'],
      ['Ownership unknown', '1 record (CIHS, G-11) kept transparent'],
      ['Reset action', 'One-click Clear filters restores all 23 pins']
    ],
    categoryHighlight: 'Public'
  },
  details: {
    eyebrow: 'Verified record sheet',
    title: 'Coordinates, OSM provenance, and HTTPS websites only',
    body: 'Selecting a map pin or directory row syncs both views, opens an XSS-safe popup, and shows the verified address, WGS84 coordinates with one-click Copy, precision note, and source ID.',
    specs: [
      ['Coordinate copy', 'One-click WGS84 decimal copy button'],
      ['Precision note', 'Building point or campus centroid noted'],
      ['Source trace', 'OpenStreetMap object ID & check date'],
      ['Link safety', 'Strict https: allowlist on external links']
    ],
    categoryHighlight: 'Private'
  },
  distance: {
    eyebrow: 'Optional browser proximity',
    title: 'Opt-in straight-line distance via Haversine calculation',
    body: 'Location is never requested automatically. When you click Use my location, coordinates stay in browser memory only and sort verified hospitals by approximate straight-line kilometers.',
    specs: [
      ['Permission model', 'Explicit click only; graceful denial fallback'],
      ['Distance formula', 'Pure WGS84 Haversine great-circle math'],
      ['Honest label', 'Marked approximate straight-line, not driving'],
      ['Privacy rule', 'Never sent to a server or exported in GeoJSON']
    ],
    categoryHighlight: 'All'
  },
  export: {
    eyebrow: 'Open geospatial output',
    title: 'Download the active filtered subset as RFC 7946 GeoJSON',
    body: 'Export all 23 hospitals or any filtered category subset directly from the browser into a valid GeoJSON file with ODbL 1.0 attribution metadata ready for QGIS or ArcGIS.',
    specs: [
      ['File standard', 'RFC 7946 FeatureCollection (EPSG:4326)'],
      ['Example filename', 'islamabad-hospitals-public.geojson'],
      ['Included metadata', 'Scope, record count, active filter, ODbL 1.0'],
      ['Excluded data', 'User browser location is strictly omitted']
    ],
    categoryHighlight: 'All'
  }
};

export function initLandingInteractions(options = {}) {
  const {
    onReducedMotionChange,
    onRegionFocusChange,
    onCapabilityHighlight,
    onLaunchTransition
  } = options;

  const root = document.documentElement;
  const headerEl = document.getElementById('site-header');
  const motionButtons = Array.from(document.querySelectorAll('[data-motion-toggle]'));
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const launchVeil = document.getElementById('launch-veil');

  // 1. Reduced-motion state (OS media query + persistent user toggle)
  const osReducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let userPreference = null;
  try {
    userPreference = window.localStorage.getItem('ihe-landing-motion');
  } catch (_err) {
    userPreference = null;
  }

  let isReduced = userPreference === 'reduced' ? true : userPreference === 'full' ? false : osReducedQuery.matches;

  function applyMotionState(nextReduced, persist = false) {
    isReduced = Boolean(nextReduced);
    if (isReduced) {
      root.setAttribute('data-motion', 'reduced');
    } else {
      root.removeAttribute('data-motion');
    }

    motionButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', isReduced ? 'true' : 'false');
      btn.setAttribute('aria-label', isReduced ? 'Resume 3D motion' : 'Pause 3D motion');
      const labelEl = btn.querySelector('.motion-toggle-label');
      if (labelEl) {
        labelEl.textContent = isReduced ? 'Resume motion' : 'Pause motion';
      }
    });

    if (persist) {
      try {
        window.localStorage.setItem('ihe-landing-motion', isReduced ? 'reduced' : 'full');
      } catch (_err) {
        // Ignore storage restrictions
      }
    }

    if (typeof onReducedMotionChange === 'function') {
      onReducedMotionChange(isReduced);
    }
  }

  applyMotionState(isReduced, false);

  motionButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyMotionState(!isReduced, true);
    });
  });

  if (typeof osReducedQuery.addEventListener === 'function') {
    osReducedQuery.addEventListener('change', (event) => {
      if (userPreference === null) {
        applyMotionState(event.matches, false);
      }
    });
  }

  // 2. Scroll header backdrop activation
  function syncHeaderScroll() {
    if (!headerEl) return;
    headerEl.classList.toggle('is-scrolled', window.scrollY > 28);
  }
  syncHeaderScroll();
  window.addEventListener('scroll', syncHeaderScroll, { passive: true });

  // 3. Progressive IntersectionObserver scroll reveals (essential content never hidden if no JS)
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  const pipelineSection = document.getElementById('pipeline');
  const pipelineNodes = Array.from(document.querySelectorAll('.pipeline-node'));

  if (!isReduced && 'IntersectionObserver' in window) {
    root.classList.add('js-armed');

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
    );

    revealEls.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        el.classList.add('is-visible');
      } else {
        revealObserver.observe(el);
      }
    });

    if (pipelineSection) {
      const pipeObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              pipelineSection.classList.add('is-drawn');
              pipelineNodes.forEach((node, idx) => {
                window.setTimeout(() => {
                  node.classList.add('is-lit');
                }, idx * 160);
              });
              pipeObserver.unobserve(pipelineSection);
            }
          });
        },
        { threshold: 0.25 }
      );
      pipeObserver.observe(pipelineSection);
    }
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
    if (pipelineSection) {
      pipelineSection.classList.add('is-drawn');
      pipelineNodes.forEach((node) => node.classList.add('is-lit'));
    }
  }

  // 4. Sector focus controls in Section 3 (A city, connected)
  const sectorButtons = Array.from(document.querySelectorAll('[data-sector-focus]'));
  sectorButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const regionKey = btn.getAttribute('data-sector-focus') || 'all';
      sectorButtons.forEach((other) => {
        const active = other === btn;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (typeof onRegionFocusChange === 'function') {
        onRegionFocusChange(regionKey);
      }
    });
  });

  // 5. Interactive capability specification switcher in Section 4 (Explore with confidence)
  const capButtons = Array.from(document.querySelectorAll('[data-capability]'));
  const capEyebrow = document.getElementById('cap-detail-eyebrow');
  const capTitle = document.getElementById('cap-detail-title');
  const capBody = document.getElementById('cap-detail-body');
  const capList = document.getElementById('cap-detail-specs');

  function renderCapability(key) {
    const spec = CAPABILITY_SPECS[key] || CAPABILITY_SPECS.map;
    if (capEyebrow) capEyebrow.textContent = spec.eyebrow;
    if (capTitle) capTitle.textContent = spec.title;
    if (capBody) capBody.textContent = spec.body;

    if (capList) {
      capList.textContent = '';
      spec.specs.forEach(([label, val]) => {
        const row = document.createElement('div');
        row.className = 'capability-spec-row';
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.textContent = val;
        row.appendChild(dt);
        row.appendChild(dd);
        capList.appendChild(row);
      });
    }

    capButtons.forEach((btn) => {
      const active = btn.getAttribute('data-capability') === key;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    if (typeof onCapabilityHighlight === 'function') {
      onCapabilityHighlight(spec.categoryHighlight || 'All');
    }
  }

  capButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      renderCapability(btn.getAttribute('data-capability'));
    });
  });

  // 6. Accessible mobile navigation menu
  function setMobileDrawer(open) {
    if (!mobileMenuBtn || !mobileDrawer) return;
    mobileDrawer.hidden = !open;
    mobileMenuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    mobileMenuBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  }

  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener('click', () => {
      setMobileDrawer(mobileDrawer.hidden);
    });

    mobileDrawer.querySelectorAll('a[href]').forEach((link) => {
      link.addEventListener('click', () => setMobileDrawer(false));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !mobileDrawer.hidden) {
        setMobileDrawer(false);
        mobileMenuBtn.focus();
      }
    });

    document.addEventListener('click', (event) => {
      if (
        !mobileDrawer.hidden &&
        !mobileDrawer.contains(event.target) &&
        !mobileMenuBtn.contains(event.target)
      ) {
        setMobileDrawer(false);
      }
    });
  }

  // 7. Brief Launch Map dive transition before navigating to /explore/
  const launchLinks = Array.from(document.querySelectorAll('[data-launch-map]'));
  let navigating = false;

  launchLinks.forEach((link) => {
    link.addEventListener('click', (event) => {
      // Preserve native browser new-tab / modifier clicks & reduced-motion immediate navigation
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        isReduced ||
        navigating
      ) {
        return;
      }

      const href = link.getAttribute('href');
      if (!href) return;

      event.preventDefault();
      navigating = true;

      if (typeof onLaunchTransition === 'function') {
        onLaunchTransition();
      }
      if (launchVeil) {
        launchVeil.classList.add('is-active');
      }

      window.setTimeout(() => {
        window.location.assign(href);
      }, 290);
    });
  });

  // Ensure bfcache back-navigation clears the launch veil cleanly
  window.addEventListener('pageshow', () => {
    navigating = false;
    if (launchVeil) {
      launchVeil.classList.remove('is-active');
    }
  });

  return {
    isReducedMotion: () => isReduced,
    setReducedMotion: (val) => applyMotionState(val, true)
  };
}
