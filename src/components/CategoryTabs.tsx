import { useEffect, useRef } from 'react'
import { isQonitaTenant } from '../lib/tenant'
import type { MenuCategory } from '../lib/types'

interface CategoryTabsProps {
  categories: MenuCategory[]
  activeCategoryId: number | null
  onSelect: (categoryId: number) => void
}

export function CategoryTabs({
  categories,
  activeCategoryId,
  onSelect,
}: CategoryTabsProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const buttonRefs = useRef<Record<number, HTMLButtonElement | null>>({})

  useEffect(() => {
    if (activeCategoryId === null) return
    const container = scrollContainerRef.current
    const activeBtn = buttonRefs.current[activeCategoryId]
    if (!container || !activeBtn) return

    // Scroll ONLY the horizontal tab strip so we never hijack vertical window scrolling.
    const targetLeft =
      activeBtn.offsetLeft - (container.clientWidth - activeBtn.clientWidth) / 2
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: 'smooth',
    })
  }, [activeCategoryId])

  if (categories.length === 0) return null
  const isQonita = isQonitaTenant()

  return (
    <nav aria-label="Kategori menu">
      <div
        ref={scrollContainerRef}
        className="no-scrollbar flex gap-2 overflow-x-auto"
      >
        {categories.map((category) => {
          const isActive = category.id === activeCategoryId
          return (
            <button
              key={category.id}
              ref={(el) => {
                buttonRefs.current[category.id] = el
              }}
              type="button"
              onClick={() => onSelect(category.id)}
              aria-pressed={isActive}
              aria-current={isActive ? 'true' : undefined}
              className={`min-h-[44px] shrink-0 rounded-xl px-4 text-sm transition-colors ${
                isActive
                  ? isQonita
                    ? 'bg-[var(--brand-primary)] font-bold text-[var(--brand-accent)]'
                    : 'bg-[var(--brand-primary)] font-semibold text-[var(--brand-on-primary)]'
                  : 'bg-[var(--bg-surface)] font-medium text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {category.name}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
