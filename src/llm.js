import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { SCENE, GLOW } from './art.js';

/* ---------- Claude art: the user's own key, called straight from the browser ---------- */
// Loaded on demand (dynamic import) so the SDK only downloads for people who link Claude.
// One streamed call per card: Claude paints the whole scene as SVG and writes the story's next chapter.

function client(apiKey) {
  if (!apiKey) { throw new Error('Link Claude first: paste your Anthropic API key.'); }
  return new Anthropic({ apiKey: apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 });
}

var PALETTE = Object.keys(SCENE).map(function (k) { return k + ' ' + SCENE[k]; }).join(', ');
var GLOWS = Object.keys(GLOW).map(function (k) { return k + ' ' + GLOW[k]; }).join(', ');

var SYSTEM = [
  'You paint the art for one Magic: The Gathering proxy card as a single SVG scene. Every card is one page of the same illustrated story.',
  '',
  'The world: Lantern Deep, an endless underground ruin. Gothic stone arches crumble under hanging roots; glowing fungi, bulb plants and drifting spores are the only light besides the wanderer\'s lantern. The mood is melancholic, quiet and creepy-cute: eerie but tender, never gory.',
  'The wanderer appears in every scene, small, usually in the foreground or middle distance: a hooded traveler in a ragged slate-blue cloak, two pale feathery moth antennae poking out of the hood, a dark hollow for a face with two small warm amber eyes, carrying a lantern on a crooked staff that glows #FFD27A. Keep this design the same in every painting. It is your own original character, not any character from an existing game.',
  'The card\'s subject (the creature, spell, place or object the card is about) is what the wanderer meets on this page. Make it the focal point. Invent an original scene from the card\'s name, type and rules text; never recreate or describe the published card art.',
  '',
  'Style: hand-drawn 2D game art. Crisp dark ink linework (stroke #02040A, width 1.5 to 3, round joins) on the mid and near layers; flat painted fills with soft gradients; layered parallax depth (distant arcade or cavern wall in pale misty teal, a mid layer with the subject and ruins, a near layer of dark silhouetted rocks, roots and ferns framing the edges); fog bands between layers; soft bioluminescent glows (radial gradients fading to transparent) around light sources; scattered glowing motes.',
  'Palette: deep midnight blue and teal. Base colors: ' + PALETTE + '. Bioluminescent accent by card color: ' + GLOWS + ' (use the card\'s colors for glows; a colorless card uses C). Saturated color only in the glows.',
  '',
  'SVG rules:',
  '- Return a complete <svg viewBox="0 0 440 380"> that fills the whole box (paint a full background first). The edges may be cropped slightly.',
  '- Allowed elements only: svg, g, defs, path, circle, ellipse, rect, polygon, polyline, line, linearGradient, radialGradient, stop, clipPath, filter, feGaussianBlur, feTurbulence, feDisplacementMap, feColorMatrix, feMerge, feMergeNode, feOffset, feBlend, feComposite.',
  '- Colors as hex only (#RRGGBB). Reference gradients, clip paths and filters with url(#id) using ids defined in the same SVG. No text, images, use, href, style attributes or CSS, scripts or external references.',
  '- Rich but bounded: about 80 to 250 elements, under 60 KB. Do not add grain or a vignette; the page adds them.',
  '',
  'Also write:',
  '- alt: one sentence describing the painting for a screen reader.',
  '- chapter: one or two short sentences, in past tense, telling what happened to the wanderer on this page. Continue the story so far when it is given. Do not quote or paraphrase the card\'s rules text, and never put it in the painting.'
].join('\n');

var SceneSchema = z.object({ alt: z.string(), chapter: z.string(), svg: z.string() });

function brief(o) {
  var card = o.card, v = o.view;
  var cols = (card.colors && card.colors.length ? card.colors : card.color_identity || []).join('') || 'colorless';
  var lines = ['Name: ' + v.name, 'Type line: ' + v.type, 'Colors: ' + cols, 'Rules text: ' + (v.text || '(none)')];
  if (v.flavor) { lines.push('Flavor text: ' + v.flavor); }
  if (v.pt) { lines.push('Power/toughness or loyalty: ' + v.pt); }
  if (o.story) { lines.push('', 'The story so far, as the user tells it:', o.story); }
  if (o.chapters && o.chapters.length) { lines.push('', 'Earlier pages, oldest first:'); o.chapters.forEach(function (c, i) { lines.push((i + 1) + '. ' + c); }); }
  if (o.reprompt) { lines.push('', 'Ideas from the user for this page: ' + o.reprompt); }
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

// { alt, chapter, svg }. Streamed, because a painted scene is a long answer.
export async function paintScene(o) {
  var res;
  try {
    var stream = client(o.apiKey).beta.messages.stream({
      model: o.model,
      max_tokens: 64000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(SceneSchema) },
      system: SYSTEM,
      messages: [{ role: 'user', content: brief(o) }]
    }, { signal: o.signal });
    res = await stream.finalMessage();
  } catch (e) { throw friendly(e); }
  if (res.stop_reason === 'refusal') { throw new Error('Claude declined this one. Try different ideas in the prompt box.'); }
  if (res.stop_reason === 'max_tokens') { throw new Error('The painting ran too long and was cut off. Try again.'); }
  if (!res.parsed_output) { throw new Error('Claude replied in an unexpected format. Try again.'); }
  return res.parsed_output;
}
