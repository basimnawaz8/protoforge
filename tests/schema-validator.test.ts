import { describe, it, expect } from 'vitest'
import { validateAndRepairSiteConfig } from '../src/lib/schema-validator'

describe('validateAndRepairSiteConfig', () => {
  it('validates a well-formed SiteConfig object', () => {
    const raw = {
      name: 'Test Prototype',
      pages: [
        {
          id: 'page-home',
          name: 'Home',
          path: '/',
          blocks: [
            {
              id: 'block-hero-1',
              type: 'hero',
              variant: 'centered',
              props: { headline: 'Welcome to ProtoForge' },
            },
          ],
        },
      ],
      blocks: [],
    }

    const report = validateAndRepairSiteConfig(raw)
    expect(report.isValid).toBe(true)
    expect(report.repairedCount).toBe(0)
    expect(report.config.name).toBe('Test Prototype')
    expect(report.config.pages?.[0].blocks.length).toBe(1)
    expect(report.config.pages?.[0].blocks[0].type).toBe('hero')
  })

  it('safely handles non-object input by generating starter layout', () => {
    const report = validateAndRepairSiteConfig(null, 'Fallback Project')
    expect(report.isValid).toBe(false)
    expect(report.repairedCount).toBeGreaterThan(0)
    expect(report.config.name).toBe('Fallback Project')
    expect(report.config.blocks.length).toBeGreaterThan(0)
  })

  it('repairs unknown block types and invalid variants', () => {
    const raw = {
      name: 'Malformed Project',
      blocks: [
        {
          id: 'bad-1',
          type: 'nonexistent_block_type_xyz',
          variant: 'unknown_variant',
          props: {},
        },
      ],
    }

    const report = validateAndRepairSiteConfig(raw)
    expect(report.repairedCount).toBeGreaterThan(0)
    expect(report.config.pages?.[0].blocks[0].type).toBe('content')
  })

  it('guarantees layout has at least one valid page', () => {
    const raw = {
      name: 'Empty Project',
      blocks: [],
      pages: [],
    }

    const report = validateAndRepairSiteConfig(raw)
    expect(report.config.pages?.length).toBeGreaterThanOrEqual(1)
    expect(report.config.pages?.[0].blocks.length).toBeGreaterThanOrEqual(1)
  })
})

describe('prop shape coercion (from live Gemini output)', () => {
  it('turns navbar links returned as objects into strings', async () => {
    const { validateAndRepairSiteConfig } = await import('../src/lib/schema-validator')
    const r = validateAndRepairSiteConfig({
      name: 'Aurelia',
      blocks: [{ type: 'navbar', variant: 'centered', props: { logo: 'AURELIA', links: [{ label: 'Atelier', href: '#' }, { text: 'Stories' }] } }],
    })
    expect(r.config.blocks[0].props.links).toEqual(['Atelier', 'Stories'])
    expect(r.repairedCount).toBe(1)
  })
})

describe('library widgets nested inside a composition', () => {
  it('are lifted out into their own blocks instead of being dropped', () => {
    const raw = {
      name: 'PM',
      pages: [{ id: 'p', name: 'Home', path: '/', blocks: [
        { type: 'composition', props: { root: { id: 'r', kind: 'stack', children: [
          { id: 't', kind: 'text', level: 'h1', text: 'Studio work' },
          { id: 'k', kind: 'kanban-board', props: { columns: [{ title: 'Doing', cards: [{ title: 'Brand refresh' }] }] } },
        ] } } },
      ] }],
    }
    const { config } = validateAndRepairSiteConfig(raw)
    const types = config.pages![0].blocks.map((b) => b.type)
    expect(types).toEqual(['composition', 'kanban-board'])
    const root = config.pages![0].blocks[0].props.root as { children: { kind: string }[] }
    expect(root.children.map((c) => c.kind)).toEqual(['text'])
  })
})
