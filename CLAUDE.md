# OpenPage

## What This Is

A visual website builder where **JSON config is the source of truth**. Both humans (via visual editor) and AI agents (via JSON patches) can build websites. React app with 13 production-quality block components.

## Tech Stack

- **Vite + React 19 + TypeScript**
- **Tailwind CSS v4** + shadcn/ui patterns
- **Zustand + immer** for state management
- **React Router v7** for routing
- **@dnd-kit** for drag-and-drop
- **sonner** for toasts, **Phosphor** icons (app UI: generated `src/lib/ui-icons.tsx`; designs: lazy catalog in `src/lib/composition/icons.ts`). Lucide was removed; do not re-add it.

## Project Structure

```
src/
  routes/        Dashboard, Editor, Components, Deploy, Settings, NotFound
  layout/        AppLayout, TopNav, ErrorBoundary
  editor/        EditorLayout, Canvas, CanvasToolbar, LayersPanel, AgentPanel,
                 JsonDrawer, RightSidebar, PropertiesPanel, VersionHistory
  blocks/        registry.tsx, types.ts, BlockWrapper.tsx
    hero/        HeroCentered, HeroSplit, HeroGradient
    features/    FeaturesGrid, FeaturesList
    pricing/     PricingSimple, PricingComparison
    cta/         CtaSimple, CtaSplit
    footer/      FooterSimple, FooterMultiColumn, FooterMinimal
    navbar/      NavbarDefault
    testimonials/ TestimonialsCards, TestimonialsCarousel
    stats/       StatsGrid, StatsBar
    faq/         FaqAccordion
    team/        TeamGrid
    contact/     ContactForm
    newsletter/  NewsletterSimple
    logocloud/   LogoCloudDefault
  store/         configStore (site JSON + undo/redo), editorStore (UI state), projectsStore (projects + localStorage)
  lib/           utils, block-metadata, useKeyboardShortcuts
```

## Key Architecture

- **configStore**: Zustand + immer. Holds site JSON config and full undo/redo stack.
- **Block Registry**: Maps block type string to React component. `renderBlock(config)` resolves and renders.
- **BlockWrapper**: Shared selection/hover/type-tag UI around each block in editor mode.
- **Sidebar editing**: Right sidebar has dynamic property inputs per block type. Changes update store, canvas re-renders.

## Commands

```bash
npm run dev      # Start dev server
npm run build    # TypeScript check + Vite build
npm run preview  # Preview production build
```

## Design Tokens

App chrome (src/index.css; see docs/design/DESIGN_POLICY.md):
- Backgrounds: warm graphite, bg-0 (#131311) through bg-5 (#3b3b35)
- Accent: blue #4f8cff. The token is still named --color-green for compatibility; text on it uses --color-on-accent
- Fonts: DM Sans (body), JetBrains Mono (code), Bricolage Grotesque (display). Inter, Geist and Space Grotesk are banned by the design rules.

## Conventions

- Dark theme only (no light mode)
- Blue (#4f8cff, token `green`) is the sole app accent color
- Follow docs/design/DESIGN_POLICY.md; `tests/design-policy.test.ts` enforces it
- Canvas interactions live in src/editor/canvas/ (see docs/ARCHITECTURE.md); move up/down is never the primary interaction
- All blocks are Tailwind-only, no external CSS
- Block components receive `{ block: BlockConfig }` as props
- Use `@/` import alias for all src/ imports
