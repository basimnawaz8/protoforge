import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { FolderOpen, Layers, Briefcase, UtensilsCrossed, Building2, BookOpen } from '@/lib/ui-icons'
import { CanvasToolbar } from './CanvasToolbar'
import { LeftSidebar } from './LeftSidebar'
import { Canvas } from './Canvas'
import { RightSidebar } from './RightSidebar'
import { JsonDrawer } from './JsonDrawer'
import { VersionHistory } from './VersionHistory'
import { GenerationOverlay } from './GenerationOverlay'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { useProjectsStore } from '@/store/projectsStore'
import { generateBoth, generateDesign, getEngineMode, provenanceLine, type EngineResult, type EngineStatus } from '@/lib/design-engine'
import { CompareModal } from './CompareModal'
import { generationBudgetMs, providerLabel, resolveClientProviders } from '@/lib/ai-settings'
import { templateMeta, buildTemplate } from '@/lib/templates'
import { hexToRgb } from '@/lib/theme-presets'

const templateIcons: Record<string, typeof Briefcase> = {
  Briefcase, UtensilsCrossed, Building2, BookOpen,
}

function useAutoSaveToProject() {
  const config = useConfigStore((s) => s.config)
  const activeProjectId = useEditorStore((s) => s.activeProjectId)
  const updateProjectConfig = useProjectsStore((s) => s.updateProjectConfig)
  const loadedConfigRef = useRef<string | null>(null)

  // Snapshot the config at load time so we can diff
  useEffect(() => {
    loadedConfigRef.current = JSON.stringify(config)
  }, [activeProjectId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!activeProjectId) return
    const serialized = JSON.stringify(config)
    // Only save when config actually differs from what was loaded
    if (serialized === loadedConfigRef.current) return
    updateProjectConfig(activeProjectId, config)
  }, [config, activeProjectId, updateProjectConfig])
}

function useGenerationOrchestration() {
  const isGenerating = useEditorStore((s) => s.isGenerating)
  const generationPrompt = useEditorStore((s) => s.generationPrompt)
  const clearGeneration = useEditorStore((s) => s.clearGeneration)
  const setGenerationError = useEditorStore((s) => s.setGenerationError)
  const activeProjectId = useEditorStore((s) => s.activeProjectId)
  const setConfig = useConfigStore((s) => s.setConfig)
  const updateProjectConfig = useProjectsStore((s) => s.updateProjectConfig)
  const renameProject = useProjectsStore((s) => s.renameProject)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!isGenerating || !generationPrompt) return

    const controller = new AbortController()
    abortRef.current = controller

    // Safety net sized from the configured providers so slow local models aren't cut off.
    const timeout = setTimeout(() => {
      controller.abort()
      setGenerationError('Generation timed out')
      toast.error('Generation timed out. Try again or add another AI provider in Settings.')
      clearGeneration()
    }, Math.max(useEditorStore.getState().generationOptions.engine === 'gemini' ? 120000 : 600000, generationBudgetMs()))

    const options = useEditorStore.getState().generationOptions
    const setStatus = useEditorStore.getState().setGenerationStatus
    const mode = options.engine ?? getEngineMode()
    const request = {
      prompt: generationPrompt,
      image: options.image ? { mimeType: options.image.mimeType, data: options.image.data } : undefined,
      direction: options.direction,
      seed: options.seed,
      deviceType: options.deviceType,
      modelId: options.modelId,
      signal: controller.signal,
      onStatus: (s: EngineStatus) => {
        if (!controller.signal.aborted) setStatus(s)
      },
    }

    const apply = (r: EngineResult) => {
      setConfig(r.config)
      if (activeProjectId) {
        updateProjectConfig(activeProjectId, r.config)
        if (r.config.name) renameProject(activeProjectId, r.config.name)
      }
      const g = r.gemini
      useEditorStore.getState().setLastGeneration({
        prompt: generationPrompt,
        source: r.engine === 'synthesizer' ? 'synthesizer' : 'ai',
        engine: r.engine,
        provider: r.provider,
        model: r.model,
        attempts: r.attempts,
        fallbackFrom: r.fallbackFrom,
        fallbackReason: r.fallbackReason ?? g?.fallbackReason,
        stitchProjectId: r.stitch?.projectId,
        stitchText: r.stitch?.extras?.text,
        stitchSuggestions: r.stitch?.extras?.suggestions,
        withImage: !!options.image,
        direction: g?.direction,
        brief: g?.brief,
        lint: g?.lint,
        requirements: g?.requirements,
        at: Date.now(),
      })
      if (g?.requirements && g.requirements.missing.length > 0) {
        toast.warning(`The design is missing ${g.requirements.missing.length} thing${g.requirements.missing.length > 1 ? 's' : ''} your request asked for.`, {
          description: `${g.requirements.missing.map((x) => x.label).join('; ')}. The AI panel can add them.`,
          duration: 10000,
        })
      }
      if (r.engine === 'synthesizer') {
        const nonGeminiConfigured = resolveClientProviders().some((p) => p.id !== 'gemini')
        toast.warning(
          nonGeminiConfigured
            ? 'Live AI was not used (all configured providers failed). This layout came from the offline rule-based synthesizer.'
            : 'No live AI engine answered. This layout came from the offline rule-based synthesizer.',
          { description: [r.fallbackReason, g?.fallbackReason].filter(Boolean).join(' '), duration: 12000 },
        )
      } else if (r.fallbackFrom) {
        toast.warning(provenanceLine({ ...r, provider: r.provider ? providerLabel(r.provider) : undefined }), { description: r.fallbackReason, duration: 12000 })
      } else {
        const report = r.config.pages?.[0]?.stitchMeta?.report
        toast.success(provenanceLine({ ...r, provider: r.provider ? providerLabel(r.provider) : undefined }), {
          description: report
            ? `${report.editableNodes} editable elements${report.unsupported.length ? `, ${report.unsupported.length} item(s) kept as preserved or placeholder content` : ''}. See the UI UX Enhancer tab for the import report.`
            : g?.direction
              ? `${g.direction.name} direction`
              : undefined,
        })
      }
    }

    const run = options.compare
      ? generateBoth(request).then((result) => {
          if (controller.signal.aborted) return
          const ok = [result.stitch, result.gemini].filter((x) => x.ok)
          if (!ok.length) throw new Error(`Both engines failed. UI UX Enhancer: ${result.stitch.ok ? '' : result.stitch.error} Gemini: ${result.gemini.ok ? '' : result.gemini.error}`)
          useEditorStore.getState().setPendingCompare({ prompt: generationPrompt, result })
        })
      : generateDesign({ ...request, mode }).then((r) => {
          if (!controller.signal.aborted) apply(r)
        })

    run
      .then(() => {
        clearTimeout(timeout)
        clearGeneration()
      })
      .catch((err) => {
        clearTimeout(timeout)
        if (err instanceof Error && err.name === 'AbortError') return
        const msg = err instanceof Error ? err.message : 'Generation failed'
        setGenerationError(msg)
        toast.error(mode === 'stitch' ? `UI UX Enhancer: ${msg}` : msg, { duration: 12000 })
        clearGeneration()
      })

    return () => {
      clearTimeout(timeout)
      controller.abort()
      abortRef.current = null
    }
  }, [isGenerating, generationPrompt]) // eslint-disable-line react-hooks/exhaustive-deps
}

