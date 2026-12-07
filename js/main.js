/*
 * Application controller for Islamabad Hospital Explorer.
 * Coordinates explicit state transitions, jQuery event binding, AJAX lifecycle,
 * atomic validation, Leaflet rendering, and accessible dialogs.
 */
(function (global, $) {
  'use strict';

  var App = global.IslamabadHospitals || {};

  var state = {
    status: 'idle', // idle | loading | refreshing | ready | empty | error | stale
    allFeatures: [],
    visibleFeatures: [],
    query: '',
    category: 'All',
    selectedId: null,
    activeRequest: null,
    requestGeneration: 0,
    lastLoadedAt: null,
    lastErrorMessage: null,
    tileStatus: 'idle',
    userLocation: null,
    locationStatus: 'idle', // idle | requesting | active | error
    locationMessage: null,
    distancesById: null,
    nearestHospitalId: null,
    theme: 'light',
    sidebarCollapsed: false
  };

  function applyTheme(nextTheme, options) {
    var opts = options || {};
    var theme = nextTheme === 'dark' ? 'dark' : 'light';
    state.theme = theme;
    var rootEl = global.document.documentElement;
    if (theme === 'dark') {
      rootEl.setAttribute('data-theme', 'dark');
    } else {
      rootEl.removeAttribute('data-theme');
    }

    var $btn = $('#theme-toggle-btn');
    $btn.attr('aria-pressed', theme === 'dark' ? 'true' : 'false');
    $btn.attr('aria-label', theme === 'dark' ? 'Switch to light appearance' : 'Switch to dark appearance');
    if (theme === 'dark') {
      $btn.find('.icon-moon').attr('hidden', 'hidden');
      $btn.find('.icon-sun').removeAttr('hidden');
    } else {
      $btn.find('.icon-moon').removeAttr('hidden');
      $btn.find('.icon-sun').attr('hidden', 'hidden');
    }

    if (opts.persist !== false) {
      try {
        global.localStorage.setItem('ihe-theme', theme);
      } catch (_err) {
        // Ignore storage restrictions
      }
    }

    if (opts.syncBasemap !== false && App.Map && typeof App.Map.setBasemap === 'function') {
      var activeBasemap = App.Map.getBasemapId ? App.Map.getBasemapId() : null;
      if (theme === 'dark' && activeBasemap !== 'osm') {
        App.Map.setBasemap('dark');
      } else if (theme === 'light' && activeBasemap === 'dark') {
        App.Map.setBasemap('clean');
      }
    }
  }

  function initTheme() {
    var saved = null;
    try {
      saved = global.localStorage.getItem('ihe-theme');
    } catch (_err) {
      saved = null;
    }
    applyTheme(saved === 'dark' ? 'dark' : 'light', { persist: false, syncBasemap: false });
  }

  function getCopy() {
    return (App.Config && App.Config.COPY) || {};
  }

  function openDialog($dialog, triggerEl) {
    var dialogEl = $dialog.get(0);
    if (!dialogEl) {
      return;
    }
    $dialog.data('returnFocusEl', triggerEl || null);
    if (typeof dialogEl.showModal === 'function') {
      if (!dialogEl.open) {
        dialogEl.showModal();
      }
    } else {
      $dialog.attr('open', 'open');
    }
  }

  function closeDialog($dialog) {
    var dialogEl = $dialog.get(0);
    if (!dialogEl) {
      return;
    }
    if (typeof dialogEl.close === 'function' && dialogEl.open) {
      dialogEl.close();
    } else {
      $dialog.removeAttr('open');
    }
    var returnFocusEl = $dialog.data('returnFocusEl');
    if (returnFocusEl && typeof returnFocusEl.focus === 'function') {
      returnFocusEl.focus();
    }
  }

  function bindDialogControls() {
    $('#nav-explore-btn').on('click', function () {
      $('dialog[open]').each(function () {
        closeDialog($(this));
      });
      var $target = state.allFeatures.length > 0 ? $('#hospital-search-input') : $('#load-hospitals-btn');
      if ($target.length) {
        $target.trigger('focus');
      }
    });

    $('#open-sources-btn').on('click', function () {
      openDialog($('#sources-dialog'), this);
    });

    $('#open-help-btn').on('click', function () {
      openDialog($('#help-dialog'), this);
    });

    $('#theme-toggle-btn').on('click', function () {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    $('dialog[id]').each(function () {
      var $dialog = $(this);

      $dialog.find('[data-close-dialog]').on('click', function () {
        closeDialog($dialog);
      });

      $dialog.on('click', function (event) {
        if (event.target === this) {
          closeDialog($dialog);
        }
      });

      $dialog.on('close', function () {
        var returnFocusEl = $dialog.data('returnFocusEl');
        if (returnFocusEl && typeof returnFocusEl.focus === 'function') {
          returnFocusEl.focus();
        }
      });
    });
  }

  function updateTileWarning(tileStatus) {
    state.tileStatus = tileStatus;
    var $warning = $('#tile-warning-banner');
    $warning.prop('hidden', tileStatus !== 'error');
  }

  function checkProtocolWarning() {
    if (global.location && global.location.protocol === 'file:') {
      $('#file-protocol-warning').prop('hidden', false);
    }
  }

  function syncViews(options) {
    var opts = options || {};
    App.UI.renderStatus(state);
    App.UI.renderFilters(state);
    App.UI.renderCounts(state);
    App.UI.renderDirectory(state);
    App.UI.renderDetails(state);
    App.UI.renderLocationStatus(state);
    App.UI.renderMapControls(state);

    if (opts.updateMap) {
      App.Map.renderHospitals(state.visibleFeatures, {
        selectedId: state.selectedId,
        distancesById: state.distancesById
      });
    }

    if (opts.fitMap && state.visibleFeatures.length > 0) {
      App.Map.fitHospitals();
    }
  }

  function resetFilters() {
    state.query = '';
    state.category = 'All';
    if (state.allFeatures.length > 0) {
      applyFilters({ fitMap: false });
    } else {
      syncViews({ updateMap: false });
    }
  }

  function applyFilters(options) {
    var opts = options || {};
    var filtered = App.Data.filterHospitals(state.allFeatures, {
      query: state.query,
      category: state.category
    });

    if (state.userLocation && App.Distance && filtered.length > 0) {
      var distResult = App.Distance.computeHospitalDistances(
        state.userLocation.lat,
        state.userLocation.lng,
        filtered
      );
      state.visibleFeatures = distResult.sortedByDistance;
      state.distancesById = distResult.distancesById;
      state.nearestHospitalId = distResult.nearestHospitalId;
    } else {
      state.visibleFeatures = filtered;
      state.distancesById = null;
      state.nearestHospitalId = null;
    }

    if (state.selectedId && !App.Data.getHospitalById(state.visibleFeatures, state.selectedId)) {
      state.selectedId = null;
    }

    syncViews({
      updateMap: true,
      fitMap: Boolean(opts.fitMap)
    });
  }

  function isSecureLocationContext() {
    if (typeof global.isSecureContext === 'boolean') {
      return global.isSecureContext;
    }
    var loc = global.location;
    if (!loc) {
      return false;
    }
    return loc.protocol === 'https:' || loc.hostname === 'localhost' || loc.hostname === '127.0.0.1';
  }

  function requestUserLocation() {
    var copy = getCopy();
    if (!isSecureLocationContext()) {
      state.locationStatus = 'error';
      state.locationMessage = copy.GEO_INSECURE;
      App.UI.renderLocationStatus(state);
      return;
    }

    if (!global.navigator || !global.navigator.geolocation) {
      state.locationStatus = 'error';
      state.locationMessage = copy.GEO_UNSUPPORTED;
      App.UI.renderLocationStatus(state);
      return;
    }

    state.locationStatus = 'requesting';
    state.locationMessage = null;
    App.UI.renderLocationStatus(state);

    global.navigator.geolocation.getCurrentPosition(
      function (position) {
        var lat = position.coords.latitude;
        var lng = position.coords.longitude;
        var accuracy = position.coords.accuracy;
        var outside = App.Distance ? App.Distance.isOutsideIslamabad(lat, lng) : false;

        state.userLocation = {
          lat: lat,
          lng: lng,
          accuracy: accuracy,
          outsideScope: outside
        };
        state.locationStatus = 'active';
        state.locationMessage = null;

        App.Map.setUserLocation(lat, lng, accuracy);
        if (state.allFeatures.length > 0) {
          applyFilters({ fitMap: false });
        } else {
          syncViews({ updateMap: false });
        }
      },
      function (error) {
        state.locationStatus = 'error';
        if (error && error.code === 1) {
          state.locationMessage = copy.GEO_DENIED;
        } else if (error && error.code === 3) {
          state.locationMessage = copy.GEO_TIMEOUT;
        } else {
          state.locationMessage = copy.GEO_UNAVAILABLE;
        }
        App.UI.renderLocationStatus(state);
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000
      }
    );
  }

  function clearUserLocation() {
    state.userLocation = null;
    state.locationStatus = 'idle';
    state.locationMessage = null;
    state.distancesById = null;
    state.nearestHospitalId = null;
    App.Map.clearUserLocation();
    if (state.allFeatures.length > 0) {
      applyFilters({ fitMap: false });
    } else {
      syncViews({ updateMap: false });
    }
  }

  function setMobileView(viewName) {
    var normalized = viewName === 'list' ? 'list' : 'map';
    var sheetState = normalized === 'list' ? 'open' : 'peek';
    $('#main-workspace')
      .attr('data-mobile-view', normalized)
      .attr('data-sheet-state', sheetState);
    $('#mobile-sheet-toggle').attr('aria-expanded', sheetState === 'open' ? 'true' : 'false');
    $('.mobile-tab-btn').each(function () {
      var $tab = $(this);
      var isSelected = $tab.attr('data-mobile-tab') === normalized;
      $tab.toggleClass('is-active', isSelected).attr('aria-selected', isSelected ? 'true' : 'false');
    });
    if (normalized === 'map') {
      global.setTimeout(function () {
        App.Map.invalidateSize();
      }, 60);
    }
  }

  function isMobileViewport() {
    return Boolean(global.innerWidth && global.innerWidth <= 768);
  }

  function selectHospital(id, source) {
    if (!id) {
      state.selectedId = null;
      App.Map.setSelectedMarker(null);
      App.UI.renderDirectory(state);
      App.UI.renderDetails(state);
      return;
    }

    var match = App.Data.getHospitalById(state.visibleFeatures, id);
    if (!match) {
      return;
    }

    state.selectedId = id;
    App.UI.renderDirectory(state);
    App.UI.renderDetails(state);

    if (source === 'directory') {
      if (isMobileViewport()) {
        setMobileView('map');
        global.setTimeout(function () {
          App.Map.invalidateSize();
          App.Map.focusHospital(id);
        }, 60);
      } else {
        App.Map.focusHospital(id);
      }
    } else {
      App.Map.setSelectedMarker(id);
      App.UI.scrollSelectedItemIntoView(id);
    }
  }

  function classifyRequestError(xhr, textStatus) {
    var copy = getCopy();
    if (textStatus === 'parsererror') {
      return copy.INVALID_DATA;
    }
    if (xhr && xhr.status === 404) {
      return copy.REQUEST_ERROR;
    }
    return copy.REQUEST_ERROR;
  }

  /**
   * Loads (or reloads) hospital GeoJSON via jQuery $.ajax().
   * Guards against duplicate concurrent requests and stale callbacks using requestGeneration.
   */
  function loadHospitals(options) {
    var opts = options || {};
    if (state.activeRequest) {
      return;
    }

    var hasPreviousValidData = state.allFeatures.length > 0;
    var isFirstSuccessfulLoad = !hasPreviousValidData;

    state.requestGeneration += 1;
    var currentGeneration = state.requestGeneration;
    state.lastErrorMessage = null;
    state.status = hasPreviousValidData ? 'refreshing' : 'loading';
    syncViews({ updateMap: false });

    var jqXhr;
    try {
      jqXhr = App.Data.requestHospitals({
        forceReload: Boolean(opts.forceReload || hasPreviousValidData)
      });
    } catch (syncError) {
      state.lastErrorMessage = getCopy().REQUEST_ERROR;
      state.status = hasPreviousValidData ? 'stale' : 'error';
      syncViews({ updateMap: false });
      return;
    }

    state.activeRequest = jqXhr;

    jqXhr
      .done(function (rawPayload) {
        if (currentGeneration !== state.requestGeneration) {
          return;
        }
        try {
          var validated = App.Data.validateHospitalCollection(rawPayload);
          state.allFeatures = validated.features;
          state.lastLoadedAt = new Date().toISOString();
          state.lastErrorMessage = null;

          if (validated.features.length === 0) {
            state.visibleFeatures = [];
            state.selectedId = null;
            state.status = 'empty';
            App.Map.clearHospitals();
            syncViews({ updateMap: false });
            return;
          }

          state.status = 'ready';
          applyFilters({ fitMap: isFirstSuccessfulLoad });
        } catch (validationError) {
          if (global.console && typeof global.console.warn === 'function') {
            global.console.warn('Hospital dataset validation failed:', validationError.message);
          }
          state.lastErrorMessage = getCopy().INVALID_DATA;
          state.status = hasPreviousValidData ? 'stale' : 'error';
          syncViews({ updateMap: false });
        }
      })
      .fail(function (xhr, textStatus) {
        if (currentGeneration !== state.requestGeneration || textStatus === 'abort') {
          return;
        }
        if (global.console && typeof global.console.warn === 'function') {
          global.console.warn('Hospital AJAX request failed:', textStatus, xhr ? xhr.status : 0);
        }
        state.lastErrorMessage = classifyRequestError(xhr, textStatus);
        state.status = hasPreviousValidData ? 'stale' : 'error';
        syncViews({ updateMap: false });
      })
      .always(function () {
        if (state.activeRequest === jqXhr) {
          state.activeRequest = null;
        }
        if (currentGeneration === state.requestGeneration) {
          App.UI.renderStatus(state);
        }
      });
  }

  function exportVisibleGeoJSON() {
    if (!Array.isArray(state.visibleFeatures) || state.visibleFeatures.length === 0) {
      return;
    }
    var payload = App.Data.buildExportGeoJSON(state.visibleFeatures, {
      category: state.category,
      query: state.query
    });
    var filename = App.Data.buildExportFilename({
      category: state.category,
      query: state.query
    });

    var blob = new global.Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/geo+json;charset=utf-8'
    });
    var objectUrl = global.URL.createObjectURL(blob);
    var anchor = global.document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    global.document.body.appendChild(anchor);
    anchor.click();
    global.document.body.removeChild(anchor);
    global.setTimeout(function () {
      global.URL.revokeObjectURL(objectUrl);
    }, 1000);
  }

  function bindAppControls() {
    // One-time jQuery click binding for primary Load / Reload button & idle map CTA
    $('#load-hospitals-btn, #map-load-hospitals-btn').on('click', function () {
      loadHospitals({ forceReload: state.allFeatures.length > 0 });
    });

    // Retry button shown on network/validation failure or stale refresh
    $('#retry-load-btn').on('click', function () {
      loadHospitals({ forceReload: true });
    });

    // Delegated click handler on stable directory container (bound once)
    $('#directory-body').on('click', '.hospital-item-btn', function () {
      var hospitalId = $(this).attr('data-hospital-id');
      selectHospital(hospitalId, 'directory');
    });

    // Delegated close button inside selected hospital details panel
    $('#selected-detail-panel').on('click', '#clear-selection-btn', function () {
      selectHospital(null, 'detail');
    });

    // Show on map button inside details panel
    $('#selected-detail-panel').on('click', '#show-on-map-btn', function () {
      var hospitalId = $(this).attr('data-hospital-id') || state.selectedId;
      if (!hospitalId) {
        return;
      }
      if (isMobileViewport()) {
        setMobileView('map');
        global.setTimeout(function () {
          App.Map.invalidateSize();
          App.Map.focusHospital(hospitalId);
        }, 60);
      } else {
        App.Map.focusHospital(hospitalId);
      }
    });

    // Copy WGS84 coordinates button inside details panel
    $('#selected-detail-panel').on('click', '#copy-coords-btn', function () {
      var $btn = $(this);
      var coordsText = $btn.attr('data-coords');
      if (!coordsText) {
        return;
      }

      function showCopiedFeedback() {
        $btn.addClass('is-copied');
        $btn.find('.copy-label').text('Copied');
        global.setTimeout(function () {
          $btn.removeClass('is-copied');
          $btn.find('.copy-label').text('Copy');
        }, 1800);
      }

      if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
        global.navigator.clipboard.writeText(coordsText).then(showCopiedFeedback, showCopiedFeedback);
      } else {
        var ta = global.document.createElement('textarea');
        ta.value = coordsText;
        ta.setAttribute('readonly', 'readonly');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        global.document.body.appendChild(ta);
        ta.select();
        try {
          global.document.execCommand('copy');
        } catch (_err) {
          // Ignore clipboard fallback errors
        }
        global.document.body.removeChild(ta);
        showCopiedFeedback();
      }
    });

    // Sidebar collapse and expand controls (desktop)
    $('#collapse-sidebar-btn').on('click', function () {
      state.sidebarCollapsed = true;
      $('#main-workspace').addClass('is-sidebar-collapsed');
      $('#expand-sidebar-btn').prop('hidden', false);
      global.setTimeout(function () {
        App.Map.invalidateSize();
      }, 180);
    });

    $('#expand-sidebar-btn').on('click', function () {
      state.sidebarCollapsed = false;
      $('#main-workspace').removeClass('is-sidebar-collapsed');
      $('#expand-sidebar-btn').prop('hidden', true);
      global.setTimeout(function () {
        App.Map.invalidateSize();
      }, 180);
    });

    // Clear search input button
    $('#clear-search-btn').on('click', function () {
      state.query = '';
      if (state.allFeatures.length > 0) {
        applyFilters({ fitMap: false });
      } else {
        syncViews({ updateMap: false });
      }
      $('#hospital-search-input').trigger('focus');
    });

    // Search input (literal matching via jQuery event)
    $('#hospital-search-input').on('input', function () {
      state.query = $(this).val();
      if (state.allFeatures.length > 0) {
        applyFilters({ fitMap: false });
      }
    });

    // Category filter buttons (AND semantics with search)
    $('.category-filter-group').on('click', '.filter-chip', function () {
      var nextCategory = $(this).attr('data-category');
      if (!nextCategory || state.allFeatures.length === 0) {
        return;
      }
      state.category = nextCategory;
      applyFilters({ fitMap: false });
    });

    // Clear filters in header or empty-results notice (no new network request)
    $('#reset-filters-btn').on('click', function () {
      resetFilters();
    });

    $('#directory-body').on('click', '.clear-filters-inline-btn', function () {
      resetFilters();
      $('#hospital-search-input').trigger('focus');
    });

    // Unified GIS map control dock
    $('#zoom-in-btn').on('click', function () {
      App.Map.zoomIn();
    });

    $('#zoom-out-btn').on('click', function () {
      App.Map.zoomOut();
    });

    $('#fit-results-btn').on('click', function () {
      App.Map.fitHospitals();
    });

    $('#reset-view-btn').on('click', function () {
      App.Map.resetView();
    });

    $('#toggle-legend-btn').on('click', function () {
      var $legend = $('#map-legend');
      var isHidden = $legend.prop('hidden');
      $legend.prop('hidden', !isHidden);
      $(this)
        .toggleClass('is-active', isHidden)
        .attr('aria-expanded', isHidden ? 'true' : 'false');
    });

    // Basemap switcher popover
    function closeBasemapPopover() {
      $('#basemap-popover').prop('hidden', true);
      $('#basemap-toggle-btn').removeClass('is-active').attr('aria-expanded', 'false');
    }

    function syncBasemapUi(activeId) {
      $('#basemap-popover .basemap-opt').each(function () {
        var $opt = $(this);
        var isSelected = $opt.attr('data-basemap') === activeId;
        $opt.toggleClass('is-active', isSelected).attr('aria-checked', isSelected ? 'true' : 'false');
      });
    }

    $('#basemap-toggle-btn').on('click', function (event) {
      event.stopPropagation();
      var $pop = $('#basemap-popover');
      var isHidden = $pop.prop('hidden');
      $pop.prop('hidden', !isHidden);
      $(this)
        .toggleClass('is-active', isHidden)
        .attr('aria-expanded', isHidden ? 'true' : 'false');
    });

    $('#basemap-popover').on('click', '.basemap-opt', function () {
      var nextId = $(this).attr('data-basemap');
      if (nextId) {
        App.Map.setBasemap(nextId);
        syncBasemapUi(nextId);
      }
      closeBasemapPopover();
    });

    $(global.document).on('click', function (event) {
      var $pop = $('#basemap-popover');
      if (!$pop.prop('hidden') && $(event.target).closest('#basemap-popover, #basemap-toggle-btn').length === 0) {
        closeBasemapPopover();
      }
    });

    $(global.document).on('keydown', function (event) {
      if (event.key === 'Escape' && !$('#basemap-popover').prop('hidden')) {
        closeBasemapPopover();
        $('#basemap-toggle-btn').trigger('focus');
      }
    });

    // Fullscreen toggle on the map stage
    function updateFullscreenUi() {
      var fsEl = global.document.fullscreenElement || global.document.webkitFullscreenElement;
      var isFs = Boolean(fsEl);
      var $fsBtn = $('#fullscreen-btn');
      $fsBtn
        .toggleClass('is-active', isFs)
        .attr('aria-pressed', isFs ? 'true' : 'false')
        .attr('aria-label', isFs ? 'Exit fullscreen map' : 'Toggle fullscreen map');
      if (isFs) {
        $fsBtn.find('.icon-expand').attr('hidden', 'hidden');
        $fsBtn.find('.icon-compress').removeAttr('hidden');
      } else {
        $fsBtn.find('.icon-expand').removeAttr('hidden');
        $fsBtn.find('.icon-compress').attr('hidden', 'hidden');
      }
      global.setTimeout(function () {
        App.Map.invalidateSize();
      }, 120);
    }

    $('#fullscreen-btn').on('click', function () {
      var mapStage = global.document.getElementById('map-section');
      var fsEl = global.document.fullscreenElement || global.document.webkitFullscreenElement;
      if (!fsEl && mapStage) {
        if (typeof mapStage.requestFullscreen === 'function') {
          mapStage.requestFullscreen().catch(function () {});
        } else if (typeof mapStage.webkitRequestFullscreen === 'function') {
          mapStage.webkitRequestFullscreen();
        }
      } else if (fsEl) {
        if (typeof global.document.exitFullscreen === 'function') {
          global.document.exitFullscreen().catch(function () {});
        } else if (typeof global.document.webkitExitFullscreen === 'function') {
          global.document.webkitExitFullscreen();
        }
      }
    });

    $(global.document).on('fullscreenchange webkitfullscreenchange', updateFullscreenUi);

    // Mobile bottom sheet handle toggle & Map/Directory tabs
    $('#mobile-sheet-toggle').on('click', function () {
      var current = $('#main-workspace').attr('data-sheet-state');
      setMobileView(current === 'open' ? 'map' : 'list');
    });

    $('.mobile-view-switch').on('click', '.mobile-tab-btn', function () {
      var targetView = $(this).attr('data-mobile-tab');
      setMobileView(targetView);
    });

    // Open mobile drawer when focusing search input
    $('#hospital-search-input').on('focus', function () {
      if (isMobileViewport() && $('#main-workspace').attr('data-sheet-state') !== 'open') {
        setMobileView('list');
      }
    });

    // Opt-in browser location controls (never requested automatically)
    $('#locate-me-btn, #map-locate-btn').on('click', function () {
      requestUserLocation();
    });

    $('#clear-location-btn').on('click', function () {
      clearUserLocation();
    });

    // Download visible validated GeoJSON (excludes user location)
    $('#export-geojson-btn').on('click', function () {
      exportVisibleGeoJSON();
    });
  }

  function getStateSnapshot() {
    return {
      status: state.status,
      totalCount: state.allFeatures.length,
      visibleCount: state.visibleFeatures.length,
      selectedId: state.selectedId,
      query: state.query,
      category: state.category,
      tileStatus: state.tileStatus,
      lastLoadedAt: state.lastLoadedAt
    };
  }

  function initApp() {
    initTheme();
    checkProtocolWarning();
    bindDialogControls();
    bindAppControls();

    App.Map.initMap('hospital-map', {
      initialBasemap: state.theme === 'dark' ? 'dark' : 'clean',
      onTileStatusChange: function (status) {
        updateTileWarning(status);
      },
      onBasemapChange: function (activeId) {
        $('#basemap-popover .basemap-opt').each(function () {
          var $opt = $(this);
          var isSelected = $opt.attr('data-basemap') === activeId;
          $opt.toggleClass('is-active', isSelected).attr('aria-checked', isSelected ? 'true' : 'false');
        });
      },
      onMarkerSelect: function (hospitalId) {
        selectHospital(hospitalId, 'marker');
      },
      onPointerMove: function (lat, lng, isCenter) {
        App.UI.renderPointerCoords(lat, lng, isCenter);
      }
    });

    // Collapse legend by default on narrow mobile screens so map canvas stays unobstructed
    if (global.innerWidth && global.innerWidth <= 768) {
      $('#map-legend').prop('hidden', true);
      $('#toggle-legend-btn').removeClass('is-active').attr('aria-expanded', 'false');
    }

    syncViews({ updateMap: false });

    $(global).on('resize', function () {
      App.Map.invalidateSize();
    });
  }

  App.Main = {
    initApp: initApp,
    loadHospitals: loadHospitals,
    selectHospital: selectHospital,
    applyFilters: applyFilters,
    resetFilters: resetFilters,
    requestUserLocation: requestUserLocation,
    clearUserLocation: clearUserLocation,
    getStateSnapshot: getStateSnapshot
  };

  global.IslamabadHospitals = App;

  $(function () {
    initApp();
  });
})(window, window.jQuery);
