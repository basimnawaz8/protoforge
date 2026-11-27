# ProtoForge: Wireframe Specifications (15 Core Screens)

Detailed visual wireframe layouts for all 15 required screens in ProtoForge.

---

### 1. Dashboard (`/`)
```text
+-----------------------------------------------------------------------------------------------+
| [ProtoForge Logo]   Dashboard   Editor   Settings                       (Search) [+ New Proto] |
+-----------------------------------------------------------------------------------------------+
|  Recent Prototypes                                                           Filter: [All v]  |
|                                                                                               |
|  +---------------------+  +---------------------+  +---------------------+  +---------------+ |
|  | [Thumbnail Preview] |  | [Thumbnail Preview] |  | [Thumbnail Preview] |  | + New Project | |
|  | SaaS Analytics Pro  |  | FinTech Mobile App  |  | E-Commerce Portal   |  |               | |
|  | Updated 2h ago      |  | Updated 1d ago      |  | Updated 3d ago      |  | Enter prompt  | |
|  | [Open] [...]        |  | [Open] [...]        |  | [Open] [...]        |  | to start      | |
|  +---------------------+  +---------------------+  +---------------------+  +---------------+ |
+-----------------------------------------------------------------------------------------------+
```

---

### 2. Project Creation Modal
```text
+-----------------------------------------------------------------------+
|  Create New Prototype                                             [X] |
+-----------------------------------------------------------------------+
|  Describe what you want to build:                                     |
|  +-----------------------------------------------------------------+  |
|  | "A modern analytics dashboard for SaaS teams showing revenue,  |  |
|  | churn rate, active users, interactive charts and feature cards" |  |
|  +-----------------------------------------------------------------+  |
|                                                                       |
|  Design Theme Preset:                                                 |
|  ( ) Modern SaaS (Indigo)   ( ) Minimal Slate   ( ) Warm Creative     |
|                                                                       |
|  Starter Layout Options:                                              |
|  [x] Include Navigation Bar   [x] Include Hero Section   [x] Footer   |
|                                                                       |
|                                              [Cancel]  [Generate UI]  |
+-----------------------------------------------------------------------+
```

---

### 3. Prompt Input Interface
```text
+-----------------------------------------------------------------------------------------------+
|  Enter natural language instructions:                                                         |
|  +--------------------------------------------------------------------------+  [Generate]     |
|  | e.g. "Create a high-converting landing page for an AI customer support bot" |               |
|  +--------------------------------------------------------------------------+                 |
|  Suggested prompts: [B2B SaaS Landing] [Mobile Banking App] [Developer Portfolio]             |
+-----------------------------------------------------------------------------------------------+
```

---

### 4. Generation Workflow & Progress Overlay
```text
+-----------------------------------------------------------------------------------------------+
|                                                                                               |
|                                   [Animated Forge Spinner]                                    |
|                                                                                               |
|                                  Forging Your Prototype...                                    |
|                                 "Analyzing schema requirements"                               |
|                                                                                               |
|                       [========== 75% =========================]                              |
|                       Step 3/4: Assembling responsive layout components                       |
|                                                                                               |
+-----------------------------------------------------------------------------------------------+
```

---

### 5. Main Prototype Editor (`/editor`)
```text
+-----------------------------------------------------------------------------------------------+
| [<- Back] Project: SaaS Analytics [Saved] | [Undo] [Redo] | [D] [T] [M] | [Preview] [Export]   |
+-------------+-------------------------------------------------------------------+-------------+
| [Blocks]    |                                                                   | [Properties]|
| [Layers]    |   +-----------------------------------------------------------+   |             |
| [Design]    |   | [Navbar: BrandLogo, Links, Sign In CTA]                   |   | Selected:   |
| [AI Assist] |   +-----------------------------------------------------------+   | Hero Block  |
|             |   | [Hero Section: Split Layout]                  [=== Toolbar ===|             |
|             |   | "The Modern Analytics Stack for Fast Teams"                   | Variant:    |
|             |   | [Primary CTA Button]  [Watch Demo]                            | [Split v]   |
|             |   |                                                               |             |
|             |   +-----------------------------------------------------------+   | Headline:   |
|             |   | [Features Grid: 3 Column Cards with Icons]                |   | [Text Inp]  |
|             |   +-----------------------------------------------------------+   |             |
|             |   | [Pricing Table: Starter / Pro / Enterprise]               |   | Primary CTA:|
|             |   +-----------------------------------------------------------+   | [Label]     |
|             |   | [Footer: Multi-column links & Copyright]                  |   |             |
|             |   +-----------------------------------------------------------+   | [Delete]    |
+-------------+-------------------------------------------------------------------+-------------+
```

---

### 6. Component & Layers Sidebar (Left)
```text
+-------------------------+
| [Components]  [Layers]  |
+-------------------------+
| DRAG COMPONENTS:        |
| [+] Navbar              |
| [+] Hero Section        |
| [+] Feature Grid        |
| [+] Pricing Table       |
| [+] Testimonial Cards   |
| [+] FAQ Accordion       |
| [+] Stats Counter       |
| [+] Contact Form        |
| [+] Footer              |
+-------------------------+
```

---

