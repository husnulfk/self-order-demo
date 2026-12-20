import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { formatRupiah } from '../lib/format'
import { isQonitaTenant } from '../lib/tenant'
import type { CartItem } from '../lib/types'
import { EmptyState } from './StateFeedback'
import { AnimatedNumber } from './ui/AnimatedNumber'
import { SmoothDrawer } from './ui/SmoothDrawer'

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
  const isQonita = isQonitaTenant()
  const totalQty = items.reduce((sum, item) => sum + item.qty, 0)

  const subtitleParts: string[] = []
  if (tableNumber) subtitleParts.push(`Meja ${tableNumber}`)
  if (totalQty > 0) {
    subtitleParts.push(`${totalQty} item, bayar dengan QRIS`)
  } else {
    subtitleParts.push('Pilih menu untuk mulai pesan')
  }

  return (
    <SmoothDrawer
      isOpen={isOpen}
      onClose={onClose}
      titleId="cart-sheet-title"
      disabled={isSubmitting}
      zIndexClass="z-30"
      maxHeightClass="max-h-[88vh]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3.5">
        <div>
          <h2
            id="cart-sheet-title"
            className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]"
          >
            Keranjang pesanan
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            {subtitleParts.join(', ')}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Tutup keranjang"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-[transform,background-color] duration-100 ease-out hover:bg-[var(--bg-subtle-hover)] active:scale-95 disabled:opacity-50"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto bg-[var(--bg-surface)]">
        {items.length === 0 ? (
          <div className="p-5">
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
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)] px-5">
            <AnimatePresence initial={false}>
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
                  <motion.li
                    key={lineKey}
                    layout="position"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="space-y-2.5 py-4"
                  >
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
                          className={`relative flex h-11 w-11 items-center justify-center rounded-lg transition-[transform,background-color,color] duration-100 ease-out active:scale-95 ${
                            qty === 1
                              ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)] hover:bg-[#FDE2DF]'
                              : 'bg-[var(--bg-surface)] text-base font-bold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]'
                          }`}
                        >
                          <AnimatePresence mode="popLayout" initial={false}>
                            {qty === 1 ? (
                              <motion.svg
                                key="trash"
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                initial={{ scale: 0.7, rotate: -18, opacity: 0 }}
                                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                                exit={{ scale: 0.7, rotate: 18, opacity: 0 }}
                                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                                className="h-4 w-4"
                              >
                                <path d="M3 6h18" />
                                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                              </motion.svg>
                            ) : (
                              <motion.span
                                key="minus"
                                aria-hidden="true"
                                initial={{ scale: 0.7, rotate: 18, opacity: 0 }}
                                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                                exit={{ scale: 0.7, rotate: -18, opacity: 0 }}
                                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                              >
                                −
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </button>
                        <span
                          className="min-w-[26px] text-center text-sm font-bold text-[var(--ink-primary)]"
                          aria-live="polite"
                        >
                          <AnimatedNumber value={qty} />
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(lineKey, qty + 1)}
                          aria-label={`Tambah jumlah ${menuItem.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-base font-bold text-[var(--brand-on-primary)] transition-[transform,background-color] duration-100 ease-out hover:bg-[var(--brand-primary-hover)] active:scale-95"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <AnimatePresence mode="popLayout" initial={false}>
                      {showNoteInput ? (
                        <motion.div
                          key="note-input"
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                        >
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
                        </motion.div>
                      ) : (
                        <motion.button
                          key="note-trigger"
                          type="button"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.12 }}
                          onClick={() =>
                            setExpandedNotes((prev) => ({ ...prev, [lineKey]: true }))
                          }
                          className="inline-flex min-h-[44px] items-center text-xs font-semibold text-[var(--brand-accent-ink)] hover:underline"
                        >
                          + Tambah catatan dapur
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
        )}

        {errorMessage && (
          <div className="px-5 pb-4">
            <div
              role="alert"
              className="rounded-xl border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger-ink)]"
            >
              {errorMessage}
            </div>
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
          <AnimatedNumber
            value={formatRupiah(totalPrice)}
            className="text-lg font-extrabold tracking-[-0.02em] text-[var(--brand-primary)]"
          />
        </div>
        <button
          type="button"
          disabled={items.length === 0 || isSubmitting}
          onClick={onCheckout}
          className="flex min-h-[50px] w-full items-center justify-between rounded-xl bg-[var(--brand-primary)] px-5 text-[15px] font-bold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.985] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-secondary)]"
        >
          {isSubmitting ? (
            <span className="flex w-full items-center justify-center gap-2">
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
              />
              Membuat QRIS...
            </span>
          ) : (
            <>
              <span>Bayar QRIS</span>
              <AnimatedNumber
                value={formatRupiah(totalPrice)}
                className={isQonita ? 'text-[var(--brand-accent)]' : 'text-white'}
              />
            </>
          )}
        </button>
      </div>
    </SmoothDrawer>
  )
}
