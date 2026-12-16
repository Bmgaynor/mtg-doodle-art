/* ---------- the story: Claude's painted scenes, kept in IndexedDB in the order they were made ----------
   Store: scenes (keyPath key = "<card id>:<face>"), { key, name, set, num, scene: { svg, alt, chapter }, model, at }.
   Version 2 replaced v1's blocks and plans stores. Falls back to memory when IndexedDB is unavailable. */
// The sanitizer (DOMPurify) loads only when scenes are saved or imported.
function cleaner() { return import('./svg.js').then(function (m) { return m.sanitizeScene; }); }

var DB = 'doodle-library', VERSION = 2, FORMAT = 'doodle-card-library';
var mem = {};
var opening = null;
export var persistent = true;

function open() {
  if (!opening) {
    opening = new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB, VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        ['blocks', 'plans'].forEach(function (s) { if (db.objectStoreNames.contains(s)) { db.deleteObjectStore(s); } });
        if (!db.objectStoreNames.contains('scenes')) { db.createObjectStore('scenes', { keyPath: 'key' }); }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    }).catch(function () { persistent = false; return null; });
  }
  return opening;
}
function run(mode, fn) {
  return open().then(function (db) {
    if (!db) { return fn(null); }
    return new Promise(function (resolve, reject) {
      var tx = db.transaction('scenes', mode), out;
      Promise.resolve(fn(tx.objectStore('scenes'))).then(function (v) { out = v; });
      tx.oncomplete = function () { resolve(out); };
      tx.onerror = tx.onabort = function () { reject(tx.error); };
    });
  });
}
function req(r) { return new Promise(function (resolve, reject) { r.onsuccess = function () { resolve(r.result); }; r.onerror = function () { reject(r.error); }; }); }
function putAll(list) {
  return run('readwrite', function (s) { list.forEach(function (v) { if (s) { s.put(v); } else { mem[v.key] = v; } }); return list; });
}

// Every saved page, oldest first: the order of the story.
export function allScenes() {
  return run('readonly', function (s) { return s ? req(s.getAll()) : Object.values(mem); })
    .then(function (list) { return list.sort(function (a, b) { return (a.at || 0) - (b.at || 0); }); });
}
export function getScene(k) { return run('readonly', function (s) { return s ? req(s.get(k)) : mem[k]; }); }
export function deleteScene(k) { return run('readwrite', function (s) { if (s) { s.delete(k); } else { delete mem[k]; } }); }

function record(k, meta, svg, scene, model, at) {
  return {
    key: k, name: String(meta.name || '').slice(0, 120), set: String(meta.set || '').slice(0, 10), num: String(meta.num || '').slice(0, 10),
    scene: { svg: svg, alt: String(scene.alt || '').slice(0, 300), chapter: String(scene.chapter || '').slice(0, 400) },
    model: String(model || '').slice(0, 60), at: at
  };
}
// Cleans and stores Claude's painting. Keeps the page's place in the story when it is repainted.
export function saveScene(k, meta, scene, model) {
  return Promise.all([cleaner(), getScene(k)]).then(function (r) {
    var rec = record(k, meta, r[0](scene.svg), scene, model, r[1] ? r[1].at : Date.now());
    return putAll([rec]).then(function () { return rec; });
  });
}

/* ---------- export / import ---------- */
export function exportLibrary() {
  return allScenes().then(function (scenes) {
    return { format: FORMAT, version: 2, exportedAt: new Date().toISOString(), scenes: scenes };
  });
}
// Merges an exported story. Every painting is re-cleaned; on a key clash the copy saved later wins.
export function importLibrary(data) {
  if (!data || data.format !== FORMAT || data.version !== 2) { return Promise.reject(new Error('That file is not a Lantern Deep story export.')); }
  var skipped = 0;
  return Promise.all([cleaner(), allScenes()]).then(function (r) {
    var sanitizeScene = r[0], have = {}, out = [];
    r[1].forEach(function (s) { have[s.key] = s; });
    (Array.isArray(data.scenes) ? data.scenes : []).forEach(function (s) {
      var at = Number(s && s.at) || 0;
      if (!s || typeof s.key !== 'string' || s.key.length > 200 || !s.scene || (have[s.key] && have[s.key].at >= at)) { skipped++; return; }
      try { out.push(record(s.key, s, sanitizeScene(s.scene.svg), s.scene, s.model, at || Date.now())); } catch (e) { skipped++; }
    });
    return putAll(out).then(function () { return { scenes: out.length, skipped: skipped }; });
  });
}
