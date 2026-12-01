import type { BlockConfig, SiteConfig, ThemeConfig } from '@/blocks/types'
import { collectIconNames, compositionToTsx } from '@/lib/composition/export-react'
import { resolveTheme, themeToCSS } from '@/lib/theme-presets'
import type { DesignNode } from '@/lib/composition/types'

/**
 * Transforms a ProtoForge BlockConfig array into clean, ready-to-run React TSX component code.
 */
export function exportToReactTSX(config: SiteConfig): string {
  const blocks = config.pages?.[0]?.blocks || config.blocks || []
  const siteName = config.name || 'ProtoForge Prototype'
  
  const componentName = siteName
    .replace(/[^a-zA-Z0-9]/g, ' ')
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('') || 'ProtoForgeApp'

  const iconNames = new Set<string>()
  for (const b of blocks) if (b.type === 'composition' && b.props.root) collectIconNames(b.props.root as DesignNode, iconNames)
  const hasComposition = blocks.some((b) => b.type === 'composition')
  // Icons used by the library-block templates below, under the names those templates use.
  const specifiers = new Set<string>(['Check', 'ArrowRight', 'List as Menu', 'X', 'CaretDown as ChevronDown', 'Star', 'Shield', 'Lightning as Zap', 'Globe', ...iconNames])
  const phosphorImport = `import { ${[...specifiers].sort().join(', ')} } from '@phosphor-icons/react';\n`
  const themeVars = hasComposition ? JSON.stringify({ ...themeToCSS(resolveTheme(config.theme)), containerType: 'inline-size', fontFamily: 'var(--font-sans)', color: 'var(--color-text-0)', backgroundColor: 'var(--color-bg-0)' }) : ''

  let code = `import React, { useState } from 'react';
${phosphorImport}
// ProtoForge Generated Prototype: ${siteName}
// Generated with ProtoForge (Prompt-to-UI Prototype Generator)

export default function ${componentName}() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased selection:bg-green selection:text-white"${themeVars ? ` style={${themeVars} as React.CSSProperties}` : ''}>
`

  for (const block of blocks) {
    code += block.type === 'composition' ? compositionToTsx(block, config.theme as Partial<ThemeConfig>) : generateBlockTSX(block)
  }

  code += `    </div>
  );
}
`
  return code
}

