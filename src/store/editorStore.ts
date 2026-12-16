import type { RequirementCheck } from '@/lib/prompt-requirements'
import { create } from 'zustand'
import type { CompareResult, EngineAttempt, EngineMode, EngineStatus } from '@/lib/design-engine'
import type { StitchDeviceType, StitchModelId } from '@/lib/stitch/types'

export type Viewport = 'desktop' | 'tablet' | 'mobile'

export interface GenerationOptions {
  /** Design direction id, or undefined for automatic. */
  direction?: string
  /** Variation seed; a new seed samples a different direction and moves. */
  seed?: number
  /** Engine policy for this generation (defaults to the saved choice). */
  engine?: EngineMode
  /** Image-to-UI reference (kept in memory only). */
  image?: { mimeType: string; data: string; name?: string }
  deviceType?: StitchDeviceType
  modelId?: StitchModelId
  /** Run both engines and let the user pick. */
  compare?: boolean
}

/** What the last generation actually did, shown in the AI panel. */
export interface GenerationRecord {
  prompt: string
  source: 'ai' | 'synthesizer'
  /** Engine that actually produced the design. */
  engine?: 'stitch' | 'gemini' | 'ai' | 'synthesizer'
  provider?: string
  attempts?: EngineAttempt[]
  fallbackFrom?: 'stitch'
  stitchProjectId?: string
  stitchText?: string[]
  stitchSuggestions?: string[]
  withImage?: boolean
  model?: string
  direction?: { id: string; name: string; source: 'user' | 'sampled'; moves?: string[] }
  brief?: Record<string, unknown>
  lint?: { fixes: string[]; warnings: string[] }
  requirements?: RequirementCheck
  fallbackReason?: string
  at: number
}

interface EditorState {
  selectedBlockId: string | null
  /** Element selected inside a composition block (null = whole block). */
  selectedNodeId: string | null
  viewport: Viewport
  jsonDrawerOpen: boolean
  historyOpen: boolean
  shortcutsModalOpen: boolean
  previewMode: boolean
  activeProjectId: string | null
  // Generation state
  isGenerating: boolean
  generationPrompt: string | null
  generationError: string | null
  generationOptions: GenerationOptions
  lastGeneration: GenerationRecord | null
  /** Live status of the running generation (which engine, which phase). */
  generationStatus: EngineStatus | null
  setGenerationStatus: (s: EngineStatus | null) => void
  /** Results of a side-by-side generation waiting for the user to choose. */
  pendingCompare: { prompt: string; result: CompareResult } | null
  setPendingCompare: (c: { prompt: string; result: CompareResult } | null) => void
  /** Right sidebar tab, so canvas actions ("Edit with AI") can open a tab. */
  rightTab: 'properties' | 'design' | 'ai' | 'enhancer'
  setRightSidebarTab: (tab: 'properties' | 'design' | 'ai' | 'enhancer') => void
  selectBlock: (id: string | null) => void
  selectNode: (blockId: string, nodeId: string | null) => void
  setViewport: (vp: Viewport) => void
  toggleJsonDrawer: () => void
  toggleHistory: () => void
  toggleShortcutsModal: () => void
  togglePreview: () => void
  setActiveProject: (id: string | null) => void
  setGenerating: (prompt: string | null, options?: GenerationOptions) => void
  setLastGeneration: (rec: GenerationRecord | null) => void
  setGenerationError: (err: string | null) => void
  clearGeneration: () => void
}

export const useEditorStore = create<EditorState>()((set) => ({
  selectedBlockId: null,
  selectedNodeId: null,
  rightTab: 'properties',
  setRightSidebarTab: (tab) => set({ rightTab: tab }),
  viewport: 'desktop',
  jsonDrawerOpen: false,
  historyOpen: false,
  shortcutsModalOpen: false,
  previewMode: false,
  activeProjectId: null,
  isGenerating: false,
  generationPrompt: null,
  generationError: null,
  generationOptions: {},
  lastGeneration: null,
  generationStatus: null,
  setGenerationStatus: (s) => set({ generationStatus: s }),
  pendingCompare: null,
  setPendingCompare: (c) => set({ pendingCompare: c }),
  selectBlock: (id) => set((s) => (s.selectedBlockId === id ? { selectedBlockId: id } : { selectedBlockId: id, selectedNodeId: null })),
  selectNode: (blockId, nodeId) => set({ selectedBlockId: blockId, selectedNodeId: nodeId }),
  setViewport: (vp) => set({ viewport: vp }),
  toggleJsonDrawer: () => set((s) => ({ jsonDrawerOpen: !s.jsonDrawerOpen })),
  toggleHistory: () => set((s) => ({ historyOpen: !s.historyOpen })),
  toggleShortcutsModal: () => set((s) => ({ shortcutsModalOpen: !s.shortcutsModalOpen })),
  togglePreview: () => set((s) => ({ previewMode: !s.previewMode, ...(!s.previewMode ? { selectedBlockId: null, selectedNodeId: null } : {}) })),
  setActiveProject: (id) => set({ activeProjectId: id }),
  setGenerating: (prompt, options) => set({ isGenerating: !!prompt, generationPrompt: prompt, generationError: null, generationOptions: options ?? {} }),
  setLastGeneration: (rec) => set({ lastGeneration: rec }),
  setGenerationError: (err) => set({ generationError: err }),
  clearGeneration: () => set({ isGenerating: false, generationPrompt: null, generationStatus: null }),
}))
