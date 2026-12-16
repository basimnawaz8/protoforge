import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { importStitchHtml } from '@/lib/stitch/import'
import { parseHtml, findAll } from '@/lib/stitch/html-parser'
import { resolveClasses, styleAt, parseTailwindConfig } from '@/lib/stitch/tailwind'
import { compositionCss } from '@/lib/composition/css'
import type { DesignNode } from '@/lib/composition/types'

const html = readFileSync(new URL('./fixtures/stitch-ramen.html', import.meta.url), 'utf8')

function all(n: DesignNode, out: DesignNode[] = []): DesignNode[] {
  out.push(n)
  n.children?.forEach((c) => all(c, out))
  return out
}

describe('Stitch HTML parser', () => {
  it('parses nested markup, void elements, entities and raw script text', () => {
    const doc = parseHtml('<div class="a"><p>A &amp; B<br>C</p><img src="x.png"><script>if (a < b) {}</script></div>')
    const p = findAll(doc, (e) => e.tag === 'p')[0]
    expect(p.children[0]).toEqual({ type: 'text', text: 'A & B' })
    expect(findAll(doc, (e) => e.tag === 'img')).toHaveLength(1)
    const script = findAll(doc, (e) => e.tag === 'script')[0]
    expect(script.children[0]).toEqual({ type: 'text', text: 'if (a < b) {}' })
  })

  it('closes unclosed paragraphs and list items', () => {
    const doc = parseHtml('<ul><li>One<li>Two</ul><p>a<div>b</div>')
    expect(findAll(doc, (e) => e.tag === 'li')).toHaveLength(2)
    expect(findAll(doc, (e) => e.tag === 'p')[0].children).toHaveLength(1)
  })
})

describe('Tailwind resolution', () => {
  const cfg = parseTailwindConfig([html], false)
  it('reads colours, nested colours, fonts and radii from tailwind.config without evaluating it', () => {
    expect(cfg.colors.primary).toBe('#c2410c')
    expect(cfg.colors.ink).toBe('#1f1a17')
    expect(cfg.colors['ink-600']).toBe('#5b524c')
    expect(cfg.fonts.display).toBe('Work Sans')
    expect(cfg.radius['']).toBe(4)
    expect(cfg.radius.xl).toBe(12)
  })
  it('resolves mobile-first breakpoints', () => {
    const r = resolveClasses(['grid', 'grid-cols-1', 'sm:grid-cols-2', 'lg:grid-cols-3', 'gap-4', 'px-4', 'md:px-10'], cfg)
    expect(styleAt(r, 'mobile').columns).toBe(1)
    expect(styleAt(r, 'tablet').columns).toBe(2)
    expect(styleAt(r, 'desktop').columns).toBe(3)
    expect(styleAt(r, 'mobile').pl).toBe(16)
    expect(styleAt(r, 'desktop').pl).toBe(40)
    expect(styleAt(r, 'desktop').gap).toBe(16)
  })
  it('resolves palette, config, arbitrary and opacity colours', () => {
    const r = resolveClasses(['bg-primary', 'text-white/90', 'border-[#e8e0d8]', 'text-slate-900'], cfg)
    expect(r.base.background).toBe('#c2410c')
    // Tailwind v4 palette (installed) converted from oklch; v3's slate-900 is #0f172a
    expect(r.base.color).toBe('#0f172b')
    expect(r.base.borderColor).toBe('#e8e0d8')
    expect(resolveClasses(['text-white/90'], cfg).base.color).toBe('rgba(255, 255, 255, 0.9)')
  })
  it('reports utilities it cannot map instead of ignoring them silently', () => {
    const r = resolveClasses(['bg-gradient-to-r', 'focus:ring-2', 'p-4'], cfg)
    expect(r.unmapped).toEqual(['bg-gradient-to-r', 'focus:ring-2'])
    expect(r.base.pt).toBe(16)
  })
})

