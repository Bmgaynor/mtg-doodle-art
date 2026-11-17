import './style.css';
import { drawArt, renderPlan, renderBlock, normalizePlan, blockMap } from './art.js';
import { allBlocks, saveBlocks, deleteBlock, getPlan, savePlan, exportLibrary, importLibrary, persistent } from './library.js';
import { parseInput, cardUrl, getCard } from './scryfall.js';
import { appendMana } from './mana.js';
import { MODELS, saveKey, loadKey, forgetKey, saveModel, loadModel } from './keys.js';
var llm = function () { return import('./llm.js'); };

var $ = function (id) { return document.getElementById(id); };
var card = null, face = 0, busy = false, redraw = 0;
var claudePlan = null;     // Claude's plan for the current face, or null to show the built-in doodle
var drawing = null;        // AbortController while Claude is working
var blocks = [], lib = {};  // every block (built-ins + library) as a list and by id

function planKey(c, f) { return (c.id || c.name) + ':' + f; }
async function refreshLibrary() {
  blocks = await allBlocks(); lib = blockMap(blocks);
  $('libCount').textContent = '(' + blocks.length + ')';
  if ($('libBox').open) { renderLibrary(); }
}
async function loadPlan(c, f) {
  var rec = await getPlan(planKey(c, f));
  return rec ? normalizePlan(rec.plan, lib) : null;   // re-validate on every load
}
// Older versions cached Claude's picks in localStorage; the library replaces that.
try { (JSON.parse(localStorage.getItem('art:index')) || []).forEach(function (k) { localStorage.removeItem(k); }); localStorage.removeItem('art:index'); } catch (e) { /* ignore */ }

function symbols(el, text) {
  el.textContent = '';
  String(text).split(/(\{[^}]+\})/).forEach(function (part) {
    if (!part) { return; }
    var m = part.match(/^\{([^}]+)\}$/);
    if (m) {
      appendMana(el, m[1]);
    } else {
      el.appendChild(document.createTextNode(part));
    }
  });
}
function view() {
  var multi = card.card_faces && card.card_faces.length > 1;
  var sep = multi && card.image_uris;      // adventure, split, flip: one card, two texts
  var back = multi && !card.image_uris;    // transform, modal: separate faces
  var f = back ? card.card_faces[face] : card;
  var text = f.oracle_text || '';
  if (sep) { text = card.card_faces.map(function (x) { return x.oracle_text || ''; }).join('\n\n'); }
  var pt = '';
  if (f.power !== undefined && f.toughness !== undefined) { pt = f.power + '/' + f.toughness; }
  else if (f.loyalty !== undefined) { pt = f.loyalty; }
  else if (f.defense !== undefined) { pt = f.defense; }
  return { name: f.name, mana: f.mana_cost || '', type: f.type_line || '', text: text, pt: pt, flavor: f.flavor_text || '' };
}
function setBusy(on) {
  busy = on;
  $('make').disabled = on; $('make').classList.toggle('busy', on);
  $('cardSkel').hidden = !on;
  $('progress').classList.toggle('on', on || !!drawing);
}
function show() {
  var v = view();
  $('cName').textContent = v.name;
  symbols($('cCost'), v.mana);
  $('cType').textContent = v.type;
  symbols($('cRules'), v.text);
  $('cPt').hidden = v.pt === ''; $('cPt').textContent = v.pt;
  $('cArt').innerHTML = claudePlan ? renderPlan(claudePlan, lib, claudePlan.alt || 'Doodle for ' + v.name) : drawArt(card, v, redraw, face);
  showPlan();
  $('flip').hidden = !(card.card_faces && card.card_faces.length > 1 && !card.image_uris);
  $('reroll').disabled = false;
  syncClaude();
}
function showFallback(url) {
  $('fallback').hidden = false;
  $('fbLink').href = url;
  $('fbLink').textContent = 'Open ' + url;
}
$('fbUse').addEventListener('click', async function () {
  var st = $('status'), c;
  try { c = JSON.parse($('fbText').value); } catch (e) { c = null; }
  if (!c || c.object !== 'card') { st.textContent = 'That is not Scryfall card data. Copy the whole page of text from the link above.'; return; }
  card = c; face = 0; redraw = 0; claudePlan = await loadPlan(card, face); show();
  st.textContent = 'Loaded ' + card.name + ' (' + String(card.set).toUpperCase() + ' #' + card.collector_number + ') from the pasted Scryfall data.';
});
async function make() {
  if (busy) { return; }
  var st = $('status');
  var p = parseInput($('link').value);
  if (!p) { st.textContent = 'That does not look like a Scryfall link or a set and number.'; return; }
  var url = cardUrl(p);
  setBusy(true); st.textContent = 'Asking Scryfall...';
  try {
    card = await getCard(url); face = 0; redraw = 0; claudePlan = await loadPlan(card, face);
    show();
    st.textContent = 'Loaded ' + card.name + ' (' + String(card.set).toUpperCase() + ' #' + card.collector_number + ') from Scryfall.';
  } catch (e) {
    if (e && e.status === 404) { st.textContent = 'Scryfall has no card for set "' + p.set + '" number "' + p.num + '". ' + (e.message || ''); }
    else if (e && e.status === 429) { st.textContent = 'Scryfall says slow down (too many requests). Wait a few seconds and try again.'; }
    else if (e && e.status) { st.textContent = 'Scryfall returned an error (' + e.status + '): ' + e.message; }
    else { showFallback(url); st.textContent = 'The request never reached Scryfall (' + (e && e.message ? e.message : 'blocked') + ').'; }
  } finally {
    setBusy(false);
  }
}
$('make').addEventListener('click', make);
$('link').addEventListener('keydown', function (e) { if (e.key === 'Enter') { make(); } });
$('flip').addEventListener('click', async function () {
  if (!card) { return; }
  face = (face + 1) % card.card_faces.length; redraw = 0; claudePlan = await loadPlan(card, face); show();
});
$('reroll').addEventListener('click', function () { if (card) { claudePlan = null; redraw++; show(); } });
$('bw').addEventListener('change', function () { $('card').classList.toggle('filtered', $('bw').checked); });

