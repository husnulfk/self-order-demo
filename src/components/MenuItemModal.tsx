import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { resolveAssetUrl } from '../lib/api'
import { computeCartUnitPrice } from '../lib/cartContext'
import { formatRupiah } from '../lib/format'
import { isQonitaTenant } from '../lib/tenant'
import type { MenuItem, MenuVariant } from '../lib/types'
import { AnimatedNumber } from './ui/AnimatedNumber'
import { SmoothDrawer } from './ui/SmoothDrawer'

interface MenuItemModalProps {
  item: MenuItem | null
  onClose: () => void
  onConfirm: (payload: {
    item: MenuItem
    variant?: MenuVariant
    cheeseUpgrade: boolean
    cheeseUpgradeQty: number
    qty: number
    note: string
  }) => void
}

export function MenuItemModal({ item, onClose, onConfirm }: MenuItemModalProps) {
  return (
    <SmoothDrawer
      isOpen={Boolean(item)}
      onClose={onClose}
      titleId="menu-item-modal-title"
      zIndexClass="z-40"
      maxHeightClass="max-h-[90vh]"
    >
      {item && (
        <MenuItemModalContent
          key={item.id}
          item={item}
          onClose={onClose}
          onConfirm={onConfirm}
        />
      )}
    </SmoothDrawer>
  )
}

