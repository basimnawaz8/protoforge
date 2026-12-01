# ProtoForge: AI Prompt-to-UI Prototype Generator with Editable Output

> **University Project 20:** Prompt-to-UI prototype generator with editable output, structured JSON schema, visual drag-and-drop editing, targeted element regeneration, version history, and multi-format export.

[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](LICENSE)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-indigo.svg)](https://tailwindcss.com/)
[![Vitest Passing](https://img.shields.io/badge/Tests-13%20Passed-success.svg)](https://vitest.dev/)

---

## 1. Overview & Vision

ProtoForge is an academic and developer-focused prototype workbench designed to eliminate the friction between natural-language app ideation and working, editable software. 

Unlike monolithic code generators that produce fragile, unmergeable files, ProtoForge operates on a **canonical, typed JSON layout schema** mapped to a curated library of modular React components. This provides a deterministic bridge between AI generative models and visual human editing:
1. **Prompt to Prototype**: Describe any website, application, or landing page; ProtoForge synthesizes a structured, multi-section prototype.
2. **Deterministic Schema Validation**: Every AI output is verified through a schema validator to guarantee valid layouts without runtime crashes.
3. **Real-Time Visual Editing**: Select components, edit copy inline, adjust properties (headlines, buttons, variants, themes), and reorder sections with fluid drag-and-drop.
4. **Targeted AI Refinement**: Select any section on the canvas to refine only that component's content or style without wiping out the rest of your prototype.
5. **Multi-Format Code Export**: Export production-ready React TSX components with Tailwind CSS, standalone self-contained HTML files, or raw JSON schemas.
6. **Checkpoint Version History**: Full undo/redo tracking and timestamped version checkpoints for instant rollback.

---

## 2. University Project 20 Compliance

| Requirement | Implementation in ProtoForge |
| :--- | :--- |
| **1. Structured Output Format** | Typed `SiteConfig` & `BlockConfig` JSON schema with formal block dictionary mapping. |
| **2. Structured AI Prompts** | Enriched system prompting in `generation-prompt.ts` with layout constraints and theme rules. |
| **3. Validate AI-Generated Output** | Multi-stage runtime validator `src/lib/schema-validator.ts` with automatic fallback repair. |
| **4. React Rendering & Theming** | React 19 renderer for composition trees and library blocks, theme tokens for colour, type and shape, a 900-palette library, Google Fonts search, and Phosphor icons. |
| **5. Visual Editing** | Element-level inspector (text, image, icon, layout, spacing, colour, border, effects, hover and focus states, tablet and mobile overrides), inline text editing, structure tree. |
| **6. Drag-and-Drop & Resizing** | Fluid drag-and-drop sorting via `@dnd-kit/sortable` and device container scaling. |
| **7. Targeted Element Regeneration** | AI edits scoped to one element, one section, the theme, or the whole page, applied to the structured data and undoable. |
| **8. Multi-Format Export** | Unified Export Modal supporting React/Tailwind TSX, standalone HTML, and JSON. |
| **9. Version History** | Interactive checkpoint drawer in `src/editor/VersionHistory.tsx` with rollback support. |
| **10. Evaluation & Research** | Comprehensive academic documentation (`docs/research/`, `docs/design/`, `docs/testing/`). |

---

## 3. Quick Start

### Prerequisites
- Node.js `^20.9.0` or higher (`v26.13.0` verified)
- npm or pnpm

### Installation
```bash
# Clone the repository
git clone https://github.com/basimnawaz8/protoforge.git
cd protoforge

# Install dependencies
npm install

# Start development server
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 4. Key Workflows

### A. Creating a Prototype
1. On the Dashboard, click **Forge Prototype**.
2. Type your application concept in natural language (e.g. *"Modern analytics platform for SaaS teams showing metric cards, pricing tiers, and testimonials"*).
3. Select an aesthetic theme preset (Indigo SaaS, Minimal Slate, or Warm Creative).
4. View the synthesized prototype immediately rendered on the canvas.

### B. Targeted Element Regeneration
1. Click any block or component on the canvas. An Indigo bounding box highlights your selection.
2. Open the **AI Assistant** tab.
3. Click a quick action pill (*"Rewrite Copy"*, *"Next Variant"*, *"Punchy CTA"*) or type custom instructions targeting that specific block.
4. The AI updates only the selected component's properties and layout variant.

### C. Exporting Code
Click **Export** in the canvas top toolbar to launch the Unified Export Modal:
* **React / Tailwind TSX**: Drops directly into any Next.js, Vite, or React application.
* **Standalone HTML**: Zero-dependency HTML bundle with Tailwind CSS and web fonts embedded.
* **JSON Layout**: Back up or share your structured prototype configuration.

---

## 5. Architectural Blueprint

```text
src/
├── blocks/            # 19 semantic component primitives & registry
│   ├── hero/          # Hero block (centered, split, gradient, minimal)
│   ├── features/      # Feature grid, list, alternating
│   ├── pricing/       # Pricing tables with tier toggles
│   ├── navbar/        # Navigation bar with brand and CTAs
│   ├── footer/        # Multi-column and minimal footers
│   └── BlockWrapper   # Selection highlight, drag handle, action toolbar
├── editor/            # Editor workspace
│   ├── Canvas.tsx     # Responsive canvas viewports (desktop, tablet, mobile)
│   ├── AgentPanel.tsx # Targeted AI element refinement & global chat
│   ├── ExportModal.tsx# Unified multi-format export dialog
│   └── VersionHistory # Checkpoint rollback drawer
├── lib/               # Core transformers & validators
│   ├── schema-validator.ts # Auto-repairing layout validator
│   ├── export-react.ts     # React TSX component generator
│   └── export-html.ts      # Standalone HTML bundle generator
└── store/             # Zustand state management
    ├── configStore.ts # Canonical SiteConfig & undo/redo stack
    └── editorStore.ts # UI selection, viewport, and modal state
```

---

## 6. Testing & Quality Assurance

ProtoForge includes automated Vitest unit tests covering schema validation, HTML export, React TSX export, and security:

```bash
# Run all automated tests
npm run test

# Run build compilation check
npm run build
```

---

## 7. Documentation Directory (`docs/`)

Explore the comprehensive academic deliverables:
* **Research**:
  * [`docs/research/INTERVIEW_GUIDE.md`](docs/research/INTERVIEW_GUIDE.md) — Qualitative interview protocol
  * [`docs/research/OBSERVATION_GUIDE.md`](docs/research/OBSERVATION_GUIDE.md) — Usability observation matrix
  * [`docs/research/EMPATHY_MAP_TEMPLATE.md`](docs/research/EMPATHY_MAP_TEMPLATE.md) — User empathy quadrants
  * [`docs/research/PERSONAS.md`](docs/research/PERSONAS.md) — Maya, Alex, and David personas
  * [`docs/research/JOURNEY_MAPS.md`](docs/research/JOURNEY_MAPS.md) — As-Is vs. To-Be journey maps
  * [`docs/research/HTA_TASK_ANALYSIS.md`](docs/research/HTA_TASK_ANALYSIS.md) — Hierarchical Task Analysis
* **Design & Architecture**:
  * [`docs/design/DESIGN_SYSTEM.md`](docs/design/DESIGN_SYSTEM.md) — Google Stitch design specification & tokens
  * [`docs/design/USER_FLOWS.md`](docs/design/USER_FLOWS.md) — Core user flows & Mermaid diagrams
  * [`docs/design/DIALOG_DESIGN_STN.md`](docs/design/DIALOG_DESIGN_STN.md) — State Transition Networks
  * [`docs/design/WIREFRAMES.md`](docs/design/WIREFRAMES.md) — 15 detailed screen wireframes
  * [`docs/design/ACCESSIBILITY_WCAG.md`](docs/design/ACCESSIBILITY_WCAG.md) — WCAG 2.2 AA audit checklist
* **Testing & Manuals**:
  * [`docs/testing/TEST_PLAN.md`](docs/testing/TEST_PLAN.md) — Test strategy and coverage goals
  * [`docs/testing/TEST_CASES.md`](docs/testing/TEST_CASES.md) — Test execution matrix (11 test cases)
  * [`docs/testing/USABILITY_EVALUATION.md`](docs/testing/USABILITY_EVALUATION.md) — SUS evaluation methodology
  * [`docs/USER_MANUAL.md`](docs/USER_MANUAL.md) — Operator and quick-start manual
  * [`docs/FINAL_REPORT_TEMPLATE.md`](docs/FINAL_REPORT_TEMPLATE.md) — Academic capstone report template

---

## 8. License & Attribution

* **ProtoForge** is licensed under the [MIT License](LICENSE).
* Portions copyright (c) 2026 Federico De Ponte ([OpenPage](https://github.com/buildingopen/openpage)).
* Maintained by Basim Nawaz for University Project 20.
