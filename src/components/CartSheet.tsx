import { useRef, useState } from 'react'
import { formatRupiah } from '../lib/format'
import { isQonitaTenant } from '../lib/tenant'
import { useDialogFocus } from '../lib/useDialogFocus'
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
  const dialogRef = useRef<HTMLDivElement | null>(null)

  useDialogFocus(dialogRef, {
    open: isOpen,
    onClose,
    disabled: isSubmitting,
  })

  if (!isOpen) return null
  const isQonita = isQonitaTenant()
  const totalQty = items.reduce((sum, item) => sum + item.qty, 0)

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-[#201A16]/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-sheet-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose()
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-[var(--bg-canvas)] shadow-[0_20px_50px_rgba(32,26,22,0.24)] focus:outline-none sm:rounded-2xl"
      >
        <div className="flex flex-col items-center bg-[var(--bg-surface)] pt-2.5 sm:hidden">
          <span
            aria-hidden="true"
            className="h-1 w-10 rounded-full bg-[var(--border-strong)]"
          />
        </div>

        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3.5">
          <div>
            <h2
              id="cart-sheet-title"
              className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]"
            >
              Keranjang pesanan
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              {tableNumber ? `Meja ${tableNumber} · ` : ''}
              {totalQty > 0 ? `${totalQty} item · Bayar dengan QRIS` : 'Pilih menu untuk mulai pesan'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Tutup keranjang"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)] disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {items.length === 0 ? (
            <EmptyState
              title="Keranjang masih kosong"
              description={
                isQonita
                  ? 'Pilih dimsum atau minuman dari menu untuk mulai pesan.'
                  : 'Pilih menu terlebih dahulu untuk melanjutkan pembayaran.'
              }
              action={
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-primary)] px-6 text-sm font-semibold text-[var(--brand-on-primary)] hover:bg-[var(--brand-primary-hover)]"
                >
                  Pilih menu
                </button>
              }
            />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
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
                const addonLabel =
                  menuItem.cheese_upgrade_label?.trim() ||
                  (isQonita ? 'Tambah Isi Keju' : 'Opsi Tambahan')
                const showNoteInput = Boolean(note) || Boolean(expandedNotes[lineKey])

                return (
                  <li key={lineKey} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
                          {menuItem.name}
                          {variant ? ` (${variant.name})` : ''}
                        </h3>
                        {cheeseUpgrade && (
                          <p className="mt-1 inline-flex items-center rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-accent-ink)]">
                            + {addonLabel}
                            {menuItem.cheese_upgrade_per_pcs
                              ? ` (${cheeseUpgradeQty} pcs)`
                              : ''}
                          </p>
                        )}
                        <p className="mt-1 text-[13px] tabular-nums text-[var(--ink-secondary)]">
                          {formatRupiah(unitPrice)} × {qty} ={' '}
                          <span className="font-bold text-[var(--brand-primary)]">
                            {formatRupiah(unitPrice * qty)}
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1 rounded-xl bg-[var(--bg-subtle)] p-1 ring-1 ring-inset ring-[var(--border-subtle)]">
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
                              ? 'flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)] transition-colors hover:bg-[#FDE2DF]'
                              : 'flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-base font-bold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)]'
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
                          className="min-w-[26px] text-center text-sm font-bold tabular-nums text-[var(--ink-primary)]"
                          aria-live="polite"
                        >
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(lineKey, qty + 1)}
                          aria-label={`Tambah jumlah ${menuItem.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-base font-bold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)]"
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
                          placeholder={
                            isQonita
                              ? 'Contoh: chilli oil pisah, kurang pedas, sedikit es'
                              : 'Catatan opsional, mis. less sugar atau tanpa es'
                          }
                          className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedNotes((prev) => ({ ...prev, [lineKey]: true }))
                        }
                        className="inline-flex min-h-[44px] items-center text-xs font-semibold text-[var(--brand-accent-ink)] hover:underline"
                      >
                        + Tambah catatan dapur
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
              className="rounded-xl border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger-ink)]"
            >
              {errorMessage}
            </div>
          )}
        </div>

        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="mb-3 flex items-baseline justify-between">
            <div>
              <span className="text-sm font-semibold text-[var(--ink-secondary)]">
                Total pembayaran
              </span>
              <span className="ml-1.5 text-xs text-[var(--ink-secondary)]">
                ({totalQty} item)
              </span>
            </div>
            <span className="text-lg font-extrabold tabular-nums tracking-[-0.02em] text-[var(--brand-primary)]">
              {formatRupiah(totalPrice)}
            </span>
          </div>
          <button
            type="button"
            disabled={items.length === 0 || isSubmitting}
            onClick={onCheckout}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 text-[15px] font-bold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.985] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-secondary)]"
          >
            {isSubmitting ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                />
                Membuat QRIS...
              </>
            ) : (
              `Bayar QRIS · ${formatRupiah(totalPrice)}`
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
