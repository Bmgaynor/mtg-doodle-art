/* ---------- built-in building blocks, split out of the Doodle Card Library motifs ----------
   Each block is drawn in art-box coordinates (440x380) where the motifs put it, so placing it at its
   anchor with scale 1 reproduces the motif layout. Fills: literal colors, or MAIN / ACCENT, which the
   plan's colors replace (MAIN = the color's doodle fill, ACCENT = its lighter accent). Ids are stable:
   saved plans and exported libraries refer to them. */
function P(d, fill, extra) { return '<path d="' + d + '" fill="' + fill + '"' + (extra || '') + '/>'; }
function E(cx, cy, rx, ry, fill) { return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"/>'; }
function C(cx, cy, r, fill) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '"/>'; }
function star(cx, cy, ro, ri, n, fill) {
  var pts = [];
  for (var i = 0; i < n * 2; i++) { var r = i % 2 ? ri : ro, a = (Math.PI * i) / n - Math.PI / 2; pts.push((cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1)); }
  return '<path d="M' + pts.join(' L') + ' Z" fill="' + fill + '"/>';
}
function rays(cx, cy, r1, r2, n, from, span, width) {
  var o = '';
  for (var i = 0; i < n; i++) {
    var a = from + (span * i) / (span >= Math.PI * 2 ? n : n - 1);
    o += '<path d="M' + (cx + r1 * Math.cos(a)).toFixed(1) + ' ' + (cy + r1 * Math.sin(a)).toFixed(1) + ' L' + (cx + r2 * Math.cos(a)).toFixed(1) + ' ' + (cy + r2 * Math.sin(a)).toFixed(1) + '" stroke-width="' + width + '"/>';
  }
  return o;
}
var ARM_L = 'M140 210 C110 230 100 260 110 285', ARM_R = 'M300 210 C330 230 340 260 330 285';

