/* ---------- the block library: built-ins in code, everything else in IndexedDB ----------
   Stores: blocks (keyPath id) and plans (keyPath key = "<card id>:<face>"). Falls back to memory when
   IndexedDB is unavailable (private windows, blocked storage), so generating still works. */
import { BUILTINS } from './blocks.js';
import { blockMap, normalizePlan } from './art.js';
// The sanitizer (DOMPurify) loads only when blocks are saved or imported.
function cleaner() { return import('./svg.js').then(function (m) { return m.sanitizeBlock; }); }

var DB = 'doodle-library', VERSION = 1, FORMAT = 'doodle-card-library';
var mem = { blocks: {}, plans: {} };
var opening = null;
export var persistent = true;

function open() {
  if (!opening) {
    opening = new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB, VERSION);
      req.onupgradeneeded = function () {
        req.result.createObjectStore('blocks', { keyPath: 'id' });
        req.result.createObjectStore('plans', { keyPath: 'key' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    }).catch(function () { persistent = false; return null; });
  }
  return opening;
}
function run(store, mode, fn) {
  return open().then(function (db) {
    if (!db) { return fn(null); }
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(store, mode), out;
      Promise.resolve(fn(tx.objectStore(store))).then(function (v) { out = v; });
      tx.oncomplete = function () { resolve(out); };
      tx.onerror = tx.onabort = function () { reject(tx.error); };
    });
  });
}
function req(r) { return new Promise(function (resolve, reject) { r.onsuccess = function () { resolve(r.result); }; r.onerror = function () { reject(r.error); }; }); }
function getAll(store) { return run(store, 'readonly', function (s) { return s ? req(s.getAll()) : Object.values(mem[store]); }); }
function putAll(store, list) {
  return run(store, 'readwrite', function (s) {
    list.forEach(function (v) { if (s) { s.put(v); } else { mem[store][v.id || v.key] = v; } });
    return list;
  });
}

export function userBlocks() {
  return getAll('blocks').then(function (list) { return list.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }); });
}
// Built-ins first, then the user's blocks, newest first.
export function allBlocks() { return userBlocks().then(function (list) { return BUILTINS.concat(list); }); }

export function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'block'; }
function freeId(id, taken) { var base = id, n = 2; while (taken[id]) { id = base + '-' + (n++); } taken[id] = true; return id; }

// Cleans and stores new blocks. Returns { saved, ids } where ids maps each requested id to its stored id
// (a clash with a built-in or an existing block gets a numeric suffix).
export function saveBlocks(list, meta) {
  return Promise.all([allBlocks(), cleaner()]).then(function (r) {
    var existing = r[0], sanitizeBlock = r[1];
    var taken = blockMap(existing), saved = [], ids = {};
    list.forEach(function (b) {
      try {
        var clean = sanitizeBlock(b.svg, b.anchor);
        var id = freeId(slug(b.id || b.name), taken);
        ids[b.id] = id;
        saved.push({
          id: id, name: String(b.name || id).slice(0, 60), tags: (Array.isArray(b.tags) ? b.tags : []).map(String).slice(0, 8),
          svg: clean.svg, anchor: clean.anchor, size: [200, 200], source: (meta && meta.source) || 'claude',
          createdAt: Date.now(), forCard: meta && meta.forCard ? String(meta.forCard).slice(0, 120) : undefined
        });
      } catch (e) { /* a block that cannot be cleaned is dropped */ }
    });
    return putAll('blocks', saved).then(function () { return { saved: saved, ids: ids }; });
  });
}
export function deleteBlock(id) {
  return run('blocks', 'readwrite', function (s) { if (s) { s.delete(id); } else { delete mem.blocks[id]; } });
}
export function getPlan(k) {
  return run('plans', 'readonly', function (s) { return s ? req(s.get(k)) : mem.plans[k]; });
}
export function savePlan(k, plan, model) { return putAll('plans', [{ key: k, plan: plan, model: model || '', at: Date.now() }]); }

/* ---------- export / import ---------- */
export function exportLibrary() {
  return Promise.all([userBlocks(), getAll('plans')]).then(function (r) {
    return { format: FORMAT, version: 1, exportedAt: new Date().toISOString(), blocks: r[0], plans: r[1] };
  });
}
// Merges an exported library. Every block is re-cleaned and every plan re-validated; on an id clash
// the newer createdAt (blocks) or at (plans) wins.
export function importLibrary(data) {
  if (!data || data.format !== FORMAT || data.version !== 1) { return Promise.reject(new Error('That file is not a Doodle Card Library export.')); }
  var skipped = 0;
  return Promise.all([userBlocks(), cleaner()]).then(function (r0) {
    var mine = r0[0], sanitizeBlock = r0[1];
    var have = blockMap(mine), builtin = blockMap(BUILTINS), blocks = [];
    (Array.isArray(data.blocks) ? data.blocks : []).forEach(function (b) {
      var id = b && slug(b.id);
      if (!id || builtin[id] || (have[id] && (have[id].createdAt || 0) >= (Number(b.createdAt) || 0))) { skipped++; return; }
      try {
        var clean = sanitizeBlock(b.svg, b.anchor);
        var size = Array.isArray(b.size) && b.size.length === 2 ? b.size.map(function (v) { return Math.min(500, Math.max(1, Number(v) || 200)); }) : [200, 200];
        blocks.push({ id: id, name: String(b.name || id).slice(0, 60), tags: (Array.isArray(b.tags) ? b.tags : []).map(String).slice(0, 8),
          svg: clean.svg, anchor: clean.anchor, size: size, source: 'import', createdAt: Number(b.createdAt) || Date.now() });
      } catch (e) { skipped++; }
    });
    return putAll('blocks', blocks).then(function () { return Promise.all([allBlocks(), getAll('plans')]); }).then(function (r) {
      var lib = blockMap(r[0]), current = {}, plans = [];
      r[1].forEach(function (p) { current[p.key] = p; });
      (Array.isArray(data.plans) ? data.plans : []).forEach(function (p) {
        var plan = p && typeof p.key === 'string' && p.key.length <= 200 && normalizePlan(p.plan, lib);
        if (!plan || (current[p.key] && current[p.key].at >= (Number(p.at) || 0))) { skipped++; return; }
        plans.push({ key: p.key, plan: plan, model: String(p.model || '').slice(0, 60), at: Number(p.at) || Date.now() });
      });
      return putAll('plans', plans).then(function () { return { blocks: blocks.length, plans: plans.length, skipped: skipped }; });
    });
  });
}
