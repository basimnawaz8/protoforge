import { describe, it, expect } from 'vitest'
import { exportToReactTSX } from '../src/lib/export-react'
import type { SiteConfig } from '../src/blocks/types'

describe('exportToReactTSX', () => {
  it('generates valid React TSX containing component declarations', () => {
    const config: SiteConfig = {
      name: 'Analytics Dashboard',
      pages: [
        {
          id: 'page-home',
          name: 'Home',
          path: '/',
          blocks: [
            {
              id: 'block-navbar-1',
              type: 'navbar',
              variant: 'default',
              props: { logo: 'DataMetrics', ctaText: 'Sign Up Free' },
            },
            {
              id: 'block-hero-1',
              type: 'hero',
              variant: 'centered',
              props: {
                headline: 'Real-time Intelligence for SaaS',
                subheadline: 'Track users, revenue, and retention in one dashboard.',
                primaryCta: 'Start Free Trial',
              },
            },
            {
              id: 'block-features-1',
              type: 'features',
              variant: 'grid',
              props: {
                title: 'Core Features',
                items: [
                  { title: 'Sub-second queries', description: 'Query billions of records in milliseconds.' },
                ],
              },
            },
          ],
        },
      ],
      blocks: [],
    }

    const tsx = exportToReactTSX(config)
    expect(tsx).toContain("import React, { useState } from 'react';")
    expect(tsx).toContain('export default function AnalyticsDashboard()')
    expect(tsx).toContain('DataMetrics')
    expect(tsx).toContain('Real-time Intelligence for SaaS')
    expect(tsx).toContain('Sub-second queries')
  })
})
