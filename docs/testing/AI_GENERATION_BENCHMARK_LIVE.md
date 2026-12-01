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

## Run 3: composition pipeline on the deployed site (2026-12-01)

**What changed since run 2:** sections are now `composition` trees of primitive nodes instead of fixed library blocks; each run gets a design direction (sampled with a seed when the user picks Auto); the theme has type and shape tokens; the output passes the rule-based lint in the browser. See `docs/AUDIT_REPETITIVE_GENERATION.md` for why.

**Setup**
- Live calls from a browser page on `https://protoforge-hci.netlify.app` to the deployed `/api/generate` (deploy of commit `d0be6d4`; commits pushed during the run changed only browser code), one request at a time, 11 s apart, random seed per call, direction Auto.
- Server model chain: `gemini-3.5-flash-lite`, then `gemini-3.1-flash-lite`, then `gemma-4-31b-it`, inside a 28 s deadline. Free-tier key.
- 10 prompts (one per required domain) plus two extra runs each of the restaurant and SaaS prompts. **These prompts are not the run 1 and run 2 prompts,** so the comparison with earlier runs below is about the pipeline, not a same-prompt A/B.
- Measured on the **raw server output**, before the browser's lint step. Structure is compared with the same signature as `structureSignature()` in `src/lib/design-lint.ts` (node kinds, grid columns, stack direction, text levels, two levels deep; text ignored).
- **No screenshots were taken in this run.** The analysis ran inside the browser page; the 134 KB of result JSON was not copied into the repository, because this environment cannot reach the site directly.

**Result:** 13 of 14 calls answered live. The failure was the SaaS prompt: both flash-lite models returned 503 "high demand" and gemma timed out. Answer times 7 to 15 s (median 12 s).

| # | Prompt (short) | Direction (sampled) | Sections | Display / body font | bg0 | Accent | Images |
|---|---|---|---|---|---|---|---|
| 1 | Fintech dashboard | Calm and clinical | app-sidebar, C, dashboard-stats, C, data-table | Figtree / Figtree | #f6f7f4 | #2c4a3e | 0 |
| 2 | Linen fashion label | Expressive | C ×6 | Fraunces / Nunito Sans | #f5f2eb | #b84a39 | 2 |
| 3 | Omakase restaurant, Kyoto | Expressive | C ×7 | Fraunces / Nunito Sans | #1d221f | #c45c3d | 1 |
| 4 | Agency project management | Editorial | C ×2 (kanban nested inside, see below) | DM Serif Display / DM Sans | #fdfcf8 | #8b5e3c | 0 |
| 5 | Architecture studio | Swiss / International | C ×6 | Archivo / Archivo | #f4f3f0 | #b83a1b | 2 |
| 6 | Slow-train travel booking | Immersive | C ×5 | Fraunces / Onest | #111618 | #d4a373 | 2 |
| 7 | Adult data-analysis courses | Geometric | C ×5 | Montserrat / Karla | #f4f4f6 | #0047ff | 0 |
| 8 | Clinic appointments | Immersive | C ×6 | Syne / Manrope | #111814 | #4e8a6c | 1 |
| 9 | Mobile fitness home | Swiss / International | C ×4, app-sidebar (bottom tabs) | Schibsted Grotesk | #f4f4f5 | #dc2626 | 0 |
| 10 | SaaS (support email to knowledge base) | failed (503) | | | | | |
| 3b | Restaurant, variation 2 | Immersive | C ×5 | Syne / Manrope | #121514 | #d4b886 | 3 |
| 3c | Restaurant, variation 3 | Editorial | C ×7 | Playfair Display / Libre Franklin | #f7f5f0 | #8c3b2e | 1 |
| 10b | SaaS, variation 2 | Editorial | C ×11 | Instrument Serif / Work Sans | #f5f3ef | #733824 | 1 |
| 10c | SaaS, variation 3 | Product-focused | C ×6 | Plus Jakarta Sans | #f8f9fa | #0b5ed7 | 0 |

C = composition section.

### Rule checks on the raw output (13 results)

