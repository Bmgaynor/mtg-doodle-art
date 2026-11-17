/* ---------- doodle art: plans of building blocks, drawn here, never traced from card art ---------- */
import { BUILTINS } from './blocks.js';

export var PAL = {
  W: { bg: '#F5EBC8', a: '#F2C14E', b: '#FFFFFF' },
  U: { bg: '#CFE0F2', a: '#6FA8DC', b: '#BFE3F5' },
  B: { bg: '#CDBFD3', a: '#6B5B7B', b: '#9A8AA6' },
  R: { bg: '#F4C9B4', a: '#E0573A', b: '#F7A126' },
  G: { bg: '#CDE5C5', a: '#5FA85A', b: '#A8D5A0' },
  C: { bg: '#DDD9D0', a: '#9AA0A6', b: '#C9CDD2' }
};
export var COLOR_KEYS = ['W', 'U', 'B', 'R', 'G', 'C'];
export var GROUND_KEYS = COLOR_KEYS.concat(['multi']);
var MULTI_BG = '#E8D9A8';
export var MAX_BLOCKS = 24;

export function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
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
export function blockMap(list) {
  var m = {};
  (list || BUILTINS).forEach(function (b) { m[b.id] = b; });
  return m;
}
var BUILTIN_MAP = blockMap(BUILTINS);

/* ---------- recipes: the library's motifs as plans of built-in blocks ---------- */
function at(id, main, accent, o) {
  var a = BUILTIN_MAP[id].anchor;
  var p = { block: id, x: a[0], y: a[1], scale: 1, rotate: 0, flip: false, main: main, accent: accent };
  for (var k in o) { p[k] = o[k]; }
  return p;
}
function sparkle(x, y, s) { return at('sparkle', 'C', 'C', { x: x, y: y, scale: s / 12 }); }

function creature(r, m, a, sub) {
  var out = [];
  if (sub === 'dragon') { out.push(at('wings-dragon', m, a), at('tail-dragon', m, a)); }
  if (sub === 'angel') { out.push(at('wings-angel', m, a)); }
  out.push(at('blob-body', m, a, { scale: +(0.92 + r() * 0.16).toFixed(2) }));
  if (sub === 'wizard') { out.push(at('hat-wizard', 'U', a)); }
  else if (sub === 'goblin') { out.push(at('ears-pointy', m, a)); }
  else if (sub === 'beast') { out.push(at('ears-cat', m, a)); }
  else if (sub === 'angel') { out.push(at('halo', m, a)); }
  else if (r() < 0.55) { out.push(at('horns', m, a)); }
  out.push(at(r() < 0.2 ? 'eye-one' : 'eyes-two', m, a));
  out.push(at(r() < 0.5 ? 'mouth-smile' : 'mouth-teeth', m, a));
  return out;
}
function spell(r, m, a, col, fast) {
  var out = [at('glow-disc', m, a)];
  if (col === 'R') { out.push(at('flame', m, a)); }
  else if (col === 'U') { out.push(at('swirl', m, a), at('drop', m, a), at('drop', m, a, { x: 350, y: 290 })); }
  else if (col === 'G') { out.push(at('sprout', m, a)); }
  else if (col === 'W') { out.push(at('sunburst', m, a)); }
  else if (col === 'B') { out.push(at('skull', m, a)); }
  else { out.push(at('bolt', m, a)); }
  if (fast) { out.push(at('speed-lines', m, a)); }
  out.push(sparkle(86 + r() * 20, 70 + r() * 20, 12), sparkle(350 + r() * 20, 60 + r() * 20, 14), sparkle(100 + r() * 20, 300, 10), sparkle(340, 290 + r() * 20, 10));
  return out;
}
function land(r, m, a, kind) {
  if (kind === 'island') { return [at('sun', m, a, { x: 330, y: 90 }), at('waves', m, a)]; }
  if (kind === 'swamp') { return [at('moon', m, a, { x: 330, y: 90 }), at('ground', m, m), at('dead-tree', m, a)]; }
  if (kind === 'mountain') { return [at('sun', m, a, { x: 90, y: 90 }), at('mountains', m, a)]; }
  if (kind === 'forest') { return [at('ground', m, a), at('pine-tree', m, a, { x: 120, y: 260, scale: 0.7 }), at('pine-tree', m, a), at('pine-tree', m, a, { x: 340, y: 270, scale: 0.7 })]; }
  if (kind === 'plains') { return [at('sunrise', m, a), at('ground', m, a)]; }
  return [at('sun', m, a, { x: 330, y: 90, scale: 0.95 }), at('hills', m, a), at('ground', m, a)];
}
function objectScene(id, sparkles) {
  return function (r, m, a) { return [].concat(id.map(function (x) { return typeof x === 'string' ? at(x, m, a) : at(x[0], m, a, x[1]); }), sparkles.map(function (s) { return sparkle(s[0], s[1], s[2]); })); };
}

