import { describe, expect, it } from 'vitest'
import type { SiteConfig } from '@/blocks/types'
import { checkRequirements, extractRequirements, requirementsBrief } from '@/lib/prompt-requirements'
import { buildGenerationUserText } from '@/lib/generation-prompt'
import { pickDirection } from '@/lib/design-directions'

const ids = (prompt: string) => extractRequirements(prompt).requirements.map((r) => r.id)

// One realistic request per domain the generator must handle.
const DOMAINS: { name: string; prompt: string; surface: string | null; must: string[]; mustNot?: string[] }[] = [
  { name: 'SaaS', prompt: 'Landing page for "Ledgerline", a bookkeeping tool for freelancers, with pricing and a sign up form', surface: 'marketing', must: ['pricing', 'form', 'quote:Ledgerline'] },
  { name: 'dashboard', prompt: 'Analytics dashboard for a logistics team with KPIs, a chart of deliveries over time and a table of late shipments', surface: 'app', must: ['chart', 'table', 'kpis', 'app-nav'] },
  { name: 'e-commerce', prompt: 'Online store for handmade ceramics with products, prices and add to cart', surface: 'catalogue', must: ['products', 'cart'] },
  { name: 'restaurant', prompt: 'Website for a Lisbon seafood restaurant called Maré, with the menu, opening hours and table reservations', surface: 'booking', must: ['menu', 'hours', 'booking', 'name:Maré'] },
  { name: 'healthcare', prompt: 'Website for a family clinic with our doctors, opening hours and appointment booking', surface: 'booking', must: ['team', 'hours', 'booking'] },
  { name: 'portfolio', prompt: 'Portfolio website for an architecture photographer showing projects, no pricing', surface: 'marketing', must: ['gallery'], mustNot: ['pricing'] },
  { name: 'booking', prompt: 'Booking flow for a climbing gym: choose a session time and pay', surface: 'booking', must: ['booking'] },
  { name: 'editorial', prompt: 'Editorial magazine homepage with long-form stories and a newsletter signup', surface: 'editorial', must: ['articles', 'form'] },
  { name: 'mobile', prompt: 'Mobile app home screen for a habit tracker with streaks and a dark theme', surface: 'mobile-app', must: ['mobile', 'dark'], mustNot: ['app-nav'] },
  { name: 'internal tool', prompt: 'Internal tool for support agents: ticket queue table, search and a kanban board of escalations', surface: 'app', must: ['table', 'search', 'kanban', 'app-nav'] },
]

describe('requirement extraction', () => {
  for (const d of DOMAINS) {
    it(`${d.name}: reads the surface and what must be on screen`, () => {
      const r = extractRequirements(d.prompt)
      expect(r.surface).toBe(d.surface)
      for (const id of d.must) expect(ids(d.prompt)).toContain(id)
      for (const id of d.mustNot ?? []) expect(ids(d.prompt)).not.toContain(id)
    })
  }

  it('asks for nothing specific when the request is vague', () => {
    expect(extractRequirements('something nice').requirements).toEqual([])
    expect(requirementsBrief(extractRequirements('something nice'))).toBe('')
  })

  it('does not treat apostrophes as quotes', () => {
    expect(ids("Joe's bakery that's open late").some((i) => i.startsWith('quote:'))).toBe(false)
  })

  it('respects "no images"', () => {
    expect(ids('Photography portfolio, no images please, text only')).toContain('no-images')
    expect(ids('Photography portfolio, no images please, text only')).not.toContain('gallery')
  })

  it('sends the requirements to the model as a Must include list', () => {
    const { text } = buildGenerationUserText({ prompt: DOMAINS[1].prompt, seed: 1 })
    expect(text).toContain('REQUIREMENTS READ FROM THE REQUEST')
    expect(text).toContain('Must include a chart')
    expect(text).toContain('Surface: app')
  })
})

const page = (blocks: SiteConfig['blocks'], bg0 = '#f4f1ea'): SiteConfig => ({ name: 'Test', theme: { bg0 }, blocks })
const comp = (id: string, children: unknown[]) => ({ id, type: 'composition' as const, variant: 'default' as const, props: { root: { id: `${id}-root`, kind: 'stack', children } } })

describe('requirement verification', () => {
  const req = extractRequirements(DOMAINS[1].prompt)

  it('reports what a generated design dropped', () => {
    const cfg = page([comp('intro', [{ id: 't', kind: 'text', text: 'Deliveries this week' }])])
    const c = checkRequirements(cfg, req)
    expect(c.missing.map((r) => r.id)).toEqual(expect.arrayContaining(['chart', 'table', 'app-nav']))
  })

  it('passes once the widgets are there', () => {
    const cfg = page([
      { id: 'nav', type: 'app-sidebar', variant: 'sidebar', props: { appName: 'Haul', items: [] } },
      { id: 'kpi', type: 'dashboard-stats', variant: 'cards', props: { items: [] } },
      { id: 'ch', type: 'dashboard-chart', variant: 'area', props: { points: [] } },
      { id: 'tb', type: 'data-table', variant: 'default', props: { rows: [] } },
    ])
    expect(checkRequirements(cfg, req).missing).toEqual([])
  })

  it('checks quoted names and colour scheme against the design', () => {
    const r = extractRequirements('Mobile app called Streaky with a dark theme')
    const light = checkRequirements(page([comp('a', [{ id: 't', kind: 'text', text: 'Hello' }])]), r)
    expect(light.missing.map((x) => x.id)).toEqual(expect.arrayContaining(['dark', 'name:Streaky']))
    const ok = checkRequirements({ ...page([comp('a', [{ id: 't', kind: 'text', text: 'Streaky' }])], '#15171a') }, r)
    expect(ok.missing.map((x) => x.id)).not.toContain('dark')
    expect(ok.missing.map((x) => x.id)).not.toContain('name:Streaky')
  })

  it('finds booking inputs inside composition trees', () => {
    const r = extractRequirements(DOMAINS[3].prompt)
    const cfg = page([comp('book', [{ id: 'd', kind: 'input', label: 'Date', inputType: 'date' }, { id: 'm', kind: 'text', text: 'Menu. Open daily 12:00 to 23:00' }, { id: 'n', kind: 'text', text: 'Maré' }])])
    expect(checkRequirements(cfg, r).missing).toEqual([])
  })
})

describe('design direction fit', () => {
  it('never samples photographic or magazine directions for task screens', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const id = pickDirection('Internal tool dashboard with an invoice ledger', undefined, seed).direction.id
      expect(['immersive', 'luxury', 'editorial', 'expressive']).not.toContain(id)
    }
  })
})
