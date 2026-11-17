# MTG Doodle Art

Paste a Scryfall card link, get a doodle proxy card with exact rules text.

```sh
npm install
npm run dev      # local dev server
npm run build    # production build to dist/
npm run preview  # serve the build
```

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`
(one-time setup: repo Settings → Pages → Source: "GitHub Actions").

**Claude art (optional):** open "Link Claude", paste your own Anthropic API key, and press
"Draw with Claude". Claude plans the art from a library of building blocks (bodies, hats, wings,
props, scenery), draws any new blocks the card needs, and the page puts the card together. The plan
is shown under the card. Calls go straight from your browser to Anthropic and use your API credits.
The key stays in your browser: it's kept for the session only, unless you tick "Remember on this device".

**Block library:** new blocks are saved in your browser and reused on later cards. Open "Block library"
to see them, delete ones you don't like, or export the library (blocks and saved plans) to a `.json`
file to back it up or share it. Import merges a file into your library.

The look comes from the Doodle Card Library design system (tokens, mana glyphs, motifs).

See CLAUDE.md for the rules and card spec. Example cards are in reference/boards/.

## How to contribute

**Get set up.** `npm ci`, then `npm run dev`. Live Scryfall lookups need a normal browser (they're blocked in
some sandboxes; the paste-JSON panel is the fallback). The Claude features need your own Anthropic API key
from [console.anthropic.com](https://console.anthropic.com); a Claude subscription doesn't include API access.

**Pick something.** Open [issues](https://github.com/Bmgaynor/mtg-doodle-art/issues) are labeled
`enhancement` plus an area (`area:input`, `area:output`, `area:art`). Each one says why, what to build,
which files to touch, and when it's done. Comment on an issue to claim it.

**Workflow.** Branch from `main` (`feature/<short-name>`) and open a pull request that says `Closes #N`.
Every push to `main` deploys the live site, so `main` must always build.

**Hard rules** (the full list and the card spec are in CLAUDE.md):
- Card name, type line and rules text are copied exactly from Scryfall, never paraphrased.
- Art is always an original doodle. Never show, trace or send the real card image anywhere.
- Use the design-system tokens in `src/style.css`; don't hardcode colors.
- Keep heavy code lazy-loaded with `import()` (like `src/llm.js`), so the first load stays small.
- Calling a new website? Add its host to the CSP in `vite.config.js`, or the production build blocks it.
- Treat SVG from Claude or an imported library as untrusted: it goes through `sanitizeBlock()` before it's
  stored or drawn. Plans go through `normalizePlan()`.
- Block ids are stable; saved plans and exported libraries refer to them.

**Check your change.** There's no test suite yet, so:
- `npm run build` passes (and `npm run preview` works, since that build has the CSP turned on).
- Try it in a browser: light and dark mode, a narrow phone width, and reduced motion.
- `src/art.js`, `src/blocks.js` and `src/llm.js` have no DOM dependencies, so you can import them in Node
  to check output (stub `fetch` to test `llm.js` without a key).
- In the browser console, `window.__doodle` exposes `drawArt`, `renderPlan` and the block library.

**Working with Claude Code.** CLAUDE.md is loaded automatically and covers the architecture, rules and card
spec. The [developer handoff](https://claude.ai/artifact/17hxRwCzHf4zVFCHXmXTiV) walks through common
changes, gotchas, and a definition of done.
