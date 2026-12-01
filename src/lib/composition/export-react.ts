import type { BlockConfig, ThemeConfig } from '@/blocks/types'
import type { DesignNode } from './types'
import { compositionCss, hasOverlay, nodeClass } from './css'
import { resolveIconName } from './icons'

const jsxText = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/{/g, '&#123;')
    .replace(/}/g, '&#125;')
const attr = (s: unknown) => JSON.stringify(String(s ?? ''))

export function collectIconNames(node: DesignNode, out = new Set<string>()): Set<string> {
  const n = node.icon ? resolveIconName(node.icon) : undefined
  if (n) out.add(n)
  for (const c of node.children ?? []) collectIconNames(c, out)
  return out
}

function iconJsx(node: DesignNode): string {
  const n = resolveIconName(node.icon)
  return n ? `<${n} weight=${attr(node.iconWeight ?? 'regular')} aria-hidden="true" />` : ''
}

function nodeJsx(blockId: string, node: DesignNode, indent: string): string {
  const cls = `className=${attr(nodeClass(blockId, node.id))}`
  const next = indent + '  '
  switch (node.kind) {
    case 'stack':
    case 'grid':
    case 'layers':
      return `${indent}<div ${cls}>\n${(node.children ?? []).map((c) => nodeJsx(blockId, c, next)).join('\n')}\n${indent}</div>`
    case 'text': {
      const level = node.level ?? 'body'
      const tag = node.tag ?? (level === 'display' || level === 'h1' ? 'h1' : level === 'h2' ? 'h2' : level === 'h3' ? 'h3' : level === 'h4' ? 'h4' : level === 'quote' ? 'blockquote' : 'p')
      return `${indent}<${tag} ${cls}>${jsxText(node.text)}</${tag}>`
    }
    case 'image':
      if (!node.src) return `${indent}<div ${cls} role="img" aria-label=${attr(node.alt || 'Image placeholder')} />`
      if (hasOverlay(node)) return `${indent}<div ${cls}><img src=${attr(node.src)} alt=${attr(node.alt)} /><div className="pf-overlay" /></div>`
      return `${indent}<img ${cls} src=${attr(node.src)} alt=${attr(node.alt)} />`
    case 'button': {
      const inner = `<span>${jsxText(node.text)}</span>${node.icon ? iconJsx(node) : ''}`
      return node.href ? `${indent}<a ${cls} href=${attr(node.href)}>${inner}</a>` : `${indent}<button ${cls} type="button"${node.disabled ? ' disabled' : ''}>${inner}</button>`
    }
    case 'icon':
      return `${indent}<span ${cls}>${iconJsx(node)}</span>`
    case 'shape':
      return `${indent}<div ${cls} aria-hidden="true" />`
    case 'divider':
      return `${indent}<hr ${cls} />`
    case 'input': {
      const fid = `${nodeClass(blockId, node.id)}-field`
      const field =
        node.inputType === 'textarea'
          ? `<textarea id=${attr(fid)} rows={4} placeholder=${attr(node.placeholder)} />`
          : node.inputType === 'select'
            ? `<select id=${attr(fid)}>${(node.options ?? []).map((o) => `<option>${jsxText(o)}</option>`).join('')}</select>`
            : `<input id=${attr(fid)} type=${attr(node.inputType ?? 'text')} placeholder=${attr(node.placeholder)} />`
      return `${indent}<div ${cls}>${node.label ? `<label htmlFor=${attr(fid)}>${jsxText(node.label)}</label>` : ''}${field}</div>`
    }
    default:
      return ''
  }
}

export function compositionToTsx(block: BlockConfig, theme: Partial<ThemeConfig> | undefined): string {
  const root = block.props.root as DesignNode | undefined
  if (!root) return ''
  const css = compositionCss(block.id, root, theme).replace(/`/g, '\\`').replace(/\$\{/g, '\\${')
  return `
      {/* Composition: ${jsxText((root.name ?? block.id).replace(/\*\//g, ''))} */}
      <section className="pf-comp">
        <style>{\`${css}\`}</style>
${nodeJsx(block.id, root, '        ')}
      </section>
`
}
