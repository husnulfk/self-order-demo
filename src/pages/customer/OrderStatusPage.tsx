import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { DemoModeBar } from '../../components/DemoModeBar'
import { OrderStatusStepper } from '../../components/OrderStatusStepper'
import { ErrorState } from '../../components/StateFeedback'
import { advanceDemoOrderStatus, ApiError, getOrderByCode, loginAdmin } from '../../lib/api'
import { useAuth } from '../../lib/authContext'
import { formatRupiah, ORDER_STATUS_DESCRIPTIONS } from '../../lib/format'
import {
  enableCustomerOrderNotifications,
  isPushSupported,
  playNotificationChime,
  syncCustomerOrderNotificationsIfGranted,
} from '../../lib/push'
import { POLL_INTERVAL_MS } from '../../lib/queryClient'
import { setActiveOrderCode } from '../../lib/storage'
import { buildTenantPath, getActiveTenantSlug, isQonitaTenant } from '../../lib/tenant'

export function OrderStatusPage() {
  const { code = '' } = useParams<{ code: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { isAuthenticated, login } = useAuth()
  const [openingCashier, setOpeningCashier] = useState(false)
  const tableToken = searchParams.get('t') || ''
  const tenantSlug = getActiveTenantSlug()
  const isQonita = isQonitaTenant(tenantSlug)
  const pushSupported = isPushSupported()
  const [notifSubscribed, setNotifSubscribed] = useState(false)
  const [notifBusy, setNotifBusy] = useState(false)
  const [notifError, setNotifError] = useState<string | null>(null)
  const prevStatusRef = useRef<string | undefined>(undefined)

  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['public-order', tenantSlug, code, tableToken],
    queryFn: () => getOrderByCode(code, tableToken || undefined),
    enabled: Boolean(code),
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      if (status === 'completed' || status === 'expired' || status === 'cancelled') {
        return false
      }
      return POLL_INTERVAL_MS
    },
  })

  useEffect(() => {
    if (!tableToken) return
    if (
      order?.status === 'completed' ||
      order?.status === 'expired' ||
      order?.status === 'cancelled'
    ) {
      setActiveOrderCode(tableToken, null)
    } else if (
      isError &&
      error instanceof ApiError &&
      (error.status === 403 || error.status === 404)
    ) {
      setActiveOrderCode(tableToken, null)
    }
  }, [tableToken, order?.status, isError, error])

  useEffect(() => {
    if (!order?.code || !pushSupported) return
    if (
      order.status === 'ready' ||
      order.status === 'completed' ||
      order.status === 'expired' ||
      order.status === 'cancelled'
    ) {
      return
    }
    let active = true
    void syncCustomerOrderNotificationsIfGranted(order.code, tableToken || undefined).then(
      (synced) => {
        if (active && synced) setNotifSubscribed(true)
      },
    )
    return () => {
      active = false
    }
  }, [order?.code, order?.status, tableToken, pushSupported])

  useEffect(() => {
    if (
      prevStatusRef.current &&
      prevStatusRef.current !== 'ready' &&
      order?.status === 'ready'
    ) {
      playNotificationChime()
    }
    prevStatusRef.current = order?.status
  }, [order?.status])

  const handleEnableNotif = async () => {
    if (!order?.code) return
    setNotifError(null)
    setNotifBusy(true)
    try {
      await enableCustomerOrderNotifications(order.code, tableToken || undefined)
      setNotifSubscribed(true)
    } catch (err) {
      setNotifError(
        err instanceof Error ? err.message : 'Gagal mengaktifkan notifikasi.',
      )
    } finally {
      setNotifBusy(false)
    }
  }

  const advanceMutation = useMutation({
    mutationFn: () => advanceDemoOrderStatus(code),
    onSuccess: (updated) => {
      queryClient.setQueryData(['public-order', tenantSlug, code, tableToken], updated)
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      void queryClient.invalidateQueries({ queryKey: ['demo-paid-count'] })
    },
  })

  const handleOpenCashierBoard = async () => {
    if (openingCashier) return
    setOpeningCashier(true)
    try {
      if (!isAuthenticated) {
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
      setOpeningCashier(false)
    }
  }

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
        <p role="status" className="text-sm font-medium text-[var(--ink-secondary)]">
          Memuat status pesanan...
        </p>
      </main>
    )
  }

  if (isError || !order) {
    const isTableMismatch =
      error instanceof ApiError && (error.status === 403 || error.status === 404)
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
        <ErrorState
          title="Pesanan tidak ditemukan"
          message={
            error instanceof Error
              ? error.message
              : 'Kode pesanan tidak valid atau koneksi bermasalah.'
          }
          actionLabel={
            tableToken && isTableMismatch ? 'Kembali ke menu meja' : 'Coba lagi'
          }
          onAction={() => {
            if (tableToken && isTableMismatch) {
              navigate(buildTenantPath(`/t/${encodeURIComponent(tableToken)}`), { replace: true })
            } else {
              void refetch()
            }
          }}
        />
      </main>
    )
  }

  const paymentUrl = tableToken
    ? buildTenantPath(`/orders/${encodeURIComponent(order.code)}/payment?t=${encodeURIComponent(tableToken)}`)
    : buildTenantPath(`/orders/${encodeURIComponent(order.code)}/payment`)
  const isTerminal =
    order.status === 'completed' ||
    order.status === 'expired' ||
    order.status === 'cancelled'

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)]">
      <DemoModeBar />
      <main className="mx-auto max-w-lg space-y-5 px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
      {isQonita ? (
        <header className="rounded-2xl bg-[#8B1A14] px-5 py-6 text-center text-white">
          <div className="mx-auto mb-2 flex items-center justify-center gap-2">
            <img
              src="/qonita-logo.webp"
              alt="Qonita Dimsum"
              width={32}
              height={32}
              decoding="async"
              className="h-8 w-8 rounded-full object-contain ring-1 ring-[#F8C957]/60"
            />
            <p className="text-xs font-bold text-[#F8C957]">
              Qonita Dimsum · Meja {order.table_number}
            </p>
          </div>
          <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-white">
            {order.code}
          </h1>
          <p className="mt-1.5 text-xs text-[#FFF3CF]">
            Status diperbarui otomatis.
          </p>
        </header>
      ) : (
        <header className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-6 text-center">
          <p className="text-xs font-semibold text-[var(--brand-accent-ink)]">
            Meja {order.table_number}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
            {order.code}
          </h1>
          <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
            Status diperbarui otomatis setiap 3 detik.
          </p>
        </header>
      )}

      <section
        aria-label="Status pesanan"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <OrderStatusStepper status={order.status} />

        {ORDER_STATUS_DESCRIPTIONS[order.status] && (
          <p className="mt-4 text-center text-sm leading-relaxed text-[var(--ink-secondary)]">
            {ORDER_STATUS_DESCRIPTIONS[order.status]}
          </p>
        )}

        {order.status === 'pending_payment' && (
          <div className="mt-5">
            <Link
              to={paymentUrl}
              className="inline-flex min-h-[50px] w-full items-center justify-center rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.985]"
            >
              Lanjutkan pembayaran QRIS
            </Link>
          </div>
        )}

        {pushSupported &&
          (order.status === 'paid' || order.status === 'preparing') && (
            <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              {notifSubscribed ? (
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--status-success-ink)]">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 shrink-0"
                  >
                    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                  </svg>
                  <span>Notifikasi aktif. Kami beri kabar saat pesanan siap.</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div>
                    <p className="text-sm font-bold text-[var(--ink-primary)]">
                      Ingatkan saat pesanan siap
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      Aktifkan notifikasi agar mendapat kabar saat pesanan siap disajikan.
                    </p>
                  </div>
                  {notifError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-[var(--status-danger-ink)]"
                    >
                      {notifError}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={notifBusy}
                    onClick={() => {
                      void handleEnableNotif()
                    }}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--brand-primary)] ring-1 ring-inset ring-[var(--border-strong)] transition-colors hover:bg-[var(--brand-accent-soft)] disabled:opacity-50"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4 w-4"
                    >
                      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                    </svg>
                    {notifBusy ? 'Mengaktifkan...' : 'Aktifkan notifikasi'}
                  </button>
                </div>
              )}
            </div>
          )}

        {(order.status === 'paid' || order.status === 'preparing' || order.status === 'ready') && (
          <div className="mt-5 space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              Kontrol Demo (simulasi dapur &amp; kasir)
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={advanceMutation.isPending}
                onClick={() => advanceMutation.mutate()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[var(--brand-primary)] px-4 text-xs font-semibold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
              >
                {advanceMutation.isPending
                  ? 'Memperbarui...'
                  : order.status === 'paid'
                    ? 'Proses di dapur'
                    : order.status === 'preparing'
                      ? 'Tandai siap disajikan'
                      : 'Selesaikan pesanan'}
              </button>
              <button
                type="button"
                disabled={openingCashier}
                onClick={() => {
                  void handleOpenCashierBoard()
                }}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)] disabled:opacity-50"
              >
                {openingCashier ? 'Membuka...' : 'Lihat di Kasir'}
              </button>
            </div>
          </div>
        )}

        {tableToken && (
          <div className="mt-5">
            <Link
              to={buildTenantPath(`/t/${encodeURIComponent(tableToken)}`)}
              className={
                isTerminal
                  ? 'inline-flex min-h-[50px] w-full items-center justify-center rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.985]'
                  : 'inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--bg-subtle)] px-5 text-sm font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)]'
              }
            >
              {isTerminal ? 'Pesan lagi' : 'Pesan menu tambahan'}
            </Link>
          </div>
        )}
      </section>

      <section
        aria-labelledby="order-detail-heading"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <h2
          id="order-detail-heading"
          className="text-[15px] font-bold tracking-[-0.01em] text-[var(--ink-primary)]"
        >
          Detail pesanan
        </h2>
        <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--ink-primary)]">
                  <span className="font-bold tabular-nums text-[var(--brand-primary)]">
                    {item.qty}×
                  </span>{' '}
                  {item.name}
                </p>
                {item.note && (
                  <p className="mt-0.5 break-words text-xs text-[var(--ink-secondary)]">
                    Catatan: {item.note}
                  </p>
                )}
              </div>
              <p className="shrink-0 text-sm font-semibold tabular-nums text-[var(--ink-primary)]">
                {formatRupiah(item.price * item.qty)}
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-baseline justify-between border-t border-[var(--border-subtle)] pt-3.5">
          <span className="text-sm font-semibold text-[var(--ink-secondary)]">
            Total
          </span>
          <span className="text-lg font-extrabold tabular-nums tracking-[-0.015em] text-[var(--brand-primary)]">
            {formatRupiah(order.total)}
          </span>
        </div>
      </section>
      </main>
    </div>
  )
}
