# ProtoForge AI Generation Engine Audit

**Audit Date:** 2026-11-28  
**Scope:** Root-cause analysis of template dependency and prompt-output uniformity in ProtoForge  
**Audited Subsystems:** `src/lib/generate-site.ts`, `src/lib/generation-prompt.ts`, `src/lib/templates.ts`, `src/lib/schema-validator.ts`, `src/blocks/`, `api/generate.ts`, `src/editor/AgentPanel.tsx`

---

## Executive Summary

ProtoForge was producing identical or repetitive website layouts regardless of user prompts due to **four architectural bottlenecks**:
1. **Silent Fallback to Keyword-Mapped Templates**: Any network, missing API key, or parsing error silently diverted to `getTemplateForPrompt()`, which mapped prompts to one of 4 rigid static templates or defaulted to a generic SaaS landing page.
2. **Prescriptive System Prompts**: Even when the Gemini API was executed, the system prompt explicitly mandated: *"ALWAYS generate at least 2 pages. The Home page MUST include: navbar, hero, at least 2 content sections, a CTA, and a footer"*, suppressing creative layout reasoning.
3. **Landing-Page-Only Component Registry**: The 19 available components only represented marketing landing page blocks (hero, features, testimonials, pricing, cta, footer). Application UI primitives (sidebars, metric cards, analytics charts, data tables, kanban boards, tabs, bento grids) did not exist.
4. **Local Dev Environment Serverless Disconnect**: In Vite dev mode (`npm run dev`), calls to `/api/generate` returned HTML rather than JSON. Without a client-side API key explicitly entered in local storage, 100% of generations fell back to hardcoded templates.

---

## Audit Checklist: 10 Critical Questions

### 1. Where are predefined templates selected?
- **`src/lib/templates.ts` (`getTemplateForPrompt`)**: Scans prompt keywords (`portfolio`, `restaurant`, `agency`, `blog`) and defaults to index 4 (SaaS landing page).
- **`src/lib/generate-site.ts` (Line 55)**: Executed immediately whenever client-side Gemini key is absent or fails, and `/api/generate` fails.
- **`src/lib/generate-site.ts` (Lines 150 & 188)**: `validateSiteConfig()` defaults to `getTemplateForPrompt(prompt)` if the returned payload has null/empty blocks.

### 2. Are prompts mapped to fixed categories?
- **Yes.** In `src/lib/templates.ts`:
  - `['portfolio', 'personal', 'resume', 'designer']` $\rightarrow$ Portfolio Template
  - `['restaurant', 'food', 'cafe', 'bistro']` $\rightarrow$ Restaurant Template
  - `['agency', 'studio', 'consulting']` $\rightarrow$ Agency Template
  - `['blog', 'newsletter', 'journal']` $\rightarrow$ Blog Template
  - Everything else (including dashboards, fintech, ecommerce, tooling) $\rightarrow$ SaaS Landing Page Template

### 3. Is AI generating an actual layout or merely changing content in a predefined structure?
- Even when Gemini is successfully contacted, the prompt structure in `src/lib/generation-prompt.ts` tightly constrained the output to a standard sequential landing page:
  `navbar` $\rightarrow$ `hero` $\rightarrow$ `features` $\rightarrow$ `cta` $\rightarrow$ `footer`.
  The AI was effectively forced to fill in text props for fixed block types rather than architecting a customized visual layout.

### 4. Are generated sections restricted to fixed layouts?
- **Yes.** The component library in `src/blocks/` contained only 19 marketing blocks with 2–4 hardcoded variant presentations. There was no layout engine for multi-column dashboards, application shells with persistent sidebars, Kanban project boards, or data grids.

### 5. Does the generation prompt force a predefined page structure?
- **Yes.** `src/lib/generation-prompt.ts` Rule #1 literally stated:
  > *"1. ALWAYS generate at least 2 pages. The Home page MUST include: navbar, hero, at least 2 content sections, a CTA, and a footer"*
  This explicitly forbade the model from generating dashboards, web apps, single-page tools, or editorial spreads.