| Check | Result |
|---|---|
| Banned fonts (Inter, Geist, Space Grotesk) | 0 |
| Pure white or black page background | 0 |
| Testimonials, logo cloud or marketing stats blocks | 0 |
| Sparkle icons, or the word "gradient" anywhere in the JSON | 0 |
| Emoji | 0. One result used ✓ and ✕ marks in a comparison list; the lint was stripping these as emoji, which lost their meaning, so it now keeps them (`cb84051`). |
| A design brief returned | 13 / 13 |

### Structural variety

| Measure | Run 2 (different prompts) | Run 3 |
|---|---|---|
| Layouts that are the navbar, hero, …, footer block sequence | 6 / 15 | 0 / 13 (no fixed marketing blocks at all) |
| `bento-grid` used | 11 / 15 | 0 / 13 |
| Distinct display fonts | 7 in 15 | 10 in 13 |
| Light / dark pages | 9 / 6 | 9 / 4 |
| Distinct section signatures | n/a (fixed blocks) | 71 of 76 sections |
| Identical page structures | n/a | 0 of 78 pairs |
| Mean pairwise section overlap (Jaccard on exact signatures) | n/a | 0.002 |

**How to read the overlap number:** exact signatures differ whenever any child node differs, so 0.002 overstates the variety. Reading the three restaurant variations by hand:
- Variation 1 (Expressive) and 3 (Editorial) share the same outline: top line, 7fr/5fr hero with text left and image right, a two-column menu, a reservation form, a footer. They differ in type, palette and detail, not in page architecture.
- Variation 2 (Immersive) is a different page: full-bleed photo scenes layered with text, a three-column menu, a photo-backed reservation scene.

So the pipeline removed the fixed block playlist and changes typography and palette on every run, but for a marketing site the model still tends toward one outline unless the direction pushes hard against it (Immersive did, Editorial and Expressive did not).

### Problems found in this run and what was done

- **Project-management screen lost its board.** The model put `kanban-board` as a node inside a composition; the node sanitizer would drop it, leaving an app screen with two text sections. Fixed in `a1082fa`: widget nodes are lifted out into their own blocks, and the prompt now says widgets are blocks, never nodes. Not yet re-run live.
- **Timeouts before this run.** Two earlier attempts on the same day are not counted above:
  - Attempt A (before `ffb5f91`): 3 of 6 calls failed. One was invalid JSON from flash-lite; two were cut off by Netlify at about 30 s while the fallback chain was still running.
  - Attempt B (after `ffb5f91`, before `d0be6d4`): 4 of 10 failed with "gemini-3.6-flash timed out". The first model used the whole budget and the faster model never ran.
  - Fixes: an overall deadline, invalid or empty JSON counts as retryable, and the server starts with flash-lite. Run 3 had no timeouts.
- **Direction fit is uneven.** "Immersive" (dark, photographic) was sampled for the clinic booking screen, which is a questionable fit for a task-focused healthcare flow. The direction weights should keep it away from task screens.
- **Section count is not always respected.** SaaS variation 2 returned 11 sections, against the prompt's 4 to 7.
- **Images.** 5 of 13 results have no image node. That suits the dashboards, but the Geometric courses page has none either. Image relevance was not checked.

### Live AI edit check (same session, deployed `/api/refine-block`)

Real run 3 output was sent back with an instruction in each scope. All four answered with `gemini-3.5-flash-lite` in 2 to 5 s.

| Scope | Instruction | Result, checked in the returned data |
|---|---|---|
| Element | Shorter heading, uppercase, wide letter spacing | Same id `hero-title`. Text "SEASONS, SLICED." (uppercase written into the text, not a style). Letter spacing 0.08 em added. |
| Section (composition) | Two-column layout, text left | Grid changed from 7fr 5fr to 1fr 1fr. 6 of 6 node ids kept, 3 of 3 texts kept. |
| Library block (`dashboard-stats`) | One row of large numbers with thin rules, no cards | Returned a composition: a 5-column grid of figure stacks and dividers. 3 of 3 values kept. |
| Theme | Warmer and lighter, like rice paper, keep the accent | Returned new bg, text and border tokens (bg0 #1d221f to #fbf9f4). Accent not changed. |

The browser then runs validation and lint on these results; that step is covered by unit and mocked end-to-end tests, not by this live check.
