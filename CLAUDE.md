# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# MTG Doodle Art

Turns a real Magic card into a flat, thick-outlined "doodle proxy" card.

## Running
- Vite app, no framework, no tests or linter. `npm run dev` (dev server), `npm run build` (to `dist/`), `npm run preview`.
- Deploy: push to `main` and `.github/workflows/deploy.yml` builds and publishes `dist/` to GitHub Pages. `vite.config.js` uses `base: './'` so the build works under any `/<repo>/` path. Keep asset references relative.
- Live Scryfall calls only work outside Claude's sandbox. In the sandbox, use the paste-JSON fallback panel.
- Debug hook: `window.__doodle.drawArt(card, view, bump, face)` and `window.__doodle.renderPlan(plan, lib)` return art SVG strings, and `window.__doodle.lib()` is the current block map. `src/art.js`, `src/blocks.js` and `src/llm.js` have no DOM dependencies, so they can be imported directly in Node (stub `globalThis.fetch` to test `llm.js` without a key). `src/svg.js` needs jsdom; `src/library.js` needs jsdom plus `fake-indexeddb`.
- Production builds get a CSP `<meta>` from the plugin in `vite.config.js`. It allows network calls only to Scryfall and Anthropic and blocks inline scripts and styles. Add a host there before calling any new origin.

## Design system
The UI follows the **Doodle Card Library** design system (claude.ai artifact https://claude.ai/artifact/KmB8H9EaWe7L23yqrBPgZw; read `project/README.md`, `project/tokens.json` and `project/components/*/README.md` with the Artifact tool).
- `src/style.css` defines its tokens as CSS variables with the same names (`--ui-bg`, `--ink`, `--card`, `--surface`, `--accent`, `--focus`, `--link`, `--mana-*`, `--radius-*`, `--border-*`, `--space-*`, `--font-display`, `--font-hand`). Use them; don't hardcode colors. Card colors never change with the theme.
- `src/assets/mana/*.svg` are the library's ManaSymbol glyphs (W U B R G C T X), copied unchanged. `src/mana.js` inlines them. Numbers and symbols the library hasn't drawn yet (hybrid, phyrexian, snow...) fall back to a `.sym` disc.
- The library's Motifs are renders of the recipes in `src/art.js` (`MOTIFS`, same names as the library's assets). `creature` and `land-hills` are fallbacks that aren't in the library yet.

## Hard rules
- Name, type line and rules/flavor text must be EXACT (copied from Scryfall, never paraphrased).
- Art is a fresh original doodle, fairly unrecognizable from the real art. Never show, crop, trace or filter the real card image. Scryfall is used for text only.
- Black & white filter is optional and OFF by default.
- Input is a Scryfall link only (no manual entry fields). Keep a "reprompt" text box for added info.
- No footer/serial text on the card (e.g. no "T 0014 · FIN · proxy").
- Standard loaders (splash, progress, spinner, skeleton shimmer; respect prefers-reduced-motion).

## Scryfall API
- `GET https://api.scryfall.com/cards/:set/:num[/:lang]`, send an `Accept` header, wait 50-100 ms between calls, cache 24h.
- Provide a User-Agent/app name per Scryfall docs. Credit Scryfall in the footer.
- Works from the user's browser/machine; it was blocked in Claude's sandbox, so test it here.

## How it works
`index.html` holds the markup only. `src/main.js` handles UI state and events, `src/scryfall.js` handles lookup and caching, `src/blocks.js` holds the built-in building blocks, `src/art.js` the recipes and plan renderer, `src/library.js` the IndexedDB block library, `src/svg.js` the block sanitizer (lazy-loaded), `src/mana.js` the mana glyphs, `src/keys.js` stores the user's Claude key and model, `src/llm.js` calls Claude (lazy-loaded), and `src/style.css` holds the styles.
Flow: `make()` → `parseInput()` (scryfall.com/card/... URL, or "set num") → `getCard()` → `show()` → `view()` + `drawArt()`.
- `getCard()`: 24h cache in memory plus `localStorage` (key `sf:<url>`), 100 ms throttle. Non-HTTP failures (CORS/network) open the paste-JSON fallback. 404 and 429 get their own messages.
- `view()` flattens multi-face cards. If `card.image_uris` is present (split/adventure/flip), the faces' oracle texts are joined. If it's missing (transform/MDFC), the global `face` index picks a face and the Flip button is shown. P/T falls back to loyalty, then defense.
- `symbols()` turns `{X}` tokens into library glyphs via `appendMana()`.
- Art is a **plan** of **blocks**: `{ ground, alt, seed, blocks: [{ block, x, y, scale, rotate, flip, main, accent }], created }`, drawn back to front by `renderPlan(plan, lib)`, the only drawing code.
- A block is `{ id, name, tags, svg, anchor, size, source }`. `svg` is a fragment of basic shapes whose fills are palette colors or the placeholders `MAIN` / `ACCENT` (the plan's color's doodle fill and its lighter accent). It's placed by its `anchor` at `x,y`. Built-in blocks (`src/blocks.js`) are drawn in art-box coordinates where the motifs put them, so a recipe that places them at their anchors reproduces the motif. **Block ids are stable**: saved plans and exported libraries refer to them.
- Procedural art: `motifFor()` applies the library's "Choosing a motif" rules (type line first, creature subtypes pick one creature motif, then colors), and `planFor()` runs that motif's recipe with a seeded RNG. `drawArt()` = `renderPlan(planFor(...))`. No key needed.
- `normalizePlan(plan, lib)` validates every untrusted plan (Claude, the database, imports): known blocks only, clamped numbers, enum colors, at most 24 blocks.
- Determinism: procedural seed = `hash(card.id + ':' + face) + redraw * 7919`. The same card always gives the same doodle; "Redraw doodle" bumps `redraw`. Each render gets a unique wobble filter id.
- Card sizing uses container query units (`cqw`) so the 500x700 spec scales with `.frame`.

