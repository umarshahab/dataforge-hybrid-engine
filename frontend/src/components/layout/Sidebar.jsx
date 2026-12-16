import { NavLink } from 'react-router-dom'
import { Icon } from '../common/Icons'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/datasets', label: 'Datasets', icon: 'datasets' },
  { to: '/profiling', label: 'Data Profiling', icon: 'profiling' },
  { to: '/cleaning', label: 'Data Cleaning', icon: 'cleaning' },
  { to: '/analytics', label: 'Analytics', icon: 'analytics' },
  { to: '/history', label: 'Processing History', icon: 'history' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]

export function Sidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-line bg-surface transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center gap-2.5 border-b border-line px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white font-bold text-sm">
            DF
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-fg">DataForge</span>
            <span className="block text-[11px] text-muted">Hybrid Data Platform</span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-soft text-brand-text'
                    : 'text-muted hover:bg-surface-2 hover:text-fg'
                }`
              }
            >
              <Icon name={item.icon} className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-line p-4 text-[11px] text-muted">
          <p className="font-medium text-fg">DataForge v0.1.0</p>
          <p className="mt-0.5">FastAPI + React Workspace</p>
        </div>
      </aside>
    </>
  )
}
