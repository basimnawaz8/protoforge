import type { DesignNode } from '@/lib/composition/types'
import { canDrop, findNode, isContainer, parentOf } from '@/lib/composition/tree'
import { blockById, type DropTarget } from './node-actions'

/**
 * Finds where a dragged element would land under the pointer, using the
 * rendered DOM for geometry and the composition tree for validity.
 */
export interface DropIndicator {
  /** A line between siblings, or a box for an empty container. */
  kind: 'line' | 'box'
  x: number
  y: number
  w: number
  h: number
}

export interface DropResult extends DropTarget {
  indicator: DropIndicator
}

const EDGE = 10

type Axis = 'row' | 'column' | 'grid' | 'overlap'

function axisOf(el: HTMLElement, node: DesignNode): Axis {
  if (node.kind === 'layers') return 'overlap'
  const cs = getComputedStyle(el)
  if (cs.display.includes('grid')) return 'grid'
  if (cs.display.includes('flex') && cs.flexDirection.startsWith('row')) return 'row'
  return 'column'
}

function childEls(containerEl: HTMLElement, excludeEl?: Element | null): HTMLElement[] {
  return Array.from(containerEl.children).filter(
    (c): c is HTMLElement => c instanceof HTMLElement && !!c.dataset.nodeId && c !== excludeEl,
  )
}

function insertionBefore(els: HTMLElement[], axis: Axis, x: number, y: number): HTMLElement | undefined {
  for (const el of els) {
    const r = el.getBoundingClientRect()
    if (axis === 'row' && x < r.left + r.width / 2) return el
    if (axis === 'column' && y < r.top + r.height / 2) return el
    if (axis === 'grid' && (y < r.top || (y <= r.bottom && x < r.left + r.width / 2))) return el
  }
  return undefined
}

function lineFor(containerEl: HTMLElement, els: HTMLElement[], before: HTMLElement | undefined, axis: Axis): DropIndicator {
  const c = containerEl.getBoundingClientRect()
  if (els.length === 0 || axis === 'overlap') return { kind: 'box', x: c.left, y: c.top, w: c.width, h: c.height }
  const ref = before ?? els[els.length - 1]
  const r = ref.getBoundingClientRect()
  const atEnd = !before
  if (axis === 'row' || axis === 'grid') {
    const x = atEnd ? r.right : r.left
    return { kind: 'line', x: x - 1, y: r.top, w: 2, h: r.height }
  }
  const y = atEnd ? r.bottom : r.top
  return { kind: 'line', x: c.left, y: y - 1, w: c.width, h: 2 }
}

/**
 * @param dragged the element being moved (to skip it in hit-testing), or null
 *   when a new element is dragged in from the library.
 */
export function computeDrop(x: number, y: number, dragged: { blockId: string; nodeId: string; el?: Element | null } | null): DropResult | null {
  const stack = document.elementsFromPoint(x, y)
  let hoverEl: HTMLElement | null = null
  for (const el of stack) {
    if (!(el instanceof HTMLElement)) continue
    if (el.closest('[data-pf-overlay]')) continue
    if (dragged?.el && (el === dragged.el || dragged.el.contains(el))) continue
    const n = el.closest<HTMLElement>('[data-node-id]')
    if (n && n.closest('.pf-comp[data-block-id]') && !(dragged?.el && dragged.el.contains(n))) {
      hoverEl = n
      break
    }
  }
  if (!hoverEl) return null
  const comp = hoverEl.closest<HTMLElement>('.pf-comp[data-block-id]')!
  const blockId = comp.dataset.blockId!
  const block = blockById(blockId)
  if (!block || block.type !== 'composition') return null
  const root = block.props.root as DesignNode
  const hoverNode = findNode(root, hoverEl.dataset.nodeId!)
  if (!hoverNode) return null
  const sameBlock = dragged?.blockId === blockId
  const valid = (parentId: string) => (sameBlock ? canDrop(root, parentId, dragged!.nodeId) : canDrop(root, parentId))

  const r = hoverEl.getBoundingClientRect()
  const nearEdge = x < r.left + EDGE || x > r.right - EDGE || y < r.top + EDGE || y > r.bottom - EDGE
  const intoContainer = isContainer(hoverNode) && (!nearEdge || hoverNode.id === root.id || (hoverNode.children?.length ?? 0) === 0)

  if (intoContainer && valid(hoverNode.id)) {
    const axis = axisOf(hoverEl, hoverNode)
    const els = childEls(hoverEl, dragged?.el)
    const before = axis === 'overlap' ? undefined : insertionBefore(els, axis, x, y)
    const index = before ? hoverNode.children!.findIndex((c) => c.id === before.dataset.nodeId) : (hoverNode.children?.length ?? 0)
    return { blockId, parentId: hoverNode.id, index, indicator: lineFor(hoverEl, els, before, axis) }
  }

  // Place next to the hovered element, inside its parent
  const parent = parentOf(root, hoverNode.id)
  if (!parent || !valid(parent.id)) return null
  const parentEl = hoverEl.parentElement?.closest<HTMLElement>('[data-node-id]')
  if (!parentEl) return null
  const axis = axisOf(parentEl, parent)
  const els = childEls(parentEl, dragged?.el)
  const i = parent.children!.findIndex((c) => c.id === hoverNode.id)
  const after = axis === 'row' || axis === 'grid' ? x > r.left + r.width / 2 : y > r.top + r.height / 2
  const index = axis === 'overlap' ? parent.children!.length : after ? i + 1 : i
  const beforeId = parent.children![index]?.id
  const before = els.find((e) => e.dataset.nodeId === beforeId)
  return { blockId, parentId: parent.id, index, indicator: lineFor(parentEl, els, before, axis) }
}

/** Where a section dragged by its handle (or from the library) lands between sections. */
export function computeSectionDrop(x: number, y: number, excludeId?: string): { beforeId: string | null; indicator: DropIndicator } | null {
  // Sections in the column under the pointer (an app shell puts the rail beside the content)
  const wrappers = Array.from(document.querySelectorAll<HTMLElement>('[data-section-id]')).filter((w) => {
    const r = w.getBoundingClientRect()
    return x >= r.left && x <= r.right
  })
  const visible = wrappers.filter((w) => w.dataset.sectionId !== excludeId)
  if (visible.length === 0) return null
  for (const w of visible) {
    const r = w.getBoundingClientRect()
    if (y < r.top + r.height / 2) return { beforeId: w.dataset.sectionId!, indicator: { kind: 'line', x: r.left, y: r.top - 1, w: r.width, h: 2 } }
  }
  const r = visible[visible.length - 1].getBoundingClientRect()
  return { beforeId: null, indicator: { kind: 'line', x: r.left, y: r.bottom - 1, w: r.width, h: 2 } }
}
