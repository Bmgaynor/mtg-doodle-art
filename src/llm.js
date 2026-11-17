import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { COLOR_KEYS, GROUND_KEYS } from './art.js';

/* ---------- Claude art: the user's own key, called straight from the browser ---------- */
// Loaded on demand (dynamic import) so the SDK only downloads for people who link Claude.
// Two small calls: planCard() lays out blocks, drawBlocks() draws any the library is missing.

function client(apiKey) {
  if (!apiKey) { throw new Error('Link Claude first: paste your Anthropic API key.'); }
  return new Anthropic({ apiKey: apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 });
}

var MAX_CATALOG = 150;
function catalog(blocks) {
  return blocks.slice(0, MAX_CATALOG).map(function (b) {
    return '- ' + b.id + ': ' + b.name + ' (' + b.tags.join(', ') + '; about ' + Math.round(b.size[0]) + 'x' + Math.round(b.size[1]) + ')';
  }).join('\n');
}
var PLAN_SYSTEM = [
  'You plan doodle art for a Magic: The Gathering proxy card by placing building blocks in a 440x380 art box (x to the right, y down, center 220,190).',
  'Each block is placed by its center at x,y; scale 1 is the natural size shown in the catalog. rotate is in degrees; flip mirrors it.',
  'List blocks back to front. 3 to 12 blocks. main and accent color each block: W white, U blue, B black, R red, G green, C colorless. ground is the background (multi for two or more colors).',
  'Reuse catalog blocks. If the card really needs something missing, add up to 3 newBlocks (kebab-case id, short name, one-line description of a simple drawing) and use those ids in blocks; a new block is about 200x200 at scale 1.',
  'Invent an original scene from the card name, type and rules text; never recreate the published card art. Follow the user\'s ideas when given.',
  'alt: one short sentence describing the finished doodle.'
].join('\n');
var DRAW_SYSTEM = [
  'You draw building blocks for doodle Magic: The Gathering proxy cards, one SVG per block.',
  '- <svg viewBox="0 0 200 200">, the subject centered on 100,100 and filling most of the box.',
  '- Thick ink outlines are applied for you (stroke #1F2430, width 5, round). Flat fills only.',
  '- Fills: MAIN and ACCENT (replaced with the card\'s colors), #FFFFFF, #1F2430 or #F7E04A. fill="none" for lines.',
  '- Elements: g, path, circle, ellipse, rect, polygon, polyline, line. No text, gradients, filters, images or styles.',
  '- Chunky, friendly, simple: 4 to 30 shapes, like a confident marker doodle. Original drawings only.'
].join('\n');

var PlanSchema = z.object({
  alt: z.string(),
  ground: z.enum(GROUND_KEYS),
  blocks: z.array(z.object({
    block: z.string(), x: z.number(), y: z.number(), scale: z.number(), rotate: z.number(), flip: z.boolean(),
    main: z.enum(COLOR_KEYS), accent: z.enum(COLOR_KEYS)
  })),
  newBlocks: z.array(z.object({ id: z.string(), name: z.string(), description: z.string() }))
});
var BlocksSchema = z.object({
  blocks: z.array(z.object({ id: z.string(), name: z.string(), tags: z.array(z.string()), svg: z.string() }))
});

function cardBrief(card, v, reprompt) {
  var cols = (card.colors && card.colors.length ? card.colors : card.color_identity || []).join('') || 'colorless';
  var lines = ['Name: ' + v.name, 'Type line: ' + v.type, 'Colors: ' + cols, 'Rules text: ' + (v.text || '(none)')];
  if (reprompt) { lines.push('', 'Ideas from the user: ' + reprompt); }
  return lines.join('\n');
}

// Map SDK errors to something a person can act on.
function friendly(e) {
  if (e instanceof Anthropic.APIUserAbortError) { var a = new Error('Cancelled.'); a.cancelled = true; return a; }
  if (e instanceof Anthropic.AuthenticationError) { return new Error('Anthropic rejected that API key. Check it and link it again.'); }
  if (e instanceof Anthropic.PermissionDeniedError) { return new Error('That key is not allowed to use this model.'); }
  if (e instanceof Anthropic.RateLimitError) { return new Error('Anthropic says slow down (rate limit). Wait a moment and try again.'); }
  if (e instanceof Anthropic.APIConnectionError) { return new Error('Could not reach Anthropic. Check your connection.'); }
  if (e instanceof Anthropic.APIError) { return new Error('Anthropic returned an error (' + (e.status || '?') + '): ' + e.message); }
  return e instanceof Error ? e : new Error(String(e));
}

export async function testKey(apiKey, model, signal) {
  try { await client(apiKey).models.retrieve(model, { signal: signal }); }
  catch (e) { throw friendly(e); }
}

function ask(o, system, schema, effort, content) {
  return client(o.apiKey).beta.messages.parse({
    model: o.model,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: effort, format: betaZodOutputFormat(schema) },
    system: system,
    messages: [{ role: 'user', content: content }]
  }, { signal: o.signal }).then(function (res) {
    if (res.stop_reason === 'refusal') { throw new Error('Claude declined this one. Try different ideas in the prompt box.'); }
    if (!res.parsed_output) { throw new Error('Claude replied in an unexpected format. Try again.'); }
    return res.parsed_output;
  }, function (e) { throw friendly(e); });
}

// Step 1: { alt, ground, blocks: [...], newBlocks: [{ id, name, description }] }.
export function planCard(o) {
  return ask(o, PLAN_SYSTEM + '\n\nCatalog:\n' + catalog(o.blocks), PlanSchema, 'low', cardBrief(o.card, o.view, o.reprompt));
}

// Step 2: { blocks: [{ id, name, tags, svg }] } for the requested new blocks.
export function drawBlocks(o) {
  var list = o.requests.map(function (b) { return '- ' + b.id + ' (' + b.name + '): ' + b.description; }).join('\n');
  return ask(o, DRAW_SYSTEM, BlocksSchema, 'medium', 'Card: ' + o.view.name + ' (' + o.view.type + ')\n\nDraw these blocks:\n' + list);
}
