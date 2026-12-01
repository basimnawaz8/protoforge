// No path aliases here: this file is also bundled into the Netlify functions.
import type { BlockConfig, SiteConfig } from '../blocks/types'

/**
 * Prompt fidelity, step 1 and step 6 of the generation pipeline:
 *
 *   prompt -> requirements (this file, deterministic) -> brief -> layout plan
 *   -> generation (model) -> validation and lint -> requirement check (this
 *   file) -> repair (AI panel) -> render
 *
 * Requirements are read from the request with plain rules, sent to the model
 * as a "Must include" list, and checked against the generated design so that
 * anything the model dropped is reported instead of silently missing. The
 * checks are code, not AI: they look for the structure or content that would
 * satisfy each requirement, so they can be wrong in both directions and the
 * panel says so.
 */

export type Surface = 'app' | 'mobile-app' | 'marketing' | 'catalogue' | 'editorial' | 'booking'

export interface Requirement {
  id: string
  /** Shown to the model and to the user. */
  label: string
  /** Library widget that best satisfies it, used by the repair step. */
  widget?: string
}

export interface PromptRequirements {
  surface: Surface | null
  requirements: Requirement[]
}

export interface RequirementCheck {
  met: Requirement[]
  missing: Requirement[]
}

interface Rule {
  id: string
  label: string
  when: RegExp
  /** Skip the rule when this also matches (for example "no images"). */
  unless?: RegExp
  widget?: string
  check: (d: DesignFacts) => boolean
}

/** Everything the checks look at, gathered once per design. */
export interface DesignFacts {
  text: string
  blockTypes: Set<string>
  variants: Set<string>
  nodeKinds: Map<string, number>
  inputTypes: Set<string>
  imageCount: number
  bg0Luminance: number | null
  blockCount: number
}

const has = (d: DesignFacts, ...types: string[]) => types.some((t) => d.blockTypes.has(t))
const count = (d: DesignFacts, kind: string) => d.nodeKinds.get(kind) ?? 0

