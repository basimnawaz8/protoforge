/**
 * Browser-side AI provider settings (keys, models, priority order), persisted in localStorage.
 */
import {
  PROVIDERS,
  RECOMMENDED_ORDER,
  chainBudgetMs,
  runProviderChain,
  type ChatRequest,
  type ChatResult,
  type ProviderId,
  type ResolvedProvider,
} from '@/lib/ai-providers'

const STORAGE_KEY = 'protoforge-ai-providers'
const LEGACY_GEMINI_KEYS = ['protoforge-gemini-key', 'openpage-gemini-key']
const LEGACY_GEMINI_MODEL_KEY = 'protoforge-gemini-model'
export const AI_SETTINGS_EVENT = 'protoforge-ai-settings-changed'

export interface ProviderSettings {
  order: ProviderId[]
  enabled: Partial<Record<ProviderId, boolean>>
  keys: Partial<Record<ProviderId, string>>
  models: Partial<Record<ProviderId, string>>
  ollamaUrl: string
}

export function defaultProviderSettings(): ProviderSettings {
  return {
    order: [...RECOMMENDED_ORDER],
    // Ollama is opt-in: it's always "configured" (no key) but takes minutes on CPU.
    enabled: { ollama: false },
    keys: {},
    models: {},
    ollamaUrl: PROVIDERS.ollama.baseUrl,
  }
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function loadProviderSettings(): ProviderSettings {
  const defaults = defaultProviderSettings()
  let stored: Partial<ProviderSettings> = {}
  try {
    const raw = safeGet(STORAGE_KEY)
    if (raw) stored = JSON.parse(raw)
  } catch {
    // corrupted value: fall back to defaults
  }

  // Keep the saved order, drop unknown ids, append any providers added since.
  const savedOrder = (stored.order ?? []).filter((id): id is ProviderId => id in PROVIDERS)
  const order = [...savedOrder, ...RECOMMENDED_ORDER.filter((id) => !savedOrder.includes(id))]

  const settings: ProviderSettings = {
    order,
    enabled: { ...defaults.enabled, ...stored.enabled },
    keys: { ...stored.keys },
    models: { ...stored.models },
    ollamaUrl: stored.ollamaUrl || defaults.ollamaUrl,
  }

  // Migrate the Gemini key saved by the old single-provider Settings screen.
  if (!settings.keys.gemini) {
    for (const k of LEGACY_GEMINI_KEYS) {
      const legacy = safeGet(k)
      if (legacy) {
        settings.keys.gemini = legacy
        break
      }
    }
  }
  if (!settings.models.gemini) {
    const legacyModel = safeGet(LEGACY_GEMINI_MODEL_KEY)
    if (legacyModel) settings.models.gemini = legacyModel
  }
  return settings
}

export function saveProviderSettings(settings: ProviderSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    // Legacy keys would be re-migrated on load, so keep them in sync with the Gemini field.
    for (const k of LEGACY_GEMINI_KEYS) {
      if (settings.keys.gemini) localStorage.setItem(k, settings.keys.gemini)
      else localStorage.removeItem(k)
    }
    if (settings.models.gemini?.trim()) localStorage.setItem(LEGACY_GEMINI_MODEL_KEY, settings.models.gemini.trim())
    else localStorage.removeItem(LEGACY_GEMINI_MODEL_KEY)
    window.dispatchEvent(new Event(AI_SETTINGS_EVENT))
  } catch {
    // storage unavailable (private mode); settings last for this session only
  }
}

export function isProviderEnabled(settings: ProviderSettings, id: ProviderId): boolean {
  return settings.enabled[id] !== false
}

export function isProviderConfigured(settings: ProviderSettings, id: ProviderId): boolean {
  return PROVIDERS[id].kind === 'ollama' ? !!settings.ollamaUrl : !!settings.keys[id]?.trim()
}

export function resolveProvider(settings: ProviderSettings, id: ProviderId): ResolvedProvider {
  const info = PROVIDERS[id]
  return {
    id,
    model: settings.models[id]?.trim() || info.defaultModel,
    baseUrl: info.kind === 'ollama' ? settings.ollamaUrl : info.baseUrl,
    apiKey: settings.keys[id]?.trim() || undefined,
    timeoutMs: info.timeoutMs,
  }
}

/** Enabled + configured providers, in the user's priority order. */
export function resolveClientProviders(settings = loadProviderSettings()): ResolvedProvider[] {
  return settings.order
    .filter((id) => isProviderEnabled(settings, id) && isProviderConfigured(settings, id))
    .map((id) => resolveProvider(settings, id))
}

/** Run a request through the user's configured provider chain. */
export function runClientChain(req: ChatRequest): Promise<ChatResult> {
  return runProviderChain(resolveClientProviders(), req)
}

/**
 * Safety timeout for a whole generation: every client provider's timeout,
 * plus the server route (up to 60s on Vercel), plus slack.
 */
export function generationBudgetMs(): number {
  return chainBudgetMs(resolveClientProviders()) + 60_000 + 10_000
}

export function providerLabel(id: string | undefined): string {
  return id && id in PROVIDERS ? PROVIDERS[id as ProviderId].label : 'AI'
}
