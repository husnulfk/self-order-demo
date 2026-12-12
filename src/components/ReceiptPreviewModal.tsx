import { useEffect } from 'react'
import { formatDateTime, formatRupiah } from '../lib/format'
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
  useEffect(() => {
    if (!order) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [order, onClose])

  if (!order) return null

  const totalQty = order.items.reduce((sum, it) => sum + it.qty, 0)
  const alreadyPrinted = Boolean(order.printed_at)
  const is80 = paperWidth === '80mm'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl ring-1 ring-black/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4">
          <div>
            <h2
              id="receipt-preview-title"
              className="text-base font-semibold tracking-[-0.015em] text-[#1D1D1F]"
            >
              Pratinjau Struk Thermal
            </h2>
            <p className="text-xs text-[#6E6E73]">
              {order.code} · Meja {order.table_number || order.table_id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau struk"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] hover:bg-black/[0.08]"
          >
            ✕
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-black/[0.06] bg-[#FAFAFC] px-5 py-2.5">
          <span className="text-xs font-medium text-[#6E6E73]">Ukuran kertas thermal</span>
          <div className="inline-flex rounded-full bg-black/[0.06] p-0.5 text-xs font-semibold">
            {(['58mm', '80mm'] as const).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => onPaperWidthChange(size)}
                className={`rounded-full px-3 py-1 transition-colors ${
                  paperWidth === size
                    ? 'bg-white text-[#1D1D1F] shadow-xs'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto bg-[#ECECEF] p-5">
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

        <div className="flex items-center justify-between gap-3 border-t border-black/[0.06] px-5 py-3.5">
          <div className="text-xs text-[#6E6E73]">
            {order.printed_at ? (
              <span>
                Tercetak {order.print_count ?? 1}× · {formatDateTime(order.printed_at)}
              </span>
            ) : (
              <span>Belum pernah dicetak</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[40px] items-center rounded-full bg-[#F5F5F7] px-4 text-xs font-medium text-[#1D1D1F] hover:bg-black/[0.06]"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={isPrinting}
              onClick={() => onPrint(order)}
              className="inline-flex min-h-[40px] items-center rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white hover:bg-black/85 disabled:opacity-50"
            >
              {isPrinting ? 'Mencetak...' : alreadyPrinted ? 'Cetak Ulang' : 'Cetak Struk'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
