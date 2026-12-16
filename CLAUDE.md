# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# MTG Doodle Art (Lantern Deep)

Turns a real Magic card into a proxy card whose art is one painted page of an ongoing story: a dark, hand-drawn underground world where a small hooded wanderer with a lantern meets each card's subject.

## Running
- Vite app, no framework, no tests or linter. `npm run dev` (dev server), `npm run build` (to `dist/`), `npm run preview`.
- Deploy: push to `main` and `.github/workflows/deploy.yml` builds and publishes `dist/` to GitHub Pages. `vite.config.js` uses `base: './'` so the build works under any `/<repo>/` path. Keep asset references relative.
- Live Scryfall calls only work outside Claude's sandbox. In the sandbox, use the paste-JSON fallback panel.
- Debug hook: `window.__doodle.drawArt(card, view, bump, face)` and `window.__doodle.renderScene(scene)` return art SVG strings, and `window.__doodle.story()` is the saved story. `src/art.js` and `src/llm.js` have no DOM dependencies, so they can be imported directly in Node (stub `globalThis.fetch` to test `llm.js` without a key). `src/svg.js` needs jsdom; `src/library.js` needs jsdom plus `fake-indexeddb`.
- Production builds get a CSP `<meta>` from the plugin in `vite.config.js`. It allows network calls only to Scryfall and Anthropic and blocks inline scripts and styles. Add a host there before calling any new origin.