const RULES: Rule[] = [
  { id: 'chart', label: 'a chart of the data the request describes', when: /\b(chart|graph|trend|analytics|plot|over time)\b/i, widget: 'dashboard-chart', check: (d) => has(d, 'dashboard-chart') },
  { id: 'table', label: 'a table or list of records', when: /\b(table|transactions|orders list|records|ledger|inventory list|log)\b/i, unless: /\b(book a table|tables? (reservations?|for|bookings?))\b/i, widget: 'data-table', check: (d) => has(d, 'data-table') || /\b(status|date|amount)\b[\s\S]{0,200}\b(status|date|amount)\b/i.test(d.text) },
  { id: 'kanban', label: 'a task board with columns', when: /\b(kanban|task board|sprint board|pipeline board)\b/i, widget: 'kanban-board', check: (d) => has(d, 'kanban-board') },
  { id: 'kpis', label: 'key figures (KPIs) for the user', when: /\b(kpis?|metrics|dashboard|overview stats)\b/i, widget: 'dashboard-stats', check: (d) => has(d, 'dashboard-stats', 'dashboard-chart') || (d.text.match(/\d[\d,.]*\s?(%|k|m)?/gi)?.length ?? 0) >= 4 },
  { id: 'app-nav', label: 'app navigation (sidebar or tab bar)', when: /\b(sidebar|dashboard|admin|internal tool|back ?office|crm|app screen)\b/i, widget: 'app-sidebar', check: (d) => has(d, 'app-sidebar') },
  { id: 'products', label: 'products with names and prices', when: /\b(shop|store|e-?commerce|products?|catalog(ue)?|merch)\b/i, widget: 'product-grid', check: (d) => has(d, 'product-grid') || (d.text.match(/[$€£¥]\s?\d|\d\s?(usd|eur|gbp)\b/gi)?.length ?? 0) >= 3 },
  { id: 'cart', label: 'a way to add to cart or buy', when: /\b(cart|checkout|buy|purchase|add to bag)\b/i, check: (d) => /\b(add to (cart|bag)|buy|checkout|order)\b/i.test(d.text) },
  { id: 'pricing', label: 'plans or prices', when: /\b(pricing|plans?|subscription|tiers?)\b/i, unless: /\bno pricing\b/i, widget: 'pricing', check: (d) => has(d, 'pricing') || /[$€£]\s?\d|\bper (month|year|seat)\b|\/mo\b|\bfree\b/i.test(d.text) },
  { id: 'faq', label: 'answers to common questions', when: /\b(faq|questions)\b/i, widget: 'faq', check: (d) => has(d, 'faq') || (d.text.match(/\?/g)?.length ?? 0) >= 3 },
  { id: 'booking', label: 'a booking form with a date or time', when: /\b(book(ings?)?|reserv\w*|appointment|schedul(e|ing)|table for)\b/i, check: (d) => d.inputTypes.has('date') || d.inputTypes.has('select') || /\b\d{1,2}[:.]\d{2}\b|\b\d{1,2}\s?(am|pm)\b/i.test(d.text) },
  { id: 'form', label: 'a form with input fields', when: /\b(form|sign ?up|register|contact us|enquir|inquir|newsletter|subscribe|waitlist|rsvp)\b/i, check: (d) => count(d, 'input') > 0 || has(d, 'contact', 'newsletter') },
  { id: 'login', label: 'sign-in fields', when: /\b(log ?in|sign ?in|authentication)\b/i, check: (d) => count(d, 'input') >= 2 && /\b(sign in|log in)\b/i.test(d.text) },
  { id: 'search', label: 'a search field', when: /\bsearch\b/i, check: (d) => d.inputTypes.has('search') || /\bsearch\b/i.test(d.text) },
  { id: 'menu', label: 'menu items with descriptions or prices', when: /\b(restaurant|caf[eé]|bistro|bakery|bar|menu|dishes)\b/i, check: (d) => /\bmenu\b/i.test(d.text) || (d.text.match(/[$€£]\s?\d/g)?.length ?? 0) >= 3 },
  { id: 'hours', label: 'opening hours or schedule', when: /\b(hours|opening|open (daily|from)|restaurant|clinic|caf[eé]|gym|studio)\b/i, check: (d) => /\b(open|hours|mon|tue|wed|thu|fri|sat|sun|daily|nightly|weekdays?|sittings?)\b|\b\d{1,2}[:.]\d{2}\b|\b\d{1,2}\s?(am|pm)\b/i.test(d.text) },
  { id: 'location', label: 'an address or location', when: /\b(location|address|map|directions|find us|visit us)\b/i, check: (d) => /\b(street|st\.|road|rd\.|avenue|ave|floor|suite|\d{4,5})\b/i.test(d.text) || /\b(map|directions)\b/i.test(d.text) },
  { id: 'gallery', label: 'a set of images (gallery or project work)', when: /\b(gallery|portfolio|photos|photography|lookbook|case studies|projects)\b/i, unless: /\bno (images|photos)\b/i, check: (d) => d.imageCount >= 3 || has(d, 'product-grid') },
  { id: 'team', label: 'the people involved (team, doctors, staff)', when: /\b(our team|meet the team|team (page|section|members)|doctors?|staff|therapists?|instructors?|our people|practitioners?)\b/i, check: (d) => /\b(team|doctor|dr\.|staff|therapist|instructor|founder|nurse)\b/i.test(d.text) },
  { id: 'articles', label: 'articles or stories with headlines', when: /\b(blog|magazine|editorial|journal|news|articles?|stories|publication)\b/i, check: (d) => count(d, 'text') >= 8 && /\b(read|min read|by |issue|story|article)\b/i.test(d.text) },
  { id: 'cta', label: 'a clear primary action', when: /\b(cta|call to action|get started|download|sign ?up|book|buy|join|apply)\b/i, check: (d) => count(d, 'button') > 0 || has(d, 'cta', 'newsletter', 'contact', 'pricing', 'product-grid') },
  { id: 'no-images', label: 'no photographs (the request asks for none)', when: /\bno (images|photos|photography|pictures)\b/i, check: (d) => d.imageCount === 0 },
  { id: 'dark', label: 'a dark colour scheme', when: /\b(dark (mode|theme|ui|background|interface)|dark-themed|night mode)\b/i, check: (d) => d.bg0Luminance !== null && d.bg0Luminance < 0.2 },
  { id: 'light', label: 'a light colour scheme', when: /\b(light (mode|theme|ui|background|interface)|bright|airy|white background)\b/i, check: (d) => d.bg0Luminance !== null && d.bg0Luminance > 0.6 },
  { id: 'mobile', label: 'a phone-sized app screen with a bottom tab bar', when: /\b(mobile app|ios app|android app|phone app|app screen for (ios|android|mobile))\b/i, widget: 'app-sidebar', check: (d) => d.variants.has('app-sidebar:bottom-tabs') || d.blockCount <= 5 },
]

const SURFACES: [Surface, RegExp][] = [
  ['mobile-app', /\b(mobile app|ios app|android app|phone app)\b/i],
  ['app', /\b(dashboard|admin|internal tool|back ?office|crm|saas app|web app|app screen|console|portal|tracker)\b/i],
  ['booking', /\b(bookings?|reservations?|appointments?|schedul(e|ing))\b/i],
  ['catalogue', /\b(shop|store|e-?commerce|catalog(ue)?|marketplace)\b/i],
  ['editorial', /\b(blog|magazine|editorial|journal|publication|newsletter archive)\b/i],
  ['marketing', /\b(landing page|website|homepage|marketing site|site for|portfolio)\b/i],
]