/* ---------- Link Claude + Draw with Claude ---------- */
function syncClaude() {
  var linked = !!loadKey().key;
  $('claudeDraw').disabled = !linked || !card || !!drawing;
  $('claudeDraw').title = linked ? '' : 'Link Claude first (below).';
  $('linkState').textContent = linked ? '(linked)' : '(not linked)';
}
MODELS.forEach(function (m) {
  var o = document.createElement('option');
  o.value = m.id; o.textContent = m.label;
  $('model').appendChild(o);
});
$('model').value = loadModel();
$('model').addEventListener('change', function () { saveModel($('model').value); });
(function () {
  var k = loadKey();
  if (k.key) { $('apiKey').value = k.key; $('remember').checked = k.remembered; }
  syncClaude();
})();
$('remember').addEventListener('change', function () { var k = loadKey().key; if (k) { saveKey(k, $('remember').checked); } });
$('linkSave').addEventListener('click', async function () {
  var st = $('status'), btn = $('linkSave');
  var key = $('apiKey').value.trim();
  if (!key) { st.textContent = 'Paste your Anthropic API key first.'; $('apiKey').focus(); return; }
  saveKey(key, $('remember').checked);
  btn.disabled = true; btn.classList.add('busy'); st.textContent = 'Checking your key with Anthropic...';
  try {
    await (await llm()).testKey(key, $('model').value);
    st.textContent = 'Claude is linked. Load a card and press Draw with Claude.';
  } catch (e) {
    forgetKey();
    st.textContent = e.message;
  } finally {
    btn.disabled = false; btn.classList.remove('busy');
    syncClaude();
  }
});
$('linkForget').addEventListener('click', function () {
  forgetKey(); $('apiKey').value = ''; $('remember').checked = false;
  syncClaude();
  $('status').textContent = 'Key removed from this browser.';
});
function setDrawing(ctrl) {
  drawing = ctrl;
  var on = !!ctrl;
  $('claudeDraw').classList.toggle('busy', on);
  $('claudeCancel').hidden = !on;
  $('cArt').classList.toggle('loading', on);
  $('cArt').setAttribute('aria-busy', on ? 'true' : 'false');
  $('progress').classList.toggle('on', on || busy);
  syncClaude();
}
// Claude makes a plan from the library's blocks, draws any new blocks it asked for, then the page renders it.
$('claudeDraw').addEventListener('click', async function () {
  if (!card || drawing) { return; }
  var st = $('status');
  var forCard = card, forFace = face, v = view();
  var ctrl = new AbortController();
  var o = { apiKey: loadKey().key, model: $('model').value, card: forCard, view: v, reprompt: $('reprompt').value.trim(), blocks: blocks, signal: ctrl.signal };
  setDrawing(ctrl);
  st.textContent = 'Planning ' + v.name + '...';
  try {
    var m = await llm();
    var raw = await m.planCard(o);
    var wanted = raw.newBlocks.filter(function (b) { return !lib[b.id]; }).slice(0, 3);
    var created = [], made = 0;
    if (wanted.length) {
      st.textContent = 'Drawing ' + wanted.length + ' new block' + (wanted.length > 1 ? 's' : '') + '...';
      var drawn = await m.drawBlocks(Object.assign({}, o, { requests: wanted }));
      var res = await saveBlocks(drawn.blocks, { source: 'claude', forCard: v.name });
      made = res.saved.length;
      raw.blocks.forEach(function (b) { if (res.ids[b.block]) { b.block = res.ids[b.block]; } });
      created = res.saved.map(function (b) { return b.id; });
      await refreshLibrary();
    }
    raw.created = created;
    var plan = normalizePlan(raw, lib);
    if (!plan) { throw new Error('Claude\'s plan had no blocks the page can draw. Try again.'); }
    await savePlan(planKey(forCard, forFace), plan, o.model);
    if (card === forCard && face === forFace) { claudePlan = plan; show(); }
    var lost = wanted.length - made;
    st.textContent = 'Done: ' + plan.blocks.length + ' blocks' + (made ? ', ' + made + ' new saved to your library' : '') + (lost > 0 ? ' (' + lost + ' new block' + (lost > 1 ? 's' : '') + ' could not be used)' : '') + '.';
  } catch (e) {
    st.textContent = e.cancelled ? 'Stopped. The art was not changed.' : e.message;
  } finally {
    setDrawing(null);
  }
});
$('claudeCancel').addEventListener('click', function () { if (drawing) { drawing.abort(); } });