function escapeString(val: unknown): string {
  if (typeof val !== 'string') return ''
  return val.replace(/"/g, '&quot;').replace(/{/g, '&#123;').replace(/}/g, '&#125;')
}

function generateBlockTSX(block: BlockConfig): string {
  const { type, variant, props } = block

  switch (type) {
    case 'navbar': {
      const logo = (props.logo as string) || 'ProtoForge'
      const ctaText = (props.ctaText as string) || 'Get Started'
      const links = Array.isArray(props.links) ? props.links : ['Features', 'Pricing', 'About']
      return `
      {/* Navbar: ${variant} */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <span className="font-bold text-xl tracking-tight text-green">${escapeString(logo)}</span>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              ${links.map((l) => `<a href="#${String(l).toLowerCase()}" className="hover:text-green transition-colors">${escapeString(l)}</a>`).join('\n              ')}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <button className="px-4 py-2 text-sm font-semibold text-white bg-green hover:bg-green rounded-lg shadow-sm transition-all">
              ${escapeString(ctaText)}
            </button>
          </div>
        </div>
      </header>
`
    }

    case 'hero': {
      const headline = (props.headline as string) || 'Build Something Extraordinary'
      const subheadline = (props.subheadline as string) || 'Transform your workflow with structured AI generation.'
      const badge = (props.badge as string) || 'Now Available'
      const primaryCta = (props.primaryCta as string) || 'Get Started Free'
      const secondaryCta = (props.secondaryCta as string) || 'Watch Demo'

      return `
      {/* Hero Section */}
      <section className="py-20 lg:py-28 px-4 sm:px-6 max-w-5xl mx-auto text-center">
        ${badge ? `<div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-green text-green border border-green mb-6">
          <span>${escapeString(badge)}</span>
        </div>` : ''}
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
          ${escapeString(headline)}
        </h1>
        <p className="mt-6 text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
          ${escapeString(subheadline)}
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <button className="px-6 py-3.5 text-base font-semibold text-white bg-green hover:bg-green rounded-xl shadow-md hover:shadow-lg transition-all inline-flex items-center gap-2">
            <span>${escapeString(primaryCta)}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          ${secondaryCta ? `<button className="px-6 py-3.5 text-base font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-sm transition-all">
            ${escapeString(secondaryCta)}
          </button>` : ''}
        </div>
      </section>
`
    }

    case 'features': {
      const title = (props.title as string) || 'Powerful Built-in Capabilities'
      const subtitle = (props.subtitle as string) || 'Everything you need to turn natural language into working software.'
      const items = Array.isArray(props.items) ? props.items : [
        { title: 'Lightning Fast', description: 'Generate high-fidelity prototypes in seconds.' },
        { title: 'Structured Schema', description: 'Deterministic JSON layout format mapped to components.' },
        { title: 'Full Visual Editing', description: 'Direct drag-and-drop and property inspection.' },
      ]

      return `
      {/* Features Grid */}
      <section className="py-16 sm:py-24 bg-white border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">${escapeString(title)}</h2>
            <p className="mt-4 text-base text-slate-600">${escapeString(subtitle)}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            ${items.map((it: any) => `
            <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200/70 hover:border-green transition-all">
              <div className="w-10 h-10 rounded-xl bg-green flex items-center justify-center text-green mb-5">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">${escapeString(it.title)}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">${escapeString(it.description)}</p>
            </div>`).join('')}
          </div>
        </div>
      </section>
`
    }

    case 'pricing': {
      const title = (props.title as string) || 'Simple, Transparent Pricing'
      const tiers = Array.isArray(props.tiers) ? props.tiers : [
        { name: 'Starter', price: '$0', description: 'For individuals exploring prototypes.', features: ['3 Projects', 'Community Components', 'HTML Export'] },
        { name: 'Pro', price: '$29', featured: true, description: 'For builders and startup teams.', features: ['Unlimited Projects', 'Targeted AI Editing', 'React TSX Export', 'Version History'] },
      ]

      return `
      {/* Pricing Section */}
      <section className="py-20 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-slate-900">${escapeString(title)}</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          ${tiers.map((t: any) => `
          <div className="relative p-8 rounded-2xl ${t.featured ? 'bg-white border-2 border-green shadow-xl' : 'bg-white border border-slate-200 shadow-sm'}">
            ${t.featured ? '<span className="absolute -top-3.5 right-6 px-3 py-1 rounded-full text-xs font-semibold bg-green text-white">Popular</span>' : ''}
            <h3 className="text-xl font-bold text-slate-900">${escapeString(t.name)}</h3>
            <p className="text-sm text-slate-500 mt-2">${escapeString(t.description)}</p>
            <div className="mt-6 flex items-baseline gap-1">
              <span className="text-4xl font-extrabold text-slate-900">${escapeString(t.price)}</span>
              <span className="text-slate-500 text-sm">/month</span>
            </div>
            <ul className="mt-8 space-y-3">
              ${(t.features || []).map((f: string) => `
              <li className="flex items-center gap-3 text-sm text-slate-600">
                <Check className="w-4 h-4 text-green flex-shrink-0" />
                <span>${escapeString(f)}</span>
              </li>`).join('')}
            </ul>
            <button className="mt-8 w-full py-3 rounded-xl font-semibold text-sm transition-all ${t.featured ? 'bg-green text-white hover:bg-green' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'}">
              Choose ${escapeString(t.name)}
            </button>
          </div>`).join('')}
        </div>
      </section>
`
    }

    case 'footer': {
      const logo = (props.logo as string) || 'ProtoForge'
      const copyright = (props.copyright as string) || `© ${new Date().getFullYear()} ${logo}. All rights reserved.`
      return `
      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <span className="font-bold text-lg text-slate-900">${escapeString(logo)}</span>
          <p className="text-sm text-slate-500">${escapeString(copyright)}</p>
        </div>
      </footer>
`
    }

    case 'dashboard-stats': {
      const title = (props.title as string) || 'Key Metrics'
      const items = Array.isArray(props.items) ? props.items : []
      return `
      {/* Dashboard Stats */}
      <section className="py-8 px-4 sm:px-6 max-w-7xl mx-auto">
        <h3 className="text-lg font-bold text-slate-900 mb-4">${escapeString(title)}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          ${items.map((it: any) => `
          <div className="p-5 rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="text-xs font-medium text-slate-500 mb-1">${escapeString(it.title)}</div>
            <div className="text-2xl font-bold text-slate-900 mb-1">${escapeString(it.value)}</div>
            <div className="text-xs font-semibold text-emerald-600">${escapeString(it.change || '')} ${escapeString(it.timeframe || '')}</div>
          </div>`).join('')}
        </div>
      </section>
`
    }

    case 'dashboard-chart': {
      const title = (props.title as string) || 'Performance'
      const total = (props.total as string) || '$1,248,920'
      const change = (props.change as string) || '+23.5%'
      return `
      {/* Dashboard Chart */}
      <section className="py-8 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="p-6 rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">${escapeString(title)}</h3>
              <div className="text-2xl font-bold text-slate-900 mt-1">${escapeString(total)} <span className="text-xs font-semibold text-emerald-600">${escapeString(change)}</span></div>
            </div>
          </div>
          <div className="h-48 bg-slate-50 rounded-lg border border-dashed border-slate-200 flex items-center justify-center text-slate-400 text-sm">
            [Chart Area: Interactive Visualizer]
          </div>
        </div>
      </section>
`
    }

    case 'data-table': {
      const title = (props.title as string) || 'Activity Ledger'
      const rows = Array.isArray(props.rows) ? props.rows : []
      return `
      {/* Data Table */}
      <section className="py-8 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 font-bold text-slate-900">${escapeString(title)}</div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                ${rows.map((r: any) => `
                <tr className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 font-medium text-slate-900">${escapeString(r.name)}</td>
                  <td className="py-3 px-4 text-slate-500">${escapeString(r.category || '')}</td>
                  <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-600">${escapeString(r.status || 'Active')}</span></td>
                  <td className="py-3 px-4 text-right font-mono font-semibold">${escapeString(r.amount || '')}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </section>
`
    }

    case 'kanban-board': {
      const title = (props.title as string) || 'Kanban Project Board'
      const columns = Array.isArray(props.columns) ? props.columns : []
      return `
      {/* Kanban Board */}
      <section className="py-8 px-4 sm:px-6 max-w-7xl mx-auto">
        <h3 className="text-lg font-bold text-slate-900 mb-4">${escapeString(title)}</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
          ${columns.map((col: any) => `
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="font-semibold text-sm text-slate-800 mb-3">${escapeString(col.title)} (${(col.cards || []).length})</div>
            <div className="space-y-2">
              ${(col.cards || []).map((c: any) => `
              <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-xs">
                <div className="text-xs font-bold text-slate-900">${escapeString(c.title)}</div>
                <div className="text-xs text-slate-500 mt-1">${escapeString(c.description || '')}</div>
              </div>`).join('')}
            </div>
          </div>`).join('')}
        </div>
      </section>
`
    }

    case 'bento-grid': {
      const title = (props.title as string) || 'Features'
      const items = Array.isArray(props.items) ? props.items : []
      return `
      {/* Bento Grid */}
      <section className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
        <h2 className="text-3xl font-extrabold text-slate-900 text-center mb-10">${escapeString(title)}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          ${items.map((it: any, i: number) => `
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm ${i === 0 ? 'md:col-span-2' : ''}">
            <h3 className="text-xl font-bold text-slate-900 mb-2">${escapeString(it.title)}</h3>
            <p className="text-sm text-slate-600">${escapeString(it.subtitle || '')}</p>
          </div>`).join('')}
        </div>
      </section>
`
    }

    case 'product-grid': {
      const title = (props.title as string) || 'Curated Products'
      const items = Array.isArray(props.items) ? props.items : []
      return `
      {/* Product Grid */}
      <section className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
        <h2 className="text-2xl font-bold text-slate-900 mb-8">${escapeString(title)}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          ${items.map((it: any) => `
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col justify-between">
            <div className="aspect-[3/4] bg-slate-100 relative">
              ${it.imageUrl ? `<img src="${escapeString(it.imageUrl)}" alt="${escapeString(it.name)}" className="w-full h-full object-cover" />` : ''}
            </div>
            <div className="p-4">
              <div className="font-semibold text-sm text-slate-900">${escapeString(it.name)}</div>
              <div className="font-mono font-bold text-slate-900 mt-2">${escapeString(it.price)}</div>
            </div>
          </div>`).join('')}
        </div>
      </section>
`
    }

    default: {
      return `
      {/* Block: ${type} (${variant}) */}
      <section className="py-12 px-4 sm:px-6 max-w-5xl mx-auto border-b border-slate-200/50">
        <div className="text-center">
          <h3 className="text-xl font-bold text-slate-900 capitalize">${type} Section</h3>
        </div>
      </section>
`
    }
  }
}
