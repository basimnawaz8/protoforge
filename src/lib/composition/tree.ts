import type { Breakpoint, DesignNode, NodeKind, NodeStyle } from './types'
import { CONTAINER_KINDS } from './types'

export const isContainer = (n: DesignNode | undefined) => !!n && CONTAINER_KINDS.includes(n.kind)

export function findNode(root: DesignNode, id: string): DesignNode | undefined {
  if (root.id === id) return root
  for (const c of root.children ?? []) {
    const f = findNode(c, id)
    if (f) return f
  }
  return undefined
}

/** Ancestors of `id` from the root down to the node itself, or [] if absent. */
export function pathTo(root: DesignNode, id: string): DesignNode[] {
  if (root.id === id) return [root]
  for (const c of root.children ?? []) {
    const p = pathTo(c, id)
    if (p.length) return [root, ...p]
  }
  return []
}

export function parentOf(root: DesignNode, id: string): DesignNode | undefined {
  const p = pathTo(root, id)
  return p.length > 1 ? p[p.length - 2] : undefined
}

function mapTree(root: DesignNode, fn: (n: DesignNode) => DesignNode): DesignNode {
  const next = fn(root)
  if (!next.children) return next
  return { ...next, children: next.children.map((c) => mapTree(c, fn)) }
}

export function collectIds(root: DesignNode, into = new Set<string>()): Set<string> {
  into.add(root.id)
  for (const c of root.children ?? []) collectIds(c, into)
  return into
}

export function uniqueId(kind: string, taken: Set<string>): string {
  let i = taken.size + 1
  let id = `${kind}-${i}`
  while (taken.has(id)) id = `${kind}-${++i}`
  taken.add(id)
  return id
}

/** Shallow patch of a node's content fields. */
export function updateNode(root: DesignNode, id: string, patch: Partial<DesignNode>): DesignNode {
  return mapTree(root, (n) => (n.id === id ? { ...n, ...patch } : n))
}

/**
 * Patch a node's style for a breakpoint. Desktop edits the base style; tablet
 * and mobile edits write overrides. A value of undefined removes the key.
 */
export function updateNodeStyle(root: DesignNode, id: string, patch: NodeStyle, bp: Breakpoint = 'desktop'): DesignNode {
  return mapTree(root, (n) => {
    if (n.id !== id) return n
    const apply = (base: NodeStyle | undefined) => {
      const out: NodeStyle = { ...(base ?? {}) }
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === '') delete (out as Record<string, unknown>)[k]
        else (out as Record<string, unknown>)[k] = v
      }
      return out
    }
    if (bp === 'desktop') return { ...n, style: apply(n.style) }
    const responsive = { ...(n.responsive ?? {}) }
    const next = apply(responsive[bp])
    if (Object.keys(next).length) responsive[bp] = next
    else delete responsive[bp]
    return { ...n, responsive }
  })
}

export function removeNode(root: DesignNode, id: string): DesignNode {
  if (root.id === id) return root // the root cannot be removed; delete the block instead
  return mapTree(root, (n) =>
    n.children?.some((c) => c.id === id) ? { ...n, children: n.children.filter((c) => c.id !== id) } : n,
  )
}

function cloneWithNewIds(node: DesignNode, taken: Set<string>): DesignNode {
  return {
    ...JSON.parse(JSON.stringify({ ...node, children: undefined })),
    id: uniqueId(node.kind, taken),
    children: node.children?.map((c) => cloneWithNewIds(c, taken)),
  }
}

export function duplicateNode(root: DesignNode, id: string): { root: DesignNode; newId?: string } {
  const parent = parentOf(root, id)
  if (!parent) return { root }
  const taken = collectIds(root)
  const src = findNode(root, id)!
  const copy = cloneWithNewIds(src, taken)
  const next = mapTree(root, (n) => {
    if (n.id !== parent.id) return n
    const i = n.children!.findIndex((c) => c.id === id)
    const children = [...n.children!]
    children.splice(i + 1, 0, copy)
    return { ...n, children }
  })
  return { root: next, newId: copy.id }
}

