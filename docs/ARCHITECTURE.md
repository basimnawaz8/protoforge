# ProtoForge: System Architecture & Data Flow

**Project 20:** Prompt-to-UI prototype generator with editable output.

---

## 1. High-Level System Architecture

ProtoForge adheres to a unidirectional, JSON-first application architecture. The layout schema serves as the canonical source of truth for generation, rendering, visual editing, state undo/redo, and code export.

```mermaid
flowchart TD
    UserPrompt["Natural Language Prompt"] --> AIPipeline["AI Generation Pipeline"]
    AIPipeline --> SchemaValidator["Schema Validation & Fallback Repair"]
    SchemaValidator --> CanonicalJSON["Canonical SiteConfig JSON State"]
    
    CanonicalJSON --> ReactRenderer["React Block Renderer"]
    CanonicalJSON --> PropertyInspector["Visual Properties Inspector"]
    CanonicalJSON --> DnDLayer["Drag-and-Drop Canvas (@dnd-kit)"]
    
    PropertyInspector --> StateStore["Zustand Editor Store"]
    DnDLayer --> StateStore
    TargetedAI["Targeted AI Element Modification"] --> StateStore
    
    StateStore --> HistoryStack["Version History & Undo/Redo"]
    StateStore --> CanonicalJSON
    
    CanonicalJSON --> ExportEngine["Unified Export Engine"]
    ExportEngine --> ExportJSON["JSON Layout Schema"]
    ExportEngine --> ExportHTML["Standalone HTML"]
    ExportEngine --> ExportReact["React / Tailwind TSX"]
```

---

## 2. Core Subsystems

### A. AI Generation Pipeline & Validation
1. **Design direction (`src/lib/design-directions.ts`)**: one of 15 directions (editorial, luxury, Swiss, brutalist, minimal, architectural, organic, geometric, product, immersive, asymmetric, monochrome, expressive, technical, calm and clinical). The user picks one, or it is sampled with a seeded random choice weighted by how well it fits the prompt, so repeated runs differ.
2. **Prompt (`src/lib/generation-prompt.ts`)**: asks the model for a short brief, then a theme with type and shape tokens, then pages made mostly of `composition` sections (trees of primitive nodes) rather than fixed library blocks. Library widgets are kept only for real data behaviour (sidebar, stats, chart, table, kanban, product grid, FAQ, pricing).
3. **Model call**: the browser key (Settings) calls `gemini-3.6-flash` directly; without one, `/api/generate` on Netlify holds the key server-side and starts with `gemini-3.5-flash-lite` because Netlify ends responses at about 30 s. The fallback chain moves to the next model on busy, rate-limit, timeout, empty or invalid-JSON answers, within an overall 28 s deadline. Without any key, the offline rule-based synthesizer is used and the UI says so.
4. **Validation & Repair (`src/lib/schema-validator.ts`, `src/lib/composition/validate.ts`)**:
   - Checks for valid JSON syntax.
   - Ensures `pages` or `blocks` arrays are populated.
   - Replaces unknown block types or variants with standard defaults.
   - Ensures required props (e.g., `headline`, `title`, `ctaText`) exist so rendering never crashes.
   - Composition trees: known node kinds only, unique ids, at most 400 nodes and depth 10, safe URLs and colour values, unknown icons dropped.
5. **Rule-based lint (`src/lib/design-lint.ts`)**: deterministic code, not an AI review. It replaces banned fonts, pure white or black pages and neon accents, enforces text contrast (7:1 and 4.5:1), caps radii, removes emoji, spaced em dashes and invented testimonials, logos or statistics the prompt did not supply, and reports generic structure and filler copy as warnings. The AI panel shows its report as "code, not AI".

### Composition model (`src/lib/composition/`, `src/blocks/composition/`)
- Node kinds: stack, grid, layers, text, image, button, icon, shape, divider, input. Styles use theme tokens (`bg2`, `text1`, `accent`) or safe literals.
- `css.ts` compiles each section to scoped CSS (`pf-{blockId}__{nodeId}`), with tablet (1023 px) and mobile (639 px) container queries from per-node overrides plus automatic rules (grids collapse, rows stack, large type scales down).
- `tree.ts` holds the editing operations (update, move, duplicate, wrap, unwrap, convert, insert, delete) used by the inspector, the keyboard and AI node edits.
- Icons are Phosphor (MIT): 1,512 names, path definitions loaded lazily. The app's own interface icons are a generated regular-weight subset (`src/lib/ui-icons.tsx`, `scripts/gen-ui-icons.mjs`).

### B. State Management (`src/store/`)
- **`configStore.ts`**: Owns the canonical `SiteConfig` object, current active page, and undo/redo stacks.
- **`editorStore.ts`**: Manages editor UI state:
  - `selectedBlockId`: The currently highlighted block.
  - `viewport`: `'desktop' | 'tablet' | 'mobile'`.
  - `previewMode`: Boolean flag to hide toolbars and display pure output.
  - `activeSidebarTab`: `'blocks' | 'layers' | 'design' | 'agent'`.
- **`projectsStore.ts`**: Persists multiple prototypes in `localStorage` with metadata, creation timestamps, and thumbnail previews.

### C. Component Registry & Rendering Engine (`src/blocks/`)
- **Block Dictionary**: 19 semantic block primitives defined in `src/blocks/registry.tsx`.
- **`BlockWrapper.tsx`**: Wraps each block with selection boundaries, hover highlights, quick-action floating toolbars (Delete, Duplicate, Move Up, Move Down, AI Regenerate), and `@dnd-kit` sortable hooks.

### D. Export Subsystem (`src/lib/`)
- **JSON**: Formatted layout schema for re-importing into ProtoForge.
- **HTML**: Self-contained HTML bundle with Tailwind CSS and Google Fonts embedded for instant sharing.
- **React TSX**: React components with Tailwind classes; composition sections export as scoped CSS plus JSX, icons import from `@phosphor-icons/react`.
