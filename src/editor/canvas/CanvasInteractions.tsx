import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { DesignNode, NodeKind, NodeStyle } from '@/lib/composition/types'
import { findNode, nodeLabel, parentOf, updateNodeStyle } from '@/lib/composition/tree'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { blockById, currentBreakpoint, insertNewAt, moveToTarget, selectedRef } from './node-actions'
import { computeDrop, computeSectionDrop, type DropIndicator } from './drop-target'
import { NodeContextMenu } from './NodeContextMenu'
import { createBlock } from './library'
import type { BlockType } from '@/blocks/types'

import { BLOCK_DRAG_TYPE, NODE_DRAG_TYPE, moveSectionBefore } from './section-move'

/** Direct manipulation on the canvas. See docs/ARCHITECTURE.md, "Canvas interaction". */
type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
const HANDLES: Handle[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']
const DRAG_THRESHOLD = 5
const MIN_SIZE = 16
const MAX_HEIGHT = 2400
const GRID = 4
const SNAP = 6

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect()
  return { x: r.left, y: r.top, w: r.width, h: r.height }
}

function nodeEl(blockId: string, nodeId: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`.pf-comp[data-block-id="${CSS.escape(blockId)}"] [data-node-id="${CSS.escape(nodeId)}"]`)
}

/** Content box width of an element (what a child can fill). */
function contentWidth(el: HTMLElement): number {
  const cs = getComputedStyle(el)
  return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
}

/** Equal-track grid info for layout-aware resizing (spans instead of pixels). */
function gridInfo(parentEl: HTMLElement): { tracks: number; colW: number; gap: number } | null {
  const cs = getComputedStyle(parentEl)
  if (!cs.display.includes('grid')) return null
  const tracks = cs.gridTemplateColumns.split(' ').filter(Boolean).map(parseFloat)
  if (tracks.length < 2) return null
  const equal = tracks.every((t) => Math.abs(t - tracks[0]) < 1)
  if (!equal) return null
  return { tracks: tracks.length, colW: tracks[0], gap: parseFloat(cs.columnGap) || 0 }
}

interface ResizeState {
  handle: Handle
  blockId: string
  nodeId: string
  startX: number
  startY: number
  start: Rect
  maxW: number
  grid: { tracks: number; colW: number; gap: number } | null
  siblingWidths: number[]
  key: string
}

interface MoveState {
  blockId: string
  nodeId: string
  el: HTMLElement
  startX: number
  startY: number
  active: boolean
  label: string
}

