# ProtoForge: Test Plan

---

## 1. Objectives
* Validate that natural language prompts produce valid, renderable `SiteConfig` objects.
* Verify that corrupt or malformed AI outputs are automatically repaired by the schema validator.
* Ensure visual editing, inline text editing, property updates, and drag-and-drop actions update state cleanly.
* Confirm that undo/redo and version history maintain state integrity without memory leaks.
* Verify multi-format export (JSON, HTML, and React TSX) produces syntactically correct code.
* Ensure responsive preview properly constrains canvas widths across desktop (100%), tablet (768px), and mobile (375px).

---

## 2. Test Scope & Levels
* **Unit Tests (Vitest)**:
  - Layout schema validation and repair algorithms (`schema-validator.test.ts`).
  - HTML export generation and attribute escaping (`export-html.test.ts`).
  - React TSX code generation (`export-react.test.ts`).
  - Deployment security and token protection (`deploy-security.test.ts`).
* **Integration Tests**:
  - Zustand store state updates, undo stack push/pop, and block CRUD operations.
* **Manual & Accessibility Audits**:
  - Screen reader testing (NVDA/VoiceOver semantics).
  - Tab order and keyboard trap verification.
  - Viewport scaling and flex/grid responsiveness.

---

## 3. Environment & Tooling
* **Test Runner**: Vitest `4.0.18`
* **DOM Environment**: Node / Happy-DOM
* **Coverage Target**: > 85% on core library transformers (`src/lib/`)
