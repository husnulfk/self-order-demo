import { resolveAssetUrl } from '../lib/api'
import { formatRupiah } from '../lib/format'
import type { MenuItem } from '../lib/types'

interface MenuCardProps {
  item: MenuItem
  qty: number
  simpleLineKey: string
  onQuickAdd: (item: MenuItem) => void
  onUpdateQty: (lineKey: string, qty: number) => void
  onCustomize: (item: MenuItem) => void
}

export function MenuCard({
  item,
  qty,
  simpleLineKey,
  onQuickAdd,
  onUpdateQty,
  onCustomize,
}: MenuCardProps) {
  const unavailable = !item.is_available
  const imageSrc = resolveAssetUrl(item.image_url)
  const variants = item.variants ?? []
  const hasVariants = variants.length > 0
  const hasUpgrade = Boolean(item.allow_cheese_upgrade && (item.cheese_upgrade_price ?? 0) > 0)
  const needsModal = hasVariants || hasUpgrade
  const addonShortLabel = item.cheese_upgrade_label?.trim() || 'Add-on'

  const priceDisplay = (() => {
    if (!hasVariants) return formatRupiah(item.price)
    const prices = variants.map((v) => v.price)
    const minP = Math.min(...prices)
    const maxP = Math.max(...prices)
    if (minP === maxP) return formatRupiah(minP)
    return `Mulai ${formatRupiah(minP)}`
  })()

  const metaHints: string[] = []
  if (hasVariants) metaHints.push(`${variants.length} pilihan`)
  if (hasUpgrade && !unavailable) metaHints.push(addonShortLabel)

  return (
    <article className={`group flex flex-col ${unavailable ? 'opacity-65' : ''}`}>
      <div className="relative aspect-square w-full overflow-hidden rounded-[20px] bg-white ring-1 ring-inset ring-[#18221D]/8">
        <button
          type="button"
          disabled={unavailable}
          onClick={() => onCustomize(item)}
          aria-label={`Lihat detail ${item.name}`}
          className="block h-full w-full text-left focus-visible:outline-offset-[-2px]"
        >
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={item.name}
              width={320}
              height={320}
              loading="lazy"
              decoding="async"
              className={`h-full w-full object-cover ${unavailable ? 'grayscale' : ''}`}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[#ECEFE9] p-4 text-center text-[#526058]">
              <span className="line-clamp-2 text-xs font-semibold">{item.name}</span>
            </div>
          )}

          {item.badge && !unavailable && (
            <div className="pointer-events-none absolute top-2.5 left-2.5 rounded-full bg-[#18221D]/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#F7EEDF] backdrop-blur-sm">
              {item.badge}
            </div>
          )}

          {unavailable && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#18221D]/82 px-2.5 py-1 text-center text-xs font-semibold text-white">
              Habis
            </div>
          )}
        </button>

        {!unavailable && (
          <div className="absolute right-2.5 bottom-2.5 z-10">
            {needsModal ? (
              <button
                type="button"
                onClick={() => onCustomize(item)}
                aria-label={
                  qty > 0
                    ? `${qty} di keranjang, ubah opsi ${item.name}`
                    : `Pilih opsi untuk ${item.name}`
                }
                className={`inline-flex h-10 items-center justify-center rounded-full shadow-[0_6px_16px_rgba(24,34,29,0.22)] transition-transform duration-150 active:scale-95 ${
                  qty > 0
                    ? 'gap-1 bg-[#1E4D3B] px-3 text-xs font-bold text-[#F7EEDF] ring-2 ring-white'
                    : 'w-10 bg-[#1E4D3B] text-white ring-2 ring-white hover:bg-[#15392B]'
                }`}
              >
                {qty > 0 ? (
                  <>
                    <span className="tabular-nums">{qty}</span>
                    <span aria-hidden="true" className="text-sm leading-none">
                      +
                    </span>
                  </>
                ) : (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                  >
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                )}
              </button>
            ) : qty === 0 ? (
              <button
                type="button"
                onClick={() => onQuickAdd(item)}
                aria-label={`Tambah ${item.name} ke keranjang`}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1E4D3B] text-white shadow-[0_6px_16px_rgba(24,34,29,0.22)] ring-2 ring-white transition-transform duration-150 hover:bg-[#15392B] active:scale-95"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </button>
            ) : (
              <div className="flex items-center gap-0.5 rounded-full bg-white p-0.5 shadow-[0_6px_16px_rgba(24,34,29,0.22)] ring-1 ring-[#18221D]/10">
                <button
                  type="button"
                  onClick={() => onUpdateQty(simpleLineKey, qty - 1)}
                  aria-label={`Kurangi jumlah ${item.name}`}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F7F8F5] text-base font-bold text-[#18221D] transition-transform active:scale-90"
                >
                  −
                </button>
                <span
                  aria-live="polite"
                  className="min-w-[22px] text-center text-xs font-bold tabular-nums text-[#18221D]"
                >
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateQty(simpleLineKey, qty + 1)}
                  aria-label={`Tambah jumlah ${item.name}`}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1E4D3B] text-base font-bold text-white transition-transform hover:bg-[#15392B] active:scale-90"
                >
                  +
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={unavailable}
        onClick={() => onCustomize(item)}
        className="mt-2.5 flex flex-1 flex-col text-left"
      >
        <h3 className="line-clamp-2 text-[14px] font-semibold leading-[1.32] tracking-[-0.01em] text-[#18221D]">
          {item.name}
        </h3>
        <p className="mt-0.5 text-[14px] font-bold tabular-nums text-[#1E4D3B]">
          {priceDisplay}
        </p>
        {metaHints.length > 0 && (
          <p className="mt-0.5 truncate text-xs text-[#526058]">{metaHints.join(', ')}</p>
        )}
      </button>
    </article>
  )
}
