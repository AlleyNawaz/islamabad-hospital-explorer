/*
 * Application entry point and lifecycle coordinator for Islamabad Hospital Explorer.
 * Initializes the map before any hospital data request and binds UI interactions via jQuery.
 */
(function (global, $) {
  'use strict';

  var App = global.IslamabadHospitals || {};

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
    $('#open-sources-btn').on('click', function () {
      openDialog($('#sources-dialog'), this);
    });

    $('#open-help-btn').on('click', function () {
      openDialog($('#help-dialog'), this);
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
    var $warning = $('#tile-warning-banner');
    if (tileStatus === 'error') {
      $warning.prop('hidden', false);
    } else {
      $warning.prop('hidden', true);
    }
  }

  function checkProtocolWarning() {
    if (global.location && global.location.protocol === 'file:') {
      $('#file-protocol-warning').prop('hidden', false);
    }
  }

  function initApp() {
    checkProtocolWarning();
    bindDialogControls();

    App.Map.initMap('hospital-map', {
      onTileStatusChange: function (status) {
        updateTileWarning(status);
      }
    });

    $(global).on('resize', function () {
      App.Map.invalidateSize();
    });
  }

  App.Main = {
    initApp: initApp
  };

  global.IslamabadHospitals = App;

  $(function () {
    initApp();
  });
})(window, window.jQuery);
