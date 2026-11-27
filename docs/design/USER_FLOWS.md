# ProtoForge: User Flows & Screen Transitions

Comprehensive user flows detailing all major interaction paths in ProtoForge.

---

## Flow 1: Create & Generate Prototype
```mermaid
flowchart TD
    Dashboard["1. Dashboard View"] --> ClickNew["2. Click 'New Prototype'"]
    ClickNew --> ModalOpen["3. Prompt & Style Modal Opens"]
    ModalOpen --> FillPrompt["4. Enter Natural Language Prompt"]
    FillPrompt --> SelectStyle["5. Pick Theme Preset (SaaS, Minimal, Warm)"]
    SelectStyle --> ClickGenerate["6. Click 'Generate Prototype'"]
    ClickGenerate --> LoadingOverlay["7. Generation Overlay (Animated Progress)"]
    LoadingOverlay --> EditorCanvas["8. Main Editor: Rendered Prototype"]
```

---

## Flow 2: Targeted Element Modification
```mermaid
flowchart TD
    EditorCanvas["1. Main Editor Canvas"] --> SelectBlock["2. Click Element / Block"]
    SelectBlock --> HighlightBoundary["3. Block Selection Highlight (Indigo Outline)"]
    HighlightBoundary --> OpenAgent["4. Switch to AI Assistant Tab"]
    OpenAgent --> ContextDetected["5. Selected Block Metadata Auto-Bound"]
    ContextDetected --> ChooseAction{"6. User Action"}
    ChooseAction -->|Quick Action| ClickPill["Click 'Rewrite Headline' / 'Add CTA'"]
    ChooseAction -->|Custom Prompt| TypePrompt["Type 'Make this 3 columns with dark cards'"]
    ClickPill --> ApplyPatch["7. AI Engine Applies Local State Patch"]
    TypePrompt --> ApplyPatch
    ApplyPatch --> CanvasUpdated["8. Canvas Re-renders Selected Block (Undo checkpoint saved)"]
```

---

## Flow 3: Version History & Rollback
```mermaid
flowchart TD
    Toolbar["1. Canvas Top Toolbar"] --> ClickHistory["2. Click 'Version History' Button"]
    ClickHistory --> HistoryDrawer["3. History Drawer Slides Out"]
    HistoryDrawer --> InspectVersions["4. Hover Checkpoint Timestamps & Change Summaries"]
    InspectVersions --> ClickRollback["5. Click 'Restore Version'"]
    ClickRollback --> ConfirmRestore["6. Canvas State Reverts to Checkpoint"]
    ConfirmRestore --> ToastAlert["7. Confirmation Toast: 'Restored Version'"]
```

---

## Flow 4: Multi-Format Export
```mermaid
flowchart TD
    Toolbar["1. Canvas Top Toolbar"] --> ClickExport["2. Click 'Export' Button"]
    ClickExport --> ExportModal["3. Export Dialog Displays 3 Tabs"]
    ExportModal --> SelectFormat{"4. Choose Tab"}
    SelectFormat -->|React TSX| PreviewTSX["Preview Formatted React Code"]
    SelectFormat -->|Standalone HTML| PreviewHTML["Preview Ready-to-Serve HTML"]
    SelectFormat -->|JSON Schema| PreviewJSON["Preview Canonical Layout Schema"]
    PreviewTSX --> DownloadOrCopy["5. Click 'Download File' or 'Copy Code'"]
    PreviewHTML --> DownloadOrCopy
    PreviewJSON --> DownloadOrCopy
```
