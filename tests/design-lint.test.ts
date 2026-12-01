import { describe, expect, it } from 'vitest'
import { contrast, lintDesign, structureSignature } from '@/lib/design-lint'
import { pickDirection, DESIGN_DIRECTIONS } from '@/lib/design-directions'
import { buildGenerationUserText } from '@/lib/generation-prompt'
import type { SiteConfig } from '@/blocks/types'

const base: SiteConfig = {
  name: 'x',
  theme: { bg0: '#ffffff', text0: '#bbbbbb', text1: '#cccccc', accent: '#39ff14', fontSans: 'Inter', fontDisplay: 'Space Grotesk', radius: 32, radiusLg: 40 },
  blocks: [
    { id: 't', type: 'testimonials', variant: 'cards', props: {} },
    { id: 's', type: 'stats', variant: 'grid', props: {} },
    { id: 'c', type: 'composition', variant: 'default', props: { root: { id: 'r', kind: 'stack', children: [{ id: 'a', kind: 'text', text: 'Fresh fish 🐟 — every day' }, { id: 'i', kind: 'image', src: '' }] } } },
  ],
}

describe('rule-based design lint', () => {
  it('repairs banned fonts, pure white, weak contrast, neon accent, radius', () => {
    const { config, report } = lintDesign(base, 'a sushi bar')
    const t = config.theme!
    expect(t.fontSans).not.toBe('Inter')
    expect(t.fontDisplay).not.toBe('Space Grotesk')
    expect(t.bg0).not.toBe('#ffffff')
    expect(contrast(t.text0!, t.bg0!)).toBeGreaterThanOrEqual(7)
    expect(contrast(t.text1!, t.bg0!)).toBeGreaterThanOrEqual(4.5)
    expect(t.accent).not.toBe('#39ff14')
    expect(t.radiusLg).toBeLessThanOrEqual(24)
    expect(report.fixes.length).toBeGreaterThan(5)
  })
  it('removes fabricated proof unless the prompt supplies it, strips emoji and adds alt text', () => {
    const { config } = lintDesign(base, 'a sushi bar')
    expect(config.blocks.map((b) => b.type)).toEqual(['composition'])
    const root = config.blocks[0].props.root as { children: { text?: string; alt?: string }[] }
    expect(root.children[0].text).toBe('Fresh fish, every day')
    expect(root.children[1].alt).toBeTruthy()
    const kept = lintDesign(base, 'a sushi bar with customer reviews and key statistics').config
    expect(kept.blocks.map((b) => b.type)).toContain('testimonials')
  })
  it('keeps plain check and cross marks used in comparison lists', () => {
    const cfg: SiteConfig = { name: 'x', blocks: [{ id: 'c', type: 'composition', variant: 'default', props: { root: { id: 'r', kind: 'stack', children: [
      { id: 'a', kind: 'text', text: '✓ Automatic thread parsing' },
      { id: 'b', kind: 'text', text: '✕ Outdated in weeks' },
      { id: 'e', kind: 'text', text: 'Launch 🚀' },
    ] } } }] }
    const root = lintDesign(cfg, 'saas').config.blocks[0].props.root as { children: { text: string }[] }
    expect(root.children.map((c) => c.text)).toEqual(['✓ Automatic thread parsing', '✕ Outdated in weeks', 'Launch'])
  })
  it('produces a structural signature that ignores text', () => {
    expect(structureSignature(base)[2]).toBe('composition:stack(column)[text:body,image]')
  })
})

describe('design directions', () => {
  it('honours a user-chosen direction', () => {
    expect(pickDirection('anything', 'brutalist').direction.id).toBe('brutalist')
  })
  it('samples different directions across seeds and never picks a misfit', () => {
    const picks = new Set<string>()
    for (let seed = 1; seed < 60; seed++) {
      const p = pickDirection('An admin dashboard for warehouse inventory', undefined, seed * 7919)
      picks.add(p.direction.id)
      expect(DESIGN_DIRECTIONS.find((d) => d.id === p.direction.id)!.misfit?.test('An admin dashboard for warehouse inventory') ?? false).toBe(false)
    }
    expect(picks.size).toBeGreaterThan(3)
  })
  it('puts the direction into the generation request', () => {
    const { text, pick } = buildGenerationUserText({ prompt: 'A ramen bar', direction: 'swiss', seed: 1 })
    expect(text).toContain('DESIGN DIRECTION: Swiss')
    expect(pick.source).toBe('user')
  })
})
