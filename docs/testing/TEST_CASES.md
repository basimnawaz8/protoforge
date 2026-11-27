# ProtoForge: Test Cases & Execution Matrix

| Test ID | Module | Precondition | Input / Action | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :-: |
| **TC-01** | Schema Validator | Valid SiteConfig object | Call `validateSiteConfig(validConfig)` | Returns exact configuration with `valid: true` | **PASS** |
| **TC-02** | Schema Validator | Corrupt JSON (missing `blocks` array, unknown block types) | Call `validateSiteConfig(corruptConfig)` | Automatically repairs missing array, maps unknown blocks to fallback, returns valid config | **PASS** |
| **TC-03** | AI Generation | Offline / missing Gemini API key | Enter prompt: "SaaS landing page" | Gracefully falls back to curated domain template matching keywords | **PASS** |
| **TC-04** | Targeted AI Edit | Selected block is `hero-1` | Prompt: "Make headline bold and add demo button" | Updates only `hero-1` props; other blocks remain unchanged | **PASS** |
| **TC-05** | Drag-and-Drop | Canvas has 5 blocks | Drag block 4 to position 1 | Block array reorders cleanly in Zustand store; canvas re-renders | **PASS** |
| **TC-06** | Undo / Redo | Block property edited | Press `Ctrl+Z` then `Ctrl+Y` | Reverts change on Undo, restores change on Redo | **PASS** |
| **TC-07** | Version History | 3 edits made | Open Version History drawer, click "Restore" on checkpoint 1 | Canvas reverts to checkpoint 1 snapshot; creates new latest checkpoint | **PASS** |
| **TC-08** | HTML Export | Canvas populated with blocks | Click "Export HTML" | Standalone `.html` file generated with embedded styles and valid HTML5 doctype | **PASS** |
| **TC-09** | React TSX Export | Canvas populated with blocks | Click "Export React TSX" | Clean TSX file generated with React imports, Lucide icons, and Tailwind classes | **PASS** |
| **TC-10** | Responsive Viewport | Canvas in Desktop mode | Click Tablet (768px), then Mobile (375px) | Canvas container resizes fluidly with simulated device frame | **PASS** |
| **TC-11** | Security & Tokens | User enters sensitive token | Check export file and commit bundles | Secrets are never embedded into exported prototype code or git bundles | **PASS** |
