/* ---------- Lantern Deep scenes: full painted cavern artworks, drawn here, never traced from card art ----------
   Every card is one scene from the same story: a small hooded wanderer with a lantern travels an endless
   underground ruin and meets the card's subject. Scenes are layered for depth (far arcade, ruined arch,
   subject, wanderer, glowing flora, dark foreground), lit by bioluminescence in the card's color, and
   finished with ink linework, painterly streaks, grain and a vignette. No DOM: safe to import in Node. */

// Scene colors (the design system's scene-* and glow-* tokens). Glows are the only saturated colors.
export var SCENE = {
  deep: '#060B14', night: '#0B1626', abyss: '#0E2233', teal: '#173C47', mist: '#7FB7C0',
  far: '#122C3D', farther: '#1A3B4D', stone: '#1D3746', stoneHi: '#3D6170', floor: '#0B1C28',
  shadow: '#03060B', ink: '#02040A', cloak: '#26394A', cloakHi: '#44607A', bone: '#D9E4E1', lamp: '#FFD27A'
};
export var GLOW = { W: '#F4E3A1', U: '#76E4F2', B: '#B993F5', R: '#FF9A5A', G: '#9EEB7C', C: '#C9DDE2' };
export var COLOR_KEYS = ['W', 'U', 'B', 'R', 'G', 'C'];

export function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function pickColors(c) {
  var cols = (c.colors && c.colors.length ? c.colors : (c.card_faces && c.card_faces[0] && c.card_faces[0].colors) || c.color_identity || []).slice();
  var first = cols[0] || 'C';
  return { cols: cols, first: first, second: cols[1] || first };
}

/* ---------- choosing a subject: type line first, creature subtypes, then colors ---------- */
var COL_NAME = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green', C: 'colorless' };
export function motifFor(v, cc) {
  var t = (v.type || '').toLowerCase();
  var sub = t.indexOf('—') >= 0 ? t.split('—')[1] : '';
  var has = function (words) { return words.some(function (w) { return sub.indexOf(w) >= 0; }); };
  if (t.indexOf('creature') >= 0) {
    return has(['wizard', 'shaman', 'mage', 'warlock', 'cleric', 'druid', 'monk']) ? 'creature-wizard'
      : has(['dragon', 'drake', 'wyvern', 'serpent', 'wurm', 'leviathan']) ? 'creature-dragon'
      : has(['goblin', 'elf', 'orc', 'imp', 'faerie', 'kobold', 'gnome', 'rat']) ? 'creature-goblin'
      : has(['cat', 'wolf', 'beast', 'fox', 'dog', 'bear', 'elk', 'boar', 'hound']) ? 'creature-beast'
      : has(['angel', 'spirit', 'bird', 'phoenix', 'sphinx', 'specter', 'avatar']) ? 'creature-angel'
      : 'creature';
  }
  if (t.indexOf('instant') >= 0 || t.indexOf('sorcery') >= 0) { return 'spell-' + COL_NAME[cc.first]; }
  if (t.indexOf('planeswalker') >= 0) { return 'planeswalker'; }
  if (t.indexOf('land') >= 0) {
    var col = cc.cols.length === 1 ? cc.first : '';
    return t.indexOf('island') >= 0 || col === 'U' ? 'land-island'
      : t.indexOf('swamp') >= 0 || col === 'B' ? 'land-swamp'
      : t.indexOf('mountain') >= 0 || col === 'R' ? 'land-mountain'
      : t.indexOf('forest') >= 0 || col === 'G' ? 'land-forest'
      : t.indexOf('plains') >= 0 || col === 'W' ? 'land-plains'
      : 'land-hills';
  }
  if (t.indexOf('artifact') >= 0) { return t.indexOf('equipment') >= 0 ? 'artifact-equipment' : 'artifact-gear'; }
  if (t.indexOf('enchantment') >= 0) { return 'enchantment'; }
  return 'shield';
}

