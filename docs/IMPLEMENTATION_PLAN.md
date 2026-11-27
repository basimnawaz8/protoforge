# ProtoForge: Implementation Plan

---

## Phase 1: Foundation & Brand Redesign (Current Phase)
1. **Brand Identity**:
   - Update project naming and metadata to **ProtoForge**.
   - Create new modern geometric ProtoForge SVG logo.
   - Refactor Tailwind v4 color variables from dark neon green to modern SaaS Indigo (`#6366f1` / `#4f46e5`) with slate neutrals.
2. **Top Navigation & App Shell**:
   - Redesign `TopNav.tsx` with ProtoForge brand, active project switcher, and device indicators.
   - Ensure clean navigation between Dashboard (`/`), Editor (`/editor`), and Settings (`/settings`).

## Phase 2: Editor Redesign & Targeted AI Editing
1. **Canvas & Toolbar**:
   - Redesign `CanvasToolbar.tsx` with modern pill buttons, save status, and responsive viewport toggles.
   - Redesign `CanvasEmpty.tsx` with prompt-first creation interface.
2. **Targeted AI Regeneration (`AgentPanel.tsx`)**:
   - Add element-aware AI modification modes.
   - When a block is selected on the canvas, provide quick actions (Regenerate, Rewrite Copy, Switch Variant, Change Styling) and custom targeted prompting.
3. **Property Inspector & Layers**:
   - Modernize `PropertiesPanel.tsx` and `LayersPanel.tsx` with clear typography, input steppers, and accessible labels.

## Phase 3: Export & Validation Enhancement
1. **Schema Validator**:
   - Implement `src/lib/schema-validator.ts` with error recovery and fallback guarantees.
2. **Multi-Format Export**:
   - Create `src/lib/export-react.ts` to export prototypes as clean React TSX component trees.
   - Redesign Export Modal supporting JSON, HTML, and React TSX.

## Phase 4: University Documentation Deliverables
1. **Research Artifacts**:
   - `docs/research/INTERVIEW_GUIDE.md`
   - `docs/research/OBSERVATION_GUIDE.md`
   - `docs/research/EMPATHY_MAP_TEMPLATE.md`
   - `docs/research/PERSONAS.md`
   - `docs/research/JOURNEY_MAPS.md`
   - `docs/research/HTA_TASK_ANALYSIS.md`
2. **Design Specifications**:
   - `docs/design/DESIGN_SYSTEM.md`
   - `docs/design/USER_FLOWS.md`
   - `docs/design/DIALOG_DESIGN_STN.md`
   - `docs/design/WIREFRAMES.md`
   - `docs/design/ACCESSIBILITY_WCAG.md`
3. **Testing & Usability**:
   - `docs/testing/TEST_PLAN.md`
   - `docs/testing/TEST_CASES.md`
   - `docs/testing/USABILITY_EVALUATION.md`
   - `docs/USER_MANUAL.md`
   - `docs/FINAL_REPORT_TEMPLATE.md`

## Phase 5: Testing, Build & GitHub Synchronization
1. Run automated test suites via `npm test`.
2. Verify production bundle creation with `npm run build`.
3. Commit and push the transformed codebase to `https://github.com/basimnawaz8/protoforge`.
