import type { BlockConfig } from '@/blocks/types'
import type { Breakpoint, DesignNode, NodeKind } from '@/lib/composition/types'
import {
  canDrop, cloneWithNewIds, collectIds, detachNode, duplicateNode, findNode, insertChild, isContainer, moveNode, moveNodeTo, newNode,
  parentOf, remapClashingIds, removeNode, shiftLayer, unwrapNode, updateNode, wrapNode,
} from '@/lib/composition/tree'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'

/**
 * Element actions shared by the canvas (drag, resize, context menu), the
 * keyboard shortcuts and the inspector. Every action edits the composition
 * tree in the config store, so it is persisted and undoable.
 */

export interface NodeRef {
  block: BlockConfig
  root: DesignNode
  node: DesignNode
}

export function blockById(id: string | null | undefined): BlockConfig | undefined {
  if (!id) return undefined
  return useConfigStore.getState().getActivePageBlocks().find((b) => b.id === id)
}

export function selectedRef(): NodeRef | undefined {
  const { selectedBlockId, selectedNodeId } = useEditorStore.getState()
  const block = blockById(selectedBlockId)
  if (!block || block.type !== 'composition' || !selectedNodeId) return undefined
  const root = block.props.root as DesignNode
  const node = findNode(root, selectedNodeId)
  return node ? { block, root, node } : undefined
}

export function currentBreakpoint(): Breakpoint {
  return useEditorStore.getState().viewport as Breakpoint
}

const commit = (blockId: string, root: DesignNode, coalesceKey?: string) =>
  useConfigStore.getState().updateBlockProps(blockId, { root }, coalesceKey)
const select = (blockId: string, nodeId: string | null) => useEditorStore.getState().selectNode(blockId, nodeId)

// Clipboard lives for the browser tab; it holds a deep copy, never a reference.
let clipboard: DesignNode | null = null
export const hasClipboard = () => clipboard !== null

export const nodeActions = {
  duplicate(ref = selectedRef()) {
    if (!ref || ref.node.id === ref.root.id) return false
    const r = duplicateNode(ref.root, ref.node.id)
    commit(ref.block.id, r.root)
    if (r.newId) select(ref.block.id, r.newId)
    return true
  },
  remove(ref = selectedRef()) {
    if (!ref || ref.node.id === ref.root.id) return false
    const parent = parentOf(ref.root, ref.node.id)
    commit(ref.block.id, removeNode(ref.root, ref.node.id))
    select(ref.block.id, parent?.id ?? null)
    return true
  },
  copy(ref = selectedRef()) {
    if (!ref) return false
    clipboard = JSON.parse(JSON.stringify(ref.node))
    return true
  },
  cut(ref = selectedRef()) {
    if (!ref || ref.node.id === ref.root.id) return false
    nodeActions.copy(ref)
    return nodeActions.remove(ref)
  },
  /** Pastes into the selected container, or after the selected element. */
  paste(ref = selectedRef()) {
    if (!ref || !clipboard) return false
    const taken = collectIds(ref.root)
    const copy = cloneWithNewIds(clipboard, taken)
    let parentId: string
    let index: number | undefined
    if (isContainer(ref.node)) parentId = ref.node.id
    else {
      const parent = parentOf(ref.root, ref.node.id)
      if (!parent) return false
      parentId = parent.id
      index = parent.children!.findIndex((c) => c.id === ref.node.id) + 1
    }
    commit(ref.block.id, insertChild(ref.root, parentId, copy, index))
    select(ref.block.id, copy.id)
    return true
  },
  group(ref = selectedRef()) {
    if (!ref || ref.node.id === ref.root.id) return false
    const r = wrapNode(ref.root, ref.node.id)
    commit(ref.block.id, r.root)
    if (r.newId) select(ref.block.id, r.newId)
    return true
  },
  ungroup(ref = selectedRef()) {
    if (!ref || ref.node.id === ref.root.id || !isContainer(ref.node)) return false
    const parent = parentOf(ref.root, ref.node.id)
    commit(ref.block.id, unwrapNode(ref.root, ref.node.id))
    select(ref.block.id, parent?.id ?? null)
    return true
  },
  rename(name: string, ref = selectedRef()) {
    if (!ref) return false
    commit(ref.block.id, updateNode(ref.root, ref.node.id, { name: name.trim() || undefined }))
    return true
  },
  /** Paints the element above (+1) or below (-1) its siblings. */
  layer(delta: -1 | 1, ref = selectedRef()) {
    if (!ref || ref.node.id === ref.root.id) return false
    commit(ref.block.id, shiftLayer(ref.root, ref.node.id, delta))
    return true
  },
  /** Keyboard reorder among siblings (the canvas drag is the main way to move). */
  reorder(delta: -1 | 1, ref = selectedRef()) {
    if (!ref || ref.node.id === ref.root.id) return false
    commit(ref.block.id, moveNode(ref.root, ref.node.id, delta))
    return true
  },
  selectParent(ref = selectedRef()) {
    if (!ref) return false
    const parent = parentOf(ref.root, ref.node.id)
    if (parent) select(ref.block.id, parent.id)
    else useEditorStore.getState().selectBlock(ref.block.id)
    return true
  },
}

export interface DropTarget {
  blockId: string
  parentId: string
  /** Position among the parent's children as they are before the move. */
  index: number
}

/** Moves an element to a drop target, within one section or between sections. */
export function moveToTarget(fromBlockId: string, nodeId: string, target: DropTarget): boolean {
  const from = blockById(fromBlockId)
  const to = blockById(target.blockId)
  if (!from || !to || from.type !== 'composition' || to.type !== 'composition') return false
  const fromRoot = from.props.root as DesignNode
  if (nodeId === fromRoot.id) return false
  if (from.id === to.id) {
    if (!canDrop(fromRoot, target.parentId, nodeId)) return false
    const next = moveNodeTo(fromRoot, nodeId, target.parentId, target.index)
    if (next === fromRoot) return false
    commit(from.id, next)
    select(from.id, nodeId)
    return true
  }
  const toRoot = to.props.root as DesignNode
  if (!canDrop(toRoot, target.parentId)) return false
  const { root: nextFrom, node } = detachNode(fromRoot, nodeId)
  if (!node) return false
  const moved = remapClashingIds(node, collectIds(toRoot))
  const nextTo = insertChild(toRoot, target.parentId, moved, target.index)
  useConfigStore.getState().updateManyBlockProps(
    [
      { id: from.id, props: { root: nextFrom } },
      { id: to.id, props: { root: nextTo } },
    ],
    'Move element between sections',
  )
  select(to.id, moved.id)
  return true
}

/** Inserts a new element from the element library at a drop target. */
export function insertNewAt(kind: NodeKind, target: DropTarget): boolean {
  const block = blockById(target.blockId)
  if (!block || block.type !== 'composition') return false
  const root = block.props.root as DesignNode
  if (!canDrop(root, target.parentId)) return false
  const node = newNode(kind, collectIds(root))
  commit(block.id, insertChild(root, target.parentId, node, target.index))
  select(block.id, node.id)
  return true
}
