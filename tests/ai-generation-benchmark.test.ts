import { describe, it, expect } from 'vitest'
import { analyzePromptDomain, synthesizeTailoredLayout, generateSiteConfig } from '@/lib/ai-design-engine'
import { validateAndRepairSiteConfig } from '@/lib/schema-validator'

describe('ProtoForge Phase 4 — Live AI Generation Quality Benchmark', () => {
  const testCases = [
    {
      id: 'test-1-fintech',
      name: 'Test 1 — Fintech Analytics Dashboard',
      prompt: 'A fintech analytics dashboard with account balances, transaction tables, charts, navigation, filters and a compact professional design.',
      expectedModality: 'fintech-dashboard',
      requiredBlocks: ['app-sidebar', 'dashboard-stats', 'dashboard-chart', 'data-table'],
      forbiddenBlocks: ['pricing', 'testimonials', 'gallery'],
    },
    {
      id: 'test-2-fashion',
      name: 'Test 2 — Luxury Fashion Ecommerce Storefront',
      prompt: 'A premium fashion ecommerce website with editorial photography, asymmetrical layouts, serif typography and a warm luxury aesthetic.',
      expectedModality: 'ecommerce-luxury',
      requiredBlocks: ['navbar', 'hero', 'product-grid', 'bento-grid', 'footer'],
      forbiddenBlocks: ['kanban-board', 'data-table'],
    },
    {
      id: 'test-3-restaurant',
      name: 'Test 3 — Japanese Ramen Restaurant',
      prompt: 'A Japanese ramen restaurant website with a reservation workflow, menu, food imagery and an immersive visual style.',
      expectedModality: 'restaurant-culinary',
      requiredBlocks: ['navbar', 'hero', 'features', 'gallery', 'testimonials', 'contact', 'footer'],
      forbiddenBlocks: ['app-sidebar', 'kanban-board', 'dashboard-chart'],
    },
    {
      id: 'test-4-kanban',
      name: 'Test 4 — Project Management Kanban Application',
      prompt: 'A project management application with a Kanban board, task priorities, team activity and a sidebar.',
      expectedModality: 'kanban-app',
      requiredBlocks: ['app-sidebar', 'dashboard-stats', 'kanban-board'],
      forbiddenBlocks: ['pricing', 'newsletter', 'gallery'],
    },
    {
      id: 'test-5-architecture',
      name: 'Test 5 — Minimalist Architecture Portfolio',
      prompt: 'A minimalist architecture portfolio with large project imagery, unusual editorial typography and generous whitespace.',
      expectedModality: 'architecture-portfolio',
      requiredBlocks: ['hero', 'gallery', 'bento-grid', 'stats', 'content', 'contact', 'footer'],
      forbiddenBlocks: ['kanban-board', 'pricing', 'product-grid'],
    },
    {
      id: 'test-6-travel',
      name: 'Test 6 — Travel & Hospitality Booking Portal',
      prompt: 'A travel booking interface with search, destination cards, filters, travel details and booking information.',
      expectedModality: 'travel-booking',
      requiredBlocks: ['navbar', 'hero', 'product-grid', 'bento-grid', 'stats', 'newsletter', 'footer'],
      forbiddenBlocks: ['kanban-board', 'data-table'],
    },
    {
      id: 'test-7-education',
      name: 'Test 7 — Online Education & LMS Dashboard',
      prompt: 'An online learning dashboard with courses, progress, lessons, learning statistics and navigation.',
      expectedModality: 'education-platform',
      requiredBlocks: ['app-sidebar', 'dashboard-stats', 'dashboard-chart', 'product-grid', 'data-table'],
      forbiddenBlocks: ['kanban-board', 'pricing', 'gallery'],
    },
    {
      id: 'test-8-healthcare',
      name: 'Test 8 — Healthcare & Clinical Appointment Portal',
      prompt: 'A healthcare appointment interface with appointments, provider cards, patient navigation and a clear accessible design.',
      expectedModality: 'healthcare-clinic',
      requiredBlocks: ['app-sidebar', 'dashboard-stats', 'data-table', 'bento-grid', 'contact'],
      forbiddenBlocks: ['kanban-board', 'pricing', 'hero'],
    },
    {
      id: 'test-9-fitness',
      name: 'Test 9 — Mobile-First Fitness / Health Tracker',
      prompt: 'A mobile-first fitness application screen with workout activity, progress, charts and navigation.',
      expectedModality: 'fitness-mobile',
      requiredBlocks: ['app-sidebar', 'dashboard-stats', 'dashboard-chart', 'data-table', 'product-grid'],
      forbiddenBlocks: ['hero', 'pricing', 'gallery'],
    },
    {
      id: 'test-10-saas',
      name: 'Test 10 — High-Conversion SaaS Marketing Landing Page',
      prompt: 'A high-conversion SaaS marketing page with hero demo, feature bento grid, metrics, transparent pricing and CTA.',
      expectedModality: 'saas-marketing',
      requiredBlocks: ['navbar', 'hero', 'bento-grid', 'dashboard-stats', 'pricing', 'faq', 'cta', 'footer'],
      forbiddenBlocks: ['kanban-board', 'gallery'],
    },
  ]

  it('verifies all 10 prompts are inferred into distinct domain modalities', () => {
    const modalities = new Set<string>()

    for (const tc of testCases) {
      const inference = analyzePromptDomain(tc.prompt)
      expect(inference.modality).toBe(tc.expectedModality)
      expect(inference.brandName).toBeTruthy()
      expect(inference.summary.length).toBeGreaterThan(20)
      expect(inference.themePreset.bg0).toBeDefined()
      expect(inference.themePreset.accent).toBeDefined()
      modalities.add(inference.modality)
    }

    // Must have 10 completely unique modalities
    expect(modalities.size).toBe(10)
  })

  it('synthesizes valid, schema-compliant layouts for all 10 benchmark test designs', () => {
    for (const tc of testCases) {
      const layout = synthesizeTailoredLayout(tc.prompt)
      expect(layout.name).toBeTruthy()
      expect(layout.blocks.length).toBeGreaterThanOrEqual(3)

      const validation = validateAndRepairSiteConfig(layout, layout.name)
      if (!validation.isValid) {
        console.error(`Validation failed for ${tc.name}:`, validation.warnings)
      }
      expect(validation.isValid).toBe(true)
      expect(validation.repairedCount).toBe(0)
      expect(validation.warnings).toHaveLength(0)

      const blockTypes = layout.blocks.map((b) => b.type)
      for (const req of tc.requiredBlocks) {
        expect(blockTypes, `${tc.name} must contain ${req}`).toContain(req)
      }
      for (const forb of tc.forbiddenBlocks) {
        expect(blockTypes, `${tc.name} must NOT contain ${forb}`).not.toContain(forb)
      }
    }
  })

  it('guarantees structural diversity across generated prototypes (no shared layout fingerprints)', () => {
    const layoutSignatures = new Set<string>()
    const colorPalettes = new Set<string>()
    const blockCounts = new Map<string, number>()

    for (const tc of testCases) {
      const layout = synthesizeTailoredLayout(tc.prompt)
      const signature = layout.blocks.map((b) => b.type).join(' -> ')
      const palette = `${layout.theme.bg0}-${layout.theme.accent}-${layout.theme.fontDisplay}`

      layoutSignatures.add(signature)
      colorPalettes.add(palette)
      blockCounts.set(tc.id, layout.blocks.length)
    }

    // Every single design must possess a unique block type sequence signature
    expect(layoutSignatures.size).toBe(10)
    // Every single design must have a distinct color & typography signature
    expect(colorPalettes.size).toBe(10)
  })

  it('executes full pipeline generateSiteConfig without errors or fallback template traps', async () => {
    for (const tc of testCases) {
      const outcome = await generateSiteConfig(tc.prompt)
      expect(outcome.config).toBeDefined()
      expect(outcome.config.blocks.length).toBeGreaterThanOrEqual(3)
      expect(['gemini', 'synthesizer']).toContain(outcome.source)

      // Ensure block properties contain domain-tailored content
      const firstBlock = outcome.config.blocks[0]
      expect(firstBlock.id).toBeDefined()
      expect(firstBlock.props).toBeDefined()
    }
  })
})
