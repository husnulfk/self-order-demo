import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PrinterSettingsModal } from '../../components/PrinterSettingsModal'
import { ReceiptPreviewModal } from '../../components/ReceiptPreviewModal'
import { EmptyState, ErrorState } from '../../components/StateFeedback'
import {
  ApiError,
  getAdminOrders,
  getPublicStore,
  markOrderPrinted,
  updateOrderStatus,
} from '../../lib/api'
import { useAuth } from '../../lib/authContext'
import {
  formatRupiah,
  formatTime,
  formatWaitDuration,
  ORDER_STATUS_LABELS,
} from '../../lib/format'
import { playNotificationChime } from '../../lib/push'
import { POLL_INTERVAL_MS } from '../../lib/queryClient'
import {
  dispatchThermalReceipt,
  formatPrintModeLabel,
  loadLocalPrintedMap,
  loadPrinterPreferences,
  mergeLocalPrintState,
  recordLocalOrderPrint,
  savePrinterPreferences,
  selectAutoPrintableOrders,
  type LocalPrintedMap,
  type PrinterPreferences,
} from '../../lib/receiptPrinter'
import type { Order, OrderStatus, ReceiptPaperWidth } from '../../lib/types'

const COLUMNS: {
  status: OrderStatus
  title: string
  shortTitle: string
  nextStatus: OrderStatus
  actionLabel: string
  badgeClass: string
  accentDotClass: string
}[] = [
  {
    status: 'paid',
    title: 'Masuk (Dibayar)',
    shortTitle: 'Masuk',
    nextStatus: 'preparing',
    actionLabel: 'Proses pesanan',
    badgeClass: 'bg-[#F4ECE6] text-[#6B3E26]',
    accentDotClass: 'bg-[#6B3E26]',
  },
  {
    status: 'preparing',
    title: 'Sedang diproses',
    shortTitle: 'Diproses',
    nextStatus: 'ready',
    actionLabel: 'Tandai siap',
    badgeClass: 'bg-[#FEF4E6] text-[#8A4B08]',
    accentDotClass: 'bg-[#B76E00]',
  },
  {
    status: 'ready',
    title: 'Siap disajikan',
    shortTitle: 'Siap',
    nextStatus: 'completed',
    actionLabel: 'Selesaikan',
    badgeClass: 'bg-[#EAF7EE] text-[#1B6E3A]',
    accentDotClass: 'bg-[#1B6E3A]',
  },
]

function PrinterIcon({ className = 'h-4 w-4' }: { className?: string }) {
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
      <polyline points="6 9 6 2 18 2 18 9" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </svg>
  )
}