## Design system
The UI follows the **Lantern Deep Card Library** design system (claude.ai artifact https://claude.ai/artifact/KmB8H9EaWe7L23yqrBPgZw, formerly "Doodle Card Library"; read `project/README.md`, `project/tokens.json` and `project/components/*/README.md` with the Artifact tool).
- `src/style.css` defines its tokens as CSS variables with the same names (`--ui-bg`, `--ui-ink`, `--card`, `--surface`, `--ink`, `--edge`, `--stone`, `--accent`, `--glow`, `--focus`, `--link`, `--mana-*`, `--radius-*`, `--border-*`, `--space-*`, `--font-display`, `--font-text`). Use them; don't hardcode colors. One dark theme: the page is the cavern.
- Scene colors live in `src/art.js` (`SCENE`, `GLOW`) and match the library's `scene-*` and `glow-*` tokens.
- `src/assets/mana/*.svg` are the library's ManaSymbol glyphs (W U B R G C T X), copied unchanged: light discs with a dark edge, which read well on the dark card. `src/mana.js` inlines them. Numbers and symbols the library hasn't drawn yet (hybrid, phyrexian, snow...) fall back to a `.sym` disc.
- The library's Scenes assets are renders of `paint()` in `src/art.js`, one per subject.

## Hard rules
- Name, type line and rules/flavor text must be EXACT (copied from Scryfall, never paraphrased).
- Art is a fresh original scene, fairly unrecognizable from the real art. Never show, crop, trace or filter the real card image. Scryfall is used for text only.
- The wanderer is this project's own character (hooded, moth antennae, amber eyes in a dark hood, lantern on a staff). Keep it original: never turn it into a character from an existing game.
- Black & white filter is optional and OFF by default.
- Input is a Scryfall link only (no manual entry fields). Keep a "reprompt" text box for added info, plus the "Your story" box.
- No footer/serial text on the card (e.g. no "T 0014 · FIN · proxy").
- Standard loaders (splash, progress, spinner, skeleton shimmer; respect prefers-reduced-motion).

## Scryfall API
- `GET https://api.scryfall.com/cards/:set/:num[/:lang]`, send an `Accept` header, wait 50-100 ms between calls, cache 24h.
- Provide a User-Agent/app name per Scryfall docs. Credit Scryfall in the footer.
- Works from the user's browser/machine; it was blocked in Claude's sandbox, so test it here.

## How it works
`index.html` holds the markup only. `src/main.js` handles UI state and events, `src/scryfall.js` handles lookup and caching, `src/art.js` paints the built-in scenes and frames Claude's, `src/library.js` keeps the story in IndexedDB, `src/svg.js` the scene sanitizer (lazy-loaded), `src/mana.js` the mana glyphs, `src/keys.js` stores the user's Claude key and model, `src/llm.js` calls Claude (lazy-loaded), and `src/style.css` holds the styles.
Flow: `make()` → `parseInput()` (scryfall.com/card/... URL, or "set num") → `getCard()` → `show()` → `view()` + `drawArt()` (or the saved Claude page).
- `getCard()`: 24h cache in memory plus `localStorage` (key `sf:<url>`), 100 ms throttle. Non-HTTP failures (CORS/network) open the paste-JSON fallback. 404 and 429 get their own messages.
- `view()` flattens multi-face cards. If `card.image_uris` is present (split/adventure/flip), the faces' oracle texts are joined. If it's missing (transform/MDFC), the global `face` index picks a face and the Flip button is shown. P/T falls back to loyalty, then defense.
- `symbols()` turns `{X}` tokens into library glyphs via `appendMana()`.
- Built-in scenes: `scenePlan(card, view, bump, face)` picks a subject with `motifFor()` (type line first, creature subtypes, then colors; same names as before: `spell-*`, `creature-*`, `artifact-*`, `enchantment`, `planeswalker`, `land-*`, `shield`), the glow colors from the card's colors, and creature size from power. `paint(plan)` draws back to front: sky + brush streaks, two arcades (parallax), mist, ceiling, the setting (lands change the floor: water, bog, chasm, mushroom grove, light shaft), the ruined arch, the subject, flora, the wanderer, dark foreground, motes, low mist, grain, vignette. No key needed.
- Determinism: seed = `hash(card.id + ':' + face) + redraw * 7919`. The same card always gives the same scene; "Repaint scene" bumps `redraw`. Every render gets unique gradient/filter ids (`lx<n>-`).
- Card sizing uses container query units (`cqw`) so the 500x700 spec scales with `.frame`.

## Claude art
- The user pastes their own Anthropic key ("Link Claude"). The browser calls `api.anthropic.com` directly with `dangerouslyAllowBrowser: true`; there is no backend. The key lives in `sessionStorage`, or in `localStorage` (`claude:key`) only when "Remember on this device" is checked.
- `src/llm.js` is loaded with a dynamic `import()` so the SDK and zod (~460 KB) only download for people who use Claude. Keep it out of static imports.
- One streamed call per card: `paintScene()` (`beta.messages.stream` + `finalMessage()`, effort `medium`, `max_tokens` 64000, zod schema `{ alt, chapter, svg }`, `fallbacks: 'default'`) sends the card text, flavor, the user's story box, the last 8 chapters and the reprompt box. The system prompt carries the world, the wanderer's fixed design, the style and palette, and the SVG rules. Never send the card image.
- Claude's SVG is untrusted. `sanitizeScene()` (`src/svg.js`, DOMPurify with explicit lowercase allowlists, **not** `USE_PROFILES`) keeps shapes, `defs`, gradients, `clipPath` and a few filter primitives; drops text, images, `use`, `href`, `style`; allows hex colors only; keeps `url(#id)` only for ids in the same drawing and renames ids to `__S__<n>`; checks numbers and transforms; caps stroke width and size (90 KB). `renderScene()` swaps `__S__` for a per-render prefix and adds the house grain and vignette.

## The story (browser database)
- `src/library.js`: IndexedDB `doodle-library` v2 with one store, `scenes` (keyPath `key` = `<card id>:<face>`, `{ key, name, set, num, scene: { svg, alt, chapter }, model, at }`). The v2 upgrade drops v1's `blocks` and `plans`. Without IndexedDB (private windows) it falls back to memory, and the panel says so.
- Pages are ordered by `at` (when first painted); repainting a card keeps its place. The "Your story" box is `localStorage` `story:text`.
- Export format: `{ format: 'doodle-card-library', version: 2, exportedAt, scenes, story }`. Import re-sanitizes every painting and keeps whichever copy is newer (`at`).

## Card spec
- Card 500x700 (5:7), face a `card` → `card-deep` gradient, 6px `edge` border with a 1.5px `stone` inner line, radius 22, padding 18.
- Boxes: title bar (name + cost), art, type line, rules box, optional P/T (right-aligned). `surface` fill, 2px `stone` border inside a 2px `edge` ring, radius 8-10.
- Fonts: IM Fell English SC (name, type line, P/T, headings), Alegreya (rules and page text). Rules text 23px at 500px width.
- Mana: the library glyphs on light discs; generic numbers on a `mana-c` disc.
- Art: SVG viewBox 440x380, `xMidYMid slice`. Ink `#02040A` linework 1.5-3px on mid and near layers, painted fills and gradients, glows only in the card's color (`GLOW`), the lantern `#FFD27A`.

## Known gaps between code and spec
- Flavor text isn't rendered on the card (only `oracle_text` is shown; flavor text is only sent to Claude).
- Hybrid/phyrexian/snow/energy symbols aren't in the library yet; they render as a flat disc with the symbol's letters.
- No User-Agent is sent; browsers forbid setting it from `fetch`, so the app name has to come some other way.

## Files
- `index.html` + `src/`: the app (Scryfall text fetch, painted scenes via seeded RNG, optional Claude paintings saved as a story, repaint, flip face, B&W filter, paste-JSON fallback).
- `reference/boards/`: hand-drawn example cards (Quicken, Geist, Borne, Abandon Attachments) and the original design-canvas files. These are the earlier doodle style, kept for history. `.dc.html` boards need Claude's design-canvas runtime (`support.js`, not included); read them as markup/spec, not to run. `Template.dc.html` was the doodle-era card layout; the current spec is below and in the design system.

## Ideas for next steps
- Hybrid/multi-color pip support and split frames.
- Per-card hand-tuned art overrides.
- Show the story as a book (pages in order, chapters as captions) and export it as a PDF.
- Export card as PNG.