/* ---------- tiny SVG writer ---------- */
function n(v) { return +(+v).toFixed(1); }
function attrs(o) { var s = ''; for (var k in o) { if (o[k] !== undefined && o[k] !== null) { s += ' ' + k + '="' + o[k] + '"'; } } return s; }
function el(tag, o, inner) { return '<' + tag + attrs(o) + (inner === undefined ? '/>' : '>' + inner + '</' + tag + '>'); }
function path(d, o) { o = o || {}; o.d = d; return el('path', o); }
function circle(cx, cy, r, o) { o = o || {}; o.cx = n(cx); o.cy = n(cy); o.r = n(r); return el('circle', o); }
function ellipse(cx, cy, rx, ry, o) { o = o || {}; o.cx = n(cx); o.cy = n(cy); o.rx = n(rx); o.ry = n(ry); return el('ellipse', o); }
function g(o, inner) { return el('g', o, inner); }
function poly(pts) { return 'M' + pts.map(function (p) { return n(p[0]) + ' ' + n(p[1]); }).join(' L') + ' Z'; }
var INK = { stroke: SCENE.ink, 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
function inked(o) { var r = {}; for (var k in INK) { r[k] = INK[k]; } for (k in o) { r[k] = o[k]; } return r; }

/* ---------- the painter: one object per render so ids are unique on the page ---------- */
var renders = 0;
function Painter(seed, c1, c2) {
  this.id = 'lx' + (++renders) + '-';
  this.r = rng(seed);
  this.seed = seed;
  this.c1 = c1; this.c2 = c2;
}
Painter.prototype.rand = function (a, b) { return a + this.r() * (b - a); };
Painter.prototype.pick = function (list) { return list[Math.floor(this.r() * list.length)]; };
Painter.prototype.url = function (name) { return 'url(#' + this.id + name + ')'; };
// A soft light: a circle filled with one of the glow gradients.
Painter.prototype.halo = function (x, y, rad, which, op) {
  return circle(x, y, rad, { fill: this.url(which || 'g1'), opacity: op === undefined ? 0.8 : op });
};
Painter.prototype.defs = function () {
  var id = this.id, s = this.seed % 997;
  function radial(name, color, mid) {
    return el('radialGradient', { id: id + name }, el('stop', { offset: '0', 'stop-color': color, 'stop-opacity': '0.95' }) +
      el('stop', { offset: mid || '0.35', 'stop-color': color, 'stop-opacity': '0.35' }) + el('stop', { offset: '1', 'stop-color': color, 'stop-opacity': '0' }));
  }
  return el('defs', {},
    el('linearGradient', { id: id + 'sky', x1: 0, y1: 0, x2: 0, y2: 1 },
      el('stop', { offset: '0', 'stop-color': SCENE.deep }) + el('stop', { offset: '0.45', 'stop-color': SCENE.night }) +
      el('stop', { offset: '0.8', 'stop-color': SCENE.abyss }) + el('stop', { offset: '1', 'stop-color': SCENE.deep })) +
    el('linearGradient', { id: id + 'fog', x1: 0, y1: 0, x2: 0, y2: 1 },
      el('stop', { offset: '0', 'stop-color': SCENE.mist, 'stop-opacity': '0' }) + el('stop', { offset: '0.55', 'stop-color': SCENE.mist, 'stop-opacity': '0.28' }) +
      el('stop', { offset: '1', 'stop-color': SCENE.mist, 'stop-opacity': '0' })) +
    el('linearGradient', { id: id + 'ray', x1: 0, y1: 0, x2: 0, y2: 1 },
      el('stop', { offset: '0', 'stop-color': this.c1, 'stop-opacity': '0.55' }) + el('stop', { offset: '1', 'stop-color': this.c1, 'stop-opacity': '0' })) +
    radial('g1', this.c1) + radial('g2', this.c2) + radial('lamp', SCENE.lamp, '0.25') +
    el('radialGradient', { id: id + 'vig', cx: '0.5', cy: '0.48', r: '0.72' },
      el('stop', { offset: '0.55', 'stop-color': SCENE.shadow, 'stop-opacity': '0' }) + el('stop', { offset: '1', 'stop-color': SCENE.shadow, 'stop-opacity': '0.85' })) +
    // ink: a faint hand wobble on linework
    el('filter', { id: id + 'ink', x: '-5%', y: '-5%', width: '110%', height: '110%' },
      el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.035', numOctaves: '2', seed: s }) +
      el('feDisplacementMap', { in: 'SourceGraphic', scale: '3' })) +
    el('filter', { id: id + 'soft', x: '-50%', y: '-50%', width: '200%', height: '200%' }, el('feGaussianBlur', { stdDeviation: '4' })) +
    el('filter', { id: id + 'haze', x: '-20%', y: '-20%', width: '140%', height: '140%' }, el('feGaussianBlur', { stdDeviation: '1.6' })) +
    // painterly: long horizontal brush streaks in teal
    el('filter', { id: id + 'brush', x: '0', y: '0', width: '100%', height: '100%' },
      el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.006 0.04', numOctaves: '3', seed: s + 7 }) +
      el('feColorMatrix', { type: 'matrix', values: '0 0 0 0 0.36  0 0 0 0 0.66  0 0 0 0 0.72  0 0 0 1.6 -0.62' })) +
    // grain: fine paper tooth
    el('filter', { id: id + 'grain', x: '0', y: '0', width: '100%', height: '100%' },
      el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.85', numOctaves: '2', seed: s + 3 }) +
      el('feColorMatrix', { type: 'matrix', values: '0 0 0 0 0.85  0 0 0 0 0.92  0 0 0 0 1  0 0 0 0.9 -0.35' })));
};

/* ---------- layers ---------- */
// Ceiling: hanging rock teeth across the top.
Painter.prototype.ceiling = function (fill, depth, ink) {
  var d = 'M-10 -10 L-10 ' + n(depth * 0.4), x = -10;
  while (x < 450) {
    var w = this.rand(18, 46), h = depth * this.rand(0.4, 1.25);
    d += ' L' + n(x + w * 0.35) + ' ' + n(depth * 0.35) + ' L' + n(x + w * 0.5) + ' ' + n(h) + ' L' + n(x + w * 0.68) + ' ' + n(depth * 0.3);
    x += w;
  }
  d += ' L450 ' + n(depth * 0.4) + ' L450 -10 Z';
  return path(d, ink ? inked({ fill: fill, filter: this.url('ink') }) : { fill: fill });
};
// A distant arcade: a wall of pillars whose arched openings let the paler mist show through.
Painter.prototype.arcade = function (fill, top, bay, op) {
  var wall = el('rect', { x: -10, y: -10, width: 460, height: 420, fill: fill });
  var holes = '', x = -this.rand(0, bay), pw = bay * 0.26;
  while (x < 460) {
    var w = bay - pw, spring = top + this.rand(-4, 10), x0 = x + pw;
    holes += path('M' + n(x0) + ' 400 L' + n(x0) + ' ' + n(spring) + ' A' + n(w / 2) + ' ' + n(w * 0.62) + ' 0 0 1 ' + n(x0 + w) + ' ' + n(spring) + ' L' + n(x0 + w) + ' 400 Z', { fill: SCENE.teal });
    x += bay;
  }
  return g({ opacity: op }, wall + holes);
};
Painter.prototype.fog = function (y, h, op) {
  return el('rect', { x: -10, y: n(y), width: 460, height: n(h), fill: this.url('fog'), opacity: op });
};
// The ruined arch the subject stands under: stacked stones, missing voussoirs, rubble, rim light.
Painter.prototype.arch = function (cx, ground, R1, R2, spring) {
  var out = '', self = this, rim = '';
  function block(pts) {
    out += path(poly(pts), inked({ fill: SCENE.stone }));
    rim += path('M' + n(pts[0][0]) + ' ' + n(pts[0][1]) + ' L' + n(pts[1][0]) + ' ' + n(pts[1][1]), { stroke: self.c1, 'stroke-width': 1.2, opacity: 0.35, fill: 'none' });
  }
  [-1, 1].forEach(function (side) {
    var x0 = cx + side * R1, x1 = cx + side * R2, y = ground;
    while (y > spring + 4) {
      var h = self.rand(18, 26), top = Math.max(spring, y - h), j = self.rand(-2, 2);
      block([[x0 + j, top], [x1 + j + side * self.rand(0, 4), top], [x1 + side * self.rand(0, 4), y], [x0, y]]);
      y = top - 1.5;
    }
  });
  var N = 11, gapA = Math.floor(this.rand(1, N - 1)), gapB = this.r() < 0.5 ? -1 : Math.floor(this.rand(1, N - 1));
  for (var i = 0; i < N; i++) {
    if (i === gapA || i === gapB) { continue; }
    var a0 = Math.PI + (Math.PI * i) / N + 0.012, a1 = Math.PI + (Math.PI * (i + 1)) / N - 0.012;
    var o = this.rand(-3, 4);
    block([[cx + R2 * Math.cos(a0), spring + R2 * 0.92 * Math.sin(a0) + o], [cx + R2 * Math.cos(a1), spring + R2 * 0.92 * Math.sin(a1) + o],
      [cx + R1 * Math.cos(a1), spring + R1 * 0.92 * Math.sin(a1)], [cx + R1 * Math.cos(a0), spring + R1 * 0.92 * Math.sin(a0)]]);
  }
  // fallen stones
  for (var k = 0; k < 3; k++) {
    var fx = cx + (this.r() < 0.5 ? -1 : 1) * this.rand(R2 + 6, R2 + 40), fy = ground + this.rand(-2, 6), s = this.rand(8, 14);
    out += path(poly([[fx - s, fy], [fx - s * 0.7, fy - s * 0.9], [fx + s * 0.8, fy - s * 0.8], [fx + s, fy]]), inked({ fill: SCENE.stone }));
  }
  // hanging vines with glowing bulbs
  for (var v = 0; v < 3; v++) {
    var a = Math.PI + this.rand(0.2, 0.8) * Math.PI, vx = cx + R1 * Math.cos(a), vy = spring + R1 * 0.92 * Math.sin(a), len = this.rand(30, 80);
    out += path('M' + n(vx) + ' ' + n(vy) + ' q ' + n(this.rand(-10, 10)) + ' ' + n(len / 2) + ' ' + n(this.rand(-6, 6)) + ' ' + n(len), { stroke: '#1E4A3F', 'stroke-width': 2, fill: 'none' });
    out += this.halo(vx, vy + len + 2, 9, 'g1', 0.7) + circle(vx, vy + len + 2, 2.6, { fill: this.c1 });
  }
  return g({ filter: this.url('ink') }, out) + g({}, rim);
};
// The floor: an uneven ledge with mossy rim light.
Painter.prototype.ground = function (y, fill) {
  var d = 'M-10 ' + n(y + this.rand(-4, 4)), x = -10;
  while (x < 450) { x += this.rand(30, 60); d += ' Q' + n(x - 15) + ' ' + n(y + this.rand(-10, 4)) + ' ' + n(x) + ' ' + n(y + this.rand(-5, 5)); }
  var edge = d;
  d += ' L450 400 L-10 400 Z';
  return path(d, inked({ fill: fill, filter: this.url('ink') })) + path(edge, { stroke: this.c1, 'stroke-width': 1.4, opacity: 0.3, fill: 'none' });
};
Painter.prototype.water = function (y) {
  var out = el('rect', { x: -10, y: n(y), width: 460, height: 120, fill: '#08202C' });
  for (var i = 0; i < 14; i++) {
    var wy = y + 8 + i * 6 + this.rand(-2, 2), wx = this.rand(0, 400), w = this.rand(20, 70);
    out += path('M' + n(wx) + ' ' + n(wy) + ' h' + n(w), { stroke: this.pick([this.c1, SCENE.mist]), 'stroke-width': 1.3, opacity: n(this.rand(0.15, 0.45)) });
  }
  return out + path('M-10 ' + n(y) + ' L450 ' + n(y), { stroke: this.c1, 'stroke-width': 1.5, opacity: 0.5 });
};
Painter.prototype.mushroom = function (x, y, s, glow) {
  var col = glow || this.c1, h = 26 * s, w = 18 * s;
  return this.halo(x, y - h, 26 * s, glow === this.c2 ? 'g2' : 'g1', 0.55) +
    path('M' + n(x - 3 * s) + ' ' + n(y) + ' Q' + n(x - 4 * s) + ' ' + n(y - h / 2) + ' ' + n(x - 2 * s) + ' ' + n(y - h) + ' L' + n(x + 2 * s) + ' ' + n(y - h) + ' Q' + n(x + 4 * s) + ' ' + n(y - h / 2) + ' ' + n(x + 3 * s) + ' ' + n(y) + ' Z', inked({ fill: '#2E5560', 'stroke-width': 1.6 })) +
    path('M' + n(x - w) + ' ' + n(y - h + 2) + ' Q' + n(x) + ' ' + n(y - h - 22 * s) + ' ' + n(x + w) + ' ' + n(y - h + 2) + ' Q' + n(x) + ' ' + n(y - h - 4 * s) + ' ' + n(x - w) + ' ' + n(y - h + 2) + ' Z', inked({ fill: '#123845', 'stroke-width': 1.8 })) +
    circle(x - w * 0.4, y - h - 6 * s, 1.8 * s, { fill: col }) + circle(x + w * 0.3, y - h - 9 * s, 1.4 * s, { fill: col }) + circle(x + w * 0.05, y - h - 4 * s, 1.2 * s, { fill: col });
};
Painter.prototype.bulbPlant = function (x, y, s) {
  var tip = [x + this.rand(-14, 14) * s, y - this.rand(28, 46) * s];
  return path('M' + n(x) + ' ' + n(y) + ' Q' + n(x + this.rand(-12, 12)) + ' ' + n((y + tip[1]) / 2) + ' ' + n(tip[0]) + ' ' + n(tip[1]), { stroke: '#1F4C43', 'stroke-width': 2.2 * s, fill: 'none' }) +
    this.halo(tip[0], tip[1] + 6 * s, 14 * s, 'g2', 0.7) + ellipse(tip[0], tip[1] + 6 * s, 3.6 * s, 5 * s, inked({ fill: this.c2, 'stroke-width': 1.2 }));
};
Painter.prototype.fern = function (x, y, s, flip) {
  var f = flip ? -1 : 1, out = '';
  for (var i = 0; i < 3; i++) {
    var dx = f * (14 + i * 10) * s, dy = -(30 + i * 12) * s;
    out += path('M' + n(x) + ' ' + n(y) + ' q ' + n(dx * 0.2) + ' ' + n(dy * 0.8) + ' ' + n(dx) + ' ' + n(dy) + ' q ' + n(f * 6 * s) + ' ' + n(4 * s) + ' ' + n(f * 2 * s) + ' ' + n(9 * s), { stroke: '#163F38', 'stroke-width': 3 * s, fill: 'none' });
  }
  return out;
};
Painter.prototype.motes = function (count, box) {
  var out = '';
  for (var i = 0; i < count; i++) {
    var x = this.rand(box[0], box[2]), y = this.rand(box[1], box[3]), r = this.rand(0.8, 2.2), w = this.r() < 0.7 ? 'g1' : 'g2';
    out += this.halo(x, y, r * 4, w, 0.5) + circle(x, y, r, { fill: w === 'g1' ? this.c1 : this.c2 });
  }
  return out;
};
// Dark rocks and roots framing the scene at the front.
Painter.prototype.foreground = function (ground) {
  var out = '', side = this.r() < 0.5;
  out += path('M-10 400 L-10 ' + n(ground - this.rand(20, 50)) + ' Q' + n(this.rand(30, 60)) + ' ' + n(ground - this.rand(30, 60)) + ' ' + n(this.rand(80, 110)) + ' ' + n(ground + 20) + ' L' + n(this.rand(110, 140)) + ' 400 Z', inked({ fill: SCENE.shadow }));
  out += path('M450 400 L450 ' + n(ground - this.rand(10, 40)) + ' Q' + n(this.rand(400, 420)) + ' ' + n(ground - this.rand(20, 40)) + ' ' + n(this.rand(350, 380)) + ' ' + n(ground + 25) + ' L' + n(this.rand(320, 350)) + ' 400 Z', inked({ fill: SCENE.shadow }));
  // a hanging root from one top corner
  var rx = side ? this.rand(20, 70) : this.rand(370, 420);
  out += path('M' + n(rx) + ' -5 q ' + n(this.rand(-20, 20)) + ' ' + n(this.rand(40, 70)) + ' ' + n(this.rand(-8, 8)) + ' ' + n(this.rand(80, 120)), { stroke: SCENE.shadow, 'stroke-width': 6, fill: 'none' });
  out += this.fern(this.rand(20, 60), ground + 30, 1.3, false) + this.fern(this.rand(380, 420), ground + 30, 1.3, true);
  return g({ filter: this.url('ink') }, out);
};

/* ---------- the wanderer: the same small traveler in every scene ---------- */
// Hooded, moth-antennaed, two ember eyes in a shadowed face, a lantern on a crooked staff.
Painter.prototype.wanderer = function (x, y, s, facing) {
  var f = facing, lx = x + f * 26 * s, ly = y - 34 * s, body = '';
  body += ellipse(x, y + 1, 16 * s, 3.5 * s, { fill: SCENE.shadow, opacity: 0.6 });
  // cloak
  body += path('M' + n(x - 13 * s) + ' ' + n(y) + ' Q' + n(x - 15 * s) + ' ' + n(y - 22 * s) + ' ' + n(x - 7 * s) + ' ' + n(y - 34 * s) +
    ' L' + n(x + 7 * s) + ' ' + n(y - 34 * s) + ' Q' + n(x + 15 * s) + ' ' + n(y - 22 * s) + ' ' + n(x + 13 * s) + ' ' + n(y) +
    ' L' + n(x + 8 * s) + ' ' + n(y - 3 * s) + ' L' + n(x + 3 * s) + ' ' + n(y + 1) + ' L' + n(x - 3 * s) + ' ' + n(y - 3 * s) + ' L' + n(x - 8 * s) + ' ' + n(y + 1) + ' Z', inked({ fill: SCENE.cloak }));
  body += path('M' + n(x - f * 6 * s) + ' ' + n(y - 30 * s) + ' Q' + n(x - f * 11 * s) + ' ' + n(y - 16 * s) + ' ' + n(x - f * 8 * s) + ' ' + n(y - 3 * s), { stroke: SCENE.cloakHi, 'stroke-width': 1.4, fill: 'none', opacity: 0.8 });
  // feet
  body += ellipse(x - 5 * s, y, 3.2 * s, 1.8 * s, { fill: SCENE.ink }) + ellipse(x + 5 * s, y, 3.2 * s, 1.8 * s, { fill: SCENE.ink });
  // antennae
  body += path('M' + n(x - 3 * s) + ' ' + n(y - 52 * s) + ' Q' + n(x - 8 * s) + ' ' + n(y - 66 * s) + ' ' + n(x - 16 * s) + ' ' + n(y - 70 * s), { stroke: SCENE.bone, 'stroke-width': 1.6 * s, fill: 'none' }) +
    path('M' + n(x + 3 * s) + ' ' + n(y - 52 * s) + ' Q' + n(x + 8 * s) + ' ' + n(y - 66 * s) + ' ' + n(x + 16 * s) + ' ' + n(y - 70 * s), { stroke: SCENE.bone, 'stroke-width': 1.6 * s, fill: 'none' });
  // hood (a pointed cowl leaning forward)
  body += path('M' + n(x - 12 * s) + ' ' + n(y - 31 * s) + ' Q' + n(x - 14 * s) + ' ' + n(y - 52 * s) + ' ' + n(x + f * 3 * s) + ' ' + n(y - 58 * s) +
    ' Q' + n(x + f * 10 * s) + ' ' + n(y - 54 * s) + ' ' + n(x + f * 14 * s) + ' ' + n(y - 47 * s) + ' Q' + n(x + 14 * s) + ' ' + n(y - 36 * s) + ' ' + n(x + 12 * s) + ' ' + n(y - 31 * s) + ' Z', inked({ fill: SCENE.cloak }));
  // face: a dark hollow with two ember eyes
  body += ellipse(x + f * 3 * s, y - 42 * s, 7 * s, 7.5 * s, { fill: SCENE.ink });
  body += circle(x + f * 1 * s, y - 43 * s, 1.5 * s, { fill: SCENE.lamp }) + circle(x + f * 6 * s, y - 43 * s, 1.5 * s, { fill: SCENE.lamp });
  // staff + lantern
  body += path('M' + n(x + f * 8 * s) + ' ' + n(y - 2) + ' L' + n(x + f * 14 * s) + ' ' + n(y - 46 * s) + ' Q' + n(x + f * 20 * s) + ' ' + n(y - 52 * s) + ' ' + n(lx) + ' ' + n(ly - 10 * s), { stroke: '#3A2C22', 'stroke-width': 2.4 * s, fill: 'none' });
  var lantern = this.halo(lx, ly, 60 * s, 'lamp', 0.55) + this.halo(lx, ly, 18 * s, 'lamp', 0.9) +
    path('M' + n(lx) + ' ' + n(ly - 10 * s) + ' L' + n(lx) + ' ' + n(ly - 6 * s), { stroke: SCENE.ink, 'stroke-width': 1.4 }) +
    path(poly([[lx - 4 * s, ly - 6 * s], [lx + 4 * s, ly - 6 * s], [lx + 5 * s, ly + 4 * s], [lx, ly + 7 * s], [lx - 5 * s, ly + 4 * s]]), inked({ fill: SCENE.lamp, 'stroke-width': 1.6 })) +
    path('M' + n(lx) + ' ' + n(ly - 6 * s) + ' L' + n(lx) + ' ' + n(ly + 7 * s), { stroke: SCENE.ink, 'stroke-width': 1, opacity: 0.6 });
  return g({ filter: this.url('ink') }, body) + lantern;
};

/* ---------- subjects: what the wanderer finds ---------- */
function eyes(p, x, y, gap, r, col) {
  return p.halo(x - gap, y, r * 5, 'g1', 0.6) + p.halo(x + gap, y, r * 5, 'g1', 0.6) +
    ellipse(x - gap, y, r, r * 0.8, { fill: col || p.c1 }) + ellipse(x + gap, y, r, r * 0.8, { fill: col || p.c1 });
}
var SUBJECTS = {
  creature: function (p, x, y, size) {
    // a great shelled crawler: dome carapace, many legs, lamp eyes, curling feelers
    var s = size, out = '';
    for (var i = 0; i < 3; i++) {
      var lx = 22 + i * 16;
      out += path('M' + n(x - lx * s * 0.6) + ' ' + n(y - 20 * s) + ' q ' + n(-14 * s) + ' ' + n(6 * s) + ' ' + n(-18 * s) + ' ' + n(20 * s), inked({ fill: 'none', 'stroke-width': 4 * s }));
      out += path('M' + n(x + lx * s * 0.6) + ' ' + n(y - 20 * s) + ' q ' + n(14 * s) + ' ' + n(6 * s) + ' ' + n(18 * s) + ' ' + n(20 * s), inked({ fill: 'none', 'stroke-width': 4 * s }));
    }
    out += path('M' + n(x - 62 * s) + ' ' + n(y - 14 * s) + ' Q' + n(x - 60 * s) + ' ' + n(y - 92 * s) + ' ' + n(x) + ' ' + n(y - 96 * s) + ' Q' + n(x + 60 * s) + ' ' + n(y - 92 * s) + ' ' + n(x + 62 * s) + ' ' + n(y - 14 * s) + ' Z', inked({ fill: '#1B3040', 'stroke-width': 3 }));
    out += path('M' + n(x - 40 * s) + ' ' + n(y - 74 * s) + ' Q' + n(x) + ' ' + n(y - 88 * s) + ' ' + n(x + 40 * s) + ' ' + n(y - 74 * s) + ' M' + n(x - 52 * s) + ' ' + n(y - 46 * s) + ' Q' + n(x) + ' ' + n(y - 62 * s) + ' ' + n(x + 52 * s) + ' ' + n(y - 46 * s), { stroke: p.c1, 'stroke-width': 1.4, opacity: 0.45, fill: 'none' });
    out += path('M' + n(x - 34 * s) + ' ' + n(y - 16 * s) + ' Q' + n(x) + ' ' + n(y - 44 * s) + ' ' + n(x + 34 * s) + ' ' + n(y - 16 * s) + ' Z', inked({ fill: SCENE.ink }));
    out += path('M' + n(x - 12 * s) + ' ' + n(y - 30 * s) + ' Q' + n(x - 40 * s) + ' ' + n(y - 60 * s) + ' ' + n(x - 30 * s) + ' ' + n(y - 92 * s) + ' M' + n(x + 12 * s) + ' ' + n(y - 30 * s) + ' Q' + n(x + 40 * s) + ' ' + n(y - 60 * s) + ' ' + n(x + 30 * s) + ' ' + n(y - 92 * s), { stroke: SCENE.bone, 'stroke-width': 1.8, fill: 'none', opacity: 0.8 });
    return g({ filter: p.url('ink') }, out) + eyes(p, x, y - 24 * s, 11 * s, 3.4 * s);
  },
  'creature-wizard': function (p, x, y, size) {
    // a tall robed seer with a staff of light
    var s = size, out = '';
    out += path('M' + n(x - 34 * s) + ' ' + n(y) + ' Q' + n(x - 30 * s) + ' ' + n(y - 80 * s) + ' ' + n(x - 8 * s) + ' ' + n(y - 120 * s) + ' L' + n(x + 4 * s) + ' ' + n(y - 150 * s) + ' L' + n(x + 12 * s) + ' ' + n(y - 118 * s) + ' Q' + n(x + 32 * s) + ' ' + n(y - 80 * s) + ' ' + n(x + 34 * s) + ' ' + n(y) + ' Z', inked({ fill: '#1C2E44', 'stroke-width': 3 }));
    out += path('M' + n(x - 20 * s) + ' ' + n(y - 4) + ' L' + n(x - 6 * s) + ' ' + n(y - 100 * s), { stroke: p.c1, 'stroke-width': 1.3, opacity: 0.4 });
    out += ellipse(x + 2 * s, y - 106 * s, 10 * s, 12 * s, { fill: SCENE.ink });
    out += path('M' + n(x + 40 * s) + ' ' + n(y) + ' L' + n(x + 46 * s) + ' ' + n(y - 150 * s), { stroke: '#3A2C22', 'stroke-width': 3.4 * s, fill: 'none' });
    return g({ filter: p.url('ink') }, out) + eyes(p, x + 2 * s, y - 106 * s, 4 * s, 1.8 * s) +
      p.halo(x + 46 * s, y - 158 * s, 60 * s, 'g1', 0.8) + circle(x + 46 * s, y - 158 * s, 7 * s, inked({ fill: p.c1, 'stroke-width': 1.6 }));
  },
  'creature-dragon': function (p, x, y, size) {
    // a long-necked cave wyrm coiled on the arch, membrane wings half open
    var s = size, out = '';
    out += path('M' + n(x - 10 * s) + ' ' + n(y - 60 * s) + ' L' + n(x - 120 * s) + ' ' + n(y - 150 * s) + ' L' + n(x - 96 * s) + ' ' + n(y - 96 * s) + ' L' + n(x - 130 * s) + ' ' + n(y - 92 * s) + ' L' + n(x - 84 * s) + ' ' + n(y - 60 * s) + ' L' + n(x - 110 * s) + ' ' + n(y - 40 * s) + ' Z', inked({ fill: '#142739' }));
    out += path('M' + n(x + 10 * s) + ' ' + n(y - 60 * s) + ' L' + n(x + 120 * s) + ' ' + n(y - 150 * s) + ' L' + n(x + 96 * s) + ' ' + n(y - 96 * s) + ' L' + n(x + 130 * s) + ' ' + n(y - 92 * s) + ' L' + n(x + 84 * s) + ' ' + n(y - 60 * s) + ' L' + n(x + 110 * s) + ' ' + n(y - 40 * s) + ' Z', inked({ fill: '#142739' }));
    out += path('M' + n(x - 44 * s) + ' ' + n(y) + ' Q' + n(x - 50 * s) + ' ' + n(y - 70 * s) + ' ' + n(x) + ' ' + n(y - 74 * s) + ' Q' + n(x + 50 * s) + ' ' + n(y - 70 * s) + ' ' + n(x + 44 * s) + ' ' + n(y) + ' Z', inked({ fill: '#1D3448', 'stroke-width': 3 }));
    out += path('M' + n(x + 40 * s) + ' ' + n(y - 4) + ' Q' + n(x + 100 * s) + ' ' + n(y + 6) + ' ' + n(x + 120 * s) + ' ' + n(y - 30 * s), inked({ fill: 'none', 'stroke-width': 8 * s }));
    out += path('M' + n(x - 6 * s) + ' ' + n(y - 66 * s) + ' Q' + n(x - 20 * s) + ' ' + n(y - 120 * s) + ' ' + n(x + 6 * s) + ' ' + n(y - 140 * s) + ' L' + n(x + 34 * s) + ' ' + n(y - 132 * s) + ' L' + n(x + 12 * s) + ' ' + n(y - 122 * s) + ' Q' + n(x + 4 * s) + ' ' + n(y - 100 * s) + ' ' + n(x + 14 * s) + ' ' + n(y - 66 * s) + ' Z', inked({ fill: '#1D3448' }));
    out += path('M' + n(x) + ' ' + n(y - 140 * s) + ' l ' + n(-10 * s) + ' ' + n(-14 * s) + ' M' + n(x + 8 * s) + ' ' + n(y - 141 * s) + ' l ' + n(-4 * s) + ' ' + n(-16 * s), { stroke: SCENE.bone, 'stroke-width': 2, fill: 'none' });
    return g({ filter: p.url('ink') }, out) + p.halo(x + 14 * s, y - 133 * s, 14 * s, 'g1', 0.8) + circle(x + 14 * s, y - 133 * s, 2.4 * s, { fill: p.c1 });
  },
  'creature-goblin': function (p, x, y, size) {
    // three small hooded scavengers peering from the dark
    var out = '', glows = '';
    [[-46, 0.8], [0, 1], [44, 0.75]].forEach(function (k) {
      var s = size * k[1], cx = x + k[0] * size, cy = y;
      out += path('M' + n(cx - 18 * s) + ' ' + n(cy) + ' Q' + n(cx - 20 * s) + ' ' + n(cy - 40 * s) + ' ' + n(cx) + ' ' + n(cy - 56 * s) + ' Q' + n(cx + 20 * s) + ' ' + n(cy - 40 * s) + ' ' + n(cx + 18 * s) + ' ' + n(cy) + ' Z', inked({ fill: '#1F3244' }));
      out += path('M' + n(cx - 14 * s) + ' ' + n(cy - 36 * s) + ' L' + n(cx - 34 * s) + ' ' + n(cy - 48 * s) + ' L' + n(cx - 12 * s) + ' ' + n(cy - 26 * s) + ' M' + n(cx + 14 * s) + ' ' + n(cy - 36 * s) + ' L' + n(cx + 34 * s) + ' ' + n(cy - 48 * s) + ' L' + n(cx + 12 * s) + ' ' + n(cy - 26 * s), inked({ fill: '#1F3244' }));
      out += ellipse(cx, cy - 32 * s, 10 * s, 9 * s, { fill: SCENE.ink });
      glows += eyes(p, cx, cy - 33 * s, 4 * s, 1.7 * s);
    });
    return g({ filter: p.url('ink') }, out) + glows;
  },
  'creature-beast': function (p, x, y, size) {
    // a hunched antlered grazer, half in shadow
    var s = size, out = '';
    out += path('M' + n(x - 70 * s) + ' ' + n(y) + ' L' + n(x - 64 * s) + ' ' + n(y - 40 * s) + ' Q' + n(x - 60 * s) + ' ' + n(y - 86 * s) + ' ' + n(x - 6 * s) + ' ' + n(y - 84 * s) + ' Q' + n(x + 34 * s) + ' ' + n(y - 82 * s) + ' ' + n(x + 46 * s) + ' ' + n(y - 56 * s) +
      ' L' + n(x + 70 * s) + ' ' + n(y - 48 * s) + ' Q' + n(x + 80 * s) + ' ' + n(y - 36 * s) + ' ' + n(x + 64 * s) + ' ' + n(y - 30 * s) + ' L' + n(x + 44 * s) + ' ' + n(y - 30 * s) + ' L' + n(x + 40 * s) + ' ' + n(y) + ' L' + n(x + 28 * s) + ' ' + n(y) + ' L' + n(x + 26 * s) + ' ' + n(y - 26 * s) +
      ' L' + n(x - 40 * s) + ' ' + n(y - 26 * s) + ' L' + n(x - 46 * s) + ' ' + n(y) + ' Z', inked({ fill: '#1A2F3F', 'stroke-width': 3 }));
    out += path('M' + n(x + 46 * s) + ' ' + n(y - 58 * s) + ' Q' + n(x + 40 * s) + ' ' + n(y - 100 * s) + ' ' + n(x + 64 * s) + ' ' + n(y - 120 * s) + ' M' + n(x + 48 * s) + ' ' + n(y - 84 * s) + ' L' + n(x + 30 * s) + ' ' + n(y - 104 * s) + ' M' + n(x + 56 * s) + ' ' + n(y - 102 * s) + ' L' + n(x + 76 * s) + ' ' + n(y - 112 * s), { stroke: SCENE.bone, 'stroke-width': 3, fill: 'none' });
    out += path('M' + n(x - 40 * s) + ' ' + n(y - 70 * s) + ' Q' + n(x) + ' ' + n(y - 82 * s) + ' ' + n(x + 30 * s) + ' ' + n(y - 70 * s), { stroke: p.c1, 'stroke-width': 1.3, opacity: 0.45, fill: 'none' });
    for (var i = 0; i < 5; i++) { out += circle(x - 40 * s + i * 14 * s, y - 60 * s + (i % 2) * 6 * s, 2 * s, { fill: p.c1, opacity: 0.8 }); }
    return g({ filter: p.url('ink') }, out) + p.halo(x + 60 * s, y - 44 * s, 14 * s, 'g1', 0.8) + circle(x + 60 * s, y - 44 * s, 2.4 * s, { fill: p.c1 });
  },
  'creature-angel': function (p, x, y, size) {
    // a pale moth-winged spirit hanging in the air
    var s = size, out = '', cy = y - 70 * s;
    out += p.halo(x, cy, 110 * s, 'g1', 0.55);
    [-1, 1].forEach(function (f) {
      out += path('M' + n(x) + ' ' + n(cy) + ' Q' + n(x + f * 70 * s) + ' ' + n(cy - 90 * s) + ' ' + n(x + f * 110 * s) + ' ' + n(cy - 40 * s) + ' Q' + n(x + f * 90 * s) + ' ' + n(cy) + ' ' + n(x) + ' ' + n(cy + 6 * s) + ' Z', inked({ fill: '#C9D8DC', opacity: 0.85 }));
      out += path('M' + n(x) + ' ' + n(cy + 6 * s) + ' Q' + n(x + f * 70 * s) + ' ' + n(cy + 20 * s) + ' ' + n(x + f * 70 * s) + ' ' + n(cy + 60 * s) + ' Q' + n(x + f * 30 * s) + ' ' + n(cy + 40 * s) + ' ' + n(x) + ' ' + n(cy + 14 * s) + ' Z', inked({ fill: '#A9C0C6', opacity: 0.8 }));
      out += circle(x + f * 70 * s, cy - 34 * s, 9 * s, { fill: SCENE.ink, opacity: 0.7 }) + circle(x + f * 70 * s, cy - 34 * s, 4 * s, { fill: p.c1 });
    });
    out += ellipse(x, cy + 10 * s, 9 * s, 34 * s, inked({ fill: '#E6EEEC' }));
    out += ellipse(x, cy - 26 * s, 10 * s, 11 * s, inked({ fill: '#E6EEEC' }));
    out += circle(x - 4 * s, cy - 26 * s, 2.2 * s, { fill: SCENE.ink }) + circle(x + 4 * s, cy - 26 * s, 2.2 * s, { fill: SCENE.ink });
    return g({ filter: p.url('ink') }, out);
  },
  spell: function (p, x, y, size, col, fast) {
    var s = size, out = '', glow = '';
    glow += p.halo(x, y - 80 * s, 130 * s, 'g1', 0.75);
    if (col === 'W') {
      for (var i = 0; i < 5; i++) { var rx = x + (i - 2) * 26 * s; out += path(poly([[rx - 8 * s, -10], [rx + 8 * s, -10], [rx + 30 * s, y], [rx - 20 * s, y]]), { fill: p.url('ray'), opacity: 0.7 }); }
      glow += circle(x, y - 90 * s, 16 * s, inked({ fill: p.c1 }));
    } else if (col === 'U') {
      out += path('M' + n(x - 20 * s) + ' -10 Q' + n(x - 30 * s) + ' ' + n(y - 80 * s) + ' ' + n(x - 10 * s) + ' ' + n(y) + ' L' + n(x + 30 * s) + ' ' + n(y) + ' Q' + n(x + 20 * s) + ' ' + n(y - 80 * s) + ' ' + n(x + 24 * s) + ' -10 Z', { fill: p.c1, opacity: 0.35 });
      out += path('M' + n(x) + ' ' + n(y - 90 * s) + ' C' + n(x + 40 * s) + ' ' + n(y - 130 * s) + ' ' + n(x + 70 * s) + ' ' + n(y - 60 * s) + ' ' + n(x + 20 * s) + ' ' + n(y - 50 * s) + ' C' + n(x - 30 * s) + ' ' + n(y - 40 * s) + ' ' + n(x - 40 * s) + ' ' + n(y - 120 * s) + ' ' + n(x + 10 * s) + ' ' + n(y - 140 * s), { stroke: p.c1, 'stroke-width': 4, fill: 'none', opacity: 0.9 });
      for (var j = 0; j < 8; j++) { glow += circle(x + p.rand(-60, 60) * s, y - p.rand(20, 150) * s, p.rand(1.5, 3.5), { fill: p.c1 }); }
    } else if (col === 'B') {
      for (var k = 0; k < 4; k++) { out += path('M' + n(x + (k - 1.5) * 20 * s) + ' ' + n(y) + ' q ' + n(p.rand(-30, 30)) + ' ' + n(-60 * s) + ' ' + n(p.rand(-10, 10)) + ' ' + n(-140 * s), { stroke: p.c1, 'stroke-width': 6, fill: 'none', opacity: 0.25, filter: p.url('soft') }); }
      out += path('M' + n(x - 26 * s) + ' ' + n(y - 92 * s) + ' C' + n(x - 30 * s) + ' ' + n(y - 140 * s) + ' ' + n(x + 30 * s) + ' ' + n(y - 140 * s) + ' ' + n(x + 26 * s) + ' ' + n(y - 92 * s) + ' L' + n(x + 16 * s) + ' ' + n(y - 74 * s) + ' L' + n(x - 16 * s) + ' ' + n(y - 74 * s) + ' Z', inked({ fill: SCENE.bone }));
      out += circle(x - 10 * s, y - 104 * s, 6 * s, { fill: SCENE.ink }) + circle(x + 10 * s, y - 104 * s, 6 * s, { fill: SCENE.ink });
      glow += circle(x - 10 * s, y - 104 * s, 2 * s, { fill: p.c1 }) + circle(x + 10 * s, y - 104 * s, 2 * s, { fill: p.c1 });
      [-1, 1].forEach(function (f) { out += path('M' + n(x + f * 24 * s) + ' ' + n(y - 100 * s) + ' Q' + n(x + f * 80 * s) + ' ' + n(y - 150 * s) + ' ' + n(x + f * 90 * s) + ' ' + n(y - 90 * s) + ' Q' + n(x + f * 60 * s) + ' ' + n(y - 70 * s) + ' ' + n(x + f * 20 * s) + ' ' + n(y - 84 * s) + ' Z', inked({ fill: '#2A2140', opacity: 0.9 })); });
    } else if (col === 'R') {
      out += path(poly([[x - 26 * s, y], [x + 26 * s, y], [x + 18 * s, y - 24 * s], [x - 18 * s, y - 24 * s]]), inked({ fill: SCENE.stone }));
      out += path('M' + n(x) + ' ' + n(y - 150 * s) + ' C' + n(x + 30 * s) + ' ' + n(y - 100 * s) + ' ' + n(x + 44 * s) + ' ' + n(y - 60 * s) + ' ' + n(x + 22 * s) + ' ' + n(y - 26 * s) + ' L' + n(x - 22 * s) + ' ' + n(y - 26 * s) + ' C' + n(x - 44 * s) + ' ' + n(y - 60 * s) + ' ' + n(x - 20 * s) + ' ' + n(y - 90 * s) + ' ' + n(x) + ' ' + n(y - 150 * s) + ' Z', inked({ fill: p.c1 }));
      out += path('M' + n(x) + ' ' + n(y - 96 * s) + ' C' + n(x + 14 * s) + ' ' + n(y - 70 * s) + ' ' + n(x + 16 * s) + ' ' + n(y - 40 * s) + ' ' + n(x + 8 * s) + ' ' + n(y - 28 * s) + ' L' + n(x - 8 * s) + ' ' + n(y - 28 * s) + ' C' + n(x - 16 * s) + ' ' + n(y - 44 * s) + ' ' + n(x - 8 * s) + ' ' + n(y - 70 * s) + ' ' + n(x) + ' ' + n(y - 96 * s) + ' Z', { fill: '#FFE3A8' });
      for (var e = 0; e < 10; e++) { glow += circle(x + p.rand(-50, 50) * s, y - p.rand(60, 200) * s, p.rand(1, 2.6), { fill: p.c1 }); }
    } else if (col === 'G') {
      out += path('M' + n(x) + ' ' + n(y) + ' C' + n(x - 30 * s) + ' ' + n(y - 60 * s) + ' ' + n(x + 30 * s) + ' ' + n(y - 90 * s) + ' ' + n(x) + ' ' + n(y - 130 * s), { stroke: '#2B5A3E', 'stroke-width': 6 * s, fill: 'none' });
      for (var l = 0; l < 4; l++) { var ly = y - 30 * s - l * 24 * s, fl = l % 2 ? 1 : -1; out += path('M' + n(x) + ' ' + n(ly) + ' q ' + n(fl * 40 * s) + ' ' + n(-30 * s) + ' ' + n(fl * 60 * s) + ' ' + n(-4 * s) + ' q ' + n(-fl * 30 * s) + ' ' + n(18 * s) + ' ' + n(-fl * 60 * s) + ' ' + n(4 * s) + ' Z', inked({ fill: '#2F6A45' })); }
      for (var pt = 0; pt < 6; pt++) { var a = (Math.PI * 2 * pt) / 6; out += ellipse(x + Math.cos(a) * 16 * s, y - 140 * s + Math.sin(a) * 16 * s, 12 * s, 7 * s, inked({ fill: p.c1, transform: 'rotate(' + n(a * 57.3) + ' ' + n(x + Math.cos(a) * 16 * s) + ' ' + n(y - 140 * s + Math.sin(a) * 16 * s) + ')', 'stroke-width': 1.6 })); }
      glow += circle(x, y - 140 * s, 8 * s, { fill: '#FFF6C9' });
    } else {
      out += path(poly([[x, y - 160 * s], [x + 22 * s, y - 60 * s], [x + 8 * s, y], [x - 12 * s, y], [x - 24 * s, y - 70 * s]]), inked({ fill: '#9DBEC6', opacity: 0.9 }));
      out += path(poly([[x - 40 * s, y], [x - 30 * s, y - 70 * s], [x - 20 * s, y]]), inked({ fill: '#7FA4AE' })) + path(poly([[x + 44 * s, y], [x + 32 * s, y - 60 * s], [x + 22 * s, y]]), inked({ fill: '#7FA4AE' }));
      out += path('M' + n(x) + ' ' + n(y - 150 * s) + ' L' + n(x + 4 * s) + ' ' + n(y - 40 * s), { stroke: '#FFFFFF', 'stroke-width': 1.5, opacity: 0.7 });
    }
    if (fast) { for (var f2 = 0; f2 < 5; f2++) { glow += path('M' + n(x - 140 * s) + ' ' + n(y - 40 * s - f2 * 22 * s) + ' h ' + n(p.rand(40, 90) * s), { stroke: p.c1, 'stroke-width': 2, opacity: 0.5 }); } }
    return glow + g({ filter: p.url('ink') }, out);
  },
  'artifact-equipment': function (p, x, y, size) {
    var s = size, out = '';
    out += path(poly([[x - 40 * s, y], [x + 40 * s, y], [x + 30 * s, y - 34 * s], [x - 30 * s, y - 34 * s]]), inked({ fill: SCENE.stone }));
    out += path(poly([[x - 6 * s, y - 30 * s], [x + 6 * s, y - 30 * s], [x + 5 * s, y - 130 * s], [x, y - 142 * s], [x - 5 * s, y - 130 * s]]), inked({ fill: '#A9BFC4' }));
    out += path(poly([[x - 24 * s, y - 130 * s], [x + 24 * s, y - 130 * s], [x + 24 * s, y - 138 * s], [x - 24 * s, y - 138 * s]]), inked({ fill: '#3A2C22' }));
    out += path(poly([[x - 4 * s, y - 138 * s], [x + 4 * s, y - 138 * s], [x + 4 * s, y - 164 * s], [x - 4 * s, y - 164 * s]]), inked({ fill: '#3A2C22' }));
    out += path('M' + n(x - 22 * s) + ' ' + n(y - 16 * s) + ' h ' + n(10 * s) + ' M' + n(x - 4 * s) + ' ' + n(y - 18 * s) + ' l ' + n(6 * s) + ' ' + n(6 * s) + ' M' + n(x + 12 * s) + ' ' + n(y - 16 * s) + ' h ' + n(10 * s), { stroke: p.c1, 'stroke-width': 2, fill: 'none' });
    return p.halo(x, y - 150 * s, 50 * s, 'g1', 0.8) + g({ filter: p.url('ink') }, out) + circle(x, y - 168 * s, 4 * s, { fill: p.c1 });
  },
  'artifact-gear': function (p, x, y, size) {
    var s = size, out = '', cy = y - 70 * s, teeth = '';
    for (var i = 0; i < 12; i++) { teeth += el('rect', { x: n(x - 7 * s), y: n(cy - 74 * s), width: n(14 * s), height: n(18 * s), fill: '#3B4F55', transform: 'rotate(' + i * 30 + ' ' + n(x) + ' ' + n(cy) + ')' }); }
    out += g(inked({}), teeth) + circle(x, cy, 62 * s, inked({ fill: '#33464D', 'stroke-width': 3 })) + circle(x, cy, 40 * s, inked({ fill: '#1A2A31' }));
    for (var k = 0; k < 6; k++) { var a = (Math.PI * k) / 3; out += path('M' + n(x) + ' ' + n(cy) + ' L' + n(x + Math.cos(a) * 40 * s) + ' ' + n(cy + Math.sin(a) * 40 * s), { stroke: SCENE.ink, 'stroke-width': 3 }); }
    out += path('M' + n(x - 80 * s) + ' ' + n(y) + ' L' + n(x + 80 * s) + ' ' + n(y) + ' L' + n(x + 60 * s) + ' ' + n(y - 16 * s) + ' L' + n(x - 60 * s) + ' ' + n(y - 16 * s) + ' Z', inked({ fill: SCENE.stone }));
    return g({ filter: p.url('ink') }, out) + p.halo(x, cy, 40 * s, 'g1', 0.9) + circle(x, cy, 12 * s, inked({ fill: p.c1 }));
  },
  enchantment: function (p, x, y, size) {
    var s = size, out = '';
    out += ellipse(x, y - 6, 100 * s, 22 * s, { fill: 'none', stroke: p.c1, 'stroke-width': 2.4, opacity: 0.8 });
    out += ellipse(x, y - 6, 76 * s, 16 * s, { fill: 'none', stroke: p.c1, 'stroke-width': 1.4, opacity: 0.6, 'stroke-dasharray': '3 7' });
    for (var i = 0; i < 8; i++) { var a = (Math.PI * 2 * i) / 8; out += circle(x + Math.cos(a) * 88 * s, y - 6 + Math.sin(a) * 19 * s, 2.4, { fill: p.c1 }); }
    var stones = '';
    for (var k = 0; k < 4; k++) { var sx = x + (k - 1.5) * 44 * s, sy = y - p.rand(60, 130) * s, r = p.rand(8, 14) * s; stones += path(poly([[sx - r, sy], [sx - r * 0.4, sy - r], [sx + r, sy - r * 0.5], [sx + r * 0.6, sy + r * 0.6]]), inked({ fill: SCENE.stone })) + path('M' + n(sx) + ' ' + n(sy + r) + ' l 0 ' + n(p.rand(20, 40)), { stroke: p.c1, 'stroke-width': 1, opacity: 0.4 }); }
    return p.halo(x, y - 20 * s, 110 * s, 'g1', 0.55) + out + g({ filter: p.url('ink') }, stones) + p.halo(x, y - 80 * s, 30 * s, 'g2', 0.9);
  },
  planeswalker: function (p, x, y, size) {
    var s = size, out = '';
    out += path(poly([[x - 60 * s, y], [x + 60 * s, y], [x + 50 * s, y - 16 * s], [x - 50 * s, y - 16 * s]]), inked({ fill: SCENE.stone }));
    out += path('M' + n(x - 40 * s) + ' ' + n(y - 16 * s) + ' Q' + n(x - 60 * s) + ' ' + n(y - 80 * s) + ' ' + n(x - 14 * s) + ' ' + n(y - 140 * s) + ' L' + n(x + 14 * s) + ' ' + n(y - 140 * s) + ' Q' + n(x + 60 * s) + ' ' + n(y - 80 * s) + ' ' + n(x + 40 * s) + ' ' + n(y - 16 * s) + ' Z', inked({ fill: '#22344A', 'stroke-width': 3 }));
    out += path('M' + n(x - 18 * s) + ' ' + n(y - 136 * s) + ' Q' + n(x) + ' ' + n(y - 180 * s) + ' ' + n(x + 18 * s) + ' ' + n(y - 136 * s) + ' Z', inked({ fill: '#22344A' }));
    out += ellipse(x, y - 146 * s, 10 * s, 11 * s, { fill: SCENE.ink });
    out += path('M' + n(x + 30 * s) + ' ' + n(y - 90 * s) + ' Q' + n(x + 60 * s) + ' ' + n(y - 100 * s) + ' ' + n(x + 70 * s) + ' ' + n(y - 120 * s), inked({ fill: 'none', 'stroke-width': 6 * s, stroke: '#22344A' }));
    return g({ filter: p.url('ink') }, out) + eyes(p, x, y - 147 * s, 4 * s, 1.8 * s) + p.halo(x + 74 * s, y - 128 * s, 50 * s, 'g1', 0.85) + circle(x + 74 * s, y - 128 * s, 9 * s, inked({ fill: p.c1 })) + p.halo(x + 74 * s, y - 128 * s, 20 * s, 'g2', 0.6);
  },
  shield: function (p, x, y, size) {
    // a great sealed door filling the arch, a sigil glowing on it
    var s = size, out = '';
    out += path('M' + n(x - 70 * s) + ' ' + n(y) + ' L' + n(x - 70 * s) + ' ' + n(y - 110 * s) + ' Q' + n(x) + ' ' + n(y - 190 * s) + ' ' + n(x + 70 * s) + ' ' + n(y - 110 * s) + ' L' + n(x + 70 * s) + ' ' + n(y) + ' Z', inked({ fill: '#1A2B37', 'stroke-width': 3 }));
    out += path('M' + n(x) + ' ' + n(y) + ' L' + n(x) + ' ' + n(y - 150 * s), { stroke: SCENE.ink, 'stroke-width': 3 });
    for (var i = 0; i < 4; i++) { out += path('M' + n(x - 70 * s) + ' ' + n(y - 20 * s - i * 28 * s) + ' h ' + n(140 * s), { stroke: '#2E4452', 'stroke-width': 2 }); }
    var sig = path('M' + n(x) + ' ' + n(y - 120 * s) + ' L' + n(x + 22 * s) + ' ' + n(y - 80 * s) + ' L' + n(x) + ' ' + n(y - 40 * s) + ' L' + n(x - 22 * s) + ' ' + n(y - 80 * s) + ' Z M' + n(x - 22 * s) + ' ' + n(y - 80 * s) + ' h ' + n(44 * s), { stroke: p.c1, 'stroke-width': 2.6, fill: 'none' });
    return g({ filter: p.url('ink') }, out) + p.halo(x, y - 80 * s, 50 * s, 'g1', 0.7) + sig;
  }
};

/* ---------- composing a scene ---------- */
function settingFor(motif) { return motif.indexOf('land-') === 0 ? motif.slice(5) : 'ruin'; }
function sizeFor(v) { var p = parseInt(String(v.pt || '').split('/')[0], 10); return isFinite(p) ? Math.max(0.7, Math.min(1.25, 0.72 + p * 0.08)) : 1; }

export function scenePlan(c, v, bump, face) {
  var cc = pickColors(c);
  var seed = (hash(String(c.id || v.name) + ':' + (face || 0)) + (bump || 0) * 7919) >>> 0;
  return {
    seed: seed, motif: motifFor(v, cc), c1: GLOW[cc.first] || GLOW.C, c2: GLOW[cc.second] || GLOW.C,
    fast: (v.type || '').toLowerCase().indexOf('instant') >= 0, color: cc.first, size: sizeFor(v)
  };
}

export function paint(plan, label) {
  var p = new Painter(plan.seed, plan.c1, plan.c2);
  var motif = plan.motif, setting = settingFor(motif);
  var facing = p.r() < 0.5 ? 1 : -1;                    // which way the wanderer looks
  var wx = facing === 1 ? p.rand(70, 110) : p.rand(330, 370);
  var sx = facing === 1 ? p.rand(250, 290) : p.rand(150, 190);
  var groundY = setting === 'mountain' ? 312 : p.rand(300, 318);
  var layers = [];

  layers.push(el('rect', { x: -10, y: -10, width: 460, height: 400, fill: p.url('sky') }));
  layers.push(p.halo(sx, 170, 220, 'g1', 0.35));
  // far: two arcades at different depths (parallax), then mist
  layers.push(p.arcade(SCENE.farther, p.rand(150, 175), p.rand(70, 95), 0.55));
  layers.push(p.fog(150, 120, 0.6));
  if (setting === 'mountain') {
    layers.push(path('M-10 330 L40 190 L90 250 L150 130 L210 240 L270 160 L330 250 L380 150 L450 280 L450 330 Z', inked({ fill: SCENE.far, filter: p.url('ink') })));
    layers.push(el('rect', { x: -10, y: 250, width: 460, height: 80, fill: p.url('g2'), opacity: 0.35 }));
  } else {
    layers.push(p.arcade(SCENE.far, p.rand(185, 210), p.rand(110, 140), 0.85));
  }
  layers.push(el('rect', { x: -10, y: -10, width: 460, height: 400, filter: p.url('brush'), opacity: 0.45 }));
  layers.push(p.ceiling(SCENE.abyss, 70, false));
  layers.push(p.fog(220, 110, 0.5));
  // setting
  if (setting === 'island') { layers.push(p.water(groundY + 6)); }
  else if (setting === 'plains') {
    layers.push(path(poly([[sx - 40, -10], [sx + 30, -10], [sx + 110, groundY], [sx - 90, groundY]]), { fill: p.url('ray'), opacity: 0.6 }));
  }
  // mid: the ruined arch around the subject (lands and gates make their own space)
  var archless = setting !== 'ruin' || motif === 'shield' || motif === 'creature-angel';
  if (!archless || motif === 'shield') { layers.push(p.arch(sx, groundY, 96, 124, groundY - 110)); }
  if (setting === 'island') {
    layers.push(path('M' + n(sx - 120) + ' ' + n(groundY + 8) + ' Q' + n(sx) + ' ' + n(groundY - 30) + ' ' + n(sx + 120) + ' ' + n(groundY + 8) + ' Z', inked({ fill: SCENE.stone, filter: p.url('ink') })));
    layers.push(path('M' + n(wx - 60) + ' ' + n(groundY + 8) + ' Q' + n(wx) + ' ' + n(groundY - 16) + ' ' + n(wx + 60) + ' ' + n(groundY + 8) + ' Z', inked({ fill: SCENE.floor, filter: p.url('ink') })));
  } else {
    layers.push(p.ground(groundY, setting === 'swamp' ? '#0C1E1C' : SCENE.floor));
  }
  // subject
  var sub = '';
  if (motif.indexOf('spell-') === 0) { sub = SUBJECTS.spell(p, sx, groundY, 1, plan.color, plan.fast); }
  else if (SUBJECTS[motif]) { sub = SUBJECTS[motif](p, sx, groundY, motif.indexOf('creature') === 0 ? plan.size : 1); }
  else if (setting === 'forest') {
    for (var t = 0; t < 4; t++) { sub += p.mushroom(sx + (t - 1.5) * 60 + p.rand(-10, 10), groundY + 2, p.rand(2.4, 4.2), t % 2 ? plan.c2 : plan.c1); }
  } else if (setting === 'swamp') {
    sub += g({ filter: p.url('ink') }, path('M' + n(sx) + ' ' + n(groundY) + ' L' + n(sx + 4) + ' ' + n(groundY - 120) + ' M' + n(sx + 4) + ' ' + n(groundY - 90) + ' Q' + n(sx + 50) + ' ' + n(groundY - 130) + ' ' + n(sx + 70) + ' ' + n(groundY - 100) + ' M' + n(sx + 2) + ' ' + n(groundY - 70) + ' Q' + n(sx - 50) + ' ' + n(groundY - 110) + ' ' + n(sx - 74) + ' ' + n(groundY - 80), { stroke: SCENE.shadow, 'stroke-width': 7, fill: 'none' }));
    for (var b = 0; b < 6; b++) { sub += p.halo(sx + p.rand(-120, 120), groundY - p.rand(10, 120), 10, 'g1', 0.8); }
  } else if (setting === 'island') {
    sub += p.halo(sx, groundY - 60, 90, 'g1', 0.4) + g({ filter: p.url('ink') }, path(poly([[sx - 12, groundY - 20], [sx, groundY - 70], [sx + 14, groundY - 20]]), inked({ fill: '#8FC9D2' })));
  } else if (setting === 'mountain') {
    sub += p.halo(sx, groundY - 10, 80, 'g1', 0.5);
  } else if (setting === 'plains') {
    for (var gr = 0; gr < 24; gr++) { var gx = sx + p.rand(-110, 110); sub += path('M' + n(gx) + ' ' + n(groundY + 2) + ' q 2 -12 ' + n(p.rand(-6, 6)) + ' ' + n(-p.rand(10, 22)), { stroke: '#4C7A5A', 'stroke-width': 1.6, fill: 'none' }); }
    sub += p.halo(sx, groundY - 20, 60, 'g1', 0.6);
  } else {
    for (var h = 0; h < 5; h++) { var hx = sx + (h - 2) * 40; sub += g({ filter: p.url('ink') }, path(poly([[hx - 8, groundY], [hx - 3, groundY - p.rand(20, 50)], [hx + 6, groundY]]), inked({ fill: '#8FB9C6' }))) + p.halo(hx, groundY - 20, 18, 'g1', 0.6); }
  }
  layers.push(sub);
  // flora around the floor
  var flora = '';
  for (var m = 0; m < 4; m++) { flora += p.mushroom(p.rand(10, 430), groundY + p.rand(4, 14), p.rand(0.6, 1.1), m % 2 ? plan.c2 : plan.c1); }
  for (var q = 0; q < 3; q++) { flora += p.bulbPlant(p.rand(20, 420), groundY + p.rand(4, 12), p.rand(0.8, 1.2)); }
  layers.push(g({ filter: p.url('ink') }, flora));
  // the wanderer
  layers.push(p.wanderer(wx, groundY + (setting === 'island' ? -6 : 4), 1.3, facing));
  // near: dark framing, motes, low mist, finish
  layers.push(p.foreground(groundY + 28));
  layers.push(p.motes(26, [0, 40, 440, 340]));
  layers.push(p.fog(290, 90, 0.4));
  layers.push(el('rect', { x: -10, y: -10, width: 460, height: 400, filter: p.url('grain'), opacity: 0.09 }));
  layers.push(el('rect', { x: -10, y: -10, width: 460, height: 400, fill: p.url('vig') }));

  return '<svg viewBox="0 0 440 380" preserveAspectRatio="xMidYMid slice" fill="none" role="img" aria-label="' + String(label || 'Scene').replace(/[<>&"]/g, '') + '">' +
    p.defs() + layers.join('') + '</svg>';
}

export function drawArt(c, v, bump, face) {
  return paint(scenePlan(c, v, bump, face), 'A wanderer with a lantern in the deep, for ' + v.name);
}

/* ---------- Claude's scenes: a sanitized fragment from src/svg.js, finished with the house grain + vignette ---------- */
// Stored fragments name their ids "__S__<n>"; each render swaps in a unique prefix.
var claudeRenders = 0;
export function renderScene(scene, label) {
  var id = 'cs' + (++claudeRenders) + '-';
  var body = String(scene.svg).split('__S__').join(id);
  var p = new Painter(hash(body.slice(0, 200)), GLOW.C, GLOW.C);
  return '<svg viewBox="0 0 440 380" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + String(label || scene.alt || 'Scene').replace(/[<>&"]/g, '') + '">' +
    p.defs() + body +
    el('rect', { x: -10, y: -10, width: 460, height: 400, filter: p.url('grain'), opacity: 0.07 }) +
    el('rect', { x: -10, y: -10, width: 460, height: 400, fill: p.url('vig'), opacity: 0.8 }) + '</svg>';
}
