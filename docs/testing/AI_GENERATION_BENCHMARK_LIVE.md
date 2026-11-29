# ProtoForge Live AI Generation Benchmark

This is a **live** benchmark: every layout below was produced by a real Gemini API call. It replaces nothing in `docs/AI_GENERATION_BENCHMARK.md`, which only covered the offline rule-based synthesizer.

## Run 1 — baseline (2026-11-29)

**Setup**
- Code: branch `sync-local-workspace` (PR #1), commit after the Gemini model fix.
- Harness: `scripts/live-benchmark.ts` (calls `generateSiteConfig()`, the same function the editor uses).
- Models: default `gemini-3.8-flash` returned 503 (high demand) for the whole run, so the fallback chain answered: `gemini-3-flash-preview` or `gemini-3.6-flash`. Free-tier API key.
- Rendering: each config was loaded into the real editor (`npm run dev`), switched to Preview, and screenshotted with Playwright at 1440 px (fitness at 430 px).
- **Limitation:** the test sandbox blocks external hosts, so Unsplash images and Google Fonts did not load in the screenshots. Image relevance and font rendering were **not** evaluated in this run.

**Result:** 10 of 10 prompts were answered by Gemini (none fell back to the offline synthesizer). Recorded times for the five runs that logged them: 28–70 s (median about 47 s).

Configs and screenshots: [`live-benchmark/run1/`](live-benchmark/run1/).

| # | Prompt (short) | Blocks returned | Accent | Display font |
|---|---|---|---|---|
| 1 | Fintech dashboard | app-sidebar, dashboard-stats, dashboard-chart, bento-grid, data-table | #6366F1 | Plus Jakarta Sans |
| 2 | Fashion ecommerce | navbar, hero, bento-grid, product-grid, content, testimonials, newsletter, footer | #C5A880 | Playfair Display |
| 3 | Ramen restaurant | navbar, hero, features, product-grid, bento-grid, testimonials, contact, footer | #D94E34 | Playfair Display |
| 4 | Kanban PM app | app-sidebar, dashboard-stats, kanban-board, dashboard-chart, data-table | #6366F1 | Plus Jakarta Sans |
| 5 | Architecture portfolio | navbar, hero, stats, gallery, bento-grid, content, contact, footer | #FAF9F6 | Space Grotesk |
| 6 | Travel booking | navbar, hero, stats, product-grid, bento-grid, testimonials, cta, footer | #0284C7 | Playfair Display |
| 7 | Learning dashboard | app-sidebar, dashboard-stats, dashboard-chart, product-grid, data-table, bento-grid | #8B5CF6 | Plus Jakarta Sans |
| 8 | Healthcare appointments | app-sidebar, dashboard-stats, data-table, bento-grid, contact | #0D9488 | Plus Jakarta Sans |
| 9 | Mobile fitness | app-sidebar, dashboard-stats, dashboard-chart, bento-grid, data-table, kanban-board | #84CC16 | Plus Jakarta Sans |
| 10 | SaaS marketing | navbar, hero, logocloud, dashboard-stats, bento-grid, pricing, faq, cta, footer | #6366F1 | Plus Jakarta Sans |

### Findings

**Fixed during this run**
1. **Crash: navbar failed to render in 4 of 10 layouts** (fashion, restaurant, architecture, travel, and SaaS footers too). Gemini returned `links` as `[{label, href}]`; blocks expect `string[]`. The schema validator never checked prop shapes. Fix: `coerceToShape()` in `src/lib/schema-validator.ts` coerces AI props to the default prop shapes. HTML export also crashed on the same data (`escapeHtml` on a non-string).

**Open: structural diversity**
2. **The six "app" prompts collapse to one skeleton.** Fintech, Kanban, education, healthcare and fitness all return `app-sidebar → dashboard-stats → (chart) → bento-grid → data-table`. Cause: `src/lib/generation-prompt.ts` hard-codes a block recipe and a palette for each of ten domains that match the benchmark prompts one-to-one, and `callGeminiDirect` also passes the rule engine's "Inferred Modality" to Gemini. The model is following a template map written in prose.
3. **Dashboards render as stacked web pages, not app screens.** `app-sidebar` renders as a horizontal top bar, and every block is a full-width section, so there is no real sidebar + content layout.
4. **The mobile fitness prompt is a long desktop page squeezed to phone width** (11,900 px tall), not a phone screen.
5. **Typography barely varies:** Plus Jakarta Sans in 9 of 10 body fonts; 4 of 10 accents are the same indigo `#6366F1`.

**Open: visual quality**
6. **Theme accent ignored by parts of blocks.** Bento cards, section pills, "Learn more" links and product-grid cart buttons stay indigo on warm/luxury themes (fashion, restaurant).
7. **Bento grid leaves empty space** when every item is `large` (SaaS: a single left column with an empty right half).
8. **Same sparkle icon on every bento card;** icon names from the model are not mapped.
9. **Non-financial tables show `$0.00`** (Kanban "Team Activity Feed") because `data-table` always renders an amount column.
10. **Default filler copy leaks through** when the model omits a prop, e.g. "Discover modular components crafted for peak performance."
11. **Font stacks like `"Playfair Display, serif"`** from the model are passed to Google Fonts as a family name; headings fall back to the default font.
12. **Hero image placeholder ("Preview")** appears where `heroImage` is missing.

**Performance**
13. Generation takes about 30–70 s on the free tier, mostly because the default model is overloaded. This matters for a live demo.

### Next steps
Fix 2–11 in order of visual impact, then repeat this benchmark (Run 2) with the same prompts plus five prompts that are **not** in the system prompt's recipe list, to check that diversity is not just memorised from the prompt.
