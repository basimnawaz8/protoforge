import { ArrowUpRight, ArrowDownRight, TrendingUp, DollarSign, Users, Activity, CreditCard } from '@/lib/ui-icons'
import { resolveIcon } from '../icons'
import type { BlockConfig } from '../types'

interface StatCardItem {
  title: string
  value: string
  change?: string
  isPositive?: boolean
  timeframe?: string
  icon?: string
}

interface DashboardStatsProps {
  title?: string
  subtitle?: string
  items?: StatCardItem[]
}

const defaultItems: StatCardItem[] = [
  { title: 'Total Revenue', value: '$84,254.00', change: '+14.2%', isPositive: true, timeframe: 'vs last month', icon: 'DollarSign' },
  { title: 'Active Accounts', value: '12,842', change: '+8.4%', isPositive: true, timeframe: 'vs last month', icon: 'Users' },
  { title: 'Average APY', value: '5.24%', change: '+0.4%', isPositive: true, timeframe: 'real-time yield', icon: 'TrendingUp' },
  { title: 'Pending Sweeps', value: '$3,412.50', change: '-2.1%', isPositive: false, timeframe: 'automated batch', icon: 'Activity' },
]

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  DollarSign,
  Users,
  TrendingUp,
  Activity,
  CreditCard,
}

export function DashboardStatsBlock({ block }: { block: BlockConfig }) {
  const props = block.props as DashboardStatsProps
  const variant = block.variant || 'cards'
  const items = Array.isArray(props.items) && props.items.length > 0 ? props.items : defaultItems

  if (variant === 'compact') {
    return (
      <section className="px-6 @md:px-10 py-6 bg-bg-1 border-b border-border-subtle">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-6">
          {items.map((item, idx) => {
            const Icon = (item.icon && iconMap[item.icon]) || resolveIcon(item.icon, TrendingUp)
            return (
              <div key={idx} className="flex items-center gap-3 min-w-[200px]">
                <div className="w-10 h-10 rounded-lg bg-bg-2 border border-border-default flex items-center justify-center text-green">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-medium text-text-3 uppercase tracking-wider">{item.title}</div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-bold tracking-tight text-text-0">{item.value}</span>
                    {item.change && (
                      <span className={`text-[11px] font-semibold flex items-center ${item.isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {item.change}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    )
  }

  return (
    <section className="px-6 @md:px-10 py-8 bg-bg-0">
      <div className="max-w-7xl mx-auto">
        {(props.title || props.subtitle) && (
          <div className="mb-6 flex flex-col gap-1">
            {props.title && <h2 className="text-xl font-bold text-text-0 tracking-tight">{props.title}</h2>}
            {props.subtitle && <p className="text-sm text-text-2">{props.subtitle}</p>}
          </div>
        )}
        <div className="grid grid-cols-1 @sm:grid-cols-2 @xl:grid-cols-4 gap-4">
          {items.map((item, idx) => {
            const Icon = (item.icon && iconMap[item.icon]) || resolveIcon(item.icon, TrendingUp)
            return (
              <div
                key={idx}
                className="group relative p-5 rounded-xl bg-bg-2 border border-border-default hover:border-green/40 transition-all hover:shadow-lg hover:shadow-black/20"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[12px] font-medium text-text-2 tracking-wide">{item.title}</span>
                  <div className="w-8 h-8 rounded-lg bg-bg-3 border border-border-default flex items-center justify-center text-text-1 group-hover:text-green group-hover:border-green/30 transition-colors">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>

                <div className="text-2xl @md:text-3xl font-bold tracking-tight text-text-0 mb-2">
                  {item.value}
                </div>

                <div className="flex items-center gap-1.5 text-[11.5px]">
                  {item.change && (
                    <span
                      className={`inline-flex items-center font-semibold px-1.5 py-0.5 rounded text-[10px] ${
                        item.isPositive
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      }`}
                    >
                      {item.isPositive ? <ArrowUpRight className="w-3 h-3 mr-0.5" /> : <ArrowDownRight className="w-3 h-3 mr-0.5" />}
                      {item.change}
                    </span>
                  )}
                  {item.timeframe && <span className="text-text-3">{item.timeframe}</span>}
                </div>

                {/* Subtle bottom decorative sparkline indicator */}
                <div className="mt-4 pt-3 border-t border-border-subtle flex items-center justify-between text-[10px] text-text-3 font-mono">
                  <span>Healthy</span>
                  <svg className="w-20 h-4 text-green/60" viewBox="0 0 80 16" fill="none">
                    <path
                      d={idx % 2 === 0 ? 'M0 12 Q 20 4, 40 8 T 80 2' : 'M0 6 Q 20 14, 40 4 T 80 3'}
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
