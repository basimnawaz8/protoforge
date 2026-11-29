# ProtoForge: Design System Specification

A cohesive design system for the ProtoForge AI prototype editor, designed following Google Stitch best practices for desktop-first modern SaaS interfaces.

---

## 1. Design Principles
* **Workplace Neutrality**: The chrome (toolbars, sidebars, inspectors) stays neutral and quiet so user content takes center stage.
* **Direct Affordance**: Interactive controls look clearly interactive with visible hover, active, and focus rings.
* **Restrained Accent**: An accessible Indigo/Violet primary accent (`#4f46e5` / `#6366f1`) is used strictly for primary CTAs, active selection bounds, and focused state borders.
* **Accessible Hierarchy**: Typographic contrast adheres to WCAG 2.2 AA (minimum 4.5:1 for body copy, 3:1 for large display headers).

---

## 2. Google Stitch Integration & Generated Artifacts

ProtoForge's visual architecture was redesigned and synthesized directly using Google Stitch MCP:
* **Stitch Project ID:** `projects/10429615264214033972` ("ProtoForge UI Prototype")
* **Stitch Screen ID:** `5d2af5753156443ba89f34247ed11458` ("ProtoForge Workspace")
* **Stitch Generated Design System:** `assets/dcec16df87f4471e87e3be6e567357d0`
* **Local Reference Artifact:** [`docs/design/stitch-prototype.html`](file:///D:/HCI/docs/design/stitch-prototype.html) (52 KB standalone high-fidelity interactive prototype)

### Stitch Token Mapping to ProtoForge Codebase:
| Stitch Token | Value | ProtoForge Tailwind Mapping | Purpose |
| :--- | :--- | :--- | :--- |
| `primary` | `#6366f1` | `text-indigo-500`, `bg-indigo-600` | Primary action buttons, selection boundary |
| `primary-container` | `#8083ff` | `bg-indigo-500/20`, `border-indigo-500/40` | Focused element chips, active tool pills |
| `surface` | `#0f131c` | `bg-bg-0`, `bg-bg-1` | Root editor backdrop and panel surfaces |
| `surface-container-high`| `#262a33` | `bg-bg-2`, `bg-bg-3` | Card backgrounds, hover states |
| `outline` | `#908fa0` | `border-border-default` | Panel dividers and component framing |
| `labelFont` | `JetBrains Mono` | `font-mono` | Code tags, dimensions, token labels |

---

## 3. Color Palette & Tokens

### Canvas & Surfaces
| Token Name | Hex Code | Purpose |
| :--- | :--- | :--- |
| `--color-canvas-bg` | `#0b0f17` | Neutral editor backdrop outside the canvas |
| `--color-canvas-sheet` | `#ffffff` | The active prototype rendering sheet |
| `--color-surface-panel` | `#111827` | Left and right sidebar panel surfaces |
| `--color-surface-hover` | `#1e293b` | Hovered list items, buttons, and inputs |
| `--color-surface-active` | `#243248` | Active/pressed tool states |

### Brand & Accents
| Token Name | Hex Code | Purpose |
| :--- | :--- | :--- |
| `--color-accent` | `#6366f1` (Indigo-500) | Primary CTA buttons, active tab indicators |
| `--color-accent-hover` | `#4f46e5` (Indigo-600) | Primary button hover state |
| `--color-accent-subtle` | `rgba(99, 102, 241, 0.15)` | Active block selection tint, badge backgrounds |
| `--color-accent-ring` | `rgba(99, 102, 241, 0.35)` | Focus outline ring |

### Typography & Neutrals
| Token Name | Hex Code | Purpose |
| :--- | :--- | :--- |
| `--color-text-primary` | `#f8fafc` | Headings, titles, high-contrast labels |
| `--color-text-secondary` | `#94a3b8` | Body descriptions, form field labels |
| `--color-text-muted` | `#64748b` | Placeholders, inactive icons, timestamps |
| `--color-border-default` | `#1e293b` | Dividers, panel borders, card outlines |
| `--color-border-hover` | `#334155` | Border highlight on hover |

---

## 4. Typography Hierarchy

| Style | Font Family | Size | Weight | Line Height |
| :--- | :--- | :--- | :--- | :--- |
| **Display H1** | Inter / System | 24px (1.7rem) | Bold (700) | 1.2 |
| **Section H2** | Inter / System | 18px (1.3rem) | SemiBold (600) | 1.3 |
| **Panel Header** | Inter / System | 13px (0.92rem) | SemiBold (600) | 1.4 |
| **Body Default** | Inter / System | 13px (0.92rem) | Regular (400) | 1.5 |
| **Label / Caption** | Inter / System | 11px (0.78rem) | Medium (500) | 1.4 |
| **Code / Monospace** | JetBrains Mono / Monospace | 11px (0.80rem) | Medium (500) | 1.5 |

---

## 5. Spacing Grid & Radius
* **Base Unit**: 4px grid (4, 8, 12, 16, 20, 24, 32, 48px).
* **Radius Default**: `6px` for small controls, tags, and input fields.
* **Radius Medium**: `8px` for buttons, cards, and modal dialogs.
* **Radius Large**: `12px` for canvas container cards and sheets.

---

## 6. Component Specifications

### A. Selection Boundary
* When a component is selected on canvas:
  - Outline: `2px solid #6366f1`
  - Floating action pill (top right): Background `#1e293b`, border `1px solid #334155`, text `#f8fafc`, containing: Move Up, Move Down, Duplicate, Delete, Sparkles (AI Refine).

### B. Device Viewport Wrapper
* Centered on neutral canvas with subtle drop-shadow: `box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5)`.
* Dimensions:
  - Desktop: 100% width (max-w-[1280px])
  - Tablet: 768px width
  - Mobile: 375px width (iPhone standard) with rounded phone bezel simulation.
