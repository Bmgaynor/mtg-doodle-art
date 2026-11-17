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
