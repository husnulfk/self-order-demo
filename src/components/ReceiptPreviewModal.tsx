import { useRef } from 'react'
import { formatDateTime, formatRupiah } from '../lib/format'
import { useDialogFocus } from '../lib/useDialogFocus'
import type { Order, ReceiptPaperWidth, StoreInfo } from '../lib/types'

interface ReceiptPreviewModalProps {
  order: Order | null
  store?: StoreInfo | null
  cashierName?: string
  paperWidth: ReceiptPaperWidth
  onPaperWidthChange: (width: ReceiptPaperWidth) => void
  isPrinting: boolean
  onPrint: (order: Order) => void
  onClose: () => void
}

export function ReceiptPreviewModal({
  order,
  store,
  cashierName,
  paperWidth,
  onPaperWidthChange,
  isPrinting,
  onPrint,
  onClose,
}: ReceiptPreviewModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null)

  useDialogFocus(dialogRef, {
    open: Boolean(order),
    onClose,
  })

  if (!order) return null

  const totalQty = order.items.reduce((sum, it) => sum + it.qty, 0)
  const alreadyPrinted = Boolean(order.printed_at)
  const is80 = paperWidth === '80mm'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#201A16]/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_20px_50px_rgba(32,26,22,0.22)] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2
              id="receipt-preview-title"
              className="text-base font-bold tracking-[-0.015em] text-[var(--ink-primary)]"
            >
              Pratinjau Struk Thermal
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              {order.code}, Meja {order.table_number || order.table_id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau struk"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle-hover)]"
          >
            ✕
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-2.5">
          <span className="text-xs font-medium text-[var(--ink-secondary)]">
            Ukuran kertas thermal
          </span>
          <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-1 text-xs font-semibold">
            {(['58mm', '80mm'] as const).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => onPaperWidthChange(size)}
                className={`min-h-[44px] rounded-lg px-3 transition-colors ${
                  paperWidth === size
                    ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto bg-[var(--bg-subtle)] p-5">
          <div
            className={`mx-auto rounded-sm bg-white px-4 py-5 font-mono text-black shadow-md ring-1 ring-black/10 ${
              is80 ? 'w-[302px] text-[12px]' : 'w-[224px] text-[10.5px]'
            } leading-[1.35]`}
          >
            <div className="text-center">
              <p className={`font-bold uppercase tracking-wide ${is80 ? 'text-[15px]' : 'text-[13px]'}`}>
                {store?.name || 'Self-Order Cafe'}
              </p>
              {store?.tagline && <p className="mt-0.5 text-[0.9em]">{store.tagline}</p>}
            </div>

            {alreadyPrinted && (
              <div className="mt-2 border border-dashed border-black px-1.5 py-0.5 text-center text-[0.9em] font-bold">
                *** CETAK ULANG (#{(order.print_count ?? 1) + 1}) ***
              </div>
            )}

            <hr className="my-2 border-0 border-t border-dashed border-black" />

            <div className={`my-1.5 border border-black py-1 text-center font-bold ${is80 ? 'text-[14px]' : 'text-[12.5px]'}`}>
              MEJA {order.table_number || order.table_id}
            </div>

            <div className="space-y-0.5">
              <div className="flex justify-between gap-2">
                <span>No. Order</span>
                <span className="text-right font-semibold">{order.code}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Waktu</span>
                <span className="text-right">{formatDateTime(order.paid_at ?? order.created_at)}</span>
              </div>
              {cashierName && (
                <div className="flex justify-between gap-2">
                  <span>Kasir</span>
                  <span className="text-right">{cashierName}</span>
                </div>
              )}
            </div>

            <hr className="my-2 border-0 border-t border-dashed border-black" />

            <div className="space-y-1.5">
              {order.items.map((item) => (
                <div key={item.id}>
                  <div className="flex justify-between gap-2 font-bold">
                    <span className="break-words">
                      {item.qty}x {item.name}
                    </span>
                    <span className="shrink-0 whitespace-nowrap">
                      {formatRupiah(item.price * item.qty)}
                    </span>
                  </div>
                  {item.qty > 1 && (
                    <div className="pl-2 text-[0.9em]">
                      {item.qty} x {formatRupiah(item.price)}
                    </div>
                  )}
                  {item.variant_name && (
                    <div className="pl-2 text-[0.9em]">Varian: {item.variant_name}</div>
                  )}
                  {item.addons_summary && (
                    <div className="pl-2 text-[0.9em]">+ {item.addons_summary}</div>
                  )}
                  {item.note && (
                    <div className="pl-2 text-[0.9em] italic">Cat: {item.note}</div>
                  )}
                </div>
              ))}
            </div>

            <hr className="my-2 border-0 border-t border-dashed border-black" />

            <div className="flex justify-between gap-2">
              <span>Total Item</span>
              <span>{totalQty} pcs</span>
            </div>
            <div className={`my-1 flex justify-between gap-2 font-bold ${is80 ? 'text-[14px]' : 'text-[12.5px]'}`}>
              <span>TOTAL</span>
              <span>{formatRupiah(order.total)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Pembayaran</span>
              <span>QRIS (LUNAS)</span>
            </div>

            <hr className="my-2 border-0 border-t border-dashed border-black" />

            <div className="text-center text-[0.9em]">
              <p>Terima kasih atas pesanan Anda!</p>
              {(store?.instagram || store?.whatsapp) && (
                <p className="mt-0.5 text-[0.85em]">
                  {[
                    store.instagram ? `IG: ${store.instagram}` : '',
                    store.whatsapp ? `WA: ${store.whatsapp}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-5 py-3.5">
          <div className="text-xs text-[var(--ink-secondary)]">
            {order.printed_at ? (
              <span>
                Tercetak {order.print_count ?? 1}× pada {formatDateTime(order.printed_at)}
              </span>
            ) : (
              <span>Belum pernah dicetak</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-subtle)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle-hover)]"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={isPrinting}
              onClick={() => onPrint(order)}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-primary)] px-4 text-xs font-semibold text-[var(--brand-on-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
            >
              {isPrinting ? 'Mencetak...' : alreadyPrinted ? 'Cetak ulang' : 'Cetak struk'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
