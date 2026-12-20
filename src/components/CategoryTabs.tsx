import { useMemo } from 'react'
import { isQonitaTenant } from '../lib/tenant'
import type { MenuCategory } from '../lib/types'
import { SmoothTab } from './ui/SmoothTab'

interface CategoryTabsProps {
  categories: MenuCategory[]
  activeCategoryId: number | null
  onSelect: (categoryId: number) => void
  className?: string
}

export function CategoryTabs({
  categories,
  activeCategoryId,
  onSelect,
  className = '',
}: CategoryTabsProps) {
  const isQonita = isQonitaTenant()
  const tabItems = useMemo(
    () => categories.map((cat) => ({ id: cat.id, label: cat.name })),
    [categories],
  )

  if (categories.length === 0) return null

  return (
    <nav
      aria-label="Kategori menu"
      className={`sticky z-10 -mx-4 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 ${
        isQonita ? 'top-[69px]' : 'top-[65px]'
      } ${className}`}
    >
      <SmoothTab
        items={tabItems}
        activeId={activeCategoryId}
        onSelect={onSelect}
        layoutId="customer-category-tab"
        ariaLabel="Kategori menu"
        activeTextClass={
          isQonita ? 'text-[var(--brand-accent)]' : 'text-[var(--brand-on-primary)]'
        }
      />
    </nav>
  )
}
