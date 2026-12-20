import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { resolveAssetUrl } from '../lib/api'
import { formatRupiah } from '../lib/format'
import { isQonitaTenant } from '../lib/tenant'
import type { MenuItem } from '../lib/types'
import { AnimatedNumber } from './ui/AnimatedNumber'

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
  const isQonita = isQonitaTenant()
  const unavailable = !item.is_available
  const imageSrc = resolveAssetUrl(item.image_url)
  const [imgState, setImgState] = useState<'loading' | 'loaded' | 'error'>('loading')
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
  if (hasVariants) metaHints.push(`${variants.length} varian`)
  if (hasUpgrade && !unavailable) metaHints.push(`+${isQonita ? 'Keju' : addonShortLabel}`)

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${
        unavailable ? 'opacity-75' : ''
      }`}
    >
      {/* Single clickable detail button wrapping photo + metadata (no duplicate tab stops) */}
      <button
        type="button"
        disabled={unavailable}
        onClick={() => onCustomize(item)}
        aria-label={`Lihat detail ${item.name}, ${priceDisplay}`}
        className="flex flex-1 flex-col text-left focus-visible:outline-offset-[-2px]"
      >
        <div className="relative aspect-square w-full overflow-hidden bg-[var(--bg-subtle)]">
          {imageSrc && imgState !== 'error' ? (
            <>
              {imgState === 'loading' && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 animate-pulse bg-[var(--bg-subtle)]"
                />
              )}
              <img
                key={imageSrc}
                ref={(el) => {
                  if (el?.complete && el.naturalWidth > 0 && imgState === 'loading') {
                    setImgState('loaded')
                  }
                }}
                src={imageSrc}
                alt={item.name}
                width={320}
                height={320}
                loading="lazy"
                decoding="async"
                onLoad={() => setImgState('loaded')}
                onError={() => setImgState('error')}
                className={`h-full w-full object-cover transition-[transform,opacity] duration-300 ease-out group-hover:scale-[1.03] ${
                  imgState === 'loaded' ? 'opacity-100' : 'opacity-0'
                } ${unavailable ? 'grayscale' : ''}`}
              />
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--bg-subtle)] p-4 text-center text-[var(--ink-secondary)]">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-8 w-8"
              >
                <path d="M3 11h18" />
                <path d="M5 11a7 7 0 0 1 14 0" />
                <path d="M4 15h16" />
                <path d="M6 19h12" />
              </svg>
              <span className="mt-2 line-clamp-2 text-xs font-semibold text-[var(--ink-primary)]">
                {item.name}
              </span>
            </div>
          )}

          {unavailable && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#201A16]/85 px-2.5 py-1.5 text-center text-xs font-semibold text-white">
              Habis
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col px-3 pt-3 pb-2">
          {item.badge && !unavailable && (
            <span className="mb-1.5 inline-flex w-fit max-w-full truncate rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-accent-ink)]">
              {item.badge}
            </span>
          )}

          <h3 className="line-clamp-2 text-sm font-semibold leading-snug tracking-[-0.01em] text-[var(--ink-primary)]">
            {item.name}
          </h3>

          <p className="mt-1 text-[15px] font-bold tabular-nums tracking-[-0.015em] text-[var(--brand-primary)]">
            {priceDisplay}
          </p>

          {metaHints.length > 0 && (
            <p className="mt-0.5 truncate text-xs text-[var(--ink-secondary)]">
              {metaHints.join(', ')}
            </p>
          )}
        </div>
      </button>

      {/* Dedicated 44px bottom action bar: keeps food photography unobstructed */}
      {!unavailable && (
        <div className="px-2.5 pt-1 pb-3 sm:px-3">
          {needsModal ? (
            <button
              type="button"
              onClick={() => onCustomize(item)}
              aria-label={
                qty > 0
                  ? `${qty} di keranjang, ubah opsi ${item.name}`
                  : `Pilih opsi untuk ${item.name}`
              }
              className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-[transform,background-color,color] duration-100 ease-out active:scale-[0.97] ${
                qty > 0
                  ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] hover:bg-[var(--brand-primary-hover)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]'
              }`}
            >
              {qty > 0 ? (
                <>
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--brand-accent)] px-1.5 text-xs font-extrabold tabular-nums text-[#201A16]">
                    <AnimatedNumber value={qty} />
                  </span>
                  <span>Ubah opsi</span>
                </>
              ) : (
                <span>Pilih opsi</span>
              )}
            </button>
          ) : (
            <div className="relative min-h-[44px]">
              <AnimatePresence mode="popLayout" initial={false}>
                {qty === 0 ? (
                  <motion.button
                    key="quick-add"
                    type="button"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                    onClick={() => onQuickAdd(item)}
                    aria-label={`Tambah ${item.name} ke keranjang`}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-3 text-xs font-bold text-[var(--brand-on-primary)] transition-[transform,background-color] duration-100 ease-out hover:bg-[var(--brand-primary-hover)] active:scale-[0.97]"
                  >
                    <span aria-hidden="true" className="text-sm leading-none">
                      +
                    </span>
                    <span>Tambah</span>
                  </motion.button>
                ) : (
                  <motion.div
                    key="qty-stepper"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                    className="flex min-h-[44px] items-center justify-between rounded-xl bg-[var(--bg-subtle)] p-0.5 ring-1 ring-inset ring-[var(--border-subtle)]"
                  >
                    <button
                      type="button"
                      onClick={() => onUpdateQty(simpleLineKey, qty - 1)}
                      aria-label={`Kurangi jumlah ${item.name}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-base font-bold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-[transform,background-color] duration-100 ease-out hover:bg-[var(--bg-subtle-hover)] active:scale-95"
                    >
                      −
                    </button>
                    <span
                      aria-live="polite"
                      className="min-w-[20px] flex-1 text-center text-sm font-bold text-[var(--ink-primary)]"
                    >
                      <AnimatedNumber value={qty} />
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(simpleLineKey, qty + 1)}
                      aria-label={`Tambah jumlah ${item.name}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-base font-bold text-[var(--brand-on-primary)] transition-[transform,background-color] duration-100 ease-out hover:bg-[var(--brand-primary-hover)] active:scale-95"
                    >
                      +
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}
    </article>
  )
}
