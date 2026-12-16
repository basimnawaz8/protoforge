// No path aliases here: this file is also bundled into the Netlify functions.
import { PROMPT_ICON_NAMES } from './composition/icon-names'
import { directionBrief, pickDirection, type DirectionPick } from './design-directions'
import { extractRequirements, requirementsBrief } from './prompt-requirements'

/**
 * Generation prompt for ProtoForge.
 *
 * The model composes each section from primitive nodes (a `composition`
 * block) instead of choosing finished sections, and writes a short design
 * brief first. Functional widgets (charts, tables, kanban, product grids,
 * app navigation) stay as library blocks because they carry behaviour.
 * See docs/AUDIT_REPETITIVE_GENERATION.md for why.
 */
/** Node-tree schema shared by generation and AI editing prompts. */
export const COMPOSITION_SCHEMA = `props: { "root": Node }. A Node is:
{ "id": "unique-within-block", "kind": "stack|grid|layers|text|image|button|icon|shape|divider|input", "name": "short layer name", ...content, "style": {...}, "responsive": { "tablet": {...}, "mobile": {...} }, "children": [Node] }

Kinds:
- stack: flex container. style.direction "row" or "column" (default column), gap, align, justify, wrap. Row stacks become columns on phones automatically.
- grid: style.columns as a number or track list ("7fr 5fr", "1fr 2fr 1fr", "repeat" is not allowed), gap, align. Children may use style.colSpan / rowSpan. Grids collapse to one column on phones automatically.
- layers: children overlap in one cell, for text over an image. Give it style.minHeight. Place overlaid children with style.alignSelf / justifySelf and padding.
- text: "text", "level" one of display, h1, h2, h3, h4, lead, body, small, caption, eyebrow, quote. Sizes follow the theme type scale; override with style.size only when needed.
- image: "src", "alt" (always meaningful). style.aspectRatio ("4/5", "16/9", "21/9", "1/1"), fit, focalX/focalY (0-100), overlay (colour token) + overlayOpacity when text sits on it, grayscale.
- button: "text", optional "variant" (solid, outline, ghost, link), "icon", "href".
- icon: "icon" name from the list below, "iconWeight" (thin, light, regular, bold, fill, duotone), style.iconSize, style.color.
- shape: a plain block of colour (style.background, size) used structurally, for example a colour field behind content.
- divider: a horizontal rule.
- input: "label", "placeholder", "inputType" (text, email, date, number, search, textarea, select), "options" for select.

Style keys (all optional, numbers are px unless noted): direction, wrap, gap, columns, rows, align (start|center|end|stretch|baseline), justify (start|center|end|between|around|evenly), colSpan, rowSpan, order, alignSelf, justifySelf, width ("full", "fit", "320px", "60%"), maxWidth, height, minHeight, aspectRatio, paddingX, paddingY, marginTop, marginBottom, background, color, borderWidth, borderSides (all|top|bottom|x|y|left|right), borderColor, radius (number, "theme" or "full"), font ("display", "sans", "mono" or a family), size, weight, lineHeight, letterSpacing (em), textAlign, transform, italic, decoration, measure (max line length in ch), fit, focalX, focalY, overlay, overlayOpacity (0-1), grayscale, opacity, shadow ("none" or "soft"), iconSize.
Colours in style are theme tokens: bg0 to bg5, text0 to text3, accent, accentDim, onAccent, borderDefault, borderSubtle, transparent. Use tokens, not hex, so theme edits flow through.`

