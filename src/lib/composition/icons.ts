import type { ReactElement } from 'react'
import { PROMPT_ICON_NAMES } from './icon-names'
import { ICON_CATALOG } from './icon-catalog'

/**
 * Phosphor icon registry (not Lucide). Each icon's paths live in their own
 * module and are imported on demand, so the editor can search the whole set
 * without loading every icon into memory.
 */
type IconDefs = Map<string, ReactElement>

const byName = new Set<string>(ICON_CATALOG)
export const ALL_ICON_NAMES: string[] = ICON_CATALOG

let loaderMap: Promise<Map<string, () => Promise<{ default: IconDefs }>>> | null = null
function getLoaders() {
  loaderMap ??= import('./icon-loaders').then(({ loaders }) => {
    const m = new Map<string, () => Promise<{ default: IconDefs }>>()
    for (const [path, load] of Object.entries(loaders)) m.set(path.split('/').pop()!.replace(/\.es\.js$/, ''), load)
    return m
  })
  return loaderMap
}
const lower = new Map(ALL_ICON_NAMES.map((n) => [n.toLowerCase().replace(/[-_\s]/g, ''), n]))

/** Common names the model or users type that differ from Phosphor's. */
const ALIASES: Record<string, string> = {
  arrow: 'ArrowRight', search: 'MagnifyingGlass', menu: 'List', settings: 'GearSix', gear: 'GearSix', home: 'House',
  dashboard: 'SquaresFour', layoutdashboard: 'SquaresFour', calendar: 'CalendarBlank', chart: 'ChartBar', barchart: 'ChartBar',
  barchart2: 'ChartBar', barchart3: 'ChartBar', linechart: 'ChartLine', piechart: 'ChartPie', trendingup: 'TrendUp',
  trendingdown: 'TrendDown', dollar: 'CurrencyDollar', dollarsign: 'CurrencyDollar', money: 'Money', mail: 'EnvelopeSimple',
  email: 'EnvelopeSimple', message: 'ChatCircle', messagesquare: 'ChatCircle', chat: 'ChatCircle', location: 'MapPin',
  map: 'MapTrifold', plane: 'Airplane', flight: 'Airplane', food: 'ForkKnife', utensils: 'ForkKnife', restaurant: 'ForkKnife',
  chefhat: 'CookingPot', health: 'Heartbeat', heartpulse: 'Heartbeat', activity: 'Heartbeat', medical: 'FirstAid',
  dumbbell: 'Barbell', fitness: 'Barbell', run: 'PersonSimpleRun', running: 'PersonSimpleRun', footprints: 'PersonSimpleRun',
  education: 'GraduationCap', book: 'BookOpen', course: 'BookOpen', idea: 'Lightbulb', building: 'Buildings', building2: 'Buildings',
  office: 'Buildings', zap: 'Lightning', bolt: 'Lightning', shield: 'ShieldCheck', security: 'ShieldCheck', user: 'User',
  team: 'Users', people: 'Users', cart: 'ShoppingCart', bag: 'ShoppingBag', shop: 'Storefront', store: 'Storefront',
  close: 'X', checkcircle2: 'CheckCircle', clock: 'Clock', time: 'Clock', alarmclock: 'Alarm', listtodo: 'ListChecks',
  tasks: 'ListChecks', kanban: 'Kanban', layers: 'Stack', server: 'HardDrives', wifi: 'WifiHigh', shirt: 'TShirt', gem: 'Diamond',
  brush: 'PaintBrush', mountain: 'Mountains', sailboat: 'Boat', scale: 'Scales', stethoscope: 'Stethoscope', wallet: 'Wallet',
  globe: 'Globe', mic: 'Microphone', music: 'MusicNotes', video: 'VideoCamera', file: 'FileText', filetext: 'FileText',
  award: 'Medal', trophy: 'Trophy', star: 'Star', heart: 'Heart', bell: 'Bell', lock: 'Lock', code: 'Code',
}

/** Resolves any reasonable icon name to a Phosphor name, or undefined. */
export function resolveIconName(name: unknown): string | undefined {
  if (typeof name !== 'string' || !name.trim()) return undefined
  const key = name.toLowerCase().replace(/[-_\s]/g, '').replace(/icon$/, '')
  return lower.get(key) ?? (ALIASES[key] && byName.has(ALIASES[key]) ? ALIASES[key] : undefined)
}

const cache = new Map<string, IconDefs>()
const pending = new Map<string, Promise<IconDefs | undefined>>()

export function getLoadedIcon(name: string): IconDefs | undefined {
  return cache.get(name)
}

export function loadIcon(name: string): Promise<IconDefs | undefined> {
  const resolved = resolveIconName(name)
  if (!resolved) return Promise.resolve(undefined)
  const hit = cache.get(resolved)
  if (hit) return Promise.resolve(hit)
  let p = pending.get(resolved)
  if (!p) {
    p = getLoaders()
      .then((m) => m.get(resolved)?.())
      .then((mod) => {
        if (mod) cache.set(resolved, mod.default)
        return mod?.default
      })
      .catch(() => undefined)
    pending.set(resolved, p)
  }
  return p
}

export function searchIcons(query: string, limit = 120): string[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, '')
  if (!q) return PROMPT_ICON_NAMES.filter((n) => byName.has(n)).slice(0, limit)
  const starts: string[] = []
  const contains: string[] = []
  for (const n of ALL_ICON_NAMES) {
    const l = n.toLowerCase()
    if (l.startsWith(q)) starts.push(n)
    else if (l.includes(q)) contains.push(n)
    if (starts.length >= limit) break
  }
  return [...starts, ...contains].slice(0, limit)
}
