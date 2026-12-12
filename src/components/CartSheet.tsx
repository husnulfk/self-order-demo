import { useEffect, useState } from 'react'
import { formatRupiah } from '../lib/format'
import type { CartItem } from '../lib/types'
import { EmptyState } from './StateFeedback'

interface CartSheetProps {
  isOpen: boolean
  tableNumber?: string
  items: CartItem[]
  totalPrice: number
  isSubmitting: boolean
  errorMessage?: string | null
  onClose: () => void
  onUpdateQty: (lineKey: string, qty: number) => void
  onUpdateNote: (lineKey: string, note: string) => void
  onCheckout: () => void
}

export function CartSheet({
  isOpen,
  tableNumber,
  items,
  totalPrice,
  isSubmitting,
  errorMessage,
  onClose,
  onUpdateQty,
  onUpdateNote,
  onCheckout,
}: CartSheetProps) {
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose()
      }
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, isSubmitting, onClose])

  if (!isOpen) return null
  const totalQty = items.reduce((sum, item) => sum + item.qty, 0)

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-[#18221D]/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-sheet-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose()
        }
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-[#F7F8F5] shadow-[0_20px_60px_rgba(24,34,29,0.24)] sm:rounded-[28px]">
        <div className="flex flex-col items-center bg-white pt-2.5 sm:hidden">
          <span aria-hidden="true" className="h-1 w-9 rounded-full bg-[#18221D]/15" />
        </div>

        <div className="flex items-center justify-between border-b border-[#18221D]/8 bg-white px-5 py-3.5">
          <div>
            <h2
              id="cart-sheet-title"
              className="font-display text-[18px] font-bold tracking-[-0.015em] text-[#18221D]"
            >
              Keranjang pesanan
            </h2>
            <p className="text-xs text-[#526058]">
              {tableNumber ? `Meja ${tableNumber}, ` : ''}
              {totalQty > 0 ? `${totalQty} item siap dibayar dengan QRIS` : 'Pilih menu untuk mulai pesan'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Tutup keranjang"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#F7F8F5] text-sm font-medium text-[#18221D] transition-colors hover:bg-[#18221D]/8 disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {items.length === 0 ? (
            <EmptyState
              title="Keranjang masih kosong"
              description="Pilih kopi atau pastry favorit Anda untuk melanjutkan pembayaran."
              action={
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center rounded-full bg-[#1E4D3B] px-6 text-sm font-semibold text-white hover:bg-[#15392B]"
                >
                  Pilih menu
                </button>
              }
            />
          ) : (
            <ul className="divide-y divide-[#18221D]/8 overflow-hidden rounded-2xl border border-[#18221D]/8 bg-white">
              {items.map((entry) => {
                const {
                  lineKey,
                  menuItem,
                  variant,
                  cheeseUpgrade,
                  cheeseUpgradeQty,
                  unitPrice,
                  qty,
                  note,
                } = entry
                const addonLabel = menuItem.cheese_upgrade_label?.trim() || 'Opsi tambahan'
                const showNoteInput = Boolean(note) || Boolean(expandedNotes[lineKey])

                return (
                  <li key={lineKey} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[#18221D]">
                          {menuItem.name}
                          {variant ? ` (${variant.name})` : ''}
                        </h3>
                        {cheeseUpgrade && (
                          <p className="mt-1 inline-flex items-center rounded-full bg-[#F7EEDF] px-2.5 py-0.5 text-xs font-semibold text-[#8A5112]">
                            + {addonLabel}
                            {menuItem.cheese_upgrade_per_pcs ? ` (${cheeseUpgradeQty} pcs)` : ''}
                          </p>
                        )}
                        <p className="mt-1 text-[13px] tabular-nums text-[#526058]">
                          {formatRupiah(unitPrice)} × {qty} ={' '}
                          <span className="font-semibold text-[#18221D]">
                            {formatRupiah(unitPrice * qty)}
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1 rounded-full bg-[#F7F8F5] p-1 ring-1 ring-inset ring-[#18221D]/10">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(lineKey, qty - 1)}
                          aria-label={
                            qty === 1
                              ? `Hapus ${menuItem.name} dari keranjang`
                              : `Kurangi jumlah ${menuItem.name}`
                          }
                          className={
                            qty === 1
                              ? 'flex h-9 w-9 items-center justify-center rounded-full bg-[#FEF0EE] text-[#B42318] transition-colors hover:bg-[#FDE2DF]'
                              : 'flex h-9 w-9 items-center justify-center rounded-full bg-white text-base font-semibold text-[#18221D] shadow-xs hover:bg-[#18221D]/5'
                          }
                        >
                          {qty === 1 ? (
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
                              <path d="M3 6h18" />
                              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                            </svg>
                          ) : (
                            '−'
                          )}
                        </button>
                        <span
                          className="min-w-[26px] text-center text-sm font-semibold tabular-nums text-[#18221D]"
                          aria-live="polite"
                        >
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(lineKey, qty + 1)}
                          aria-label={`Tambah jumlah ${menuItem.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1E4D3B] text-base font-semibold text-white hover:bg-[#15392B]"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {showNoteInput ? (
                      <div>
                        <label htmlFor={`note-${lineKey}`} className="sr-only">
                          Catatan untuk {menuItem.name}
                        </label>
                        <input
                          id={`note-${lineKey}`}
                          type="text"
                          maxLength={120}
                          value={note}
                          onChange={(e) => onUpdateNote(lineKey, e.target.value)}
                          placeholder="Catatan opsional, mis. less sugar atau sedikit es"
                          className="min-h-[42px] w-full rounded-xl bg-[#F7F8F5] px-3.5 text-sm text-[#18221D] ring-1 ring-inset ring-[#18221D]/10 placeholder:text-[#526058]/70 focus:bg-white focus:ring-[#1E4D3B]"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedNotes((prev) => ({ ...prev, [lineKey]: true }))
                        }
                        className="inline-flex min-h-[32px] items-center text-xs font-medium text-[#526058] hover:text-[#1E4D3B]"
                      >
                        + Tambah catatan barista
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-2xl border border-[#B42318]/20 bg-[#FEF0EE] px-4 py-3 text-sm font-medium text-[#B42318]"
            >
              {errorMessage}
            </div>
          )}
        </div>

        <div className="border-t border-[#18221D]/8 bg-white px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="mb-3 flex items-baseline justify-between">
            <div>
              <span className="text-sm font-medium text-[#526058]">Total pembayaran</span>
              <span className="ml-1.5 text-xs text-[#526058]">({totalQty} item)</span>
            </div>
            <span className="font-display text-lg font-bold tabular-nums tracking-[-0.02em] text-[#18221D]">
              {formatRupiah(totalPrice)}
            </span>
          </div>
          <button
            type="button"
            disabled={items.length === 0 || isSubmitting}
            onClick={onCheckout}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#1E4D3B] px-5 text-[15px] font-semibold text-white transition-transform hover:bg-[#15392B] active:scale-[0.985] disabled:bg-[#18221D]/15 disabled:text-[#526058]"
          >
            {isSubmitting ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                />
                Membuat kode QRIS...
              </>
            ) : (
              `Lanjut bayar ${formatRupiah(totalPrice)}`
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
