import { describe, expect, it } from 'vitest'
import { sanitizeNodeTree } from '@/lib/composition/validate'
import { compositionCss, nodeClass } from '@/lib/composition/css'
import { duplicateNode, moveNode, removeNode, unwrapNode, updateNodeStyle, wrapNode, findNode, convertNode } from '@/lib/composition/tree'
import { compositionToHtml, preloadIconSvgs } from '@/lib/composition/export'
import { validateAndRepairSiteConfig } from '@/lib/schema-validator'
import { resolveIconName } from '@/lib/composition/icons'
import type { DesignNode } from '@/lib/composition/types'

const tree: DesignNode = {
  id: 'root', kind: 'grid', style: { columns: '7fr 5fr', gap: 40, paddingX: 64, paddingY: 96 },
  children: [
    { id: 'copy', kind: 'stack', style: { gap: 16 }, children: [
      { id: 'h', kind: 'text', level: 'display', text: 'Omakase by the river' },
      { id: 'b', kind: 'button', text: 'Reserve', icon: 'ArrowRight' },
    ] },
    { id: 'img', kind: 'image', src: 'https://example.com/a.jpg', alt: 'Counter', style: { overlay: 'bg0', overlayOpacity: 0.3 } },
  ],
}

describe('composition validation', () => {
  it('keeps a valid tree and drops unsafe values', () => {
    const raw = JSON.parse(JSON.stringify(tree))
    raw.children[1].src = 'javascript:alert(1)'
    raw.children[0].style.background = 'url(evil)'
    raw.children.push({ id: 'copy', kind: 'heading', text: 'dup id' })
    raw.children.push({ kind: 'icon', icon: 'not-an-icon-xyz' })
    const log = { repaired: 0, notes: [] as string[] }
    const out = sanitizeNodeTree(raw, log)!
    expect(out.children).toHaveLength(3)
    expect(out.children![1].src).toBe('')
    expect(out.children![0].style?.background).toBeUndefined()
    expect(out.children![2].kind).toBe('text')
    expect(out.children![2].id).not.toBe('copy')
    expect(log.repaired).toBeGreaterThan(0)
  })

  it('maps common icon names onto Phosphor', () => {
    expect(resolveIconName('arrow-right')).toBe('ArrowRight')
    expect(resolveIconName('LayoutDashboard')).toBe('SquaresFour')
    expect(resolveIconName('definitely-not-real')).toBeUndefined()
  })

  it('validates composition blocks inside a site config', () => {
    const { config } = validateAndRepairSiteConfig({ name: 'x', blocks: [{ id: 'c1', type: 'composition', props: { root: tree } }] })
    expect(config.blocks[0].type).toBe('composition')
    expect((config.blocks[0].props.root as DesignNode).children).toHaveLength(2)
  })
})

describe('composition css', () => {
  it('emits scoped rules and automatic phone rules', () => {
    const css = compositionCss('b1', tree, { typeScale: 1.5, density: 1 })
    expect(css).toContain(`.${nodeClass('b1', 'root')}{`)
    expect(css).toContain('grid-template-columns:7fr 5fr')
    expect(css).toMatch(/@container \(max-width: 639px\)\{[^}]*grid-template-columns:repeat\(1, minmax\(0, 1fr\)\)/)
    expect(css).not.toContain('url(')
  })
  it('writes breakpoint overrides separately from the base style', () => {
    const t = updateNodeStyle(tree, 'h', { size: 40 }, 'mobile')
    expect(findNode(t, 'h')!.style).toBeUndefined()
    expect(findNode(t, 'h')!.responsive?.mobile?.size).toBe(40)
  })
})

describe('tree operations', () => {
  it('duplicates, moves, wraps, unwraps, converts and removes', () => {
    const d = duplicateNode(tree, 'h')
    expect(findNode(d.root, d.newId!)!.text).toBe('Omakase by the river')
    const m = moveNode(tree, 'img', -1)
    expect(m.children![0].id).toBe('img')
    const w = wrapNode(tree, 'b')
    expect(findNode(w.root, w.newId!)!.children![0].id).toBe('b')
    const u = unwrapNode(w.root, w.newId!)
    expect(findNode(u, 'copy')!.children!.map((c) => c.id)).toEqual(['h', 'b'])
    expect(convertNode(tree, 'b', 'text').children![0].children![1].kind).toBe('text')
    expect(findNode(removeNode(tree, 'img'), 'img')).toBeUndefined()
  })
})

describe('composition export', () => {
  it('exports HTML with escaped text and inline icon SVG', async () => {
    const t = JSON.parse(JSON.stringify(tree))
    t.children[0].children[0].text = '<script>x</script>'
    const icons = await preloadIconSvgs({ name: 'x', blocks: [{ id: 'b1', type: 'composition', variant: 'default', props: { root: t } }] })
    const html = compositionToHtml({ id: 'b1', type: 'composition', variant: 'default', props: { root: t } }, undefined, icons)
    expect(html).not.toContain('<script>x')
    expect(html).toContain('<svg viewBox="0 0 256 256"')
    expect(html).toContain('pf-overlay')
  })
})