describe('real Stitch output (captured from a live generation on 2026-12-17)', () => {
  const live = readFileSync(new URL('./fixtures/stitch-live-bakery.html', import.meta.url), 'utf8')
  const r = importStitchHtml(live)
  const nodes = r.blocks.flatMap((b) => all(b.props.root as DesignNode))

  it('reads Stitch named type sizes and spacing tokens from tailwind.config', () => {
    const cfg = parseTailwindConfig([live], false)
    expect(cfg.fontSizes?.['label-lg']).toEqual({ size: 14, lineHeightPx: 20, letterSpacing: 0.02, weight: 600 })
    expect(cfg.spacing?.['space-md']).toBe(16)
    const unmapped = r.report.unmappedClasses.map((c) => c.cls)
    for (const cls of ['text-label-lg', 'text-body-md', 'text-headline-sm', 'duration-200']) expect(unmapped).not.toContain(cls)
  })

  it('gives the brand link its headline style and keeps the page editable', () => {
    const brand = nodes.find((n) => n.text === 'Hearth & Crumb')!
    expect(brand.style?.size).toBe(24)
    expect(brand.style?.font).toBe('Newsreader')
    expect(r.blocks.length).toBeGreaterThanOrEqual(4)
    expect(r.report.editableNodes).toBeGreaterThan(80)
    expect(r.report.droppedNodes).toBe(0)
    expect(r.theme.bg0).toBe('#fff8f5')
    expect(r.theme.accent).toBe('#8d4b0d')
  })
})