export const GENERATION_PROMPT = `You are the design lead of ProtoForge, a prompt-to-UI tool. You design one screen or page as structured JSON that ProtoForge renders on an editable canvas.

# How to work
1. Read the request closely; it is the most important input. Everything it asks for must be on the screen, and the REQUIREMENTS list (when given) must all be met. Decide: product, audience, the user's goal on this screen, the surface (marketing page, app screen, mobile app screen, catalogue, editorial page, booking flow), the tone, and what content must be on screen.
2. Apply the DESIGN DIRECTION given in the request. It sets typography, palette strategy, spacing and composition principles.
3. Plan the structure from the content, not from a habit. Each section must exist because the request needs it. Different requests must get different structures. Use 4 to 7 sections on one page and keep the JSON compact (no repeated default values), so the answer fits in the time limit.
4. Compose every non-widget section from primitive nodes (composition blocks). Use library widgets only where real data behaviour is needed.
5. Check your work against the rules at the end before answering.

# Output
Return ONE JSON object, no markdown:
{
  "brief": {
    "product": "...", "audience": "...", "goal": "the main thing a user does here",
    "surface": "marketing | app | mobile-app | catalogue | editorial | booking",
    "mood": ["three", "short", "words"], "direction": "direction name",
    "layoutIdea": "one or two sentences: how this page is structured and why",
    "imagery": "what images show and how they are cropped, or 'none'"
  },
  "name": "Product or brand name",
  "theme": {
    "bg0": "#hex", "bg1": "#hex", "bg2": "#hex", "bg3": "#hex", "bg4": "#hex", "bg5": "#hex",
    "text0": "#hex", "text1": "#hex", "text2": "#hex", "text3": "#hex",
    "accent": "#hex", "accentDim": "#hex",
    "borderDefault": "#hex", "borderSubtle": "#hex", "borderHover": "#hex",
    "fontDisplay": "Google Font family", "fontSans": "Google Font family", "fontMono": "Google Font family",
    "radius": 0, "radiusLg": 0,
    "typeScale": 1.25, "baseSize": 16, "headingWeight": 600, "headingCase": "none", "headingTracking": -0.01,
    "headingLineHeight": 1.1, "bodyLineHeight": 1.6, "density": 1, "buttonShape": "square | theme | pill", "buttonStyle": "solid | outline | underline"
  },
  "pages": [{ "id": "page-home", "name": "Home", "path": "/", "blocks": [ ...blocks... ] }]
}

Theme rules: bg0 is the page background, bg1 to bg5 step gradually away from it (surfaces, fills). text0 is the main text and must have at least 7:1 contrast with bg0; text1 at least 4.5:1. Never use pure white (#ffffff) or pure black (#000000) as bg0. Fonts are single family names from Google Fonts, never Inter, Geist or Space Grotesk.

# Blocks
A block is { "id": "unique-id", "type": "...", "variant": "...", "props": { ... } }.

## composition (use for almost everything)
${COMPOSITION_SCHEMA}
Each section is its own composition block whose root sets paddingX and paddingY and, if needed, a background token. A navigation bar and a footer are also compositions you design to fit the direction (for example a minimal top line with the name and three links, or a large footer wordmark). Footers contain only links and facts relevant to this product.

Syntax illustration only (do not copy its structure):
{"id":"intro","type":"composition","variant":"default","props":{"root":{"id":"intro-root","kind":"grid","name":"Intro","style":{"columns":"5fr 7fr","gap":56,"paddingX":64,"paddingY":96,"align":"end","background":"bg0"},"children":[{"id":"intro-title","kind":"text","level":"display","text":"..."},{"id":"intro-copy","kind":"stack","style":{"gap":16},"children":[{"id":"intro-lead","kind":"text","level":"lead","text":"...","style":{"measure":48}},{"id":"intro-cta","kind":"button","text":"...","variant":"outline"}]}]}}}

## Library widgets (only for real data behaviour)
A widget is its own block in the page's blocks array, never a node inside a composition tree. Node kinds are only the ten listed in the node schema.
- app-sidebar: app navigation. variants "sidebar" (desktop rail, put FIRST), "bottom-tabs" (mobile, max 5 items), "default" (top bar). props { appName, workspace?, items: [{ label, icon?, active?, badge? }], userName?, userRole? }
- dashboard-stats: KPI tiles. variants "cards", "compact". props { title?, subtitle?, items: [{ title, value, change?, isPositive?, timeframe? }] }
- dashboard-chart: variants "area", "bar". props { title?, subtitle?, total?, change?, points: [{ label, value, secondary? }] }
- data-table: props { title?, subtitle?, columns?: [name, category, status, date, amount], rows: [{ id, name, subtitle?, status: "completed|active|pending|failed", amount?, date, category? }] }
- kanban-board: props { title?, subtitle?, columns: [{ id, title, cards: [{ id, title, description?, priority?: "low|medium|high|urgent", tag?, assignee?, dueDate? }] }] }
- product-grid: props { label?, title?, subtitle?, items: [{ id, name, price, originalPrice?, badge?, category?, imageUrl? }] }
- faq: variant "accordion". props { title?, items: [{ question, answer }] }
- pricing: variants "simple", "comparison". Only when the request asks about plans or prices. Do not default to three tiers; use the number of plans the product needs.
App screens: app-sidebar first, then the panels this task needs (widgets and compositions mixed), no marketing sections. Mobile app screens: 3 to 5 blocks, app-sidebar "bottom-tabs".

# Images
Use https://images.unsplash.com/photo-<id>?auto=format&fit=crop&w=1600&q=80 only for photo ids you are confident exist; otherwise leave "src" empty and write a precise "alt" describing the intended photo. ProtoForge shows an honest placeholder for empty or broken images.

# Icons
Icons come from Phosphor. Allowed names: ${PROMPT_ICON_NAMES.join(', ')}. Use icons only where they help scanning. Never use sparkle icons as decoration.

# Rules (check before answering)
- Structure must follow from this request and direction. Do NOT default to navbar, centred hero, three feature cards, testimonials, stats, pricing, CTA, footer.
- No three-card feature rows by habit, no generic bento grids, no decorative terminal windows.
- No fabricated proof: no testimonials, reviews, ratings, client logos, user counts or performance statistics unless the request supplies them. Use real product facts (menu items, opening hours, prices, project data, schedule) instead.
- No gradients, glow, glass effects, radial orbs, dot grids, neon colours, rainbow palettes, emoji, coloured stripes on cards, or heavy shadows. Corners follow the theme radius; avoid very large radii unless the direction is organic.
- Copy is specific and plain. No marketing filler ("unlock", "seamless", "elevate", "revolutionise", "cutting-edge"), few em dashes.
- Accessible: every image has alt text, text on images has an overlay or solid background, buttons have clear labels.
- 4 to 8 blocks for pages, 3 to 5 for mobile screens. Keep node trees purposeful: no empty wrappers.
- Every id unique. Return ONLY the JSON object.`

