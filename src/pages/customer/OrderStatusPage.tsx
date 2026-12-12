import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { OrderStatusStepper } from '../../components/OrderStatusStepper'
import { ErrorState } from '../../components/StateFeedback'
import { advanceDemoOrderStatus, ApiError, getOrderByCode } from '../../lib/api'
import { formatRupiah, ORDER_STATUS_DESCRIPTIONS } from '../../lib/format'
import { POLL_INTERVAL_MS } from '../../lib/queryClient'
import { setActiveOrderCode } from '../../lib/storage'

export function OrderStatusPage() {
  const { code = '' } = useParams<{ code: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const tableToken = searchParams.get('t') || ''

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
    } else if (isError && error instanceof ApiError && (error.status === 403 || error.status === 404)) {
      setActiveOrderCode(tableToken, null)
    }
  }, [tableToken, order?.status, isError, error])

  const advanceMutation = useMutation({
    mutationFn: () => advanceDemoOrderStatus(code),
    onSuccess: (updated) => {
      queryClient.setQueryData(['public-order', code, tableToken], updated)
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
    },
  })

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7F8F5] p-4">
        <p role="status" className="text-sm font-medium text-[#526058]">
          Memuat status pesanan...
        </p>
      </main>
    )
  }

  if (isError || !order) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7F8F5] p-4">
        <ErrorState
          title="Pesanan tidak ditemukan"
          message={error instanceof Error ? error.message : 'Kode pesanan tidak valid.'}
          actionLabel={tableToken ? 'Kembali ke menu meja' : 'Coba lagi'}
          onAction={() => {
            if (tableToken) {
              navigate(`/t/${encodeURIComponent(tableToken)}`, { replace: true })
            } else {
              void refetch()
            }
          }}
        />
      </main>
    )
  }

  const paymentUrl = tableToken
    ? `/orders/${encodeURIComponent(order.code)}/payment?t=${encodeURIComponent(tableToken)}`
    : `/orders/${encodeURIComponent(order.code)}/payment`
  const isTerminal =
    order.status === 'completed' ||
    order.status === 'expired' ||
    order.status === 'cancelled'
  const canAdvanceDemo =
    order.status === 'paid' || order.status === 'preparing' || order.status === 'ready'

  return (
    <main className="mx-auto min-h-screen max-w-lg space-y-5 bg-[#F7F8F5] px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <header className="rounded-[26px] bg-[#1E4D3B] px-5 py-6 text-center text-white">
        <p className="text-xs font-medium text-[#F7EEDF]">
          Kopi Teduh, Meja {order.table_number}
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.02em] text-white">
          {order.code}
        </h1>
        <p className="mt-1.5 text-xs text-white/80">
          Status pesanan tersinkron langsung dengan papan dapur
        </p>
      </header>

      <section
        aria-label="Status pesanan"
        className="rounded-[24px] border border-[#18221D]/8 bg-white p-5"
      >
        <OrderStatusStepper status={order.status} />

        {ORDER_STATUS_DESCRIPTIONS[order.status] && (
          <p className="mt-4 text-center text-sm leading-relaxed text-[#526058]">
            {ORDER_STATUS_DESCRIPTIONS[order.status]}
          </p>
        )}

        {order.status === 'pending_payment' && (
          <div className="mt-5">
            <Link
              to={paymentUrl}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#1E4D3B] px-5 text-sm font-semibold text-white transition-transform hover:bg-[#15392B] active:scale-[0.985]"
            >
              Lanjutkan pembayaran QRIS
            </Link>
          </div>
        )}

        {canAdvanceDemo && (
          <div className="mt-5 rounded-2xl border border-[#1E4D3B]/15 bg-[#F7F8F5] p-3.5">
            <p className="text-xs font-medium text-[#526058]">
              Mode demo: simulasikan progres dapur atau kelola dari dashboard kasir.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={advanceMutation.isPending}
                onClick={() => advanceMutation.mutate()}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full bg-[#1E4D3B] px-4 text-xs font-semibold text-white hover:bg-[#15392B] disabled:opacity-50"
              >
                {advanceMutation.isPending ? 'Memperbarui...' : 'Majukan status pesanan'}
              </button>
              <Link
                to="/admin/login"
                className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-white px-4 text-xs font-semibold text-[#18221D] ring-1 ring-inset ring-[#18221D]/12 hover:bg-[#ECEFE9]"
              >
                Buka kasir
              </Link>
            </div>
          </div>
        )}

        {tableToken && (
          <div className="mt-4">
            <Link
              to={`/t/${encodeURIComponent(tableToken)}`}
              className={
                isTerminal
                  ? 'inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#1E4D3B] px-5 text-sm font-semibold text-white hover:bg-[#15392B]'
                  : 'inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#F7F8F5] px-5 text-sm font-semibold text-[#18221D] ring-1 ring-inset ring-[#18221D]/10 hover:bg-[#ECEFE9]'
              }
            >
              {isTerminal ? 'Pesan lagi' : 'Pesan menu tambahan'}
            </Link>
          </div>
        )}
      </section>

      <section
        aria-labelledby="order-detail-heading"
        className="rounded-[24px] border border-[#18221D]/8 bg-white p-5"
      >
        <h2
          id="order-detail-heading"
          className="font-display text-[16px] font-bold tracking-[-0.01em] text-[#18221D]"
        >
          Detail pesanan
        </h2>
        <ul className="mt-3 divide-y divide-[#18221D]/8">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#18221D]">
                  <span className="font-bold tabular-nums text-[#1E4D3B]">{item.qty}×</span>{' '}
                  {item.name}
                </p>
                {item.note && (
                  <p className="mt-0.5 break-words text-xs text-[#526058]">
                    Catatan: {item.note}
                  </p>
                )}
              </div>
              <p className="shrink-0 text-sm font-semibold tabular-nums text-[#18221D]">
                {formatRupiah(item.price * item.qty)}
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-baseline justify-between border-t border-[#18221D]/10 pt-3.5">
          <span className="text-sm font-medium text-[#526058]">Total</span>
          <span className="font-display text-lg font-bold tabular-nums text-[#1E4D3B]">
            {formatRupiah(order.total)}
          </span>
        </div>
      </section>
    </main>
  )
}