export function CanvasInteractions() {
  const previewMode = useEditorStore((s) => s.previewMode)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const viewport = useEditorStore((s) => s.viewport)
  const config = useConfigStore((s) => s.config)
  const [frame, setFrame] = useState<Rect | null>(null)
  const [indicator, setIndicator] = useState<DropIndicator | null>(null)
  const [badge, setBadge] = useState<{ x: number; y: number; text: string } | null>(null)
  const [guide, setGuide] = useState<Rect | null>(null)
  const [ghost, setGhost] = useState<{ x: number; y: number; text: string } | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const resizeRef = useRef<ResizeState | null>(null)
  const moveRef = useRef<MoveState | null>(null)

  const selectedNode = (() => {
    const b = blockById(selectedBlockId)
    if (!b || b.type !== 'composition' || !selectedNodeId) return undefined
    return findNode(b.props.root as DesignNode, selectedNodeId)
  })()
  const isRoot = (() => {
    const b = blockById(selectedBlockId)
    return !!b && (b.props.root as DesignNode | undefined)?.id === selectedNodeId
  })()

  // Keep the selection frame on the element while the page scrolls, reflows or is edited.
  useEffect(() => {
    if (previewMode || !selectedBlockId || !selectedNodeId) return
    let raf = 0
    let last = ''
    const tick = () => {
      const el = nodeEl(selectedBlockId, selectedNodeId)
      const r = el ? rectOf(el) : null
      const sig = r ? `${r.x}|${r.y}|${r.w}|${r.h}` : ''
      if (sig !== last) {
        last = sig
        setFrame(r)
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [previewMode, selectedBlockId, selectedNodeId, config])

  // ---------- resize ----------
  const onHandleDown = (handle: Handle) => (e: React.PointerEvent) => {
    const ref = selectedRef()
    if (!ref || e.button !== 0) return
    const el = nodeEl(ref.block.id, ref.node.id)
    const parentEl = el?.parentElement?.closest<HTMLElement>('[data-node-id]')
    if (!el) return
    e.preventDefault()
    e.stopPropagation()
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    const absolute = getComputedStyle(el).position === 'absolute'
    const siblings = parentEl ? Array.from(parentEl.children).filter((c) => c !== el && c instanceof HTMLElement && c.dataset.nodeId) : []
    resizeRef.current = {
      handle,
      blockId: ref.block.id,
      nodeId: ref.node.id,
      startX: e.clientX,
      startY: e.clientY,
      start: rectOf(el),
      maxW: parentEl && !absolute ? contentWidth(parentEl) : 4000,
      grid: parentEl && !absolute ? gridInfo(parentEl) : null,
      siblingWidths: siblings.map((s) => Math.round(s.getBoundingClientRect().width)),
      key: `gesture:resize:${ref.block.id}:${ref.node.id}:${Date.now()}`,
    }
  }

  const onHandleMove = (e: React.PointerEvent) => {
    const st = resizeRef.current
    if (!st) return
    const block = blockById(st.blockId)
    if (!block) return
    const root = block.props.root as DesignNode
    const node = findNode(root, st.nodeId)
    if (!node) return
    const dx = e.clientX - st.startX
    const dy = e.clientY - st.startY
    const horiz = st.handle.includes('e') ? 1 : st.handle.includes('w') ? -1 : 0
    const vert = st.handle.includes('s') ? 1 : st.handle.includes('n') ? -1 : 0
    const snap = !e.altKey
    const patch: NodeStyle = {}
    const labels: string[] = []
    let guideRect: Rect | null = null

    if (horiz) {
      let w = Math.max(MIN_SIZE, Math.min(st.maxW, st.start.w + horiz * dx))
      if (st.grid) {
        // Inside an equal-column grid: resize by whole columns
        const span = Math.max(1, Math.min(st.grid.tracks, Math.round((w + st.grid.gap) / (st.grid.colW + st.grid.gap))))
        patch.colSpan = span === 1 ? undefined : span
        patch.width = undefined
        labels.push(`Span ${span} of ${st.grid.tracks}`)
      } else {
        if (snap) {
          w = Math.round(w / GRID) * GRID
          const match = st.siblingWidths.find((sw) => Math.abs(sw - w) <= SNAP)
          if (match) {
            w = match
            guideRect = { x: st.start.x + (horiz > 0 ? w : st.start.w - w), y: st.start.y - 40, w: 1, h: st.start.h + 80 }
          }
        }
        if (snap && st.maxW - w <= SNAP) {
          patch.width = 'full'
          labels.push('W fill')
        } else {
          patch.width = `${Math.round(w)}px`
          labels.push(`W ${Math.round(w)}`)
        }
      }
    }
    if (vert) {
      let h = Math.max(MIN_SIZE, Math.min(MAX_HEIGHT, st.start.h + vert * dy))
      if (snap) h = Math.round(h / GRID) * GRID
      // Text keeps growing with its content; containers and media take a fixed height.
      if (node.kind === 'text' || node.kind === 'button' || node.kind === 'input') patch.minHeight = `${h}px`
      else patch.height = `${h}px`
      labels.push(`H ${Math.round(h)}`)
    }
    const next = updateNodeStyle(root, st.nodeId, patch, currentBreakpoint())
    useConfigStore.getState().updateBlockProps(st.blockId, { root: next }, st.key)
    setBadge({ x: e.clientX + 14, y: e.clientY + 14, text: labels.join('  ') + (currentBreakpoint() !== 'desktop' ? `  (${currentBreakpoint()} only)` : '') })
    setGuide(guideRect)
  }

  const onHandleUp = (e: React.PointerEvent) => {
    if (!resizeRef.current) return
    ;(e.target as HTMLElement).releasePointerCapture?.(e.pointerId)
    resizeRef.current = null
    setBadge(null)
    setGuide(null)
  }

  // ---------- move (pointer drag of an element) ----------
  const endMove = useCallback(() => {
    const st = moveRef.current
    moveRef.current = null
    if (st?.el) st.el.style.opacity = ''
    document.body.style.cursor = ''
    setIndicator(null)
    setGhost(null)
  }, [])

  useEffect(() => {
    if (previewMode) return
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || e.altKey) return
      const t = e.target as HTMLElement
      if (t.closest('[data-pf-overlay]') || t.isContentEditable || t.closest('input,textarea,select')) return
      const el = t.closest<HTMLElement>('[data-node-id]')
      const comp = el?.closest<HTMLElement>('.pf-comp[data-block-id]')
      if (!el || !comp) return
      const blockId = comp.dataset.blockId!
      const block = blockById(blockId)
      const root = block?.props.root as DesignNode | undefined
      if (!root || el.dataset.nodeId === root.id) return
      const node = findNode(root, el.dataset.nodeId!)
      moveRef.current = { blockId, nodeId: el.dataset.nodeId!, el, startX: e.clientX, startY: e.clientY, active: false, label: node ? nodeLabel(node) : 'Element' }
    }
    const onMove = (e: PointerEvent) => {
      const st = moveRef.current
      if (!st) return
      if (!st.active) {
        if (Math.hypot(e.clientX - st.startX, e.clientY - st.startY) < DRAG_THRESHOLD) return
        st.active = true
        st.el.style.opacity = '0.35'
        document.body.style.cursor = 'grabbing'
        window.getSelection()?.removeAllRanges()
        useEditorStore.getState().selectNode(st.blockId, st.nodeId)
      }
      e.preventDefault()
      const drop = computeDrop(e.clientX, e.clientY, { blockId: st.blockId, nodeId: st.nodeId, el: st.el })
      setIndicator(drop?.indicator ?? null)
      setGhost({ x: e.clientX + 12, y: e.clientY + 12, text: drop ? `Move ${st.label}` : `${st.label}: cannot drop here` })
    }
    const onUp = (e: PointerEvent) => {
      const st = moveRef.current
      if (!st) return
      if (st.active) {
        const drop = computeDrop(e.clientX, e.clientY, { blockId: st.blockId, nodeId: st.nodeId, el: st.el })
        if (drop) moveToTarget(st.blockId, st.nodeId, drop)
        // swallow the click that follows a drag so it does not reselect
        const swallow = (ev: Event) => {
          ev.stopPropagation()
          ev.preventDefault()
        }
        window.addEventListener('click', swallow, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
      }
      endMove()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && moveRef.current?.active) {
        e.stopPropagation()
        endMove()
      }
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [previewMode, endMove])

  // ---------- section drag by its handle ----------
  useEffect(() => {
    if (previewMode) return
    let st: { id: string; label: string } | null = null
    const onDown = (e: PointerEvent) => {
      const grip = (e.target as HTMLElement).closest<HTMLElement>('[data-section-grip]')
      if (!grip || e.button !== 0) return
      e.preventDefault()
      e.stopPropagation()
      st = { id: grip.dataset.sectionGrip!, label: grip.dataset.sectionLabel ?? 'section' }
      document.body.style.cursor = 'grabbing'
    }
    const onMove = (e: PointerEvent) => {
      if (!st) return
      const d = computeSectionDrop(e.clientX, e.clientY, st.id)
      setIndicator(d?.indicator ?? null)
      setGhost({ x: e.clientX + 12, y: e.clientY + 12, text: `Move ${st.label} section` })
    }
    const onUp = (e: PointerEvent) => {
      if (!st) return
      const d = computeSectionDrop(e.clientX, e.clientY, st.id)
      if (d) moveSectionBefore(st.id, d.beforeId)
      st = null
      document.body.style.cursor = ''
      setIndicator(null)
      setGhost(null)
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
    }
  }, [previewMode])

  // ---------- drops from the element and section library (HTML drag and drop) ----------
  useEffect(() => {
    if (previewMode) return
    const region = () => document.querySelector('[data-pf-canvas]')
    const onOver = (e: DragEvent) => {
      const types = e.dataTransfer?.types ?? []
      if (!region()?.contains(e.target as Node)) return
      if (types.includes(NODE_DRAG_TYPE)) {
        const drop = computeDrop(e.clientX, e.clientY, null)
        setIndicator(drop?.indicator ?? null)
        if (drop) {
          e.preventDefault()
          e.dataTransfer!.dropEffect = 'copy'
        }
      } else if (types.includes(BLOCK_DRAG_TYPE)) {
        const d = computeSectionDrop(e.clientX, e.clientY)
        setIndicator(d?.indicator ?? null)
        if (d) e.preventDefault()
      }
    }
    const onDrop = (e: DragEvent) => {
      const kind = e.dataTransfer?.getData(NODE_DRAG_TYPE)
      const blockType = e.dataTransfer?.getData(BLOCK_DRAG_TYPE)
      setIndicator(null)
      if (kind) {
        const drop = computeDrop(e.clientX, e.clientY, null)
        if (drop) {
          e.preventDefault()
          insertNewAt(kind as NodeKind, drop)
        }
      } else if (blockType) {
        const d = computeSectionDrop(e.clientX, e.clientY)
        if (d) {
          e.preventDefault()
          const block = createBlock(blockType as BlockType)
          if (block) {
            const cfg = useConfigStore.getState()
            const blocks = cfg.getActivePageBlocks()
            const at = d.beforeId ? blocks.findIndex((b) => b.id === d.beforeId) : blocks.length
            cfg.addBlock(block, at < 0 ? undefined : at)
            useEditorStore.getState().selectBlock(block.id)
          }
        }
      }
    }
    const onLeave = (e: DragEvent) => {
      if (!e.relatedTarget) setIndicator(null)
    }
    document.addEventListener('dragover', onOver)
    document.addEventListener('drop', onDrop)
    document.addEventListener('dragleave', onLeave)
    document.addEventListener('dragend', () => setIndicator(null))
    return () => {
      document.removeEventListener('dragover', onOver)
      document.removeEventListener('drop', onDrop)
      document.removeEventListener('dragleave', onLeave)
    }
  }, [previewMode])

  // ---------- context menu ----------
  useEffect(() => {
    if (previewMode) return
    const onCtx = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-node-id]')
      const comp = el?.closest<HTMLElement>('.pf-comp[data-block-id]')
      if (!el || !comp || (e.target as HTMLElement).isContentEditable) return
      e.preventDefault()
      useEditorStore.getState().selectNode(comp.dataset.blockId!, el.dataset.nodeId!)
      setMenu({ x: e.clientX, y: e.clientY })
    }
    document.addEventListener('contextmenu', onCtx)
    return () => document.removeEventListener('contextmenu', onCtx)
  }, [previewMode])

  if (previewMode) return null

  const parentName = (() => {
    const b = blockById(selectedBlockId)
    if (!b || !selectedNodeId || b.type !== 'composition') return null
    const p = parentOf(b.props.root as DesignNode, selectedNodeId)
    return p ? nodeLabel(p) : null
  })()

  return createPortal(
    <div data-pf-overlay aria-hidden={false}>
      {frame && selectedNode && (
        <div
          className="fixed pointer-events-none z-[60] outline outline-2 outline-[var(--pf-select,#4f8cff)]"
          style={{ left: frame.x, top: frame.y, width: frame.w, height: frame.h }}
          data-testid="selection-frame"
        >
          <div className="absolute -top-5 left-0 flex items-center gap-1 text-[10px] leading-none px-1.5 py-[3px] rounded-sm bg-[var(--pf-select,#4f8cff)] text-[#0b1220] whitespace-nowrap">
            <span className="font-semibold">{nodeLabel(selectedNode)}</span>
            {parentName && <span className="opacity-70">in {parentName}</span>}
            <span className="opacity-70">· {Math.round(frame.w)} × {Math.round(frame.h)}</span>
          </div>
          {!isRoot &&
            HANDLES.map((h) => (
              <div
                key={h}
                role="slider"
                aria-label={`Resize ${h}`}
                aria-valuenow={Math.round(h.includes('e') || h.includes('w') ? frame.w : frame.h)}
                data-handle={h}
                onPointerDown={onHandleDown(h)}
                onPointerMove={onHandleMove}
                onPointerUp={onHandleUp}
                className="absolute pointer-events-auto w-2.5 h-2.5 bg-[#f4f4f1] border border-[var(--pf-select,#4f8cff)]"
                style={handleStyle(h)}
              />
            ))}
        </div>
      )}
      {indicator && (
        <div
          data-testid="drop-indicator"
          className={`fixed pointer-events-none z-[61] ${indicator.kind === 'line' ? 'bg-[var(--pf-select,#4f8cff)]' : 'outline-2 outline-dashed outline-[var(--pf-select,#4f8cff)] bg-[color-mix(in_srgb,var(--pf-select,#4f8cff)_8%,transparent)]'}`}
          style={{ left: indicator.x, top: indicator.y, width: Math.max(2, indicator.w), height: Math.max(2, indicator.h) }}
        />
      )}
      {guide && <div className="fixed pointer-events-none z-[61] bg-[#e2795b]" style={{ left: guide.x, top: guide.y, width: 1, height: guide.h }} />}
      {(badge || ghost) && (
        <div className="fixed pointer-events-none z-[62] text-[11px] px-2 py-1 rounded-sm bg-[#1b1c1f] text-[#ecebe6] border border-[#3a3b40] whitespace-nowrap" style={{ left: (badge ?? ghost)!.x, top: (badge ?? ghost)!.y }}>
          {(badge ?? ghost)!.text}
        </div>
      )}
      {menu && <NodeContextMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)} />}
      <span className="sr-only" aria-live="polite">
        {viewport !== 'desktop' && frame ? `Editing ${viewport} layout` : ''}
      </span>
    </div>,
    document.body,
  )
}

function handleStyle(h: Handle): React.CSSProperties {
  const s: React.CSSProperties = {}
  const mid = 'calc(50% - 5px)'
  if (h.includes('n')) s.top = -5
  if (h.includes('s')) s.bottom = -5
  if (h.includes('e')) s.right = -5
  if (h.includes('w')) s.left = -5
  if (h === 'n' || h === 's') s.left = mid
  if (h === 'e' || h === 'w') s.top = mid
  s.cursor = h === 'n' || h === 's' ? 'ns-resize' : h === 'e' || h === 'w' ? 'ew-resize' : h === 'ne' || h === 'sw' ? 'nesw-resize' : 'nwse-resize'
  return s
}
