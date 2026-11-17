/* ---------- ManaSymbol: glyph files from the Doodle Card Library, copied unchanged ---------- */
import w from './assets/mana/mana-w.svg?raw';
import u from './assets/mana/mana-u.svg?raw';
import b from './assets/mana/mana-b.svg?raw';
import r from './assets/mana/mana-r.svg?raw';
import g from './assets/mana/mana-g.svg?raw';
import c from './assets/mana/mana-c.svg?raw';
import t from './assets/mana/mana-t.svg?raw';
import x from './assets/mana/mana-x.svg?raw';

var GLYPHS = { W: w, U: u, B: b, R: r, G: g, C: c, T: t, X: x };
var NAMES = { W: 'White mana', U: 'Blue mana', B: 'Black mana', R: 'Red mana', G: 'Green mana', C: 'Colorless mana', T: 'Tap', X: 'X mana' };
// Symbols the library has not drawn yet (hybrid, phyrexian, snow, energy...) fall back to a disc in the first color.
var DISC = { W: 'var(--mana-w)', U: 'var(--mana-u)', B: 'var(--mana-b)', R: 'var(--mana-r)', G: 'var(--mana-g)' };

// Appends the symbol for a Scryfall token like "U", "2" or "W/U" to el.
export function appendMana(el, sym) {
  var key = sym.toUpperCase();
  if (GLYPHS[key]) {
    el.insertAdjacentHTML('beforeend', GLYPHS[key].replace('<svg ', '<svg class="mana" ').replace(/aria-label="[^"]*"/, 'aria-label="' + NAMES[key] + '"'));
    return;
  }
  var s = document.createElement('span');
  s.className = 'sym';
  s.textContent = sym;
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', /^\d+$/.test(sym) ? sym + ' generic mana' : sym + ' mana');
  if (DISC[key.charAt(0)]) { s.style.background = DISC[key.charAt(0)]; }
  el.appendChild(s);
}
