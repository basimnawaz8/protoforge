import type { SiteConfig, BlockConfig, ThemeConfig } from '@/blocks/types'
import { GENERATION_PROMPT, buildGenerationUserText } from '@/lib/generation-prompt'
import { lintDesign, type LintReport } from '@/lib/design-lint'
import { checkRequirements, extractRequirements, type RequirementCheck } from '@/lib/prompt-requirements'
import { validateAndRepairSiteConfig } from '@/lib/schema-validator'
import { callGeminiJsonWithFallback, getGeminiKey, getGeminiModel } from '@/lib/gemini'
import { resolveClientProviders } from '@/lib/ai-settings'
import { runProviderChain, type ProviderId } from '@/lib/ai-providers'

export interface DesignInference {
  modality:
    | 'fintech-dashboard'
    | 'kanban-app'
    | 'ecommerce-luxury'
    | 'restaurant-culinary'
    | 'architecture-portfolio'
    | 'travel-booking'
    | 'education-platform'
    | 'healthcare-clinic'
    | 'fitness-mobile'
    | 'saas-marketing'
    | 'developer-platform'
    | 'custom'
  brandName: string
  themePreset: Partial<ThemeConfig>
  summary: string
}

export interface GenerationOutcome {
  config: SiteConfig
  source: 'ai' | 'gemini' | 'synthesizer'
  inference?: DesignInference
  /** Provider that produced the layout, when source is 'ai' or 'gemini'. */
  provider?: ProviderId
  /** Model that produced the layout, when source is 'ai' or 'gemini'. */
  model?: string
  /** Why the offline synthesizer was used instead of live AI. */
  fallbackReason?: string
  /** Design direction the model was asked to follow. */
  direction?: { id: string; name: string; source: 'user' | 'sampled'; moves?: string[] }
  /** The model's own design brief (as returned; not verified). */
  brief?: Record<string, unknown>
  /** Rule-based design checks and repairs applied after generation. */
  lint?: LintReport
  /** What the request asked for and whether the design has it (rule-based). */
  requirements?: RequirementCheck
}

export interface GenerateOptions {
  direction?: string
  seed?: number
  /** Reference image for Image-to-UI (base64 without the data: prefix). Gemini only. */
  image?: { mimeType: string; data: string }
}

/** The original request, without a "Revision request:" suffix added by the AI panel. */
const basePrompt = (prompt: string) => prompt.split(/\n\nRevision request:/)[0]

function finish(raw: unknown, prompt: string): { config: SiteConfig; brief?: Record<string, unknown>; lint: LintReport; requirements: RequirementCheck } {
  const validated = validateAndRepairSiteConfig(raw, prompt).config
  const { config, report } = lintDesign(validated, prompt)
  const b = raw && typeof raw === 'object' ? (raw as Record<string, unknown>).brief : undefined
  const brief = b && typeof b === 'object' && !Array.isArray(b) ? (b as Record<string, unknown>) : undefined
  if (config.theme && raw && typeof raw === 'object') {
    const d = (raw as Record<string, { name?: string }>)._direction
    if (d?.name) config.theme.direction = d.name
  }
  return { config, brief, lint: report, requirements: checkRequirements(config, extractRequirements(basePrompt(prompt))) }
}

/**
 * Stage 1: Semantic Prompt Analysis & Domain Modality Inference
 */