describe('Stitch HTML to editable composition', () => {
  const result = importStitchHtml(html, { idPrefix: 'scr1' })
  const nodes = result.blocks.flatMap((b) => all(b.props.root as DesignNode))

  it('splits the screen into editable composition sections', () => {
    expect(result.blocks.length).toBeGreaterThanOrEqual(5)
    expect(result.blocks.every((b) => b.type === 'composition')).toBe(true)
    expect(new Set(result.blocks.map((b) => b.id)).size).toBe(result.blocks.length)
    expect(result.title).toBe('Tonkotsu Lane')
  })

  it('keeps text, headings and their typography', () => {
    const h1 = nodes.find((n) => n.kind === 'text' && n.level === 'h1')!
    expect(h1.text).toBe('Slow broth, eighteen hours')
    expect(h1.style?.weight).toBe(900)
    expect(h1.style?.color).toBe('#ffffff')
    expect(h1.style?.size).toBe(60) // md:text-6xl at desktop
    expect(h1.responsive?.mobile?.size).toBe(36) // text-4xl on phones
    expect(h1.style?.font).toBe('Work Sans')
    const serif = nodes.find((n) => n.text === 'Opening hours')!
    expect(serif.style?.font).toBe('Newsreader')
    expect(serif.style?.italic).toBe(true)
  })

  it('maps buttons and links with their colours, radius and icons', () => {
    const book = nodes.find((n) => n.kind === 'button' && n.text === 'Book a table')!
    expect(book.variant).toBe('solid')
    expect(book.style?.background).toBe('#c2410c')
    expect(book.style?.radius).toBe(8)
    expect(book.states?.hover?.background).toBeDefined()
    const menu = nodes.find((n) => n.kind === 'button' && n.text === 'See the menu')!
    expect(menu.icon).toBe('ArrowRight')
    expect(menu.href).toBe('#menu')
    const outline = nodes.find((n) => n.kind === 'button' && n.text === 'Find us')!
    expect(outline.variant).toBe('outline')
    const link = nodes.find((n) => n.kind === 'button' && n.text === 'Menu')!
    expect(link.variant).toBe('link')
    expect(link.style?.decoration).toBe('none')
  })

  it('keeps responsive visibility (desktop-only nav, phone-only menu button)', () => {
    const nav = nodes.find((n) => n.name === 'Navigation')!
    expect(nav.style?.hidden).toBeUndefined()
    expect(nav.responsive?.mobile?.hidden).toBe(true)
    const burger = nodes.find((n) => n.kind === 'button' && n.icon === 'List')!
    expect(burger.style?.hidden).toBe(true)
    expect(burger.responsive?.mobile?.hidden ?? burger.responsive?.tablet?.hidden).toBe(false)
  })

  it('turns a background-image hero into an image layer under editable content', () => {
    const layers = nodes.find((n) => n.kind === 'layers')!
    const [img, content] = layers.children!
    expect(img.kind).toBe('image')
    expect(img.src).toBe('https://lh3.googleusercontent.com/aida-public/example-ramen')
    expect(img.style?.overlayOpacity).toBe(0.3)
    expect(content.kind).toBe('stack')
    expect(layers.style?.minHeight).toBe(480)
  })

  it('keeps the grid and its breakpoints, images and Material icons', () => {
    const grid = nodes.find((n) => n.kind === 'grid' && n.style?.columns === 3)!
    expect(grid.responsive?.tablet?.columns).toBe(2)
    expect(grid.responsive?.mobile?.columns).toBe(1)
    const imgs = nodes.filter((n) => n.kind === 'image' && n.src?.includes('bowl'))
    expect(imgs).toHaveLength(3)
    expect(imgs.find((i) => i.alt === 'Spicy miso ramen')?.style?.aspectRatio).toBe('1/1')
    const icon = nodes.find((n) => n.kind === 'icon' && n.name === 'Icon ramen_dining')!
    expect(icon.icon).toBe('BowlFood')
    expect(icon.style?.iconSize).toBe(30)
    expect(icon.style?.color).toBe('#c2410c')
  })

  it('merges a label and its field into one input node', () => {
    const email = nodes.find((n) => n.kind === 'input' && n.inputType === 'email')!
    expect(email.label).toBe('Email')
    expect(email.placeholder).toBe('you@example.com')
    const select = nodes.find((n) => n.kind === 'input' && n.inputType === 'select')!
    expect(select.options).toEqual(['2 people', '4 people'])
  })

  it('keeps list markers', () => {
    expect(nodes.some((n) => n.text === '• Tuesday to Friday, 12:00 to 22:00')).toBe(true)
  })

  it('reports unsupported content and preserves it instead of dropping it', () => {
    const svg = nodes.find((n) => n.name === 'SVG graphic (preserved)')!
    expect(svg.src?.startsWith('data:image/svg+xml;base64,')).toBe(true)
    const video = nodes.find((n) => n.name === 'Unsupported: <video>')!
    expect(video.kind).toBe('shape')
    const tags = result.report.unsupported.map((u) => u.tag)
    expect(tags).toContain('svg')
    expect(tags).toContain('video')
    expect(result.report.unsupported.find((u) => u.tag === 'video')?.rawHtml).toContain('kitchen.mp4')
    expect(result.report.fallbackNodes).toBe(2)
    expect(result.report.flattenedInline).toBeGreaterThan(0) // the <strong> in the h1
    expect(nodes.some((n) => n.text === 'Screen reader only text')).toBe(false)
  })

  it('derives an editable theme from the page', () => {
    expect(result.theme.bg0).toBe('#f7f3ee')
    expect(result.theme.text0).toBe('#1f1a17')
    expect(result.theme.accent).toBe('#c2410c')
    // surface shades are mixes of background and text (regression: 6-digit hex was read as 3-digit)
    expect(result.theme.bg1).toBe('#f1ece8')
    expect(result.theme.fontSans).toBe('Work Sans')
    expect(result.fonts).toContain('Newsreader')
  })

  it('produces valid CSS for every section', () => {
    for (const b of result.blocks) {
      const css = compositionCss(b.id, b.props.root as DesignNode, result.theme)
      expect(css.length).toBeGreaterThan(20)
      expect(css).not.toContain('undefined')
    }
  })

  it('reports most nodes as editable', () => {
    expect(result.report.editableNodes).toBeGreaterThan(30)
    expect(result.report.droppedNodes).toBe(0)
  })
})
