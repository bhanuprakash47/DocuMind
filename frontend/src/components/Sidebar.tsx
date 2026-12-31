import {
  FileText,
  FolderOpen,
  History,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  X,
} from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

const NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    match: (pathname: string) =>
      pathname === '/' || pathname.startsWith('/dashboard'),
  },
  {
    to: '/documents',
    label: 'Documents',
    icon: FolderOpen,
    match: (pathname: string) => pathname.startsWith('/documents'),
  },
  {
    to: '/chat',
    label: 'Ask AI',
    icon: MessageSquare,
    match: (pathname: string) => pathname.startsWith('/chat'),
  },
  {
    to: '/history',
    label: 'Chat History',
    icon: History,
    match: (pathname: string) => pathname.startsWith('/history'),
  },
]

function getInitials(name?: string): string {
  if (!name) return 'KB'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'KB'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user, isLoadingUser, logout } = useAuth()
  const { pathname } = useLocation()

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-4">
        <NavLink
          to="/dashboard"
          onClick={onClose}
          className="flex items-center gap-2.5 text-neutral-900"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight">
              DocuMind
            </span>
            <span className="block text-[11px] text-neutral-500">
              Knowledge Base AI
            </span>
          </div>
        </NavLink>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Sidebar navigation" className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = item.match(pathname)
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      <div className="border-t border-neutral-200 p-3">
        <div className="mb-2 flex items-center gap-3 rounded-lg bg-neutral-50 px-3 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-semibold text-white">
            {getInitials(user?.name)}
          </span>
          <div className="min-w-0 flex-1">
            {isLoadingUser && !user ? (
              <div className="space-y-1.5">
                <div className="h-3 w-24 animate-pulse rounded bg-neutral-200" />
                <div className="h-2.5 w-32 animate-pulse rounded bg-neutral-200" />
              </div>
            ) : (
              <>
                <p className="truncate text-sm font-medium text-neutral-900">
                  {user?.name ?? 'Signed in user'}
                </p>
                <p className="truncate text-xs text-neutral-500">
                  {user?.email ?? ''}
                </p>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => logout()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-100 hover:text-neutral-900"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-neutral-200 bg-white lg:block">
        <div className="sticky top-0 h-svh">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-neutral-950/40 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[80vw] border-r border-neutral-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  )
}

export default Sidebar
