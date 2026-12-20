import { AnimatePresence, motion } from 'motion/react'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { useDialogFocus } from '../../lib/useDialogFocus'

interface SmoothDrawerProps {
  isOpen: boolean
  onClose: () => void
  titleId: string
  disabled?: boolean
  zIndexClass?: string
  maxHeightClass?: string
  children: ReactNode
}

/**
 * Kokonut UI-inspired SmoothDrawer primitive powered by Motion (`motion/react`).
 * Slides up from bottom on mobile and scales subtly on desktop while preserving
 * keyboard focus trap, focus restore, and Escape handling via `useDialogFocus`.
 */
export function SmoothDrawer({
  isOpen,
  onClose,
  titleId,
  disabled = false,
  zIndexClass = 'z-40',
  maxHeightClass = 'max-h-[90vh]',
  children,
}: SmoothDrawerProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null)

  useDialogFocus(dialogRef, {
    open: isOpen,
    onClose,
    disabled,
  })

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="smooth-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed inset-0 ${zIndexClass} flex items-end justify-center bg-[#141413]/50 backdrop-blur-[2px] sm:items-center sm:p-4`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={(event) => {
            if (event.target === event.currentTarget && !disabled) {
              onClose()
            }
          }}
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={{ opacity: 0, y: 28, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
            className={`flex ${maxHeightClass} w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-[var(--bg-surface)] shadow-[0_20px_50px_rgba(20,20,19,0.24)] focus:outline-none sm:rounded-2xl`}
          >
            <div className="flex flex-col items-center bg-[var(--bg-surface)] pt-2.5 sm:hidden">
              <span
                aria-hidden="true"
                className="h-1 w-10 rounded-full bg-[var(--border-strong)]"
              />
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
