import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Search, Trash2, FolderOpen, Copy, Pencil, Layers, Briefcase, UtensilsCrossed, Building2, BookOpen, X } from '@/lib/ui-icons'
import { NavLink } from 'react-router-dom'
import { useProjectsStore, type Project } from '@/store/projectsStore'
import { useConfigStore, defaultConfig } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { hexToRgb } from '@/lib/theme-presets'
import { templateMeta, buildTemplate } from '@/lib/templates'
import { DESIGN_DIRECTIONS } from '@/lib/design-directions'
import { resolveClientProviders, providerLabel } from '@/lib/ai-settings'
import { ENGINE_MODE_LABELS, getEngineMode, setEngineMode, type EngineMode } from '@/lib/design-engine'
import { checkStitchStatus, type StitchStatus } from '@/lib/stitch-client'
import { STITCH_DEVICE_TYPES, type StitchDeviceType } from '@/lib/stitch/types'

const templateIcons: Record<string, typeof Briefcase> = {
  Briefcase, UtensilsCrossed, Building2, BookOpen,
}

const suggestions = [
  {
    label: 'Fintech Dashboard',
    prompt: 'Create a modern fintech dashboard with account balances, transaction history, spending charts, sidebar navigation and a compact data-focused interface.',
  },
  {
    label: 'Luxury Ecommerce',
    prompt: 'Design a luxury fashion ecommerce homepage with editorial photography, an asymmetrical layout, serif typography, muted beige colors and a premium visual style.',
  },
  {
    label: 'Japanese Ramen',
    prompt: 'Build a restaurant website for a Japanese ramen restaurant with a bold hero, menu highlights, reservation section, food imagery and a warm aesthetic.',
  },
  {
    label: 'Kanban SaaS',
    prompt: 'Design a project management SaaS dashboard with a Kanban board, team activity, task statistics and a dark sidebar.',
  },
  {
    label: 'Architect Portfolio',
    prompt: 'Create a minimal personal portfolio for an architectural designer with large project imagery, unusual typography, generous whitespace and a clean editorial layout.',
  },
]

const filters = ['All', 'Published', 'Drafts'] as const
type Filter = (typeof filters)[number]

const fallbackAccents = ['#22c55e', '#3b82f6', '#f472b6', '#8b5cf6', '#e8a838', '#06b6d4', '#10b981', '#ef4444']

function projectHash(name: string): number {
  return name.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
}

function projectAccent(project: Project): string {
  if (project.config?.theme?.accent) return project.config.theme.accent
  return fallbackAccents[projectHash(project.name) % fallbackAccents.length]
}

