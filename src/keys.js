/* ---------- Claude key + model choice, kept in this browser only ---------- */
export var MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (best)' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (cheaper)' }
];
var KEY = 'claude:key', MODEL = 'claude:model';

function store(kind) { try { return window[kind]; } catch (e) { return null; } }
function read(kind, k) { try { var s = store(kind); return s ? s.getItem(k) : null; } catch (e) { return null; } }
function write(kind, k, v) { try { var s = store(kind); if (s) { if (v == null) { s.removeItem(k); } else { s.setItem(k, v); } } } catch (e) { /* storage may be unavailable */ } }

var memKey = null;
// "Remember" keeps the key in localStorage; otherwise it lives only for this tab (sessionStorage + memory).
export function saveKey(key, remember) {
  memKey = key || null;
  write('sessionStorage', KEY, remember ? null : memKey);
  write('localStorage', KEY, remember ? memKey : null);
}
export function loadKey() {
  var local = read('localStorage', KEY);
  memKey = memKey || local || read('sessionStorage', KEY);
  return { key: memKey, remembered: !!local };
}
export function forgetKey() { saveKey(null, false); }
export function saveModel(id) { write('localStorage', MODEL, id); }
export function loadModel() {
  var id = read('localStorage', MODEL);
  return MODELS.some(function (m) { return m.id === id; }) ? id : MODELS[0].id;
}

