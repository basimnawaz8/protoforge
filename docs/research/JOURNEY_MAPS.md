# ProtoForge: User Journey Maps

This document charts the As-Is (traditional manual / raw AI workflow) versus the To-Be (ProtoForge integrated workflow) user experience.

---

## 1. Journey Map: Maya's Capstone Prototyping Journey

```mermaid
flowchart LR
    subgraph Traditional["Traditional Workflow (Pain Score: High)"]
        direction TB
        T1["1. Brainstorm idea on paper"] --> T2["2. Open Figma or Code Editor"]
        T2 --> T3["3. Wrestle with layout & CSS (3-5 Hours)"]
        T3 --> T4["4. Try AI generator: monolithic messy output"]
        T4 --> T5["5. Manual bug-fixing & missing responsive state"]
    end

    subgraph ProtoForge["ProtoForge Workflow (Satisfaction Score: High)"]
        direction TB
        P1["1. Enter idea prompt in ProtoForge"] --> P2["2. AI generates structured layout (5s)"]
        P2 --> P3["3. Preview Desktop, Tablet & Mobile"]
        P3 --> P4["4. Visually edit copy & targeted AI section tweaks"]
        P4 --> P5["5. Export clean React TSX components"]
    end
```

---

## 2. Emotional Arc Comparison

| Stage | Activity | As-Is Emotional State | ProtoForge Emotional State | Key UX Enabler |
| :--- | :--- | :--- | :--- | :--- |
| **1. Ideation** | Formulating concept | 🤔 Hopeful, eager | 💡 Inspired, clear | Guided prompt suggestions and style presets |
| **2. Scaffolding** | Setting up first layout | 😫 Frustrated by blank canvas syndrome | ⚡ Delighted by instant, themed 8-block layout | Component-aware AI generation engine |
| **3. Iteration** | Changing section copy/style | 😤 Annoyed at full-page wipes | 🎯 Empowered by targeted block regeneration | Element-specific AI prompt & inline editor |
| **4. Responsive Check**| Testing mobile/tablet views | 😠 Dreading manual media queries | 📱 Confident with one-click viewport simulation | Device switcher with container scaling |
| **5. Handoff/Export** | Getting working code | 😩 Copy-pasting unformatted spaghetti code | 🚀 Satisfied with clean React/Tailwind TSX files | Unified Export modal with multi-format download |
