# ProtoForge Repository Audit: OpenPage Transformation

**Date:** 2026-11-28  
**Project:** ProtoForge (University Project 20: Prompt-to-UI Prototype Generator with Editable Output)  
**Original Base:** [buildingopen/openpage](https://github.com/buildingopen/openpage)

---

## 1. Executive Summary

An in-depth technical audit of the OpenPage codebase was performed to evaluate its architecture, feature maturity, and alignment with the University Project 20 specifications. 

OpenPage is an open-source website builder built with React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, Immer, and `@dnd-kit`. It provides a solid foundation for block-based website composition and visual editing. However, transforming it into ProtoForge requires addressing key architectural and UX gaps:
1. Enforcing strict schema validation (Zod) for AI inputs and outputs.
2. Introducing targeted element/block regeneration (modifying single components via AI without regenerating entire pages).
3. Redesigning the visual interface to a modern, accessible SaaS desktop editor with an indigo-accented palette.
4. Implementing multi-format export (JSON layout, standalone HTML, and React/TSX component code).
5. Establishing comprehensive academic research, design, and testing documentation.

---

## 2. Technical Stack Assessment

| Technology | Version | Purpose in OpenPage | ProtoForge Decision |
| :--- | :--- | :--- | :--- |
| **React** | `^19.2.0` | UI Rendering Engine | **KEEP**: State-of-the-art UI framework with concurrent features. |
| **TypeScript** | `~5.9.3` | Static Typing | **KEEP**: Comprehensive type definitions across blocks and stores. |
| **Vite** | `^7.3.1` | Build & Dev Server | **KEEP**: Sub-second HMR and fast bundle compilation. |
| **Tailwind CSS** | `^4.2.1` | Styling & Design Tokens | **IMPROVE**: Upgrade color variables from dark-only neon green to a refined SaaS palette (indigo accent, accessible neutral slate). |
| **Zustand & Immer** | `^5.0.11` / `^11.1.4` | State Management & History | **KEEP & IMPROVE**: Fast immutable state manipulation; expand undo/redo into named version checkpoints. |
| **@dnd-kit** | `^6.3.1` | Drag-and-drop reordering | **KEEP**: Accessible, flexible drag-and-drop primitives. |
| **Lucide React** | `^0.575.0` | Iconography | **KEEP**: Comprehensive, uniform icon set. |
| **Vitest** | `^4.0.18` | Unit & Integration Testing | **KEEP & EXPAND**: Fast testing framework with happy-dom support. |

---

## 3. Feature Classification Matrix

### KEEP
- **19 Pre-built Block Components**: High quality implementations for `navbar`, `hero`, `features`, `pricing`, `testimonials`, `faq`, `cta`, `footer`, `stats`, `gallery`, `content`, etc.
- **Drag-and-Drop Canvas Reordering**: Fluid vertical sortable integration powered by `@dnd-kit/sortable`.
- **Property Inspector Engine**: Dynamic form generation for block properties (`PropertiesPanel.tsx`).
- **Undo/Redo Core**: Action history management in `editorStore.ts` and `configStore.ts`.
- **Responsive Viewport Controls**: Canvas switching between Desktop (100%), Tablet (768px), and Mobile (375px).

### IMPROVE
- **AI Prompt-to-UI Generation**:
  - *Current*: Fallback templates and unvalidated raw JSON parsing.
  - *Improvement*: Robust Zod schema validation, error recovery, and targeted block regeneration.
- **Targeted Element Regeneration**:
  - *Current*: Chat panel only supports full site generation or basic regex string replacements.
  - *Improvement*: Context-aware targeted editing where selecting a block allows prompt-based modification of that specific block's props or layout variant.
- **Visual Identity & Theme**:
  - *Current*: Dark hacker/matrix aesthetic with green `#22c55e` accents.
  - *Improvement*: Professional SaaS editor palette with clean white workspace canvas, neutral slate chrome, and refined indigo `#6366f1` accent.
- **Export System**:
  - *Current*: Standalone HTML and JSON drawer export.
  - *Improvement*: Unified Export Modal with JSON Schema, Clean HTML, and Modular React TSX export.

### REMOVE
- **Vercel / Third-party Deploy Stubs**: Remove mock deployment stubs that clutter the core prototyping workflow.
- **Hardcoded Matrix Green Colors**: Replace hardcoded green Tailwind classes with semantic design tokens.

### ADD
- **Zod Schema Validator**: Runtime validation of AI outputs with repair and recovery for malformed blocks.
- **Modular React/TSX Export Engine**: Direct download of React components styled with Tailwind CSS.
- **Design System Documentation**: Comprehensive academic HCI deliverables (`docs/research/`, `docs/design/`, `docs/testing/`).
- **Targeted AI Refinement Workflow**: Dedicated action buttons on selected blocks to regenerate content, rewrite copy, or alter layouts.

---

## 4. Conclusion & Next Steps
The codebase provides an excellent core that can be transformed into ProtoForge without breaking working abstractions. Proceeding to create the gap analysis, architectural blueprint, and implementation plan.
