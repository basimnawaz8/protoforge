import { useState } from 'react'
import { Search, Filter, MoreHorizontal, ArrowUpDown, CheckCircle2, Clock, AlertCircle } from 'lucide-react'
import type { BlockConfig } from '../types'

interface TableRow {
  id: string
  name: string
  subtitle?: string
  status: 'active' | 'completed' | 'pending' | 'failed'
  amount?: string
  date: string
  category?: string
}

interface DataTableProps {
  title?: string
  subtitle?: string
  columns?: string[]
  rows?: TableRow[]
}

const defaultRows: TableRow[] = [
  { id: 'TX-9021', name: 'Acme Cloud Infrastructure', subtitle: 'AWS us-east-1 compute', status: 'completed', amount: '$4,280.00', date: 'Today, 2:45 PM', category: 'Infrastructure' },
  { id: 'TX-9022', name: 'Global Liquidity Sweep', subtitle: 'Automated treasury rebalance', status: 'completed', amount: '$128,400.00', date: 'Today, 11:15 AM', category: 'Treasury' },
  { id: 'TX-9023', name: 'Stripe Merchant Settlement', subtitle: 'Batch payout ID #8491', status: 'active', amount: '$18,920.50', date: 'Yesterday', category: 'Merchant' },
  { id: 'TX-9024', name: 'Enterprise License Renewal', subtitle: 'Figma Organization tier', status: 'pending', amount: '$6,400.00', date: 'Nov 26, 2026', category: 'Software' },
  { id: 'TX-9025', name: 'Payroll Wire Transfer', subtitle: 'North American engineering team', status: 'completed', amount: '$94,150.00', date: 'Nov 25, 2026', category: 'Payroll' },
]

export function DataTableBlock({ block }: { block: BlockConfig }) {
  const props = block.props as DataTableProps
  const title = props.title || 'Recent Activity & Ledger'
  const subtitle = props.subtitle || 'Real-time transaction events and audit history'
  const rows = Array.isArray(props.rows) && props.rows.length > 0 ? props.rows : defaultRows
  const [filterQuery, setFilterQuery] = useState('')

  const filteredRows = rows.filter((r) =>
    r.name.toLowerCase().includes(filterQuery.toLowerCase()) ||
    (r.id && r.id.toLowerCase().includes(filterQuery.toLowerCase())) ||
    (r.category && r.category.toLowerCase().includes(filterQuery.toLowerCase()))
  )

  function renderStatusPill(status: TableRow['status']) {
    switch (status) {
      case 'completed':
      case 'active':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" />
            {status === 'active' ? 'Active' : 'Completed'}
          </span>
        )
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Clock className="w-3 h-3" />
            Pending
          </span>
        )
      case 'failed':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <AlertCircle className="w-3 h-3" />
            Failed
          </span>
        )
    }
  }

  // Optional header labels from the AI: [name, category, status, date, amount]
  const cols = Array.isArray(props.columns) ? props.columns : []
  const label = (i: number, fallback: string) => (typeof cols[i] === 'string' && cols[i] ? cols[i] : fallback)
  const showAmount = rows.some((r) => r.amount && r.amount.trim())
  const showCategory = rows.some((r) => r.category && r.category.trim())

  return (
    <section className="px-6 @md:px-10 py-8 bg-bg-0">
      <div className="max-w-7xl mx-auto rounded-xl bg-bg-2 border border-border-default overflow-hidden shadow-xl">
        {/* Table Header Bar */}
        <div className="p-5 flex flex-col @md:flex-row items-start @md:items-center justify-between gap-4 border-b border-border-subtle bg-bg-2">
          <div>
            <h3 className="text-base font-bold text-text-0 tracking-tight">{title}</h3>
            <p className="text-[12px] text-text-2">{subtitle}</p>
          </div>

          <div className="flex items-center gap-2 w-full @md:w-auto">
            <div className="relative flex-1 @md:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-3" />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder={`Search ${title.toLowerCase()}...`}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-bg-3 border border-border-default text-[12px] text-text-0 placeholder:text-text-3 outline-none focus:border-green transition-colors"
              />
            </div>
            <button className="px-3 py-1.5 rounded-lg bg-bg-3 border border-border-default hover:bg-bg-4 text-text-1 text-[12px] font-medium flex items-center gap-1.5 transition-colors">
              <Filter className="w-3.5 h-3.5" />
              <span>Filter</span>
            </button>
          </div>
        </div>

        {/* Responsive Table */}
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-border-subtle bg-bg-1 text-text-3 text-[11px] font-medium uppercase tracking-wider">
                <th className="py-3 px-5">{label(0, 'Name')}</th>
                {showCategory && <th className="py-3 px-4">{label(1, 'Category')}</th>}
                <th className="py-3 px-4">{label(2, 'Status')}</th>
                <th className="py-3 px-4">{label(3, 'Date')}</th>
                {showAmount && (
                  <th className="py-3 px-5 text-right">
                    <span className="inline-flex items-center gap-1">
                      {label(4, 'Amount')} <ArrowUpDown className="w-3 h-3 text-text-3" />
                    </span>
                  </th>
                )}
                <th className="py-3 px-3 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle font-normal">
              {filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-bg-3/60 transition-colors group">
                  <td className="py-3.5 px-5">
                    <div className="font-semibold text-text-0">{row.name}</div>
                    {row.subtitle && <div className="text-[11px] text-text-3">{row.subtitle}</div>}
                  </td>
                  {showCategory && (
                    <td className="py-3.5 px-4 text-text-2">
                      <span className="px-2 py-0.5 rounded bg-bg-3 border border-border-default text-[10.5px] font-mono text-text-2">
                        {row.category || '—'}
                      </span>
                    </td>
                  )}
                  <td className="py-3.5 px-4">{renderStatusPill(row.status)}</td>
                  <td className="py-3.5 px-4 text-text-2 font-mono text-[11.5px]">{row.date}</td>
                  {showAmount && (
                    <td className="py-3.5 px-5 text-right font-mono font-semibold text-text-0 text-[13px]">
                      {row.amount || '—'}
                    </td>
                  )}
                  <td className="py-3.5 px-3 text-center text-text-3 group-hover:text-text-1">
                    <button className="p-1 rounded hover:bg-bg-4 transition-colors">
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
