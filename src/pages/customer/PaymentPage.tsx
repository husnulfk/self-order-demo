import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ErrorState } from '../../components/StateFeedback'
import { getOrderByCode, simulateDemoPayment } from '../../lib/api'
import { formatRupiah, ORDER_STATUS_LABELS } from '../../lib/format'
import { POLL_INTERVAL_MS } from '../../lib/queryClient'
import { setActiveOrderCode } from '../../lib/storage'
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
  const location = useLocation()
  const queryClient = useQueryClient()
  const state = (location.state as PaymentLocationState | null) ?? null
  const tableToken = searchParams.get('t') || state?.tableToken || ''

  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['public-order', code, tableToken],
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
  const expiresAt = order?.expires_at ?? state?.initialOrder?.expires_at
  const total = order?.total ?? state?.initialOrder?.total ?? 0
  const status = order?.status ?? state?.initialOrder?.status ?? 'pending_payment'
  const tableNumber = order?.table_number ?? state?.tableNumber ?? ''
  const orderItems = order?.items ?? []
  const totalItemQty = orderItems.reduce((sum, it) => sum + it.qty, 0)

  const statusUrl = tableToken
    ? `/orders/${encodeURIComponent(code)}?t=${encodeURIComponent(tableToken)}`
    : `/orders/${encodeURIComponent(code)}`

  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  useEffect(() => {
    if (!expiresAt) return
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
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
      queryClient.setQueryData(['public-order', code, tableToken], updated)
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      navigate(statusUrl, { replace: true })
    },
  })

  if (isLoading && !state?.initialOrder) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7F8F5] p-4">
        <p role="status" className="text-sm font-medium text-[#526058]">
          Menyiapkan kode QRIS...
        </p>
      </main>
    )
  }

  if (isError && !state?.initialOrder) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7F8F5] p-4">
        <ErrorState
          title="Gagal memuat pembayaran"
          message={error instanceof Error ? error.message : 'Pesanan tidak ditemukan.'}
          actionLabel="Coba lagi"
          onAction={() => void refetch()}
        />
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-between bg-[#F7F8F5] px-4 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="space-y-5">
        <header className="rounded-[26px] bg-[#1E4D3B] px-5 py-6 text-center text-white">
          <p className="text-xs font-medium text-[#F7EEDF]">
            Pembayaran QRIS Kopi Teduh{tableNumber ? `, Meja ${tableNumber}` : ''}
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tabular-nums tracking-[-0.03em] text-white">
            {formatRupiah(total)}
          </h1>
          <p className="mt-1.5 text-xs text-white/80">
            Kode pesanan <span className="font-bold text-[#F7EEDF]">{code}</span>
          </p>
        </header>

        {isExpired ? (
          <ErrorState
            title="Waktu pembayaran habis"
            message="Batas waktu QRIS telah berakhir. Buat pesanan baru untuk mendapatkan kode QRIS baru."
            actionLabel="Kembali ke menu"
            onAction={() => {
              navigate(tableToken ? `/t/${encodeURIComponent(tableToken)}` : '/')
            }}
          />
        ) : (
          <section
            aria-label="Kode QRIS"
            className="flex flex-col items-center rounded-[28px] border border-[#18221D]/8 bg-white px-6 py-7"
          >
            {qrString ? (
              <div className="rounded-2xl border border-[#18221D]/10 bg-white p-3">
                <QRCodeSVG
                  value={qrString}
                  size={224}
                  level="M"
                  includeMargin
                  title={`Kode QRIS untuk pesanan ${code}`}
                />
              </div>
            ) : (
              <div className="flex h-56 w-56 items-center justify-center rounded-2xl bg-[#F7F8F5] text-sm text-[#526058]">
                QRIS tidak tersedia
              </div>
            )}

            <div className="mt-5 flex flex-col items-center gap-2 text-center">
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center rounded-full bg-[#F7EEDF] px-3.5 py-1 text-xs font-semibold text-[#8A5112]"
              >
                {ORDER_STATUS_LABELS[status] ?? status}
              </span>

              {expiresAt && (
                <p className="text-sm text-[#526058]">
                  Sisa waktu{' '}
                  <span className="font-bold tabular-nums text-[#B42318]">
                    {formatCountdown(remainingSeconds)}
                  </span>
                </p>
              )}

              <p className="mt-0.5 max-w-xs text-xs leading-relaxed text-[#526058]">
                Pada mode demo ini, tekan tombol simulasi di bawah untuk menyelesaikan pembayaran
                QRIS secara instan.
              </p>
            </div>

            {orderItems.length > 0 && (
              <details className="mt-5 w-full rounded-2xl border border-[#18221D]/8 bg-[#F7F8F5] px-4 py-3 text-left">
                <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-[#18221D]">
                  <span>Ringkasan pesanan ({totalItemQty} item)</span>
                  <span className="text-[#1E4D3B]">Lihat detail</span>
                </summary>
                <ul className="mt-2.5 divide-y divide-[#18221D]/8 border-t border-[#18221D]/8 pt-2 text-xs text-[#18221D]">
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
          </section>
        )}
      </div>

      <footer className="mt-6 flex flex-col gap-2">
        {!isExpired && (
          <button
            type="button"
            disabled={simulatePayMutation.isPending}
            onClick={() => simulatePayMutation.mutate()}
            className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#1E4D3B] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(30,77,59,0.25)] transition-transform hover:bg-[#15392B] active:scale-[0.985] disabled:opacity-50"
          >
            {simulatePayMutation.isPending
              ? 'Memverifikasi pembayaran...'
              : 'Simulasi bayar QRIS berhasil'}
          </button>
        )}
        <div className="flex items-center justify-center gap-4">
          <Link
            to={statusUrl}
            className="inline-flex min-h-[44px] items-center justify-center px-3 text-sm font-medium text-[#526058] hover:text-[#18221D]"
          >
            Lihat detail pesanan
          </Link>
          {tableToken && (
            <Link
              to={`/t/${encodeURIComponent(tableToken)}`}
              className="inline-flex min-h-[44px] items-center justify-center px-3 text-sm font-semibold text-[#1E4D3B] hover:underline"
            >
              Kembali ke menu
            </Link>
          )}
        </div>
      </footer>
    </main>
  )
}
