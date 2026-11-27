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
1. **Prompt Sanitization**: User prompt is combined with structural constraints, component metadata, and domain themes.
2. **Model Call / Template Fallback**: Calls Gemini 2.5/3 or activates curated domain fallback templates if offline/unauthenticated.
3. **Validation & Repair (`src/lib/schema-validator.ts`)**:
   - Checks for valid JSON syntax.
   - Ensures `pages` or `blocks` arrays are populated.
   - Replaces unknown block types or variants with standard defaults.
   - Ensures required props (e.g., `headline`, `title`, `ctaText`) exist so rendering never crashes.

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
- **React TSX**: Clean React components importing icons from Lucide, styled with Tailwind CSS utility classes.
