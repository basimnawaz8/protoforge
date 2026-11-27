# ProtoForge: Dialog Design & State Transition Networks (STN)

This document formalizes the dialog architecture and State Transition Networks for ProtoForge.

---

## 1. Global Application State Transition Network

```mermaid
stateDiagram-v2
    [*] --> Dashboard: Launch App
    Dashboard --> NewProjectModal: Click "New Prototype"
    NewProjectModal --> Dashboard: Click Cancel / Press Esc
    NewProjectModal --> GeneratingState: Click "Generate"
    
    GeneratingState --> EditorIdle: Generation Success
    GeneratingState --> ErrorState: API / Validation Failure
    ErrorState --> NewProjectModal: Retry Prompt
    
    EditorIdle --> BlockSelected: Click Component on Canvas
    BlockSelected --> EditorIdle: Click Canvas Outside / Press Esc
    
    BlockSelected --> PropertyEditing: Tweak Right Inspector
    PropertyEditing --> BlockSelected: Changes Auto-Applied
    
    BlockSelected --> TargetedAIGeneration: Submit AI Refinement
    TargetedAIGeneration --> BlockSelected: Patch Applied
    
    EditorIdle --> VersionHistoryOpen: Click "History"
    VersionHistoryOpen --> EditorIdle: Close Drawer / Rollback Selected
    
    EditorIdle --> ExportModalOpen: Click "Export"
    ExportModalOpen --> EditorIdle: Close Modal / Download Triggered
    
    EditorIdle --> Dashboard: Click "Dashboard" in TopNav
```

---

## 2. Targeted Component Dialog States

When a user selects a block on the canvas, the dialog manager enters the **Targeted Component Sub-State**:

1. **State: `INSPECTING_BLOCK`**
   - Inputs: Mouse Click on Canvas element or Layers tree node.
   - UI Outputs:
     - 2px Indigo outline on element bounding box.
     - Floating Action Toolbar above block (`[Duplicate] [Delete] [Move Up] [Move Down] [AI Refine]`).
     - Right Sidebar automatically navigates to `Properties` inspector pre-populated with element props.
     - AI Assistant tab displays banner: *"Currently targeting: [Block Label]"*.

2. **State: `EDITING_PROPERTIES`**
   - Inputs: Keystrokes in text input, variant dropdown selection, color picker.
   - Processing: Immediate immutable update to Zustand store via Immer patch.
   - History: Debounced snapshot pushed to `undoStack` (300ms idle).

3. **State: `TARGETED_REGENERATING`**
   - Inputs: User submits prompt in Agent Panel (e.g. *"Change hero style to gradient with 2 buttons"*).
   - Processing:
     - Dispatches targeted transformer.
     - Replaces only `block.props` and `block.variant` matching `selectedBlockId`.
     - Preserves all other blocks unchanged.
     - Pushes checkpoint to `undoStack`.
     - Displays success toast: *"Updated [Block Label] successfully"*.
