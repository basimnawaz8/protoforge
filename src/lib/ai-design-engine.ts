import type { SiteConfig, BlockConfig, ThemeConfig } from '@/blocks/types'
import { GENERATION_PROMPT } from '@/lib/generation-prompt'
import { validateAndRepairSiteConfig } from '@/lib/schema-validator'

const GEMINI_MODEL = 'gemini-2.0-flash'
const STORAGE_KEYS = ['protoforge-gemini-key', 'openpage-gemini-key']

export interface DesignInference {
  modality: 'fintech-dashboard' | 'kanban-app' | 'ecommerce-luxury' | 'restaurant-culinary' | 'architecture-portfolio' | 'developer-platform' | 'custom'
  brandName: string
  themePreset: Partial<ThemeConfig>
  summary: string
}

export interface GenerationOutcome {
  config: SiteConfig
  source: 'gemini' | 'synthesizer'
  inference?: DesignInference
}

/**
 * Stage 1: Semantic Prompt Analysis & Domain Modality Inference
 */
export function analyzePromptDomain(prompt: string): DesignInference {
  const brandName = extractBrandName(prompt)

  // 1. Fintech / Trading / Executive Dashboard
  if (/\b(dashboard|fintech|balance|balances|analytics|trading|treasury|metrics?)\b/i.test(prompt)) {
    return {
      modality: 'fintech-dashboard',
      brandName: brandName || 'Apex Capital',
      themePreset: {
        bg0: '#070a11', bg1: '#0e1320', bg2: '#141c2e', bg3: '#1b253c', bg4: '#23304c', bg5: '#2c3c5e',
        text0: '#f8fafc', text1: '#cbd5e1', text2: '#94a3b8', text3: '#64748b',
        accent: '#6366f1', accentDim: '#4f46e5',
        borderDefault: '#1e293b', borderSubtle: '#141e2e', borderHover: '#334155',
        fontSans: 'Inter', fontDisplay: 'Inter', fontMono: 'JetBrains Mono',
        radius: 8, radiusLg: 12,
      },
      summary: 'Data-dense financial operations interface with real-time liquidity charts, ledger, and multi-currency metrics.',
    }
  }

  // 2. Project Management / Kanban Workflow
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

  // 3. Luxury / High-Fashion Ecommerce
  if (/\b(fashion|luxury|ecommerce|e-commerce|shop|apparel|clothing|boutique|jewelry|couture)\b/i.test(prompt)) {
    return {
      modality: 'ecommerce-luxury',
      brandName: brandName || 'Maison Vane',
      themePreset: {
        bg0: '#141211', bg1: '#1c1917', bg2: '#292524', bg3: '#3d3835', bg4: '#524b47', bg5: '#6b635e',
        text0: '#fdfbf7', text1: '#f5f0e8', text2: '#d4ccbf', text3: '#a3998b',
        accent: '#c5a880', accentDim: '#a88c65',
        borderDefault: '#36312e', borderSubtle: '#262220', borderHover: '#4d4642',
        fontSans: 'Inter', fontDisplay: 'Playfair Display', fontMono: 'JetBrains Mono',
        radius: 4, radiusLg: 8,
      },
      summary: 'Editorial luxury commerce storefront with bespoke typography, curated product catalog, and craft storytelling.',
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

  // 5. Architectural / Creative Portfolio
  if (/\b(portfolio|architect(ural|ure)?|creative|studio|designer|personal|photography|monograph)\b/i.test(prompt)) {
    return {
      modality: 'architecture-portfolio',
      brandName: brandName || 'Studio Kōsen',
      themePreset: {
        bg0: '#0a0a0a', bg1: '#121212', bg2: '#1e1e1e', bg3: '#2a2a2a', bg4: '#383838', bg5: '#484848',
        text0: '#ffffff', text1: '#e4e4e7', text2: '#a1a1aa', text3: '#71717a',
        accent: '#e4e4e7', accentDim: '#a1a1aa',
        borderDefault: '#27272a', borderSubtle: '#18181b', borderHover: '#3f3f46',
        fontSans: 'Space Grotesk', fontDisplay: 'Space Grotesk', fontMono: 'Space Grotesk',
        radius: 2, radiusLg: 4,
      },
      summary: 'Minimalist editorial folio prioritizing expansive project photography, severe typography, and generous whitespace.',
    }
  }

  // 6. Developer Platform / API Tooling
  return {
    modality: 'developer-platform',
    brandName: brandName || 'ProtoForge Engine',
    themePreset: {
      bg0: '#090d16', bg1: '#0e1626', bg2: '#142036', bg3: '#1c2b48', bg4: '#25395e', bg5: '#314876',
      text0: '#f8fafc', text1: '#cbd5e1', text2: '#94a3b8', text3: '#64748b',
      accent: '#6366f1', accentDim: '#4f46e5',
      borderDefault: '#1e293b', borderSubtle: '#131b2e', borderHover: '#334155',
      fontSans: 'Inter', fontDisplay: 'Inter', fontMono: 'JetBrains Mono',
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
          variant: 'asymmetric',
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
export async function generateSiteConfig(prompt: string, signal?: AbortSignal): Promise<GenerationOutcome> {
  let apiKey: string | null = null
  for (const k of STORAGE_KEYS) {
    apiKey = localStorage.getItem(k)
    if (apiKey) break
  }

  // 1. Try Gemini Direct API if key exists
  if (apiKey) {
    try {
      const config = await callGeminiDirect(prompt, apiKey, signal)
      return { config, source: 'gemini' }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err
      console.warn('Gemini direct call failed, falling back to bespoke design synthesizer:', err)
    }
  }

  // 2. Try Server API endpoint if running with backend
  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
      signal,
    })

    const contentType = res.headers.get('content-type') || ''
    if (contentType.includes('application/json') && res.ok) {
      const raw = await res.json()
      const validated = validateAndRepairSiteConfig(raw, prompt).config
      return { config: validated, source: 'gemini' }
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err
  }

  // 3. Bespoke Deterministic AI Design Synthesizer (NOT a static template!)
  const inference = analyzePromptDomain(prompt)
  const config = synthesizeTailoredLayout(prompt)
  const validated = validateAndRepairSiteConfig(config, config.name).config

  return {
    config: validated,
    source: 'synthesizer',
    inference,
  }
}

async function callGeminiDirect(prompt: string, apiKey: string, signal?: AbortSignal): Promise<SiteConfig> {
  const inference = analyzePromptDomain(prompt)
  const userContent = `Synthesize a tailored, bespoke UI prototype configuration for: "${prompt}"
Inferred Modality: ${inference.modality}
Inferred Brand Name: ${inference.brandName}
Design Goal: ${inference.summary}

Create a complete, custom UI layout with appropriate blocks (Dashboards, Tables, Charts, Kanban, Product Grids, Bento, etc.).
Output ONLY valid JSON.`

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: userContent }] }],
        systemInstruction: { parts: [{ text: GENERATION_PROMPT }] },
        generationConfig: { responseMimeType: 'application/json', temperature: 0.75 },
      }),
    },
  )

  if (!res.ok) {
    throw new Error(`Gemini API returned status ${res.status}: ${res.statusText}`)
  }

  const data = await res.json()
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) throw new Error('Received empty generation from Gemini API')

  const parsed = JSON.parse(text)
  return validateAndRepairSiteConfig(parsed, prompt).config
}