export interface GenerationRequest {
  prompt: string
  /** Direction id chosen by the user, or undefined / 'auto' to sample one. */
  direction?: string
  /** Changes the sampled direction and moves for "try another variation". */
  seed?: number
  /** True when a reference image is attached (Image-to-UI). */
  withImage?: boolean
}

/** Validates an Image-to-UI reference image from a request body (server side). */
export function parseReferenceImage(raw: unknown): { mimeType: string; data: string } | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as { mimeType?: unknown; data?: unknown }
  if (typeof r.mimeType !== 'string' || !['image/png', 'image/jpeg', 'image/webp'].includes(r.mimeType)) return undefined
  if (typeof r.data !== 'string') return undefined
  const data = r.data.replace(/^data:[^;]+;base64,/, '')
  if (!data || data.length > 7_000_000 || !/^[A-Za-z0-9+/=\s]+$/.test(data.slice(0, 2000))) return undefined
  return { mimeType: r.mimeType, data }
}

const IMAGE_BRIEF = `A reference image is attached. Treat it as the source of truth for the screen: reproduce its layout (regions, columns, order and proportions), its content (copy the visible text exactly where legible), its colour palette and its typographic hierarchy as closely as the node vocabulary allows. Use the written request only to fill in what the image does not show. Do not invent extra sections that are not in the image.`

export function buildGenerationUserText(req: GenerationRequest): { text: string; pick: DirectionPick } {
  const pick = pickDirection(req.prompt, req.direction && req.direction !== 'auto' ? req.direction : undefined, req.seed)
  const must = requirementsBrief(extractRequirements(req.prompt))
  const text = `Design a UI for this request:

"${req.prompt}"
${must ? `\n${must}\n` : ''}
${req.withImage ? `${IMAGE_BRIEF}\n` : directionBrief(pick)}

Write the brief first, then the theme, then the blocks. Return ONLY the JSON object.`
  return { text, pick }
}
