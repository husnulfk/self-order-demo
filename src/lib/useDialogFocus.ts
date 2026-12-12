import { useEffect, type RefObject } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  )
}

/**
 * Manages accessible dialog/drawer focus:
 * - Moves initial focus inside the container when opened
 * - Traps Tab / Shift+Tab within the container
 * - Handles Escape key when not locked
 * - Locks background body scroll and restores focus to the triggering element on close
 */
export function useDialogFocus(
  containerRef: RefObject<HTMLElement | null>,
  {
    open,
    onClose,
    disabled = false,
  }: {
    open: boolean
    onClose: () => void
    disabled?: boolean
  },
) {
  useEffect(() => {
    if (!open) return

    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const container = containerRef.current
    if (container) {
      const focusables = getFocusableElements(container)
      if (focusables.length > 0) {
        focusables[0].focus()
      } else {
        container.focus()
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!disabled) {
          event.preventDefault()
          onClose()
        }
        return
      }

      if (event.key !== 'Tab') return
      const currentContainer = containerRef.current
      if (!currentContainer) return

      const focusables = getFocusableElements(currentContainer)
      if (focusables.length === 0) {
        event.preventDefault()
        return
      }

      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement

      if (event.shiftKey) {
        if (active === first || !currentContainer.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !currentContainer.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
      if (previousFocus && typeof previousFocus.focus === 'function' && document.contains(previousFocus)) {
        previousFocus.focus()
      }
    }
  }, [containerRef, open, onClose, disabled])
}
