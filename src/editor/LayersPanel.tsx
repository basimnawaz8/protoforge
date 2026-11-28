import { useState } from 'react'
import { toast } from 'sonner'
import {
  Layout, Type, Grid3X3, DollarSign, Megaphone, PanelBottom,
  MessageSquare, BarChart3, HelpCircle, Users, Mail, Newspaper, Image,
  Copy, Trash2, GripVertical, Plus, Search, Minus, Flag,
  FileText, ImageIcon, Play, GalleryHorizontalEnd,
  TrendingUp, BarChart2, Table, Kanban, Sidebar, LayoutGrid, ShoppingBag,
} from 'lucide-react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { blockMetadata } from '@/lib/block-metadata'
import type { BlockType, BlockConfig } from '@/blocks/types'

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
}

const blockLabels: Record<BlockType, string> = {
  navbar: 'Navbar', hero: 'Hero', features: 'Features', pricing: 'Pricing',
  cta: 'CTA', footer: 'Footer', testimonials: 'Testimonials', stats: 'Stats',
  faq: 'FAQ', team: 'Team', contact: 'Contact', newsletter: 'Newsletter',
  logocloud: 'Logo Cloud', divider: 'Divider', banner: 'Banner',
  content: 'Content', image: 'Image', video: 'Video', gallery: 'Gallery',
  'dashboard-stats': 'Dashboard Stats',
  'dashboard-chart': 'Chart / Analytics',
  'data-table': 'Data Ledger',
  'kanban-board': 'Kanban Board',
  'app-sidebar': 'App Navigation',
  'bento-grid': 'Bento Grid',
  'product-grid': 'Product Showcase',
}

function SortableLayer({ block, isSelected, onSelect, onDuplicate, onRemove }: {
  block: BlockConfig
  isSelected: boolean
  onSelect: () => void
  onDuplicate: () => void
  onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id })
  const Icon = blockIcons[block.type] || Layout

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
      }}
      onClick={onSelect}
      className={`group flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] cursor-pointer transition-all ${
        isSelected
          ? 'bg-indigo-500/10 text-indigo-400 font-medium border border-indigo-500/20'
          : 'text-text-2 hover:bg-bg-3 hover:text-text-1'
      }`}
    >
      <button
        {...attributes}
        {...listeners}
        className="touch-none text-text-3 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing hover:text-text-1"
        aria-label="Drag to reorder"
        onClick={(e) => e.stopPropagation()}
      >
        <GripVertical size={13} />
      </button>

      <Icon size={14} className={isSelected ? 'text-indigo-400' : 'text-text-3'} />

      <span className="flex-1 truncate">{blockLabels[block.type] || block.type}</span>

      <span className="text-[10px] text-text-3 font-mono opacity-0 group-hover:opacity-100 transition-opacity">
        {block.variant}
      </span>

      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={(e) => { e.stopPropagation(); onDuplicate() }}
          className="p-1 rounded hover:bg-bg-4 text-text-3 hover:text-text-1 transition-colors"
          title="Duplicate block"
        >
          <Copy size={12} />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onRemove() }}
          className="p-1 rounded hover:bg-status-red/10 text-text-3 hover:text-status-red transition-colors"
          title="Remove block"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  )
}

export function LayersPanel() {
  const [search, setSearch] = useState('')
  const [addingType, setAddingType] = useState(false)
  const config = useConfigStore((s) => s.config)
  const activePageId = useConfigStore((s) => s.activePageId)
  const addBlock = useConfigStore((s) => s.addBlock)
  const duplicateBlock = useConfigStore((s) => s.duplicateBlock)
  const removeBlock = useConfigStore((s) => s.removeBlock)
  const reorderBlocks = useConfigStore((s) => s.reorderBlocks)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const selectBlock = useEditorStore((s) => s.selectBlock)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const activePage = config.pages?.find((p) => p.id === activePageId) ?? config.pages?.[0]
  const blocks = activePage?.blocks ?? config.blocks

  const filtered = blocks.filter((b) =>
    (blockLabels[b.type] || b.type).toLowerCase().includes(search.toLowerCase()) ||
    b.variant.toLowerCase().includes(search.toLowerCase())
  )

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = blocks.findIndex((b) => b.id === active.id)
    const newIndex = blocks.findIndex((b) => b.id === over.id)
    if (oldIndex !== -1 && newIndex !== -1) {
      reorderBlocks(oldIndex, newIndex)
    }
  }

  function handleAdd(type: BlockType) {
    const meta = blockMetadata.find((m) => m.type === type)
    if (!meta) return
    const block: BlockConfig = {
      id: `block-${Date.now()}`,
      type,
      variant: meta.variants[0],
      props: { ...meta.defaultProps },
    }
    addBlock(block)
    selectBlock(block.id)
    setAddingType(false)
    toast.success(`Added ${meta.label} block`)
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* Search & Add */}
      <div className="p-3 border-b border-border-default space-y-2">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search layers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-7 pr-3 py-1.5 rounded-lg border border-border-default bg-bg-2 text-text-0 text-[12px] outline-none focus:border-border-hover placeholder:text-text-3"
          />
        </div>

        <button
          onClick={() => setAddingType(!addingType)}
          className="w-full py-1.5 rounded-lg border border-dashed border-border-default hover:border-indigo-500/40 hover:bg-bg-3 text-text-3 hover:text-text-1 text-[12px] font-medium transition-all flex items-center justify-center gap-1.5"
        >
          <Plus size={13} />
          <span>Add Block</span>
        </button>
      </div>

      {/* Add Block Dropdown */}
      {addingType && (
        <div className="p-2 border-b border-border-default bg-bg-2 max-h-48 overflow-y-auto space-y-0.5">
          {blockMetadata.map((meta) => {
            const Icon = blockIcons[meta.type] || Layout
            return (
              <button
                key={meta.type}
                onClick={() => handleAdd(meta.type)}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12px] text-text-2 hover:bg-bg-3 hover:text-text-0 text-left transition-colors"
              >
                <Icon size={13} className="text-text-3" />
                <span className="flex-1 truncate">{meta.label}</span>
                <span className="text-[10px] text-text-3">{meta.category}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Layer List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={filtered.map((b) => b.id)} strategy={verticalListSortingStrategy}>
            {filtered.map((block) => (
              <SortableLayer
                key={block.id}
                block={block}
                isSelected={block.id === selectedBlockId}
                onSelect={() => selectBlock(block.id)}
                onDuplicate={() => duplicateBlock(block.id)}
                onRemove={() => removeBlock(block.id)}
              />
            ))}
          </SortableContext>
        </DndContext>

        {filtered.length === 0 && (
          <div className="py-8 text-center text-text-3 text-[12px]">
            {search ? 'No matching layers' : 'No blocks added yet'}
          </div>
        )}
      </div>
    </div>
  )
}