function PromptSection() {
  const navigate = useNavigate()
  const addProject = useProjectsStore((s) => s.addProject)
  const setConfig = useConfigStore((s) => s.setConfig)
  const setActiveProject = useEditorStore((s) => s.setActiveProject)
  const editorSetGenerating = useEditorStore((s) => s.setGenerating)

  const [prompt, setPrompt] = useState('')
  const [direction, setDirection] = useState('auto')
  const [showTemplates, setShowTemplates] = useState(false)
  const [engine, setEngineState] = useState<EngineMode>(() => getEngineMode())
  const [device, setDevice] = useState<StitchDeviceType>('DESKTOP')
  const [image, setImage] = useState<{ mimeType: string; data: string; name: string; preview: string } | null>(null)
  const [compare, setCompare] = useState(false)
  const [stitch, setStitch] = useState<StitchStatus | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const ctl = new AbortController()
    checkStitchStatus(ctl.signal, 0).then(setStitch).catch(() => undefined)
    return () => ctl.abort()
  }, [])

  function setEngine(m: EngineMode) {
    setEngineState(m)
    setEngineMode(m)
  }

  function attach(file: File | undefined) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.error('Use a PNG, JPEG or WEBP image.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('The image is larger than 5 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const url = String(reader.result)
      setImage({ mimeType: file.type, data: url.replace(/^data:[^;]+;base64,/, ''), name: file.name, preview: url })
    }
    reader.readAsDataURL(file)
  }

  const usesStitch = !image && !compare && engine !== 'gemini'
  const buttonLabel = compare ? 'Generate with both engines' : image ? 'Generate from image' : engine === 'gemini' ? 'Generate with Gemini' : 'UI UX Enhancer'

  function startBlank() {
    const id = addProject('Untitled Project')
    setActiveProject(id)
    setConfig(defaultConfig)
    navigate('/editor')
  }

  function startFromTemplate(tplId: string, tplName: string) {
    const id = addProject(tplName)
    setActiveProject(id)
    setConfig(buildTemplate(tplId, tplName))
    navigate('/editor')
  }

  function generate(text: string) {
    const trimmed = text.trim()
    if (!trimmed) return

    // Create placeholder project, set generation state, navigate immediately
    const placeholderName = trimmed.split(/\s+/).slice(0, 4).join(' ')
    const id = addProject(placeholderName.charAt(0).toUpperCase() + placeholderName.slice(1))
    setActiveProject(id)
    setConfig(defaultConfig)
    editorSetGenerating(trimmed, {
      direction: direction === 'auto' ? undefined : direction,
      seed: Date.now(),
      engine,
      deviceType: device,
      compare: compare || undefined,
      image: image ? { mimeType: image.mimeType, data: image.data, name: image.name } : undefined,
    })
    navigate('/editor')
  }

  const activeProviders = resolveClientProviders()
  const primaryProvider = activeProviders[0]
  const isFocused = prompt.length > 0

  return (
    <div className="relative overflow-hidden">

      <div className="relative flex flex-col items-center pt-16 pb-6 px-6">
        <h1 className="text-[36px] font-display font-bold tracking-tight mb-2 text-center animate-fade-in-up stagger-1">Forge Your Prototype</h1>
        <p className="text-text-2 text-[15px] mb-8 text-center animate-fade-in-up stagger-2">Describe your application or website in natural language. AI builds the structured layout, copy, and components.</p>

        {/* Prompt card - gradient border wrapper */}
        <div className={`w-full max-w-[680px] rounded-lg border transition-colors ${isFocused ? 'border-border-hover' : 'border-border-default hover:border-border-hover'}`}>
          <div className="bg-bg-1 rounded-lg overflow-hidden">
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  generate(prompt)
                }
              }}
              rows={3}
              aria-label="Describe the app or website you want to prototype"
              placeholder="A landing page for a modern fitness app with dark theme..."
              className="w-full px-5 pt-5 pb-3 bg-transparent text-text-0 text-[14px] placeholder:text-text-3 resize-none leading-relaxed"
            />

            {/* Bottom bar */}
            <div className="flex flex-wrap items-center justify-between gap-y-2 px-4 pb-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5 animate-fade-in stagger-4">
                {suggestions.map((s) => (
                  <button
                    key={s.label}
                    onClick={() => { setPrompt(s.prompt); textareaRef.current?.focus() }}
                    className="px-2.5 py-1 rounded-full whitespace-nowrap text-text-3 text-[11px] border border-border-default hover:text-text-0 hover:bg-bg-3 hover:border-border-hover transition-all"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-auto">
                <label className="flex items-center gap-1.5 text-[11px] text-text-3">
                  <span className="hidden sm:inline">Direction</span>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value)}
                    aria-label="Design direction"
                    title={DESIGN_DIRECTIONS.find((d) => d.id === direction)?.summary ?? 'Pick a direction that suits the prompt, different on each run'}
                    className="bg-bg-2 border border-border-default rounded-md px-2 py-1.5 text-[11.5px] text-text-1"
                  >
                    <option value="auto">Auto (varies each run)</option>
                    {DESIGN_DIRECTIONS.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </label>
                {prompt.trim() && (
                  <span className="text-[10px] text-text-3 hidden sm:inline">
                    {navigator.platform?.includes('Mac') ? '\u2318' : 'Ctrl'}+Enter
                  </span>
                )}
                <button
                  onClick={() => generate(prompt)}
                  disabled={!prompt.trim()}
                  data-testid="generate-button"
                  title={usesStitch ? 'Generate with UI UX Enhancer (Google Stitch)' : undefined}
                  className="px-5 py-2.5 rounded-md whitespace-nowrap bg-indigo-600 text-white text-[13px] font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-30 disabled:cursor-not-allowed inline-flex items-center gap-2"
                >
                  {buttonLabel}
                </button>
              </div>
            </div>

            {/* Engine row: which engine runs, device, reference image, compare */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 border-t border-border-subtle text-[11.5px] text-text-3">
              <label className="flex items-center gap-1.5">
                Engine
                <select
                  value={engine}
                  onChange={(e) => setEngine(e.target.value as EngineMode)}
                  aria-label="Design engine"
                  className="bg-bg-2 border border-border-default rounded-md px-2 py-1 text-[11.5px] text-text-1"
                >
                  {(Object.keys(ENGINE_MODE_LABELS) as EngineMode[]).map((m) => (
                    <option key={m} value={m}>{ENGINE_MODE_LABELS[m]}</option>
                  ))}
                </select>
              </label>
              {engine !== 'gemini' && (
                <label className="flex items-center gap-1.5">
                  Screen
                  <select value={device} onChange={(e) => setDevice(e.target.value as StitchDeviceType)} aria-label="Device type for UI UX Enhancer" className="bg-bg-2 border border-border-default rounded-md px-2 py-1 text-[11.5px] text-text-1">
                    {STITCH_DEVICE_TYPES.map((d) => (
                      <option key={d} value={d}>{d === 'AGNOSTIC' ? 'Any device' : d.charAt(0) + d.slice(1).toLowerCase()}</option>
                    ))}
                  </select>
                </label>
              )}
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label="Reference image file" onChange={(e) => { attach(e.target.files?.[0]); e.target.value = '' }} />
              {image ? (
                <span className="flex items-center gap-1.5 rounded-md border border-border-default bg-bg-2 pl-1 pr-1.5 py-0.5">
                  <img src={image.preview} alt="" className="w-6 h-6 rounded-sm object-cover" />
                  <span className="text-text-1 max-w-[140px] truncate">{image.name}</span>
                  <button type="button" onClick={() => setImage(null)} aria-label="Remove reference image" className="text-text-3 hover:text-text-0 px-0.5">
                    <X size={11} />
                  </button>
                </span>
              ) : (
                <button type="button" onClick={() => fileRef.current?.click()} className="px-2 py-1 rounded-md border border-border-default hover:text-text-0 hover:bg-bg-3">
                  Add reference image
                </button>
              )}
              <label className="flex items-center gap-1.5 cursor-pointer select-none" title="Runs UI UX Enhancer and Gemini at the same time so you can pick one">
                <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} className="accent-[#4f8cff]" />
                Compare both engines
              </label>
              <span className="ml-auto" aria-live="polite">
                {stitch === null ? (
                  <span className="inline-block w-28 h-3 rounded bg-bg-3 animate-pulse align-middle" aria-label="Checking UI UX Enhancer" />
                ) : stitch.configured ? (
                  <span className="text-text-2">UI UX Enhancer ready</span>
                ) : (
                  <span title={stitch.error}>{stitch.backend ? 'UI UX Enhancer not set up (STITCH_API_KEY missing)' : 'UI UX Enhancer backend unavailable'}</span>
                )}
              </span>
            </div>
            {image && engine === 'stitch' && !compare && (
              <p className="px-4 pb-2.5 text-[11.5px] text-status-yellow">The Stitch API accepts text prompts only, so a reference image is read by Gemini. Choose Auto or Gemini to use the image.</p>
            )}
            {image && engine !== 'stitch' && (
              <p className="px-4 pb-2.5 text-[11.5px] text-text-3">Image-to-UI is handled by Gemini (the Stitch API takes text prompts only). The image is sent to Google's Gemini API and is not stored by ProtoForge.</p>
            )}
          </div>
        </div>

        {/* Secondary Workflow Options: Blank Canvas & Optional Starters */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[12px]">
          <button
            onClick={startBlank}
            className="px-3.5 py-1.5 rounded-lg border border-border-default hover:border-indigo-500/40 bg-bg-2 text-text-2 hover:text-text-0 transition-all font-medium shadow-xs"
          >
            Start from Blank Canvas
          </button>
          <span className="text-border-default">•</span>
          <button
            onClick={() => setShowTemplates(!showTemplates)}
            className="text-text-3 hover:text-indigo-400 transition-colors font-medium flex items-center gap-1.5 py-1"
          >
            <span>{showTemplates ? 'Hide Starter Templates' : 'Browse Optional Starter Templates'}</span>
            <span className="text-[9px] font-mono">{showTemplates ? '▲' : '▼'}</span>
          </button>
        </div>

        {/* Optional Starter Templates Drawer */}
        {showTemplates && (
          <div className="w-full max-w-[680px] mt-4 p-4 rounded-lg bg-bg-1/80 border border-border-default animate-fade-in-up">
            <div className="text-[10.5px] font-mono text-text-3 uppercase tracking-wider mb-3 flex items-center justify-between">
              <span>Optional Baseline Starters (Click to load directly)</span>
              <span>4 Presets</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              {templateMeta.map((tpl) => {
                const rgb = hexToRgb(tpl.accent)
                const Icon = templateIcons[tpl.icon] || Layers
                return (
                  <button
                    key={tpl.id}
                    onClick={() => startFromTemplate(tpl.id, tpl.name)}
                    className="group relative bg-bg-2 border border-border-default rounded-xl p-3 text-left transition-all hover:border-indigo-500/40 active:scale-[0.97]"
                  >
                    <div
                      className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
                      style={{ background: `rgba(${rgb}, 0.06)` }}
                    />
                    <div className="relative">
                      <div className="flex items-center gap-2 mb-2">
                        <div
                          className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-all opacity-80 group-hover:opacity-100"
                          style={{ background: `rgba(${rgb}, 0.12)`, color: tpl.accent }}
                        >
                          <Icon size={12} />
                        </div>
                        <div className="text-[12px] font-semibold text-text-0">{tpl.name}</div>
                      </div>
                      <div className="text-[10px] text-text-2 leading-tight line-clamp-2">{tpl.description}</div>
                      <div className="mt-2 flex items-center gap-1 text-[9.5px] text-text-3 font-mono">
                        <Layers size={9} />
                        {tpl.blockCount} blocks
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Engine Status / API Key Hint */}
        <div className="mt-4 flex flex-col items-center gap-1 text-[11px] text-text-3">
          {primaryProvider ? (
            <span className="text-indigo-400 font-mono text-[11px] flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse" />
              {engine !== 'gemini' ? 'Backup: ' : ''}{providerLabel(primaryProvider.id)} · {primaryProvider.model}
              {activeProviders.length > 1 ? ` (+${activeProviders.length - 1} fallback${activeProviders.length > 2 ? 's' : ''})` : ''}
            </span>
          ) : (
            <p className="text-text-3 text-[11px] text-center">
              No AI key configured: prototypes will use the offline rule-based synthesizer.{' '}
              <NavLink to="/settings" className="text-indigo-400 hover:text-indigo-300 font-medium underline transition-colors">
                Add an AI provider key
              </NavLink>
              {' '}for live cloud LLM generation.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function ProjectCard({ project }: { project: Project }) {
  const navigate = useNavigate()
  const renameProject = useProjectsStore((s) => s.renameProject)
  const deleteProject = useProjectsStore((s) => s.deleteProject)
  const duplicateProject = useProjectsStore((s) => s.duplicateProject)
  const setConfig = useConfigStore((s) => s.setConfig)
  const setActiveProject = useEditorStore((s) => s.setActiveProject)
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [name, setName] = useState(project.name)
  const inputRef = useRef<HTMLInputElement>(null)
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  useEffect(() => {
    return () => { if (confirmTimer.current) clearTimeout(confirmTimer.current) }
  }, [])

  function commitRename() {
    const trimmed = name.trim()
    if (trimmed && trimmed !== project.name) {
      renameProject(project.id, trimmed)
    } else {
      setName(project.name)
    }
    setEditing(false)
  }

  function openProject() {
    setActiveProject(project.id)
    setConfig(project.config || defaultConfig)
    navigate('/editor')
  }

  function handleDelete(e: React.MouseEvent) {
    e.stopPropagation()
    if (confirming) {
      deleteProject(project.id)
    } else {
      setConfirming(true)
      confirmTimer.current = setTimeout(() => setConfirming(false), 2000)
    }
  }

  const accent = projectAccent(project)
  const rgb = hexToRgb(accent)
  const layout = projectHash(project.name) % 3

  return (
    <div
      onClick={openProject}
      className="group bg-bg-1 border border-border-default rounded-xl overflow-hidden cursor-pointer card-lift hover:border-border-hover hover:card-lift-hover"
    >
      {/* Thumbnail */}
      <div className="h-32 bg-bg-2 relative overflow-hidden">

        {/* Action buttons */}
        <div className="absolute top-2 right-2 z-10 flex gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); duplicateProject(project.id); toast('Project duplicated') }}
            aria-label={`Duplicate ${project.name}`}
            className="p-1.5 rounded-md border bg-bg-0/80 border-border-default text-text-3 opacity-0 group-hover:opacity-100 hover:text-green hover:border-green/30 transition-all"
          >
            <Copy size={12} />
          </button>
          <button
            onClick={handleDelete}
            aria-label={confirming ? `Confirm delete ${project.name}` : `Delete ${project.name}`}
            className={`rounded-md border transition-all ${
              confirming
                ? 'px-2 py-1 bg-status-red/90 border-status-red text-white text-[10px] font-medium opacity-100'
                : 'p-1.5 bg-bg-0/80 border-border-default text-text-3 opacity-0 group-hover:opacity-100 hover:text-status-red hover:border-status-red/30'
            }`}
          >
            {confirming ? 'Delete?' : <Trash2 size={12} />}
          </button>
        </div>

        {/* Wireframe - varies by project name hash */}
        <div className="absolute inset-3 flex flex-col gap-1.5 p-2.5">
          {layout === 0 && (
            <>
              <div className="h-2 rounded-sm w-2/3" style={{ background: `rgba(${rgb}, 0.15)` }} />
              <div className="h-1.5 bg-bg-4/40 rounded-sm w-1/2" />
              <div className="flex gap-1.5 mt-auto">
                <div className="flex-1 h-6 rounded" style={{ background: `rgba(${rgb}, 0.07)` }} />
                <div className="flex-1 h-6 rounded" style={{ background: `rgba(${rgb}, 0.07)` }} />
                <div className="flex-1 h-6 rounded" style={{ background: `rgba(${rgb}, 0.07)` }} />
              </div>
            </>
          )}
          {layout === 1 && (
            <>
              <div className="flex gap-2 flex-1">
                <div className="flex-1 flex flex-col gap-1">
                  <div className="h-2 rounded-sm w-3/4" style={{ background: `rgba(${rgb}, 0.15)` }} />
                  <div className="h-1.5 bg-bg-4/40 rounded-sm w-full" />
                  <div className="h-1.5 bg-bg-4/40 rounded-sm w-2/3" />
                  <div className="h-4 rounded w-1/2 mt-auto" style={{ background: `rgba(${rgb}, 0.12)` }} />
                </div>
                <div className="w-16 rounded" style={{ background: `rgba(${rgb}, 0.06)` }} />
              </div>
            </>
          )}
          {layout === 2 && (
            <>
              <div className="flex justify-center mt-1">
                <div className="h-2 rounded-sm w-1/3" style={{ background: `rgba(${rgb}, 0.15)` }} />
              </div>
              <div className="flex justify-center">
                <div className="h-1.5 bg-bg-4/40 rounded-sm w-2/3" />
              </div>
              <div className="flex gap-1 mt-auto justify-center">
                <div className="w-12 h-4 rounded" style={{ background: `rgba(${rgb}, 0.12)` }} />
                <div className="w-12 h-4 rounded bg-bg-4/30" />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="px-4 py-3">
        {editing ? (
          <input
            ref={inputRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename()
              if (e.key === 'Escape') { setName(project.name); setEditing(false) }
            }}
            onClick={(e) => e.stopPropagation()}
            className="text-[13px] font-semibold mb-1 bg-transparent border-b border-green outline-none w-full"
          />
        ) : (
          <div
            className="text-[13px] font-semibold mb-1 transition-colors text-text-0 flex items-center gap-1.5 group/name"
            onDoubleClick={(e) => { e.stopPropagation(); setEditing(true) }}
            title="Double-click to rename"
          >
            <span className="truncate">{project.name}</span>
            <Pencil size={10} className="text-text-3 opacity-0 group-hover:opacity-100 group-hover/name:opacity-60 transition-opacity shrink-0" />
          </div>
        )}
        <div className="text-[10.5px] text-text-2 flex items-center gap-2">
          <span className="flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                project.status === 'published' ? 'bg-green' : 'bg-status-yellow'
              }`}
            />
            {project.status === 'published' ? 'Published' : 'Draft'}
          </span>
          <span className="text-text-3">{project.updatedAt}</span>
        </div>
      </div>
    </div>
  )
}

export function Dashboard() {
  const projects = useProjectsStore((s) => s.projects)
  const [filter, setFilter] = useState<Filter>('All')
  const [search, setSearch] = useState('')

  const filtered = projects.filter((p) => {
    if (filter === 'Published' && p.status !== 'published') return false
    if (filter === 'Drafts' && p.status !== 'draft') return false
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  return (
    <div className="h-full overflow-y-auto">
      <PromptSection />

      {/* Projects section */}
      {projects.length > 0 && (
        <>
          <div className="px-4 md:px-12 pt-4">
            <div className="border-t border-border-subtle" />
          </div>

          <div className="px-4 md:px-12 pt-5 flex flex-col sm:flex-row gap-2 items-start sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-[13px] font-semibold text-text-1 animate-fade-in">
                Your projects
                <span className="text-text-3 font-normal ml-1.5">({projects.length})</span>
              </h2>
              <div className="flex gap-1">
                {filters.map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-2.5 py-1 rounded-full text-[11px] transition-all ${
                      filter === f
                        ? 'text-text-0 bg-bg-3 border border-border-default'
                        : 'text-text-2 border border-transparent hover:text-text-1 hover:bg-bg-2'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="relative">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-3"
              />
              <input
                type="text"
                placeholder="Search..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-7 pr-3 py-1.5 rounded-md border border-border-default bg-bg-2 text-text-0 text-[12px] w-44 outline-none focus:border-green placeholder:text-text-3"
              />
            </div>
          </div>

          {filtered.length > 0 ? (
            <div className="px-4 md:px-12 pt-4 pb-12 grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3.5">
              {filtered.map((p, i) => (
                <div key={p.id} className="animate-fade-in-up" style={{ animationDelay: `${i * 50}ms` }}>
                  <ProjectCard project={p} />
                </div>
              ))}
            </div>
          ) : (
            <div className="px-4 md:px-12 pt-8 pb-12 flex flex-col items-center text-center">
              <FolderOpen size={28} className="text-text-3 mb-2" />
              <p className="text-text-2 text-[13px]">No projects match your filter</p>
              <button
                onClick={() => { setFilter('All'); setSearch('') }}
                className="mt-2 text-green text-[12px] hover:text-green-dim transition-colors"
              >
                Clear filters
              </button>
            </div>
          )}
        </>
      )}
      <footer className="px-4 md:px-12 py-6 text-[11px] text-text-3 flex gap-4">
        <NavLink to="/terms" className="hover:text-text-1 underline-offset-2 hover:underline">Terms of Service</NavLink>
        <NavLink to="/privacy" className="hover:text-text-1 underline-offset-2 hover:underline">Privacy Policy</NavLink>
      </footer>
    </div>
  )
}
