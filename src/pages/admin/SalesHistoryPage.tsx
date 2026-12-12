import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ReceiptPreviewModal } from '../../components/ReceiptPreviewModal'
import { EmptyState, ErrorState } from '../../components/StateFeedback'
import { getPublicStore, getSalesHistory, markOrderPrinted } from '../../lib/api'
import { useAuth } from '../../lib/authContext'
import {
  formatDateTime,
  formatRupiah,
  getTodayDateInput,
  ORDER_STATUS_LABELS,
} from '../../lib/format'
import {
  dispatchThermalReceipt,
  loadPrinterPreferences,
  recordLocalOrderPrint,
  savePrinterPreferences,
} from '../../lib/receiptPrinter'
import type { Order, OrderStatus, ReceiptPaperWidth } from '../../lib/types'

const STATUS_BADGE_MAP: Record<OrderStatus, string> = {
  pending_payment: 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]',
  paid: 'bg-[var(--brand-accent-soft)] text-[var(--brand-accent-ink)]',
  preparing: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]',
  ready: 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]',
  completed: 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]',
  expired: 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]',
  cancelled: 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]',
}

const PRINTABLE_STATUSES = new Set<OrderStatus>(['paid', 'preparing', 'ready', 'completed'])

export function SalesHistoryPage() {
  const qc = useQueryClient()
  const { user, tenantSlug } = useAuth()
  const [fromDate, setFromDate] = useState(() => getTodayDateInput(-7))
  const [toDate, setToDate] = useState(() => getTodayDateInput(0))
  const [status, setStatus] = useState('sales')
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [previewOrder, setPreviewOrder] = useState<Order | null>(null)
  const [paperWidth, setPaperWidth] = useState<ReceiptPaperWidth>(
    () => loadPrinterPreferences(tenantSlug, user?.role).paperWidth,
  )
  const [printFeedback, setPrintFeedback] = useState<{
    kind: 'info' | 'error'
    message: string
  } | null>(null)
  const limit = 20

  const todayDate = getTodayDateInput(0)
  const sevenDaysAgo = getTodayDateInput(-7)
  const thirtyDaysAgo = getTodayDateInput(-30)

  const applyDatePreset = (from: string, to: string) => {
    setFromDate(from)
    setToDate(to)
    setPage(1)
  }

  const { data: storeInfo } = useQuery({
    queryKey: ['public-store', tenantSlug],
    queryFn: getPublicStore,
    staleTime: 5 * 60_000,
  })

  const handlePaperWidthChange = (nextWidth: ReceiptPaperWidth) => {
    setPaperWidth(nextWidth)
    const current = loadPrinterPreferences(tenantSlug, user?.role)
    savePrinterPreferences(tenantSlug, { ...current, paperWidth: nextWidth })
  }

  const reprintMutation = useMutation({
    mutationFn: async (order: Order) => {
      const wasPrinted = Boolean(order.printed_at)
      const optimisticCount = (order.print_count ?? (wasPrinted ? 1 : 0)) + 1
      const currentPrefs = {
        ...loadPrinterPreferences(tenantSlug, user?.role),
        paperWidth,
      }

      // Langsung kirim ke printer tanpa menunggu sinkronisasi backend agar latensi jaringan tidak menahan kasir.
      const printPromise = dispatchThermalReceipt(
        order,
        {
          store: storeInfo,
          cashierName: user?.username,
          isReprint: wasPrinted,
          printCount: optimisticCount,
        },
        currentPrefs,
      )

      let updatedOrder: Order = order

      try {
        const res = await markOrderPrinted(order.id, { reprint: true })
        updatedOrder = res.order
        recordLocalOrderPrint(tenantSlug, res.order.id, res.order.printed_at, res.order.print_count)
      } catch {
        const rec = recordLocalOrderPrint(tenantSlug, order.id)
        updatedOrder = {
          ...order,
          printed_at: rec.printed_at,
          print_count: rec.print_count,
        }
      }

      await printPromise
      return {
        order: updatedOrder,
        wasPrinted,
      }
    },
    onSuccess: ({ order: updatedOrder, wasPrinted }) => {
      setPrintFeedback({
        kind: 'info',
        message: `${wasPrinted ? 'Cetak ulang' : 'Struk'} ${updatedOrder.code} dikirim ke printer.`,
      })
      setPreviewOrder((prev) => (prev?.id === updatedOrder.id ? updatedOrder : prev))
      void qc.invalidateQueries({ queryKey: ['sales-history'] })
    },
    onError: (err) => {
      setPrintFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Gagal mencetak struk.',
      })
    },
  })

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['sales-history', { fromDate, toDate, status, searchQuery, page, limit }],
    queryFn: () =>
      getSalesHistory({
        from: fromDate || undefined,
        to: toDate || undefined,
        status,
        q: searchQuery || undefined,
        page,
        limit,
      }),
  })

  const items = data?.items ?? []
  const pagination = data?.pagination
  const summary = data?.summary

  const handleReset = () => {
    setFromDate(getTodayDateInput(-7))
    setToDate(getTodayDateInput(0))
    setStatus('sales')
    setSearchInput('')
    setSearchQuery('')
    setPage(1)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
            Riwayat penjualan
          </h1>
          <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
            Daftar transaksi dan detail pesanan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void refetch()
          }}
          disabled={isFetching}
          className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
        >
          {isFetching ? 'Memuat...' : 'Muat ulang'}
        </button>
      </div>

      {/* Filters */}
      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--ink-secondary)]">Rentang cepat:</span>
          {[
            { label: 'Hari ini', from: todayDate, to: todayDate },
            { label: '7 hari', from: sevenDaysAgo, to: todayDate },
            { label: '30 hari', from: thirtyDaysAgo, to: todayDate },
          ].map((preset) => {
            const active = fromDate === preset.from && toDate === preset.to
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={active}
                onClick={() => applyDatePreset(preset.from, preset.to)}
                className={`inline-flex min-h-[44px] items-center rounded-xl px-4 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]'
                }`}
              >
                {preset.label}
              </button>
            )
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            setSearchQuery(searchInput.trim())
            setPage(1)
          }}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div>
            <label
              htmlFor="history-from"
              className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Dari tanggal
            </label>
            <input
              id="history-from"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value)
                setPage(1)
              }}
              className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
            />
          </div>

          <div>
            <label
              htmlFor="history-to"
              className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Sampai tanggal
            </label>
            <input
              id="history-to"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value)
                setPage(1)
              }}
              className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
            />
          </div>

          <div>
            <label
              htmlFor="history-status"
              className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Status
            </label>
            <select
              id="history-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(1)
              }}
              className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
            >
              <option value="sales">Penjualan Berhasil</option>
              <option value="all">Semua Status</option>
              <option value="paid">Dibayar</option>
              <option value="preparing">Diproses</option>
              <option value="ready">Siap</option>
              <option value="completed">Selesai</option>
              <option value="expired">Kedaluwarsa</option>
              <option value="cancelled">Dibatalkan</option>
              <option value="pending_payment">Menunggu Pembayaran</option>
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label
              htmlFor="history-search"
              className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Cari kode pesanan atau meja
            </label>
            <div className="flex gap-2">
              <input
                id="history-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Contoh: ORD- atau 1"
                className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-semibold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.98]"
              >
                Cari
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]"
              >
                Reset
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Summary KPIs */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--ink-secondary)]">Total transaksi</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-[-0.02em] text-[var(--ink-primary)]">
            {summary?.total_orders ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--ink-secondary)]">Total pendapatan</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-[-0.02em] text-[var(--status-success-ink)]">
            {formatRupiah(summary?.total_revenue ?? 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--ink-secondary)]">Total item terjual</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-[-0.02em] text-[var(--brand-accent-ink)]">
            {summary?.total_items_sold ?? 0}
          </p>
        </div>
      </section>

      {/* Table */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="mb-4 text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
          Daftar transaksi
        </h2>

        {printFeedback && (
          <div
            role={printFeedback.kind === 'error' ? 'alert' : 'status'}
            className={`mb-4 flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
              printFeedback.kind === 'error'
                ? 'border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]'
                : 'border border-[var(--status-success-ink)]/25 bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
            }`}
          >
            <span>{printFeedback.message}</span>
            <button
              type="button"
              onClick={() => setPrintFeedback(null)}
              className="min-h-[44px] shrink-0 px-2 font-semibold underline"
            >
              Tutup
            </button>
          </div>
        )}

        {isLoading ? (
          <p role="status" className="text-sm text-[var(--ink-secondary)]">
            Memuat riwayat penjualan...
          </p>
        ) : isError ? (
          <ErrorState
            message={error instanceof Error ? error.message : 'Gagal memuat riwayat penjualan.'}
            actionLabel="Coba lagi"
            onAction={() => {
              void refetch()
            }}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="Belum ada transaksi"
            description="Tidak ada data transaksi yang cocok dengan filter saat ini."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-secondary)]">
                    <th scope="col" className="py-3 pr-4">
                      Waktu
                    </th>
                    <th scope="col" className="py-3 pr-4">
                      Kode
                    </th>
                    <th scope="col" className="py-3 pr-4">
                      Meja
                    </th>
                    <th scope="col" className="py-3 pr-4">
                      Item pesanan
                    </th>
                    <th scope="col" className="py-3 pr-4">
                      Status
                    </th>
                    <th scope="col" className="py-3 pr-4 text-right">
                      Total
                    </th>
                    <th scope="col" className="py-3 text-right">
                      Struk
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {items.map((order) => (
                    <tr key={order.id} className="align-top">
                      <td className="py-3.5 pr-4 whitespace-nowrap text-xs text-[var(--ink-secondary)]">
                        {formatDateTime(order.paid_at ?? order.created_at)}
                      </td>
                      <td className="py-3.5 pr-4 font-semibold text-[var(--ink-primary)]">
                        {order.code}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap text-[var(--ink-primary)]">
                        Meja {order.table_number || order.table_id}
                      </td>
                      <td className="py-3.5 pr-4">
                        <ul className="space-y-1 text-xs text-[var(--ink-primary)]">
                          {order.items.map((it) => (
                            <li key={it.id}>
                              <span className="font-semibold tabular-nums">{it.qty}×</span>{' '}
                              {it.name}
                              {it.note ? (
                                <span className="text-[var(--brand-accent-ink)]"> ({it.note})</span>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            STATUS_BADGE_MAP[order.status] ?? 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                          }`}
                        >
                          {ORDER_STATUS_LABELS[order.status] ?? order.status}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 text-right font-semibold tabular-nums text-[var(--ink-primary)]">
                        {formatRupiah(order.total)}
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        {PRINTABLE_STATUSES.has(order.status) ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={
                                reprintMutation.isPending &&
                                reprintMutation.variables?.id === order.id
                              }
                              onClick={() => reprintMutation.mutate(order)}
                              className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)] disabled:opacity-50"
                            >
                              {reprintMutation.isPending &&
                              reprintMutation.variables?.id === order.id
                                ? 'Mencetak...'
                                : order.printed_at
                                  ? 'Cetak ulang'
                                  : 'Cetak'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewOrder(order)}
                              className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            >
                              Lihat
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--ink-secondary)]">
                            <span aria-hidden="true">-</span>
                            <span className="sr-only">Struk tidak tersedia</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination && pagination.total_pages > 1 && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                <p className="text-xs text-[var(--ink-secondary)]">
                  Halaman <span className="font-semibold text-[var(--ink-primary)]">{pagination.page}</span>{' '}
                  dari <span className="font-semibold text-[var(--ink-primary)]">{pagination.total_pages}</span>{' '}
                  ({pagination.total_items} transaksi)
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-subtle)] px-4 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)] disabled:opacity-45"
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={page >= pagination.total_pages}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-subtle)] px-4 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)] disabled:opacity-45"
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <ReceiptPreviewModal
        order={previewOrder}
        store={storeInfo}
        cashierName={user?.username}
        paperWidth={paperWidth}
        onPaperWidthChange={handlePaperWidthChange}
        isPrinting={
          reprintMutation.isPending &&
          previewOrder !== null &&
          reprintMutation.variables?.id === previewOrder.id
        }
        onPrint={(target) => reprintMutation.mutate(target)}
        onClose={() => setPreviewOrder(null)}
      />
    </div>
  )
}
