import { useEffect, useReducer } from 'react'
import { Check, X } from '@/lib/ui-icons'
import { useEditorStore } from '@/store/editorStore'
import { ENGINE_NAMES, type EngineStatus } from '@/lib/design-engine'

type OverlayState = { elapsed: number; showAfterFade: boolean }
type OverlayAction = { type: 'start' } | { type: 'tick' } | { type: 'hide' }

function overlayReducer(state: OverlayState, action: OverlayAction): OverlayState {
  switch (action.type) {
    case 'start':
      return { elapsed: 0, showAfterFade: true }
    case 'tick':
      return state.showAfterFade ? { ...state, elapsed: state.elapsed + 1 } : state
    case 'hide':
      return { ...state, showAfterFade: false }
    default:
      return state
  }
}

/** The real phases each engine reports; the overlay only marks what has actually happened. */
const STITCH_PHASES: { phase: EngineStatus['phase'][]; label: string }[] = [
  { phase: ['checking'], label: 'Checking UI UX Enhancer is set up' },
  { phase: ['generating', 'retrying'], label: 'Stitch is generating the screen' },
  { phase: ['polling'], label: 'Waiting for Stitch to finish' },
  { phase: ['importing'], label: 'Converting it into editable elements' },
]

function formatTime(s: number) {
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`
}

export function GenerationOverlay() {
  const isGenerating = useEditorStore((s) => s.isGenerating)
  const status = useEditorStore((s) => s.generationStatus)
  const options = useEditorStore((s) => s.generationOptions)
  const clearGeneration = useEditorStore((s) => s.clearGeneration)
  const [{ elapsed, showAfterFade }, dispatch] = useReducer(overlayReducer, { elapsed: 0, showAfterFade: false })

  useEffect(() => {
    if (isGenerating) {
      dispatch({ type: 'start' })
      const timer = setInterval(() => dispatch({ type: 'tick' }), 1000)
      return () => clearInterval(timer)
    }
    const timer = setTimeout(() => dispatch({ type: 'hide' }), 600)
    return () => clearTimeout(timer)
  }, [isGenerating])

  const visible = isGenerating || showAfterFade
  const fading = !isGenerating && showAfterFade
  if (!visible) return null

  const engine = status?.engine
  const stitchIndex = engine === 'stitch' ? STITCH_PHASES.findIndex((p) => status && p.phase.includes(status.phase)) : -1
  const title = options.compare
    ? 'Generating with both engines'
    : engine
      ? `Generating with ${ENGINE_NAMES[engine]}`
      : 'Starting generation'

  return (
    <div className={`absolute inset-0 z-50 flex items-center justify-center transition-opacity duration-600 ${fading ? 'opacity-0 pointer-events-none' : 'opacity-100'}`} aria-hidden={fading || undefined}>
      <div className="absolute inset-0 bg-bg-0/95" />
      <div className="relative flex flex-col items-center gap-6 max-w-md px-8 w-full" role="status" aria-live="polite">
        {/* Skeleton of the screen being built */}
        <div className="relative w-[220px] h-[140px] rounded-md border border-border-default bg-bg-1 overflow-hidden" aria-hidden="true">
          <div className="absolute top-0 left-0 right-0 h-4 bg-bg-3 flex items-center px-2 gap-1">
            <div className="w-6 h-1.5 rounded-sm bg-bg-5 animate-pulse" />
            <div className="flex-1" />
            <div className="w-3 h-1.5 rounded-sm bg-bg-4" />
            <div className="w-3 h-1.5 rounded-sm bg-bg-4" />
          </div>
          <div className="absolute top-6 left-3 right-3 space-y-1.5">
            <div className="h-2 w-16 rounded-sm bg-bg-4 animate-pulse" />
            <div className="h-4 w-full rounded-sm bg-bg-3 animate-pulse" />
            <div className="h-2 w-3/4 rounded-sm bg-bg-3 animate-pulse" />
            <div className="h-3 w-12 rounded-sm bg-bg-4 animate-pulse" />
          </div>
          <div className="absolute bottom-2 left-3 right-3 grid grid-cols-[2fr_1fr] gap-1.5">
            <div className="h-9 rounded-sm bg-bg-3 animate-pulse" />
            <div className="h-9 rounded-sm bg-bg-3 animate-pulse" />
          </div>
        </div>

        <div className="text-center">
          <p className="text-text-0 text-[16px] font-display font-semibold mb-1 tracking-tight">{title}</p>
          <p className="text-text-2 text-[12.5px] min-h-[18px]">{status?.message ?? 'Preparing the request.'}</p>
          <p className="text-text-3 text-[12px] tabular-nums mt-1">{formatTime(elapsed)}</p>
        </div>

        {engine === 'stitch' && (
          <ol className="w-full space-y-1.5" aria-label="Progress">
            {STITCH_PHASES.map((p, i) => {
              const state = i < stitchIndex ? 'done' : i === stitchIndex ? 'active' : 'todo'
              return (
                <li key={p.label} className="flex items-center gap-2.5 text-[12px]">
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center text-[9px] ${
                      state === 'done' ? 'bg-green/20 border-green/50 text-green' : state === 'active' ? 'border-green text-green' : 'border-border-default text-text-3'
                    }`}
                    aria-hidden="true"
                  >
                    {state === 'done' ? <Check size={9} /> : i + 1}
                  </span>
                  <span className={state === 'todo' ? 'text-text-3' : state === 'active' ? 'text-text-0' : 'text-text-2'}>
                    {p.label}
                    {state === 'active' && p.phase.includes('polling') && status?.attempt ? ` (check ${status.attempt} of ${status.maxAttempts})` : ''}
                  </span>
                </li>
              )
            })}
          </ol>
        )}
        {engine === 'stitch' && <p className="text-[11px] text-text-3 text-center">Stitch usually takes one to three minutes per screen.</p>}
        {status?.phase === 'fallback' && <p className="text-[11.5px] text-status-yellow text-center">Backup engine in use. The result will be labelled as Gemini output.</p>}

        <button
          onClick={() => clearGeneration()}
          className="px-4 py-2 rounded-md bg-bg-2 text-text-2 text-[12px] border border-border-default hover:bg-bg-3 hover:text-text-0 inline-flex items-center gap-1.5"
        >
          <X size={12} />
          Cancel
        </button>
      </div>
    </div>
  )
}