// Motif names match the Doodle Card Library's assets; `creature` and `land-hills` are fallbacks it lacks.
export var MOTIFS = {
  'spell-white': function (r, m, a, f) { return spell(r, m, a, 'W', f); },
  'spell-blue': function (r, m, a, f) { return spell(r, m, a, 'U', f); },
  'spell-black': function (r, m, a, f) { return spell(r, m, a, 'B', f); },
  'spell-red': function (r, m, a, f) { return spell(r, m, a, 'R', f); },
  'spell-green': function (r, m, a, f) { return spell(r, m, a, 'G', f); },
  'spell-colorless': function (r, m, a, f) { return spell(r, m, a, 'C', f); },
  'creature-wizard': function (r, m, a) { return creature(r, m, a, 'wizard'); },
  'creature-dragon': function (r, m, a) { return creature(r, m, a, 'dragon'); },
  'creature-goblin': function (r, m, a) { return creature(r, m, a, 'goblin'); },
  'creature-beast': function (r, m, a) { return creature(r, m, a, 'beast'); },
  'creature-angel': function (r, m, a) { return creature(r, m, a, 'angel'); },
  'creature': function (r, m, a) { return creature(r, m, a, ''); },
  'artifact-equipment': objectScene(['sword'], [[120, 90, 12], [330, 130, 12]]),
  'artifact-gear': objectScene(['gear'], [[80, 80, 12], [360, 300, 12]]),
  'enchantment': objectScene(['magic-circle', 'star'], [[70, 80, 12], [370, 90, 12], [90, 300, 10], [356, 300, 12]]),
  'planeswalker': objectScene(['cloaked-figure', ['orb', { x: 330, y: 210 }]], [[110, 120, 12], [110, 250, 10]]),
  'shield': objectScene(['shield'], [[70, 90, 12], [370, 280, 12]]),
  'land-island': function (r, m, a) { return land(r, m, a, 'island'); },
  'land-swamp': function (r, m, a) { return land(r, m, a, 'swamp'); },
  'land-mountain': function (r, m, a) { return land(r, m, a, 'mountain'); },
  'land-forest': function (r, m, a) { return land(r, m, a, 'forest'); },
  'land-plains': function (r, m, a) { return land(r, m, a, 'plains'); },
  'land-hills': function (r, m, a) { return land(r, m, a, ''); }
};
var COL_NAME = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green', C: 'colorless' };

