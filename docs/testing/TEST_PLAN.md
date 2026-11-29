# ProtoForge: Verification, Test Plan & Requirements Traceability Matrix

---

## 1. University Project Requirements Traceability Matrix

The table below maps each of the 10 University Specification Requirements to its architectural implementation in ProtoForge, verification method, and current verification status:

| Req # | University Specification Requirement | Architectural Implementation | Primary Source Files | Test Case ID / Verification | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **REQ-01** | Structured output format (JSON layout schema mapped to components) | Strict TypeScript schema defining pages, blocks, theme tokens, and metadata | `src/blocks/types.ts`, `src/blocks/registry.tsx` | Schema Unit Test (`schema-validator.test.ts`) | **VERIFIED** |
| **REQ-02** | Structured AI prompts to generate valid layouts | System prompt instructing LLMs to output valid JSON layouts conforming to block metadata | `src/lib/generation-prompt.ts`, `src/lib/generate-site.ts` | Integration Prompt Test (TC-03) | **VERIFIED** |
| **REQ-03** | Validate AI-generated output | Schema validator with automated repair (fixes missing blocks, unknown types, invalid hex) | `src/lib/schema-validator.ts` | `schema-validator.test.ts` (TC-01, TC-02) | **VERIFIED** |
| **REQ-04** | Render layouts in React with actual components & theme | Dynamic React rendering pipeline mapping JSON blocks to 17 modular React components | `src/editor/Canvas.tsx`, `src/blocks/BlockWrapper.tsx` | Visual Canvas Test (TC-04, TC-05) | **VERIFIED** |
| **REQ-05** | Support visual editing | Canvas selection, bounding box highlighting, device viewport switching, and preview toggle | `src/editor/Canvas.tsx`, `src/editor/CanvasToolbar.tsx` | Interactive Canvas Audit (TC-10) | **VERIFIED** |
| **REQ-06** | Drag-and-drop, text editing, property editing | DND-Kit layer reordering, inline property inspector, and color/typography pickers | `src/editor/LayersPanel.tsx`, `src/editor/PropertiesPanel.tsx` | DND & Inspector Audit (TC-05) | **VERIFIED** |
| **REQ-07** | Regenerate parts of prototype | Targeted AI agent panel with block-specific rewriting, variant switching, and copy generation | `src/editor/AgentPanel.tsx`, `src/blocks/BlockWrapper.tsx` | Targeted Element Test (TC-04) | **VERIFIED** |
| **REQ-08** | Export prototype as code or design format | 3-way export modal: Production React TSX (Tailwind), standalone HTML5/CSS, and raw JSON | `src/editor/ExportModal.tsx`, `src/lib/export-react.ts`, `src/lib/export-html.ts` | `export-react.test.ts`, `export-html.test.ts` (TC-08, TC-09) | **VERIFIED** |
| **REQ-09** | Maintain version history | Zustand state store with unbounded undo/redo stack, named snapshots, and rollback drawer | `src/store/configStore.ts`, `src/editor/VersionHistory.tsx` | History Drawer Test (TC-06, TC-07) | **VERIFIED** |
| **REQ-10** | Usability evaluation protocol (quality & time saved) | Controlled between-subjects benchmark protocol, standardized tasks, and SUS survey framework | `docs/testing/USABILITY_EVALUATION.md` | Benchmark Protocol & Metric Rubric | **VERIFIED** |

---

## 2. Test Scope & Automated Test Suite

### Automated Unit & Regression Tests (Vitest)
Command: `npm test`
* **`tests/schema-validator.test.ts`** (4 tests):
  - Validates correct configuration returns `valid: true`.
  - Confirms missing `blocks` arrays are automatically repaired.
  - Verifies unknown block types are gracefully sanitized to default content blocks.
  - Verifies missing or invalid hex theme colors fall back to default theme tokens.
* **`tests/export-react.test.ts`** (1 test):
  - Validates output contains valid React component structure, imports, and Tailwind classes.
* **`tests/export-html.test.ts`** (3 tests):
  - Validates HTML output includes SEO metadata, escaped strings, and analytics snippets.
  - Verifies zero script injection vulnerabilities.
* **`tests/deploy-security.test.ts`** (5 tests):
  - Verifies API tokens and secret keys are never leaked into client bundles or generated code.

---

## 3. Manual Functional Verification Workflow

Every phase of the core user workflow was executed and verified:
1. **Project Initiation**: Create project from Dashboard → named project opens in workspace.
2. **Prompt Generation**: Natural language prompt entered → progress overlay triggers → valid layout renders.
3. **Element Selection**: Clicking canvas element renders an Indigo selection outline, bounding box tags, and activates the right-sidebar inspector.
4. **Property Customization**: Modifying text, links, or colors updates the canvas block immediately.
5. **Layer Reordering**: Dragging blocks in the Layers panel updates the DOM sequence in real time.
6. **Targeted AI Refinement**: Using the Agent panel or block Sparkles button updates only the targeted element without mutating adjacent blocks.
7. **Reversibility**: `Ctrl+Z` (Undo) and `Ctrl+Y` (Redo) reverse and restore modifications faithfully.
8. **Version History**: Checkpoints are created automatically on edits; restoring a prior checkpoint resets canvas state.
9. **Multi-Viewport Scaling**: Toggling Desktop (100%), Tablet (768px), and Mobile (375px) renders correct device aspect ratios without horizontal page overflow.
10. **Code Export**: Export modal generates valid TSX, standalone HTML, and formatted JSON layout schema with one-click copy and download triggers.
