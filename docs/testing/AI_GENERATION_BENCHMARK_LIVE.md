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
5. **Typography barely varies:** Plus Jakarta Sans is the display or body font in 9 of 10 designs; 4 of 10 accents are the same indigo `#6366F1`.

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

---

## Run 2 — after fixes (2026-11-29)

**What changed between runs** (commit "prompt-driven design reasoning, real app shells, theme fixes"):
- Generation prompt: the ten per-domain block recipes and palettes were replaced by design principles (decide the surface first: app screen, mobile screen, marketing site or catalogue; justify each block; derive palette and type from audience and tone). The rule-based domain guess is no longer sent to Gemini.
- `app-sidebar` got `sidebar` and `bottom-tabs` variants, and the canvas renders them as an app shell.
- Blocks use the theme accent, bento grids fill their rows, icon names resolve, data tables drop empty columns, theme values are validated.

**Setup:** same harness, same 10 prompts, plus 5 **held-out** prompts (11–15) that appear nowhere in the generation prompt. Same free-tier key; answering models were `gemini-3-flash-preview` (11) and `gemini-3.6-flash` (4). Same image/font limitation as run 1.

**Result:** 15 of 15 answered live by Gemini. Time per prompt 9–45 s (median 23 s; demand on the API varied, so this is not a code speed-up).

Configs and screenshots: [`live-benchmark/run2/`](live-benchmark/run2/).

| # | Prompt (short) | Blocks returned | Light/dark | Accent | Display font | Radius |
|---|---|---|---|---|---|---|
| 1 | Fintech dashboard | **sidebar**, stats (compact), chart (area), chart (bar), table | dark | #10B981 | Outfit | 6 |
| 2 | Fashion ecommerce | navbar, hero (minimal), bento, product-grid, features (list), newsletter, footer | light | #9E896A | Cormorant Garamond | 2 |
| 3 | Ramen restaurant | navbar, hero (minimal), stats (bar), content, product-grid, gallery, contact, footer | dark | #E31837 | Shippori Mincho | 4 |
| 4 | Kanban PM app | **sidebar**, stats (compact), kanban, table | light | #0D9488 | Sora | 8 |
| 5 | Architecture portfolio | navbar, hero (minimal), gallery, content (columns), image, stats, footer | light | #8C7851 | Cormorant Garamond | 0 |
| 6 | Travel booking | navbar, hero (split), product-grid, bento, stats, features, testimonials, cta, footer | light | #0D9488 | Fraunces | 12 |
| 7 | Learning dashboard | **sidebar**, stats, chart (bar), table, product-grid | light | #0D9488 | Outfit | 12 |
| 8 | Healthcare appointments | **sidebar**, stats (compact), table, team, bento | light | #0284C7 | Outfit | 12 |
| 9 | Mobile fitness | **bottom-tabs**, stats (compact), chart (area), bento, table | dark | #A3E635 | Sora | 16 |
| 10 | SaaS marketing | navbar, hero, logocloud, stats, bento, features, testimonials, pricing (comparison), faq, cta, footer | dark | #7C3AED | Bricolage Grotesque | 12 |
| 11 | Library app *(held out)* | **bottom-tabs**, stats (compact), table, product-grid, bento | light | #718355 | Instrument Serif | 12 |
| 12 | Bike-share admin *(held out)* | **sidebar**, stats, chart (area), table, kanban | dark | #10B981 | Sora | 8 |
| 13 | Vinyl shop landing *(held out)* | navbar, hero (minimal), product-grid, bento, gallery, newsletter, footer | dark | #F97316 | Bricolage Grotesque | 4 |
| 14 | Plant-care mobile *(held out)* | **bottom-tabs**, stats (compact), bento, kanban | light | #2D4F1E | Fraunces | 16 |
| 15 | Wedding planner portal *(held out)* | **sidebar**, stats, chart (bar), kanban, table, bento | light | #B86B53 | Cormorant Garamond | 12 |

### Run 1 vs run 2 (same 10 prompts)

| Measure | Run 1 | Run 2 |
|---|---|---|
| Layouts that crashed a block | 4 / 10 | 0 / 10 |
| App prompts rendered as app shells (sidebar or tab bar beside content) | 0 / 6 | 6 / 6 |
| Mobile prompt rendered as a phone screen with bottom tabs | no | yes |
| Distinct display fonts | 3 | 6 |
| Plus Jakarta Sans used (display or body) | 9 / 10 | 0 / 10 |
| Accent = default indigo #6366F1 | 3 / 10 | 0 / 10 |
| Light themes | 1 / 10 | 6 / 10 |
| Distinct radius values | 5 | 7 |
| Distinct block sequences | 10 | 10 |

These counts come straight from the saved JSON in `run1/` and `run2/`. They measure variety, not whether a human finds the designs better; that needs the planned usability study.

### Still open after run 2
- **App screens still share a core of stats → chart → table.** The model now varies variants, order and the extra panels, but the block library has only seven application blocks, so dashboards draw from a small set. More application blocks (calendar, list/detail, form, map, timeline, chat) would do more for diversity than further prompt changes.
- **`bento-grid` still appears in 11 of 15 layouts,** often as filler, despite the prompt asking otherwise.
- **Default sample copy leaked into some run 2 layouts** (e.g. the plant-care bento showed "Architecture" and "Discover modular components…"). Cause: the validator merged block sample props into AI output. Fixed after run 2 (optional decorative copy is no longer back-filled); a re-generation of prompt 14 confirmed the filler is gone. The run 2 screenshots predate that fix.
- **Phone and tablet previews collapsed to ~50 px wide** in the editor (a pre-existing canvas bug, found while screenshotting). Fixed after run 2; the mobile screenshots above were retaken after the fix.
- **Images and fonts were not evaluated** because the sandbox blocks external hosts. Hero images often fall back to an empty "Preview" box when the model omits an image URL.
- **HTML export of application blocks is basic** (e.g. charts export as a placeholder box). React/TSX export and the editor render them fully.