## Claude art
- The user pastes their own Anthropic key ("Link Claude"). The browser calls `api.anthropic.com` directly with `dangerouslyAllowBrowser: true`; there is no backend. The key lives in `sessionStorage`, or in `localStorage` (`claude:key`) only when "Remember on this device" is checked.
- `src/llm.js` is loaded with a dynamic `import()` so the SDK and zod (~460 KB) only download for people who use Claude. Keep it out of static imports.
- Two small calls per card. `planCard()` (effort `low`) sends the card text, the reprompt box and the **block catalog** (id, name, tags, size; built-ins first, max 150), and gets back `{ alt, ground, blocks, newBlocks }`. If `newBlocks` names blocks the library lacks (max 3), `drawBlocks()` (effort `medium`) draws each as an SVG in a 200x200 box. Both use `beta.messages.parse` with zod schemas and server-side refusal fallback (`fallbacks: 'default'`). Never send the card image.
- Claude-drawn blocks are untrusted. `sanitizeBlock()` (`src/svg.js`, DOMPurify with explicit allowlists, **not** `USE_PROFILES`, which overrides them) keeps only `svg g path circle ellipse rect polygon polyline line` and geometry/paint attributes. It drops text nodes, maps fills outside the palette to `MAIN`, drops off-palette strokes, caps stroke width, allows only translate/rotate/scale transforms, and caps size at 12 KB. Imported blocks go through it too.

## Block library (browser database)
- `src/library.js`: IndexedDB `doodle-library` v1 with stores `blocks` (keyPath `id`) and `plans` (keyPath `key` = `<card id>:<face>`, `{ plan, model, at }`). Built-ins stay in code and are never stored. Without IndexedDB (private windows) it falls back to memory, and the panel says so.
- `saveBlocks()` gives a clashing id a suffix (`teapot-2`) and returns the id mapping so the plan can be rewritten. Deleting a block leaves plans intact; `renderPlan`/`normalizePlan` skip the missing block.
- Export format: `{ format: 'doodle-card-library', version: 1, exportedAt, blocks, plans }`. Import re-sanitizes blocks, re-validates plans, skips built-in ids, and keeps whichever copy is newer (`createdAt` for blocks, `at` for plans).

## Card spec
- Board 700x900 (bg #F3EFE6); card 500x700, bg #FFFDF6, 6px ink border (#1F2430), radius 26, padding 18.
- Boxes: title bar (name + cost), art, type line, rules box, optional P/T (right-aligned). 4px borders, radius 12-14, white fill.
- Fonts: Caveat Brush (name, P/T), Patrick Hand (everything else). Rules text 24px, italic flavor under a 2px divider, attribution on its own line.
- Mana discs: colorless {1} #E0DCD0; blue #9CCFEA with white drop; hybrid = split disc (blue #9CCFEA / red #F0A58A).
- Art: SVG viewBox 440x380, ink stroke 5, round caps, flat fills, wobble filter (feTurbulence + feDisplacementMap) with a unique filter id and seed per card.

## Known gaps between code and spec
- Flavor text and the divider aren't rendered on the card (only `oracle_text` is shown; flavor text is only sent to Claude).
- Hybrid/phyrexian/snow/energy symbols aren't in the library yet; they render as a flat disc with the symbol's letters.
- No User-Agent is sent; browsers forbid setting it from `fetch`, so the app name has to come some other way.

## Files
- `index.html` + `src/`: the app (Scryfall text fetch, template doodle art via seeded RNG, optional Claude template picks, redraw, flip face, B&W filter, paste-JSON fallback).
- `reference/boards/`: hand-drawn example cards (Quicken, Geist, Borne, Abandon Attachments) and the original design-canvas files. `.dc.html` boards need Claude's design-canvas runtime (`support.js`, not included); read them as markup/spec, not to run. `Template.dc.html` is the canonical card layout with exact pixel values.

## Ideas for next steps
- Hybrid/multi-color pip support and split frames.
- Per-card hand-tuned art overrides.
- Export card as PNG.