### 6. Do API errors silently switch to templates?
- **Yes.** In `src/lib/generate-site.ts`:
  ```typescript
  try {
    const config = await callGeminiDirect(...)
    return { config, source: 'ai' }
  } catch (err) {
    // Silently falls through without reporting error to user
  }
  ```
  The user received no toast, no warning, and no error message indicating that their Gemini key was missing or expired, or that the request timed out. ProtoForge silently rendered a template with the prompt's title.

### 7. Are AI responses being truncated or improperly parsed?
- The direct Gemini call utilized a basic text prompt without a multi-stage design reasoning pipeline or dedicated structured output schema mapping. Minor JSON formatting discrepancies caused the fallback parser to discard the AI output and load the static template.

### 8. Does the schema limit creative layouts?
- `SiteConfig` previously only allowed vertical stacks of full-width blocks (`blocks: BlockConfig[]`).
- It lacked layout hierarchy options such as:
  - `app-shell` / `sidebar` layout
  - `bento-grid` layout
  - `dashboard` / `metric-cards` / `chart` / `data-table` layout
  - `kanban` task board layout
  - `product-grid` ecommerce layout

### 9. Do generation settings or state reuse previous configurations?
- In `src/editor/AgentPanel.tsx`, conversational edits were simulated with basic `setTimeout` regex checks (`if (lower.includes('headline')) ...`) and fixed variant cycles (`applyTargetedAction`), rather than performing true generative sub-tree reasoning via LLM.

### 10. Is the Gemini API actually being called successfully?
- **In Local Development:** Because Vite does not execute Vercel Serverless Functions (`/api/generate`), server-side generation fails unless run with `vercel dev`.
- **Client-Side:** If the user has not entered a Gemini key into Settings, `localStorage.getItem('protoforge-gemini-key')` is `null`. The engine immediately aborted to step 3 (`getTemplateForPrompt`), meaning **100% of generations without a stored client key were pure hardcoded templates**.

---

## Action Plan for Phase 3 Implementation

1. **Eliminate Silent Template Substitution**:
   - If AI generation fails (e.g., missing API key, network error), raise an explicit, helpful error and modal guiding the user to enter their Gemini key or retry, rather than silently substituting a template.
   - Demote templates to an explicit, optional "Template Library" drawer/modal.
2. **Multi-Stage AI Design Reasoning Pipeline**:
   - **Stage 1 (Prompt Analysis)**: Analyze intent, domain, application modality (Dashboard, Ecommerce, Tool, Editorial, Landing, Portfolio), color mood, visual density, and layout archetype.
   - **Stage 2 (Design Planning)**: Dynamically compose layout pattern (App Shell with Sidebar vs. Bento vs. Multi-column vs. Editorial Canvas).
   - **Stage 3 (Layout Synthesis)**: Generate fully-populated JSON layout schema with appropriate block types, real content, and curated high-resolution photography.
   - **Stage 4 (Validate & Auto-Repair)**: Validate schema integrity without falling back to templates.
3. **Expand Component Primitives for Real Web Applications**:
   - Add `dashboard-stats` (metrics with trend sparklines and indicators)
   - Add `dashboard-chart` (interactive SVG/vector analytics area and bar charts)
   - Add `data-table` (sortable, formatted table rows with status badges)
   - Add `kanban-board` (columns with task cards, avatars, and priority tags)
   - Add `app-sidebar` / `app-header` (desktop tool navigation)
   - Add `bento-grid` (modern modular feature/media arrangement)
   - Add `product-grid` (ecommerce items with pricing, tags, and ratings)
4. **True Generative Conversational Editing**:
   - Connect `AgentPanel.tsx` directly to the Gemini API for sub-tree JSON patches and theme adjustments.
5. **Image Integration**:
   - Implement intelligent Unsplash source integration with topic-matched queries for visual fidelity.
