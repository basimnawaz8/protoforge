import { Fragment, isValidElement, type ReactNode } from 'react'
import type { BlockConfig, SiteConfig, ThemeConfig } from '@/blocks/types'
import type { DesignNode } from './types'
import { compositionCss, hasOverlay, nodeClass } from './css'
import { loadIcon, resolveIconName } from './icons'

const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())

/** Serialises the small React element trees Phosphor uses for icon paths. */
function elementToSvg(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (Array.isArray(node)) return node.map(elementToSvg).join('')
  if (typeof node === 'string' || typeof node === 'number') return esc(node)
  if (!isValidElement(node)) return ''
  const { children, ...rest } = (node.props ?? {}) as Record<string, unknown>
  const inner = elementToSvg(children as ReactNode)
  if (node.type === Fragment) return inner
  if (typeof node.type !== 'string') return inner
  const attrs = Object.entries(rest)
    .filter(([, v]) => v !== undefined && v !== null && typeof v !== 'object' && typeof v !== 'function')
    .map(([k, v]) => ` ${kebab(k)}="${esc(v)}"`)
    .join('')
  return `<${node.type}${attrs}>${inner}</${node.type}>`
}

function walkIcons(node: DesignNode, out: Set<string>) {
  if (node.icon) out.add(`${resolveIconName(node.icon) ?? node.icon}|${node.iconWeight ?? 'regular'}`)
  for (const c of node.children ?? []) walkIcons(c, out)
}

/** Loads every icon used by composition blocks and returns their SVG markup keyed by "Name|weight". */
export async function preloadIconSvgs(config: SiteConfig): Promise<Map<string, string>> {
  const keys = new Set<string>()
  const blocks = [...(config.pages?.flatMap((p) => p.blocks) ?? []), ...config.blocks]
  for (const b of blocks) if (b.type === 'composition' && b.props.root) walkIcons(b.props.root as DesignNode, keys)
  const out = new Map<string, string>()
  await Promise.all(
    [...keys].map(async (key) => {
      const [name, weight] = key.split('|')
      const defs = await loadIcon(name)
      const el = defs?.get(weight) ?? defs?.get('regular')
      if (el) out.set(key, `<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${elementToSvg(el)}</svg>`)
    }),
  )
  return out
}

function iconSvg(node: DesignNode, icons: Map<string, string>): string {
  const key = `${resolveIconName(node.icon) ?? node.icon}|${node.iconWeight ?? 'regular'}`
  return icons.get(key) ?? ''
}

function nodeHtml(blockId: string, node: DesignNode, icons: Map<string, string>): string {
  const cls = nodeClass(blockId, node.id)
  switch (node.kind) {
    case 'stack':
    case 'grid':
    case 'layers':
      return `<div class="${cls}">${(node.children ?? []).map((c) => nodeHtml(blockId, c, icons)).join('')}</div>`
    case 'text': {
      const level = node.level ?? 'body'
      const tag = node.tag ?? (level === 'display' || level === 'h1' ? 'h1' : level === 'h2' ? 'h2' : level === 'h3' ? 'h3' : level === 'h4' ? 'h4' : level === 'quote' ? 'blockquote' : 'p')
      return `<${tag} class="${cls}">${esc(node.text)}</${tag}>`
    }
    case 'image':
      if (!node.src) return `<div class="${cls}" role="img" aria-label="${esc(node.alt || 'Image placeholder')}"></div>`
      if (hasOverlay(node)) return `<div class="${cls}"><img src="${esc(node.src)}" alt="${esc(node.alt)}" loading="lazy"><div class="pf-overlay"></div></div>`
      return `<img class="${cls}" src="${esc(node.src)}" alt="${esc(node.alt)}" loading="lazy">`
    case 'button': {
      const inner = `<span>${esc(node.text)}</span>${node.icon ? iconSvg(node, icons) : ''}`
      return node.href
        ? `<a class="${cls}" href="${esc(node.href)}">${inner}</a>`
        : `<button class="${cls}" type="button"${node.disabled ? ' disabled' : ''}>${inner}</button>`
    }
    case 'icon':
      return `<span class="${cls}"${node.alt ? ` role="img" aria-label="${esc(node.alt)}"` : ''}>${iconSvg(node, icons)}</span>`
    case 'shape':
      return `<div class="${cls}" aria-hidden="true"></div>`
    case 'divider':
      return `<hr class="${cls}">`
    case 'input': {
      const fid = `${cls}-field`
      const dis = node.disabled ? ' disabled' : ''
      const field =
        node.inputType === 'textarea'
          ? `<textarea id="${fid}" rows="4" placeholder="${esc(node.placeholder)}"${dis}></textarea>`
          : node.inputType === 'select'
            ? `<select id="${fid}"${dis}>${(node.options ?? []).map((o) => `<option>${esc(o)}</option>`).join('')}</select>`
            : `<input id="${fid}" type="${esc(node.inputType ?? 'text')}" placeholder="${esc(node.placeholder)}"${dis}>`
      return `<div class="${cls}">${node.label ? `<label for="${fid}">${esc(node.label)}</label>` : ''}${field}</div>`
    }
    default:
      return ''
  }
}

/** Static HTML for one composition block, including its scoped stylesheet. */
export function compositionToHtml(block: BlockConfig, theme: Partial<ThemeConfig> | undefined, icons: Map<string, string> = new Map()): string {
  const root = block.props.root as DesignNode | undefined
  if (!root) return ''
  return `<section class="pf-comp" data-block="${esc(block.id)}"><style>${compositionCss(block.id, root, theme)}</style>${nodeHtml(block.id, root, icons)}</section>`
}
