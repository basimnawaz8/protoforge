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
1. On the Dashboard, click **New Prototype**.
2. Type a description in natural language (e.g., *"Modern B2B analytics platform for SaaS engineering teams with dark cards and stats counters"*).
3. Select your design theme preset (Indigo SaaS, Minimal Slate, or Warm Editorial).
4. Click **Generate Prototype**. Within seconds, your responsive prototype will render on the canvas.

---

## 2. Main Editor Features

### A. The Canvas & Device Preview
* **Desktop View**: Full 100% responsive fluid canvas.
* **Tablet View (768px)**: Simulates tablet screen boundaries.
* **Mobile View (375px)**: Simulates mobile viewport with centered device frame.
* **Preview Mode**: Click the **Preview** (Eye icon) button in the top toolbar to hide all editor sidebars and view the pure interactive prototype.

### B. Visual Property Editing
1. Click on any section or component on the canvas.
2. The selected element is highlighted with an Indigo border.
3. In the right **Properties Panel**, edit headlines, subheadlines, button text, links, and layout variants directly.
4. Changes apply instantly without page reloads.

### C. Drag-and-Drop Reordering
* Hover over any section to reveal the drag handle on the left.
* Click and drag the handle up or down to reorder sections.
* Alternatively, use the **Move Up** and **Move Down** buttons on the floating block toolbar.

### D. Targeted AI Regeneration
* Select a section you wish to improve.
* Open the **AI Assistant** tab in the sidebar.
* Choose a quick action (e.g. *"Rewrite Headline"*, *"Add Call to Action"*, *"Make Compact"*) or enter your own refinement prompt.
* Only the selected component will be modified; the rest of your prototype remains untouched.

### E. Version History & Undo/Redo
* Press `Ctrl + Z` to undo any change, or `Ctrl + Shift + Z` to redo.
* Click the **History** (Clock icon) button in the top toolbar to open the Version History drawer.
* Review timestamps and click **Restore this version** to roll back to any previous state.

### F. Exporting Your Prototype
Click **Export** in the top toolbar to open the Export Modal:
1. **React / Tailwind TSX**: Production-ready React code styled with Tailwind CSS utility classes.
2. **Standalone HTML**: Self-contained HTML file ready to open in any web browser.
3. **JSON Layout Schema**: Canonical JSON layout specification for backup or sharing.
