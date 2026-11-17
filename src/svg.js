import DOMPurify from 'dompurify';
import { PAL } from './art.js';

/* ---------- untrusted block SVG (from Claude or an imported library) -> a safe block fragment ---------- */
var MAX = 12000;
var TAGS = ['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line'];
var ATTRS = ['viewBox', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'points',
  'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'fill-rule', 'opacity', 'transform'];
var COLORS = ['MAIN', 'ACCENT', 'none', '#FFFFFF', '#1F2430', '#F7E04A', '#F2C14E', '#E6E9EE', '#F2D3A8', '#E9E4D2', '#F2EFE6'];
Object.keys(PAL).forEach(function (k) { COLORS.push(PAL[k].bg, PAL[k].a, PAL[k].b); });
var UPPER = COLORS.map(function (c) { return c.toUpperCase(); });
var TRANSFORM = /^(\s*(translate|rotate|scale)\(\s*-?[\d.]+(?:[\s,]+-?[\d.]+){0,2}\s*\)\s*)+$/;

function color(v) { var i = UPPER.indexOf(String(v).trim().toUpperCase()); return i >= 0 ? COLORS[i] : null; }

// Accepts a whole <svg> or a bare fragment. Returns { svg: fragment, anchor } or throws.
// Fills outside the palette become MAIN; strokes outside it fall back to the ink outline.
export function sanitizeBlock(src, anchor) {
  src = String(src || '').trim();
  if (!src || src.length > MAX) { throw new Error('empty or oversized drawing'); }
  if (!/^<svg[\s>]/i.test(src)) { src = '<svg viewBox="0 0 200 200">' + src + '</svg>'; }
  var frag = DOMPurify.sanitize(src, { ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ATTRS, ALLOW_DATA_ATTR: false, RETURN_DOM_FRAGMENT: true });
  var svg = frag.firstElementChild;
  if (!svg || svg.tagName.toLowerCase() !== 'svg') { throw new Error('not an SVG drawing'); }
  (function strip(node) { Array.prototype.slice.call(node.childNodes).forEach(function (c) { if (c.nodeType === 1) { strip(c); } else { node.removeChild(c); } }); })(svg);
  svg.querySelectorAll('*').forEach(function (el) {
    if (el.hasAttribute('fill')) { el.setAttribute('fill', color(el.getAttribute('fill')) || 'MAIN'); }
    if (el.hasAttribute('stroke')) { var s = color(el.getAttribute('stroke')); if (s) { el.setAttribute('stroke', s); } else { el.removeAttribute('stroke'); } }
    if (el.hasAttribute('stroke-width')) { var w = Number(el.getAttribute('stroke-width')); if (isFinite(w) && w > 0) { el.setAttribute('stroke-width', String(Math.min(16, w))); } else { el.removeAttribute('stroke-width'); } }
    if (el.hasAttribute('transform') && !TRANSFORM.test(el.getAttribute('transform'))) { el.removeAttribute('transform'); }
  });
  if (!svg.querySelector('path,circle,ellipse,rect,polygon,polyline,line')) { throw new Error('no shapes'); }
  var a = Array.isArray(anchor) && anchor.length === 2 && anchor.every(isFinite) ? anchor.map(Number) : [100, 100];
  return { svg: svg.innerHTML, anchor: a };
}
