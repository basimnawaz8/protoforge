import { useState } from 'react'
import { BarChart3, ArrowUpRight } from 'lucide-react'
import type { BlockConfig } from '../types'

interface DataPoint {
  label: string
  value: number
  secondary?: number
}

interface DashboardChartProps {
  title?: string
  subtitle?: string
  total?: string
  change?: string
  points?: DataPoint[]
}

const defaultPoints: DataPoint[] = [
  { label: 'Jan', value: 34, secondary: 28 },
  { label: 'Feb', value: 45, secondary: 32 },
  { label: 'Mar', value: 52, secondary: 40 },
  { label: 'Apr', value: 48, secondary: 38 },
  { label: 'May', value: 65, secondary: 48 },
  { label: 'Jun', value: 78, secondary: 56 },
  { label: 'Jul', value: 72, secondary: 60 },
  { label: 'Aug', value: 89, secondary: 70 },
  { label: 'Sep', value: 95, secondary: 75 },
  { label: 'Oct', value: 110, secondary: 88 },
  { label: 'Nov', value: 104, secondary: 84 },
  { label: 'Dec', value: 128, secondary: 98 },
]

export function DashboardChartBlock({ block }: { block: BlockConfig }) {
  const props = block.props as DashboardChartProps
  const variant = block.variant || 'area'
  const points = Array.isArray(props.points) && props.points.length > 0 ? props.points : defaultPoints
  const [timeframe, setTimeframe] = useState<'30D' | '90D' | '1Y'>('30D')

  const title = props.title || 'Analytics & Performance'
  const subtitle = props.subtitle || 'Real-time throughput and system event frequency'
  const total = props.total || '$1,248,920'
  const change = props.change || '+23.5% this quarter'

  // Generate SVG path for area chart
  const maxValue = Math.max(...points.map((p) => p.value), 140)
  const width = 800
  const height = 220
  const step = width / (points.length - 1)

  const coords = points.map((p, i) => {
    const x = i * step
    const y = height - (p.value / maxValue) * (height - 30)
    return { x, y }
  })

  const pathD = coords.reduce((acc, c, i) => {
    if (i === 0) return `M ${c.x} ${c.y}`
    const prev = coords[i - 1]
    const cx1 = prev.x + (c.x - prev.x) / 2
    const cy1 = prev.y
    const cx2 = prev.x + (c.x - prev.x) / 2
    const cy2 = c.y
    return `${acc} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${c.x} ${c.y}`
  }, '')

  const areaD = `${pathD} L ${width} ${height} L 0 ${height} Z`

  return (
    <section className="px-6 @md:px-10 py-8 bg-bg-0">
      <div className="max-w-7xl mx-auto rounded-xl bg-bg-2 border border-border-default p-6 shadow-xl relative overflow-hidden">
        {/* Ambient Top Glow */}
        <div className="absolute top-0 right-1/4 w-96 h-40 bg-indigo-500/10 rounded-full blur-[80px] pointer-events-none" />

        <div className="relative z-10 flex flex-col @md:flex-row items-start @md:items-center justify-between gap-4 mb-6 pb-4 border-b border-border-subtle">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-1 rounded bg-indigo-500/15 text-indigo-400">
                <BarChart3 className="w-4 h-4" />
              </span>
              <h3 className="text-base font-bold text-text-0 tracking-tight">{title}</h3>
            </div>
            <p className="text-[12.5px] text-text-2">{subtitle}</p>
          </div>

          <div className="flex items-center gap-2 self-end @md:self-auto">
            <div className="flex items-center p-0.5 rounded-lg bg-bg-3 border border-border-default text-[11px] font-medium text-text-2">
              {(['30D', '90D', '1Y'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTimeframe(t)}
                  className={`px-2.5 py-1 rounded transition-colors ${timeframe === t ? 'bg-bg-1 text-indigo-400 font-semibold shadow-sm' : 'hover:text-text-0'}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Value Callout */}
        <div className="relative z-10 flex items-baseline gap-3 mb-6">
          <span className="text-3xl @md:text-4xl font-extrabold text-text-0 tracking-tight font-mono">{total}</span>
          <span className="inline-flex items-center text-[12px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
            <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
            {change}
          </span>
        </div>

        {/* Chart View */}
        <div className="relative z-10 w-full overflow-hidden">
          {variant === 'bar' ? (
            <div className="h-56 flex items-end justify-between gap-2 pt-6">
              {points.map((p, i) => {
                const heightPct = Math.round((p.value / maxValue) * 100)
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                    <div className="w-full relative flex items-end justify-center h-44">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="w-full max-w-[32px] rounded-t-md bg-indigo-600 group-hover:bg-indigo-500 transition-all shadow-[0_0_12px_rgba(99,102,241,0.3)] relative"
                      >
                        <div className="opacity-0 group-hover:opacity-100 absolute -top-8 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-bg-4 text-[10px] font-mono text-text-0 shadow transition-opacity whitespace-nowrap">
                          {p.value}k
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-text-3 group-hover:text-text-1 transition-colors">
                      {p.label}
                    </span>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="w-full">
              <svg className="w-full h-56 text-indigo-500" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
                <defs>
                  <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <path d={areaD} fill="url(#chartGradient)" />
                <path d={pathD} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                {coords.map((c, i) => (
                  <circle
                    key={i}
                    cx={c.x}
                    cy={c.y}
                    r={i === coords.length - 1 ? 5 : 3}
                    className={i === coords.length - 1 ? 'fill-indigo-400 stroke-bg-0 stroke-2' : 'fill-indigo-500/70'}
                  />
                ))}
              </svg>
              <div className="flex justify-between text-[11px] font-mono text-text-3 pt-2 border-t border-border-subtle">
                {points.map((p, i) => (
                  <span key={i}>{p.label}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
