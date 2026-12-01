# Audit: why ProtoForge generates repetitive designs

Date: 2026-12-01. Code audited: `main` at `8b1a7ae` (PR #7 merged). Deployed site: https://protoforge-hci.netlify.app/.

This document records what was verified before the generation and editing architecture was changed. Every statement below is backed by a file reference or by a live call that was actually made; nothing here is a projection.

## 1. Is the deployed site really calling an AI model?

**Yes.** Verified on 2026-12-01 by calling the deployed `/api/generate` endpoint from a browser on the live origin (5 calls, free-tier Gemini key held server-side in Netlify).

| Prompt | Model that answered | Time | Blocks returned (type:variant) | Display font | Accent | bg0 |
|---|---|---|---|---|---|---|
| Japanese omakase restaurant in Kyoto (call 1) | gemini-3.5-flash-lite | 6 s | navbar:centered, hero:minimal, features:alternating, product-grid, contact:form, footer:simple | Cormorant Garamond | #C29B38 | #191919 |
| Same prompt (call 2) | gemini-3.5-flash-lite | 6 s | navbar:centered, hero:minimal, stats:grid, product-grid, content:prose, testimonials:cards, contact:form, footer:multi-column | Cormorant Garamond | #d4af37 | #121110 |
| Architecture studio portfolio | gemini-3.5-flash-lite | 5 s | navbar, hero:minimal, stats:grid, gallery:grid, content:prose, testimonials:cards, contact:form, footer:multi-column | Instrument Serif / Inter | #d97706 | #141414 |
| SaaS invoicing tool for freelancers | gemini-3.5-flash-lite | 9 s | navbar, hero:split, logocloud, features:grid, stats:grid, pricing:simple, testimonials:cards, faq, cta:split, footer:multi-column | Outfit / Plus Jakarta Sans | #10B981 | #0F172A |
| Slow train travel booking | gemini-3.5-flash-lite | 9 s | navbar, hero:split, stats:grid, product-grid, features:alternating, testimonials:cards, faq, newsletter, footer:multi-column | Instrument Serif / Plus Jakarta Sans | #9c4221 | #fcfbf7 |

Observations from these live outputs:
- All five answers came from the **fallback** model `gemini-3.5-flash-lite`; the configured first choice `gemini-3.6-flash` did not answer (the server does not report why; earlier notes recorded the free-tier Flash quota being exhausted). Lite models produce simpler, more formulaic structures.
- 5 of 5 are `navbar → hero → … → footer`. 4 of 5 include `testimonials` (invented quotes) and 4 of 5 include `stats` (invented numbers).
- The two runs of the identical restaurant prompt differ only in which stock sections were picked; the visual vocabulary is the same.

The offline rule-based synthesizer (`synthesizeTailoredLayout` in `src/lib/ai-design-engine.ts`) is only used when the server call fails. It maps a prompt to one of 11 hard-coded recipes by regex and is fully deterministic. It did **not** produce any of the results above.

**Conclusion:** repetition on the live site is not caused by a silent template fallback. It is caused by what the live model is allowed to express.

## 2. Root causes

### RC1. The model can only choose a sequence of fixed blocks
`src/lib/generation-prompt.ts` offers 25 block types, each with 1 to 4 variants. The model's output is a list of `{type, variant, props}`, where props are content only. Composition, hierarchy, spacing, alignment, image placement and type scale are decided by the React component, not by the model. A "design" is therefore a playlist of the same ~60 pre-built sections. Two different prompts that pick `hero:minimal` render the same hero with different words.

### RC2. Block renderers hard-code one visual language
Every section uses the same scaffolding regardless of theme or prompt:
- `HeroBlock.tsx`: every variant is centred or 50/50, uses a pill badge with a **sparkle icon**, an **arrow** button, an accent glow, and `HeroGradient` draws a **blurred radial orb**. `HeroSplit` renders a dashed "Preview" box: the `heroImage` prop exists in the inspector (`PropertiesPanel.tsx:45`) but **no hero variant renders it**.
- Section headers across blocks use the same centred eyebrow pill + bold title + grey subtitle.
- `FooterBlock.tsx` multi-column variant hard-codes "Product / Company / Resources / Legal" columns and the tagline "Build beautiful websites with structured JSON config." into every generated site, whatever the model returned.
- Typography inside blocks is fixed Tailwind classes (`font-bold tracking-tight` etc.). The theme can change the font family but not weight, case, tracking, scale or density.

### RC3. The theme is too thin to carry a visual direction
`ThemeConfig` (`src/blocks/types.ts`) holds six background steps, four text colours, accent, borders, three font families and two radii. There are no tokens for type scale, heading weight/case/tracking, spacing density, button style or image treatment, so "editorial", "Swiss" or "brutalist" cannot be expressed even if the model understood them.

### RC4. The prompt has no mechanism for variation or direction
- No design direction is chosen or offered; the user cannot steer it, and repeated runs of a prompt get no instruction to explore a different direction. Temperature (0.75) is the only source of variety.
- The prompt lists marketing blocks (`testimonials`, `stats`, `logocloud`, `bento-grid`, three-tier `pricing`) without telling the model these must not be invented, so the model fills pages with fabricated proof.
- The suggested font list includes Space Grotesk; the model regularly picks Inter / Plus Jakarta Sans for body text.

### RC5. The validator pulls output back toward the starter template
`src/lib/schema-validator.ts`: an unknown block type becomes `content`; an unknown variant becomes the first variant; an empty result becomes `navbar + hero + features(grid) + footer` with sample copy. This is correct as crash protection, but there is no design-level check (fonts, contrast, pure white, fabricated sections, structural repetition), so nothing pushes output away from the generic pattern.

### RC6. Editing stops at the block level
- Selection is per block (`editorStore.selectedBlockId`). Individual headlines, images, buttons or icons inside a block cannot be selected.
- `PropertiesPanel.tsx` exposes text fields, a variant select and array editors per block type. There are no controls for typography, colour, spacing, layout, image fit/position or per-breakpoint overrides, because the block schema has nowhere to store them.
- AI targeted editing (`/api/refine-block`) can only rewrite a block's content props, so "make this more editorial" can change words but not composition.

### RC7. Icon system is Lucide
`src/blocks/icons.ts` and 43 source files import `lucide-react`. Generated designs inherit the same icon look on every prompt.

## 3. What works and was kept
- Server-side Gemini call with model fallback chain and streaming (`netlify/functions/*`, `src/lib/gemini.ts`). Key stays on the server.
- Schema repair for malformed AI output (`coerceToShape`) and per-block error boundaries.
- App-shell layout for dashboards (`app-shell.ts`, sidebar / bottom-tabs).
- Undo/redo, version history, JSON drawer, HTML / React / JSON export.
- Functional application blocks (kanban, data table, charts, product grid) are genuinely useful widgets and stay as library blocks.

## 4. Direction chosen for the fix
1. Add a **composition** block: a tree of primitive nodes (stack, grid, text, image, button, icon, shape, divider) with structured style tokens and per-breakpoint overrides. The model composes sections from primitives instead of picking finished sections. This is extensible without adding templates.
2. Make the generation call produce a **design brief** (audience, intent, surface, mood, direction, layout idea) before the layout, with a **design direction** chosen by the user or sampled from directions compatible with the prompt, so repeated runs explore different directions.
3. Extend the theme with **type and shape tokens** (scale, heading weight/case/tracking, density, button style).
4. Add a rule-based **design lint and repair** step (banned fonts, pure white, contrast, fabricated proof sections, structural repetition) and report it honestly as rule-based.
5. Make every element inside a composition **selectable and editable** with a contextual inspector, with all edits going through the existing undo stack.
6. Fix the renderer bugs found above (hero image ignored, footer hard-coded copy, sparkle/orb decoration).

## 5. Limits of this audit
- The audit used five live calls to conserve the free-tier quota. It shows a pattern, not a statistically sampled distribution.
- Screenshots in `docs/testing/live-benchmark/run2/` were taken by a previous run and are cited only as earlier evidence.
- No human participants were involved. Nothing here is user research.