function EditorEmptyState() {
  const navigate = useNavigate()
  const addProject = useProjectsStore((s) => s.addProject)
  const setConfig = useConfigStore((s) => s.setConfig)
  const setActiveProject = useEditorStore((s) => s.setActiveProject)

  function startFromTemplate(tplId: string, tplName: string) {
    const id = addProject(tplName)
    setActiveProject(id)
    setConfig(buildTemplate(tplId, tplName))
  }

  return (
    <div className="h-full flex items-center justify-center">
      <div className="flex flex-col items-center text-center px-6 max-w-md">
        <div className="w-12 h-12 rounded-xl bg-bg-3 border border-border-default flex items-center justify-center mb-4">
          <FolderOpen size={20} className="text-text-3" />
        </div>
        <h2 className="text-[16px] font-display font-semibold text-text-1 mb-1">No project selected</h2>
        <p className="text-text-2 text-[13px] mb-6">Open a project from the Dashboard, or start from a template.</p>

        <button
          onClick={() => navigate('/')}
          className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-[13px] font-semibold hover:bg-indigo-700 active:scale-[0.97] transition-all mb-6"
        >
          Go to Dashboard
        </button>

        <div className="grid grid-cols-2 gap-2 w-full">
          {templateMeta.map((tpl) => {
            const rgb = hexToRgb(tpl.accent)
            const Icon = templateIcons[tpl.icon] || Layers
            return (
              <button
                key={tpl.id}
                onClick={() => startFromTemplate(tpl.id, tpl.name)}
                className="group relative bg-bg-1 border border-border-default rounded-lg p-3 text-left transition-all hover:border-border-hover card-lift hover:card-lift-hover active:scale-[0.97]"
              >
                <div
                  className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
                  style={{ background: `rgba(${rgb}, 0.06)` }}
                />
                <div className="relative">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div
                      className="w-6 h-6 rounded flex items-center justify-center shrink-0 transition-all opacity-70 group-hover:opacity-100 group-hover:scale-110"
                      style={{ background: `rgba(${rgb}, 0.12)`, color: tpl.accent }}
                    >
                      <Icon size={12} />
                    </div>
                    <div className="text-[11.5px] font-semibold text-text-0">{tpl.name}</div>
                  </div>
                  <div className="text-[10px] text-text-2 leading-snug mb-1.5">{tpl.description}</div>
                  <div className="text-[10px] text-text-3 flex items-center gap-1">
                    <Layers size={9} />
                    {tpl.blockCount} blocks
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function EditorLayout() {
  useAutoSaveToProject()
  useGenerationOrchestration()
  const previewMode = useEditorStore((s) => s.previewMode)
  const activeProjectId = useEditorStore((s) => s.activeProjectId)

  if (!activeProjectId) {
    return <EditorEmptyState />
  }

  return (
    <div className="h-full flex flex-col relative">
      <div className="flex-1 flex overflow-hidden">
        {!previewMode && <LeftSidebar />}
        <div className="flex-1 flex flex-col min-w-0 relative">
          <CanvasToolbar />
          <div className="flex-1 flex flex-col overflow-hidden relative">
            <Canvas />
            <JsonDrawer />
            <GenerationOverlay />
          </div>
        </div>
        {!previewMode && <RightSidebar />}
      </div>
      <VersionHistory />
      <CompareModal />
    </div>
  )
}
