import { useState } from 'react'
import { toast } from 'sonner'
import { Search, Layout, Type, Grid3X3, DollarSign, Megaphone, PanelBottom, MessageSquare, BarChart3, HelpCircle, Users, Mail, Newspaper, Image, Plus, Minus, Flag, FileText, ImageIcon, Play, GalleryHorizontalEnd, TrendingUp, BarChart2, Table, Kanban, Sidebar, LayoutGrid, ShoppingBag } from '@/lib/ui-icons'
import { LayersPanel } from './LayersPanel'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { blockMetadata } from '@/lib/block-metadata'
import type { BlockType } from '@/blocks/types'
import { createBlock, ELEMENT_LIBRARY, HIDDEN_LIBRARY_BLOCKS } from './canvas/library'
import { BLOCK_DRAG_TYPE, NODE_DRAG_TYPE } from './canvas/section-move'
import { insertNewAt, selectedRef } from './canvas/node-actions'
import { isContainer, parentOf } from '@/lib/composition/tree'
import type { DesignNode, NodeKind } from '@/lib/composition/types'

const blockIcons: Record<BlockType, typeof Layout> = {
  navbar: Layout, hero: Type, features: Grid3X3, pricing: DollarSign,
  cta: Megaphone, footer: PanelBottom, testimonials: MessageSquare,
  stats: BarChart3, faq: HelpCircle, team: Users, contact: Mail,
  newsletter: Newspaper, logocloud: Image, divider: Minus, banner: Flag,
  content: FileText, image: ImageIcon, video: Play, gallery: GalleryHorizontalEnd,
  'dashboard-stats': TrendingUp,
  'dashboard-chart': BarChart2,
  'data-table': Table,
  'kanban-board': Kanban,
  'app-sidebar': Sidebar,
  'bento-grid': LayoutGrid,
  'product-grid': ShoppingBag,
  composition: Grid3X3,
}

function ComponentsPanel() {
  const [search, setSearch] = useState('')
  const addBlock = useConfigStore((s) => s.addBlock)
  const selectBlock = useEditorStore((s) => s.selectBlock)

  const q = search.toLowerCase()
  const filtered = blockMetadata.filter((b) =>
    !HIDDEN_LIBRARY_BLOCKS.has(b.type) &&
    (b.label.toLowerCase().includes(q) || b.category.toLowerCase().includes(q))
  )
  const elements = ELEMENT_LIBRARY.filter((e) => e.label.toLowerCase().includes(q) || e.hint.toLowerCase().includes(q))

  // Click (or Enter) adds the element to the selected container, or next to the selected element.
  function handleAddElement(kind: NodeKind) {
    const ref = selectedRef()
    if (!ref) {
      toast('Select an element or section on the canvas first, or drag the element onto it')
      return
    }
    const parent = isContainer(ref.node) ? ref.node : parentOf(ref.root, ref.node.id)
    if (!parent) return
    const index = isContainer(ref.node) ? (ref.node.children?.length ?? 0) : (parent.children ?? []).findIndex((c: DesignNode) => c.id === ref.node.id) + 1
    insertNewAt(kind, { blockId: ref.block.id, parentId: parent.id, index })
  }

  const grouped = filtered.reduce<Record<string, typeof blockMetadata>>((acc, b) => {
    if (!acc[b.category]) acc[b.category] = []
    acc[b.category].push(b)
    return acc
  }, {})

  function handleAdd(type: BlockType) {
    const block = createBlock(type)
    if (!block) return
    addBlock(block)
    selectBlock(block.id)
    toast(`${blockMetadata.find((b) => b.type === type)?.label ?? type} added`)
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <div className="px-3 pt-2.5 pb-1.5">
        <div className="relative">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-3" />
          <input
            type="text"
            placeholder="Search components..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pr-2 py-1.5 rounded-md border border-border-default bg-bg-2 text-text-0 text-[11px] outline-none focus:border-indigo-500 placeholder:text-text-3"
            style={{ paddingLeft: '1.625rem' }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {elements.length > 0 && (
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-wider text-text-3 px-1.5 pt-2.5 pb-1">Elements: drag onto a section</div>
            <div className="grid grid-cols-2 gap-1" role="list" aria-label="Elements">
              {elements.map((e) => (
                <button
                  key={e.kind}
                  role="listitem"
                  draggable
                  onDragStart={(ev) => {
                    ev.dataTransfer.setData(NODE_DRAG_TYPE, e.kind)
                    ev.dataTransfer.effectAllowed = 'copy'
                  }}
                  onClick={() => handleAddElement(e.kind)}
                  title={`${e.hint}. Drag onto the canvas, or click to add to the selection.`}
                  className="flex flex-col items-start px-2 py-1.5 rounded-md border border-border-default bg-bg-2 text-left hover:border-border-hover cursor-grab active:cursor-grabbing"
                >
                  <span className="text-[11.5px] text-text-0">{e.label}</span>
                  <span className="text-[10px] text-text-3 truncate w-full">{e.hint}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {Object.entries(grouped).map(([category, items]) => (
          <div key={category}>
            <div className="text-[9px] font-semibold uppercase tracking-wider text-text-3 px-1.5 pt-2.5 pb-1">
              {category}
            </div>
            {items.map((meta) => {
              const Icon = blockIcons[meta.type] || Layout
              return (
                <button
                  key={meta.type}
                  draggable
                  onDragStart={(ev) => {
                    ev.dataTransfer.setData(BLOCK_DRAG_TYPE, meta.type)
                    ev.dataTransfer.effectAllowed = 'copy'
                  }}
                  onClick={() => handleAdd(meta.type)}
                  title="Drag between sections, or click to add at the end"
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12px] text-text-1 hover:bg-bg-3 hover:text-text-0 transition-colors text-left group"
                >
                  <div className="w-[22px] h-[22px] rounded border border-border-default bg-bg-3 flex items-center justify-center text-[10px] shrink-0">
                    <Icon size={12} />
                  </div>
                  <span className="flex-1">{meta.label}</span>
                  <Plus size={11} className="text-text-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              )
            })}
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="px-2 py-6 text-center text-[11px] text-text-3">
            No components match "{search}"
          </div>
        )}
      </div>
    </div>
  )
}

type Tab = 'layers' | 'components'

export function LeftSidebar() {
  const [tab, setTab] = useState<Tab>('layers')

  return (
    <div className="hidden md:flex w-[280px] bg-bg-1 border-r border-border-default flex-col shrink-0">
      <div className="flex border-b border-border-default shrink-0">
        <button
          onClick={() => setTab('layers')}
          className={`flex-1 py-2 text-[11px] font-medium transition-colors ${
            tab === 'layers'
              ? 'text-text-0 border-b border-indigo-500 font-semibold'
              : 'text-text-3 hover:text-text-1'
          }`}
        >
          Layers
        </button>
        <button
          onClick={() => setTab('components')}
          className={`flex-1 py-2 text-[11px] font-medium transition-colors ${
            tab === 'components'
              ? 'text-text-0 border-b border-indigo-500 font-semibold'
              : 'text-text-3 hover:text-text-1'
          }`}
        >
          Components
        </button>
      </div>
      {tab === 'layers' ? <LayersPanel /> : <ComponentsPanel />}
    </div>
  )
}
