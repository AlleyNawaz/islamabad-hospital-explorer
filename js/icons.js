/*
 * Lightweight inline SVG icon library for Islamabad Hospital Explorer.
 * Builds crisp geometric 24x24 stroke icons and architectural map pin SVGs
 * using safe DOM createElementNS calls without external CDN dependencies.
 */
(function (global) {
  'use strict';

  var App = global.IslamabadHospitals || {};
  var SVG_NS = 'http://www.w3.org/2000/svg';

  // Stroke icon primitives (24x24 viewBox, 1.75px stroke, clean rounded joins)
  var ICON_SHAPES = {
    search: [
      ['circle', { cx: '11', cy: '11', r: '7' }],
      ['path', { d: 'm20 20-3.5-3.5' }]
    ],
    x: [
      ['path', { d: 'M18 6 6 18' }],
      ['path', { d: 'm6 6 12 12' }]
    ],
    plus: [
      ['path', { d: 'M12 5v14' }],
      ['path', { d: 'M5 12h14' }]
    ],
    minus: [
      ['path', { d: 'M5 12h14' }]
    ],
    refresh: [
      ['path', { d: 'M21 12a9 9 0 1 1-2.64-6.36' }],
      ['path', { d: 'M21 3v6h-6' }]
    ],
    download: [
      ['path', { d: 'M12 3v12' }],
      ['path', { d: 'm7 10 5 5 5-5' }],
      ['path', { d: 'M5 21h14' }]
    ],
    locate: [
      ['circle', { cx: '12', cy: '12', r: '3' }],
      ['path', { d: 'M12 2v3' }],
      ['path', { d: 'M12 19v3' }],
      ['path', { d: 'M2 12h3' }],
      ['path', { d: 'M19 12h3' }],
      ['circle', { cx: '12', cy: '12', r: '7' }]
    ],
    compass: [
      ['circle', { cx: '12', cy: '12', r: '9' }],
      ['polygon', { points: '15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2' }]
    ],
    fit: [
      ['path', { d: 'M4 9V4h5' }],
      ['path', { d: 'M20 9V4h-5' }],
      ['path', { d: 'M4 15v5h5' }],
      ['path', { d: 'M20 15v5h-5' }],
      ['circle', { cx: '12', cy: '12', r: '2' }]
    ],
    layers: [
      ['polygon', { points: '12 3 21 7.5 12 12 3 7.5 12 3' }],
      ['path', { d: 'm3 12 9 4.5 9-4.5' }],
      ['path', { d: 'm3 16.5 9 4.5 9-4.5' }]
    ],
    legend: [
      ['rect', { x: '3', y: '5', width: '4', height: '4', rx: '1' }],
      ['path', { d: 'M10 7h11' }],
      ['circle', { cx: '5', cy: '12', r: '2' }],
      ['path', { d: 'M10 12h11' }],
      ['polygon', { points: '5 15 7 17 5 19 3 17' }],
      ['path', { d: 'M10 17h11' }]
    ],
    maximize: [
      ['path', { d: 'M15 3h6v6' }],
      ['path', { d: 'M9 21H3v-6' }],
      ['path', { d: 'm21 3-7 7' }],
      ['path', { d: 'm3 21 7-7' }]
    ],
    minimize: [
      ['path', { d: 'M4 14h6v6' }],
      ['path', { d: 'M20 10h-6V4' }],
      ['path', { d: 'm14 10 7-7' }],
      ['path', { d: 'm3 21 7-7' }]
    ],
    panelClose: [
      ['rect', { x: '3', y: '4', width: '18', height: '16', rx: '2' }],
      ['path', { d: 'M9 4v16' }],
      ['path', { d: 'm15 10-2 2 2 2' }]
    ],
    panelOpen: [
      ['rect', { x: '3', y: '4', width: '18', height: '16', rx: '2' }],
      ['path', { d: 'M9 4v16' }],
      ['path', { d: 'm13 10 2 2-2 2' }]
    ],
    copy: [
      ['rect', { x: '9', y: '9', width: '11', height: '11', rx: '2' }],
      ['path', { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' }]
    ],
    check: [
      ['path', { d: 'm5 12.5 4.5 4.5L19 7.5' }]
    ],
    externalLink: [
      ['path', { d: 'M15 3h6v6' }],
      ['path', { d: 'M10 14 21 3' }],
      ['path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' }]
    ],
    mapPin: [
      ['path', { d: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z' }],
      ['circle', { cx: '12', cy: '10', r: '2.2' }]
    ],
    arrowLeft: [
      ['path', { d: 'M19 12H5' }],
      ['path', { d: 'm12 19-7-7 7-7' }]
    ],
    chevronUp: [
      ['path', { d: 'm18 15-6-6-6 6' }]
    ],
    chevronDown: [
      ['path', { d: 'm6 9 6 6 6-6' }]
    ],
    sun: [
      ['circle', { cx: '12', cy: '12', r: '4' }],
      ['path', { d: 'M12 2v2' }],
      ['path', { d: 'M12 20v2' }],
      ['path', { d: 'm4.93 4.93 1.41 1.41' }],
      ['path', { d: 'm17.66 17.66 1.41 1.41' }],
      ['path', { d: 'M2 12h2' }],
      ['path', { d: 'M20 12h2' }],
      ['path', { d: 'm6.34 17.66-1.41 1.41' }],
      ['path', { d: 'm19.07 4.93-1.41 1.41' }]
    ],
    moon: [
      ['path', { d: 'M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11Z' }]
    ],
    github: [
      ['path', { d: 'M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21' }]
    ],
    alertCircle: [
      ['circle', { cx: '12', cy: '12', r: '9' }],
      ['path', { d: 'M12 8v4.5' }],
      ['path', { d: 'M12 16h.01' }]
    ],
    database: [
      ['ellipse', { cx: '12', cy: '5', rx: '8', ry: '3' }],
      ['path', { d: 'M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5' }],
      ['path', { d: 'M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3' }]
    ]
  };

  function createIcon(name, size) {
    var doc = global.document;
    var px = typeof size === 'number' ? size : 16;
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(px));
    svg.setAttribute('height', String(px));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'ui-icon');

    var shapes = ICON_SHAPES[name] || [];
    for (var i = 0; i < shapes.length; i += 1) {
      var tag = shapes[i][0];
      var attrs = shapes[i][1];
      var el = doc.createElementNS(SVG_NS, tag);
      var keys = Object.keys(attrs);
      for (var k = 0; k < keys.length; k += 1) {
        el.setAttribute(keys[k], attrs[keys[k]]);
      }
      svg.appendChild(el);
    }
    return svg;
  }

  /**
   * Static, trusted SVG markup for hospital category map pins.
   * Never interpolates untrusted dataset strings.
   * Distinct silhouette + color + medical symbol per ownership category:
   * - Public: Teal shield pin (#0D9488) with bold white medical cross
   * - Private: Royal-slate circular pin (#1D4ED8) with ringed medical cross
   * - Unknown: Slate diamond pin (#475569) with question emblem
   */
  function getHospitalMarkerHtml(category) {
    if (category === 'Public') {
      return (
        '<svg class="marker-pin-svg" viewBox="0 0 34 42" width="34" height="42" aria-hidden="true">' +
        '<path class="marker-pin-body" d="M17 2C9.4 2 4 6.2 4 13.8c0 8.5 8.1 17.5 13 24.4 4.9-6.9 13-15.9 13-24.4C30 6.2 24.6 2 17 2Z" fill="#0D9488" stroke="#FFFFFF" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<rect x="14.9" y="9.2" width="4.2" height="11.6" rx="1" fill="#FFFFFF"/>' +
        '<rect x="11.2" y="12.9" width="11.6" height="4.2" rx="1" fill="#FFFFFF"/>' +
        '</svg>'
      );
    }

    if (category === 'Private') {
      return (
        '<svg class="marker-pin-svg" viewBox="0 0 34 42" width="34" height="42" aria-hidden="true">' +
        '<path class="marker-pin-body" d="M17 3a12.5 12.5 0 0 0-12.5 12.5c0 8.2 9.4 18.6 12.5 22.8 3.1-4.2 12.5-14.6 12.5-22.8A12.5 12.5 0 0 0 17 3Z" fill="#1D4ED8" stroke="#FFFFFF" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<circle cx="17" cy="15.3" r="6.8" fill="none" stroke="#FFFFFF" stroke-width="1.6" opacity="0.9"/>' +
        '<rect x="15.4" y="11.1" width="3.2" height="8.4" rx="0.8" fill="#FFFFFF"/>' +
        '<rect x="12.8" y="13.7" width="8.4" height="3.2" rx="0.8" fill="#FFFFFF"/>' +
        '</svg>'
      );
    }

    return (
      '<svg class="marker-pin-svg" viewBox="0 0 34 42" width="34" height="42" aria-hidden="true">' +
      '<path class="marker-pin-body" d="M17 2.5 30 15.5 17 38.2 4 15.5 17 2.5Z" fill="#475569" stroke="#FFFFFF" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M14.6 13.1a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.3 1-1.3 1.9v.5" fill="none" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round"/>' +
      '<circle cx="17" cy="21.4" r="1.25" fill="#FFFFFF"/>' +
      '</svg>'
    );
  }

  App.Icons = {
    createIcon: createIcon,
    getHospitalMarkerHtml: getHospitalMarkerHtml
  };

  global.IslamabadHospitals = App;
})(window);