/* ---------- the plan, read-only, under the card ---------- */
var COLOR_WORD = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green', C: 'gray' };
function showPlan() {
  $('planBox').hidden = !claudePlan;
  if (!claudePlan) { return; }
  $('planAlt').textContent = claudePlan.alt;
  var ul = $('planList');
  ul.textContent = '';
  claudePlan.blocks.forEach(function (b) {
    var li = document.createElement('li');
    var block = lib[b.block];
    li.textContent = COLOR_WORD[b.main] + ' ' + (block ? block.name : b.block) + (claudePlan.created.indexOf(b.block) >= 0 ? ' (new)' : '');
    ul.appendChild(li);
  });
}

/* ---------- the block library panel ---------- */
var SOURCE = { builtin: 'Built-in', claude: 'Claude', import: 'Imported' };
function renderLibrary() {
  var grid = $('libGrid');
  grid.textContent = '';
  blocks.forEach(function (b) {
    var tile = document.createElement('li');
    tile.className = 'tile';
    var art = document.createElement('div');
    art.className = 'tile-art';
    art.innerHTML = renderBlock(b);
    var name = document.createElement('div');
    name.className = 'tile-name';
    name.textContent = b.name;
    var src = document.createElement('div');
    src.className = 'tile-src';
    src.textContent = SOURCE[b.source] || b.source;
    tile.append(art, name, src);
    if (b.source !== 'builtin') {
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'ghost small'; del.textContent = 'Delete';
      del.setAttribute('aria-label', 'Delete ' + b.name);
      del.addEventListener('click', async function () {
        if (!confirm('Delete "' + b.name + '" from your library? Plans that use it will leave it out.')) { return; }
        await deleteBlock(b.id);
        await refreshLibrary();
        if (card) { show(); }
        $('status').textContent = 'Deleted ' + b.name + '.';
      });
      tile.appendChild(del);
    }
    grid.appendChild(tile);
  });
}
$('libBox').addEventListener('toggle', function () { if ($('libBox').open) { renderLibrary(); } });
$('libExport').addEventListener('click', async function () {
  var data = await exportLibrary();
  var url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
  var a = document.createElement('a');
  a.href = url; a.download = 'doodle-library-' + data.exportedAt.slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  $('status').textContent = 'Exported ' + data.blocks.length + ' blocks and ' + data.plans.length + ' plans.';
});
$('libImport').addEventListener('click', function () { $('libFile').click(); });
$('libFile').addEventListener('change', async function () {
  var file = $('libFile').files[0], st = $('status');
  $('libFile').value = '';
  if (!file) { return; }
  try {
    var r = await importLibrary(JSON.parse(await file.text()));
    await refreshLibrary();
    if (card) { claudePlan = await loadPlan(card, face); show(); }
    st.textContent = 'Imported ' + r.blocks + ' blocks and ' + r.plans + ' plans' + (r.skipped ? '; skipped ' + r.skipped + ' (older, duplicate or invalid)' : '') + '.';
  } catch (e) {
    st.textContent = e instanceof SyntaxError ? 'That file is not valid JSON.' : e.message;
  }
});
refreshLibrary().then(function () {
  if (!persistent) { $('libNote').textContent = 'This browser is not saving the library (private window or blocked storage). Export before you close the tab.'; }
});
window.__doodle = { drawArt: drawArt, renderPlan: renderPlan, lib: function () { return lib; } };
