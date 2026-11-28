import { Plus, MoreHorizontal, Clock, Tag } from 'lucide-react'
import type { BlockConfig } from '../types'

interface KanbanCard {
  id: string
  title: string
  description?: string
  priority?: 'low' | 'medium' | 'high' | 'urgent'
  tag?: string
  assignee?: string
  dueDate?: string
}

interface KanbanColumn {
  id: string
  title: string
  count?: number
  cards: KanbanCard[]
}

interface KanbanProps {
  title?: string
  subtitle?: string
  columns?: KanbanColumn[]
}

const defaultColumns: KanbanColumn[] = [
  {
    id: 'col-todo',
    title: 'To Do',
    count: 3,
    cards: [
      { id: 'task-1', title: 'Implement AI Layout Pipeline', description: 'Enable multi-stage prompt interpretation and design planning.', priority: 'high', tag: 'Core AI', assignee: 'Devon', dueDate: 'Tomorrow' },
      { id: 'task-2', title: 'Audit WCAG Contrast Tokens', description: 'Validate color contrast ratio >= 4.5:1 across dark surfaces.', priority: 'medium', tag: 'Design', assignee: 'Priya' },
    ],
  },
  {
    id: 'col-in-progress',
    title: 'In Progress',
    count: 2,
    cards: [
      { id: 'task-3', title: 'Interactive Kanban & Table Blocks', description: 'Build flexible application layout primitives for SaaS prototypes.', priority: 'urgent', tag: 'Engineering', assignee: 'Marcus', dueDate: 'Today' },
      { id: 'task-4', title: 'Stitch Token Synchronizer', description: 'Sync Google Stitch design system tokens into Tailwind theme.', priority: 'medium', tag: 'Tooling', assignee: 'Devon' },
    ],
  },
  {
    id: 'col-review',
    title: 'In Review',
    count: 1,
    cards: [
      { id: 'task-5', title: 'Dual Storage Key Resolution', description: 'Verify backwards-compatibility between legacy keys and ProtoForge keys.', priority: 'low', tag: 'QA', assignee: 'Maya' },
    ],
  },
  {
    id: 'col-done',
    title: 'Done',
    count: 4,
    cards: [
      { id: 'task-6', title: 'Phase 1 Repo Transformation', description: 'Rename identity, update dependencies, build Vitest test harness.', priority: 'high', tag: 'Milestone', assignee: 'Team' },
    ],
  },
]

export function KanbanBlock({ block }: { block: BlockConfig }) {
  const props = block.props as KanbanProps
  const title = props.title || 'Sprint Kanban Board'
  const subtitle = props.subtitle || 'Track cross-functional design and engineering initiatives'
  const columns = Array.isArray(props.columns) && props.columns.length > 0 ? props.columns : defaultColumns

  function renderPriorityBadge(priority?: KanbanCard['priority']) {
    switch (priority) {
      case 'urgent':
        return <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wider bg-rose-500/15 text-rose-400 border border-rose-500/25">Urgent</span>
      case 'high':
        return <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/25">High</span>
      case 'medium':
        return <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wider bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">Medium</span>
      case 'low':
      default:
        return <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wider bg-bg-3 text-text-3 border border-border-default">Low</span>
    }
  }

  return (
    <section className="px-6 @md:px-10 py-8 bg-bg-0">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex flex-col @md:flex-row items-start @md:items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-text-0 tracking-tight">{title}</h3>
            {subtitle && <p className="text-sm text-text-2">{subtitle}</p>}
          </div>
          <button className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors shadow-sm">
            <Plus className="w-3.5 h-3.5" />
            <span>New Task</span>
          </button>
        </div>

        {/* Board Columns Grid */}
        <div className="grid grid-cols-1 @md:grid-cols-2 @xl:grid-cols-4 gap-4 items-start">
          {columns.map((col) => (
            <div key={col.id} className="p-3.5 rounded-xl bg-bg-1 border border-border-default flex flex-col gap-3 min-h-[360px]">
              {/* Column Header */}
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-bold text-text-0">{col.title}</span>
                  <span className="px-2 py-0.5 rounded-full bg-bg-3 text-text-2 text-[10px] font-mono font-bold">
                    {col.cards.length}
                  </span>
                </div>
                <button className="text-text-3 hover:text-text-1 transition-colors">
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              {/* Cards List */}
              <div className="flex flex-col gap-2.5">
                {col.cards.map((card) => (
                  <div
                    key={card.id}
                    className="p-3.5 rounded-lg bg-bg-2 border border-border-default hover:border-indigo-500/50 hover:shadow-md transition-all cursor-pointer group flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {card.tag && (
                        <span className="text-[10px] font-medium text-text-2 flex items-center gap-1">
                          <Tag className="w-2.5 h-2.5 text-indigo-400" />
                          {card.tag}
                        </span>
                      )}
                      {renderPriorityBadge(card.priority)}
                    </div>

                    <h4 className="text-[13px] font-semibold text-text-0 group-hover:text-indigo-400 transition-colors leading-snug">
                      {card.title}
                    </h4>

                    {card.description && (
                      <p className="text-[11.5px] text-text-2 leading-relaxed line-clamp-2">
                        {card.description}
                      </p>
                    )}

                    <div className="pt-2 border-t border-border-subtle flex items-center justify-between text-[11px] text-text-3">
                      {card.dueDate ? (
                        <span className="flex items-center gap-1 text-[10.5px]">
                          <Clock className="w-3 h-3 text-text-3" />
                          {card.dueDate}
                        </span>
                      ) : <span />}
                      {card.assignee && (
                        <div className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-300 font-bold text-[9px] flex items-center justify-center border border-indigo-500/30">
                          {card.assignee.charAt(0)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Add Card Button */}
              <button className="mt-auto py-2 rounded-lg border border-dashed border-border-default hover:border-indigo-500/40 hover:bg-bg-2 text-text-3 hover:text-indigo-400 text-[11.5px] font-medium flex items-center justify-center gap-1 transition-all">
                <Plus className="w-3 h-3" />
                <span>Add Card</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
