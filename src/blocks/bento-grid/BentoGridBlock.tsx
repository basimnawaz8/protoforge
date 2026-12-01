import { Sparkles, Layers, Shield, Zap, Globe, Code, ArrowUpRight } from '@/lib/ui-icons'
import { resolveIcon } from '../icons'
import { bentoSpans } from './spans'
import type { BlockConfig } from '../types'

interface BentoItem {
  title: string
  subtitle?: string
  tag?: string
  size?: 'large' | 'medium' | 'small' | 'tall'
  icon?: string
  imageUrl?: string
  accent?: string
}

interface BentoGridProps {
  title?: string
  subtitle?: string
  label?: string
  items?: BentoItem[]
}

const defaultItems: BentoItem[] = [
  {
    title: 'Autonomous Multi-Entity Routing',
    subtitle: 'Programmatically sweep and rebalance liquidity across worldwide banking rails with sub-second execution.',
    tag: 'Core Protocol',
    size: 'large',
    icon: 'Zap',
    imageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80',
  },
  {
    title: 'SOC-2 Type II Verified Security',
    subtitle: 'Hardware security modules with distributed key generation and multi-sig authorization.',
    tag: 'Enterprise Compliance',
    size: 'small',
    icon: 'Shield',
  },
  {
    title: 'Real-Time Dynamic Yield Matrix',
    subtitle: '5.24% APY continuous risk-adjusted yield generation.',
    tag: 'Treasury Growth',
    size: 'small',
    icon: 'Sparkles',
  },
  {
    title: 'Developer First API & Webhooks',
    subtitle: 'Integrate directly into your ERP, internal admin tools, or financial reporting workflows with clean JSON endpoints.',
    tag: 'Open Integration',
    size: 'medium',
    icon: 'Code',
  },
]

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Sparkles,
  Layers,
  Shield,
  Zap,
  Globe,
  Code,
}

export function BentoGridBlock({ block }: { block: BlockConfig }) {
  const props = block.props as BentoGridProps
  const label = props.label
  const title = props.title || 'Engineered for Scale and Velocity'
  const subtitle = props.subtitle
  const items = Array.isArray(props.items) && props.items.length > 0 ? props.items : defaultItems
  const spans = bentoSpans(items)

  return (
    <section className="px-6 @md:px-10 py-16 @md:py-24 bg-bg-0">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          {label && (
            <span className="text-[11px] font-bold text-green uppercase tracking-widest px-2.5 py-1 rounded-full bg-green/10 border border-green/20 inline-block mb-3">
              {label}
            </span>
          )}
          <h2 className="text-3xl @md:text-4xl font-extrabold text-text-0 tracking-tight mb-3">
            {title}
          </h2>
          {subtitle && <p className="text-base text-text-2">{subtitle}</p>}
        </div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 @md:grid-cols-3 gap-4">
          {items.map((item, idx) => {
            const Icon = (item.icon && iconMap[item.icon]) || resolveIcon(item.icon, Sparkles)
            const span = spans[idx]
            const isLarge = span === 2 && (item.size === 'large' || idx === 0)

            return (
              <div
                key={idx}
                className={`group relative p-6 rounded-2xl bg-bg-2 border border-border-default hover:border-green/50 transition-all flex flex-col justify-between overflow-hidden ${
                  span === 3 ? '@md:col-span-3 min-h-[220px]' : isLarge ? '@md:col-span-2 min-h-[300px]' : span === 2 ? '@md:col-span-2 min-h-[220px]' : 'min-h-[220px]'
                }`}
              >
                {/* Background glow or preview image */}
                {item.imageUrl && (
                  <div className="absolute inset-0 opacity-15 group-hover:opacity-25 transition-opacity">
                    <img src={item.imageUrl} alt="" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-bg-2 via-bg-2/80 to-transparent" />
                  </div>
                )}

                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-green/15 border border-green/30 text-green flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    {item.tag && (
                      <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-bg-3 border border-border-default text-text-3">
                        {item.tag}
                      </span>
                    )}
                  </div>

                  <h3 className="text-lg @md:text-xl font-bold text-text-0 tracking-tight mb-2 group-hover:text-green transition-colors">
                    {item.title}
                  </h3>

                  {item.subtitle && (
                    <p className="text-sm text-text-2 leading-relaxed max-w-xl">
                      {item.subtitle}
                    </p>
                  )}
                </div>

                <div className="relative z-10 pt-4 flex items-center gap-1 text-[12px] font-semibold text-green opacity-80 group-hover:opacity-100 transition-opacity">
                  <span>Learn more</span>
                  <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
