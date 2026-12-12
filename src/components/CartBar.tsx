import { formatRupiah } from '../lib/format'

interface CartBarProps {
  totalItems: number
  totalPrice: number
  onOpen: () => void
}

export function CartBar({ totalItems, totalPrice, onOpen }: CartBarProps) {
  if (totalItems <= 0) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#F7F8F5] via-[#F7F8F5]/92 to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto mx-auto max-w-lg">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Lihat keranjang, ${totalItems} item, total ${formatRupiah(totalPrice)}`}
          className="flex min-h-[54px] w-full items-center justify-between rounded-full bg-[#1E4D3B] px-5 py-3 text-white shadow-[0_12px_28px_rgba(30,77,59,0.28)] transition-transform hover:bg-[#15392B] active:scale-[0.985]"
        >
          <span className="flex items-center gap-2.5 text-[15px] font-semibold">
            <span
              aria-live="polite"
              className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#F7EEDF] px-2 text-xs font-bold tabular-nums text-[#18221D]"
            >
              {totalItems}
            </span>
            Lihat keranjang
          </span>
          <span className="text-[15px] font-bold tabular-nums tracking-[-0.01em] text-[#F7EEDF]">
            {formatRupiah(totalPrice)}
          </span>
        </button>
      </div>
    </div>
  )
}
