import {
  Activity, AlarmClock, Award, BarChart3, Bell, BookOpen, Briefcase, Calendar, Camera, CheckCircle2,
  Clock, Cloud, Code, Coffee, Compass, CreditCard, Database, DollarSign, Dumbbell, FileText, Flame,
  Gift, Globe, GraduationCap, Heart, HeartPulse, Home, Image, Inbox, Layers, LayoutDashboard, Leaf,
  Lightbulb, Lock, Mail, Map, MapPin, MessageSquare, Mic, Moon, Music, Package, Palette, Phone,
  PieChart, Plane, Rocket, Search, Settings, Shield, ShoppingBag, ShoppingCart, Sparkles, Star, Stethoscope,
  Sun, Tag, Target, Timer, TrendingDown, TrendingUp, Trophy, Truck, User, Users, Utensils, Video, Wallet,
  Wifi, Wrench, Zap, Building2, Pill, Ticket, Bike, Footprints, ChefHat, Wine, Shirt, Gem, Ruler, Brush,
  Kanban, ListTodo, GitBranch, Server, Cpu, Bed, Car, Mountain, Sailboat, Baby, Dog, Recycle, Scale,
  type IconComponent as LucideIcon,
} from '@/lib/ui-icons'

/**
 * Icons the AI may name. Lookup is case- and separator-insensitive, so
 * "heart-pulse", "HeartPulse" and "heart pulse" all resolve.
 */
const ICONS: Record<string, LucideIcon> = {
  Activity, AlarmClock, Award, BarChart3, Bell, BookOpen, Briefcase, Calendar, Camera, CheckCircle2,
  Clock, Cloud, Code, Coffee, Compass, CreditCard, Database, DollarSign, Dumbbell, FileText, Flame,
  Gift, Globe, GraduationCap, Heart, HeartPulse, Home, Image, Inbox, Layers, LayoutDashboard, Leaf,
  Lightbulb, Lock, Mail, Map, MapPin, MessageSquare, Mic, Moon, Music, Package, Palette, Phone,
  PieChart, Plane, Rocket, Search, Settings, Shield, ShoppingBag, ShoppingCart, Sparkles, Star, Stethoscope,
  Sun, Tag, Target, Timer, TrendingDown, TrendingUp, Trophy, Truck, User, Users, Utensils, Video, Wallet,
  Wifi, Wrench, Zap, Building2, Pill, Ticket, Bike, Footprints, ChefHat, Wine, Shirt, Gem, Ruler, Brush,
  Kanban, ListTodo, GitBranch, Server, Cpu, Bed, Car, Mountain, Sailboat, Baby, Dog, Recycle, Scale,
}

const ALIASES: Record<string, string> = {
  chart: 'BarChart3', barchart: 'BarChart3', analytics: 'BarChart3', dashboard: 'LayoutDashboard',
  money: 'DollarSign', dollar: 'DollarSign', payment: 'CreditCard', card: 'CreditCard', cart: 'ShoppingCart',
  bag: 'ShoppingBag', shop: 'ShoppingBag', store: 'ShoppingBag', health: 'HeartPulse', medical: 'Stethoscope',
  doctor: 'Stethoscope', fitness: 'Dumbbell', workout: 'Dumbbell', gym: 'Dumbbell', run: 'Footprints',
  food: 'Utensils', restaurant: 'Utensils', chef: 'ChefHat', travel: 'Plane', flight: 'Plane', hotel: 'Bed',
  location: 'MapPin', pin: 'MapPin', education: 'GraduationCap', course: 'BookOpen', book: 'BookOpen',
  team: 'Users', people: 'Users', profile: 'User', security: 'Shield', secure: 'Shield', lock: 'Lock',
  speed: 'Zap', fast: 'Zap', bolt: 'Zap', lightning: 'Zap', idea: 'Lightbulb', growth: 'TrendingUp',
  trend: 'TrendingUp', time: 'Clock', schedule: 'Calendar', date: 'Calendar', message: 'MessageSquare',
  chat: 'MessageSquare', email: 'Mail', settings: 'Settings', gear: 'Settings', cloud: 'Cloud',
  api: 'Code', developer: 'Code', server: 'Server', ai: 'Sparkles', magic: 'Sparkles', star: 'Star',
  award: 'Award', trophy: 'Trophy', goal: 'Target', target: 'Target', tasks: 'ListTodo', task: 'ListTodo',
  board: 'Kanban', fire: 'Flame', calories: 'Flame', heart: 'Heart', design: 'Palette', art: 'Brush',
  architecture: 'Building2', building: 'Building2', fashion: 'Shirt', jewelry: 'Gem', luxury: 'Gem',
  delivery: 'Truck', shipping: 'Truck', box: 'Package', wine: 'Wine', coffee: 'Coffee', home: 'Home',
  photo: 'Camera', gallery: 'Image', video: 'Video', music: 'Music', nature: 'Leaf', eco: 'Recycle',
  legal: 'Scale', globe: 'Globe', world: 'Globe', search: 'Search', notification: 'Bell', wallet: 'Wallet',
}

const NORMALIZED: Record<string, LucideIcon> = Object.fromEntries(
  Object.entries(ICONS).map(([k, v]) => [k.toLowerCase(), v]),
)

export function resolveIcon(name: unknown, fallback: LucideIcon): LucideIcon {
  if (typeof name !== 'string' || !name.trim()) return fallback
  const key = name.replace(/[^a-z0-9]/gi, '').toLowerCase()
  if (NORMALIZED[key]) return NORMALIZED[key]
  const alias = ALIASES[key]
  if (alias && ICONS[alias]) return ICONS[alias]
  // try first word, e.g. "heart-rate" -> heart
  const first = name.toLowerCase().split(/[^a-z0-9]+/)[0]
  if (ALIASES[first] && ICONS[ALIASES[first]]) return ICONS[ALIASES[first]]
  if (NORMALIZED[first]) return NORMALIZED[first]
  return fallback
}

/** Names listed in the generation prompt so the model picks icons that resolve. */
export const ICON_NAMES = Object.keys(ICONS)
