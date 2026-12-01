// No path aliases here: this file is also bundled into the Netlify functions.

/**
 * Design directions are creative principles, not templates: each one tells
 * the model how type, colour, space, imagery and composition should behave,
 * and leaves the actual structure to the prompt. A direction is either picked
 * by the user or sampled from directions that suit the prompt, so repeated
 * runs of one prompt explore different answers.
 */
export interface DesignDirection {
  id: string
  name: string
  summary: string
  /** Principles sent to the model. */
  principles: string[]
  /** Composition moves; one or two are sampled per generation. */
  moves: string[]
  /** Candidate font pairings (display / body). */
  fonts: [string, string][]
  /** Theme token hints. */
  tokens: { typeScale: [number, number]; headingWeight: number[]; headingCase?: 'none' | 'uppercase'; density: [number, number]; radius: [number, number]; buttonShape: ('square' | 'theme' | 'pill')[]; buttonStyle: ('solid' | 'outline' | 'underline')[] }
  /** Words in a prompt that make this direction a natural fit. */
  fit: RegExp
  /** Words that make it a poor fit. */
  misfit?: RegExp
}

/**
 * Task screens (tools people work in) get directions built for dense,
 * legible information, never the photographic or magazine ones.
 */
const TASK_SCREEN = /\b(dashboard|admin|kanban|tracker|analytics|internal tool|crm|back ?office|ledger|invoic\w*|budget|spreadsheet|inventory|console|erp|helpdesk|ticketing)\b/i

