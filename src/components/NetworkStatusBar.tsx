import { useIsFetching, useIsMutating } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'

/**
 * Global slow-network indicator:
 * - Shows a thin top progress bar only when active requests exceed 350ms (no flash on fast loads).
 * - Shows a compact offline notice when browser loses connectivity.
 */
export function NetworkStatusBar() {
  const isFetching = useIsFetching()
  const isMutating = useIsMutating()
  const isBusy = isFetching + isMutating > 0

  const [showBar, setShowBar] = useState(false)
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  )

  useEffect(() => {
    if (!isBusy) {
      setShowBar(false)
      return
    }
    const timer = window.setTimeout(() => setShowBar(true), 350)
    return () => window.clearTimeout(timer)
  }, [isBusy])

  useEffect(() => {
    const handleOnline = () => setIsOffline(false)
    const handleOffline = () => setIsOffline(true)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return (
    <>
      <AnimatePresence>
        {showBar && (
          <motion.div
            key="network-bar"
            role="progressbar"
            aria-label="Memuat data"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] overflow-hidden bg-transparent print:hidden"
          >
            <span className="network-progress-bar block h-full w-full origin-left bg-[var(--brand-accent)]" />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOffline && (
          <motion.div
            key="offline-banner"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="bg-[var(--status-warning-bg)] px-4 py-2 text-center text-xs font-semibold text-[var(--status-warning-ink)] print:hidden"
          >
            Koneksi terputus. Menampilkan data tersimpan di perangkat.
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