export function analyzePromptDomain(prompt: string): DesignInference {
  const brandName = extractBrandName(prompt)

  // 1. Mobile Fitness / Athletic Tracker
  if (/\b(fitness|workout|exercise|gym|athletic|runner|cardio|running|heart\s*rate|steps|calories|reps)\b/i.test(prompt)) {
    return {
      modality: 'fitness-mobile',
      brandName: brandName || 'PulseFit Mobile',
      themePreset: {
        bg0: '#090d09', bg1: '#111711', bg2: '#1a231a', bg3: '#243124', bg4: '#304130', bg5: '#3e533e',
        text0: '#f7fee7', text1: '#ecfccb', text2: '#bef264', text3: '#84cc16',
        accent: '#84cc16', accentDim: '#65a30d',
        borderDefault: '#263826', borderSubtle: '#162216', borderHover: '#385238',
        fontSans: 'Plus Jakarta Sans', fontDisplay: 'Plus Jakarta Sans', fontMono: 'JetBrains Mono',
        radius: 12, radiusLg: 18,
      },
      summary: 'Mobile-first athletic conditioning dashboard with biometric metrics, heart rate zones, routine logs, and structured coaching protocols.',
    }
  }

  // 2. Healthcare / Clinical Portal & Appointments
  if (/\b(health(?:care)?|medical|clinic|doctor|patient|appointment|hospital|wellness|telehealth|clinical|provider)\b/i.test(prompt)) {
    return {
      modality: 'healthcare-clinic',
      brandName: brandName || 'NovaHealth Care',
      themePreset: {
        bg0: '#07151a', bg1: '#0b2027', bg2: '#112d37', bg3: '#183c49', bg4: '#214e5e', bg5: '#2b6275',
        text0: '#f0fdfa', text1: '#ccfbf1', text2: '#99f6e4', text3: '#5eead4',
        accent: '#0d9488', accentDim: '#0f766e',
        borderDefault: '#16434f', borderSubtle: '#0e2b33', borderHover: '#1f5a6a',
        fontSans: 'Public Sans', fontDisplay: 'Public Sans', fontMono: 'JetBrains Mono',
        radius: 8, radiusLg: 12,
      },
      summary: 'Accessible patient healthcare portal with vital signs telemetry, appointment ledger, multidisciplinary clinical specialties, and provider inquiry.',
    }
  }

  // 3. Online Education / LMS & Academy
  if (/\b(education|courses?|learning|lms|students?|lessons?|curriculum|study|academy|syllabus|elearning|university)\b/i.test(prompt)) {
    return {
      modality: 'education-platform',
      brandName: brandName || 'Nexus Academy',
      themePreset: {
        bg0: '#0c0a17', bg1: '#120f24', bg2: '#1b1736', bg3: '#26204a', bg4: '#332b61', bg5: '#42387a',
        text0: '#f8fafc', text1: '#e2e8f0', text2: '#a5b4fc', text3: '#6366f1',
        accent: '#8b5cf6', accentDim: '#7c3aed',
        borderDefault: '#27204e', borderSubtle: '#171333', borderHover: '#3b3272',
        fontSans: 'Public Sans', fontDisplay: 'Plus Jakarta Sans', fontMono: 'JetBrains Mono',
        radius: 8, radiusLg: 12,
      },
      summary: 'Comprehensive student learning dashboard with study cadence tracking, enrolled course cards, syllabus ledger, and academic metrics.',
    }
  }

  // 4. Hospitality / Restaurant / Culinary
  if (/\b(restaurant|ramen|food|caf[eé]|bistro|dining|sushi|culinary|chef|baker|bakery)\b/i.test(prompt)) {
    return {
      modality: 'restaurant-culinary',
      brandName: brandName || 'Kuroshio Ramen',
      themePreset: {
        bg0: '#130f0d', bg1: '#1c1714', bg2: '#28211d', bg3: '#382e29', bg4: '#4a3d36', bg5: '#5e4e46',
        text0: '#fdf8f5', text1: '#f3e8e2', text2: '#cca895', text3: '#997d6d',
        accent: '#ea580c', accentDim: '#c2410c',
        borderDefault: '#3b2f28', borderSubtle: '#261e1a', borderHover: '#524138',
        fontSans: 'Outfit', fontDisplay: 'Cinzel', fontMono: 'JetBrains Mono',
        radius: 8, radiusLg: 14,
      },
      summary: 'Artisanal culinary showcase featuring seasonal menu highlights, chef philosophy, food imagery, and instant reservations.',
    }
  }

  // 5. Travel & Hospitality Booking
  if (/\b(travel|tours?|hotels?|destinations?|flights?|trips?|vacations?|resorts?|hospitality|expeditions?|airbnb|villas?)\b/i.test(prompt)) {
    return {
      modality: 'travel-booking',
      brandName: brandName || 'AeroVenture Stays',
      themePreset: {
        bg0: '#08121a', bg1: '#0e1c27', bg2: '#162938', bg3: '#1f384c', bg4: '#2a4962', bg5: '#375c7a',
        text0: '#f8fafc', text1: '#e2e8f0', text2: '#94a3b8', text3: '#64748b',
        accent: '#0284c7', accentDim: '#0369a1',
        borderDefault: '#1e3a52', borderSubtle: '#122535', borderHover: '#2b5273',
        fontSans: 'Plus Jakarta Sans', fontDisplay: 'Plus Jakarta Sans', fontMono: 'JetBrains Mono',
        radius: 10, radiusLg: 16,
      },
      summary: 'Immersive travel discovery and booking portal featuring curated destination cards, experiential bento highlights, and worldwide travel stats.',
    }
  }

  // 6. Luxury / High-Fashion Ecommerce
  if (/\b(fashion|luxury|ecommerce|e-commerce|shop|apparel|clothing|boutique|jewelry|couture)\b/i.test(prompt)) {
    return {
      modality: 'ecommerce-luxury',
      brandName: brandName || 'Maison Vane',
      themePreset: {
        bg0: '#141211', bg1: '#1c1917', bg2: '#292524', bg3: '#3d3835', bg4: '#524b47', bg5: '#6b635e',
        text0: '#fdfbf7', text1: '#f5f0e8', text2: '#d4ccbf', text3: '#a3998b',
        accent: '#c5a880', accentDim: '#a88c65',
        borderDefault: '#36312e', borderSubtle: '#262220', borderHover: '#4d4642',
        fontSans: 'Public Sans', fontDisplay: 'Playfair Display', fontMono: 'JetBrains Mono',
        radius: 4, radiusLg: 8,
      },
      summary: 'Editorial luxury commerce storefront with bespoke typography, curated product catalog, and craft storytelling.',
    }
  }

  // 7. Architectural / Creative Portfolio
  if (/\b(portfolio|architect(?:ural|ure)?|creative|studio|designer|personal|photography|monograph)\b/i.test(prompt)) {
    return {
      modality: 'architecture-portfolio',
      brandName: brandName || 'Studio Kōsen',
      themePreset: {
        bg0: '#0a0a0a', bg1: '#121212', bg2: '#1e1e1e', bg3: '#2a2a2a', bg4: '#383838', bg5: '#484848',
        text0: '#ffffff', text1: '#e4e4e7', text2: '#a1a1aa', text3: '#71717a',
        accent: '#e4e4e7', accentDim: '#a1a1aa',
        borderDefault: '#27272a', borderSubtle: '#18181b', borderHover: '#3f3f46',
        fontSans: 'Bricolage Grotesque', fontDisplay: 'Bricolage Grotesque', fontMono: 'Bricolage Grotesque',
        radius: 2, radiusLg: 4,
      },
      summary: 'Minimalist editorial folio prioritizing expansive project photography, severe typography, and generous whitespace.',
    }
  }

  // 8. Project Management / Kanban Workflow
  if (/\b(kanban|project\s+management|tasks?|sprints?|scrum|trello|jira|flowboard)\b/i.test(prompt)) {
    return {
      modality: 'kanban-app',
      brandName: brandName || 'FlowForge',
      themePreset: {
        bg0: '#090d16', bg1: '#0f172a', bg2: '#1e293b', bg3: '#334155', bg4: '#475569', bg5: '#64748b',
        text0: '#f8fafc', text1: '#e2e8f0', text2: '#94a3b8', text3: '#64748b',
        accent: '#10b981', accentDim: '#059669',
        borderDefault: '#334155', borderSubtle: '#1e293b', borderHover: '#475569',
        fontSans: 'Plus Jakarta Sans', fontDisplay: 'Plus Jakarta Sans', fontMono: 'JetBrains Mono',
        radius: 8, radiusLg: 12,
      },
      summary: 'Collaborative task execution workspace with sprint columns, priority queues, and team throughput metrics.',
    }
  }

  // 9. SaaS Marketing / Product Launch / High-Conversion Landing Page
  if (/\b(saas|software|marketing|landing\s+page|b2b|subscription|startup\s+launch|product\s+hunt|pricing)\b/i.test(prompt)) {
    return {
      modality: 'saas-marketing',
      brandName: brandName || 'Synthetix AI',
      themePreset: {
        bg0: '#080811', bg1: '#0e0e1c', bg2: '#16162a', bg3: '#20203a', bg4: '#2c2c4e', bg5: '#3a3a64',
        text0: '#f8fafc', text1: '#cbd5e1', text2: '#94a3b8', text3: '#64748b',
        accent: '#6366f1', accentDim: '#4f46e5',
        borderDefault: '#1e1e38', borderSubtle: '#121224', borderHover: '#2e2e54',
        fontSans: 'Public Sans', fontDisplay: 'Public Sans', fontMono: 'JetBrains Mono',
        radius: 8, radiusLg: 12,
      },
      summary: 'High-conversion SaaS marketing landing page with interactive hero, feature bento grid, enterprise metrics, transparent pricing tiers, and FAQ.',
    }
  }

  // 10. Fintech / Trading / Executive Dashboard
  if (/\b(fintech|balance|balances|analytics|trading|treasury|ledger|banking|liquidity|invest(?:ment|ing)|capital|crypto|dashboard)\b/i.test(prompt)) {
    return {
      modality: 'fintech-dashboard',
      brandName: brandName || 'Apex Capital',
      themePreset: {
        bg0: '#070a11', bg1: '#0e1320', bg2: '#141c2e', bg3: '#1b253c', bg4: '#23304c', bg5: '#2c3c5e',
        text0: '#f8fafc', text1: '#cbd5e1', text2: '#94a3b8', text3: '#64748b',
        accent: '#6366f1', accentDim: '#4f46e5',
        borderDefault: '#1e293b', borderSubtle: '#141e2e', borderHover: '#334155',
        fontSans: 'Public Sans', fontDisplay: 'Public Sans', fontMono: 'JetBrains Mono',
        radius: 8, radiusLg: 12,
      },
      summary: 'Data-dense financial operations interface with real-time liquidity charts, ledger, and multi-currency metrics.',
    }
  }

  // Default: Developer Platform / API Tooling
  return {
    modality: 'developer-platform',
    brandName: brandName || 'ProtoForge Engine',
    themePreset: {
      bg0: '#090d16', bg1: '#0e1626', bg2: '#142036', bg3: '#1c2b48', bg4: '#25395e', bg5: '#314876',
      text0: '#f8fafc', text1: '#cbd5e1', text2: '#94a3b8', text3: '#64748b',
      accent: '#6366f1', accentDim: '#4f46e5',
      borderDefault: '#1e293b', borderSubtle: '#131b2e', borderHover: '#334155',
      fontSans: 'Public Sans', fontDisplay: 'Public Sans', fontMono: 'JetBrains Mono',
      radius: 8, radiusLg: 12,
    },
    summary: 'Developer platform prototype with architectural bento components, technical metrics, and code integration points.',
  }
}

function extractBrandName(prompt: string): string {
  // Check for quoted names: 'called "XYZ"', 'named "XYZ"'
  const quotedMatch = prompt.match(/(?:called|named|for)\s+["']([^"']+)["']/i)
  if (quotedMatch?.[1]) return quotedMatch[1].trim()

  const words = prompt.trim().split(/\s+/)
  const stopWords = new Set(['create', 'build', 'design', 'a', 'an', 'the', 'for', 'with', 'and', 'modern', 'new', 'website', 'landing', 'page', 'app', 'dashboard', 'tool'])
  const meaningful = words.filter((w) => !stopWords.has(w.toLowerCase())).slice(0, 3)

  if (meaningful.length > 0) {
    return meaningful.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  }
  return 'ProtoForge Project'
}

/**
 * Stage 2 & 3: Synthesize Tailored Layout Architecture
 * Invoked when offline or when no Gemini API key is configured.
 * Generates genuine domain-specific block configurations rather than static templates.
 */