/** Phrases the user put in quotes (names, taglines, headings) must appear as written. */
function quotedPhrases(prompt: string): string[] {
  const out: string[] = []
  for (const m of prompt.matchAll(/["“”]([^"“”]{3,60})["“”]/g)) {
    const p = m[1].trim()
    if (/\s/.test(p) || /^[A-Z]/.test(p)) out.push(p)
  }
  return [...new Set(out)].slice(0, 6)
}

/** A name given with "called X" or "named X". */
function givenName(prompt: string): string | null {
  const m = prompt.match(/\b(?:called|named|brand(?:ed)? as)\s+["“]?(\p{Lu}[\p{L}\p{N}&'.-]*(?:\s+\p{Lu}[\p{L}\p{N}&'.-]*){0,3})/u)
  return m ? m[1].replace(/[.,]$/, '') : null
}

export function extractRequirements(prompt: string): PromptRequirements {
  const p = prompt.slice(0, 4000)
  const requirements: Requirement[] = []
  for (const r of RULES) {
    if (r.when.test(p) && !(r.unless && r.unless.test(p))) requirements.push({ id: r.id, label: r.label, widget: r.widget })
  }
  // A phone screen has no room for both a sidebar and a tab bar.
  if (requirements.some((r) => r.id === 'mobile')) {
    const i = requirements.findIndex((r) => r.id === 'app-nav')
    if (i >= 0) requirements.splice(i, 1)
  }
  const name = givenName(p)
  if (name) requirements.push({ id: `name:${name}`, label: `the name "${name}"` })
  for (const q of quotedPhrases(p)) {
    if (q === name) continue
    requirements.push({ id: `quote:${q}`, label: `the text "${q}" as written` })
  }
  const surface = SURFACES.find(([, re]) => re.test(p))?.[0] ?? null
  return { surface, requirements }
}

/** The "Must include" part of the generation request. Empty when nothing specific was asked. */
export function requirementsBrief(req: PromptRequirements): string {
  if (req.requirements.length === 0 && !req.surface) return ''
  const lines = ['REQUIREMENTS READ FROM THE REQUEST (checked after you answer; a design that misses one is reported to the user):']
  if (req.surface) lines.push(`- Surface: ${req.surface}. Set brief.surface to "${req.surface}" unless the request clearly says otherwise.`)
  for (const r of req.requirements) lines.push(`- Must include ${r.label}.`)
  lines.push('Include everything above even if the design direction suggests a sparser page. Do not add sections the request does not need.')
  return lines.join('\n')
}

function luminance(hex: unknown): number | null {
  if (typeof hex !== 'string') return null
  const m = hex.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!m) return null
  let h = m[1]
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const ch = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

function walk(value: unknown, f: DesignFacts, inNode: boolean) {
  if (typeof value === 'string') {
    f.text += ' ' + value
    return
  }
  if (Array.isArray(value)) {
    for (const v of value) walk(v, f, inNode)
    return
  }
  if (!value || typeof value !== 'object') return
  const o = value as Record<string, unknown>
  if (inNode && typeof o.kind === 'string') {
    f.nodeKinds.set(o.kind, (f.nodeKinds.get(o.kind) ?? 0) + 1)
    if (o.kind === 'input') f.inputTypes.add(typeof o.inputType === 'string' ? o.inputType : 'text')
    if (o.kind === 'image') f.imageCount++
  }
  for (const [k, v] of Object.entries(o)) {
    // ids, styles and urls are not content
    if (k === 'id' || k === 'style' || k === 'responsive' || k === 'src' || k === 'href' || k === 'imageUrl' || k === 'icon') continue
    walk(v, f, inNode || k === 'root')
  }
}

export function designFacts(config: SiteConfig): DesignFacts {
  const blocks: BlockConfig[] = config.pages && config.pages.length > 0 ? config.pages.flatMap((p) => p.blocks) : config.blocks
  const f: DesignFacts = {
    text: config.name ?? '',
    blockTypes: new Set(),
    variants: new Set(),
    nodeKinds: new Map(),
    inputTypes: new Set(),
    imageCount: 0,
    bg0Luminance: luminance(config.theme?.bg0),
    blockCount: blocks.length,
  }
  for (const b of blocks) {
    f.blockTypes.add(b.type)
    f.variants.add(`${b.type}:${b.variant}`)
    walk(b.props, f, false)
    // library blocks show photos too
    if (b.type !== 'composition') f.imageCount += JSON.stringify(b.props).match(/"(imageUrl|image|src|avatar)":"https?:/g)?.length ?? 0
  }
  return f
}

const norm = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ')

export function checkRequirements(config: SiteConfig, req: PromptRequirements): RequirementCheck {
  const facts = designFacts(config)
  const text = norm(facts.text)
  const met: Requirement[] = []
  const missing: Requirement[] = []
  for (const r of req.requirements) {
    let ok: boolean
    if (r.id.startsWith('name:') || r.id.startsWith('quote:')) ok = text.includes(norm(r.id.slice(r.id.indexOf(':') + 1)))
    else ok = RULES.find((x) => x.id === r.id)?.check(facts) ?? true
    ;(ok ? met : missing).push(r)
  }
  return { met, missing }
}
