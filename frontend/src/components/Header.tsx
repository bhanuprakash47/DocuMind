import { LogOut, Menu } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

interface HeaderProps {
  onMenuClick?: () => void
}

const ROUTE_META: Array<{
  match: (pathname: string) => boolean
  title: string
  subtitle: string
}> = [
  {
    match: (p) => p === '/' || p.startsWith('/dashboard'),
    title: 'Dashboard',
    subtitle: 'Welcome back, here is your knowledge base overview',
  },
  {
    match: (p) => p.startsWith('/documents'),
    title: 'Documents',
    subtitle: 'Upload, preview, and manage your knowledge base files',
  },
  {
    match: (p) => p.startsWith('/chat'),
    title: 'Ask AI',
    subtitle: 'Ask questions grounded in your uploaded documents',
  },
  {
    match: (p) => p.startsWith('/history'),
    title: 'Chat History',
    subtitle: 'Search and revisit previous AI conversations',
  },
]

const NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/documents', label: 'Documents' },
  { to: '/chat', label: 'Ask AI' },
  { to: '/history', label: 'History' },
]

export function Header({ onMenuClick }: HeaderProps) {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()

  const meta =
    ROUTE_META.find((item) => item.match(pathname)) ?? ROUTE_META[0]

  const signout = () => {
    logout()
  }

  return (
    <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white/95 backdrop-blur-xs">
      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-100 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight text-neutral-900 sm:text-lg">
              {meta.title}
            </h1>
            <p className="hidden truncate text-xs text-neutral-500 sm:block">
              {meta.subtitle}
            </p>
          </div>
        </div>

        <nav
          aria-label="Primary header navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          {user && (
            <span className="hidden text-xs font-medium text-neutral-600 xl:inline">
              {user.name}
            </span>
          )}
          <button
            type="button"
            onClick={signout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-100 hover:text-neutral-900 sm:text-sm"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  )
}

export default Header
