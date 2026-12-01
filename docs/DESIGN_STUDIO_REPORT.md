# ProtoForge design studio transformation: final report

Date: 2026-12-01. Branch: `main` (commits from `dbc5997`). Live site: https://protoforge-hci.netlify.app (deploys from `main`).

Labels used below: **live** means a real Gemini call on the deployed site; **mocked** means tests with a saved or hand-written response; **deterministic** means rule-based code with no AI; **unverified** means built but not checked end to end.

## 1. Root causes of repetitive designs
Live calls were confirmed: Gemini answered every audited request. The repetition came from ProtoForge's own design, not from a fallback. Details: `docs/AUDIT_REPETITIVE_GENERATION.md`.
1. **The model picked from a fixed block playlist** (navbar, hero, features, cards, footer). The schema allowed nothing else.
2. **Renderers hard-coded the look.** The hero ignored its image prop and drew a sparkle badge and a glow orb, and the footer had fixed copy. Different JSON produced the same picture.
3. **Thin theme:** colours and two fonts only, with no type scale, spacing, button or density tokens.
4. **No direction and no variation.** The same prompt with the same instructions gave the same answer. The prompt also invited invented testimonials and statistics.
5. **The validator fell back to the starter template** on small schema errors.
6. **Editing worked only at block level.** Nothing inside a section could be selected.
7. **Lucide icons and stock styling** appeared everywhere.

## 2. Architecture now
- **Composition blocks** (`src/lib/composition/`) are trees of ten primitive node kinds with token-based styles. They compile to scoped CSS with tablet and mobile container queries, plus automatic responsive rules.
- **Library blocks remain** for widgets with data behaviour: sidebar, stats, chart, table, kanban, product grid, FAQ and pricing.
- **Validation** checks every node: known kinds, unique ids, size and depth limits, safe URLs and colours. Widgets that the model nests inside a composition are lifted out into their own blocks.
- **Rule-based lint** (`src/lib/design-lint.ts`, **deterministic**) runs on all output: live, offline, AI edits and imported themes. Its report appears in the AI panel as "code, not AI".

## 3. Generation pipeline
**Pipeline steps:**
1. Pick a design direction. There are 15. The user chooses one, or Auto samples one with a seed, weighted by how well it fits the prompt.
2. The prompt asks for a brief (audience, goal, surface, mood and layout idea), then a theme with type and shape tokens, then pages that are mostly compositions.
3. The server validates and lints the result.

**Server details:**
- The Netlify functions keep the key server-side and start with `gemini-3.5-flash-lite`, because `gemini-3.6-flash` often exceeds Netlify's roughly 30 s response limit.
- The fallback chain retries on busy, timeout, empty or invalid JSON, within a 28 s overall deadline.
- A browser key set in Settings uses `gemini-3.6-flash` directly.

**Honest limits:**
- No AI critique or visual inspection step runs. The only quality check is the deterministic lint.
- The brief is the model's own text, shown as such.

## 4. Editor
- **Element selection** on the canvas, plus a structure tree, breadcrumb and Esc to move to the parent.
- **Inspector sections:**
  - content
  - image (fit, focal point, overlay, greyscale)
  - icon (1,512 Phosphor icons, searchable)
  - typography (with font search)
  - layout
  - placement
  - size and spacing
  - colour and border
  - effects
  - hover, focus and active states
  - form fields
- **Tablet and mobile overrides**, with markers and reset.
- **Element operations:** inline double-click text editing; move, duplicate, group, ungroup, change type, add child, and delete with the Delete key.
- **Undo:** typing and slider drags each count as one undo step.
- **Tests:** covered by **mocked** end-to-end tests (11 passing). Controls that did not work were not added.

## 5. Theme, fonts and icons
- **Design panel:**
  - Saved themes (save, rename, duplicate, delete, import and export JSON) are stored in this browser only. Imports pass a whitelist and the lint.
  - A library of 900 generated palettes, searched and paged on demand. None is neon, pure white or pure black, and all meet the contrast targets (unit-tested).
  - Font search with lazy previews (about 190 Google families).
  - Type scale, body size, heading weight, tracking, line heights and case.
  - Radii, density, button shape and button style.
- **Icons:** Lucide was removed. App icons come from a generated subset of regular-weight Phosphor paths, which keeps the bundle near its earlier size. Design icons come from the full lazy Phosphor catalog. The React export imports `@phosphor-icons/react`.
- **Fonts:** default and preset fonts no longer use Inter or Space Grotesk; the display default is now Bricolage Grotesque.
- **Effects:** decorative glows, orbs and accent gradients were removed from the library blocks and the app chrome.

## 6. AI refinement
- **Scopes:** element, section, theme or whole page. Each edits structured data, keeps unaffected data, is linted, and is one undo step. A library block can come back rebuilt as an editable composition.
- **Live check:** all four scopes answered in 2 to 5 s. The element kept its id. The section kept 6 of 6 ids and 3 of 3 texts. The library block kept 3 of 3 figures. The theme kept its accent.
- **Removed:** the old canned "AI" edits that ran without any model.

## 7. Stitch
**Not integrated.** See `docs/STITCH_INTEGRATION_ASSESSMENT.md` for the full assessment.
- The SDK is labelled "not an officially supported Google product".
- It outputs HTML and screenshots, not structured design data.
- It has no published quotas.
- No key was available to test it.

A possible optional design is documented: a server-only `/api/stitch-variants` reference panel, with nothing else depending on it.

## 8. Benchmark (live)
Run 3 is in `docs/testing/AI_GENERATION_BENCHMARK_LIVE.md`.
- **Answers:** 13 of 14 calls answered in 7 to 15 s. One failed because every model returned 503.
- **Raw-output checks:** none of the 13 had banned fonts, pure backgrounds, fake proof blocks, bento grids or the navbar/hero/footer playlist.
- **Variety:** 10 distinct display fonts.
- **Section structure:** 71 of 76 section signatures were unique.
- **Caveat on structure:** two of three restaurant variations still share one page outline. Exact signatures overstate the variety. Variation 2 (Immersive) was a genuinely different page.
- **Screenshots:** none were taken in this run.

## 9. Tests and build
- `tsc -b`: passes.
- Unit tests: 48 of 48 pass. New tests cover composition, lint, the theme library and palettes, and widget lifting.
- Mocked end-to-end tests: 11 of 11 pass. New tests cover the element inspector with undo and phone layout, inline editing with Delete, and the theme library.
- Production build: passes. The main bundle is 870 KB (it was 712 KB before this work).
- ESLint: 17 errors, all on lines this work did not change (for example `any` in the export files and two React hook rules in the sidebars).

## 10. Git
All work is on `main`, pushed as 14 commits starting at `dbc5997` (this report is the last), and mirrored to `claude/project-thread-gbbln3`. No unrelated work was overwritten. Keys stay in Netlify's server environment and were never committed or exposed.

## 11. Limitations and next steps
- **Marketing outlines still converge.** Two options: add per-direction structural constraints (required moves), or generate a structure plan first and the content second.
- **Direction fit is uneven.** For example, Immersive was sampled for a clinic booking screen. Exclude photographic and dark directions from task screens.
- **Section limit not always kept:** the 4 to 7 section limit was exceeded once (11).
- **Widget lifting not re-run live:** the fix for nested widgets is unit-tested, not re-run live.
- **Library blocks** still use the app's fixed styling and do not follow type and spacing tokens.
- **App chrome** still uses an indigo accent.
- **No usability study** has been run, so no user results are claimed.
- **Image relevance** was not checked.
- **Free-tier key:** live generation depends on it, and 503 spikes happen.
