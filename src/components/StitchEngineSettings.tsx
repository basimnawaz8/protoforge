import { useEffect, useState } from 'react'
import { getEngineMode, setEngineMode, ENGINE_MODE_EVENT, type EngineMode } from '@/lib/design-engine'
import { checkStitchStatus, type StitchStatus } from '@/lib/stitch-client'

/**
 * On/off switch for UI UX Enhancer (Google Stitch). On is the default and makes
 * Stitch the first engine for every new design. "Stitch only" removes the
 * Gemini fallback entirely. Off sends everything to the Gemini engine.
 */
export function StitchEngineSettings() {
  const [mode, setMode] = useState<EngineMode>(() => getEngineMode())
  const [status, setStatus] = useState<StitchStatus | null>(null)

  useEffect(() => {
    const c = new AbortController()
    checkStitchStatus(c.signal, 0).then(setStatus).catch(() => undefined)
    const sync = () => setMode(getEngineMode())
    window.addEventListener(ENGINE_MODE_EVENT, sync)
    return () => {
      c.abort()
      window.removeEventListener(ENGINE_MODE_EVENT, sync)
    }
  }, [])

  const on = mode !== 'gemini'
  const change = (m: EngineMode) => {
    setMode(m)
    setEngineMode(m)
  }

  return (
    <div className="rounded-lg border border-border-default bg-bg-1 p-4 flex flex-col gap-3" data-testid="stitch-engine-settings">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-[13px] font-semibold text-text-0">UI UX Enhancer (Google Stitch)</div>
          <p className="text-[12px] text-text-2 mt-0.5">
            When on, every new design is created in Stitch first and imported as editable elements. Gemini is only used if Stitch fails, unless you choose Stitch only.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="UI UX Enhancer on or off"
          onClick={() => change(on ? 'gemini' : 'auto')}
          className={`relative shrink-0 w-10 h-[22px] rounded-full border transition-colors ${on ? 'bg-green border-green' : 'bg-bg-3 border-border-default'}`}
        >
          <span className={`absolute top-[2px] w-4 h-4 rounded-full bg-bg-0 transition-all ${on ? 'left-[20px]' : 'left-[2px]'}`} />
        </button>
      </div>
      {on && (
        <fieldset className="flex flex-col gap-1.5 text-[12px] text-text-1">
          <legend className="text-[11px] text-text-3 mb-1">If Stitch fails or hits its usage limit</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="stitch-fallback" checked={mode === 'auto'} onChange={() => change('auto')} />
            Use Gemini as the backup and label the result as Gemini
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="stitch-fallback" checked={mode === 'stitch'} onChange={() => change('stitch')} />
            Stitch only: show the error, never use Gemini
          </label>
        </fieldset>
      )}
      <p className="text-[11.5px]" aria-live="polite">
        {status === null ? (
          <span className="inline-block w-40 h-3 rounded bg-bg-3 animate-pulse align-middle" aria-label="Checking UI UX Enhancer" />
        ) : status.configured ? (
          <span className="text-text-2">Stitch key found on the server.</span>
        ) : (
          <span className="text-status-yellow">{status.backend ? 'No STITCH_API_KEY on the server. Add it to .env.local and restart the dev server.' : 'The /api/stitch backend is not available on this host.'}</span>
        )}
      </p>
      <p className="text-[11px] text-text-3">Element, section and theme edits in the AI tab always use Gemini, because Stitch's API only edits whole screens. Whole-page redesigns go to Stitch when this is on.</p>
    </div>
  )
}
