import { useEffect, useState } from 'react'
import { resolveAssetUrl } from '../lib/api'
import { computeCartUnitPrice } from '../lib/cartContext'
import { formatRupiah } from '../lib/format'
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
  const variants = item.variants ?? []
  const firstAvailableVariant = variants.find((v) => v.is_available) ?? variants[0]

  const [selectedVariantId, setSelectedVariantId] = useState<number | undefined>(
    firstAvailableVariant?.id,
  )
  const [cheeseUpgrade, setCheeseUpgrade] = useState(false)
  const [cheeseUpgradeQty, setCheeseUpgradeQty] = useState(1)
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  const selectedVariant = variants.find((v) => v.id === selectedVariantId)
  const hasVariants = variants.length > 0
  const maxUpgradePcs = item.cheese_upgrade_max_pcs || 16
  const addonLabel = item.cheese_upgrade_label?.trim() || 'Opsi tambahan'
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
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#18221D]/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-item-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-[#F7F8F5] shadow-[0_20px_60px_rgba(24,34,29,0.24)] sm:rounded-[28px]">
        <div className="flex flex-col items-center bg-white pt-2.5 sm:hidden">
          <span aria-hidden="true" className="h-1 w-9 rounded-full bg-[#18221D]/15" />
        </div>

        <div className="flex items-start justify-between gap-3 border-b border-[#18221D]/8 bg-white px-5 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            {imageSrc && (
              <img
                src={imageSrc}
                alt={item.name}
                width={68}
                height={68}
                loading="lazy"
                decoding="async"
                className="h-16 w-16 shrink-0 rounded-2xl bg-[#F7F8F5] object-cover ring-1 ring-[#18221D]/8"
              />
            )}
            <div className="min-w-0">
              {item.badge && (
                <span className="mb-1 inline-flex items-center rounded-full bg-[#F7EEDF] px-2.5 py-0.5 text-[11px] font-semibold text-[#8A5112]">
                  {item.badge}
                </span>
              )}
              <h2
                id="menu-item-modal-title"
                className="font-display text-[18px] font-bold leading-snug tracking-[-0.015em] text-[#18221D]"
              >
                {item.name}
              </h2>
              <p className="mt-0.5 text-sm font-bold tabular-nums text-[#1E4D3B]">
                {formatRupiah(unitPrice)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail menu"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F7F8F5] text-sm font-medium text-[#18221D] transition-colors hover:bg-[#18221D]/8"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {item.description && (
            <p className="rounded-2xl border border-[#18221D]/8 bg-white px-4 py-3 text-sm leading-relaxed text-[#526058]">
              {item.description}
            </p>
          )}

          {hasVariants && (
            <section className="rounded-2xl border border-[#18221D]/8 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#18221D]">Pilih varian</h3>
                <span className="rounded-full bg-[#F7EEDF] px-2.5 py-0.5 text-[11px] font-semibold text-[#8A5112]">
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
                          ? 'bg-[#F7F8F5] text-[#526058]/50 ring-1 ring-inset ring-[#18221D]/6'
                          : selected
                            ? 'bg-[#1E4D3B] text-white'
                            : 'bg-[#F7F8F5] text-[#18221D] ring-1 ring-inset ring-[#18221D]/10 hover:bg-[#ECEFE9]'
                      }`}
                    >
                      <span className="text-sm font-semibold leading-tight">
                        {variant.name}
                      </span>
                      <span
                        className={`mt-0.5 text-xs font-medium tabular-nums ${
                          selected ? 'text-[#F7EEDF]' : 'text-[#526058]'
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
            <section className="rounded-2xl border border-[#18221D]/8 bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#18221D]">{addonLabel}</p>
                  <p className="text-xs font-medium text-[#8A5112]">
                    +{formatRupiah(item.cheese_upgrade_price ?? 0)}
                    {item.cheese_upgrade_per_pcs ? ' / pcs' : ' per gelas'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cheeseUpgrade}
                  onClick={() => setCheeseUpgrade((prev) => !prev)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center rounded-full px-4 text-xs font-semibold transition-colors ${
                    cheeseUpgrade
                      ? 'bg-[#1E4D3B] text-white'
                      : 'bg-[#F7F8F5] text-[#18221D] ring-1 ring-inset ring-[#18221D]/10 hover:bg-[#ECEFE9]'
                  }`}
                >
                  {cheeseUpgrade ? 'Dipilih' : 'Tambah'}
                </button>
              </div>

              {cheeseUpgrade && item.cheese_upgrade_per_pcs && (
                <div className="mt-3 flex items-center justify-between border-t border-[#18221D]/8 pt-3">
                  <span className="text-xs font-medium text-[#526058]">
                    Jumlah tambahan (maks. {maxUpgradePcs})
                  </span>
                  <div className="flex items-center gap-1 rounded-full bg-[#F7F8F5] p-1 ring-1 ring-inset ring-[#18221D]/10">
                    <button
                      type="button"
                      onClick={() => setCheeseUpgradeQty((p) => Math.max(1, p - 1))}
                      aria-label="Kurangi jumlah tambahan"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-sm font-semibold text-[#18221D] shadow-xs"
                    >
                      −
                    </button>
                    <span className="min-w-[28px] text-center text-xs font-semibold tabular-nums text-[#18221D]">
                      {cheeseUpgradeQty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCheeseUpgradeQty((p) => Math.min(maxUpgradePcs, p + 1))
                      }
                      aria-label="Tambah jumlah tambahan"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1E4D3B] text-sm font-semibold text-white"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          <section className="rounded-2xl border border-[#18221D]/8 bg-white p-4">
            <label
              htmlFor="modal-item-note"
              className="mb-1.5 block text-sm font-semibold text-[#18221D]"
            >
              Catatan untuk barista (opsional)
            </label>
            <input
              id="modal-item-note"
              type="text"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Misal: less sugar, sedikit es, atau dihangatkan"
              className="min-h-[44px] w-full rounded-xl bg-[#F7F8F5] px-3.5 text-sm text-[#18221D] ring-1 ring-inset ring-[#18221D]/10 placeholder:text-[#526058]/70 focus:bg-white focus:ring-[#1E4D3B]"
            />
          </section>
        </div>

        <div className="border-t border-[#18221D]/8 bg-white px-5 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3">
            <div className="flex shrink-0 items-center gap-1 rounded-full bg-[#F7F8F5] p-1 ring-1 ring-inset ring-[#18221D]/10">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Kurangi jumlah"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-base font-semibold text-[#18221D] shadow-xs"
              >
                −
              </button>
              <span className="min-w-[28px] text-center text-sm font-semibold tabular-nums text-[#18221D]">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(99, q + 1))}
                aria-label="Tambah jumlah"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1E4D3B] text-base font-semibold text-white"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleSubmit}
              className="flex min-h-[50px] flex-1 items-center justify-between rounded-full bg-[#1E4D3B] px-5 text-sm font-semibold text-white transition-transform hover:bg-[#15392B] active:scale-[0.985] disabled:bg-[#18221D]/15 disabled:text-[#526058]"
            >
              <span>Tambah ke keranjang</span>
              <span className="font-bold tabular-nums text-[#F7EEDF]">
                {formatRupiah(lineTotal)}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