### 7. Canvas Component Area (Middle)
```text
+-----------------------------------------------------------------------+
|  Canvas Sheet: 1280px (Desktop View)               Scale: 100% [+/-]  |
|  +-----------------------------------------------------------------+  |
|  |  Interactive Prototype Rendering Area                           |  |
|  |  (Direct inline text editing, hover outlines, and drop targets) |  |
|  +-----------------------------------------------------------------+  |
+-----------------------------------------------------------------------+
```

---

### 8. Properties Inspector (Right)
```text
+-------------------------+
| Element Properties      |
+-------------------------+
| Type: Features Block    |
| Variant: [Grid Cards v] |
|                         |
| Title:                  |
| [Supercharge Workflow ] |
|                         |
| Subtitle:               |
| [Everything you need..] |
|                         |
| Card Columns: [3]       |
|                         |
| Card 1:                 |
| - Title: [Real-time]    |
| - Icon:  [Zap v]        |
| - Text:  [Sub-second..] |
+-------------------------+
```

---

### 9. AI Assistant Panel (Targeted Editing)
```text
+---------------------------------------------------------+
|  AI Assistant                          [Active Target]  |
+---------------------------------------------------------+
|  Targeting: Hero Section (ID: hero-1)                   |
|                                                         |
|  Quick Actions:                                         |
|  [✨ Rewrite Headline]   [🎨 Change to Gradient Style]   |
|  [➕ Add Secondary CTA]  [📐 Make More Compact]         |
|                                                         |
|  Custom Refinement Prompt:                              |
|  +---------------------------------------------------+  |
|  | "Make the headline focused on AI security"        |  |
|  +---------------------------------------------------+  |
|  [Submit Targeted Edit]                                 |
+---------------------------------------------------------+
```

---

### 10. Version History Drawer
```text
+-------------------------------------+
|  Version History                [X] |
+-------------------------------------+
|  (o) Current Version (Latest)       |
|      Just now · Manual edit         |
|                                     |
|  ( ) Checkpoint 4                   |
|      2 mins ago · AI Hero Refined   |
|      [Restore this version]         |
|                                     |
|  ( ) Checkpoint 3                   |
|      5 mins ago · Added Pricing     |
|      [Restore this version]         |
|                                     |
|  ( ) Initial Prototype              |
|      8 mins ago · Prompt Generation |
|      [Restore this version]         |
+-------------------------------------+
```

---

### 11. Multi-Format Export Dialog
```text
+-----------------------------------------------------------------------+
|  Export Prototype                                                 [X] |
+-----------------------------------------------------------------------+
|  [React / Tailwind TSX]   [Standalone HTML]   [JSON Layout Schema]     |
+-----------------------------------------------------------------------+
|  // Production React TSX Component                                    |
|  import React from 'react';                                           |
|  import { Zap, Shield, Rocket } from 'lucide-react';                  |
|                                                                       |
|  export default function GeneratedPrototype() {                       |
|    return (                                                           |
|      <div className="min-h-screen bg-slate-50 font-sans">            |
|         {/* Navbar Component */}                                      |
|         <nav className="h-16 px-6 border-b flex items-center...">     |
|      </div>                                                           |
|    );                                                                 |
|  }                                                                    |
+-----------------------------------------------------------------------+
|  [Copy to Clipboard]                             [Download .tsx File] |
+-----------------------------------------------------------------------+
```

---

### 12. Responsive Preview (Mobile Mode)
```text
+-----------------------------------------------------------------------+
|                               [ 375px ]                               |
|                       +-----------------------+                       |
|                       |  (•) Dynamic Island   |                       |
|                       |-----------------------|                       |
|                       | [=] BrandLogo   [CTA] |                       |
|                       |-----------------------|                       |
|                       | Modern Analytics for  |                       |
|                       | Mobile Teams          |                       |
|                       | [Get Started]         |                       |
|                       | [Watch Demo]          |                       |
|                       |-----------------------|                       |
|                       | [Card: Fast Speed]    |                       |
|                       | [Card: Safe Cloud]    |                       |
|                       |-----------------------|                       |
|                       | (c) 2026 ProtoForge   |                       |
|                       +-----------------------+                       |
+-----------------------------------------------------------------------+
```

---

### 13. Empty State (No Projects / Blank Canvas)
```text
+-----------------------------------------------------------------------+
|                                                                       |
|                          [Empty Canvas Icon]                          |
|                                                                       |
|                       No Components on Canvas                         |
|      Start by entering a prompt or drag a component from the left     |
|                                                                       |
|            [Generate with AI]    [Add Starter Template]               |
|                                                                       |
+-----------------------------------------------------------------------+
```

---

### 14. Loading State
```text
+-----------------------------------------------------------------------+
|  [Skeleton Bar: TopNav]                                               |
|  [Skeleton Rect: Hero Section]                                        |
|  [Skeleton Grid: 3 Feature Cards]                                     |
|  Loading prototype data...                                            |
+-----------------------------------------------------------------------+
```

---

### 15. Error State & Recovery
```text
+-----------------------------------------------------------------------+
|                          [Alert Triangle Icon]                        |
|                                                                       |
|                        Layout Generation Notice                       |
|        The AI output required schema correction. ProtoForge has       |
|        safely repaired the missing fields to prevent crash.           |
|                                                                       |
|            [Keep Repaired Version]     [Retry Generation]             |
+-----------------------------------------------------------------------+
```
