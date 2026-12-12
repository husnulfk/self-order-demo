import { useQueryClient } from '@tanstack/react-query'
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { resetAllDemoData } from '../lib/api'
import { useAuth } from '../lib/authContext'

type NavIconName = 'orders' | 'history' | 'recap' | 'menu' | 'tables' | 'users'

const NAV_ITEMS: {
  path: string
  label: string
  icon: NavIconName
  roles: string[]
}[] = [
  { path: '/admin/orders', label: 'Pesanan', icon: 'orders', roles: ['owner', 'admin', 'cashier', 'kitchen'] },
  { path: '/admin/history', label: 'Riwayat', icon: 'history', roles: ['owner', 'admin', 'cashier'] },
  { path: '/admin/recap', label: 'Rekap harian', icon: 'recap', roles: ['owner', 'admin', 'cashier'] },
  { path: '/admin/menu', label: 'Menu', icon: 'menu', roles: ['owner', 'admin'] },
  { path: '/admin/tables', label: 'Meja & QR', icon: 'tables', roles: ['owner', 'admin'] },
  { path: '/admin/users', label: 'Akun', icon: 'users', roles: ['owner', 'admin'] },
]

function NavIcon({ name, className = 'h-4 w-4 shrink-0' }: { name: NavIconName; className?: string }) {
  switch (name) {
    case 'orders':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <rect x="3" y="4" width="7" height="16" rx="2" />
          <rect x="14" y="4" width="7" height="10" rx="2" />
        </svg>
      )
    case 'history':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15 14" />
        </svg>
      )
    case 'recap':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      )
    case 'menu':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M4 6h16" />
          <path d="M4 12h16" />
          <path d="M4 18h10" />
        </svg>
      )
    case 'tables':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <path d="M14 14h3v3h-3z" />
          <path d="M18 18h3v3h-3z" />
        </svg>
      )
    case 'users':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
  }
}

function formatRoleLabel(role?: string): string | null {
  switch (role) {
    case 'owner':
      return 'Owner'
    case 'admin':
      return 'Admin'
    case 'cashier':
      return 'Kasir'
    case 'kitchen':
      return 'Dapur'
    default:
      return role || null
  }
}

export function AdminLayout() {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />
  }

  const handleLogout = () => {
    logout()
    navigate('/admin/login', { replace: true })
  }

  const handleResetDemo = () => {
    resetAllDemoData()
    void queryClient.invalidateQueries()
  }

  const displayName = user?.username ?? 'Owner'
  const roleLabel = formatRoleLabel(user?.role)
  const avatarInitial = displayName.charAt(0).toUpperCase() || 'O'
  const activeRole = user?.role ?? 'owner'
  const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(activeRole))

  return (
    <div className="min-h-screen bg-[#F7F8F5] text-[#18221D] lg:flex">
      <aside
        aria-label="Sidebar navigasi admin"
        className="hidden print:hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#18221D]/10 lg:bg-[#18221D] lg:text-white"
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1E4D3B] font-display text-sm font-extrabold text-[#F7EEDF]">
            KT
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-base font-bold leading-tight text-white">
              Kopi Teduh
            </p>
            <p className="truncate text-xs text-white/65">Dashboard demo</p>
          </div>
        </div>

        <nav aria-label="Navigasi utama admin" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-sm transition-colors ${
                  isActive
                    ? 'bg-[#1E4D3B] font-semibold text-[#F7EEDF]'
                    : 'font-medium text-white/75 hover:bg-white/8 hover:text-white'
                }`
              }
            >
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2.5 border-t border-white/10 p-3.5">
          <Link
            to="/t/teduh-meja-01"
            className="flex min-h-[40px] w-full items-center justify-center rounded-xl bg-white/10 px-3 text-xs font-semibold text-[#F7EEDF] transition-colors hover:bg-white/15"
          >
            Buka menu pelanggan
          </Link>

          <button
            type="button"
            onClick={handleResetDemo}
            className="flex min-h-[38px] w-full items-center justify-center rounded-xl border border-white/12 px-3 text-xs font-medium text-white/75 transition-colors hover:bg-white/8 hover:text-white"
          >
            Reset data demo
          </button>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-white/8 px-2.5 py-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F7EEDF] text-xs font-bold text-[#18221D]">
                {avatarInitial}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-tight text-white">
                  {displayName}
                </p>
                {roleLabel && (
                  <p className="truncate text-xs text-[#F7EEDF]/80">{roleLabel}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[34px] shrink-0 items-center rounded-lg bg-white/12 px-2.5 text-xs font-medium text-white hover:bg-white/20"
            >
              Keluar
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-[#18221D]/8 bg-white/95 backdrop-blur-xl print:hidden lg:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E4D3B] font-display text-xs font-extrabold text-white">
                KT
              </span>
              <span className="truncate font-display text-base font-bold text-[#18221D]">
                Kopi Teduh
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/t/teduh-meja-01"
                className="inline-flex min-h-[38px] items-center rounded-full bg-[#F7EEDF] px-3 text-xs font-semibold text-[#8A5112]"
              >
                Menu
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[38px] items-center rounded-full bg-[#F7F8F5] px-3.5 text-xs font-semibold text-[#18221D] ring-1 ring-inset ring-[#18221D]/10"
              >
                Keluar
              </button>
            </div>
          </div>

          <nav
            aria-label="Navigasi admin"
            className="no-scrollbar flex gap-1.5 overflow-x-auto border-t border-[#18221D]/6 bg-[#F7F8F5] px-4 py-2"
          >
            {visibleNavItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-full px-3.5 text-xs transition-colors ${
                    isActive
                      ? 'bg-[#1E4D3B] font-semibold text-white'
                      : 'bg-white font-medium text-[#526058] ring-1 ring-inset ring-[#18221D]/10 hover:text-[#18221D]'
                  }`
                }
              >
                <NavIcon name={item.icon} className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
