import './style.css';
import { drawArt, renderScene } from './art.js';
import { allScenes, getScene, saveScene, deleteScene, exportLibrary, importLibrary, persistent } from './library.js';
import { parseInput, cardUrl, getCard } from './scryfall.js';
import { appendMana } from './mana.js';
import { MODELS, saveKey, loadKey, forgetKey, saveModel, loadModel } from './keys.js';
var llm = function () { return import('./llm.js'); };

var $ = function (id) { return document.getElementById(id); };
var card = null, face = 0, busy = false, redraw = 0;
var page = null;           // Claude's saved page for the current face ({ scene, ... }), or null to show the built-in scene
var painting = null;       // AbortController while Claude is painting
var story = [];            // every saved page, oldest first

function pageKey(c, f) { return (c.id || c.name) + ':' + f; }
async function refreshStory() {
  story = await allScenes();
  $('libCount').textContent = '(' + story.length + (story.length === 1 ? ' page)' : ' pages)');
  if ($('libBox').open) { renderStory(); }
}
async function loadPage(c, f) { return (await getScene(pageKey(c, f))) || null; }
// The story text the user writes, kept in this browser.
try { $('story').value = localStorage.getItem('story:text') || ''; } catch (e) { /* storage may be unavailable */ }
$('story').addEventListener('input', function () { try { localStorage.setItem('story:text', $('story').value); } catch (e) { /* ignore */ } });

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
  $('progress').classList.toggle('on', on || !!painting);
}
function show() {
  var v = view();
  $('cName').textContent = v.name;
  symbols($('cCost'), v.mana);
  $('cType').textContent = v.type;
  symbols($('cRules'), v.text);
  $('cPt').hidden = v.pt === ''; $('cPt').textContent = v.pt;
  $('cArt').innerHTML = page ? renderScene(page.scene, page.scene.alt || 'Painting for ' + v.name) : drawArt(card, v, redraw, face);
  showChapter();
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
  card = c; face = 0; redraw = 0; page = await loadPage(card, face); show();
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
    card = await getCard(url); face = 0; redraw = 0; page = await loadPage(card, face);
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
  face = (face + 1) % card.card_faces.length; redraw = 0; page = await loadPage(card, face); show();
});
// Repaint shows a fresh built-in scene; Claude's saved page stays in the story.
$('reroll').addEventListener('click', function () { if (card) { page = null; redraw++; show(); } });
$('bw').addEventListener('change', function () { $('card').classList.toggle('filtered', $('bw').checked); });

