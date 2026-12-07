/*
 * UI rendering module for Islamabad Hospital Explorer.
 * Renders status banners, button labels, hospital directory list, and selected detail panel.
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

    var hasData = Array.isArray(state.allFeatures) && state.allFeatures.length > 0;
    var checkedOn = formatCheckedDate(state.allFeatures);

    $errorRow.prop('hidden', true);
    $meta.prop('hidden', true).text('');

    switch (state.status) {
      case 'idle':
        $badge.attr('data-state', 'idle').text('Not loaded');
        $banner.attr('data-tone', 'neutral');
        $text.text(copy.IDLE);
        $loadBtn.prop('disabled', false).text('Load hospitals');
        break;

      case 'loading':
        $badge.attr('data-state', 'loading').text('Loading');
        $banner.attr('data-tone', 'loading');
        $text.text(copy.LOADING);
        $loadBtn.prop('disabled', true).text('Loading hospitals...');
        break;

      case 'refreshing':
        $badge.attr('data-state', 'refreshing').text('Refreshing');
        $banner.attr('data-tone', 'loading');
        $text.text(copy.REFRESHING);
        $meta
          .prop('hidden', false)
          .text('Keeping ' + state.allFeatures.length + ' previously loaded hospitals visible while refreshing.');
        $loadBtn.prop('disabled', true).text('Reloading data...');
        break;

      case 'ready': {
        var total = state.allFeatures.length;
        var visible = state.visibleFeatures.length;
        $badge.attr('data-state', 'ready').text(total + ' loaded');
        $banner.attr('data-tone', 'success');
        if (visible === total) {
          $text.text('Loaded ' + total + ' verified hospital locations in Islamabad.');
        } else {
          $text.text('Showing ' + visible + ' of ' + total + ' loaded hospital locations.');
        }
        if (checkedOn) {
          $meta.prop('hidden', false).text('Source-checked on ' + checkedOn + ' (Islamabad Capital Territory).');
        }
        $loadBtn.prop('disabled', false).text('Reload data');
        break;
      }

      case 'empty':
        $badge.attr('data-state', 'empty').text('0 loaded');
        $banner.attr('data-tone', 'neutral');
        $text.text(copy.EMPTY);
        $loadBtn.prop('disabled', false).text('Reload data');
        break;

      case 'stale':
        $badge.attr('data-state', 'stale').text('Previously loaded');
        $banner.attr('data-tone', 'warning');
        $text.text(copy.STALE_WARNING);
        $meta
          .prop('hidden', false)
          .text(
            (state.lastErrorMessage || copy.REQUEST_ERROR) +
              ' (' +
              state.allFeatures.length +
              ' previously loaded records retained.)'
          );
        $errorRow.prop('hidden', false);
        $loadBtn.prop('disabled', false).text('Reload data');
        break;

      case 'error':
      default:
        $badge.attr('data-state', 'error').text('Load failed');
        $banner.attr('data-tone', 'error');
        $text.text(state.lastErrorMessage || copy.REQUEST_ERROR);
        $errorRow.prop('hidden', false);
        $loadBtn.prop('disabled', false).text(hasData ? 'Reload data' : 'Load hospitals');
        break;
    }
  }

  function renderFilters(state) {
    var hasData = Array.isArray(state.allFeatures) && state.allFeatures.length > 0;
    var counts = App.Data ? App.Data.computeCategoryCounts(state.allFeatures) : null;
    var $search = $('#hospital-search-input');
    var $resetBtn = $('#reset-filters-btn');
    var hasActiveFilter = Boolean(state.query.trim()) || state.category !== 'All';

    $search.prop('disabled', !hasData);
    if ($search.val() !== state.query) {
      $search.val(state.query);
    }

    $resetBtn.prop('hidden', !(hasData && hasActiveFilter));

    $('.filter-chip').each(function () {
      var $btn = $(this);
      var cat = $btn.attr('data-category');
      var isActive = cat === state.category;
      var label = cat;
      if (hasData && counts && Object.prototype.hasOwnProperty.call(counts, cat)) {
        label = cat + ' (' + counts[cat] + ')';
      }
      $btn
        .prop('disabled', !hasData)
        .toggleClass('is-active', isActive)
        .attr('aria-pressed', isActive ? 'true' : 'false')
        .text(label);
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
      $count.text('');
      return;
    }

    var total = state.allFeatures.length;
    var visible = state.visibleFeatures.length;
    if (total === 0) {
      $count.text('0 hospitals');
    } else if (visible === total) {
      $count.text(total + ' hospitals');
    } else {
      $count.text(visible + ' of ' + total);
    }
  }

  function renderDirectory(state) {
    var copy = getCopy();
    var $body = $('#directory-body');
    $body.empty();

    if (state.status === 'idle') {
      $('<p>', { class: 'directory-placeholder' })
        .text('Hospital records appear here after you select Load hospitals.')
        .appendTo($body);
      return;
    }

    if (state.status === 'loading') {
      $('<p>', { class: 'directory-placeholder' }).text(copy.LOADING).appendTo($body);
      return;
    }

    if (state.status === 'error') {
      $('<p>', { class: 'directory-placeholder' })
        .text('Hospital data could not be loaded. Use Try again above to retry the request.')
        .appendTo($body);
      return;
    }

    if (state.status === 'empty' || state.allFeatures.length === 0) {
      $('<p>', { class: 'directory-placeholder' }).text(copy.EMPTY).appendTo($body);
      return;
    }

    if (state.visibleFeatures.length === 0) {
      var $noMatch = $('<div>', { class: 'directory-empty-filter' });
      $('<p>').text(copy.NO_MATCHES).appendTo($noMatch);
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

      var $item = $('<li>', { class: 'hospital-list-item' });
      var $btn = $('<button>', {
        type: 'button',
        class: 'hospital-item-btn' + (isSelected ? ' is-selected' : ''),
        'data-hospital-id': id,
        'aria-pressed': isSelected ? 'true' : 'false'
      });

      var $topRow = $('<div>', { class: 'hospital-item-top' });
      $('<span>', { class: 'hospital-item-name' }).text(props.hospital_name).appendTo($topRow);
      $('<span>', {
        class: 'category-pill category-' + safeCategorySlug(props.hospital_type)
      })
        .text(props.hospital_type)
        .appendTo($topRow);
      $btn.append($topRow);

      var secondaryText = props.address || props.sector || copy.UNKNOWN_VALUE;
      $('<span>', { class: 'hospital-item-address' }).text(secondaryText).appendTo($btn);

      if (distances && typeof distances[id] === 'number' && Number.isFinite(distances[id])) {
        var distLabel = 'Straight-line distance (approx.): ' + distances[id].toFixed(2) + ' km';
        var $distRow = $('<span>', { class: 'hospital-item-distance tabular-value' }).text(distLabel);
        if (isNearest) {
          $('<span>', { class: 'nearest-tag' }).text('Nearest in view').appendTo($distRow);
        }
        $btn.append($distRow);
      }

      $item.append($btn);
      $list.append($item);
    }

    $body.append($list);
  }

  function renderDetails(state) {
    var copy = getCopy();
    var $panel = $('#selected-detail-panel');
    if ($panel.length === 0) {
      return;
    }

    var selected = null;
    if (state.selectedId && App.Data) {
      selected = App.Data.getHospitalById(state.visibleFeatures, state.selectedId);
    }

    if (!selected) {
      $panel.prop('hidden', true).empty();
      return;
    }

    var props = selected.properties;
    var coords = selected.geometry.coordinates;
    var distanceKm = state.distancesById ? state.distancesById[props.hospital_id] : undefined;

    $panel.prop('hidden', false).empty();

    var $header = $('<div>', { class: 'detail-header' });
    $('<h3>', { class: 'detail-title' }).text(props.hospital_name).appendTo($header);
    $('<button>', {
      type: 'button',
      class: 'detail-close-btn',
      id: 'clear-selection-btn',
      'aria-label': 'Clear selected hospital'
    })
      .text('Clear')
      .appendTo($header);
    $panel.append($header);

    var $dl = $('<dl>', { class: 'detail-meta' });

    function addDetail(label, value, extraClass) {
      var $row = $('<div>', { class: 'detail-row' });
      $('<dt>').text(label).appendTo($row);
      $('<dd>', { class: extraClass || '' }).text(value).appendTo($row);
      $dl.append($row);
    }

    addDetail('Category', props.hospital_type);
    addDetail('Address', props.address || copy.UNKNOWN_VALUE);
    if (props.sector) {
      addDetail('Sector / Area', props.sector);
    }
    addDetail(
      'Coordinates (WGS84)',
      coords[1].toFixed(5) + ' N, ' + coords[0].toFixed(5) + ' E',
      'tabular-value'
    );
    if (typeof distanceKm === 'number' && Number.isFinite(distanceKm)) {
      addDetail('Straight-line distance (approx.)', distanceKm.toFixed(2) + ' km', 'tabular-value');
    }
    if (props.checked_on) {
      addDetail('Source-checked', props.checked_on, 'tabular-value');
    }

    $panel.append($dl);

    if (props.website && App.Data && App.Data.sanitizeHttpsUrl(props.website)) {
      var $linkWrap = $('<div>', { class: 'detail-link-row' });
      $('<a>', {
        class: 'popup-link',
        href: App.Data.sanitizeHttpsUrl(props.website),
        target: '_blank',
        rel: 'noopener noreferrer'
      })
        .text('Visit official hospital website')
        .appendTo($linkWrap);
      $panel.append($linkWrap);
    }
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
    var $box = $('#location-status');
    var $locateBtn = $('#locate-me-btn');
    var $clearBtn = $('#clear-location-btn');
    var $legendUser = $('#legend-user-location');

    $locateBtn.prop('disabled', state.locationStatus === 'requesting');
    $locateBtn.text(state.locationStatus === 'requesting' ? 'Locating...' : 'Use my location');
    $clearBtn.prop('hidden', !state.userLocation);
    $legendUser.prop('hidden', !state.userLocation);

    if (!state.locationMessage && !state.userLocation) {
      $box.prop('hidden', true).text('');
      return;
    }

    $box.prop('hidden', false);

    if (state.locationStatus === 'error') {
      $box.attr('data-tone', 'warning').text(state.locationMessage);
      return;
    }

    if (state.locationStatus === 'requesting') {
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
            'Nearest in visible results: ' +
              nearest.properties.hospital_name +
              ' (Straight-line distance (approx.): ' +
              dist.toFixed(2) +
              ' km). Not driving distance or emergency availability.'
          );
        }
      } else if (state.allFeatures.length === 0) {
        parts.push('Location active. Select Load hospitals to calculate approximate straight-line distances.');
      } else {
        parts.push('Location active. Clear filters to compute nearest visible hospital.');
      }

      if (state.userLocation.outsideScope) {
        parts.push('Note: Your current location is outside Islamabad Capital Territory, so straight-line distances are large.');
      }

      $box.attr('data-tone', state.userLocation.outsideScope ? 'warning' : 'success').text(parts.join(' '));
    }
  }

  function renderMapControls(state) {
    var hasVisible = Array.isArray(state.visibleFeatures) && state.visibleFeatures.length > 0;
    $('#fit-results-btn').prop('disabled', !hasVisible);
    var $exportBtn = $('#export-geojson-btn');
    $exportBtn.prop('disabled', !hasVisible);
    if (hasVisible) {
      var isFiltered = state.visibleFeatures.length < state.allFeatures.length;
      $exportBtn.text(isFiltered ? 'Download filtered GeoJSON' : 'Download GeoJSON');
    } else {
      $exportBtn.text('Download GeoJSON');
    }
  }

  function renderPointerCoords(lat, lng, isCenter) {
    var prefix = isCenter ? 'Map center (WGS84): ' : 'Map pointer (WGS84): ';
    $('#map-coord-readout').text(prefix + lat.toFixed(5) + ' N, ' + lng.toFixed(5) + ' E');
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
