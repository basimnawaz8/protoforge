# ProtoForge: User Manual & Operator Guide

Welcome to **ProtoForge**, the AI-assisted prompt-to-UI prototype generator with structured layouts, real-time visual editing, targeted AI regeneration, and multi-format code export.

---

## 1. Quick Start Guide

### Step 1: Launch the Application
Run the local development server:
```bash
npm run dev
```
Open your browser at `http://localhost:5173`.

### Step 2: Create a Prototype
1. On the Dashboard, type a description in plain language (for example *"A website for a small Japanese omakase restaurant in Kyoto with a seasonal menu and reservations"*).
2. Optionally pick a **Direction** (Editorial, Swiss, Brutalist and so on). **Auto** picks one that suits the prompt and varies between runs.
3. Click **Generate design**. A live generation usually takes 7 to 20 seconds. The toast says whether Gemini answered (and which model) or whether the offline synthesizer was used.

---

## 2. Main Editor Features

### A. The Canvas & Device Preview
* **Desktop View**: Full 100% responsive fluid canvas.
* **Tablet View (768px)**: Simulates tablet screen boundaries.
* **Mobile View (375px)**: Simulates mobile viewport with centered device frame.
* **Preview Mode**: Click the **Preview** (Eye icon) button in the top toolbar to hide all editor sidebars and view the pure interactive prototype.

### B. Visual Property Editing
1. Click any element on the canvas (a heading, image, button, group). The **Properties** tab shows the element inspector and the section's structure tree.
2. Edit content, typography (with font search), layout, placement, size and spacing, colour and border, effects and hover or focus states. Use the breadcrumb or **Esc** to select the parent.
3. Double-click text to edit it in place. **Delete** removes the selected element.
4. Switch the canvas to Tablet or Mobile to set overrides for that size only; overridden fields show a dot and a reset button.
5. Actions: move up or down, duplicate, group, ungroup, change element type, add a child.

### C. Drag-and-Drop Reordering
* Hover over any section to reveal the drag handle on the left.
* Click and drag the handle up or down to reorder sections.
* Alternatively, use the **Move Up** and **Move Down** buttons on the floating block toolbar.

### D. Targeted AI Regeneration
* Open the **AI** tab and choose the scope: the selected element, its section, the theme, or the whole page.
* Type an instruction (for example *"make this a two-column layout with the image on the left"*). The AI edits the structured data for that scope only, and the result is checked by the rule-based lint.
* Every AI edit is one undo step. **Last generation** shows the model, the direction, the model's own brief and the lint report.

### E. Version History & Undo/Redo
* Press `Ctrl + Z` to undo any change, or `Ctrl + Shift + Z` to redo.
* Click the **History** (Clock icon) button in the top toolbar to open the Version History drawer.
* Review timestamps and click **Restore this version** to roll back to any previous state.

### F. Design Panel and Theme Library
* **Saved themes**: save the current theme, rename, duplicate, delete, and import or export it as JSON. Saved themes stay in this browser. Imported files are checked (known keys only, then the design rules).
* **Palette library**: 900 generated palettes, searchable (for example "teal ink") and filterable by light or dark, loaded a page at a time.
* **Colours**: every theme colour, plus **Check contrast and fix**.
* **Typography**: font search with previews for headings, body and mono, type scale, body size, heading weight, tracking, line heights and case.
* **Shape and spacing**: radii, spacing density, button shape and button style. Type, spacing and button tokens shape composed sections; fixed library blocks keep their own sizes.

### G. Exporting Your Prototype
Click **Export** in the top toolbar to open the Export Modal:
1. **React / Tailwind TSX**: Production-ready React code styled with Tailwind CSS utility classes.
2. **Standalone HTML**: Self-contained HTML file ready to open in any web browser.
3. **JSON Layout Schema**: Canonical JSON layout specification for backup or sharing.
