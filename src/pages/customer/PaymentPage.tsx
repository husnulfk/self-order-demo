import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { DemoModeBar } from '../../components/DemoModeBar'
import { ErrorState } from '../../components/StateFeedback'
import { getOrderByCode, simulateDemoPayment } from '../../lib/api'
import { formatRupiah, ORDER_STATUS_LABELS } from '../../lib/format'
import { POLL_INTERVAL_MS } from '../../lib/queryClient'
import { setActiveOrderCode } from '../../lib/storage'
import { buildTenantPath, getActiveTenantSlug, isQonitaTenant } from '../../lib/tenant'
import type { CreateOrderResponse } from '../../lib/types'

interface PaymentLocationState {
  initialOrder?: CreateOrderResponse
  tableToken?: string
  tableNumber?: string
}

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function PaymentPage() {
  const { code = '' } = useParams<{ code: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const location = useLocation()
  const state = (location.state as PaymentLocationState | null) ?? null
  const tableToken = searchParams.get('t') || state?.tableToken || ''
  const tenantSlug = getActiveTenantSlug()
  const isQonita = isQonitaTenant(tenantSlug)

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
      if (status && status !== 'pending_payment') return false
      return POLL_INTERVAL_MS
    },
  })

  const qrString = order?.qr_string ?? state?.initialOrder?.qr_string ?? ''
  // Hanya tampilkan tautan simulator jika gateway benar-benar mengembalikan URL sandbox,
  // supaya tombol demo tidak pernah bocor ke halaman checkout production.
  const rawQrCodeUrl = order?.qr_code_url ?? state?.initialOrder?.qr_code_url ?? ''
  const sandboxQrUrl = rawQrCodeUrl.includes('sandbox.midtrans.com') ? rawQrCodeUrl : ''
  const expiresAt = order?.expires_at ?? state?.initialOrder?.expires_at
  const total = order?.total ?? state?.initialOrder?.total ?? 0
  const status = order?.status ?? state?.initialOrder?.status ?? 'pending_payment'
  const tableNumber = order?.table_number ?? state?.tableNumber ?? ''
  const orderItems = order?.items ?? []
  const totalItemQty = orderItems.reduce((sum, it) => sum + it.qty, 0)
  const [copiedUrl, setCopiedUrl] = useState(false)

  const handleCopySandboxUrl = async () => {
    if (!sandboxQrUrl) return
    try {
      await navigator.clipboard.writeText(sandboxQrUrl)
      setCopiedUrl(true)
      window.setTimeout(() => setCopiedUrl(false), 2000)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = sandboxQrUrl
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
      setCopiedUrl(true)
      window.setTimeout(() => setCopiedUrl(false), 2000)
    }
  }
  const statusUrl = tableToken
    ? buildTenantPath(`/orders/${encodeURIComponent(code)}?t=${encodeURIComponent(tableToken)}`)
    : buildTenantPath(`/orders/${encodeURIComponent(code)}`)

  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  useEffect(() => {
    if (!expiresAt) return
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [expiresAt])

  const remainingSeconds = expiresAt
    ? Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000))
    : 0

  useEffect(() => {
    if (
      status === 'paid' ||
      status === 'preparing' ||
      status === 'ready' ||
      status === 'completed'
    ) {
      navigate(statusUrl, { replace: true })
    }
  }, [status, statusUrl, navigate])

  const isExpired =
    status === 'expired' ||
    status === 'cancelled' ||
    (Boolean(expiresAt) && remainingSeconds <= 0 && status === 'pending_payment')

  useEffect(() => {
    if (isExpired && tableToken) {
      setActiveOrderCode(tableToken, null)
    }
  }, [isExpired, tableToken])

  const simulatePayMutation = useMutation({
    mutationFn: () => simulateDemoPayment(code),
    onSuccess: (updated) => {
      queryClient.setQueryData(['public-order', tenantSlug, code, tableToken], updated)
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      void queryClient.invalidateQueries({ queryKey: ['demo-paid-count'] })
      navigate(statusUrl, { replace: true })
    },
  })

  if (isLoading && !state?.initialOrder) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
        <p role="status" className="text-sm font-medium text-[var(--ink-secondary)]">
          Menyiapkan pembayaran QRIS...
        </p>
      </main>
    )
  }

  if (isError && !state?.initialOrder) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
        <ErrorState
          title="Gagal memuat pembayaran"
          message={
            error instanceof Error
              ? error.message
              : 'Kode pesanan tidak ditemukan. Kembali ke menu untuk pesan ulang.'
          }
          actionLabel="Coba lagi"
          onAction={() => {
            void refetch()
          }}
        />
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)]">
      <DemoModeBar />
      <main className="mx-auto flex min-h-[calc(100vh-52px)] max-w-lg flex-col justify-between px-4 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="space-y-5">
        {isQonita ? (
          <header className="rounded-2xl bg-[#8B1A14] px-5 py-6 text-center text-white">
            <div className="mx-auto mb-2.5 flex items-center justify-center gap-2">
              <img
                src="/qonita-logo.webp"
                alt="Qonita Dimsum"
                width={32}
                height={32}
                decoding="async"
                className="h-8 w-8 rounded-full object-contain ring-1 ring-[#F8C957]/60"
              />
              <span className="text-xs font-bold text-[#F8C957]">
                Pembayaran QRIS · Qonita Dimsum
              </span>
            </div>
            <h1 className="text-3xl font-extrabold tabular-nums tracking-[-0.03em] text-white">
              {formatRupiah(total)}
            </h1>
            <p className="mt-1.5 text-xs text-[#FFF3CF]">
              {tableNumber ? `Meja ${tableNumber} · ` : ''}
              Kode <span className="font-bold text-[#F8C957]">{code}</span>
            </p>
          </header>
        ) : (
          <header className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-6 text-center">
            <p className="text-xs font-semibold text-[var(--brand-accent-ink)]">
              Pembayaran QRIS{tableNumber ? ` · Meja ${tableNumber}` : ''}
            </p>
            <h1 className="mt-1 text-3xl font-bold tabular-nums tracking-[-0.03em] text-[var(--ink-primary)]">
              {formatRupiah(total)}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
              Kode pesanan{' '}
              <span className="font-semibold text-[var(--ink-primary)]">{code}</span>
            </p>
          </header>
        )}

        {isExpired ? (
          <ErrorState
            title="Waktu pembayaran habis"
            message="Kode QRIS sudah tidak berlaku. Buat pesanan baru untuk mendapatkan kode QRIS baru."
            actionLabel="Pesan lagi"
            onAction={() => {
              if (tableToken) {
                navigate(buildTenantPath(`/t/${encodeURIComponent(tableToken)}`))
              } else {
                navigate(buildTenantPath('/'))
              }
            }}
          />
        ) : (
          <section
            aria-label="Kode QRIS"
            className="flex flex-col items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-7"
          >
            {qrString ? (
              <div
                className={
                  isQonita
                    ? 'rounded-2xl border-2 border-[#F8C957] bg-white p-3'
                    : 'rounded-2xl border border-[var(--border-subtle)] bg-white p-3'
                }
              >
                <QRCodeSVG
                  value={qrString}
                  size={232}
                  level="M"
                  includeMargin
                  title={`Kode QRIS untuk pesanan ${code}`}
                />
              </div>
            ) : (
              <div className="flex h-60 w-60 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-sm text-[var(--ink-secondary)]">
                QRIS tidak tersedia
              </div>
            )}

            <div className="mt-5 flex flex-col items-center gap-2 text-center">
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center rounded-full bg-[var(--status-warning-bg)] px-3.5 py-1 text-xs font-semibold text-[var(--status-warning-ink)]"
              >
                Status: {ORDER_STATUS_LABELS[status] ?? status}
              </span>

              {expiresAt && (
                <p className="text-sm text-[var(--ink-secondary)]">
                  Sisa waktu{' '}
                  <span className="font-bold tabular-nums text-[var(--status-danger-ink)]">
                    {formatCountdown(remainingSeconds)}
                  </span>
                </p>
              )}

              <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--ink-secondary)]">
                Tekan tombol simulasi di bawah untuk menyelesaikan pembayaran QRIS pada demo ini.
              </p>
            </div>

            {orderItems.length > 0 && (
              <details className="mt-5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-left">
                <summary className="flex min-h-[28px] list-none items-center justify-between text-xs font-semibold text-[var(--ink-primary)]">
                  <span>Ringkasan pesanan ({totalItemQty} item)</span>
                  <span className="text-[var(--brand-accent-ink)]">Lihat detail</span>
                </summary>
                <ul className="mt-2.5 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] pt-2 text-xs text-[var(--ink-primary)]">
                  {orderItems.map((it) => (
                    <li key={it.id} className="flex items-start justify-between gap-2 py-1.5">
                      <span className="min-w-0">
                        <strong className="tabular-nums">{it.qty}×</strong> {it.name}
                      </span>
                      <span className="shrink-0 font-medium tabular-nums">
                        {formatRupiah(it.price * it.qty)}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {sandboxQrUrl && (
              <details className="mt-3 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--brand-accent-soft)] p-3.5 text-left">
                <summary className="flex min-h-[28px] list-none items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--brand-accent-ink)]">
                    Mode Demo: Link QRIS Midtrans Sandbox
                  </span>
                  <span className="text-xs font-semibold text-[var(--ink-primary)] underline">
                    Buka
                  </span>
                </summary>
                <div className="mt-2.5 space-y-2">
                  <p className="select-all break-all rounded-lg bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs leading-relaxed text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)]">
                    {sandboxQrUrl}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopySandboxUrl()
                    }}
                    className={`inline-flex min-h-[44px] items-center rounded-xl px-4 text-xs font-semibold transition-colors ${
                      copiedUrl
                        ? 'bg-[var(--status-success-ink)] text-white'
                        : 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] hover:bg-[var(--brand-primary-hover)]'
                    }`}
                  >
                    {copiedUrl ? '✓ Tersalin' : 'Salin link sandbox'}
                  </button>
                </div>
              </details>
            )}
          </section>
        )}
      </div>

      <footer className="mt-6 flex flex-col gap-2">
        {!isExpired && (
          <button
            type="button"
            disabled={simulatePayMutation.isPending}
            onClick={() => simulatePayMutation.mutate()}
            className="inline-flex min-h-[50px] w-full items-center justify-center rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.985] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-secondary)]"
          >
            {simulatePayMutation.isPending ? 'Memproses pembayaran...' : 'Simulasi bayar QRIS'}
          </button>
        )}
        <div className="flex items-center justify-center gap-4">
          <Link
            to={statusUrl}
            className="inline-flex min-h-[44px] items-center justify-center px-3 text-sm font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
          >
            Lihat detail pesanan
          </Link>
          {tableToken && (
            <Link
              to={buildTenantPath(`/t/${encodeURIComponent(tableToken)}`)}
              className="inline-flex min-h-[44px] items-center justify-center px-3 text-sm font-semibold text-[var(--brand-accent-ink)] transition-colors hover:underline"
            >
              Kembali ke menu
            </Link>
          )}
        </div>
      </footer>
      </main>
    </div>
  )
}