/** Moves a node one place earlier (-1) or later (+1) among its siblings. */
export function moveNode(root: DesignNode, id: string, delta: -1 | 1): DesignNode {
  const parent = parentOf(root, id)
  if (!parent) return root
  return mapTree(root, (n) => {
    if (n.id !== parent.id) return n
    const children = [...n.children!]
    const i = children.findIndex((c) => c.id === id)
    const j = i + delta
    if (j < 0 || j >= children.length) return n
    ;[children[i], children[j]] = [children[j], children[i]]
    return { ...n, children }
  })
}

/** Wraps a node in a new stack (group). */
export function wrapNode(root: DesignNode, id: string, kind: 'stack' | 'grid' | 'layers' = 'stack'): { root: DesignNode; newId?: string } {
  const parent = parentOf(root, id)
  if (!parent) return { root }
  const taken = collectIds(root)
  const groupId = uniqueId('group', taken)
  const next = mapTree(root, (n) => {
    if (n.id !== parent.id) return n
    return {
      ...n,
      children: n.children!.map((c) => (c.id === id ? { id: groupId, kind, name: 'Group', style: { gap: 12 }, children: [c] } : c)),
    }
  })
  return { root: next, newId: groupId }
}

/** Replaces a container with its children (ungroup). */
export function unwrapNode(root: DesignNode, id: string): DesignNode {
  const parent = parentOf(root, id)
  const node = findNode(root, id)
  if (!parent || !node || !isContainer(node)) return root
  return mapTree(root, (n) => {
    if (n.id !== parent.id) return n
    const children: DesignNode[] = []
    for (const c of n.children!) {
      if (c.id === id) children.push(...(c.children ?? []))
      else children.push(c)
    }
    return { ...n, children }
  })
}

export function insertChild(root: DesignNode, parentId: string, child: DesignNode, index?: number): DesignNode {
  return mapTree(root, (n) => {
    if (n.id !== parentId) return n
    const children = [...(n.children ?? [])]
    children.splice(index ?? children.length, 0, child)
    return { ...n, children }
  })
}

/** Starter node for "Add element". */
export function newNode(kind: NodeKind, taken: Set<string>): DesignNode {
  const id = uniqueId(kind, taken)
  switch (kind) {
    case 'text':
      return { id, kind, level: 'body', text: 'New text' }
    case 'image':
      return { id, kind, src: '', alt: 'Describe this image', style: { aspectRatio: '4/3' } }
    case 'button':
      return { id, kind, text: 'Button label' }
    case 'icon':
      return { id, kind, icon: 'Circle' }
    case 'shape':
      return { id, kind, style: { height: 80, background: 'bg3' } }
    case 'divider':
      return { id, kind }
    case 'input':
      return { id, kind, label: 'Label', placeholder: '', inputType: 'text' }
    case 'grid':
      return { id, kind, style: { columns: 2, gap: 16 }, children: [] }
    case 'layers':
      return { id, kind, style: { minHeight: 240 }, children: [] }
    default:
      return { id, kind: 'stack', style: { gap: 12 }, children: [] }
  }
}

/** Changes a node's kind while keeping what still makes sense (text, style). */
export function convertNode(root: DesignNode, id: string, kind: NodeKind): DesignNode {
  return mapTree(root, (n) => {
    if (n.id !== id) return n
    const next: DesignNode = { id: n.id, kind, name: n.name, style: n.style, responsive: n.responsive }
    if (CONTAINER_KINDS.includes(kind)) next.children = n.children ?? []
    if (kind === 'text' || kind === 'button') next.text = n.text ?? n.label ?? ''
    if (kind === 'text') next.level = n.level ?? 'body'
    if (kind === 'image') {
      next.src = n.src ?? ''
      next.alt = n.alt ?? n.text ?? ''
    }
    if (kind === 'icon') next.icon = n.icon ?? 'Circle'
    return next
  })
}

/** Human label for the layers tree. */
export function nodeLabel(n: DesignNode): string {
  if (n.name) return n.name
  if (n.kind === 'text') return (n.text ?? '').slice(0, 28) || `Text (${n.level ?? 'body'})`
  if (n.kind === 'button') return `Button: ${(n.text ?? '').slice(0, 20)}`
  if (n.kind === 'image') return `Image${n.alt ? `: ${n.alt.slice(0, 20)}` : ''}`
  if (n.kind === 'icon') return `Icon: ${n.icon ?? ''}`
  return n.kind[0].toUpperCase() + n.kind.slice(1)
}
