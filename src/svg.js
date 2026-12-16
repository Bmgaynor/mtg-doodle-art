import DOMPurify from 'dompurify';

/* ---------- untrusted scene SVG (from Claude or an imported story) -> a safe scene fragment ----------
   Keeps shapes, gradients and a few soft filters. Colors must be hex; paint references must point at
   ids inside the same drawing. Ids are renamed "__S__<n>" so renderScene() can make them unique. */
var MAX = 90000;
var TAGS = ['svg', 'g', 'defs', 'path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line',
  'lineargradient', 'radialgradient', 'stop', 'clippath',
  'filter', 'fegaussianblur', 'feturbulence', 'fedisplacementmap', 'fecolormatrix', 'femerge', 'femergenode', 'feoffset', 'feblend', 'fecomposite'];
var ATTRS = ['viewbox', 'id', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'fx', 'fy', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'points',
  'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'fill-rule', 'opacity', 'fill-opacity', 'stroke-opacity', 'transform',
  'offset', 'stop-color', 'stop-opacity', 'gradientunits', 'gradienttransform', 'spreadmethod', 'clip-path', 'clippathunits', 'filter',
  'stddeviation', 'basefrequency', 'numoctaves', 'seed', 'type', 'values', 'in', 'in2', 'result', 'scale', 'dx', 'dy', 'mode', 'operator',
  'xchannelselector', 'ychannelselector', 'filterunits', 'primitiveunits'];
var HEX = /^#[0-9a-f]{3,8}$/i;
var URL_REF = /^url\(\s*#([A-Za-z][\w-]{0,40})\s*\)$/;
var NUM = /^-?[\d.]+(e-?\d+)?%?$/i;
var TRANSFORM = /^(\s*(translate|rotate|scale|matrix|skewX|skewY)\(\s*-?[\d.]+(?:[\s,]+-?[\d.]+){0,5}\s*\)\s*)+$/;
var PAINT = ['fill', 'stroke', 'stop-color'];
var REFS = ['fill', 'stroke', 'clip-path', 'filter'];
var NUMERIC = ['opacity', 'fill-opacity', 'stroke-opacity', 'stop-opacity', 'stroke-width', 'stddeviation', 'scale'];

// Accepts a whole <svg> or a bare fragment drawn on a 440x380 box. Returns the inner markup or throws.
export function sanitizeScene(src) {
  src = String(src || '').trim();
  if (!src || src.length > MAX) { throw new Error('empty or oversized painting'); }
  if (!/^<svg[\s>]/i.test(src)) { src = '<svg viewBox="0 0 440 380">' + src + '</svg>'; }
  var frag = DOMPurify.sanitize(src, { ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ATTRS, ALLOW_DATA_ATTR: false, RETURN_DOM_FRAGMENT: true });
  var svg = frag.firstElementChild;
  if (!svg || svg.tagName.toLowerCase() !== 'svg') { throw new Error('not an SVG painting'); }
  (function strip(node) { Array.prototype.slice.call(node.childNodes).forEach(function (c) { if (c.nodeType === 1) { strip(c); } else { node.removeChild(c); } }); })(svg);
  var ids = {}, count = 0;
  svg.querySelectorAll('[id]').forEach(function (el) {
    var old = el.getAttribute('id');
    if (ids[old] || !/^[A-Za-z][\w-]{0,40}$/.test(old)) { el.removeAttribute('id'); return; }
    ids[old] = '__S__' + (count++);
    el.setAttribute('id', ids[old]);
  });
  svg.querySelectorAll('*').forEach(function (el) {
    REFS.forEach(function (a) {
      if (!el.hasAttribute(a)) { return; }
      var v = el.getAttribute(a).trim(), m = v.match(URL_REF);
      if (m) { if (ids[m[1]]) { el.setAttribute(a, 'url(#' + ids[m[1]] + ')'); } else { el.removeAttribute(a); } }
      else if (a === 'clip-path' || a === 'filter') { el.removeAttribute(a); }
    });
    PAINT.forEach(function (a) {
      if (!el.hasAttribute(a)) { return; }
      var v = el.getAttribute(a).trim();
      if (!(HEX.test(v) || v === 'none' || /^url\(#__S__\d+\)$/.test(v))) { el.removeAttribute(a); }
    });
    NUMERIC.forEach(function (a) {
      if (el.hasAttribute(a) && !NUM.test(el.getAttribute(a).trim())) { el.removeAttribute(a); }
    });
    if (el.hasAttribute('stroke-width')) { el.setAttribute('stroke-width', String(Math.min(24, parseFloat(el.getAttribute('stroke-width')) || 1))); }
    ['transform', 'gradienttransform', 'gradientTransform'].forEach(function (a) {
      if (el.hasAttribute(a) && !TRANSFORM.test(el.getAttribute(a))) { el.removeAttribute(a); }
    });
  });
  if (!svg.querySelector('path,circle,ellipse,rect,polygon,polyline,line')) { throw new Error('no shapes'); }
  return svg.innerHTML;
}
