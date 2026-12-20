import { useQueryClient } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { DemoModeBar } from './DemoModeBar'
import { resetAllDemoData } from '../lib/api'
import { useAuth } from '../lib/authContext'
import {
  disableStaffNotifications,
  enableStaffNotifications,
  isPushSupported,
  syncStaffNotificationsIfGranted,
} from '../lib/push'
import { buildTenantPath, getActiveTenantSlug, isQonitaTenant } from '../lib/tenant'

type NavIconName = 'orders' | 'history' | 'recap' | 'menu' | 'tables' | 'users'

const NAV_ITEMS: {
  path: string
  label: string
  icon: NavIconName
  roles: string[]
}[] = [
  { path: '/admin/orders', label: 'Pesanan', icon: 'orders', roles: ['owner', 'admin', 'cashier', 'kitchen'] },
  { path: '/admin/history', label: 'Riwayat', icon: 'history', roles: ['owner', 'admin', 'cashier'] },
  { path: '/admin/recap', label: 'Rekap Harian', icon: 'recap', roles: ['owner', 'admin', 'cashier'] },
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

function BellIcon({ className = 'h-4 w-4 shrink-0' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  )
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
      return role ? role : null
  }
}

export function AdminLayout() {
  const { isAuthenticated, user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const tenantSlug = getActiveTenantSlug()
  const isQonita = isQonitaTenant(tenantSlug)
  const pushSupported = isPushSupported()
  const [notifEnabled, setNotifEnabled] = useState(false)
  const [notifBusy, setNotifBusy] = useState(false)
  const [notifError, setNotifError] = useState<string | null>(null)

  useEffect(() => {
    if (!isAuthenticated || !pushSupported) return
    let active = true
    void syncStaffNotificationsIfGranted().then((synced) => {
      if (active) setNotifEnabled(synced)
    })
    return () => {
      active = false
    }
  }, [isAuthenticated, pushSupported])

  if (!isAuthenticated) {
    return <Navigate to={buildTenantPath('/admin/login')} replace />
  }

  const handleToggleNotifications = async () => {
    setNotifError(null)
    setNotifBusy(true)
    try {
      if (notifEnabled) {
        await disableStaffNotifications()
        setNotifEnabled(false)
      } else {
        await enableStaffNotifications()
        setNotifEnabled(true)
      }
    } catch (err) {
      setNotifError(
        err instanceof Error ? err.message : 'Gagal mengatur notifikasi.',
      )
    } finally {
      setNotifBusy(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate(buildTenantPath('/admin/login'), { replace: true })
  }

  const handleResetDemo = () => {
    resetAllDemoData()
    void queryClient.invalidateQueries()
  }

  const displayName = user?.username ?? 'Admin'
  const roleLabel = formatRoleLabel(user?.role)
  const avatarInitial = displayName.charAt(0).toUpperCase() || 'A'
  const activeRole = user?.role ?? 'admin'
  const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(activeRole))

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <DemoModeBar />
      <div className="min-h-[calc(100vh-52px)] lg:flex">
      <a href="#admin-main" className="skip-link">
        Lewati ke konten utama
      </a>

      {/* Desktop Left Sidebar (lg and up) */}
      <aside
        aria-label="Sidebar navigasi admin"
        className={`hidden print:hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-r ${
          isQonita
            ? 'border-[#F8C957]/20 bg-[#7C1410] text-white'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
        }`}
      >
        <div
          className={`flex items-center gap-3 border-b px-5 py-4 ${
            isQonita ? 'border-white/15' : 'border-[var(--border-subtle)]'
          }`}
        >
          {isQonita ? (
            <>
              <img
                src="/qonita-logo.webp"
                alt="Qonita Dimsum"
                width={38}
                height={38}
                decoding="async"
                className="h-9 w-9 shrink-0 rounded-full object-contain ring-1 ring-[#F8C957]/60"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold leading-none text-[#F8C957]">
                  Qonita Dimsum
                </p>
                <p className="mt-1 truncate text-sm font-extrabold tracking-[-0.015em] text-white">
                  Kasir &amp; Admin
                </p>
              </div>
            </>
          ) : (
            <div className="min-w-0">
              <p className="truncate text-[16px] font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
                Kopi Teduh
              </p>
              <span className="mt-0.5 inline-flex rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-accent-ink)]">
                Kasir &amp; Admin
              </span>
            </div>
          )}
        </div>

        <nav aria-label="Navigasi utama admin" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.path}
              to={buildTenantPath(item.path)}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-sm transition-colors ${
                  isQonita
                    ? isActive
                      ? 'bg-[#F8C957] font-bold text-[#24120E]'
                      : 'font-semibold text-[#FFF3CF] hover:bg-white/10 hover:text-white'
                    : isActive
                      ? 'bg-[var(--brand-primary)] font-semibold text-[var(--brand-on-primary)]'
                      : 'font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                }`
              }
            >
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div
          className={`space-y-2.5 border-t p-3.5 ${
            isQonita ? 'border-white/15' : 'border-[var(--border-subtle)]'
          }`}
        >
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/t/teduh-meja-01"
              className="flex min-h-[40px] items-center justify-center rounded-xl bg-[var(--bg-subtle)] px-2.5 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)]"
            >
              Menu meja
            </Link>
            <button
              type="button"
              onClick={handleResetDemo}
              className="flex min-h-[40px] items-center justify-center rounded-xl bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              Reset data
            </button>
          </div>
          {pushSupported && (
            <button
              type="button"
              disabled={notifBusy}
              onClick={() => {
                void handleToggleNotifications()
              }}
              className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-colors disabled:opacity-60 ${
                isQonita
                  ? notifEnabled
                    ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)] hover:bg-[#DCF1E3]'
                    : 'bg-white/12 text-[#F8C957] ring-1 ring-inset ring-[#F8C957]/35 hover:bg-white/20'
                  : notifEnabled
                    ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)] hover:bg-[#DCF1E3]'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]'
              }`}
              title={
                notifEnabled
                  ? 'Notifikasi pesanan masuk aktif (klik untuk menonaktifkan)'
                  : 'Aktifkan notifikasi pesanan masuk di latar belakang'
              }
            >
              <BellIcon className="h-3.5 w-3.5 shrink-0" />
              {notifBusy
                ? 'Menyimpan...'
                : notifEnabled
                  ? 'Notifikasi aktif'
                  : 'Aktifkan notifikasi'}
            </button>
          )}

          <div
            className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 ${
              isQonita ? 'bg-white/10' : 'bg-[var(--bg-subtle)]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5" aria-label={`Pengguna aktif ${displayName}`}>
              <span
                className={
                  isQonita
                    ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F8C957] text-xs font-extrabold text-[#24120E]'
                    : 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-xs font-semibold text-[var(--brand-on-primary)]'
                }
              >
                {avatarInitial}
              </span>
              <div className="min-w-0">
                <p
                  className={`truncate text-sm leading-tight ${
                    isQonita ? 'font-bold text-white' : 'font-semibold text-[var(--ink-primary)]'
                  }`}
                >
                  {displayName}
                </p>
                {roleLabel && (
                  <p
                    className={`truncate text-xs ${
                      isQonita ? 'font-semibold text-[#F8C957]' : 'font-medium text-[var(--ink-secondary)]'
                    }`}
                  >
                    {roleLabel}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className={`inline-flex min-h-[44px] shrink-0 items-center rounded-xl px-3 text-xs font-semibold transition-colors ${
                isQonita
                  ? 'bg-white/15 text-white hover:bg-white/25'
                  : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]'
              }`}
            >
              Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* Tablet & Mobile Header (below lg) */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={`sticky top-0 z-20 border-b print:hidden lg:hidden ${
            isQonita
              ? 'border-[#F8C957]/25 bg-[#7C1410] text-white'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
          }`}
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
            {isQonita ? (
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src="/qonita-logo.webp"
                  alt="Qonita Dimsum"
                  width={34}
                  height={34}
                  decoding="async"
                  className="h-8.5 w-8.5 shrink-0 rounded-full object-contain ring-1 ring-[#F8C957]/60"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold leading-none text-[#F8C957]">
                    Qonita Dimsum
                  </p>
                  <span className="truncate text-sm font-extrabold tracking-[-0.015em] text-white">
                    Kasir &amp; Admin
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-base font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
                  Kopi Teduh
                </span>
                <Link
                  to="/t/teduh-meja-01"
                  className="shrink-0 rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-accent-ink)]"
                >
                  Menu
                </Link>
              </div>
            )}

            <div className="flex shrink-0 items-center gap-2">
              {pushSupported && (
                <button
                  type="button"
                  disabled={notifBusy}
                  onClick={() => {
                    void handleToggleNotifications()
                  }}
                  aria-label={notifEnabled ? 'Nonaktifkan notifikasi' : 'Aktifkan notifikasi'}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors disabled:opacity-60 ${
                    isQonita
                      ? notifEnabled
                        ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
                        : 'bg-[#F8C957] text-[#24120E]'
                      : notifEnabled
                        ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)]'
                  }`}
                >
                  <BellIcon className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {notifBusy ? 'Menyimpan...' : notifEnabled ? 'Notif aktif' : 'Notifikasi'}
                  </span>
                </button>
              )}

              <div
                className={
                  isQonita
                    ? 'hidden min-h-[44px] items-center gap-2 rounded-xl bg-white/10 pl-2 pr-3 sm:inline-flex'
                    : 'hidden min-h-[44px] items-center gap-2 rounded-xl bg-[var(--bg-subtle)] pl-2 pr-3 sm:inline-flex'
                }
                aria-label={`Pengguna aktif ${displayName}`}
              >
                <span
                  className={
                    isQonita
                      ? 'flex h-7 w-7 items-center justify-center rounded-full bg-[#F8C957] text-xs font-extrabold text-[#24120E]'
                      : 'flex h-7 w-7 items-center justify-center rounded-full bg-[var(--brand-primary)] text-xs font-semibold text-[var(--brand-on-primary)]'
                  }
                >
                  {avatarInitial}
                </span>
                <span className={`text-xs ${isQonita ? 'font-bold text-white' : 'font-semibold text-[var(--ink-primary)]'}`}>
                  {displayName}
                </span>
                {roleLabel && (
                  <span
                    className={
                      isQonita
                        ? 'rounded-full bg-[#F8C957]/20 px-2 py-0.5 text-xs font-bold text-[#F8C957]'
                        : 'rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]'
                    }
                  >
                    {roleLabel}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                Reset
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className={
                  isQonita
                    ? 'inline-flex min-h-[44px] items-center rounded-xl bg-white/15 px-3.5 text-xs font-bold text-white ring-1 ring-inset ring-white/25 hover:bg-white/25'
                    : 'inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]'
                }
              >
                Keluar
              </button>
            </div>
          </div>

          <nav
            aria-label="Navigasi admin"
            className={`no-scrollbar flex gap-1.5 overflow-x-auto border-t px-4 py-2 ${
              isQonita ? 'border-white/15 bg-[#6A100C]' : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
            }`}
          >
            {visibleNavItems.map((item) => (
              <NavLink
                key={item.path}
                to={buildTenantPath(item.path)}
                className={({ isActive }) =>
                  `inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-3.5 text-xs transition-colors ${
                    isQonita
                      ? isActive
                        ? 'bg-[#F8C957] font-bold text-[#24120E]'
                        : 'font-semibold text-[#FFF3CF] hover:bg-white/10 hover:text-white'
                      : isActive
                        ? 'bg-[var(--brand-primary)] font-semibold text-[var(--brand-on-primary)]'
                        : 'bg-[var(--bg-surface)] font-medium text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:text-[var(--ink-primary)]'
                  }`
                }
              >
                <NavIcon name={item.icon} className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </header>

        {notifError && (
          <div className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 print:hidden">
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] px-4 py-2.5 text-xs font-medium text-[var(--status-danger-ink)]"
            >
              <span>{notifError}</span>
              <button
                type="button"
                onClick={() => setNotifError(null)}
                className="min-h-[44px] shrink-0 px-2 font-semibold underline"
              >
                Tutup
              </button>
            </div>
          </div>
        )}

        <main id="admin-main" className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
      </div>
    </div>
  )
}