function OrderCard({
  order,
  actionLabel,
  nextStatus,
  badgeClass,
  canAdvance,
  isKitchenRole,
  nowMs,
  isUpdating,
  isPrinting,
  onAdvance,
  onReprint,
  onPreview,
}: {
  order: Order
  actionLabel: string
  nextStatus: OrderStatus
  badgeClass: string
  canAdvance: boolean
  isKitchenRole: boolean
  nowMs: number
  isUpdating: boolean
  isPrinting: boolean
  onAdvance: (orderId: number, status: OrderStatus) => void
  onReprint: (order: Order) => void
  onPreview: (order: Order) => void
}) {
  const isPrinted = Boolean(order.printed_at)
  const printCount = order.print_count ?? (isPrinted ? 1 : 0)
  const orderTime = order.paid_at ?? order.created_at
  const wait = formatWaitDuration(orderTime, nowMs)
  const isWaitingLong = wait.minutes >= 15 && order.status !== 'ready'

  return (
    <article
      className={`space-y-3 rounded-2xl border bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${
        isWaitingLong ? 'border-[#B42318]/35 ring-1 ring-[#B42318]/15' : 'border-black/[0.06]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex rounded-full bg-[#1D1D1F] px-3 py-1 text-sm font-semibold text-white">
              Meja {order.table_number}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                isWaitingLong
                  ? 'bg-[#FEF0EE] text-[#B42318]'
                  : 'bg-[#F5F5F7] text-[#6E6E73]'
              }`}
              title={`Masuk pukul ${formatTime(orderTime)}`}
            >
              {wait.label} · {formatTime(orderTime)}
            </span>
          </div>
          <p className="mt-1.5 truncate text-xs font-medium text-[#6E6E73]">
            {order.code}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
          >
            {ORDER_STATUS_LABELS[order.status] ?? order.status}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
              isPrinted
                ? 'bg-[#EAF7EE] text-[#1B6E3A]'
                : 'bg-[#F5F5F7] text-[#6E6E73]'
            }`}
          >
            <PrinterIcon className="h-3 w-3" />
            {isPrinted
              ? `Tercetak ${formatTime(order.printed_at)}${printCount > 1 ? ` (${printCount}×)` : ''}`
              : 'Belum dicetak'}
          </span>
        </div>
      </div>

      <ul className="divide-y divide-black/[0.06] text-sm">
        {order.items.map((item) => (
          <li key={item.id} className="py-2">
            <div className="flex justify-between gap-2">
              <span className="font-medium text-[#1D1D1F]">
                <span className="tabular-nums font-semibold">{item.qty}×</span>{' '}
                {item.name}
              </span>
              <span className="shrink-0 tabular-nums text-[#6E6E73]">
                {formatRupiah(item.price * item.qty)}
              </span>
            </div>
            {item.variant_name && (
              <p className="mt-0.5 text-xs text-[#6E6E73]">Varian: {item.variant_name}</p>
            )}
            {item.addons_summary && (
              <p className="mt-0.5 text-xs text-[#6E6E73]">+ {item.addons_summary}</p>
            )}
            {item.note && (
              <p className="mt-1 break-words rounded-lg bg-[#FEF4E6] px-2.5 py-1 text-xs font-medium text-[#8A4B08]">
                Catatan: {item.note}
              </p>
            )}
          </li>
        ))}
      </ul>

      <div className="flex items-baseline justify-between border-t border-black/[0.06] pt-2.5">
        <span className="text-xs font-medium text-[#6E6E73]">Total</span>
        <span className="text-sm font-semibold tabular-nums text-[#1D1D1F]">
          {formatRupiah(order.total)}
        </span>
      </div>

      {canAdvance ? (
        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onAdvance(order.id, nextStatus)}
          className="flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#1B6E3A] px-4 text-sm font-semibold text-white transition-transform hover:bg-[#15592E] active:scale-[0.985] disabled:bg-black/15 disabled:text-[#6E6E73]"
        >
          {isUpdating ? 'Memperbarui...' : actionLabel}
        </button>
      ) : isKitchenRole ? (
        <p className="rounded-xl bg-[#F5F5F7] px-3 py-2 text-center text-xs font-medium text-[#6E6E73]">
          Menunggu kasir menyelesaikan pesanan
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={isPrinting}
          onClick={() => onReprint(order)}
          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-3.5 text-xs font-semibold text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] transition-colors hover:bg-black/[0.06] disabled:opacity-50"
        >
          <PrinterIcon className="h-3.5 w-3.5" />
          {isPrinting ? 'Mencetak...' : isPrinted ? 'Cetak Ulang' : 'Cetak Struk'}
        </button>
        <button
          type="button"
          onClick={() => onPreview(order)}
          className="inline-flex min-h-[38px] items-center justify-center rounded-full bg-white px-3.5 text-xs font-medium text-[#6E6E73] ring-1 ring-inset ring-black/[0.08] transition-colors hover:bg-black/[0.03] hover:text-[#1D1D1F]"
        >
          Pratinjau
        </button>
      </div>
    </article>
  )
}

export function OrderBoardPage() {
  const qc = useQueryClient()
  const { user, tenantSlug } = useAuth()

  const [printerPrefsByTenant, setPrinterPrefsByTenant] = useState<
    Record<string, PrinterPreferences>
  >({})
  const printerPrefs =
    printerPrefsByTenant[tenantSlug] ?? loadPrinterPreferences(tenantSlug, user?.role)
  const [localPrintedByTenant, setLocalPrintedByTenant] = useState<
    Record<string, LocalPrintedMap>
  >({})
  const localPrintedMap = useMemo(
    () => localPrintedByTenant[tenantSlug] ?? loadLocalPrintedMap(tenantSlug),
    [localPrintedByTenant, tenantSlug],
  )
  const [previewOrder, setPreviewOrder] = useState<Order | null>(null)
  const [printerSettingsOpen, setPrinterSettingsOpen] = useState(false)
  const [boardFeedback, setBoardFeedback] = useState<{
    kind: 'info' | 'error'
    message: string
  } | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileColumn, setMobileColumn] = useState<OrderStatus | 'all'>('all')
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const updatePrinterPrefs = useCallback(
    (patch: Partial<PrinterPreferences>) => {
      setPrinterPrefsByTenant((prev) => {
        const current = prev[tenantSlug] ?? loadPrinterPreferences(tenantSlug, user?.role)
        const next = { ...current, ...patch }
        savePrinterPreferences(tenantSlug, next)
        return { ...prev, [tenantSlug]: next }
      })
    },
    [tenantSlug, user?.role],
  )

  const { data: storeInfo } = useQuery({
    queryKey: ['public-store', tenantSlug],
    queryFn: getPublicStore,
    staleTime: 5 * 60_000,
  })

  const {
    data: rawOrders = [],
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-orders', tenantSlug],
    queryFn: () => getAdminOrders(),
    refetchInterval: POLL_INTERVAL_MS,
  })

  const orders = useMemo(
    () => rawOrders.map((o) => mergeLocalPrintState(o, localPrintedMap)),
    [rawOrders, localPrintedMap],
  )

  const recordPrintedLocally = useCallback(
    (orderId: number, printedAtIso?: string | null, explicitCount?: number) => {
      const rec = recordLocalOrderPrint(tenantSlug, orderId, printedAtIso, explicitCount)
      setLocalPrintedByTenant((prev) => ({
        ...prev,
        [tenantSlug]: {
          ...(prev[tenantSlug] ?? loadLocalPrintedMap(tenantSlug)),
          [String(orderId)]: rec,
        },
      }))
      return rec
    },
    [tenantSlug],
  )

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return orders
    return orders.filter(
      (o) =>
        o.code.toLowerCase().includes(q) ||
        String(o.table_number || o.table_id).toLowerCase().includes(q) ||
        o.items.some((it) => it.name.toLowerCase().includes(q)),
    )
  }, [orders, searchQuery])

  const seenPaidIdsRef = useRef<Set<number> | null>(null)
  useEffect(() => {
    if (isLoading) return
    const paidIds = orders.filter((o) => o.status === 'paid').map((o) => o.id)
    if (seenPaidIdsRef.current === null) {
      seenPaidIdsRef.current = new Set(paidIds)
      return
    }
    const hasNewPaid = paidIds.some((id) => !seenPaidIdsRef.current?.has(id))
    if (hasNewPaid) {
      playNotificationChime()
    }
    seenPaidIdsRef.current = new Set(paidIds)
  }, [orders, isLoading])

  // Ref mencegah cetak ganda di tab yang sama saat polling 3 detik berjalan ketika proses cetak belum selesai;
  // deduplikasi antar-tab kasir ditangani secara atomik oleh kolom printed_at di server.
  const autoPrintingIdsRef = useRef<Set<number>>(new Set())
  const queueRunningRef = useRef(false)

  useEffect(() => {
    if (isLoading || !printerPrefs.autoPrint || queueRunningRef.current) return
    const candidates = selectAutoPrintableOrders(orders, autoPrintingIdsRef.current)
    if (candidates.length === 0) return

    let cancelled = false
    const processQueue = async () => {
      queueRunningRef.current = true
      try {
        for (const candidate of candidates) {
          if (cancelled) break
          autoPrintingIdsRef.current.add(candidate.id)
          try {
            const res = await markOrderPrinted(candidate.id, { reprint: false })
            recordPrintedLocally(
              res.order.id,
              res.order.printed_at,
              res.order.print_count,
            )
            qc.setQueryData<Order[]>(['admin-orders', tenantSlug], (prev) =>
              prev?.map((o) => (o.id === res.order.id ? res.order : o)),
            )
            if (res.printed) {
              await dispatchThermalReceipt(
                res.order,
                {
                  store: storeInfo,
                  cashierName: user?.username,
                  isReprint: false,
                  printCount: res.order.print_count,
                },
                printerPrefs,
              )
              setBoardFeedback({
                kind: 'info',
                message: `Struk Meja ${res.order.table_number || res.order.table_id} (${res.order.code}) tercetak.`,
              })
            }
          } catch (err) {
            const isEndpointMissing =
              err instanceof ApiError && (err.status === 404 || err.status === 405)
            if (isEndpointMissing) {
              // Simpan status cetak di localStorage agar kasir tetap bisa jalan tanpa cetak ganda
              // jika endpoint pencatatan cetak sedang tidak tersedia saat deploy berlangsung.
              const rec = recordPrintedLocally(candidate.id)
              const localOrder: Order = {
                ...candidate,
                printed_at: rec.printed_at,
                print_count: rec.print_count,
              }
              try {
                await dispatchThermalReceipt(
                  localOrder,
                  {
                    store: storeInfo,
                    cashierName: user?.username,
                    isReprint: false,
                    printCount: rec.print_count,
                  },
                  printerPrefs,
                )
                setBoardFeedback({
                  kind: 'info',
                  message: `Struk Meja ${candidate.table_number || candidate.table_id} (${candidate.code}) tercetak.`,
                })
              } catch (printErr) {
                setBoardFeedback({
                  kind: 'error',
                  message:
                    printErr instanceof Error
                      ? `Gagal cetak struk ${candidate.code}: ${printErr.message}`
                      : `Gagal cetak struk ${candidate.code}.`,
                })
              }
            } else {
              setBoardFeedback({
                kind: 'error',
                message:
                  err instanceof Error
                    ? `Gagal cetak struk ${candidate.code}: ${err.message}`
                    : `Gagal cetak struk ${candidate.code}.`,
              })
            }
          }
        }
      } finally {
        queueRunningRef.current = false
        void qc.invalidateQueries({ queryKey: ['admin-orders', tenantSlug] })
      }
    }

    void processQueue()
    return () => {
      cancelled = true
    }
  }, [
    isLoading,
    orders,
    printerPrefs,
    qc,
    recordPrintedLocally,
    storeInfo,
    tenantSlug,
    user?.username,
  ])

  const reprintMutation = useMutation({
    mutationFn: async (order: Order) => {
      const wasPrinted = Boolean(order.printed_at)
      const optimisticCount = (order.print_count ?? (wasPrinted ? 1 : 0)) + 1

      // Langsung kirim ke printer tanpa menunggu sinkronisasi backend agar latensi jaringan tidak menahan kasir.
      const printPromise = dispatchThermalReceipt(
        order,
        {
          store: storeInfo,
          cashierName: user?.username,
          isReprint: wasPrinted,
          printCount: optimisticCount,
        },
        printerPrefs,
      )

      let updatedOrder: Order = order

      try {
        const res = await markOrderPrinted(order.id, { reprint: true })
        updatedOrder = res.order
        recordPrintedLocally(res.order.id, res.order.printed_at, res.order.print_count)
        qc.setQueryData<Order[]>(['admin-orders', tenantSlug], (prev) =>
          prev?.map((o) => (o.id === res.order.id ? res.order : o)),
        )
      } catch {
        const rec = recordPrintedLocally(order.id)
        updatedOrder = {
          ...order,
          printed_at: rec.printed_at,
          print_count: rec.print_count,
        }
      }

      await printPromise
      return { order: updatedOrder, wasPrinted }
    },
    onSuccess: ({ order: updatedOrder, wasPrinted }) => {
      const tableNo = updatedOrder.table_number || updatedOrder.table_id
      setBoardFeedback({
        kind: 'info',
        message: `${wasPrinted ? 'Cetak ulang' : 'Struk'} Meja ${tableNo} (${updatedOrder.code}) dikirim ke printer.`,
      })
      setPreviewOrder((prev) => (prev?.id === updatedOrder.id ? updatedOrder : prev))
      void qc.invalidateQueries({ queryKey: ['admin-orders', tenantSlug] })
    },
    onError: (err) => {
      setBoardFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Gagal mencetak struk.',
      })
    },
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: OrderStatus }) =>
      updateOrderStatus(id, status),
    onSuccess: () => {
      setBoardFeedback(null)
      void qc.invalidateQueries({ queryKey: ['admin-orders', tenantSlug] })
    },
    onError: (err) => {
      setBoardFeedback({
        kind: 'error',
        message:
          err instanceof Error
            ? `Gagal memperbarui status pesanan: ${err.message}`
            : 'Gagal memperbarui status pesanan. Coba lagi.',
      })
    },
  })

  if (isLoading) {
    return (
      <div className="space-y-4" role="status" aria-busy="true">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-black/[0.08]" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((col) => (
            <div key={col} className="h-64 animate-pulse rounded-[24px] bg-black/[0.04]" />
          ))}
        </div>
        <span className="sr-only">Memuat daftar pesanan...</span>
      </div>
    )
  }

  if (isError) {
    return (
      <ErrorState
        title="Gagal memuat pesanan"
        message={error instanceof Error ? error.message : 'Koneksi gagal.'}
        actionLabel="Muat ulang"
        onAction={() => {
          void refetch()
        }}
      />
    )
  }

  const totalActiveOrders = orders.length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#1D1D1F]">
              Pesanan masuk
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF7EE] px-2.5 py-0.5 text-xs font-semibold text-[#1B6E3A]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#1B6E3A]" />
              Live · {totalActiveOrders} aktif
            </span>
          </div>
          <p className="mt-0.5 text-sm text-[#6E6E73]">
            Diperbarui tiap 3 detik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={printerPrefs.autoPrint}
            onClick={() => updatePrinterPrefs({ autoPrint: !printerPrefs.autoPrint })}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition-colors ${
              printerPrefs.autoPrint
                ? 'bg-[#EAF7EE] text-[#1B6E3A] ring-1 ring-inset ring-[#1B6E3A]/20 hover:bg-[#DCF1E3]'
                : 'bg-white text-[#6E6E73] ring-1 ring-inset ring-black/[0.08] hover:bg-black/[0.03]'
            }`}
            title="Cetak struk otomatis saat pesanan dibayar"
          >
            <PrinterIcon className="h-3.5 w-3.5" />
            Cetak Otomatis: {printerPrefs.autoPrint ? 'Aktif' : 'Nonaktif'}
          </button>

          <button
            type="button"
            onClick={() => setPrinterSettingsOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-3.5 text-xs font-semibold text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] transition-colors hover:bg-black/[0.03]"
            title="Pengaturan printer dan tes cetak"
          >
            <PrinterIcon className="h-3.5 w-3.5" />
            {formatPrintModeLabel(printerPrefs.printMode)} · {printerPrefs.paperWidth}
          </button>

          <div
            role="group"
            aria-label="Ukuran kertas struk thermal"
            className="inline-flex min-h-[42px] items-center rounded-full bg-white p-1 ring-1 ring-inset ring-black/[0.08]"
          >
            {(['58mm', '80mm'] as ReceiptPaperWidth[]).map((width) => (
              <button
                key={width}
                type="button"
                onClick={() => updatePrinterPrefs({ paperWidth: width })}
                className={`min-h-[32px] rounded-full px-3 text-xs font-semibold transition-colors ${
                  printerPrefs.paperWidth === width
                    ? 'bg-[#1D1D1F] text-white'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {width}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isFetching}
            onClick={() => {
              void refetch()
            }}
            className="inline-flex min-h-[42px] items-center rounded-full bg-white px-4 text-xs font-semibold text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] transition-colors hover:bg-black/[0.03] disabled:opacity-60"
          >
            {isFetching ? 'Menyegarkan...' : 'Muat ulang'}
          </button>
        </div>
      </div>

      {/* Search & narrow-screen status switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <label htmlFor="order-board-search" className="sr-only">
            Cari nomor meja, kode pesanan, atau nama menu
          </label>
          <input
            id="order-board-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari meja, kode, atau menu..."
            className="min-h-[42px] w-full rounded-full bg-white px-4 pr-9 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:ring-[#1D1D1F]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-xs font-semibold text-[#6E6E73] hover:bg-black/[0.06]"
            >
              ✕
            </button>
          )}
        </div>

        {/* Column quick filter for mobile/narrow tablets (< md) */}
        <div
          role="tablist"
          aria-label="Filter kolom status pesanan"
          className="no-scrollbar flex gap-1.5 overflow-x-auto md:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileColumn === 'all'}
            onClick={() => setMobileColumn('all')}
            className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-semibold transition-colors ${
              mobileColumn === 'all'
                ? 'bg-[#1D1D1F] text-white'
                : 'bg-white text-[#6E6E73] ring-1 ring-inset ring-black/[0.08]'
            }`}
          >
            Semua ({filteredOrders.length})
          </button>
          {COLUMNS.map((col) => {
            const count = filteredOrders.filter((o) => o.status === col.status).length
            return (
              <button
                key={col.status}
                type="button"
                role="tab"
                aria-selected={mobileColumn === col.status}
                onClick={() => setMobileColumn(col.status)}
                className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  mobileColumn === col.status
                    ? 'bg-[#1D1D1F] text-white'
                    : 'bg-white text-[#6E6E73] ring-1 ring-inset ring-black/[0.08]'
                }`}
              >
                {col.shortTitle} ({count})
              </button>
            )
          })}
        </div>
      </div>

      {boardFeedback && (
        <div
          role={boardFeedback.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-medium ${
            boardFeedback.kind === 'error'
              ? 'border border-[#B42318]/20 bg-[#FEF0EE] text-[#B42318]'
              : 'border border-[#1B6E3A]/20 bg-[#EAF7EE] text-[#1B6E3A]'
          }`}
        >
          <span>{boardFeedback.message}</span>
          <button
            type="button"
            onClick={() => setBoardFeedback(null)}
            className="shrink-0 font-semibold underline"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const colOrders = filteredOrders.filter((order) => order.status === col.status)
          const canAdvance = !(user?.role === 'kitchen' && col.nextStatus === 'completed')
          const hiddenOnMobile = mobileColumn !== 'all' && mobileColumn !== col.status
          return (
            <section
              key={col.status}
              aria-labelledby={`col-heading-${col.status}`}
              className={`flex flex-col gap-3 rounded-[24px] bg-black/[0.03] p-3.5 lg:p-4 ${
                hiddenOnMobile ? 'hidden md:flex' : 'flex'
              }`}
            >
              <header className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 rounded-full ${col.accentDotClass}`}
                  />
                  <h2
                    id={`col-heading-${col.status}`}
                    className="text-[15px] font-semibold tracking-[-0.01em] text-[#1D1D1F]"
                  >
                    {col.title}
                  </h2>
                </div>
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-2 text-xs font-semibold tabular-nums text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08]">
                  {colOrders.length}
                </span>
              </header>

              {colOrders.length === 0 ? (
                <EmptyState
                  title={
                    searchQuery.trim()
                      ? 'Tidak ada hasil'
                      : 'Belum ada pesanan'
                  }
                  description={
                    searchQuery.trim()
                      ? `Tidak ada pesanan "${col.shortTitle}" yang cocok dengan "${searchQuery.trim()}".`
                      : undefined
                  }
                />
              ) : (
                <div className="space-y-3">
                  {colOrders.map((order) => (
                    <OrderCard
                      key={order.id}
                      order={order}
                      actionLabel={col.actionLabel}
                      nextStatus={col.nextStatus}
                      badgeClass={col.badgeClass}
                      canAdvance={canAdvance}
                      isKitchenRole={user?.role === 'kitchen'}
                      nowMs={nowMs}
                      isUpdating={
                        statusMutation.isPending &&
                        statusMutation.variables?.id === order.id
                      }
                      isPrinting={
                        reprintMutation.isPending &&
                        reprintMutation.variables?.id === order.id
                      }
                      onAdvance={(id, status) =>
                        statusMutation.mutate({ id, status })
                      }
                      onReprint={(target) => reprintMutation.mutate(target)}
                      onPreview={(target) => setPreviewOrder(target)}
                    />
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>

      <ReceiptPreviewModal
        order={previewOrder}
        store={storeInfo}
        cashierName={user?.username}
        paperWidth={printerPrefs.paperWidth}
        onPaperWidthChange={(width) => updatePrinterPrefs({ paperWidth: width })}
        isPrinting={
          reprintMutation.isPending &&
          previewOrder !== null &&
          reprintMutation.variables?.id === previewOrder.id
        }
        onPrint={(target) => reprintMutation.mutate(target)}
        onClose={() => setPreviewOrder(null)}
      />

      {printerSettingsOpen && (
        <PrinterSettingsModal
          open={printerSettingsOpen}
          prefs={printerPrefs}
          store={storeInfo}
          onSave={updatePrinterPrefs}
          onClose={() => setPrinterSettingsOpen(false)}
        />
      )}
    </div>
  )
}
