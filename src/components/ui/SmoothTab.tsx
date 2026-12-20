import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'

export interface SmoothTabItem<T extends string | number> {
  id: T
  label: string
  badge?: string | number
}

interface SmoothTabProps<T extends string | number> {
  items: SmoothTabItem<T>[]
  activeId: T | null
  onSelect: (id: T) => void
  layoutId: string
  ariaLabel: string
  activeTextClass?: string
  className?: string
}

/**
 * Kokonut UI-inspired SmoothTab primitive with a spring-animated active pill
 * powered by Motion `layoutId`, horizontal scroll centering, and 44px tap targets.
 */
export function SmoothTab<T extends string | number>({
  items,
  activeId,
  onSelect,
  layoutId,
  ariaLabel,
  activeTextClass = 'text-[var(--brand-on-primary)]',
  className = '',
}: SmoothTabProps<T>) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  useEffect(() => {
    if (activeId === null) return
    const container = scrollContainerRef.current
    const activeBtn = buttonRefs.current[String(activeId)]
    if (!container || !activeBtn) return

    const targetLeft =
      activeBtn.offsetLeft - (container.clientWidth - activeBtn.clientWidth) / 2
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: 'smooth',
    })
  }, [activeId])

  if (items.length === 0) return null

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % items.length
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + items.length) % items.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = items.length - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    const target = items[nextIndex]
    if (!target) return
    onSelect(target.id)
    buttonRefs.current[String(target.id)]?.focus()
  }

  return (
    <div
      ref={scrollContainerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`no-scrollbar flex gap-1.5 overflow-x-auto ${className}`}
    >
      {items.map((item, index) => {
        const isActive = item.id === activeId
        const isFocusable = activeId === null ? index === 0 : isActive
        return (
          <button
            key={String(item.id)}
            ref={(el) => {
              buttonRefs.current[String(item.id)] = el
            }}
            type="button"
            role="tab"
            tabIndex={isFocusable ? 0 : -1}
            aria-selected={isActive}
            onClick={() => onSelect(item.id)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
            className={`relative inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-sm transition-[transform,background-color,color] duration-100 ease-out active:scale-[0.97] ${
              isActive
                ? `font-bold ${activeTextClass}`
                : 'bg-[var(--bg-surface)] font-medium text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-xl bg-[var(--brand-primary)]"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={`relative z-10 inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                  isActive
                    ? 'bg-white/20 text-current'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