// [id, name, tags, anchor, size, svg]
var DEFS = [
  // creature parts
  ['blob-body', 'blob body', 'creature body', [220, 235], [240, 225],
    E(180, 330, 28, 14, 'MAIN') + E(260, 330, 28, 14, 'MAIN') + E(220, 215, 100, 89, 'MAIN') + E(220, 239, 62, 52, 'ACCENT') +
    P(ARM_L, 'none', ' stroke-width="14" stroke="MAIN"') + P(ARM_L, 'none') + P(ARM_R, 'none', ' stroke-width="14" stroke="MAIN"') + P(ARM_R, 'none')],
  ['wings-dragon', 'dragon wings', 'creature wings', [220, 145], [360, 110],
    P('M150 200 C90 140 60 130 40 90 C80 100 110 100 140 140 Z', 'ACCENT') + P('M290 200 C350 140 380 130 400 90 C360 100 330 100 300 140 Z', 'ACCENT')],
  ['tail-dragon', 'dragon tail', 'creature tail', [345, 288], [110, 80],
    P('M300 290 C350 300 380 280 400 250 C380 300 340 330 290 320 Z', 'MAIN')],
  ['wings-angel', 'feathered wings', 'creature wings', [220, 150], [380, 80],
    P('M150 190 C80 150 50 160 30 110 C80 120 120 130 160 170 Z', '#FFFFFF') + P('M290 190 C360 150 390 160 410 110 C360 120 320 130 280 170 Z', '#FFFFFF')],
  ['hat-wizard', 'pointed wizard hat', 'creature hat', [220, 100], [160, 125],
    P('M165 150 L222 40 L280 150 Z', 'MAIN') + P('M140 154 C190 170 250 170 300 154', 'none', ' stroke-width="9"') + C(222, 40, 7, '#F7E04A')],
  ['ears-pointy', 'long pointed ears', 'creature ears', [220, 168], [250, 75],
    P('M150 170 L96 130 L146 205 Z', 'MAIN') + P('M290 170 L344 130 L294 205 Z', 'MAIN')],
  ['ears-cat', 'cat ears', 'creature ears', [220, 123], [140, 55],
    P('M158 150 L150 96 L196 128 Z', 'MAIN') + P('M282 150 L290 96 L244 128 Z', 'MAIN')],
  ['halo', 'halo', 'creature hat holy', [220, 104], [90, 30],
    '<ellipse cx="220" cy="104" rx="40" ry="11" fill="none" stroke="#F2C14E" stroke-width="7"/>'],
  ['horns', 'little horns', 'creature horns', [220, 119], [115, 65],
    P('M170 150 C160 120 165 100 180 88 C182 110 192 120 196 140 Z', 'ACCENT') + P('M270 150 C280 120 275 100 260 88 C258 110 248 120 244 140 Z', 'ACCENT')],
  ['eyes-two', 'two round eyes', 'creature face', [220, 190], [100, 40],
    C(188, 190, 17, '#FFFFFF') + C(252, 190, 17, '#FFFFFF') + C(192, 192, 7, '#1F2430') + C(248, 192, 7, '#1F2430')],
  ['eye-one', 'one big eye', 'creature face', [220, 190], [55, 55],
    C(220, 190, 24, '#FFFFFF') + C(220, 192, 9, '#1F2430')],
  ['mouth-smile', 'smile', 'creature face', [220, 245], [65, 20],
    P('M190 238 C205 256 235 256 250 238', 'none')],
  ['mouth-teeth', 'zigzag teeth', 'creature face', [220, 246], [75, 20],
    P('M186 240 L200 252 L212 240 L226 252 L240 240 L254 252', 'none')],
  // spell parts
  ['glow-disc', 'big glow disc', 'spell background', [220, 190], [245, 245], C(220, 190, 120, 'ACCENT')],
  ['flame', 'big flame', 'spell red fire', [222, 185], [200, 295],
    P('M220 40 C260 100 330 130 320 220 C312 290 262 330 220 330 C170 330 120 290 124 220 C128 170 170 150 182 100 C200 124 206 90 220 40 Z', 'MAIN') +
    P('M220 170 C244 210 276 220 266 262 C258 296 238 306 220 306 C198 306 176 290 180 260 C184 230 208 216 220 170 Z', 'ACCENT')],
  ['swirl', 'water swirl', 'spell blue water', [255, 200], [170, 170],
    P('M220 190 C220 150 280 150 280 195 C280 250 200 260 190 190 C182 120 290 100 320 190 C345 270 250 320 180 270', 'none', ' stroke-width="10"')],
  ['drop', 'water drop', 'spell blue water', [90, 130], [30, 45], P('M90 110 C100 130 104 140 90 150 C76 140 80 130 90 110 Z', 'MAIN')],
  ['sprout', 'sprout with two leaves', 'spell green plant', [225, 210], [220, 245],
    P('M220 330 C220 270 224 220 226 150', 'none', ' stroke-width="10"') +
    P('M226 220 C160 220 120 180 118 130 C180 130 226 160 226 220 Z', 'MAIN') + P('M226 180 C290 180 330 140 332 90 C270 90 226 120 226 180 Z', 'MAIN')],
  ['sunburst', 'sunburst', 'spell white light', [220, 190], [305, 305], rays(220, 190, 98, 150, 12, 0, Math.PI * 2, 9) + C(220, 190, 78, 'MAIN')],
  ['skull', 'skull', 'spell black death', [220, 215], [190, 175],
    P('M130 200 C120 110 320 110 310 200 C310 240 290 250 280 262 L280 296 L160 296 L160 262 C150 250 130 240 130 200 Z', '#F2EFE6') +
    C(180, 205, 22, '#1F2430') + C(260, 205, 22, '#1F2430') + P('M220 232 L206 260 L234 260 Z', '#1F2430') +
    P('M184 296 L184 270 M208 296 L208 270 M232 296 L232 270 M256 296 L256 270', 'none', ' stroke-width="4"')],
  ['bolt', 'lightning bolt', 'spell energy', [225, 190], [155, 305], P('M250 40 L150 210 L215 210 L180 340 L300 160 L232 160 Z', '#F7E04A')],
  ['speed-lines', 'speed lines', 'spell motion fast', [220, 190], [360, 85],
    '<path d="M60 150 L110 150 M44 190 L100 190 M60 230 L110 230 M330 150 L380 150 M340 190 L396 190 M330 230 L380 230" stroke-width="5"/>'],
  ['sparkle', 'sparkle', 'magic decoration', [0, 0], [28, 28], '<path d="M0 -12 L0 12 M-12 0 L12 0" stroke-width="4"/>'],
  // scenery
  ['sun', 'sun', 'scenery sky', [0, 0], [77, 77], C(0, 0, 36, '#F7E04A')],
  ['moon', 'pale moon', 'scenery sky night', [0, 0], [85, 85], C(0, 0, 40, '#E9E4D2')],
  ['waves', 'sea waves', 'scenery water', [220, 300], [450, 185],
    P('M0 230 C40 200 80 260 120 230 C160 200 200 260 240 230 C280 200 320 260 360 230 C400 200 420 240 440 230 L440 380 L0 380 Z', 'MAIN') +
    P('M0 290 C40 260 80 320 120 290 C160 260 200 320 240 290 C280 260 320 320 360 290 C400 260 420 300 440 290', 'none')],
  ['ground', 'ground strip', 'scenery ground', [220, 355], [450, 55], P('M0 340 C100 326 340 326 440 340 L440 380 L0 380 Z', 'ACCENT', ' stroke-width="4"')],
  ['mountains', 'snowy mountains', 'scenery mountain', [220, 220], [450, 245],
    P('M0 340 L110 150 L190 260 L270 100 L440 340 Z', 'MAIN') + P('M250 140 L270 100 L292 140 L270 130 Z', '#FFFFFF')],
  ['pine-tree', 'pine tree', 'scenery tree forest', [240, 230], [105, 205], P('M240 330 L240 240 M240 250 L190 250 L240 130 L290 250 Z', 'MAIN')],
  ['dead-tree', 'dead tree', 'scenery tree swamp', [211, 220], [110, 245], P('M200 340 L206 190 L190 120 M206 190 L250 150 L262 100 M206 230 L160 190', 'none', ' stroke-width="9"')],
  ['sunrise', 'sunrise', 'scenery sky white', [220, 200], [245, 125],
    rays(220, 260, 70, 120, 10, Math.PI, Math.PI, 8) + P('M150 260 A70 70 0 0 1 290 260 Z', 'MAIN')],
  ['hills', 'rolling hills', 'scenery land', [220, 270], [450, 145], P('M0 340 L100 200 L170 280 L250 160 L340 270 L440 340 Z', 'MAIN')],
  // objects
  ['sword', 'sword', 'object weapon equipment', [226, 196], [80, 330],
    P('M214 40 L238 40 L244 250 L208 250 Z', '#E6E9EE') + P('M170 250 L282 250 L282 276 L170 276 Z', 'MAIN') + P('M212 276 L240 276 L240 336 L212 336 Z', 'ACCENT') + C(226, 346, 16, 'MAIN')],
  ['gear', 'gear', 'object artifact machine', [220, 190], [295, 295], (function () {
    var t = '';
    for (var i = 0; i < 8; i++) { t += '<rect x="198" y="46" width="44" height="52" rx="6" fill="MAIN" transform="rotate(' + (i * 45) + ' 220 190)"/>'; }
    return t + C(220, 190, 108, 'MAIN') + C(220, 190, 44, 'ACCENT') + C(220, 190, 14, '#FFFFFF');
  })()],
  ['magic-circle', 'dashed magic circle', 'object enchantment magic', [220, 190], [285, 285],
    C(220, 190, 140, 'ACCENT') + '<circle cx="220" cy="190" r="112" fill="none" stroke-width="5" stroke-dasharray="4 14"/>'],
  ['star', 'star', 'object magic', [220, 190], [200, 190], star(220, 190, 96, 42, 5, 'MAIN') + C(220, 190, 18, '#FFFFFF')],
  ['cloaked-figure', 'cloaked figure', 'object person planeswalker', [220, 197], [245, 290],
    C(220, 90, 36, '#F2D3A8') + P('M220 130 C150 150 110 250 100 340 L340 340 C330 250 290 150 220 130 Z', 'MAIN') + P('M220 150 L220 340', 'none')],
  ['orb', 'glowing orb', 'object magic', [0, 0], [85, 85], C(0, 0, 26, 'ACCENT') + '<path d="M0 -40 L0 40 M-40 0 L40 0" stroke-width="4"/>'],
  ['shield', 'shield', 'object armor', [220, 206], [225, 280],
    P('M110 70 L330 70 L330 210 C330 280 270 320 220 342 C170 320 110 280 110 210 Z', 'MAIN') + P('M220 70 L220 342 M110 190 L330 190', 'none', ' stroke-width="6"') + star(220, 150, 40, 18, 5, 'ACCENT')]
];

export var BUILTINS = DEFS.map(function (d) {
  return { id: d[0], name: d[1], tags: d[2].split(' '), anchor: d[3], size: d[4], svg: d[5], source: 'builtin' };
});
