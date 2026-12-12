import { formatRupiah } from '../lib/format'
import { isQonitaTenant } from '../lib/tenant'

interface CartBarProps {
  totalItems: number
  totalPrice: number
  onOpen: () => void
}

export function CartBar({ totalItems, totalPrice, onOpen }: CartBarProps) {
  if (totalItems <= 0) return null
  const isQonita = isQonitaTenant()

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto mx-auto max-w-lg">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Lihat keranjang, ${totalItems} item, total ${formatRupiah(totalPrice)}`}
          className="flex min-h-[54px] w-full items-center justify-between rounded-xl bg-[var(--brand-primary)] px-5 py-3 text-[var(--brand-on-primary)] shadow-[0_8px_24px_rgba(32,26,22,0.22)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.985]"
        >
          <span className="flex items-center gap-2.5 text-[15px] font-bold">
            <span
              aria-live="polite"
              className={
                isQonita
                  ? 'inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[var(--brand-accent)] px-2 text-xs font-extrabold tabular-nums text-[#24120E]'
                  : 'inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-white/18 px-2 text-xs font-bold tabular-nums text-white'
              }
            >
              {totalItems}
            </span>
            Lihat keranjang
          </span>
          <span
            className={`text-[15px] font-extrabold tabular-nums tracking-[-0.01em] ${
              isQonita ? 'text-[var(--brand-accent)]' : 'text-white'
            }`}
          >
            {formatRupiah(totalPrice)}
          </span>
        </button>
      </div>
    </div>
  )
}
