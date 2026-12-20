import { AnimatePresence, motion } from 'motion/react'
import { formatRupiah } from '../lib/format'
import { isQonitaTenant } from '../lib/tenant'
import { AnimatedNumber } from './ui/AnimatedNumber'

interface CartBarProps {
  totalItems: number
  totalPrice: number
  onOpen: () => void
}

export function CartBar({ totalItems, totalPrice, onOpen }: CartBarProps) {
  const isQonita = isQonitaTenant()

  return (
    <AnimatePresence>
      {totalItems > 0 && (
        <motion.div
          key="cart-bar"
          initial={{ y: 36, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 36, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <div className="pointer-events-auto mx-auto max-w-lg">
            <motion.button
              type="button"
              onClick={onOpen}
              whileTap={{ scale: 0.985 }}
              aria-label={`Lihat keranjang, ${totalItems} item, total ${formatRupiah(totalPrice)}`}
              className="flex min-h-[54px] w-full items-center justify-between rounded-xl bg-[var(--brand-primary)] px-5 py-3 text-[var(--brand-on-primary)] shadow-[0_8px_24px_rgba(20,20,19,0.22)] transition-colors hover:bg-[var(--brand-primary-hover)]"
            >
              <span className="flex items-center gap-2.5 text-[15px] font-bold">
                <span
                  aria-live="polite"
                  className={
                    isQonita
                      ? 'inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[var(--brand-accent)] px-2 text-xs font-extrabold text-[#24120E]'
                      : 'inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-white/18 px-2 text-xs font-bold text-white'
                  }
                >
                  <AnimatedNumber value={totalItems} />
                </span>
                Lihat keranjang
              </span>
              <AnimatedNumber
                value={formatRupiah(totalPrice)}
                className={`text-[15px] font-extrabold tracking-[-0.01em] ${
                  isQonita ? 'text-[var(--brand-accent)]' : 'text-white'
                }`}
              />
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
