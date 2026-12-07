/*
 * UI rendering module for Islamabad Hospital Explorer.
 * Renders compact sidebar controls, skeleton loaders, hairline-separated hospital directory,
 * slide-in hospital details panel, and map/location status indicators.
 * Constructs all dataset-driven DOM nodes safely via textContent / jQuery .text().
 */
(function (global, $) {
  'use strict';

  var App = global.IslamabadHospitals || {};

  function getCopy() {
    return (App.Config && App.Config.COPY) || {};
  }

  function safeCategorySlug(category) {
    if (category === 'Public' || category === 'Private') {
      return category.toLowerCase();
    }
    return 'unknown';
  }

  function formatPrecisionLabel(precision) {
    if (precision === 'campus_centroid') {
      return 'Campus centroid (approximate)';
    }
    if (precision === 'building_centroid') {
      return 'Building centroid (approximate)';
    }
    if (precision === 'building_point') {
      return 'Mapped facility point';
    }
    return 'Representative location';
  }

  function createIconEl(name, size) {
    if (App.Icons && typeof App.Icons.createIcon === 'function') {
      return App.Icons.createIcon(name, size || 15);
    }
    return null;
  }

  function formatCheckedDate(features) {
    if (!Array.isArray(features) || features.length === 0) {
      return null;
    }
    var latest = null;
    for (var i = 0; i < features.length; i += 1) {
      var d = features[i].properties.checked_on;
      if (typeof d === 'string' && (!latest || d > latest)) {
        latest = d;
      }
    }
    return latest;
  }

  function renderStatus(state) {
    var copy = getCopy();
    var $banner = $('#status-banner');
    var $text = $('#status-text');
    var $meta = $('#status-meta');
    var $badge = $('#dataset-badge');
    var $errorRow = $('#error-action-row');
    var $loadBtn = $('#load-hospitals-btn');
    var $reopenLabel = $('#reopen-sidebar-label');
    var $idleOverlay = $('#map-idle-overlay');

    var hasData = Array.isArray(state.allFeatures) && state.allFeatures.length > 0;

    $errorRow.prop('hidden', true);
    $meta.prop('hidden', true).text('');
    $banner.prop('hidden', false);

    if ($idleOverlay.length) {
      $idleOverlay.prop('hidden', state.status !== 'idle');
    }

    switch (state.status) {
      case 'idle':
        $badge.attr('data-state', 'idle').text('Not loaded');
        $banner.attr('data-tone', 'neutral');
        $text.text(copy.IDLE);
        $loadBtn.prop('disabled', false).text('Load hospitals');
        $reopenLabel.text('Hospitals');
        break;

      case 'loading':
        $badge.attr('data-state', 'loading').text('Loading');
        $banner.attr('data-tone', 'loading');
        $text.text(copy.LOADING);
        $loadBtn.prop('disabled', true).text('Loading...');
        $reopenLabel.text('Loading...');
        break;

      case 'refreshing':
        $badge.attr('data-state', 'refreshing').text('Refreshing');
        $banner.attr('data-tone', 'loading');
        $text.text(copy.REFRESHING);
        $meta
          .prop('hidden', false)
          .text('Keeping ' + state.allFeatures.length + ' loaded hospitals visible.');
        $loadBtn.prop('disabled', true).text('Reloading...');
        break;

      case 'ready': {
        var total = state.allFeatures.length;
        $badge.attr('data-state', 'ready').text(total + ' loaded');
        $banner.attr('data-tone', 'success').prop('hidden', true);
        $text.text('Loaded ' + total + ' verified hospital locations in Islamabad.');
        $loadBtn.prop('disabled', false).text('Reload data');
        $reopenLabel.text('Hospitals (' + state.visibleFeatures.length + ')');
        break;
      }

      case 'empty':
        $badge.attr('data-state', 'empty').text('0 loaded');
        $banner.attr('data-tone', 'neutral');
        $text.text(copy.EMPTY);
        $loadBtn.prop('disabled', false).text('Reload data');
        $reopenLabel.text('Hospitals (0)');
        break;

      case 'stale':
        $badge.attr('data-state', 'stale').text('Previously loaded');
        $banner.attr('data-tone', 'warning');
        $text.text(copy.STALE_WARNING);
        $meta
          .prop('hidden', false)
          .text(state.allFeatures.length + ' previously loaded records retained.');
        $errorRow.prop('hidden', false);
        $loadBtn.prop('disabled', false).text('Reload data');
        $reopenLabel.text('Hospitals (' + state.visibleFeatures.length + ')');
        break;

      case 'error':
      default:
        $badge.attr('data-state', 'error').text('Load failed');
        $banner.attr('data-tone', 'error');
        $text.text(state.lastErrorMessage || copy.REQUEST_ERROR);
        $errorRow.prop('hidden', false);
        $loadBtn.prop('disabled', false).text(hasData ? 'Reload data' : 'Load hospitals');
        $reopenLabel.text('Hospitals');
        break;
    }
  }

  function renderFilters(state) {
    var hasData = Array.isArray(state.allFeatures) && state.allFeatures.length > 0;
    var counts = App.Data ? App.Data.computeCategoryCounts(state.allFeatures) : null;
    var $search = $('#hospital-search-input');
    var $clearSearch = $('#clear-search-btn');
    var $resetBtn = $('#reset-filters-btn');
    var hasQuery = Boolean(state.query && state.query.length > 0);
    var hasActiveFilter = Boolean(state.query.trim()) || state.category !== 'All';

    $search.prop('disabled', !hasData);
    if ($search.val() !== state.query) {
      $search.val(state.query);
    }

    $clearSearch.prop('hidden', !(hasData && hasQuery));
    $resetBtn.prop('hidden', !(hasData && hasActiveFilter));

    $('.filter-chip').each(function () {
      var $btn = $(this);
      var cat = $btn.attr('data-category');
      var isActive = cat === state.category;

      $btn
        .prop('disabled', !hasData)
        .toggleClass('is-active', isActive)
        .attr('aria-pressed', isActive ? 'true' : 'false')
        .empty();

      $('<span>', { class: 'chip-label' }).text(cat).appendTo($btn);
      if (hasData && counts && Object.prototype.hasOwnProperty.call(counts, cat)) {
        $('<span>', { class: 'chip-count tabular-value' }).text(String(counts[cat])).appendTo($btn);
      }
    });
  }

  function renderCounts(state) {
    var $count = $('#result-count');
    var hasLoadedOnce =
      state.status === 'ready' ||
      state.status === 'empty' ||
      state.status === 'refreshing' ||
      state.status === 'stale';

    if (!hasLoadedOnce) {
      $count.text('Islamabad Capital Territory');
      return;
    }

    var total = state.allFeatures.length;
    var visible = state.visibleFeatures.length;
    var checkedOn = formatCheckedDate(state.allFeatures);
    var countText = '';

    if (total === 0) {
      countText = '0 hospitals';
    } else if (visible === total) {
      countText = total + ' verified hospitals';
    } else {
      countText = visible + ' of ' + total + ' hospitals';
    }

    if (checkedOn && visible === total && total > 0) {
      countText += '  \u00B7  Checked ' + checkedOn;
    }

    $count.text(countText);
  }

  function buildSkeletonList() {
    var $wrap = $('<div>', { class: 'skeleton-list', 'aria-label': 'Loading hospital records' });
    for (var i = 0; i < 6; i += 1) {
      var $row = $('<div>', { class: 'skeleton-row' });
      $('<div>', { class: 'skeleton-line skeleton-title' }).appendTo($row);
      $('<div>', { class: 'skeleton-line skeleton-sub' }).appendTo($row);
      $wrap.append($row);
    }
    return $wrap;
  }

  function renderDirectory(state) {
    var copy = getCopy();
    var $body = $('#directory-body');
    $body.empty();

    if (state.status === 'idle') {
      var $idle = $('<div>', { class: 'directory-empty-idle' });
      var pinIcon = createIconEl('mapPin', 22);
      if (pinIcon) {
        var $iconWrap = $('<div>', { class: 'empty-icon-wrap' });
        $iconWrap.append(pinIcon);
        $idle.append($iconWrap);
      }
      $('<p>', { class: 'empty-title' }).text('Islamabad hospital directory').appendTo($idle);
      $('<p>', { class: 'empty-sub' })
        .text('Select Load hospitals above to fetch and browse verified public and private facilities.')
        .appendTo($idle);
      $body.append($idle);
      return;
    }

    if (state.status === 'loading') {
      $body.append(buildSkeletonList());
      return;
    }

    if (state.status === 'error') {
      var $err = $('<div>', { class: 'directory-empty-idle' });
      var alertIcon = createIconEl('alertCircle', 22);
      if (alertIcon) {
        var $errIconWrap = $('<div>', { class: 'empty-icon-wrap is-error' });
        $errIconWrap.append(alertIcon);
        $err.append($errIconWrap);
      }
      $('<p>', { class: 'empty-title' }).text('Dataset unavailable').appendTo($err);
      $('<p>', { class: 'empty-sub' })
        .text('Hospital data could not be loaded. Use Try again above to retry.')
        .appendTo($err);
      $body.append($err);
      return;
    }

    if (state.status === 'empty' || state.allFeatures.length === 0) {
      var $empty = $('<div>', { class: 'directory-empty-idle' });
      $('<p>', { class: 'empty-title' }).text('No records in dataset').appendTo($empty);
      $('<p>', { class: 'empty-sub' }).text(copy.EMPTY).appendTo($empty);
      $body.append($empty);
      return;
    }

    if (state.visibleFeatures.length === 0) {
      var $noMatch = $('<div>', { class: 'directory-empty-filter' });
      $('<p>', { class: 'empty-title' }).text('No matching hospitals').appendTo($noMatch);
      $('<p>', { class: 'empty-sub' }).text(copy.NO_MATCHES).appendTo($noMatch);
      $('<button>', {
        type: 'button',
        class: 'btn btn-secondary btn-compact clear-filters-inline-btn'
      })
        .text('Clear search and filters')
        .appendTo($noMatch);
      $body.append($noMatch);
      return;
    }

    var $list = $('<ul>', { class: 'hospital-list', role: 'list' });
    var distances = state.distancesById || null;

    for (var i = 0; i < state.visibleFeatures.length; i += 1) {
      var feature = state.visibleFeatures[i];
      var props = feature.properties;
      var id = props.hospital_id;
      var isSelected = id === state.selectedId;
      var isNearest = state.nearestHospitalId && id === state.nearestHospitalId;
      var catSlug = safeCategorySlug(props.hospital_type);

      var $item = $('<li>', { class: 'hospital-list-item' });
      var $btn = $('<button>', {
        type: 'button',
        class: 'hospital-item-btn' + (isSelected ? ' is-selected' : ''),
        'data-hospital-id': id,
        'aria-pressed': isSelected ? 'true' : 'false'
      });

      var $main = $('<div>', { class: 'hospital-item-main' });

      var $nameRow = $('<div>', { class: 'hospital-item-top' });
      $('<span>', {
        class: 'cat-dot cat-dot-' + catSlug,
        'aria-hidden': 'true'
      }).appendTo($nameRow);
      $('<span>', { class: 'hospital-item-name' }).text(props.hospital_name).appendTo($nameRow);
      $main.append($nameRow);

      var metaParts = [props.hospital_type];
      if (props.sector) {
        metaParts.push(props.sector);
      } else if (props.address) {
        metaParts.push(props.address);
      }

      var $metaRow = $('<div>', { class: 'hospital-item-meta' });
      $('<span>', { class: 'hospital-item-meta-text' })
        .text(metaParts.join('  \u00B7  '))
        .appendTo($metaRow);

      if (distances && typeof distances[id] === 'number' && Number.isFinite(distances[id])) {
        var $distBadge = $('<span>', {
          class: 'hospital-item-distance tabular-value',
          title: 'Straight-line distance (approx.)'
        }).text(distances[id].toFixed(1) + ' km');
        if (isNearest) {
          $('<span>', { class: 'nearest-tag' }).text('Nearest').appendTo($metaRow);
        }
        $metaRow.append($distBadge);
      }

      $main.append($metaRow);
      $btn.append($main);

      var $actionHint = $('<span>', {
        class: 'hospital-item-locate',
        'aria-hidden': 'true'
      });
      var pinSvg = createIconEl('mapPin', 14);
      if (pinSvg) {
        $actionHint.append(pinSvg);
      }
      $btn.append($actionHint);

      $item.append($btn);
      $list.append($item);
    }

    $body.append($list);
  }

  function renderDetails(state) {
    var copy = getCopy();
    var $panel = $('#selected-detail-panel');
    var $dirBody = $('#directory-body');
    if ($panel.length === 0) {
      return;
    }

    var selected = null;
    if (state.selectedId && App.Data) {
      selected = App.Data.getHospitalById(state.visibleFeatures, state.selectedId);
    }

    if (!selected) {
      $panel.prop('hidden', true).empty();
      $dirBody.prop('hidden', false);
      return;
    }

    var props = selected.properties;
    var coords = selected.geometry.coordinates;
    var distanceKm = state.distancesById ? state.distancesById[props.hospital_id] : undefined;
    var catSlug = safeCategorySlug(props.hospital_type);
    var safeWebsite = props.website && App.Data ? App.Data.sanitizeHttpsUrl(props.website) : null;

    $dirBody.prop('hidden', true);
    $panel.prop('hidden', false).empty();

    // Top bar: Back to full directory
    var $topBar = $('<div>', { class: 'detail-topbar' });
    var $backBtn = $('<button>', {
      type: 'button',
      class: 'detail-back-btn',
      id: 'clear-selection-btn',
      'aria-label': 'Back to hospital directory'
    });
    var backIcon = createIconEl('arrowLeft', 14);
    if (backIcon) {
      $backBtn.append(backIcon);
    }
    $('<span>').text('All hospitals').appendTo($backBtn);
    $topBar.append($backBtn);
    $panel.append($topBar);

    // Header: Title + category badge
    var $hero = $('<div>', { class: 'detail-hero' });
    $('<span>', { class: 'category-pill category-' + catSlug })
      .text(props.hospital_type + ' hospital')
      .appendTo($hero);
    $('<h3>', { class: 'detail-title' }).text(props.hospital_name).appendTo($hero);
    if (props.sector) {
      $('<p>', { class: 'detail-sector-sub' }).text('Sector ' + props.sector + ', Islamabad').appendTo($hero);
    }
    $panel.append($hero);

    // Primary action row: Show on map + Website (if verified)
    var $actions = $('<div>', { class: 'detail-actions' });
    var $showMapBtn = $('<button>', {
      type: 'button',
      class: 'btn btn-primary btn-sm',
      id: 'show-on-map-btn',
      'data-hospital-id': props.hospital_id
    });
    var mapPinIcon = createIconEl('mapPin', 14);
    if (mapPinIcon) {
      $showMapBtn.append(mapPinIcon);
    }
    $('<span>').text('Show on map').appendTo($showMapBtn);
    $actions.append($showMapBtn);

    if (safeWebsite) {
      var $webLink = $('<a>', {
        class: 'btn btn-secondary btn-sm popup-link-btn',
        href: safeWebsite,
        target: '_blank',
        rel: 'noopener noreferrer'
      });
      $('<span>').text('Website').appendTo($webLink);
      var extIcon = createIconEl('externalLink', 13);
      if (extIcon) {
        $webLink.append(extIcon);
      }
      $actions.append($webLink);
    }
    $panel.append($actions);

    // Structured verified metadata list
    var $dl = $('<dl>', { class: 'detail-meta' });

    function addDetail(label, value, extraClass) {
      var $row = $('<div>', { class: 'detail-row' });
      $('<dt>').text(label).appendTo($row);
      $('<dd>', { class: extraClass || '' }).text(value).appendTo($row);
      $dl.append($row);
    }

    addDetail('Address', props.address || copy.UNKNOWN_VALUE);
    if (props.sector) {
      addDetail('Sector / Area', props.sector);
    }

    // Coordinates row with working Copy coordinates button
    var coordStr = coords[1].toFixed(5) + ', ' + coords[0].toFixed(5);
    var coordDisplay = coords[1].toFixed(5) + ' N, ' + coords[0].toFixed(5) + ' E';
    var $coordRow = $('<div>', { class: 'detail-row detail-row-coords' });
    var $coordHead = $('<div>', { class: 'detail-coord-head' });
    $('<dt>').text('Coordinates (WGS84)').appendTo($coordHead);
    var $copyBtn = $('<button>', {
      type: 'button',
      class: 'copy-coords-btn',
      id: 'copy-coords-btn',
      'data-coords': coordStr,
      'aria-label': 'Copy coordinates to clipboard'
    });
    var copyIcon = createIconEl('copy', 12);
    if (copyIcon) {
      $copyBtn.append(copyIcon);
    }
    $('<span>', { class: 'copy-label' }).text('Copy').appendTo($copyBtn);
    $coordHead.append($copyBtn);
    $coordRow.append($coordHead);
    $('<dd>', { class: 'tabular-value mono-value' }).text(coordDisplay).appendTo($coordRow);
    $dl.append($coordRow);

    if (typeof distanceKm === 'number' && Number.isFinite(distanceKm)) {
      addDetail(
        'Straight-line distance (approx.)',
        distanceKm.toFixed(2) + ' km (geometric, not driving route)',
        'tabular-value'
      );
    }

    addDetail('Location precision', formatPrecisionLabel(props.location_precision));

    var sourceParts = [];
    if (props.osm_id) {
      sourceParts.push('OpenStreetMap (' + props.osm_id + ')');
    } else {
      sourceParts.push('OpenStreetMap contributors');
    }
    if (props.checked_on) {
      sourceParts.push('Verified ' + props.checked_on);
    }
    addDetail('Data source', sourceParts.join('  \u00B7  '));

    if (Array.isArray(props.aliases) && props.aliases.length > 0) {
      addDetail('Also known as', props.aliases.join(', '));
    }

    $panel.append($dl);
  }

  function scrollSelectedItemIntoView(hospitalId) {
    if (!hospitalId) {
      return;
    }
    var btn = $('#directory-body').find('.hospital-item-btn').filter(function () {
      return $(this).attr('data-hospital-id') === hospitalId;
    })[0];

    if (btn && typeof btn.scrollIntoView === 'function') {
      var behavior = App.Map && App.Map.prefersReducedMotion() ? 'auto' : 'smooth';
      btn.scrollIntoView({ block: 'nearest', behavior: behavior });
    }
  }

  function renderLocationStatus(state) {
    var $wrap = $('#location-status-wrap');
    var $box = $('#location-status');
    var $locateBtn = $('#locate-me-btn');
    var $mapLocateBtn = $('#map-locate-btn');
    var $clearBtn = $('#clear-location-btn');
    var $legendUser = $('#legend-user-location');

    var isRequesting = state.locationStatus === 'requesting';
    var isActive = Boolean(state.userLocation);

    $locateBtn
      .prop('disabled', isRequesting)
      .toggleClass('is-active', isActive)
      .attr('aria-pressed', isActive ? 'true' : 'false');

    if ($mapLocateBtn.length) {
      $mapLocateBtn
        .prop('disabled', isRequesting)
        .toggleClass('is-active', isActive)
        .attr('aria-pressed', isActive ? 'true' : 'false');
    }

    $clearBtn.prop('hidden', !isActive);
    $legendUser.prop('hidden', !isActive);

    if (!state.locationMessage && !state.userLocation) {
      $wrap.prop('hidden', true);
      $box.prop('hidden', true).text('');
      return;
    }

    $wrap.prop('hidden', false);
    $box.prop('hidden', false);

    if (state.locationStatus === 'error') {
      $box.attr('data-tone', 'warning').text(state.locationMessage);
      return;
    }

    if (isRequesting) {
      $box.attr('data-tone', 'neutral').text('Requesting browser location...');
      return;
    }

    if (state.userLocation) {
      var parts = [];
      if (state.nearestHospitalId && App.Data) {
        var nearest = App.Data.getHospitalById(state.visibleFeatures, state.nearestHospitalId);
        var dist = state.distancesById ? state.distancesById[state.nearestHospitalId] : null;
        if (nearest && typeof dist === 'number') {
          parts.push(
            'Nearest: ' +
              nearest.properties.hospital_name +
              ' (Straight-line distance (approx.): ' +
              dist.toFixed(2) +
              ' km).'
          );
        }
      } else if (state.allFeatures.length === 0) {
        parts.push('Location active. Load hospitals to see straight-line distances.');
      } else {
        parts.push('Location active. Clear filters to see nearest hospital.');
      }

      if (state.userLocation.outsideScope) {
        parts.push('Outside Islamabad Capital Territory.');
      }

      $box.attr('data-tone', state.userLocation.outsideScope ? 'warning' : 'success').text(parts.join(' '));
    }
  }

  function renderMapControls(state) {
    var hasVisible = Array.isArray(state.visibleFeatures) && state.visibleFeatures.length > 0;
    $('#fit-results-btn').prop('disabled', !hasVisible);

    var $exportBtn = $('#export-geojson-btn');
    var label = hasVisible && state.visibleFeatures.length < state.allFeatures.length
      ? 'Download filtered GeoJSON'
      : 'Download GeoJSON';

    $exportBtn
      .prop('disabled', !hasVisible)
      .attr('aria-label', label)
      .attr('title', label);

    var $srLabel = $exportBtn.find('.sr-only');
    if ($srLabel.length === 0) {
      $('<span>', { class: 'sr-only' }).text(label).appendTo($exportBtn);
    } else {
      $srLabel.text(label);
    }
  }

  function renderPointerCoords(lat, lng, isCenter) {
    var prefix = isCenter ? 'Center ' : 'Cursor ';
    $('#map-coord-readout').text(prefix + lat.toFixed(4) + ' N, ' + lng.toFixed(4) + ' E');
  }

  App.UI = {
    renderStatus: renderStatus,
    renderFilters: renderFilters,
    renderCounts: renderCounts,
    renderDirectory: renderDirectory,
    renderDetails: renderDetails,
    renderLocationStatus: renderLocationStatus,
    renderMapControls: renderMapControls,
    renderPointerCoords: renderPointerCoords,
    scrollSelectedItemIntoView: scrollSelectedItemIntoView
  };

  global.IslamabadHospitals = App;
})(window, window.jQuery);
