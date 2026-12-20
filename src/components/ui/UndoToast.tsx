import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { isQonitaTenant } from '../../lib/tenant'

interface UndoToastProps {
  message: string | null
  toastKey: number
  durationMs?: number
  offsetAboveCartBar?: boolean
  onUndo: () => void
  onDismiss: () => void
}

function UndoToastCard({
  message,
  durationMs,
  onUndo,
  onDismiss,
}: {
  message: string
  durationMs: number
  onUndo: () => void
  onDismiss: () => void
}) {
  const isQonita = isQonitaTenant()
  const accentTextClass = isQonita ? 'text-[var(--brand-accent)]' : 'text-[#FDBA74]'
  const accentBarClass = isQonita ? 'bg-[var(--brand-accent)]' : 'bg-[#FDBA74]'

  const [isPaused, setIsPaused] = useState(false)
  const remainingRef = useRef(durationMs)
  const startedAtRef = useRef(0)

  useEffect(() => {
    if (isPaused) return
    startedAtRef.current = Date.now()
    const timer = window.setTimeout(onDismiss, Math.max(0, remainingRef.current))
    return () => {
      window.clearTimeout(timer)
      const elapsed = Date.now() - startedAtRef.current
      remainingRef.current = Math.max(0, remainingRef.current - elapsed)
    }
  }, [isPaused, onDismiss])

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 480, damping: 36 }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsPaused(false)
        }
      }}
      className="pointer-events-auto relative overflow-hidden rounded-xl bg-[var(--brand-deep)] text-[var(--brand-on-primary)] shadow-[0_10px_28px_rgba(20,20,19,0.28)] ring-1 ring-white/10"
    >
      <div className="flex items-center justify-between gap-2 py-1.5 pr-1.5 pl-4">
        <p className="min-w-0 flex-1 truncate text-xs font-medium text-white">
          {message}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            className={`inline-flex min-h-[44px] items-center rounded-lg px-3 text-xs font-extrabold transition-[transform,background-color] duration-100 ease-out hover:bg-white/10 active:scale-[0.97] ${accentTextClass}`}
          >
            Urungkan
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup notifikasi"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-white/75 transition-[transform,background-color,color] duration-100 ease-out hover:bg-white/10 hover:text-white active:scale-95"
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
      </div>
      <span
        aria-hidden="true"
        style={{
          animationDuration: `${durationMs}ms`,
          animationPlayState: isPaused ? 'paused' : 'running',
        }}
        className={`undo-countdown-bar block h-0.5 w-full origin-left ${accentBarClass}`}
      />
    </motion.div>
  )
}

/**
 * Lightweight, non-blocking undo toast with a GPU-composited (`scaleX`)
 * countdown bar that pauses on hover or keyboard focus.
 */
export function UndoToast({
  message,
  toastKey,
  durationMs = 4000,
  offsetAboveCartBar = false,
  onUndo,
  onDismiss,
}: UndoToastProps) {
  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-50 px-4 transition-[bottom] duration-200 ease-out ${
        offsetAboveCartBar
          ? 'bottom-[calc(82px+env(safe-area-inset-bottom))]'
          : 'bottom-[max(1rem,env(safe-area-inset-bottom))]'
      }`}
    >
      <div className="mx-auto max-w-lg">
        <AnimatePresence mode="popLayout">
          {message && (
            <UndoToastCard
              key={toastKey}
              message={message}
              durationMs={durationMs}
              onUndo={onUndo}
              onDismiss={onDismiss}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