/* ---------- Link Claude + Paint with Claude ---------- */
function syncClaude() {
  var linked = !!loadKey().key;
  $('claudeDraw').disabled = !linked || !card || !!painting;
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
    st.textContent = 'Claude is linked. Load a card and press Paint with Claude.';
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
function setPainting(ctrl) {
  painting = ctrl;
  var on = !!ctrl;
  $('claudeDraw').classList.toggle('busy', on);
  $('claudeCancel').hidden = !on;
  $('cArt').classList.toggle('loading', on);
  $('cArt').setAttribute('aria-busy', on ? 'true' : 'false');
  $('progress').classList.toggle('on', on || busy);
  syncClaude();
}
// Claude paints the scene and writes the next chapter; the page cleans it, saves it to the story, and shows it.
$('claudeDraw').addEventListener('click', async function () {
  if (!card || painting) { return; }
  var st = $('status');
  var forCard = card, forFace = face, v = view(), key = pageKey(forCard, forFace);
  var earlier = story.filter(function (s) { return s.key !== key && s.scene.chapter; }).slice(-8).map(function (s) { return s.scene.chapter; });
  var ctrl = new AbortController();
  setPainting(ctrl);
  st.textContent = 'Claude is painting ' + v.name + '. A full scene takes a minute or two.';
  try {
    var scene = await (await llm()).paintScene({
      apiKey: loadKey().key, model: $('model').value, card: forCard, view: v, signal: ctrl.signal,
      reprompt: $('reprompt').value.trim(), story: $('story').value.trim(), chapters: earlier
    });
    var rec = await saveScene(key, { name: v.name, set: forCard.set, num: forCard.collector_number }, scene, $('model').value);
    await refreshStory();
    if (card === forCard && face === forFace) { page = rec; show(); }
    st.textContent = 'Painted ' + v.name + ' and added it to your story as page ' + (story.findIndex(function (s) { return s.key === key; }) + 1) + '.';
  } catch (e) {
    st.textContent = e.cancelled ? 'Stopped. The art was not changed.' : (/painting|shapes/.test(e.message) ? 'Claude\'s painting could not be used (' + e.message + '). Try again.' : e.message);
  } finally {
    setPainting(null);
  }
});
$('claudeCancel').addEventListener('click', function () { if (painting) { painting.abort(); } });

/* ---------- this page's chapter, under the card ---------- */
function showChapter() {
  var on = !!(page && page.scene.chapter);
  $('chapterBox').hidden = !on;
  if (!on) { return; }
  var n = story.findIndex(function (s) { return s.key === page.key; });
  $('chapterNum').textContent = n >= 0 ? 'Page ' + (n + 1) : 'Page';
  $('chapterText').textContent = page.scene.chapter;
}

/* ---------- the story panel: every saved page, in order ---------- */
function renderStory() {
  var list = $('libGrid');
  list.textContent = '';
  $('libEmpty').hidden = story.length > 0;
  story.forEach(function (s, i) {
    var tile = document.createElement('li');
    tile.className = 'tile';
    var art = document.createElement('div');
    art.className = 'tile-art';
    art.innerHTML = renderScene(s.scene, s.scene.alt || s.name);
    var name = document.createElement('div');
    name.className = 'tile-name';
    name.textContent = (i + 1) + '. ' + s.name;
    var text = document.createElement('p');
    text.className = 'tile-src';
    text.textContent = s.scene.chapter;
    var del = document.createElement('button');
    del.type = 'button'; del.className = 'ghost small'; del.textContent = 'Remove';
    del.setAttribute('aria-label', 'Remove ' + s.name + ' from the story');
    del.addEventListener('click', async function () {
      if (!confirm('Remove "' + s.name + '" from your story? Its painting will be deleted from this browser.')) { return; }
      await deleteScene(s.key);
      if (page && page.key === s.key) { page = null; }
      await refreshStory();
      if (card) { show(); }
      $('status').textContent = 'Removed ' + s.name + ' from the story.';
    });
    tile.append(art, name, text, del);
    list.appendChild(tile);
  });
}
$('libBox').addEventListener('toggle', function () { if ($('libBox').open) { renderStory(); } });
$('libExport').addEventListener('click', async function () {
  var data = await exportLibrary();
  data.story = $('story').value;
  var url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
  var a = document.createElement('a');
  a.href = url; a.download = 'lantern-deep-story-' + data.exportedAt.slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  $('status').textContent = 'Exported ' + data.scenes.length + ' pages.';
});
$('libImport').addEventListener('click', function () { $('libFile').click(); });
$('libFile').addEventListener('change', async function () {
  var file = $('libFile').files[0], st = $('status');
  $('libFile').value = '';
  if (!file) { return; }
  try {
    var data = JSON.parse(await file.text());
    var r = await importLibrary(data);
    if (typeof data.story === 'string' && !$('story').value.trim()) { $('story').value = data.story.slice(0, 4000); $('story').dispatchEvent(new Event('input')); }
    await refreshStory();
    if (card) { page = await loadPage(card, face); show(); }
    st.textContent = 'Imported ' + r.scenes + ' pages' + (r.skipped ? '; skipped ' + r.skipped + ' (older, duplicate or invalid)' : '') + '.';
  } catch (e) {
    st.textContent = e instanceof SyntaxError ? 'That file is not valid JSON.' : e.message;
  }
});
refreshStory().then(function () {
  if (!persistent) { $('libNote').textContent = 'This browser is not saving your story (private window or blocked storage). Export before you close the tab.'; }
});
window.__doodle = { drawArt: drawArt, renderScene: renderScene, story: function () { return story; } };
