# ProtoForge: Design System Specification

A cohesive design system for the ProtoForge AI prototype editor, designed following Google Stitch best practices for desktop-first modern SaaS interfaces.

---

## 1. Design Principles
* **Workplace Neutrality**: The chrome (toolbars, sidebars, inspectors) stays neutral and quiet so user content takes center stage.
* **Direct Affordance**: Interactive controls look clearly interactive with visible hover, active, and focus rings.
* **Restrained Accent**: An accessible Indigo/Violet primary accent (`#4f46e5` / `#6366f1`) is used strictly for primary CTAs, active selection bounds, and focused state borders.
* **Accessible Hierarchy**: Typographic contrast adheres to WCAG 2.2 AA (minimum 4.5:1 for body copy, 3:1 for large display headers).

---

## 2. Color Palette & Tokens

### Canvas & Surfaces
| Token Name | Hex Code | Purpose |
| :--- | :--- | :--- |
| `--color-canvas-bg` | `#f8fafc` (Slate-50) | Neutral editor backdrop outside the canvas |
| `--color-canvas-sheet` | `#ffffff` (White) | The active prototype rendering sheet |
| `--color-surface-panel` | `#ffffff` (White) | Left and right sidebar panel surfaces |
| `--color-surface-hover` | `#f1f5f9` (Slate-100) | Hovered list items, buttons, and inputs |
| `--color-surface-active` | `#e2e8f0` (Slate-200) | Active/pressed tool states |

### Brand & Accents
| Token Name | Hex Code | Purpose |
| :--- | :--- | :--- |
| `--color-accent` | `#4f46e5` (Indigo-600) | Primary CTA buttons, active tab indicators |
| `--color-accent-hover` | `#4338ca` (Indigo-700) | Primary button hover state |
| `--color-accent-subtle` | `#eef2ff` (Indigo-50) | Active block selection tint, badge backgrounds |
| `--color-accent-ring` | `rgba(79, 70, 229, 0.25)` | Focus outline ring |

### Typography & Neutrals
| Token Name | Hex Code | Purpose |
| :--- | :--- | :--- |
| `--color-text-primary` | `#0f172a` (Slate-900) | Headings, titles, high-contrast labels |
| `--color-text-secondary` | `#475569` (Slate-600) | Body descriptions, form field labels |
| `--color-text-muted` | `#94a3b8` (Slate-400) | Placeholders, inactive icons, timestamps |
| `--color-border-default` | `#e2e8f0` (Slate-200) | Dividers, panel borders, card outlines |
| `--color-border-hover` | `#cbd5e1` (Slate-300) | Border highlight on hover |

---

## 3. Typography Hierarchy

| Style | Font Family | Size | Weight | Line Height |
| :--- | :--- | :--- | :--- | :--- |
| **Display H1** | Space Grotesk / System | 24px (1.7rem) | Bold (700) | 1.2 |
| **Section H2** | Space Grotesk / System | 18px (1.3rem) | SemiBold (600) | 1.3 |
| **Panel Header** | DM Sans / System | 13px (0.92rem) | SemiBold (600) | 1.4 |
| **Body Default** | DM Sans / System | 13px (0.92rem) | Regular (400) | 1.5 |
| **Label / Caption** | DM Sans / System | 11px (0.78rem) | Medium (500) | 1.4 |
| **Code / Monospace** | JetBrains Mono / Monospace | 12px (0.85rem) | Regular (400) | 1.5 |

---

## 4. Spacing Grid & Radius
* **Base Unit**: 4px grid (4, 8, 12, 16, 20, 24, 32, 48px).
* **Radius Default**: `6px` for small controls, tags, and input fields.
* **Radius Medium**: `8px` for buttons, cards, and modal dialogs.
* **Radius Large**: `12px` for canvas container cards and sheets.

---

## 5. Component Specifications

### A. Selection Boundary
* When a component is selected on canvas:
  - Outline: `2px solid #4f46e5`
  - Floating action pill (top right): Background `#4f46e5`, text `#ffffff`, containing: Duplicate, Delete, Up, Down, AI Refine.

### B. Device Viewport Wrapper
* Centered on neutral canvas with subtle drop-shadow: `box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.01)`.
* Dimensions:
  - Desktop: 100% width (max-w-[1280px])
  - Tablet: 768px width
  - Mobile: 375px width (iPhone standard) with rounded phone bezel simulation.
