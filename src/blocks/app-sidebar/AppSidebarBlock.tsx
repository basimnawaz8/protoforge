import { LayoutDashboard, Users, CreditCard, BarChart2, Settings, ChevronDown, Bell } from '@/lib/ui-icons'
import { resolveIcon } from '../icons'
import type { BlockConfig } from '../types'

interface NavItem {
  label: string
  icon?: string
  active?: boolean
  badge?: string
}

interface AppSidebarProps {
  appName?: string
  workspace?: string
  items?: NavItem[]
  userName?: string
  userRole?: string
}

const defaultItems: NavItem[] = [
  { label: 'Overview', icon: 'LayoutDashboard', active: true },
  { label: 'Treasury & Accounts', icon: 'CreditCard', badge: 'Live' },
  { label: 'Analytics & Yield', icon: 'BarChart2' },
  { label: 'Entity Permissions', icon: 'Users', badge: '12' },
  { label: 'System Settings', icon: 'Settings' },
]

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  CreditCard,
  BarChart2,
  Users,
  Settings,
}

export function AppSidebarBlock({ block }: { block: BlockConfig }) {
  const props = block.props as AppSidebarProps
  const appName = props.appName || 'ProtoForge App'
  const workspace = props.workspace || 'Production Studio'
  const items = Array.isArray(props.items) && props.items.length > 0 ? props.items : defaultItems
  const userName = props.userName || 'Sarah Chen'
  const userRole = props.userRole || 'Lead Architect'

  if (block.variant === 'sidebar') {
    return (
      <SidebarRail appName={appName} workspace={workspace} items={items} userName={userName} userRole={userRole} />
    )
  }
  if (block.variant === 'bottom-tabs') {
    return <BottomTabs items={items} />
  }

  return (
    <section className="px-6 @md:px-10 py-4 bg-bg-1 border-b border-border-default">
      <div className="max-w-7xl mx-auto flex flex-col @lg:flex-row items-stretch @lg:items-center justify-between gap-4">
        {/* Workspace Brand / Selector */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-green flex items-center justify-center text-on-accent font-bold text-sm shadow-md shadow-green/30">
            {appName.charAt(0)}
          </div>
          <div>
            <div className="font-bold text-[14px] text-text-0 leading-tight">{appName}</div>
            <div className="text-[11px] text-text-3 flex items-center gap-1 cursor-pointer hover:text-text-1 transition-colors">
              <span>{workspace}</span>
              <ChevronDown className="w-3 h-3" />
            </div>
          </div>
        </div>

        {/* Navigation Items (Tab-style on full width bar) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 @lg:pb-0">
          {items.map((item, idx) => {
            const Icon = (item.icon && iconMap[item.icon]) || resolveIcon(item.icon, LayoutDashboard)
            return (
              <button
                key={idx}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-medium flex items-center gap-2 whitespace-nowrap transition-all ${
                  item.active
                    ? 'bg-green/15 text-green border border-green/30'
                    : 'text-text-2 hover:text-text-0 hover:bg-bg-2'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.badge && (
                  <span className={`px-1.5 py-0.2 rounded text-[9.5px] font-mono font-bold ${
                    item.active ? 'bg-green/30 text-green' : 'bg-bg-3 text-text-3'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* User Account / Utilities */}
        <div className="flex items-center gap-3 self-end @lg:self-auto">
          <button className="w-8 h-8 rounded-lg bg-bg-2 border border-border-default text-text-2 hover:text-text-0 flex items-center justify-center transition-colors">
            <Bell className="w-3.5 h-3.5" />
          </button>
          <div className="flex items-center gap-2 pl-2 border-l border-border-subtle">
            <div className="w-7 h-7 rounded-full bg-green/30 border border-green/40 text-green font-bold text-xs flex items-center justify-center">
              {userName.charAt(0)}
            </div>
            <div className="hidden @sm:block text-left">
              <div className="text-[11.5px] font-semibold text-text-0 leading-tight">{userName}</div>
              <div className="text-[9.5px] text-text-3">{userRole}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

interface RailProps {
  appName: string
  workspace: string
  items: NavItem[]
  userName: string
  userRole: string
}

/**
 * Vertical app navigation. On wide canvases the editor places it in a left
 * column beside the other blocks; on narrow canvases it falls back to a
 * compact top bar.
 */
function SidebarRail({ appName, workspace, items, userName, userRole }: RailProps) {
  return (
    <nav className="bg-bg-1 border-b @md:border-b-0 @md:border-r border-border-default @md:min-h-full @md:h-full px-4 py-4 @md:py-6 flex flex-row @md:flex-col items-center @md:items-stretch gap-4 @md:gap-6">
      <div className="flex items-center gap-3 @md:px-2">
        <div className="w-9 h-9 rounded-xl bg-green flex items-center justify-center text-on-accent font-bold text-sm shrink-0">
          {appName.charAt(0)}
        </div>
        <div className="hidden @md:block min-w-0">
          <div className="font-bold text-[14px] text-text-0 leading-tight truncate">{appName}</div>
          <div className="text-[11px] text-text-3 truncate">{workspace}</div>
        </div>
      </div>
      <div className="flex flex-row @md:flex-col gap-1 overflow-x-auto flex-1">
        {items.map((item, idx) => {
          const Icon = resolveIcon(item.icon, LayoutDashboard)
          return (
            <button
              key={idx}
              className={`px-3 py-2 rounded-lg text-[12.5px] font-medium flex items-center gap-2.5 whitespace-nowrap text-left transition-all ${
                item.active ? 'bg-green/15 text-green' : 'text-text-2 hover:text-text-0 hover:bg-bg-2'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {item.badge && (
                <span className="hidden @md:inline px-1.5 rounded text-[9.5px] font-mono font-bold bg-bg-3 text-text-3">{item.badge}</span>
              )}
            </button>
          )
        })}
      </div>
      <div className="hidden @md:flex items-center gap-2 px-2 pt-4 border-t border-border-subtle">
        <div className="w-8 h-8 rounded-full bg-green/30 text-green font-bold text-xs flex items-center justify-center shrink-0">
          {userName.charAt(0)}
        </div>
        <div className="min-w-0">
          <div className="text-[12px] font-semibold text-text-0 leading-tight truncate">{userName}</div>
          <div className="text-[10px] text-text-3 truncate">{userRole}</div>
        </div>
      </div>
    </nav>
  )
}

/** Mobile app tab bar, pinned to the bottom of the screen by the editor. */
function BottomTabs({ items }: { items: NavItem[] }) {
  return (
    <nav className="bg-bg-1/95 backdrop-blur border-t border-border-default px-2 py-2 flex justify-around">
      {items.slice(0, 5).map((item, idx) => {
        const Icon = resolveIcon(item.icon, LayoutDashboard)
        return (
          <button
            key={idx}
            className={`flex flex-col items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium ${
              item.active ? 'text-green' : 'text-text-3'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span className="truncate max-w-[64px]">{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