export const DESIGN_DIRECTIONS: DesignDirection[] = [
  {
    id: 'editorial',
    name: 'Editorial',
    summary: 'Magazine-like hierarchy, serif display type, generous measure, text and image in conversation.',
    principles: [
      'Lead with typography: a large serif headline with a quiet sans body, set at a readable measure (45 to 70 characters).',
      'Use an asymmetric column grid (for example 7fr 5fr or 2fr 1fr) and let images break the grid.',
      'Captions, issue numbers, dates or bylines as small eyebrow text; thin rules (dividers) separate stories.',
      'Restrained palette: paper-like neutral background, ink text, one muted accent.',
    ],
    moves: [
      'Open with a headline that spans most of the width and a short standfirst under it, image below or beside.',
      'Use a numbered list or index of stories instead of cards.',
      'Pair a tall portrait image with a column of text in a 5fr 7fr split.',
      'Use a pull quote set large in the display font between sections.',
    ],
    fonts: [['Fraunces', 'Source Serif 4'], ['Instrument Serif', 'Work Sans'], ['Playfair Display', 'Libre Franklin'], ['Newsreader', 'IBM Plex Sans'], ['DM Serif Display', 'DM Sans']],
    tokens: { typeScale: [1.33, 1.6], headingWeight: [400, 500], density: [1.05, 1.3], radius: [0, 2], buttonShape: ['square'], buttonStyle: ['underline', 'outline'] },
    fit: /\b(magazine|journal|blog|editorial|story|stories|publication|news|writer|author|book|literary|culture|restaurant|wine|gallery)\b/i,
    misfit: TASK_SCREEN,
  },
  {
    id: 'luxury',
    name: 'Luxury',
    summary: 'Slow, spacious, image-led, few words, refined serif or high-contrast type.',
    principles: [
      'Very generous whitespace; few elements per section; let one image carry each section.',
      'High-contrast display serif or a light, widely tracked uppercase sans for headings.',
      'Deep or warm neutral palette (ink, stone, bone, oxblood, forest); accent used sparingly as a hairline or small text.',
      'Buttons understated: outline or underlined text, never loud blocks.',
    ],
    moves: [
      'Start with a full-bleed image (layers) and a short line of type placed in a corner.',
      'Show products or rooms one at a time in large alternating rows rather than a dense grid.',
      'Use an oversized brand word or number as a typographic element.',
    ],
    fonts: [['Cormorant Garamond', 'Jost'], ['Bodoni Moda', 'Montserrat'], ['Italiana', 'Lato'], ['Marcellus', 'Nunito Sans'], ['Gilda Display', 'Karla']],
    tokens: { typeScale: [1.4, 1.7], headingWeight: [300, 400], headingCase: 'none', density: [1.25, 1.55], radius: [0, 0], buttonShape: ['square'], buttonStyle: ['outline', 'underline'] },
    fit: /\b(luxury|premium|boutique|hotel|resort|jewel|jewellery|jewelry|fashion|couture|perfume|fragrance|villa|spa|wedding|atelier|bespoke|omakase|fine dining)\b/i,
    misfit: TASK_SCREEN,
  },
  {
    id: 'swiss',
    name: 'Swiss / International',
    summary: 'Strict grid, flush-left sans type, strong scale contrast, objective information design.',
    principles: [
      'A visible 12-column logic: align everything to column edges, flush-left, ragged-right text.',
      'One grotesque or neo-grotesque family in two or three weights; big size jumps between levels.',
      'Information as structure: numbers, labels and rules (dividers) organise content instead of cards and shadows.',
      'Colour limited to neutrals plus one strong signal colour.',
    ],
    moves: [
      'Use a 12-column grid where the heading spans 8 columns and metadata sits in the remaining 4.',
      'Present items as a ruled table or numbered list with columns, not cards.',
      'Put a very large number or year next to small body text.',
    ],
    fonts: [['Archivo', 'Archivo'], ['Instrument Sans', 'IBM Plex Sans'], ['Schibsted Grotesk', 'Schibsted Grotesk'], ['Hanken Grotesk', 'Hanken Grotesk'], ['Public Sans', 'Public Sans']],
    tokens: { typeScale: [1.5, 1.75], headingWeight: [600, 700], density: [0.9, 1.1], radius: [0, 0], buttonShape: ['square'], buttonStyle: ['solid', 'underline'] },
    fit: /\b(architecture|design studio|agency|museum|exhibition|conference|transit|timetable|data|research|report|portfolio)\b/i,
  },
  {
    id: 'brutalist',
    name: 'Brutalist',
    summary: 'Raw structure, visible borders, monospace or heavy grotesque type, deliberate bluntness.',
    principles: [
      'Expose structure: thick borders, hard edges, no shadows, no rounded corners.',
      'Heavy grotesque or monospace type, uppercase headings, tight spacing.',
      'High-contrast, limited palette (for example off-white with black and one saturated but not neon colour).',
      'Content blocks butt against each other; borders do the separating.',
    ],
    moves: [
      'Build the page as a grid of bordered cells with different spans.',
      'Use a huge uppercase wordmark across the full width.',
      'Show lists as bordered rows with monospace metadata.',
    ],
    fonts: [['Archivo Black', 'IBM Plex Mono'], ['Anton', 'Space Mono'], ['Bebas Neue', 'JetBrains Mono'], ['Rubik Mono One', 'IBM Plex Sans']],
    tokens: { typeScale: [1.5, 1.75], headingWeight: [700, 900], headingCase: 'uppercase', density: [0.75, 0.95], radius: [0, 0], buttonShape: ['square'], buttonStyle: ['solid', 'outline'] },
    fit: /\b(record|vinyl|music|zine|club|skate|streetwear|festival|developer|indie|experimental|art)\b/i,
    misfit: /\b(health|clinic|patient|bank|insurance|wedding|children)\b/i,
  },
  {
    id: 'minimal',
    name: 'Quiet minimal',
    summary: 'Very few elements, calm neutral palette, precise spacing, everything earns its place.',
    principles: [
      'Remove anything decorative; use space and alignment for hierarchy.',
      'One sans family, light-to-medium weights, modest scale.',
      'Soft neutral background (never pure white), mid-grey secondary text, a single quiet accent.',
    ],
    moves: [
      'Centre nothing: align a single column of content to the left third.',
      'Use a two-column definition list (label left, content right) for details.',
      'Show one key image small and precise rather than full-bleed.',
    ],
    fonts: [['Manrope', 'Manrope'], ['Outfit', 'Outfit'], ['Figtree', 'Figtree'], ['Albert Sans', 'Albert Sans'], ['Urbanist', 'Nunito Sans']],
    tokens: { typeScale: [1.2, 1.33], headingWeight: [500, 600], density: [1.1, 1.35], radius: [4, 10], buttonShape: ['theme', 'pill'], buttonStyle: ['solid', 'outline'] },
    fit: /.*/,
  },
  {
    id: 'architectural',
    name: 'Architectural',
    summary: 'Large photography, precise thin type, long horizontal rhythm, plans-and-sections feel.',
    principles: [
      'Photography is the hero: wide aspect ratios (16/9, 21/9) and tall crops (3/4) alternating.',
      'Thin, precise type; small uppercase labels with project data (year, location, area).',
      'Concrete, stone, timber or graphite palette; accent as a thin line or small label.',
    ],
    moves: [
      'Use a project index: rows with name, location, year and a small thumbnail.',
      'Place a 21/9 image followed by a two-column block of project facts and description.',
      'Use layers to set a project name over an image in a lower corner.',
    ],
    fonts: [['Syne', 'Albert Sans'], ['Red Hat Display', 'Red Hat Text'], ['Sora', 'Mulish'], ['Unbounded', 'Manrope']],
    tokens: { typeScale: [1.33, 1.6], headingWeight: [400, 500], density: [1.1, 1.3], radius: [0, 0], buttonShape: ['square'], buttonStyle: ['underline', 'outline'] },
    fit: /\b(architect|architecture|interior|building|construction|real estate|property|studio|furniture|landscape)\b/i,
  },
  {
    id: 'organic',
    name: 'Organic',
    summary: 'Warm, natural palette, soft shapes, humanist type, relaxed rhythm.',
    principles: [
      'Earthy palette (clay, moss, sand, terracotta) with a light warm background.',
      'Humanist or rounded sans for body; a soft serif or rounded display for headings.',
      'Larger radius on images and surfaces, but keep it consistent; generous line height.',
    ],
    moves: [
      'Use an image with large rounded corners overlapping a coloured shape.',
      'Group content in soft tinted panels rather than bordered cards.',
      'Use a horizontal row of small illustrated or icon facts.',
    ],
    fonts: [['Young Serif', 'Nunito'], ['Young Serif', 'Figtree'], ['Fraunces', 'Mulish'], ['Gloock', 'Karla'], ['Lora', 'Nunito Sans']],
    tokens: { typeScale: [1.25, 1.4], headingWeight: [500, 600], density: [1.05, 1.25], radius: [14, 22], buttonShape: ['pill', 'theme'], buttonStyle: ['solid'] },
    fit: /\b(plant|garden|organic|farm|food|bakery|cafe|coffee|wellness|yoga|natural|eco|sustainab|skincare|kids|pet|family)\b/i,
    misfit: /\b(trading|crypto|admin)\b/i,
  },
  {
    id: 'geometric',
    name: 'Geometric',
    summary: 'Clear shapes, modular blocks of colour, geometric sans, confident and structured.',
    principles: [
      'Compose with solid colour blocks (shapes) and strict modules; circles and squares as structural elements.',
      'Geometric sans display type, medium weights; 2 or 3 flat colours used in large areas.',
      'No gradients; contrast comes from flat colour fields.',
    ],
    moves: [
      'Split a section into two flat colour fields with text in one and an image or number in the other.',
      'Use a grid where some cells are pure colour shapes and others hold content.',
    ],
    fonts: [['Lexend', 'Lexend'], ['Poppins', 'Poppins'], ['League Spartan', 'Work Sans'], ['Montserrat', 'Karla']],
    tokens: { typeScale: [1.33, 1.5], headingWeight: [600, 700], density: [0.95, 1.15], radius: [0, 6], buttonShape: ['square', 'pill'], buttonStyle: ['solid'] },
    fit: /\b(education|school|kids|learning|course|event|conference|sport|transport|logistics|fintech|bank)\b/i,
  },
  {
    id: 'product',
    name: 'Product-focused',
    summary: 'The product or interface itself is the centrepiece; copy is short and functional.',
    principles: [
      'Show the actual thing early: product imagery, a real UI panel, a working form or a list of real items.',
      'Short, concrete copy; specs and facts instead of slogans.',
      'Neutral surfaces so product colour stands out; one accent for primary actions.',
    ],
    moves: [
      'Open with the product image large on one side and a specification list on the other.',
      'Use a comparison table or spec grid instead of marketing cards.',
      'Show a real working form (booking, search, sign-up) as the first section.',
    ],
    fonts: [['Plus Jakarta Sans', 'Plus Jakarta Sans'], ['Onest', 'Onest'], ['Instrument Sans', 'Instrument Sans'], ['Bricolage Grotesque', 'Figtree']],
    tokens: { typeScale: [1.25, 1.4], headingWeight: [600, 700], density: [0.95, 1.1], radius: [6, 12], buttonShape: ['theme'], buttonStyle: ['solid'] },
    fit: /\b(product|device|app|tool|saas|software|store|shop|ecommerce|booking|travel|hardware)\b/i,
  },
  {
    id: 'immersive',
    name: 'Immersive',
    summary: 'Full-bleed imagery and dark or deep surfaces; sections feel like scenes.',
    principles: [
      'Each major section is a full-width scene: an image layer with text on top (layers), sufficient overlay for contrast.',
      'Deep palette from the imagery (night blue, forest, charcoal) with light text; accent drawn from the photo.',
      'Few words per scene; strong headline scale.',
    ],
    moves: [
      'Open with a full-height image scene (minHeight 640) and the headline in the lower left.',
      'Alternate a full-bleed scene with a compact information band.',
    ],
    fonts: [['Syne', 'Manrope'], ['Fraunces', 'Onest'], ['Bricolage Grotesque', 'Albert Sans'], ['Big Shoulders Display', 'Barlow']],
    tokens: { typeScale: [1.4, 1.7], headingWeight: [500, 700], density: [1.05, 1.3], radius: [0, 4], buttonShape: ['square', 'pill'], buttonStyle: ['solid', 'outline'] },
    fit: /\b(travel|adventure|tour|journey|film|game|music|festival|outdoor|mountain|ocean|hotel|resort|restaurant|night)\b/i,
    misfit: TASK_SCREEN,
  },
  {
    id: 'asymmetric',
    name: 'Asymmetric',
    summary: 'Off-centre balance, staggered columns, deliberate tension between elements.',
    principles: [
      'Avoid centred layouts; offset columns with unequal tracks (5fr 7fr, 1fr 2fr 1fr) and staggered vertical starts (marginTop).',
      'Mix scales sharply: one oversized element against small text.',
      'Keep alignment consistent even when off-centre.',
    ],
    moves: [
      'Stagger three images at different heights in a grid using marginTop.',
      'Put the heading in a narrow left column and content in a wide right column.',
    ],
    fonts: [['Syne', 'DM Sans'], ['Familjen Grotesk', 'Familjen Grotesk'], ['Instrument Serif', 'Instrument Sans'], ['Darker Grotesque', 'Manrope']],
    tokens: { typeScale: [1.4, 1.6], headingWeight: [500, 700], density: [1, 1.25], radius: [0, 8], buttonShape: ['square', 'theme'], buttonStyle: ['solid', 'underline'] },
    fit: /\b(portfolio|agency|studio|creative|fashion|art|photograph|designer)\b/i,
  },
  {
    id: 'monochrome',
    name: 'Monochromatic',
    summary: 'One hue in many tints and shades; hierarchy from value, not colour.',
    principles: [
      'Choose one hue and build all backgrounds, text and accent from its tints and shades.',
      'Hierarchy from size, weight and value contrast only; check text contrast stays readable.',
    ],
    moves: [
      'Use tinted panels of the same hue to separate sections instead of borders.',
      'Make the accent a darker shade of the background hue rather than a new colour.',
    ],
    fonts: [['Albert Sans', 'Albert Sans'], ['Fraunces', 'Fraunces'], ['Epilogue', 'Epilogue'], ['Red Hat Display', 'Red Hat Text']],
    tokens: { typeScale: [1.25, 1.5], headingWeight: [500, 700], density: [1, 1.2], radius: [2, 10], buttonShape: ['theme', 'square'], buttonStyle: ['solid', 'outline'] },
    fit: /\b(brand|identity|wine|coffee|tea|beauty|minimal|calm|meditation)\b/i,
  },
  {
    id: 'expressive',
    name: 'Expressive',
    summary: 'Big personality: oversized type, bold colour fields, playful but legible.',
    principles: [
      'Oversized display type (display level, tight tracking) used as image.',
      'Two bold, harmonious flat colours used in large fields; avoid neon and rainbow.',
      'Playful arrangement, but every element stays legible and accessible.',
    ],
    moves: [
      'Fill a section with one huge word or short phrase and a small supporting line.',
      'Use coloured shapes behind images to create a collage.',
    ],
    fonts: [['Bricolage Grotesque', 'Figtree'], ['Dela Gothic One', 'Work Sans'], ['Fraunces', 'Nunito Sans'], ['Righteous', 'Rubik']],
    tokens: { typeScale: [1.5, 1.75], headingWeight: [700, 800], density: [0.9, 1.15], radius: [8, 20], buttonShape: ['pill', 'square'], buttonStyle: ['solid'] },
    fit: /\b(kids|game|festival|music|snack|drink|brand|launch|creator|community|sport|fitness)\b/i,
    misfit: /\b(clinic|hospital|legal|bank|funeral|dashboard|admin|kanban|tracker|internal tool|crm|back ?office|ledger|invoic\w*)\b/i,
  },
  {
    id: 'technical',
    name: 'Technical precision',
    summary: 'Dense, exact, data-first; tabular numbers, monospace detail, compact controls.',
    principles: [
      'Prioritise data density and scanability: aligned numbers, compact rows, clear labels.',
      'Neutral grotesque body with monospace for figures and IDs.',
      'Muted surfaces with one functional accent; status colours only for status.',
    ],
    moves: [
      'Lead with the key figures in a compact row, then the main working panel.',
      'Use a two-pane layout: list on the left, detail on the right.',
    ],
    fonts: [['IBM Plex Sans', 'IBM Plex Sans'], ['Onest', 'IBM Plex Mono'], ['Geologica', 'Geologica'], ['Instrument Sans', 'JetBrains Mono']],
    tokens: { typeScale: [1.15, 1.25], headingWeight: [600, 600], density: [0.75, 0.9], radius: [4, 8], buttonShape: ['theme'], buttonStyle: ['solid'] },
    fit: /\b(dashboard|analytics|admin|fintech|trading|ledger|monitor|devops|kanban|project management|tracker|crm|inventory|logistics|portal)\b/i,
    misfit: /\b(wedding|restaurant|fashion|luxury)\b/i,
  },
  {
    id: 'soft-clinical',
    name: 'Calm and clinical',
    summary: 'Reassuring, clear, accessible: plain language, large targets, soft neutral surfaces.',
    principles: [
      'Accessibility first: large text (base 17 to 18 px), big touch targets, strong contrast, plain language.',
      'Calm palette (soft blue-green, sand, slate) on a light warm background; no alarming colours except for real warnings.',
      'Clear step-by-step structure for tasks (booking, forms).',
    ],
    moves: [
      'Put the primary task (book, find, check) as a real form near the top.',
      'Use a step indicator (1, 2, 3) built from text and shapes.',
    ],
    fonts: [['Figtree', 'Figtree'], ['Atkinson Hyperlegible', 'Atkinson Hyperlegible'], ['Nunito Sans', 'Nunito Sans'], ['Lexend', 'Lexend']],
    tokens: { typeScale: [1.2, 1.3], headingWeight: [600, 700], density: [1, 1.15], radius: [8, 14], buttonShape: ['theme', 'pill'], buttonStyle: ['solid'] },
    fit: /\b(health|clinic|doctor|patient|appointment|hospital|care|therapy|dental|pharmacy|insurance|government|public service|education)\b/i,
  },
]

