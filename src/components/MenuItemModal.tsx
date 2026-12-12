import { useRef, useState } from 'react'
import { resolveAssetUrl } from '../lib/api'
import { computeCartUnitPrice } from '../lib/cartContext'
import { formatRupiah } from '../lib/format'
import { isQonitaTenant } from '../lib/tenant'
import { useDialogFocus } from '../lib/useDialogFocus'
import type { MenuItem, MenuVariant } from '../lib/types'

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
  if (!item) return null
  return (
    <MenuItemModalContent
      key={item.id}
      item={item}
      onClose={onClose}
      onConfirm={onConfirm}
    />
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
  const dialogRef = useRef<HTMLDivElement | null>(null)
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

  useDialogFocus(dialogRef, {
    open: true,
    onClose,
  })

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
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#201A16]/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-item-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-[var(--bg-canvas)] shadow-[0_20px_50px_rgba(32,26,22,0.24)] focus:outline-none sm:rounded-2xl"
      >
        <div className="flex flex-col items-center bg-[var(--bg-surface)] pt-2.5 sm:hidden">
          <span
            aria-hidden="true"
            className="h-1 w-10 rounded-full bg-[var(--border-strong)]"
          />
        </div>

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
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)]"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {item.description && (
            <p className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {item.description}
            </p>
          )}

          {hasVariants && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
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
                      className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl px-3.5 py-2.5 text-left transition-colors ${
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
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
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
                  className={`inline-flex min-h-[44px] shrink-0 items-center rounded-xl px-4 text-xs font-bold transition-colors ${
                    cheeseUpgrade
                      ? isQonita
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-accent)]'
                        : 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]'
                  }`}
                >
                  {cheeseUpgrade ? '✓ Dipilih' : 'Tambah'}
                </button>
              </div>

              {cheeseUpgrade && item.cheese_upgrade_per_pcs && (
                <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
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
                      className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-base font-bold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)]"
                    >
                      −
                    </button>
                    <span className="min-w-[28px] text-center text-sm font-bold tabular-nums text-[var(--ink-primary)]">
                      {cheeseUpgradeQty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCheeseUpgradeQty((p) => Math.min(maxUpgradePcs, p + 1))
                      }
                      aria-label="Tambah jumlah tambahan"
                      className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-base font-bold text-[var(--brand-on-primary)]"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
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
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-base font-bold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)]"
              >
                −
              </button>
              <span className="min-w-[28px] text-center text-sm font-bold tabular-nums text-[var(--ink-primary)]">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(99, q + 1))}
                aria-label="Tambah jumlah"
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-base font-bold text-[var(--brand-on-primary)]"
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
              <span
                className={`tabular-nums ${
                  isQonita ? 'text-[var(--brand-accent)]' : 'font-bold'
                }`}
              >
                {formatRupiah(lineTotal)}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
