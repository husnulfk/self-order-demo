import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatedNumber } from './ui/AnimatedNumber'
import { getAdminOrders, loginAdmin } from '../lib/api'
import { useAuth } from '../lib/authContext'
import { POLL_INTERVAL_MS } from '../lib/queryClient'
import { buildTenantPath, getActiveTenantSlug } from '../lib/tenant'

export function DemoModeBar() {
  const { isAuthenticated, login } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const tenantSlug = getActiveTenantSlug()
  const [switching, setSwitching] = useState(false)

  const isAdminRoute = location.pathname.startsWith('/admin')

  const { data: paidOrders = [] } = useQuery({
    queryKey: ['demo-paid-count', tenantSlug],
    queryFn: () => getAdminOrders('paid'),
    refetchInterval: POLL_INTERVAL_MS,
  })

  const handleOpenCashier = async () => {
    if (isAdminRoute || switching) return
    setSwitching(true)
    try {
      if (!isAuthenticated) {
        // shortcut: 1-tap owner demo login skips login form; remove auto-login in production.
        const res = await loginAdmin({ username: 'owner', password: 'demo123' })
        login(res.token, {
          username: res.username ?? 'owner',
          role: res.role ?? 'owner',
          tenant_id: res.tenant_id,
          tenant_slug: res.tenant_slug ?? tenantSlug,
        })
      }
      navigate(buildTenantPath('/admin/orders'))
    } finally {
      setSwitching(false)
    }
  }

  const handleOpenCustomer = () => {
    if (!isAdminRoute) return
    navigate(buildTenantPath('/t/teduh-meja-01'))
  }

  return (
    <div
      role="region"
      aria-label="Mode demo"
      className="border-b border-white/10 bg-[var(--brand-primary)] text-[var(--brand-on-primary)] print:hidden"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <span className="truncate text-xs font-medium text-white/75">
          Mode Demo
        </span>

        <div
          role="group"
          aria-label="Ganti tampilan demo"
          className="inline-flex rounded-xl bg-white/10 p-1"
        >
          <button
            type="button"
            onClick={handleOpenCustomer}
            aria-pressed={!isAdminRoute}
            className={`relative inline-flex min-h-[36px] items-center rounded-lg px-3 text-xs font-semibold transition-colors active:scale-[0.97] ${
              !isAdminRoute
                ? 'text-[var(--brand-primary)]'
                : 'text-white/85 hover:text-white'
            }`}
          >
            {!isAdminRoute && (
              <motion.span
                layoutId="demo-mode-active-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-lg bg-white"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">Pelanggan</span>
          </button>
          <button
            type="button"
            disabled={switching}
            onClick={() => {
              void handleOpenCashier()
            }}
            aria-pressed={isAdminRoute}
            className={`relative inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors active:scale-[0.97] disabled:opacity-60 ${
              isAdminRoute
                ? 'text-[var(--brand-primary)]'
                : 'text-white/85 hover:text-white'
            }`}
          >
            {isAdminRoute && (
              <motion.span
                layoutId="demo-mode-active-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-lg bg-white"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">{switching ? 'Membuka...' : 'Kasir & Dapur'}</span>
            {paidOrders.length > 0 && (
              <span
                className={`relative z-10 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                  isAdminRoute
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'bg-[#E15241] text-white'
                }`}
              >
                <AnimatedNumber value={paidOrders.length} />
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