export const DIRECTION_IDS = DESIGN_DIRECTIONS.map((d) => d.id)

/** Small seeded PRNG so a variation number reproduces the same picks. */
function rng(seed: number) {
  let s = (seed >>> 0) || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return ((s >>> 0) % 100000) / 100000
  }
}

export interface DirectionPick {
  direction: DesignDirection
  moves: string[]
  fonts: [string, string]
  /** Why it was chosen: by the user, or sampled. */
  source: 'user' | 'sampled'
}

/**
 * Picks a direction for a prompt: the user's choice when given, otherwise a
 * weighted random choice among directions that fit the prompt. Directions
 * that fit get more weight but others stay possible, so repeated runs vary.
 */
export function pickDirection(prompt: string, requested?: string, seed = Date.now()): DirectionPick {
  const rand = rng(seed)
  let direction = DESIGN_DIRECTIONS.find((d) => d.id === requested)
  const source: 'user' | 'sampled' = direction ? 'user' : 'sampled'
  if (!direction) {
    const weights: number[] = DESIGN_DIRECTIONS.map((d): number => {
      if (d.misfit?.test(prompt)) return 0
      const fits = d.id !== 'minimal' && d.fit.test(prompt)
      return fits ? 5 : 1
    })
    const total = weights.reduce((a, b) => a + b, 0)
    let r = rand() * total
    direction = DESIGN_DIRECTIONS[0]
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i]
      if (r <= 0 && weights[i] > 0) {
        direction = DESIGN_DIRECTIONS[i]
        break
      }
    }
  }
  const moves = [...direction.moves].sort(() => rand() - 0.5).slice(0, rand() > 0.5 ? 2 : 1)
  const fonts = direction.fonts[Math.floor(rand() * direction.fonts.length)]
  return { direction, moves, fonts, source }
}

/** Text block describing the chosen direction for the model. */
export function directionBrief(pick: DirectionPick): string {
  const d = pick.direction
  const t = d.tokens
  return `DESIGN DIRECTION: ${d.name} (${pick.source === 'user' ? 'chosen by the user, follow it' : 'sampled for this run so repeated runs explore different answers; adapt it to the prompt, but do not fall back to a generic layout'})
${d.summary}
Principles:
${d.principles.map((p) => `- ${p}`).join('\n')}
Composition moves to try in this design:
${pick.moves.map((m) => `- ${m}`).join('\n')}
Suggested fonts: display "${pick.fonts[0]}", body "${pick.fonts[1]}" (you may choose another pairing in the same spirit, never Inter, Geist or Space Grotesk).
Token ranges: typeScale ${t.typeScale[0]}-${t.typeScale[1]}, headingWeight ${t.headingWeight.join(' or ')}${t.headingCase ? `, headingCase ${t.headingCase}` : ''}, density ${t.density[0]}-${t.density[1]}, radius ${t.radius[0]}-${t.radius[1]}, buttonShape ${t.buttonShape.join(' or ')}, buttonStyle ${t.buttonStyle.join(' or ')}.`
}
