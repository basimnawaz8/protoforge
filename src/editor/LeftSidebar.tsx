import { useState } from 'react'
import { toast } from 'sonner'
import { Search, Layout, Type, Grid3X3, DollarSign, Megaphone, PanelBottom, MessageSquare, BarChart3, HelpCircle, Users, Mail, Newspaper, Image, Plus, Minus, Flag, FileText, ImageIcon, Play, GalleryHorizontalEnd, TrendingUp, BarChart2, Table, Kanban, Sidebar, LayoutGrid, ShoppingBag } from 'lucide-react'
import { LayersPanel } from './LayersPanel'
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

function ComponentsPanel() {
  const [search, setSearch] = useState('')
  const addBlock = useConfigStore((s) => s.addBlock)
  const selectBlock = useEditorStore((s) => s.selectBlock)

  const filtered = blockMetadata.filter((b) =>
    b.label.toLowerCase().includes(search.toLowerCase()) ||
    b.category.toLowerCase().includes(search.toLowerCase())
  )

  const grouped = filtered.reduce<Record<string, typeof blockMetadata>>((acc, b) => {
    if (!acc[b.category]) acc[b.category] = []
    acc[b.category].push(b)
    return acc
  }, {})

  function handleAdd(type: BlockType) {
    const meta = blockMetadata.find((b) => b.type === type)
    if (!meta) return
    const block: BlockConfig = {
      id: `block-${Date.now()}`,
      type,
      variant: meta.variants[0],
      props: { ...meta.defaultProps },
    }
    addBlock(block)
    selectBlock(block.id)
    toast.success(`Added ${meta.label}`)
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* Search */}
      <div className="p-3 border-b border-border-default">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search components..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-7 pr-3 py-1.5 rounded-lg border border-border-default bg-bg-2 text-text-0 text-[12px] outline-none focus:border-border-hover placeholder:text-text-3"
          />
        </div>
      </div>

      {/* Component categories */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {Object.entries(grouped).map(([category, blocks]) => (
          <div key={category} className="space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-3 px-1">
              {category}
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {blocks.map((meta) => {
                const Icon = blockIcons[meta.type] || Layout
                return (
                  <button
                    key={meta.type}
                    onClick={() => handleAdd(meta.type)}
                    className="flex flex-col items-center gap-1.5 p-3 rounded-lg border border-border-default bg-bg-2 hover:bg-bg-3 hover:border-indigo-500/40 text-text-2 hover:text-text-0 transition-all text-center group active:scale-[0.97]"
                  >
                    <Icon size={18} className="text-text-3 group-hover:text-indigo-400 transition-colors" />
                    <span className="text-[11px] font-medium leading-tight">{meta.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="py-8 text-center text-text-3 text-[12px]">
            No components match &ldquo;{search}&rdquo;
          </div>
        )}
      </div>
    </div>
  )
}

export function LeftSidebar() {
  const leftTab = useEditorStore((s) => s.leftTab)
  const setLeftTab = useEditorStore((s) => s.setLeftTab)

  return (
    <div className="w-64 border-r border-border-default bg-bg-1 flex flex-col shrink-0">
      {/* Tabs */}
      <div className="flex border-b border-border-default">
        <button
          onClick={() => setLeftTab('layers')}
          className={`flex-1 py-2 text-[12px] font-medium transition-colors text-center ${
            leftTab === 'layers'
              ? 'text-indigo-400 border-b-2 border-indigo-500 bg-bg-2/50 font-semibold'
              : 'text-text-3 hover:text-text-1'
          }`}
        >
          Layers
        </button>
        <button
          onClick={() => setLeftTab('components')}
          className={`flex-1 py-2 text-[12px] font-medium transition-colors text-center ${
            leftTab === 'components'
              ? 'text-indigo-400 border-b-2 border-indigo-500 bg-bg-2/50 font-semibold'
              : 'text-text-3 hover:text-text-1'
          }`}
        >
          Components
        </button>
      </div>

      {leftTab === 'layers' ? <LayersPanel /> : <ComponentsPanel />}
    </div>
  )
}
