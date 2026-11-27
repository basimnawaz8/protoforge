# ProtoForge: Accessibility (a11y) & WCAG 2.2 Compliance

Guided by **WCAG 2.2 AA Standards** for web authoring tools.

---

## 1. Compliance Audit Checklist

| Criterion | Level | Requirement | ProtoForge Implementation | Status |
| :--- | :-: | :--- | :--- | :-: |
| **1.1.1 Non-text Content** | A | All images and graphical buttons have alt text or aria-labels | All SVG icons have `aria-hidden="true"`, buttons have descriptive `aria-label` or visible text | **PASS** |
| **1.3.1 Info and Relationships** | A | Semantic HTML used for structure | Uses semantic `<header>`, `<nav>`, `<main>`, `<aside>`, `<section>`, and `<footer>` tags | **PASS** |
| **1.4.3 Contrast (Minimum)** | AA | 4.5:1 for body copy, 3:1 for large text | Dark Slate `#0f172a` on White `#ffffff` yields **16.1:1** contrast; Indigo `#4f46e5` on White yields **7.2:1** | **PASS** |
| **2.1.1 Keyboard** | A | All functionality operable via keyboard | Full keyboard navigation support (Tab order, Enter/Space activation, Esc to close modals) | **PASS** |
| **2.1.2 No Keyboard Trap** | A | Focus can be moved away from any component | Modals, drawers, and popovers release focus cleanly on Escape or backdrop click | **PASS** |
| **2.4.3 Focus Order** | A | Logical, predictable tab order | Tab order follows visual DOM flow from TopNav -> LeftSidebar -> Canvas -> RightSidebar | **PASS** |
| **2.4.7 Focus Visible** | AA | Visible focus indicators | Explicit 2px Indigo focus rings (`focus-visible:ring-2 focus-visible:ring-indigo-500`) | **PASS** |
| **2.5.8 Target Size (Minimum)** | AA | Interactive targets at least 24x24px | All buttons and interactive pills meet or exceed 32x32px click targets | **PASS** |
| **3.3.1 Error Identification** | A | Form errors clearly described | Schema validation errors and input errors display visible alerts with actionable messages | **PASS** |

---

## 2. Keyboard Navigation Reference

| Key Combination | Scope | Action |
| :--- | :--- | :--- |
| `Ctrl + Z` / `Cmd + Z` | Global | Undo last modification |
| `Ctrl + Shift + Z` / `Ctrl + Y` | Global | Redo modification |
| `Escape` | Modals / Drawers | Dismiss open modal, drawer, or deselect element |
| `Tab` / `Shift + Tab` | Global | Navigate forward / backward through focusable elements |
| `Enter` / `Space` | Buttons / Pills | Activate selected tool or open menu |
| `Delete` / `Backspace` | Selected Block | Delete currently selected canvas block |
