import { useEffect, useRef } from 'react'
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

    const targetLeft =
      activeBtn.offsetLeft - (container.clientWidth - activeBtn.clientWidth) / 2
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: 'smooth',
    })
  }, [activeCategoryId])

  if (categories.length === 0) return null

  return (
    <nav
      aria-label="Kategori menu"
      className="sticky top-[61px] z-10 -mx-4 border-b border-[#18221D]/8 bg-[#F7F8F5]/92 px-4 py-2.5 backdrop-blur-xl"
    >
      <div ref={scrollContainerRef} className="no-scrollbar flex gap-2 overflow-x-auto">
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
              className={`min-h-[40px] shrink-0 rounded-full px-4 text-sm transition-colors ${
                isActive
                  ? 'bg-[#1E4D3B] font-semibold text-white'
                  : 'bg-white font-medium text-[#526058] ring-1 ring-inset ring-[#18221D]/10 hover:text-[#18221D]'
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
