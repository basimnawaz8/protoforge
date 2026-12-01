import { useState } from 'react'
import { ChevronUp, ChevronDown, ExternalLink, RotateCcw } from '@/lib/ui-icons'
import { toast } from 'sonner'
import {
  PROVIDERS,
  RECOMMENDED_ORDER,
  getCooldownRemainingMs,
  testProvider,
  type ProviderId,
} from '@/lib/ai-providers'
import {
  isProviderConfigured,
  isProviderEnabled,
  loadProviderSettings,
  resolveProvider,
  saveProviderSettings,
  type ProviderSettings,
} from '@/lib/ai-settings'

const inputClass =
  'w-full px-3 py-2 rounded-lg border border-border-default bg-bg-2 text-text-0 text-[12.5px] outline-none focus:border-green placeholder:text-text-3 transition-colors font-mono'

type Status = { label: string; className: string }

function statusFor(settings: ProviderSettings, id: ProviderId): Status {
  if (!isProviderEnabled(settings, id)) return { label: 'Off', className: 'bg-bg-3 text-text-3' }
  if (!isProviderConfigured(settings, id)) return { label: 'No key', className: 'bg-amber-500/10 text-amber-400' }
  if (getCooldownRemainingMs(id) > 0) return { label: 'Rate limited', className: 'bg-amber-500/10 text-amber-400' }
  return { label: 'Ready', className: 'bg-green/10 text-green' }
}

