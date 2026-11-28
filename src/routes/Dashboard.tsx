import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Search, Sparkles, Trash2, FolderOpen, Copy, Pencil, Layers, Briefcase, UtensilsCrossed, Building2, BookOpen } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useProjectsStore, type Project } from '@/store/projectsStore'
import { useConfigStore, defaultConfig } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { hexToRgb } from '@/lib/theme-presets'
import { templateMeta, buildTemplate } from '@/lib/templates'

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
  const [showTemplates, setShowTemplates] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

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
    editorSetGenerating(trimmed)
    navigate('/editor')
  }

  const hasGeminiKey = !!(localStorage.getItem('protoforge-gemini-key') || localStorage.getItem('openpage-gemini-key'))
  const isFocused = prompt.length > 0

  return (
    <div className="relative overflow-hidden">
      {/* Ambient glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[30%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-indigo-500/[0.12] rounded-full blur-[150px]" />
      </div>

      <div className="relative flex flex-col items-center pt-16 pb-6 px-6">
        <h1 className="text-[36px] font-display font-bold tracking-tight mb-2 text-center animate-fade-in-up stagger-1">Forge Your Prototype</h1>
        <p className="text-text-2 text-[15px] mb-8 text-center animate-fade-in-up stagger-2">Describe your application or website in natural language. AI builds the structured layout, copy, and components.</p>

        {/* Prompt card - gradient border wrapper */}
        <div className={`w-full max-w-[680px] rounded-2xl p-px transition-all duration-300 animate-scale-in stagger-3 ${
          isFocused
            ? 'bg-gradient-to-b from-indigo-500/50 via-indigo-500/25 to-indigo-500/5 shadow-[0_0_80px_rgba(79,70,229,0.2)]'
            : 'bg-gradient-to-b from-border-hover via-border-default to-border-subtle shadow-[0_0_60px_rgba(79,70,229,0.08)] hover:from-indigo-500/30 hover:via-indigo-500/15 hover:to-indigo-500/5 hover:shadow-[0_0_80px_rgba(79,70,229,0.15)]'
        }`}>
          <div className="bg-bg-1 rounded-[15px] overflow-hidden">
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
              placeholder="A landing page for a modern fitness app with dark theme..."
              className="w-full px-5 pt-5 pb-3 bg-transparent text-text-0 text-[14px] placeholder:text-text-3 resize-none leading-relaxed"
            />

            {/* Bottom bar */}
            <div className="flex items-center justify-between px-4 pb-3 pt-1">
              <div className="flex items-center gap-1.5 animate-fade-in stagger-4">
                {suggestions.map((s) => (
                  <button
                    key={s.label}
                    onClick={() => { setPrompt(s.prompt); textareaRef.current?.focus() }}
                    className="px-2.5 py-1 rounded-full text-text-3 text-[11px] border border-border-default hover:text-text-0 hover:bg-bg-3 hover:border-border-hover transition-all"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-3">
                {prompt.trim() && (
                  <span className="text-[10px] text-text-3 hidden sm:inline">
                    {navigator.platform?.includes('Mac') ? '\u2318' : 'Ctrl'}+Enter
                  </span>
                )}
                <button
                  onClick={() => generate(prompt)}
                  disabled={!prompt.trim()}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-[13px] font-semibold hover:bg-indigo-700 active:scale-[0.97] transition-all disabled:opacity-20 disabled:cursor-not-allowed inline-flex items-center gap-2 shadow-[0_4px_20px_rgba(79,70,229,0.35)] hover:shadow-[0_4px_25px_rgba(79,70,229,0.45)]"
                >
                  <Sparkles size={14} />
                  Forge Prototype
                </button>
              </div>
            </div>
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
          <div className="w-full max-w-[680px] mt-4 p-4 rounded-2xl bg-bg-1/80 border border-border-default animate-fade-in-up">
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
          {hasGeminiKey ? (
            <span className="text-indigo-400 font-mono text-[11px] flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse" />
              Gemini 2.0 Flash Reasoning Active
            </span>
          ) : (
            <p className="text-text-3 text-[11px] text-center">
              Powered by ProtoForge AI Design Engine.{' '}
              <NavLink to="/settings" className="text-indigo-400 hover:text-indigo-300 font-medium underline transition-colors">
                Add a Gemini API key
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

  const accent = projectAccent(project)
  const rgb = hexToRgb(accent)
  const blockCount = project.config?.blocks?.length ?? 0

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  function handleOpen() {
    setActiveProject(project.id)
    if (project.config) setConfig(project.config)
    navigate('/editor')
  }

  function handleSaveRename() {
    const trimmed = name.trim()
    if (trimmed && trimmed !== project.name) {
      renameProject(project.id, trimmed)
    } else {
      setName(project.name)
    }
    setEditing(false)
  }

  function handleDuplicate(e: React.MouseEvent) {
    e.stopPropagation()
    duplicateProject(project.id)
    toast.success('Project duplicated')
  }

  function handleDelete(e: React.MouseEvent) {
    e.stopPropagation()
    if (!confirming) {
      setConfirming(true)
      return
    }
    deleteProject(project.id)
    toast.success('Project deleted')
  }

  const updatedDate = new Date(project.updatedAt).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })

  return (
    <div
      onClick={handleOpen}
      onMouseLeave={() => setConfirming(false)}
      className="group relative bg-bg-1 border border-border-default rounded-xl overflow-hidden cursor-pointer transition-all duration-200 hover:border-border-hover card-lift hover:card-lift-hover active:scale-[0.98]"
    >
      {/* Thumbnail area with accent wireframe */}
      <div className="h-32 bg-bg-2 relative overflow-hidden flex items-center justify-center border-b border-border-default">
        {/* Ambient gradient */}
        <div
          className="absolute inset-0 opacity-40 group-hover:opacity-70 transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle at 50% 30%, rgba(${rgb}, 0.25) 0%, transparent 70%)`,
          }}
        />

        {/* Mini wireframe preview */}
        <div className="relative w-44 h-24 rounded-md border border-border-default bg-bg-1/90 shadow-sm p-2 flex flex-col gap-1.5 overflow-hidden">
          {/* Header wire */}
          <div className="flex items-center justify-between">
            <div className="w-5 h-1.5 rounded-sm" style={{ background: accent, opacity: 0.8 }} />
            <div className="flex gap-1">
              <div className="w-3 h-1 rounded-sm bg-text-3/30" />
              <div className="w-3 h-1 rounded-sm bg-text-3/30" />
            </div>
          </div>
          {/* Hero wire */}
          <div className="flex-1 flex flex-col items-center justify-center gap-1 py-1">
            <div className="w-20 h-2 rounded-sm bg-text-0/40" />
            <div className="w-28 h-1.5 rounded-sm bg-text-3/30" />
            <div className="w-8 h-2 rounded-sm mt-0.5" style={{ background: accent, opacity: 0.6 }} />
          </div>
          {/* Blocks wire */}
          <div className="flex gap-1">
            <div className="flex-1 h-3 rounded-sm bg-bg-3/60" />
            <div className="flex-1 h-3 rounded-sm bg-bg-3/60" />
            <div className="flex-1 h-3 rounded-sm bg-bg-3/60" />
          </div>
        </div>

        {/* Hover overlay with action */}
        <div className="absolute inset-0 bg-bg-0/40 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-2">
          <span className="px-3 py-1.5 rounded-lg bg-bg-1 text-text-0 text-[12px] font-medium border border-border-default shadow-sm">
            Open Editor &rarr;
          </span>
        </div>
      </div>

      {/* Info area */}
      <div className="p-3.5">
        <div className="flex items-start justify-between gap-2 mb-1.5">
          {editing ? (
            <input
              ref={inputRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={handleSaveRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveRename()
                if (e.key === 'Escape') { setName(project.name); setEditing(false) }
              }}
              onClick={(e) => e.stopPropagation()}
              className="text-[13px] font-semibold text-text-0 bg-bg-2 border border-border-default rounded px-1.5 py-0.5 -ml-1.5 w-full outline-none focus:border-indigo-500"
            />
          ) : (
            <h3 className="text-[13px] font-semibold text-text-0 truncate group-hover:text-indigo-400 transition-colors">
              {project.name}
            </h3>
          )}

          {/* Quick actions (visible on hover) */}
          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150 shrink-0">
            <button
              onClick={(e) => { e.stopPropagation(); setEditing(true) }}
              className="p-1 rounded text-text-3 hover:text-text-1 hover:bg-bg-3 transition-colors"
              title="Rename"
            >
              <Pencil size={12} />
            </button>
            <button
              onClick={handleDuplicate}
              className="p-1 rounded text-text-3 hover:text-text-1 hover:bg-bg-3 transition-colors"
              title="Duplicate"
            >
              <Copy size={12} />
            </button>
            <button
              onClick={handleDelete}
              className={`p-1 rounded transition-colors ${
                confirming
                  ? 'text-status-red bg-status-red/10'
                  : 'text-text-3 hover:text-status-red hover:bg-status-red/10'
              }`}
              title={confirming ? 'Click again to delete' : 'Delete'}
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>

        {/* Metadata */}
        <div className="flex items-center justify-between text-[11px] text-text-3">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1">
              <Layers size={10} />
              {blockCount} {blockCount === 1 ? 'block' : 'blocks'}
            </span>
            <span>&bull;</span>
            <span>{updatedDate}</span>
          </div>

          {/* Status dot */}
          <div className="flex items-center gap-1.5">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: accent }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function ProjectsGrid() {
  const projects = useProjectsStore((s) => s.projects)
  const addProject = useProjectsStore((s) => s.addProject)
  const setActiveProject = useEditorStore((s) => s.setActiveProject)
  const setConfig = useConfigStore((s) => s.setConfig)
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('All')

  const filtered = projects.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase())
    return matchesSearch
  })

  function handleNewBlank() {
    const id = addProject('Untitled Project')
    setActiveProject(id)
    setConfig(defaultConfig)
    navigate('/editor')
  }

  return (
    <div className="max-w-[1200px] mx-auto px-6 pb-16">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <h2 className="text-[16px] font-display font-semibold text-text-0">Projects</h2>
          <span className="px-2 py-0.5 rounded-full bg-bg-2 text-text-3 text-[11px] font-mono">
            {projects.length}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Search */}
          <div className="relative flex-1 sm:w-56">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Search projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-7 pr-3 py-1.5 rounded-lg border border-border-default bg-bg-2 text-text-0 text-[12px] outline-none focus:border-border-hover placeholder:text-text-3 transition-colors"
            />
          </div>

          {/* Filter pills */}
          <div className="flex items-center rounded-lg border border-border-default bg-bg-2 p-0.5 text-[11px]">
            {filters.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  filter === f
                    ? 'bg-bg-1 text-text-0 font-medium shadow-xs'
                    : 'text-text-3 hover:text-text-2'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      ) : projects.length > 0 ? (
        <div className="py-16 text-center text-text-3 text-[13px]">
          No projects match &ldquo;{search}&rdquo;
        </div>
      ) : (
        /* Empty state */
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-12 h-12 rounded-xl bg-bg-2 border border-border-default flex items-center justify-center mb-4 text-text-3">
            <FolderOpen size={20} />
          </div>
          <h3 className="text-[15px] font-display font-semibold text-text-0 mb-1">No projects yet</h3>
          <p className="text-text-2 text-[13px] max-w-sm mb-6">Create your first prototype by describing it in the prompt above, or start from scratch.</p>
          <button
            onClick={handleNewBlank}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-[13px] font-semibold hover:bg-indigo-700 transition-all inline-flex items-center gap-1.5 shadow-sm"
          >
            Start from scratch
          </button>
        </div>
      )}
    </div>
  )
}

export function Dashboard() {
  return (
    <div className="h-full overflow-y-auto">
      <PromptSection />
      <ProjectsGrid />
    </div>
  )
}
