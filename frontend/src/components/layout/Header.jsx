import { Link, useLocation, useParams } from 'react-router-dom'
import { useTheme } from '../../context/ThemeContext'
import { Button } from '../common/Button'
import { Icon } from '../common/Icons'

const ROUTE_META = [
  { match: /^\/$/, title: 'Dashboard', crumbs: [{ label: 'Dashboard' }] },
  { match: /^\/datasets$/, title: 'Datasets', crumbs: [{ label: 'Dashboard', to: '/' }, { label: 'Datasets' }] },
  {
    match: /^\/datasets\/[^/]+$/,
    title: 'Dataset Explorer',
    crumbs: [{ label: 'Dashboard', to: '/' }, { label: 'Datasets', to: '/datasets' }, { label: 'Explorer' }],
  },
  {
    match: /^\/profiling$/,
    title: 'Data Profiling',
    crumbs: [{ label: 'Dashboard', to: '/' }, { label: 'Data Profiling' }],
  },
  {
    match: /^\/cleaning$/,
    title: 'Data Cleaning',
    crumbs: [{ label: 'Dashboard', to: '/' }, { label: 'Data Cleaning' }],
  },
  {
    match: /^\/analytics$/,
    title: 'Data Analytics',
    crumbs: [{ label: 'Dashboard', to: '/' }, { label: 'Analytics' }],
  },
  {
    match: /^\/history$/,
    title: 'Processing History',
    crumbs: [{ label: 'Dashboard', to: '/' }, { label: 'Processing History' }],
  },
  {
    match: /^\/settings$/,
    title: 'Settings',
    crumbs: [{ label: 'Dashboard', to: '/' }, { label: 'Settings' }],
  },
]

export function Header({ onOpenSidebar }) {
  const { pathname } = useLocation()
  const params = useParams()
  const { theme, toggleTheme } = useTheme()

  const meta = ROUTE_META.find((r) => r.match.test(pathname)) || {
    title: 'DataForge',
    crumbs: [{ label: 'Dashboard', to: '/' }],
  }

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface/90 px-4 backdrop-blur-sm sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg lg:hidden"
          aria-label="Open menu"
        >
          <Icon name="menu" className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <nav className="flex items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
            {meta.crumbs.map((c, i) => (
              <span key={c.label} className="inline-flex items-center gap-1.5 truncate">
                {i > 0 && <span>/</span>}
                {c.to ? (
                  <Link to={c.to} className="hover:text-fg transition-colors">
                    {c.label}
                  </Link>
                ) : (
                  <span className="text-fg font-medium truncate">
                    {params.id && c.label === 'Explorer' ? `${c.label} (${params.id.slice(0, 8)}…)` : c.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
          <h1 className="text-base font-semibold text-fg leading-tight truncate">{meta.title}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} className="w-4 h-4" />
          <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
        </Button>
      </div>
    </header>
  )
}
