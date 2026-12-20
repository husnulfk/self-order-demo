import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { Component, lazy, Suspense, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { NetworkStatusBar } from './components/NetworkStatusBar'
import { RequireAdmin } from './components/RequireAdmin'
import { ErrorState } from './components/StateFeedback'
import { TableGate } from './components/TableGate'
import { buildTenantPath } from './lib/tenant'

const HomePage = lazy(() =>
  import('./pages/customer/HomePage').then((m) => ({ default: m.HomePage })),
)
const MenuPage = lazy(() =>
  import('./pages/customer/MenuPage').then((m) => ({ default: m.MenuPage })),
)
const PaymentPage = lazy(() =>
  import('./pages/customer/PaymentPage').then((m) => ({ default: m.PaymentPage })),
)
const OrderStatusPage = lazy(() =>
  import('./pages/customer/OrderStatusPage').then((m) => ({
    default: m.OrderStatusPage,
  })),
)

const LoginPage = lazy(() =>
  import('./pages/admin/LoginPage').then((m) => ({ default: m.LoginPage })),
)
const AdminLayout = lazy(() =>
  import('./components/AdminLayout').then((m) => ({ default: m.AdminLayout })),
)
const OrderBoardPage = lazy(() =>
  import('./pages/admin/OrderBoardPage').then((m) => ({
    default: m.OrderBoardPage,
  })),
)
const SalesHistoryPage = lazy(() =>
  import('./pages/admin/SalesHistoryPage').then((m) => ({
    default: m.SalesHistoryPage,
  })),
)
const DailyRecapPage = lazy(() =>
  import('./pages/admin/DailyRecapPage').then((m) => ({
    default: m.DailyRecapPage,
  })),
)
const AdminMenuPage = lazy(() =>
  import('./pages/admin/AdminMenuPage').then((m) => ({
    default: m.AdminMenuPage,
  })),
)
const AdminTablesPage = lazy(() =>
  import('./pages/admin/AdminTablesPage').then((m) => ({
    default: m.AdminTablesPage,
  })),
)
const AdminUsersPage = lazy(() =>
  import('./pages/admin/AdminUsersPage').then((m) => ({
    default: m.AdminUsersPage,
  })),
)

function AdminIndexRedirect() {
  return <Navigate to={buildTenantPath('/admin/orders')} replace />
}

function DemoHomeRedirect() {
  return <Navigate to={buildTenantPath('/t/teduh-meja-01')} replace />
}

function FallbackRedirect() {
  return <Navigate to={buildTenantPath('/t/teduh-meja-01')} replace />
}

class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
        <ErrorState
          title="Gagal memuat halaman"
          message="Koneksi terputus saat mengunduh halaman. Periksa jaringan lalu muat ulang."
          actionLabel="Muat ulang"
          onAction={() => window.location.reload()}
        />
      </main>
    )
  }
}

function RouteFallback() {
  const [isSlow, setIsSlow] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), 4000)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] overflow-hidden">
        <span className="network-progress-bar block h-full w-full origin-left bg-[var(--brand-accent)]" />
      </div>
      <div role="status" className="flex flex-col items-center gap-3 text-center">
        <span
          aria-hidden="true"
          className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--brand-primary)] border-t-transparent"
        />
        <span className="text-xs font-medium text-[var(--ink-secondary)]">
          {isSlow ? 'Koneksi agak lambat, masih memuat...' : 'Memuat halaman...'}
        </span>
        {isSlow && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-1 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
          >
            Muat ulang
          </button>
        )}
      </div>
    </main>
  )
}

function adminChildRoutes() {
  return (
    <>
      <Route index element={<AdminIndexRedirect />} />
      <Route path="orders" element={<OrderBoardPage />} />
      <Route path="history" element={<SalesHistoryPage />} />
      <Route path="recap" element={<DailyRecapPage />} />
      <Route element={<RequireAdmin />}>
        <Route path="menu" element={<AdminMenuPage />} />
        <Route path="tables" element={<AdminTablesPage />} />
        <Route path="users" element={<AdminUsersPage />} />
      </Route>
    </>
  )
}

function AnimatedRoutes() {
  const location = useLocation()
  // Keep /admin shell mounted while AdminLayout animates nested tab transitions.
  const routeKey = location.pathname.startsWith('/admin') ? '/admin' : location.pathname

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={routeKey}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      >
        <Routes location={location}>
          <Route path="/" element={<DemoHomeRedirect />} />
          <Route path="/scan" element={<HomePage />} />
          <Route path="/t/:token" element={<TableGate />}>
            <Route index element={<MenuPage />} />
          </Route>
          <Route path="/orders/:code/payment" element={<PaymentPage />} />
          <Route path="/orders/:code" element={<OrderStatusPage />} />
          <Route path="/admin/login" element={<LoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            {adminChildRoutes()}
          </Route>
          <Route path="*" element={<FallbackRedirect />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <NetworkStatusBar />
        <RouteErrorBoundary>
          <Suspense fallback={<RouteFallback />}>
            <AnimatedRoutes />
          </Suspense>
        </RouteErrorBoundary>
      </BrowserRouter>
    </MotionConfig>
  )
}