function MenuItemModalContent({
  item,
  onClose,
  onConfirm,
}: {
  item: MenuItem
  onClose: () => void
  onConfirm: MenuItemModalProps['onConfirm']
}) {
  const isQonita = isQonitaTenant()
  const variants = item.variants ?? []
  const firstAvailableVariant =
    variants.find((v) => v.is_available) ?? variants[0]

  const [selectedVariantId, setSelectedVariantId] = useState<number | undefined>(
    firstAvailableVariant?.id,
  )
  const [cheeseUpgrade, setCheeseUpgrade] = useState(false)
  const [cheeseUpgradeQty, setCheeseUpgradeQty] = useState(1)
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')

  const selectedVariant = variants.find((v) => v.id === selectedVariantId)
  const hasVariants = variants.length > 0
  const maxUpgradePcs = item.cheese_upgrade_max_pcs || 16
  const addonLabel =
    item.cheese_upgrade_label?.trim() ||
    (isQonita ? 'Tambah Isi Keju' : 'Opsi Tambahan')
  const unitPrice = computeCartUnitPrice(
    item,
    selectedVariant,
    cheeseUpgrade,
    cheeseUpgradeQty,
  )
  const lineTotal = unitPrice * qty
  const imageSrc = resolveAssetUrl(item.image_url)
  const canSubmit =
    item.is_available && (!hasVariants || Boolean(selectedVariant?.is_available))

  const handleSubmit = () => {
    if (!canSubmit) return
    onConfirm({
      item,
      variant: selectedVariant,
      cheeseUpgrade,
      cheeseUpgradeQty: cheeseUpgrade
        ? item.cheese_upgrade_per_pcs
          ? cheeseUpgradeQty
          : 1
        : 0,
      qty,
      note,
    })
    onClose()
  }

  return (
    <>
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4">
        <div className="flex min-w-0 items-center gap-3.5">
          {imageSrc && (
            <img
              src={imageSrc}
              alt={item.name}
              width={64}
              height={64}
              decoding="async"
              className="h-16 w-16 shrink-0 rounded-xl bg-[var(--bg-subtle)] object-cover ring-1 ring-[var(--border-subtle)]"
            />
          )}
          <div className="min-w-0">
            {item.badge && (
              <span className="mb-1 inline-flex items-center rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-accent-ink)]">
                {item.badge}
              </span>
            )}
            <h2
              id="menu-item-modal-title"
              className="text-[17px] font-bold leading-snug tracking-[-0.015em] text-[var(--ink-primary)]"
            >
              {item.name}
            </h2>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--brand-primary)]">
              {formatRupiah(unitPrice)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail menu"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-[transform,background-color] duration-100 ease-out hover:bg-[var(--bg-subtle-hover)] active:scale-95"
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

      {/* Single flat surface with hairline dividers (no nested cards inside modal) */}
      <div className="flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto bg-[var(--bg-surface)] px-5">
        {item.description && (
          <p className="py-4 text-sm leading-relaxed text-[var(--ink-secondary)]">
            {item.description}
          </p>
        )}

        {hasVariants && (
          <section className="py-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                Pilih varian
              </h3>
              <span className="rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-accent-ink)]">
                Wajib pilih 1
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {variants.map((variant) => {
                const selected = variant.id === selectedVariantId
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={!variant.is_available}
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl px-3.5 py-2.5 text-left transition-[transform,background-color,color] duration-100 ease-out active:scale-[0.98] disabled:active:scale-100 ${
                      !variant.is_available
                        ? 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] opacity-60 ring-1 ring-inset ring-[var(--border-subtle)]'
                        : selected
                          ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]'
                    }`}
                  >
                    <span className="text-sm font-semibold leading-tight">
                      {variant.name}
                    </span>
                    <span
                      className={`mt-0.5 text-xs font-semibold tabular-nums ${
                        selected
                          ? isQonita
                            ? 'text-[var(--brand-accent)]'
                            : 'text-white/90'
                          : 'text-[var(--brand-accent-ink)]'
                      }`}
                    >
                      {variant.is_available ? formatRupiah(variant.price) : 'Habis'}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {item.allow_cheese_upgrade && (item.cheese_upgrade_price ?? 0) > 0 && (
          <section className="py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {isQonita && (
                  <img
                    src="/qonita-upgrade-keju.webp"
                    alt=""
                    aria-hidden="true"
                    width={36}
                    height={36}
                    decoding="async"
                    className="h-9 w-9 shrink-0 object-contain"
                  />
                )}
                <div>
                  <p className="text-sm font-bold text-[var(--ink-primary)]">
                    {addonLabel}
                  </p>
                  <p className="text-xs font-semibold text-[var(--brand-accent-ink)]">
                    +{formatRupiah(item.cheese_upgrade_price ?? 0)}
                    {item.cheese_upgrade_per_pcs ? ' / pcs' : ' per porsi'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={cheeseUpgrade}
                onClick={() => setCheeseUpgrade((prev) => !prev)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-bold transition-[transform,background-color,color] duration-100 ease-out active:scale-[0.97] ${
                  cheeseUpgrade
                    ? isQonita
                      ? 'bg-[var(--brand-primary)] text-[var(--brand-accent)]'
                      : 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]'
                }`}
              >
                <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {cheeseUpgrade ? (
                      <motion.svg
                        key="check"
                        aria-hidden="true"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ scale: 0.65, rotate: -24, opacity: 0 }}
                        animate={{ scale: 1, rotate: 0, opacity: 1 }}
                        exit={{ scale: 0.65, rotate: 24, opacity: 0 }}
                        transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                        className="h-3.5 w-3.5"
                      >
                        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                      </motion.svg>
                    ) : (
                      <motion.svg
                        key="plus"
                        aria-hidden="true"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        initial={{ scale: 0.65, rotate: 24, opacity: 0 }}
                        animate={{ scale: 1, rotate: 0, opacity: 1 }}
                        exit={{ scale: 0.65, rotate: -24, opacity: 0 }}
                        transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                        className="h-3.5 w-3.5"
                      >
                        <path d="M8 3.5v9M3.5 8h9" />
                      </motion.svg>
                    )}
                  </AnimatePresence>
                </span>
                <span>{cheeseUpgrade ? 'Dipilih' : 'Tambah'}</span>
              </button>
            </div>

            <AnimatePresence initial={false}>
              {cheeseUpgrade && item.cheese_upgrade_per_pcs && (
                <motion.div
                  key="cheese-upgrade-qty"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3"
                >
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">
                    Jumlah {isQonita ? 'pcs keju' : 'tambahan'} (maks. {maxUpgradePcs} pcs)
                  </span>
                  <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] p-1 ring-1 ring-inset ring-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() =>
                        setCheeseUpgradeQty((p) => Math.max(1, p - 1))
                      }
                      aria-label="Kurangi jumlah tambahan"
                      className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-base font-bold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-[transform,background-color] duration-100 ease-out hover:bg-[var(--bg-subtle-hover)] active:scale-95"
                    >
                      −
                    </button>
                    <span className="min-w-[28px] text-center text-sm font-bold text-[var(--ink-primary)]">
                      <AnimatedNumber value={cheeseUpgradeQty} />
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCheeseUpgradeQty((p) => Math.min(maxUpgradePcs, p + 1))
                      }
                      aria-label="Tambah jumlah tambahan"
                      className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-base font-bold text-[var(--brand-on-primary)] transition-[transform,background-color] duration-100 ease-out hover:bg-[var(--brand-primary-hover)] active:scale-95"
                    >
                      +
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        )}

        <section className="py-4">
          <label
            htmlFor="modal-item-note"
            className="mb-1.5 block text-sm font-bold text-[var(--ink-primary)]"
          >
            Catatan dapur (opsional)
          </label>
          <input
            id="modal-item-note"
            type="text"
            maxLength={120}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              isQonita
                ? 'Contoh: chilli oil pisah, kurang pedas, sedikit es'
                : 'Catatan opsional, mis. less sugar atau tanpa es'
            }
            className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
          />
        </section>
      </div>

      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3">
          <div className="flex shrink-0 items-center gap-1 rounded-xl bg-[var(--bg-subtle)] p-1 ring-1 ring-inset ring-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Kurangi jumlah"
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-base font-bold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-[transform,background-color] duration-100 ease-out hover:bg-[var(--bg-subtle-hover)] active:scale-95"
            >
              −
            </button>
            <span className="min-w-[28px] text-center text-sm font-bold text-[var(--ink-primary)]">
              <AnimatedNumber value={qty} />
            </span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(99, q + 1))}
              aria-label="Tambah jumlah"
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-base font-bold text-[var(--brand-on-primary)] transition-[transform,background-color] duration-100 ease-out hover:bg-[var(--brand-primary-hover)] active:scale-95"
            >
              +
            </button>
          </div>

          <button
            type="button"
            disabled={!canSubmit}
            onClick={handleSubmit}
            className="flex min-h-[50px] flex-1 items-center justify-between rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.985] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-secondary)]"
          >
            <span>Tambah</span>
            <AnimatedNumber
              value={formatRupiah(lineTotal)}
              className={isQonita ? 'text-[var(--brand-accent)]' : 'font-bold'}
            />
          </button>
        </div>
      </div>
    </>
  )
}