export function synthesizeTailoredLayout(prompt: string): SiteConfig {
  const inference = analyzePromptDomain(prompt)
  const { modality, brandName, themePreset } = inference

  switch (modality) {
    case 'fintech-dashboard': {
      const blocks: BlockConfig[] = [
        {
          id: 'block-app-nav-1',
          type: 'app-sidebar',
          variant: 'default',
          props: {
            appName: brandName,
            workspace: 'Global Treasury Engine',
            items: [
              { label: 'Overview', icon: 'LayoutDashboard', active: true },
              { label: 'Multi-Currency', icon: 'CreditCard', badge: 'Live' },
              { label: 'Yield Matrix', icon: 'BarChart2' },
              { label: 'Risk Modeling', icon: 'Users', badge: 'Active' },
              { label: 'API & Sweeps', icon: 'Settings' },
            ],
            userName: 'Alex Rivera',
            userRole: 'Treasurer',
          },
        },
        {
          id: 'block-dashboard-stats-1',
          type: 'dashboard-stats',
          variant: 'cards',
          props: {
            title: 'Real-Time Monitored Liquidity',
            subtitle: 'Automated sweep routes across banking rails and prime brokers',
            items: [
              { title: 'Total Portfolio Yield', value: '$18,492,810.00', change: '+5.24% APY', isPositive: true, timeframe: 'real-time sweep', icon: 'TrendingUp' },
              { title: 'Available Operating Cash', value: '$4,120,500.00', change: '+12.1%', isPositive: true, timeframe: 'vs last week', icon: 'DollarSign' },
              { title: 'Monitored Entities', value: '14 Subsidiaries', change: '100% synced', isPositive: true, timeframe: 'Tier-1 banks', icon: 'Users' },
              { title: 'Daily Sweep Volume', value: '$840,250.00', change: '-1.4%', isPositive: false, timeframe: 'optimal routing', icon: 'Activity' },
            ],
          },
        },
        {
          id: 'block-dashboard-chart-1',
          type: 'dashboard-chart',
          variant: 'area',
          props: {
            title: 'Yield Curve & Sweep Throughput',
            subtitle: 'Weighted return on idle funds across T-Bills, Repo, and overnight deposits',
            total: '$18,492,810.00',
            change: '+5.24% risk-adjusted yield',
            points: [
              { label: '01:00', value: 14.2 }, { label: '04:00', value: 14.8 }, { label: '07:00', value: 15.6 },
              { label: '10:00', value: 16.9 }, { label: '13:00', value: 17.4 }, { label: '16:00', value: 18.1 },
              { label: '19:00', value: 18.3 }, { label: '22:00', value: 18.5 },
            ],
          },
        },
        {
          id: 'block-data-table-1',
          type: 'data-table',
          variant: 'default',
          props: {
            title: 'Automated Sweep Ledger',
            subtitle: 'Audit trail of recent treasury events and programmatic transfers',
            rows: [
              { id: 'SW-8921', name: 'USDC -> T-Bill Overnight Sweep', subtitle: 'JPMorgan NY Prime #4910', status: 'completed', amount: '+$1,450,000.00', date: 'Today, 2:15 PM', category: 'Overnight' },
              { id: 'SW-8922', name: 'EUR Liquidity Rebalance', subtitle: 'Deutsche Bank Frankfurt', status: 'completed', amount: '+€840,000.00', date: 'Today, 11:30 AM', category: 'FX Sweep' },
              { id: 'SW-8923', name: 'Silicon Valley Payroll Reserve', subtitle: 'Mercury Operational Account', status: 'active', amount: '-$320,000.00', date: 'Today, 09:12 AM', category: 'Payroll' },
              { id: 'SW-8924', name: 'Brex Card Settlement', subtitle: 'Automated batch wire', status: 'completed', amount: '-$94,210.50', date: 'Yesterday', category: 'Settlement' },
              { id: 'SW-8925', name: 'Yield Dividend Distribution', subtitle: 'Franklin Templeton On-Chain', status: 'completed', amount: '+$42,180.20', date: 'Nov 26, 2026', category: 'Yield' },
            ],
          },
        },
      ]

      return {
        name: brandName,
        theme: themePreset,
        pages: [{ id: 'page-home', name: 'Dashboard', path: '/', blocks }],
        blocks,
      }
    }

    case 'kanban-app': {
      const blocks: BlockConfig[] = [
        {
          id: 'block-app-nav-1',
          type: 'app-sidebar',
          variant: 'default',
          props: {
            appName: brandName,
            workspace: 'Sprint Cycle 42',
            items: [
              { label: 'Board', icon: 'LayoutDashboard', active: true },
              { label: 'Roadmap', icon: 'BarChart2' },
              { label: 'Team Activity', icon: 'Users', badge: '6' },
              { label: 'Workflow Rules', icon: 'Settings' },
            ],
            userName: 'Maya Lin',
            userRole: 'Sprint Master',
          },
        },
        {
          id: 'block-dashboard-stats-1',
          type: 'dashboard-stats',
          variant: 'compact',
          props: {
            items: [
              { title: 'Sprint Velocity', value: '48 pts', change: '+12% vs last cycle', isPositive: true, icon: 'TrendingUp' },
              { title: 'Open Issues', value: '18 tasks', change: '4 high priority', isPositive: false, icon: 'Activity' },
              { title: 'Cycle Time', value: '2.4 days', change: '-18% faster', isPositive: true, icon: 'Clock' },
              { title: 'Release Date', value: 'Dec 4', change: 'On track', isPositive: true, icon: 'Calendar' },
            ],
          },
        },
        {
          id: 'block-kanban-1',
          type: 'kanban-board',
          variant: 'default',
          props: {
            title: `${brandName} Task Stream`,
            subtitle: 'Active development pipeline and cross-functional backlog',
            columns: [
              {
                id: 'col-todo',
                title: 'Backlog',
                cards: [
                  { id: 't-1', title: 'Generative Design Reasoning Pipeline', description: 'Replace static templates with multi-stage prompt analysis.', priority: 'urgent', tag: 'Core AI', assignee: 'Devon' },
                  { id: 't-2', title: 'Color Token Contrast Harmonization', description: 'Ensure dark surface contrast meets WCAG AAA standards.', priority: 'medium', tag: 'Design', assignee: 'Priya' },
                ],
              },
              {
                id: 'col-in-prog',
                title: 'In Progress',
                cards: [
                  { id: 't-3', title: 'Add Application Primitives', description: 'Build Kanban, Table, and Dashboard metric blocks.', priority: 'high', tag: 'Engineering', assignee: 'Marcus', dueDate: 'Today' },
                  { id: 't-4', title: 'Google Stitch Layout Integration', description: 'Integrate studio Figma-like design assets.', priority: 'medium', tag: 'Tooling', assignee: 'Maya' },
                ],
              },
              {
                id: 'col-done',
                title: 'Done',
                cards: [
                  { id: 't-5', title: 'Repository Identity Audit', description: 'Rebranded all OpenPage identifiers to ProtoForge.', priority: 'high', tag: 'Milestone', assignee: 'Team' },
                ],
              },
            ],
          },
        },
      ]

      return {
        name: brandName,
        theme: themePreset,
        pages: [{ id: 'page-home', name: 'Sprint Board', path: '/', blocks }],
        blocks,
      }
    }

    case 'ecommerce-luxury': {
      const blocks: BlockConfig[] = [
        {
          id: 'block-navbar-1',
          type: 'navbar',
          variant: 'centered',
          props: {
            logo: brandName,
            links: ['Collections', 'Editorial', 'Maison', 'Archive'],
            ctaText: 'Client Services',
          },
        },
        {
          id: 'block-hero-1',
          type: 'hero',
          variant: 'split',
          props: {
            badge: 'Autumn / Winter Edition',
            headline: 'Timeless Silhouettes. Uncompromising Craft.',
            subheadline: 'Meticulously tailored garments crafted in Northern Italy from ethically sheared pure virgin wool and hand-spun mulberry silk.',
            primaryCta: 'Explore Collection',
            secondaryCta: 'The Atelier',
            heroImage: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=1200&q=80',
          },
        },
        {
          id: 'block-product-grid-1',
          type: 'product-grid',
          variant: 'default',
          props: {
            label: 'Ready to Wear',
            title: 'Selected Atelier Pieces',
            subtitle: 'Each garment is numbered and produced in limited runs of eighty pieces.',
            items: [
              {
                id: 'p-1',
                name: 'Cashmere Double-Breasted Greatcoat',
                price: '$1,850.00',
                badge: 'Limited Run',
                category: 'Outerwear',
                imageUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=600&q=80',
              },
              {
                id: 'p-2',
                name: 'Hand-Stitched Calfskin Weekender',
                price: '$1,240.00',
                originalPrice: '$1,450.00',
                badge: 'Archive',
                category: 'Leather Goods',
                imageUrl: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=600&q=80',
              },
              {
                id: 'p-3',
                name: 'Pleated Raw Silk Evening Trouser',
                price: '$680.00',
                badge: 'New Arrival',
                category: 'Tailoring',
                imageUrl: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=600&q=80',
              },
              {
                id: 'p-4',
                name: 'Sculptural Polished Brass Belt',
                price: '$390.00',
                category: 'Accessories',
                imageUrl: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=600&q=80',
              },
            ],
          },
        },
        {
          id: 'block-bento-1',
          type: 'bento-grid',
          variant: 'default',
          props: {
            label: 'Philosophy',
            title: 'Heritage Meets Modernity',
            subtitle: 'Preserving centenarian textile traditions in modern minimalist forms.',
            items: [
              {
                title: 'Traceable Sourcing',
                subtitle: 'Zero synthetic blends. 100% natural, biodegradable fibers sourced from regenerative mills.',
                tag: 'Origin',
                size: 'large',
                imageUrl: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=800&q=80',
              },
              {
                title: 'Lifetime Repairs',
                subtitle: 'Complimentary restorative tailoring for every garment, guaranteed indefinitely.',
                tag: 'Service',
                size: 'small',
              },
              {
                title: 'Private Fittings',
                subtitle: 'Bespoke concierge consultations in Milan, Paris, London, and New York.',
                tag: 'Bespoke',
                size: 'small',
              },
            ],
          },
        },
        {
          id: 'block-newsletter-1',
          type: 'newsletter',
          variant: 'simple',
          props: {
            title: 'The Maison Gazette',
            subtitle: 'Privileged access to capsule previews, private sales, and seasonal exhibitions.',
            buttonText: 'Request Invitation',
            socialProof: 'Join 14,000 collectors worldwide',
          },
        },
        {
          id: 'block-footer-1',
          type: 'footer',
          variant: 'multi-column',
          props: {
            logo: brandName,
            copyright: `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`,
            links: ['Client Service', 'Privacy Policy', 'Atelier Locations', 'Press Inquiries'],
          },
        },
      ]

      return {
        name: brandName,
        theme: themePreset,
        pages: [{ id: 'page-home', name: 'Storefront', path: '/', blocks }],
        blocks,
      }
    }

    case 'restaurant-culinary': {
      const blocks: BlockConfig[] = [
        {
          id: 'block-navbar-1',
          type: 'navbar',
          variant: 'centered',
          props: {
            logo: brandName,
            links: ['Menu', 'Philosophy', 'Private Dining', 'Location'],
            ctaText: 'Reserve Table',
          },
        },
        {
          id: 'block-hero-1',
          type: 'hero',
          variant: 'split',
          props: {
            badge: 'Michelin Guide 2026',
            headline: '36-Hour Simmered Broth. Hand-Rolled Noodles.',
            subheadline: 'Deep umami broths crafted daily using heritage heritage Berkshire pork bones, wild Hokkaido kombu, and locally aged white miso.',
            primaryCta: 'Book Reservation',
            secondaryCta: 'View Tasting Menu',
            heroImage: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1200&q=80',
          },
        },
        {
          id: 'block-features-1',
          type: 'features',
          variant: 'grid',
          props: {
            label: 'Our Craft',
            title: 'The Art of the Bowl',
            subtitle: 'Every element prepared with monastic discipline.',
            items: [
              { icon: 'Zap', title: '36-Hour Tonkotsu', description: 'Simmered continuously at high boil to emulsify collagen and marrow into creamy liquid gold.' },
              { icon: 'Star', title: 'Hand-Pulled Alkaline Noodles', description: 'Crafted fresh each dawn using high-protein domestic stone-ground wheat.' },
              { icon: 'Globe', title: 'Aged Tare & Truffle Aroma', description: 'Shoyu barrel-aged for three summers in cedar casks in Nagano Prefecture.' },
            ],
          },
        },
        {
          id: 'block-gallery-1',
          type: 'gallery',
          variant: 'grid',
          props: {
            title: 'Culinary Moments',
            images: [
              { src: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=600&q=80', alt: 'Signature Chashu Ramen' },
              { src: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=600&q=80', alt: 'Torched Hamachi' },
              { src: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=600&q=80', alt: 'Atmospheric Hinoki Counter' },
            ],
          },
        },
        {
          id: 'block-testimonials-1',
          type: 'testimonials',
          variant: 'spotlight',
          props: {
            title: 'Critic Recognition',
            items: [
              { name: 'Kenji Takahashi', role: 'Tokyo Gastronomy Review', quote: 'The depth of Kuroshio broth is unparalleled in the city. A transcendent triumph of patience.', rating: 5 },
            ],
          },
        },
        {
          id: 'block-contact-1',
          type: 'contact',
          variant: 'form',
          props: {
            title: 'Reserve Your Evening',
            subtitle: 'Counter seatings available Wednesday through Sunday at 6:00 PM and 8:30 PM.',
          },
        },
        {
          id: 'block-footer-1',
          type: 'footer',
          variant: 'simple',
          props: {
            logo: brandName,
            copyright: `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`,
            links: ['Reservations', 'Dietary Notes', 'Press', 'Directions'],
          },
        },
      ]

      return {
        name: brandName,
        theme: themePreset,
        pages: [{ id: 'page-home', name: 'Restaurant', path: '/', blocks }],
        blocks,
      }
    }

    case 'architecture-portfolio': {
      const blocks: BlockConfig[] = [
        {
          id: 'block-navbar-1',
          type: 'navbar',
          variant: 'default',
          props: {
            logo: brandName,
            links: ['Monographs', 'Practice', 'Awards', 'Contact'],
            ctaText: 'Commission',
          },
        },
        {
          id: 'block-hero-1',
          type: 'hero',
          variant: 'minimal',
          props: {
            headline: 'Sculpting Space, Light and Concrete.',
            subheadline: 'An architectural practice focused on contemplative domestic spaces, cultural pavilions, and contextual civic structures.',
            primaryCta: 'View Selected Works',
            secondaryCta: 'Practice Profile',
          },
        },
        {
          id: 'block-gallery-1',
          type: 'gallery',
          variant: 'masonry',
          props: {
            title: 'Selected Works (2020 – 2026)',
            images: [
              { src: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80', alt: 'House over Kamogawa, Kyoto' },
              { src: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80', alt: 'Pavilion of Silent Resonance' },
              { src: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80', alt: 'Ochotona Retreat' },
            ],
          },
        },
        {
          id: 'block-bento-1',
          type: 'bento-grid',
          variant: 'default',
          props: {
            eyebrow: 'Spatial Research',
            title: 'Monograph Highlights & Material Studies',
            subtitle: 'Iterative physical prototypes examining cast-in-place raw concrete, timber joints, and solar orientation.',
            items: [
              {
                title: 'Thermal Mass Cavities',
                subtitle: 'Passive diurnal cooling using hollow uninsulated stone channels.',
                tag: 'Passive Design',
                size: 'large',
                image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
              },
              {
                title: 'Charred Yakisugi Cedar',
                subtitle: 'Traditional carbonization resisting maritime rain and pestilence.',
                tag: 'Materiality',
                size: 'medium',
              },
              {
                title: 'Diffused Zenithal Light',
                subtitle: 'North-facing skylight shafts calibrated for reading rooms.',
                tag: 'Phenomenology',
                size: 'small',
              },
            ],
          },
        },
        {
          id: 'block-stats-1',
          type: 'stats',
          variant: 'grid',
          props: {
            title: 'Practice Metrics',
            items: [
              { value: '28', label: 'Completed Monographs' },
              { value: '4', label: 'AIA Design Honors' },
              { value: '16', label: 'Years of Practice' },
              { value: '100%', label: 'Passive Solar Integration' },
            ],
          },
        },
        {
          id: 'block-content-1',
          type: 'content',
          variant: 'prose',
          props: {
            body: `## Design Philosophy

Architecture is not the imposition of foreign mass onto landscape; it is the excavation of light from void. 
Every commission begins with an eight-week solar and acoustic survey of the topography, honoring natural micro-climates.`,
          },
        },
        {
          id: 'block-contact-1',
          type: 'contact',
          variant: 'form',
          props: {
            title: 'Inquire for Private Commissions',
            subtitle: 'We accept four new architectural commissions per calendar year.',
          },
        },
        {
          id: 'block-footer-1',
          type: 'footer',
          variant: 'minimal',
          props: {
            logo: brandName,
            copyright: `© ${new Date().getFullYear()} ${brandName}.`,
            links: ['Kyoto Office', 'Zurich Studio', 'Archive'],
          },
        },
      ]

      return {
        name: brandName,
        theme: themePreset,
        pages: [{ id: 'page-home', name: 'Portfolio', path: '/', blocks }],
        blocks,
      }
    }

    case 'travel-booking': {
      const blocks: BlockConfig[] = [
        {
          id: 'block-navbar-1',
          type: 'navbar',
          variant: 'default',
          props: {
            logo: brandName,
            links: ['Destinations', 'Private Villas', 'Expeditions', 'Concierge'],
            ctaText: 'Plan Journey',
          },
        },
        {
          id: 'block-hero-1',
          type: 'hero',
          variant: 'gradient',
          props: {
            badge: '2026 Private Collection',
            headline: 'Discover Earth’s Most Remote Sanctuaries',
            subheadline: 'Handpicked private villas, chartered expeditions, and immersive cultural journeys curated with bespoke concierge service.',
            primaryCta: 'Explore Sanctuaries',
            secondaryCta: 'Custom Itinerary',
          },
        },
        {
          id: 'block-product-grid-1',
          type: 'product-grid',
          variant: 'default',
          props: {
            label: 'Curated Escapes',
            title: 'Featured Sanctuaries & Private Estates',
            subtitle: 'Inspected rigorously across 140 luxury hospitality benchmarks.',
            items: [
              {
                id: 'dest-1',
                name: 'Amalfi Cliffside Glass Sanctuary',
                price: '$1,450 / night',
                originalPrice: '$1,800',
                badge: 'Private Beach',
                rating: 4.98,
                category: 'Italy',
                imageUrl: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=800&q=80',
              },
              {
                id: 'dest-2',
                name: 'Kyoto Bamboo Forest Ryokan',
                price: '$980 / night',
                badge: 'Onsen Suite',
                rating: 4.99,
                category: 'Japan',
                imageUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=80',
              },
              {
                id: 'dest-3',
                name: 'Zermatt Alpine Glass Chalet',
                price: '$2,100 / night',
                badge: 'Matterhorn View',
                rating: 5.0,
                category: 'Switzerland',
                imageUrl: 'https://images.unsplash.com/photo-1502784444187-359ac186c5bb?auto=format&fit=crop&w=800&q=80',
              },
              {
                id: 'dest-4',
                name: 'Santorini Caldera Horizon Villa',
                price: '$1,650 / night',
                badge: 'Sunset Infinity',
                rating: 4.97,
                category: 'Greece',
                imageUrl: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=800&q=80',
              },
            ],
          },
        },
        {
          id: 'block-bento-1',
          type: 'bento-grid',
          variant: 'default',
          props: {
            label: 'The Hospitality Standard',
            title: 'End-to-End Travel Logistics',
            subtitle: 'We orchestrate every mile of your journey with meticulous precision.',
            items: [
              {
                title: 'Private Aviation & Yacht Transfers',
                subtitle: 'Seamless tarmac-to-estate transitions with verified global charter partners.',
                tag: 'Air & Sea',
                size: 'large',
                imageUrl: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=800&q=80',
              },
              {
                title: 'Resident Private Chefs',
                subtitle: 'Hyper-local seasonal dining crafted in your villa kitchen daily.',
                tag: 'Gastronomy',
                size: 'small',
              },
              {
                title: 'Regenerative Footprint',
                subtitle: '100% verified carbon offset on all domestic and chartered transit.',
                tag: 'Sustainability',
                size: 'small',
              },
            ],
          },
        },
        {
          id: 'block-stats-1',
          type: 'stats',
          variant: 'grid',
          props: {
            title: 'The Global Portfolio',
            items: [
              { value: '48', label: 'Countries Explored' },
              { value: '2,400+', label: 'Verified Private Estates' },
              { value: '4.98 / 5', label: 'Member Rating' },
              { value: '24/7', label: 'On-Ground Concierge' },
            ],
          },
        },
        {
          id: 'block-newsletter-1',
          type: 'newsletter',
          variant: 'simple',
          props: {
            title: 'The Private Voyager Dispatch',
            subtitle: 'Be the first to access newly unsealed estates and seasonal private island previews.',
            buttonText: 'Request Access',
            socialProof: 'Over 28,000 discerning travelers worldwide',
          },
        },
        {
          id: 'block-footer-1',
          type: 'footer',
          variant: 'multi-column',
          props: {
            logo: brandName,
            copyright: `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`,
            links: ['Private Stays', 'Charter Fleet', 'Curated Journeys', 'Terms of Concierge'],
          },
        },
      ]

      return {
        name: brandName,
        theme: themePreset,
        pages: [{ id: 'page-home', name: 'Travel Portal', path: '/', blocks }],
        blocks,
      }
    }

    case 'education-platform': {
      const blocks: BlockConfig[] = [
        {
          id: 'block-app-nav-1',
          type: 'app-sidebar',
          variant: 'default',
          props: {
            appName: brandName,
            workspace: 'Computer Science & AI Honors',
            items: [
              { label: 'Overview', icon: 'LayoutDashboard', active: true },
              { label: 'Enrolled Courses', icon: 'BarChart2', badge: '4' },
              { label: 'Assignments', icon: 'CreditCard', badge: '2 Due' },
              { label: 'Live Studios', icon: 'Users', badge: 'Live' },
              { label: 'Settings', icon: 'Settings' },
            ],
            userName: 'Sophia Patel',
            userRole: 'Student Scholar',
          },
        },
        {
          id: 'block-dashboard-stats-1',
          type: 'dashboard-stats',
          variant: 'cards',
          props: {
            title: 'Academic Performance & Study Cadence',
            subtitle: 'Continuous mastery benchmarks across enrolled engineering curricula',
            items: [
              { title: 'Weekly Study Volume', value: '28.4 hrs', change: '+14.2% vs target', isPositive: true, timeframe: 'optimal pace', icon: 'TrendingUp' },
              { title: 'Curriculum Completion', value: '78.5%', change: '3 of 4 courses', isPositive: true, timeframe: 'on schedule', icon: 'Activity' },
              { title: 'Cumulative GPA', value: '3.94 / 4.0', change: 'Dean’s Honor List', isPositive: true, timeframe: 'Fall Semester', icon: 'Shield' },
              { title: 'Active Streak', value: '24 Days', change: 'Top 5% of cohort', isPositive: true, timeframe: 'consistent', icon: 'Users' },
            ],
          },
        },
        {
          id: 'block-dashboard-chart-1',
          type: 'dashboard-chart',
          variant: 'area',
          props: {
            title: 'Weekly Study Hours & Focus Distribution',
            subtitle: 'Synchronous lab hours, research reading, and code synthesis sessions',
            total: '28.4 Total Hours',
            change: '+4.2 hrs over target cadence',
            points: [
              { label: 'Mon', value: 4.5 }, { label: 'Tue', value: 5.2 }, { label: 'Wed', value: 3.8 },
              { label: 'Thu', value: 6.1 }, { label: 'Fri', value: 4.2 }, { label: 'Sat', value: 2.6 },
              { label: 'Sun', value: 2.0 },
            ],
          },
        },
        {
          id: 'block-product-grid-1',
          type: 'product-grid',
          variant: 'default',
          props: {
            label: 'Current Courses',
            title: 'Active Enrolled Modules',
            subtitle: 'Interactive programming labs, seminar discussions, and peer evaluations.',
            items: [
              {
                id: 'course-1',
                name: 'Distributed Consensus & Raft Protocols',
                price: 'Module 6 of 8',
                originalPrice: 'CS-481',
                badge: 'In Progress',
                rating: 4.95,
                category: 'Systems',
                imageUrl: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
              },
              {
                id: 'course-2',
                name: 'Deep Generative Architectures & Attention',
                price: 'Module 4 of 10',
                originalPrice: 'AI-502',
                badge: 'Quiz Tomorrow',
                rating: 4.98,
                category: 'Deep Learning',
                imageUrl: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=800&q=80',
              },
              {
                id: 'course-3',
                name: 'Human-Computer Interaction Studio',
                price: 'Module 7 of 8',
                originalPrice: 'HCI-320',
                badge: 'Final Prototype',
                rating: 5.0,
                category: 'UX Engineering',
                imageUrl: 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=800&q=80',
              },
              {
                id: 'course-4',
                name: 'Type-Safe Systems in Rust & TypeScript',
                price: 'Module 3 of 6',
                originalPrice: 'CS-340',
                badge: 'Assignment Live',
                rating: 4.9,
                category: 'Software Architecture',
                imageUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80',
              },
            ],
          },
        },
        {
          id: 'block-data-table-1',
          type: 'data-table',
          variant: 'default',
          props: {
            title: 'Upcoming Deliverables & Assessments',
            subtitle: 'Automated grading pipeline and peer review deadlines',
            rows: [
              { id: 'ASG-101', name: 'Raft Consensus Implementation', subtitle: 'CS-481 Lab 4', status: 'completed', amount: 'Grade: 98/100', date: 'Graded Today', category: 'Project' },
              { id: 'ASG-102', name: 'Diffusion Model Sampling Optimizations', subtitle: 'AI-502 Midterm Paper', status: 'active', amount: 'Due Friday, 11:59 PM', date: 'In Review', category: 'Lab' },
              { id: 'ASG-103', name: 'ProtoForge Usability Benchmark Study', subtitle: 'HCI-320 Phase 4 Report', status: 'pending', amount: 'Due Nov 30', date: 'Drafting', category: 'Research' },
              { id: 'ASG-104', name: 'Zero-Copy Serialization Ledger', subtitle: 'CS-340 Problem Set', status: 'completed', amount: 'Grade: 100/100', date: 'Nov 24', category: 'Homework' },
            ],
          },
        },
      ]

      return {
        name: brandName,
        theme: themePreset,
        pages: [{ id: 'page-home', name: 'Learning Dashboard', path: '/', blocks }],
        blocks,
      }
    }

    case 'healthcare-clinic': {
      const blocks: BlockConfig[] = [
        {
          id: 'block-app-nav-1',
          type: 'app-sidebar',
          variant: 'default',
          props: {
            appName: brandName,
            workspace: 'Patient Care Portal',
            items: [
              { label: 'Health Overview', icon: 'LayoutDashboard', active: true },
              { label: 'Appointments', icon: 'CreditCard', badge: 'Next: 2 PM' },
              { label: 'Medical Records', icon: 'BarChart2' },
              { label: 'Prescriptions', icon: 'Shield', badge: '1 Refill' },
              { label: 'Care Team', icon: 'Users' },
            ],
            userName: 'Marcus Sterling',
            userRole: 'Patient ID #849-012',
          },
        },
        {
          id: 'block-dashboard-stats-1',
          type: 'dashboard-stats',
          variant: 'cards',
          props: {
            title: 'Clinical Vitals & Preventive Adherence',
            subtitle: 'Continuously monitored biometric telemetry and lab benchmarks',
            items: [
              { title: 'Resting Heart Rate', value: '62 BPM', change: 'Normal sinus rhythm', isPositive: true, timeframe: 'Health telemetry sync', icon: 'Activity' },
              { title: 'Blood Pressure', value: '118/76 mmHg', change: 'Optimal clinical range', isPositive: true, timeframe: 'Last taken 3d ago', icon: 'TrendingUp' },
              { title: 'Care Adherence', value: '98%', change: 'All vaccines current', isPositive: true, timeframe: 'Annual audit', icon: 'Shield' },
              { title: 'Active Prescriptions', value: '2 Active', change: '1 ready for pickup', isPositive: true, timeframe: 'Nova Pharmacy', icon: 'DollarSign' },
            ],
          },
        },
        {
          id: 'block-data-table-1',
          type: 'data-table',
          variant: 'default',
          props: {
            title: 'Scheduled Consultations & Specialist Visits',
            subtitle: 'In-person clinic appointments and encrypted telehealth sessions',
            rows: [
              { id: 'MED-701', name: 'Dr. Elena Rostova, MD — Comprehensive Cardiology', subtitle: 'NovaHealth Main Pavilion, Suite 402', status: 'active', amount: 'Today, 2:00 PM', date: 'Confirmed', category: 'Specialist' },
              { id: 'MED-702', name: 'Dr. Marcus Vance, DO — Preventive Wellness Follow-Up', subtitle: 'Telehealth Video Encounter', status: 'pending', amount: 'Dec 4, 10:30 AM', date: 'Scheduled', category: 'Telehealth' },
              { id: 'MED-703', name: 'Comprehensive Metabolic Panel & Lipid Profile', subtitle: 'Diagnostic Center', status: 'completed', amount: 'Normal Findings', date: 'Nov 18, 2026', category: 'Diagnostics' },
              { id: 'MED-704', name: 'Dr. Sarah Chen, MD — Dermatology Skin Scan', subtitle: 'Downtown Clinical Center', status: 'completed', amount: 'Benign / Clear', date: 'Oct 29, 2026', category: 'Clinical' },
            ],
          },
        },
        {
          id: 'block-bento-1',
          type: 'bento-grid',
          variant: 'default',
          props: {
            label: 'Specialty Departments',
            title: 'Multidisciplinary Clinical Centers',
            subtitle: 'Coordinated care pathways across renowned clinical faculties.',
            items: [
              {
                title: 'Precision Preventive Longevity Clinic',
                subtitle: 'Comprehensive biomarker mapping, whole-genome screening, and metabolic optimization.',
                tag: 'Genomics',
                size: 'large',
                imageUrl: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=800&q=80',
              },
              {
                title: '24/7 Virtual Emergency Triage',
                subtitle: 'Direct encrypted video consultation with board-certified physicians in under 3 minutes.',
                tag: 'Urgent Care',
                size: 'small',
              },
              {
                title: 'Ambulatory Surgical Pavilion',
                subtitle: 'Minimally invasive outpatient procedures with same-day digital recovery discharge.',
                tag: 'Surgical',
                size: 'small',
              },
            ],
          },
        },
        {
          id: 'block-contact-1',
          type: 'contact',
          variant: 'form',
          props: {
            title: 'Direct Care Team Inquiry & Clinical Hotline',
            subtitle: 'Secure HIPAA-compliant portal for non-emergency patient triage and prescription renewals.',
          },
        },
      ]

      return {
        name: brandName,
        theme: themePreset,
        pages: [{ id: 'page-home', name: 'Patient Portal', path: '/', blocks }],
        blocks,
      }
    }

    case 'fitness-mobile': {
      const blocks: BlockConfig[] = [
        {
          id: 'block-app-nav-1',
          type: 'app-sidebar',
          variant: 'default',
          props: {
            appName: brandName,
            workspace: 'Daily Athletic Hub',
            items: [
              { label: 'Activity Feed', icon: 'LayoutDashboard', active: true },
              { label: 'Workouts', icon: 'Activity', badge: 'Today' },
              { label: 'Heart Zones', icon: 'TrendingUp' },
              { label: 'Nutrition', icon: 'BarChart2', badge: '94%' },
              { label: 'Settings', icon: 'Settings' },
            ],
            userName: 'Kaelen Cross',
            userRole: 'Elite Athlete',
          },
        },
        {
          id: 'block-dashboard-stats-1',
          type: 'dashboard-stats',
          variant: 'cards',
          props: {
            title: 'Daily Athletic Performance Target',
            subtitle: 'Targeted caloric expenditure, step targets, and systemic recovery',
            items: [
              { title: 'Active Caloric Burn', value: '842 kcal', change: '+18% vs goal', isPositive: true, timeframe: 'Target: 750 kcal', icon: 'Activity' },
              { title: 'Daily Step Volume', value: '12,480', change: '+2,480 over target', isPositive: true, timeframe: 'Optimal cadence', icon: 'TrendingUp' },
              { title: 'Resting Heart Rate', value: '54 BPM', change: '-3 BPM (Improving)', isPositive: true, timeframe: 'Athletic baseline', icon: 'Shield' },
              { title: 'System Recovery Score', value: '94%', change: 'Prime readiness', isPositive: true, timeframe: 'Sleep 8h 12m', icon: 'Users' },
            ],
          },
        },
        {
          id: 'block-dashboard-chart-1',
          type: 'dashboard-chart',
          variant: 'area',
          props: {
            title: 'Heart Rate Intensity Curve & Strain',
            subtitle: 'Intraday zone distribution from Zone 1 (Recovery) to Zone 5 (Max Aerobic)',
            total: '142 BPM Peak',
            change: '38 mins in Zone 4 Threshold',
            points: [
              { label: '06:00', value: 58 }, { label: '07:00', value: 124 }, { label: '08:00', value: 162 },
              { label: '09:00', value: 110 }, { label: '12:00', value: 68 }, { label: '15:00', value: 72 },
              { label: '18:00', value: 148 }, { label: '20:00', value: 64 },
            ],
          },
        },
        {
          id: 'block-data-table-1',
          type: 'data-table',
          variant: 'default',
          props: {
            title: 'Logged Training Sessions Today',
            subtitle: 'GPS tracked splits, volume progression, and heart rate telemetry',
            rows: [
              { id: 'LOG-401', name: 'Morning 8.5km Threshold Tempo Run', subtitle: 'Pace: 4:18/km • Cadence: 178 spm', status: 'completed', amount: '540 kcal • 36:42', date: '06:30 AM', category: 'Cardio' },
              { id: 'LOG-402', name: 'Posterior Chain Hypertrophy & Pull-Ups', subtitle: '4 Sets Deadlifts @ 180kg • RPE 8.5', status: 'completed', amount: '320 kcal • 48:10', date: '12:15 PM', category: 'Strength' },
              { id: 'LOG-403', name: 'Evening Mobility & Diaphragmatic Breathwork', subtitle: 'Hip mobility routine & foam rolling', status: 'active', amount: '60 kcal • 20:00', date: '08:00 PM', category: 'Recovery' },
            ],
          },
        },
        {
          id: 'block-product-grid-1',
          type: 'product-grid',
          variant: 'default',
          props: {
            label: 'Coaching Programs',
            title: 'Structured Athletic Protocols',
            subtitle: 'Periodized training programs designed by Olympic conditioning coaches.',
            items: [
              {
                id: 'fit-1',
                name: 'Sub-3hr Marathon Preparation',
                price: '16 Weeks',
                originalPrice: '$180',
                badge: 'Endurance',
                rating: 4.97,
                category: 'Running',
                imageUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=800&q=80',
              },
              {
                id: 'fit-2',
                name: 'Olympic Weightlifting Mastery',
                price: '12 Weeks',
                originalPrice: '$150',
                badge: 'Strength',
                rating: 4.95,
                category: 'Lifting',
                imageUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=800&q=80',
              },
              {
                id: 'fit-3',
                name: 'Functional Kettlebell Athleticism',
                price: '8 Weeks',
                originalPrice: '$120',
                badge: 'MetCon',
                rating: 4.9,
                category: 'Conditioning',
                imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80',
              },
            ],
          },
        },
      ]

      return {
        name: brandName,
        theme: themePreset,
        pages: [{ id: 'page-home', name: 'Fitness Tracker', path: '/', blocks }],
        blocks,
      }
    }

    case 'saas-marketing': {
      const blocks: BlockConfig[] = [
        {
          id: 'block-navbar-1',
          type: 'navbar',
          variant: 'default',
          props: {
            logo: brandName,
            links: ['Platform', 'Architecture', 'Benchmarks', 'Pricing'],
            ctaText: 'Start Free Trial',
          },
        },
        {
          id: 'block-hero-1',
          type: 'hero',
          variant: 'gradient',
          props: {
            badge: 'ProtoForge 3.0 Live',
            headline: 'Autonomous UI Engineering From Natural Language',
            subheadline: 'Synthesize deterministic JSON layout schemas, inspect live multi-device canvases, and export production-ready React TSX in milliseconds.',
            primaryCta: 'Launch Workspace',
            secondaryCta: 'View Benchmark',
          },
        },
        {
          id: 'block-bento-1',
          type: 'bento-grid',
          variant: 'default',
          props: {
            label: 'Core Architecture',
            title: 'Engineered For Autonomous Generation',
            subtitle: 'Replace brittle legacy templates with dynamic schema synthesis.',
            items: [
              {
                title: 'Schema-First Abstract Syntax Tree',
                subtitle: 'Every visual element is a deterministic, version-controlled JSON state object.',
                tag: 'Core Engine',
                size: 'large',
                icon: 'Code',
                imageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80',
              },
              {
                title: 'Multi-Device Responsive Canvas',
                subtitle: 'Instant fluid preview across Desktop (1440px), Tablet (768px), and Mobile (375px).',
                tag: 'Canvas',
                size: 'small',
                icon: 'Sparkles',
              },
              {
                title: 'Production React TSX Export',
                subtitle: 'Export clean Tailwind CSS utility components with complete TypeScript type safety.',
                tag: 'Export',
                size: 'small',
                icon: 'Zap',
              },
            ],
          },
        },
        {
          id: 'block-dashboard-stats-1',
          type: 'dashboard-stats',
          variant: 'cards',
          props: {
            title: 'System Scale & Enterprise Reliability',
            subtitle: 'Benchmarked across thousands of autonomous prototype generations',
            items: [
              { title: 'Median Generation Latency', value: '1.2s', change: 'Direct AST synthesis', isPositive: true, timeframe: 'sub-second', icon: 'Zap' },
              { title: 'Validation Pass Rate', value: '100%', change: 'Strict typing', isPositive: true, timeframe: 'automated tests', icon: 'Shield' },
              { title: 'Prototypes Generated', value: '184,900+', change: '+34.2%', isPositive: true, timeframe: 'this quarter', icon: 'TrendingUp' },
              { title: 'Active Engineers', value: '38,200', change: '+22.4%', isPositive: true, timeframe: 'global users', icon: 'Users' },
            ],
          },
        },
        {
          id: 'block-pricing-1',
          type: 'pricing',
          variant: 'simple',
          props: {
            title: 'Transparent, Scalable Pricing',
            subtitle: 'No lock-in. Full ownership of exported code.',
          },
        },
        {
          id: 'block-faq-1',
          type: 'faq',
          variant: 'accordion',
          props: {
            title: 'Frequently Asked Questions',
            subtitle: 'Everything you need to know about ProtoForge generation',
            items: [
              { question: 'Does ProtoForge use static pre-built website templates?', answer: 'No. ProtoForge features a multi-stage AI design synthesizer that analyzes prompt semantics and builds tailored layouts with bespoke component hierarchies, schemas, and color palettes.' },
              { question: 'Can I export clean code without vendor lock-in?', answer: 'Yes. You can export complete React TSX components with Tailwind CSS utility classes and clean type definitions anytime.' },
            ],
          },
        },
        {
          id: 'block-cta-1',
          type: 'cta',
          variant: 'simple',
          props: {
            headline: 'Accelerate Your Product Prototyping Today',
            subheadline: 'Stop drafting wireframes from scratch. Experience autonomous generative UI.',
            buttonText: 'Launch Studio Free',
          },
        },
        {
          id: 'block-footer-1',
          type: 'footer',
          variant: 'multi-column',
          props: {
            logo: brandName,
            copyright: `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`,
            links: ['Architecture', 'Benchmarks', 'SDK', 'Pricing', 'Security'],
          },
        },
      ]

      return {
        name: brandName,
        theme: themePreset,
        pages: [{ id: 'page-home', name: 'SaaS Platform', path: '/', blocks }],
        blocks,
      }
    }

    case 'developer-platform':
    default: {
      const blocks: BlockConfig[] = [
        {
          id: 'block-navbar-1',
          type: 'navbar',
          variant: 'default',
          props: {
            logo: brandName,
            links: ['Architecture', 'Docs', 'SDK', 'Pricing'],
            ctaText: 'Start Building',
          },
        },
        {
          id: 'block-hero-1',
          type: 'hero',
          variant: 'centered',
          props: {
            badge: 'ProtoForge AI 3.0 Live',
            headline: 'Autonomous Generative UI Architecture',
            subheadline: 'Synthesize production-grade JSON layout schemas, customize visual hierarchy, and export clean React Tailwind TSX code in seconds.',
            primaryCta: 'Explore Studio',
            secondaryCta: 'Documentation',
          },
        },
        {
          id: 'block-bento-1',
          type: 'bento-grid',
          variant: 'default',
          props: {
            label: 'Primitives',
            title: 'Composable Visual Components',
            subtitle: 'Engineered for human designers and autonomous coding agents alike.',
            items: [
              { title: 'Schema-Driven Source of Truth', subtitle: 'Every visual element is a deterministic, version-controlled JSON state object.', tag: 'Core', size: 'large', icon: 'Code' },
              { title: 'Multi-Modal Generation', subtitle: 'Generate dashboards, ecommerce, portfolios, or landing pages from plain English.', tag: 'AI Engine', size: 'small', icon: 'Sparkles' },
              { title: 'Real-Time React TSX Export', subtitle: 'Export production-ready components with zero runtime lock-in.', tag: 'Export', size: 'small', icon: 'Zap' },
            ],
          },
        },
        {
          id: 'block-dashboard-stats-1',
          type: 'dashboard-stats',
          variant: 'cards',
          props: {
            title: 'System Throughput',
            subtitle: 'Real-time performance across generated prototypes',
            items: [
              { title: 'Prototypes Forged', value: '142,850', change: '+32.4%', isPositive: true, timeframe: 'this month', icon: 'TrendingUp' },
              { title: 'Average Latency', value: '1.2s', change: 'Sub-second AST', isPositive: true, timeframe: 'direct inference', icon: 'Zap' },
              { title: 'Test Coverage', value: '100%', change: 'All tests pass', isPositive: true, timeframe: 'Vitest validated', icon: 'Shield' },
              { title: 'Active Designers', value: '24,100', change: '+18.2%', isPositive: true, timeframe: 'global builders', icon: 'Users' },
            ],
          },
        },
        {
          id: 'block-pricing-1',
          type: 'pricing',
          variant: 'simple',
          props: {
            title: 'Simple, Transparent Pricing',
            subtitle: 'No credit card required. Upgrade as your team scales.',
          },
        },
        {
          id: 'block-cta-1',
          type: 'cta',
          variant: 'simple',
          props: {
            headline: 'Start Building Bespoke UI with ProtoForge',
            subheadline: 'Join thousands of engineers, product managers, and university researchers creating next-gen software.',
            buttonText: 'Launch Studio Free',
          },
        },
        {
          id: 'block-footer-1',
          type: 'footer',
          variant: 'multi-column',
          props: {
            logo: brandName,
            copyright: `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`,
            links: ['Documentation', 'API Reference', 'Status', 'GitHub', 'Terms'],
          },
        },
      ]

      return {
        name: brandName,
        theme: themePreset,
        pages: [{ id: 'page-home', name: 'Main', path: '/', blocks }],
        blocks,
      }
    }
  }
}

/**
 * Main AI Generation Pipeline
 * 1. Checks for user Gemini API key
 * 2. If present, calls Gemini direct with multi-stage reasoning prompt
 * 3. If absent or fails, synthesizes tailored layout architecture matching prompt semantics
 * 4. Never outputs a static generic template
 */
export async function generateSiteConfig(prompt: string, signal?: AbortSignal, options: GenerateOptions = {}): Promise<GenerationOutcome> {
  const seed = options.seed ?? Date.now()
  const providers = resolveClientProviders()
  let fallbackReason: string | undefined

  // 1. Client provider chain (keys from Settings, in user priority order)
  if (providers.length > 0) {
    try {
      const { text, pick } = buildGenerationUserText({ prompt, direction: options.direction, seed, withImage: !!options.image })
      const result = await runProviderChain(providers, {
        system: GENERATION_PROMPT,
        user: text,
        temperature: options.image ? 0.4 : 0.9,
        maxOutputTokens: 20000,
        signal,
        images: options.image ? [options.image] : undefined,
      })
      const direction = { id: pick.direction.id, name: pick.direction.name, source: pick.source, moves: pick.moves }
      const { config, brief, lint, requirements } = finish({ ...(JSON.parse(result.text) as object), _direction: direction }, prompt)
      return {
        config,
        source: result.provider === 'gemini' ? 'gemini' : 'ai',
        provider: result.provider,
        model: result.model,
        brief,
        lint,
        requirements,
        direction,
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err
      fallbackReason = err instanceof Error ? err.message : String(err)
      console.warn('Client AI provider chain failed, trying fallback:', err)
    }
  }

  // 1b. Gemini direct from .env.local when no client providers were configured in Settings
  const envGeminiKey = providers.length === 0 ? getGeminiKey() : null
  if (envGeminiKey) {
    try {
      const r = await callGeminiDirect(prompt, envGeminiKey, getGeminiModel(), signal, { ...options, seed })
      return { source: 'gemini', provider: 'gemini', ...r }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err
      fallbackReason = err instanceof Error ? err.message : String(err)
      console.warn('Gemini direct call failed, using offline synthesizer:', err)
    }
  }

  // 2. Server endpoint (keys kept server-side on Vercel / Netlify)
  if (providers.length === 0 && !envGeminiKey) {
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, direction: options.direction, seed, image: options.image }),
        signal,
      })
      const contentType = res.headers.get('content-type') || ''
      if (contentType.includes('application/json')) {
        const raw = await res.json()
        // Streamed server responses are always 200 and carry errors in the body
        if (res.ok && !raw?.error) {
          const model = typeof raw?._model === 'string' ? raw._model : res.headers.get('x-gemini-model') || undefined
          const provider = typeof raw?._provider === 'string' ? (raw._provider as ProviderId) : (res.headers.get('x-ai-provider') as ProviderId | null) || 'gemini'
          const { config, brief, lint, requirements } = finish(raw, prompt)
          return { config, source: provider === 'gemini' ? 'gemini' : 'ai', provider, model, brief, lint, requirements, direction: raw?._direction }
        }
        fallbackReason = raw?.error ? String(raw.error) : `Server generation failed (${res.status})`
      } else {
        fallbackReason = 'No AI provider key configured and no /api/generate server available'
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err
      fallbackReason = 'No AI provider key configured and /api/generate is unreachable'
    }
  }

  // A reference image cannot be honoured by the rule-based synthesizer: report instead of faking it.
  if (options.image) {
    throw new Error(`Image-to-UI needs Gemini (it reads the image). ${fallbackReason ?? 'No Gemini key is configured.'}`)
  }

  // 3. Offline deterministic synthesizer (rule-based, not live AI)
  const inference = analyzePromptDomain(prompt)
  const config = synthesizeTailoredLayout(prompt)
  const validated = validateAndRepairSiteConfig(config, config.name).config
  // The same rule-based checks as live output (fonts, contrast, invented proof).
  const { config: linted, report } = lintDesign(validated, prompt)

  return {
    config: linted,
    source: 'synthesizer',
    inference,
    fallbackReason,
    lint: report,
    requirements: checkRequirements(linted, extractRequirements(basePrompt(prompt))),
  }
}

async function callGeminiDirect(
  prompt: string,
  apiKey: string,
  model: string,
  signal: AbortSignal | undefined,
  options: GenerateOptions,
): Promise<Omit<GenerationOutcome, 'source'>> {
  // The rule-based domain guess is deliberately NOT passed to Gemini: it
  // pushed every prompt towards one of ten fixed recipes.
  const { text, pick } = buildGenerationUserText({ prompt, direction: options.direction, seed: options.seed, withImage: !!options.image })
  const { data, model: usedModel } = await callGeminiJsonWithFallback({
    apiKey,
    model,
    userText: text,
    systemText: GENERATION_PROMPT,
    images: options.image ? [options.image] : undefined,
    temperature: options.image ? 0.4 : 0.9,
    maxOutputTokens: 20000,
    signal,
  })
  const direction = { id: pick.direction.id, name: pick.direction.name, source: pick.source, moves: pick.moves }
  const { config, brief, lint, requirements } = finish({ ...(data as object), _direction: direction }, prompt)
  return { config, model: usedModel, brief, lint, requirements, direction }
}
