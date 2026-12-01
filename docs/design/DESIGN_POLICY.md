# ProtoForge design policy

This is the permanent checklist for the ProtoForge app interface **and** for the
designs it generates. Check new UI and new generation rules against it.
`tests/design-policy.test.ts` enforces the parts that code can check. The
generation prompt (`src/lib/generation-prompt.ts`) and the design lint
(`src/lib/design-lint.ts`) enforce the same rules on generated output.

## Colour

- [ ] No harsh gradients, rainbow palettes or neon colours. Flat colour fields only.
- [ ] Pure white (`#ffffff`) or pure black (`#000000`) is never the dominant background. Near-black like `#09090b` is not allowed either. Use warm or cool tinted neutrals.
- [ ] No generic pastel palettes and no purple or violet dominated schemes.
- [ ] One accent colour, used for actions and selection, not decoration. App chrome accent is `#4f8cff`.
- [ ] Text contrast meets WCAG AA (4.5:1 body, 3:1 large); main text on the page background aims for 7:1.

## Surfaces and decoration

- [ ] No radial orbs, glows, dot grids, noise or "liquid glass" (`backdrop-blur`) surfaces.
- [ ] No sparkle icons used as decoration or as the "AI" symbol.
- [ ] Shadows only where something floats above the page (menus, popovers). No large shadows on cards.
- [ ] No coloured stripes on cards.
- [ ] Modest corner radius (theme radius, `rounded-lg` at most for app chrome). Pills only for chips, toggles and avatars.
- [ ] No emoji in the interface.
- [ ] Icons are Phosphor (`src/lib/ui-icons.tsx` for the app, `src/lib/composition/icons.ts` for designs). Lucide is not used.

## Typography

- [ ] Banned families: Inter, Geist, Space Grotesk.
- [ ] App chrome: DM Sans (body), Bricolage Grotesque (display), JetBrains Mono (code).
- [ ] Few em dashes. No "It's not X, it's Y" formula and no marketing filler ("unlock", "seamless", "elevate", "revolutionise", "cutting-edge").

## Layout patterns

- [ ] No cookie-cutter SaaS structure (navbar, centred hero, three cards, testimonials, stats, pricing, CTA, footer) by default.
- [ ] No three-card feature rows by habit, no bento grids, no decorative terminal windows.
- [ ] No three-tier pricing by default. Show the number of plans the product has, and only when the request is about plans.
- [ ] No generic checkmark feature lists.

## Content honesty

- [ ] No fabricated testimonials, reviews, ratings, client logos, user counts or performance statistics. The library hides the blocks that invite them (`HIDDEN_LIBRARY_BLOCKS`).
- [ ] Sample data in widgets is labelled as sample data to replace.
- [ ] The app says when output came from the offline rule-based synthesizer instead of the AI model, and which requirements of the request a design misses.
- [ ] Terms and Privacy pages describe what the app actually does.

## Motion

- [ ] No decorative entrance, hover-lift, pulse or scroll-reveal animation. The animation utilities in `src/index.css` are deliberately no-ops.
- [ ] `prefers-reduced-motion: reduce` turns off all transitions and animations.
- [ ] Skeleton loaders stay (the shimmer is the one allowed animation) and the spinner on long-running actions.

## Allowed exceptions (and why)

| Where | What | Why |
|---|---|---|
| `src/components/Skeleton.tsx` | `linear-gradient` | The skeleton shimmer, a loading state, not decoration. |
| `src/editor/inspector/controls.tsx` | `repeating-conic-gradient` | Transparency checkerboard on the colour swatch. |
| `src/blocks/icons.ts`, `src/lib/ui-icons.tsx` | `Sparkles` | Kept so old projects that name the icon still render; new output never uses it. |
| Prompt, lint, font and direction files | Banned font and pattern names | They name the banned items in order to forbid them. |