export function AiProvidersSettings() {
  const [settings, setSettings] = useState<ProviderSettings>(loadProviderSettings)
  const [revealed, setRevealed] = useState<Partial<Record<ProviderId, boolean>>>({})
  const [testing, setTesting] = useState<ProviderId | null>(null)
  const [modelOptions, setModelOptions] = useState<Partial<Record<ProviderId, string[]>>>({})

  function commit(next: ProviderSettings) {
    setSettings(next)
    saveProviderSettings(next)
  }

  function move(id: ProviderId, delta: -1 | 1) {
    const order = [...settings.order]
    const i = order.indexOf(id)
    const j = i + delta
    if (j < 0 || j >= order.length) return
    ;[order[i], order[j]] = [order[j], order[i]]
    commit({ ...settings, order })
  }

  async function handleTest(id: ProviderId) {
    setTesting(id)
    try {
      const result = await testProvider(resolveProvider(settings, id))
      if (result.models?.length) setModelOptions((m) => ({ ...m, [id]: result.models }))
      if (result.ok) toast.success(`${PROVIDERS[id].label}: ${result.message}`)
      else toast.error(`${PROVIDERS[id].label}: ${result.message}`)
    } finally {
      setTesting(null)
    }
  }

  const activeCount = settings.order.filter(
    (id) => isProviderEnabled(settings, id) && isProviderConfigured(settings, id),
  ).length
  const isRecommendedOrder = settings.order.every((id, i) => id === RECOMMENDED_ORDER[i])

  return (
    <div>
      <div className="flex items-start justify-between gap-3 mb-3">
        <p className="text-[11.5px] text-text-2 leading-relaxed">
          Providers are tried top to bottom. If one is rate-limited, errors or times out, the next one is used
          automatically. {activeCount === 0
            ? 'Add at least one free key to enable live AI generation.'
            : `${activeCount} provider${activeCount === 1 ? '' : 's'} ready.`}
        </p>
        {!isRecommendedOrder && (
          <button
            onClick={() => commit({ ...settings, order: [...RECOMMENDED_ORDER] })}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-text-2 hover:text-text-0 hover:bg-bg-3 transition-colors"
            title="Quality first, then speed"
          >
            <RotateCcw size={11} />
            Recommended order
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {settings.order.map((id, index) => {
          const info = PROVIDERS[id]
          const enabled = isProviderEnabled(settings, id)
          const status = statusFor(settings, id)
          const isOllama = info.kind === 'ollama'
          const listId = `models-${id}`

          return (
            <div
              key={id}
              className={`rounded-xl border border-border-default bg-bg-1 p-3 transition-opacity ${enabled ? '' : 'opacity-60'}`}
            >
              <div className="flex items-center gap-2">
                <span className="w-5 text-center text-[11px] font-mono text-text-3">{index + 1}</span>
                <span className="text-[13px] font-semibold text-text-0">{info.label}</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${status.className}`}>{status.label}</span>

                <div className="ml-auto flex items-center gap-0.5">
                  <button
                    onClick={() => move(id, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${info.label} up`}
                    className="p-1 rounded text-text-3 hover:text-text-0 hover:bg-bg-3 disabled:opacity-25 disabled:hover:bg-transparent"
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    onClick={() => move(id, 1)}
                    disabled={index === settings.order.length - 1}
                    aria-label={`Move ${info.label} down`}
                    className="p-1 rounded text-text-3 hover:text-text-0 hover:bg-bg-3 disabled:opacity-25 disabled:hover:bg-transparent"
                  >
                    <ChevronDown size={14} />
                  </button>
                  <button
                    role="switch"
                    aria-checked={enabled}
                    aria-label={`${enabled ? 'Disable' : 'Enable'} ${info.label}`}
                    onClick={() => commit({ ...settings, enabled: { ...settings.enabled, [id]: !enabled } })}
                    className={`ml-1.5 relative w-8 h-[18px] rounded-full transition-colors ${enabled ? 'bg-green' : 'bg-bg-4'}`}
                  >
                    <span
                      className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white transition-all ${enabled ? 'left-[16px]' : 'left-[2px]'}`}
                    />
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-text-3 mt-1 ml-7">{info.blurb}</p>

              <div className="mt-2.5 ml-7 grid gap-2 sm:grid-cols-[1fr_minmax(0,0.8fr)_auto]">
                {isOllama ? (
                  <input
                    type="text"
                    value={settings.ollamaUrl}
                    placeholder={info.baseUrl}
                    onChange={(e) => commit({ ...settings, ollamaUrl: e.target.value })}
                    aria-label="Ollama server URL"
                    className={inputClass}
                  />
                ) : (
                  <div className="flex gap-1.5 min-w-0">
                    <input
                      type={revealed[id] ? 'text' : 'password'}
                      value={settings.keys[id] ?? ''}
                      placeholder={info.keyPlaceholder}
                      onChange={(e) => commit({ ...settings, keys: { ...settings.keys, [id]: e.target.value } })}
                      aria-label={`${info.label} API key`}
                      autoComplete="off"
                      className={inputClass}
                    />
                    <button
                      onClick={() => setRevealed((r) => ({ ...r, [id]: !r[id] }))}
                      className="px-2.5 rounded-lg border border-border-default bg-bg-2 text-text-2 text-[11px] hover:text-text-0 hover:bg-bg-3 transition-colors shrink-0"
                    >
                      {revealed[id] ? 'Hide' : 'Show'}
                    </button>
                  </div>
                )}

                <input
                  type="text"
                  list={listId}
                  value={settings.models[id] ?? ''}
                  placeholder={info.defaultModel}
                  onChange={(e) => commit({ ...settings, models: { ...settings.models, [id]: e.target.value } })}
                  aria-label={`${info.label} model`}
                  title="Model (leave empty for the default)"
                  className={inputClass}
                />
                <datalist id={listId}>
                  {(modelOptions[id] ?? []).map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>

                <button
                  onClick={() => handleTest(id)}
                  disabled={!isProviderConfigured(settings, id) || testing !== null}
                  className="px-3 py-2 rounded-lg bg-green/15 text-green text-[12px] font-medium hover:bg-green/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {testing === id ? 'Testing...' : 'Test'}
                </button>
              </div>

              {info.keyUrl && (
                <a
                  href={info.keyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1.5 ml-7 inline-flex items-center gap-1 text-[10.5px] text-text-3 hover:text-text-1 transition-colors"
                >
                  Get a free key <ExternalLink size={9} />
                </a>
              )}
              {isOllama && (
                <p className="mt-1.5 ml-7 text-[10.5px] text-text-3">
                  Works with <span className="font-mono">npm run dev</span> on this machine. Test lists your installed models.
                </p>
              )}
            </div>
          )
        })}
      </div>

      <p className="text-[11px] text-text-3 mt-3 leading-relaxed">
        Keys are stored in this browser only. For the deployed site, set them as env vars instead
        (<span className="font-mono">GEMINI_API_KEY</span>, <span className="font-mono">GROQ_API_KEY</span>, ...) so the
        server route can use them.
      </p>
    </div>
  )
}