// Picks a motif from the card (the library's "Choosing a motif" rules).
export function motifFor(v, cc) {
  var t = (v.type || '').toLowerCase();
  var sub = t.indexOf('—') >= 0 ? t.split('—')[1] : '';
  var has = function (words) { return words.some(function (w) { return sub.indexOf(w) >= 0; }); };
  if (t.indexOf('creature') >= 0) {
    return has(['wizard', 'shaman', 'mage', 'warlock', 'cleric']) ? 'creature-wizard'
      : has(['dragon', 'drake', 'wyvern']) ? 'creature-dragon'
      : has(['goblin', 'elf', 'orc', 'imp', 'faerie']) ? 'creature-goblin'
      : has(['cat', 'wolf', 'beast', 'fox', 'dog', 'bear']) ? 'creature-beast'
      : has(['angel', 'spirit', 'bird', 'phoenix', 'sphinx']) ? 'creature-angel'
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

// The procedural plan for a card: deterministic per card face, "Redraw doodle" bumps it.
export function planFor(c, v, bump, face) {
  var cc = pickColors(c);
  var seed = (hash(String(c.id || v.name) + ':' + (face || 0)) + bump * 7919) >>> 0;
  var r = rng(seed);
  var motif = motifFor(v, cc);
  var fast = (v.type || '').toLowerCase().indexOf('instant') >= 0;
  return { motif: motif, ground: cc.cols.length > 1 ? 'multi' : cc.first, alt: '', seed: seed, blocks: MOTIFS[motif](r, cc.first, cc.second, fast) };
}

/* ---------- untrusted plans (Claude, the database, imports) ---------- */
function num(v, lo, hi, d) { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; }
function key(v, list, d) { return list.indexOf(v) >= 0 ? v : d; }
export function normalizePlan(p, lib) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.blocks)) { return null; }
  var blocks = [];
  p.blocks.forEach(function (b) {
    if (!b || !lib[b.block] || blocks.length >= MAX_BLOCKS) { return; }
    var a = lib[b.block].anchor;
    var main = key(b.main, COLOR_KEYS, 'C');
    blocks.push({
      block: b.block, x: num(b.x, -40, 480, a[0]), y: num(b.y, -40, 420, a[1]), scale: num(b.scale, 0.2, 3, 1),
      rotate: num(b.rotate, -180, 180, 0), flip: !!b.flip, main: main, accent: key(b.accent, COLOR_KEYS, main)
    });
  });
  if (!blocks.length) { return null; }
  return {
    ground: key(p.ground, GROUND_KEYS, 'C'),
    alt: String(p.alt || '').slice(0, 200),
    seed: Math.abs(Math.floor(Number(p.seed))) % 4294967296 || hash(JSON.stringify(blocks)),
    blocks: blocks,
    created: Array.isArray(p.created) ? p.created.filter(function (id) { return typeof id === 'string'; }).slice(0, MAX_BLOCKS) : []
  };
}

/* ---------- drawing ---------- */
function n(v) { return +(+v).toFixed(2); }
function place(b, block) {
  var fill = function (svg) {
    return svg.replace(/(fill|stroke)="MAIN"/g, '$1="' + PAL[b.main].a + '"').replace(/(fill|stroke)="ACCENT"/g, '$1="' + PAL[b.accent].b + '"');
  };
  var a = block.anchor;
  return '<g transform="translate(' + n(b.x) + ' ' + n(b.y) + ') rotate(' + n(b.rotate) + ') scale(' + (b.flip ? -n(b.scale) : n(b.scale)) + ' ' + n(b.scale) + ') translate(' + n(-a[0]) + ' ' + n(-a[1]) + ')">' + fill(block.svg) + '</g>';
}
export function renderPlan(plan, lib, label) {
  var body = plan.blocks.map(function (b) { return lib[b.block] ? place(b, lib[b.block]) : ''; }).join('');
  var bg = plan.ground === 'multi' ? MULTI_BG : PAL[plan.ground].bg;
  return frame(body, { bg: bg, seed: 1 + (plan.seed % 90), label: label || plan.alt || 'Doodle' });
}
export function drawArt(c, v, bump, face) {
  return renderPlan(planFor(c, v, bump, face), BUILTIN_MAP, 'Doodle for ' + v.name);
}
// A library tile: one block, centered and scaled to fit the art box.
export function renderBlock(block, main) {
  var s = Math.min(3, 360 / Math.max(block.size[0], 1), 300 / Math.max(block.size[1], 1));
  var plan = { ground: main || 'C', seed: hash(block.id), blocks: [{ block: block.id, x: 220, y: 190, scale: s, rotate: 0, flip: false, main: main || 'U', accent: main || 'U' }] };
  var lib = {}; lib[block.id] = block;
  return renderPlan(plan, lib, block.name);
}

// Shared SVG shell: house stroke style, background, and a wobble filter whose id is unique per render
// so several drawings can live on one page.
var frames = 0;
function frame(body, o) {
  var id = 'wob-' + (++frames);
  return '<svg viewBox="0 0 440 380" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#1F2430" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="' + String(o.label).replace(/[<>&"]/g, '') + '">' +
    '<defs><filter id="' + id + '" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="2" seed="' + o.seed + '" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5"/></filter></defs>' +
    '<rect x="-10" y="-10" width="460" height="400" fill="' + o.bg + '" stroke="none"/><g filter="url(#' + id + ')">' + body + '</g></svg>';
}
