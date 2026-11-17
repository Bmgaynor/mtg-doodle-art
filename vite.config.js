import { defineConfig } from 'vite';

// Built pages may only talk to Scryfall and Anthropic, so a pasted API key cannot be sent anywhere else.
// Build-only: the dev server needs inline styles and a websocket for HMR.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src https://api.scryfall.com https://api.anthropic.com",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

// Relative base so the build works under any GitHub Pages path (/<repo>/ or a custom domain).
export default defineConfig({
  base: './',
  plugins: [{
    name: 'csp',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
  }],
});
