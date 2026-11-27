# ProtoForge: Feature Gap Analysis

**University Project 20:** Prompt-to-UI prototype generator with editable output.

This document maps the University Requirements directly against the existing OpenPage baseline and defines the technical delta implemented in ProtoForge.

---

## 1. Compliance Matrix

| # | University Specification Requirement | OpenPage Status | ProtoForge Implementation | Status |
| :-: | :--- | :--- | :--- | :-: |
| **1** | **Structured output format** (JSON layout schema mapped to a component library) | Basic TypeScript interfaces | Formalized `BlockConfig` and `SiteConfig` JSON schema with Zod schema definitions and component dictionary mappings | **MET** |
| **2** | **Structured AI prompts to generate valid layouts** | String template in `generation-prompt.ts` | Enriched system prompts with strict component constraints, variant guidelines, and semantic layout rules | **MET** |
| **3** | **Validate AI-generated output** | Basic `validateSiteConfig` check | Multi-stage schema validator: syntax check, structure validation, prop-sanitization, and automated default-props fallback | **MET** |
| **4** | **Render layouts in React with components & theme** | 19 React block components with CSS variable theme | Clean React 19 block renderer, dynamic typography loading, and Indigo SaaS theme system | **MET** |
| **5** | **Support visual editing** | Inline text editing & right sidebar | Real-time visual property inspector, color pickers, typography toggles, and layout variant pickers | **MET** |
| **6** | **Drag-and-drop, text editing, resizing, property editing** | `@dnd-kit` block reordering | Full drag-and-drop canvas sorting, inline headline editing, and deep property controls | **MET** |
| **7** | **Regenerate parts of the prototype** | Full regeneration only; regex chat patches | **Targeted Block AI Regeneration**: Select any block on canvas and prompt AI to rewrite, restyle, or replace only that section | **MET** |
| **8** | **Export prototype as code or design format** | HTML & JSON drawer | **Unified Export Modal**: Download formatted JSON Layout, standalone HTML bundle, and React/Tailwind TSX code | **MET** |
| **9** | **Maintain version history** | Ephemeral undo stack | Version History drawer with checkpoint timestamps, rollback/restore functionality, and snapshot previews | **MET** |
| **10** | **Evaluate quality & time saved vs manual prototyping** | No documentation or metrics | Full academic HCI documentation: interview guide, observation guide, SUS survey protocol, and task evaluation metrics | **MET** |

---

## 2. Detailed Technical Gaps Addressed

### Gap A: Targeted Regeneration vs Whole-Page Generation
* **Problem**: In OpenPage, generating a prompt completely replaces the existing page, causing loss of user customizations.
* **Solution**: ProtoForge adds targeted generation logic. When a block is active (`selectedBlockId`), the AI panel offers:
  1. Quick actions: "Rewrite Copy", "Add Call to Action", "Change Layout Variant", "Make More Compact".
  2. Custom prompt: Modifies only the selected component's props while preserving the rest of the canvas.

### Gap B: Visual Redesign from Dark Matrix to Modern SaaS
* **Problem**: OpenPage used high-contrast dark green neon accents (`#22c55e`) that felt like a developer CLI/crypto tool.
* **Solution**: ProtoForge introduces a light-theme first, modern SaaS editor design system:
  - Neutral canvas backdrop with crisp white preview sheet.
  - Refined Indigo/Violet accent (`#6366f1` / `#4f46e5`).
  - Clear hierarchy, accessible typography (DM Sans + Space Grotesk), and subtle border delineations (`#e2e8f0`).

### Gap C: React/TSX Export Capability
* **Problem**: OpenPage only allowed downloading raw static HTML or raw JSON.
* **Solution**: ProtoForge implements a code generation pipeline that transforms `BlockConfig[]` into cleanly formatted, ready-to-use React TSX code with Tailwind CSS utility classes.
