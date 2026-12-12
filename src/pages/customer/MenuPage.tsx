import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CartBar } from '../../components/CartBar'
import { CartSheet } from '../../components/CartSheet'
import { CategoryTabs } from '../../components/CategoryTabs'
import { MenuCard } from '../../components/MenuCard'
import { MenuItemModal } from '../../components/MenuItemModal'
import { EmptyState, ErrorState, MenuSkeleton } from '../../components/StateFeedback'
import { useTableGate } from '../../components/TableGate'
import { createOrder, getPublicMenuData } from '../../lib/api'
import { useCart } from '../../lib/cartContext'
import { formatRupiah } from '../../lib/format'
import { getActiveOrderCode, setActiveOrderCode } from '../../lib/storage'
import type { MenuItem } from '../../lib/types'

export function MenuPage() {
  const { table, token, sessionToken, tenantSlug } = useTableGate()
  const navigate = useNavigate()
  const {
    items,
    totalItems,
    totalPrice,
    setActiveTableToken,
    addItem,
    updateQty,
    updateNote,
    clearCart,
    getItemQty,
    getSimpleLineKey,
  } = useCart()

  useEffect(() => {
    setActiveTableToken(token)
  }, [token, setActiveTableToken])

  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null)
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const programmaticScrollUntilRef = useRef(0)
  const activeOrderCode = getActiveOrderCode(token)

  const {
    data: menuData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['public-menu', tenantSlug],
    queryFn: getPublicMenuData,
  })

  const categories = useMemo(
    () => (menuData?.categories ?? []).filter((cat) => cat.items.length > 0),
    [menuData?.categories],
  )

  const visibleCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return categories
    return categories
      .map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            (item.description ?? '').toLowerCase().includes(q) ||
            cat.name.toLowerCase().includes(q),
        ),
      }))
      .filter((cat) => cat.items.length > 0)
  }, [categories, searchQuery])

  const store = menuData?.store
  const activeCategoryId = selectedCategoryId ?? visibleCategories[0]?.id ?? null

  const featuredItem = useMemo(() => {
    for (const cat of categories) {
      const found = cat.items.find((it) => it.is_available && it.badge)
      if (found) return found
    }
    return categories[0]?.items[0] ?? null
  }, [categories])

  useEffect(() => {
    if (searchQuery.trim() || visibleCategories.length <= 1) return
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < programmaticScrollUntilRef.current) return
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        const first = visible[0]
        if (first) {
          const idNum = Number(first.target.id.replace('category-', ''))
          if (Number.isFinite(idNum)) {
            setSelectedCategoryId(idNum)
          }
        }
      },
      { rootMargin: '-140px 0px -65% 0px', threshold: 0 },
    )

    for (const cat of visibleCategories) {
      const el = document.getElementById(`category-${cat.id}`)
      if (el) observer.observe(el)
    }

    return () => observer.disconnect()
  }, [visibleCategories, searchQuery])

  const checkoutMutation = useMutation({
    mutationFn: () =>
      createOrder(
        {
          table_token: token,
          items: items.map((entry) => ({
            menu_item_id: entry.menuItem.id,
            variant_id: entry.variant?.id,
            cheese_upgrade: entry.cheeseUpgrade || undefined,
            cheese_upgrade_qty: entry.cheeseUpgrade ? entry.cheeseUpgradeQty : undefined,
            qty: entry.qty,
            note: entry.note.trim() || undefined,
          })),
        },
        sessionToken || undefined,
      ),
    onSuccess: (order) => {
      setCheckoutError(null)
      setActiveOrderCode(token, order.code)
      clearCart()
      setIsCartOpen(false)
      navigate(`/orders/${encodeURIComponent(order.code)}/payment?t=${encodeURIComponent(token)}`, {
        state: {
          initialOrder: order,
          tableToken: token,
          tableNumber: table.number,
        },
      })
    },
    onError: (err) => {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : 'Gagal membuat pesanan. Pastikan semua item tersedia.',
      )
    },
  })

  const handleSelectCategory = (categoryId: number) => {
    setSelectedCategoryId(categoryId)
    programmaticScrollUntilRef.current = Date.now() + 650
    const section = document.getElementById(`category-${categoryId}`)
    if (!section) return
    const top = section.getBoundingClientRect().top + window.scrollY - 126
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen bg-[#F7F8F5] pb-32 text-[#18221D]">
      <header className="sticky top-0 z-20 border-b border-[#18221D]/8 bg-[#F7F8F5]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to="/"
              aria-label="Kembali ke halaman pilih meja"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1E4D3B] font-display text-xs font-extrabold text-white"
            >
              KT
            </Link>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#526058]">
                {store?.name || 'Kopi Teduh'}
              </p>
              <h1 className="font-display text-lg font-bold leading-tight tracking-[-0.02em] text-[#18221D]">
                Meja {table.number}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {activeOrderCode ? (
              <Link
                to={`/orders/${encodeURIComponent(activeOrderCode)}?t=${encodeURIComponent(token)}`}
                className="inline-flex min-h-[38px] items-center rounded-full bg-[#F7EEDF] px-3.5 text-xs font-semibold text-[#8A5112] transition-colors hover:bg-[#EFE0C4]"
              >
                Status pesanan
              </Link>
            ) : (
              <Link
                to="/admin/login"
                className="inline-flex min-h-[38px] items-center rounded-full bg-white px-3.5 text-xs font-semibold text-[#18221D] ring-1 ring-inset ring-[#18221D]/10 transition-colors hover:bg-[#ECEFE9]"
              >
                Kasir
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4">
        {!isLoading && !isError && featuredItem && !searchQuery.trim() && (
          <section
            aria-label="Rekomendasi barista"
            className="mt-4 overflow-hidden rounded-[26px] bg-[#1E4D3B] text-white"
          >
            <div className="flex items-center justify-between gap-4 p-4 sm:p-5">
              <div className="min-w-0 flex-1">
                <span className="inline-block rounded-full bg-white/14 px-2.5 py-0.5 text-[11px] font-semibold text-[#F7EEDF]">
                  Rekomendasi barista
                </span>
                <h2 className="mt-2 font-display text-xl font-bold leading-snug tracking-[-0.02em] text-white">
                  {featuredItem.name}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/80">
                  {featuredItem.description}
                </p>
                <div className="mt-3.5 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCustomizingItem(featuredItem)}
                    className="inline-flex min-h-[38px] items-center rounded-full bg-[#F7EEDF] px-4 text-xs font-bold text-[#18221D] transition-transform hover:bg-white active:scale-[0.97]"
                  >
                    Pesan {formatRupiah(featuredItem.price)}
                  </button>
                </div>
              </div>
              {featuredItem.image_url && (
                <img
                  src={featuredItem.image_url}
                  alt={featuredItem.name}
                  width={116}
                  height={116}
                  className="h-28 w-28 shrink-0 rounded-2xl object-cover ring-2 ring-white/15"
                />
              )}
            </div>
          </section>
        )}

        {!isLoading && !isError && categories.length > 0 && (
          <div className="mt-3.5">
            <label htmlFor="customer-menu-search" className="sr-only">
              Cari menu
            </label>
            <div className="relative">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#526058]"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                id="customer-menu-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kopi, matcha, atau pastry..."
                className="min-h-[44px] w-full rounded-full bg-white pr-10 pl-10 text-sm text-[#18221D] ring-1 ring-inset ring-[#18221D]/10 placeholder:text-[#526058]/75 focus:ring-[#1E4D3B]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian menu"
                  className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-xs font-semibold text-[#526058] hover:bg-[#18221D]/8"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        )}

        <div className="mt-2">
          <CategoryTabs
            categories={visibleCategories}
            activeCategoryId={activeCategoryId}
            onSelect={handleSelectCategory}
          />
        </div>

        <div className="mt-5 space-y-8">
          {isLoading ? (
            <MenuSkeleton />
          ) : isError ? (
            <ErrorState
              title="Gagal memuat menu"
              message={error instanceof Error ? error.message : 'Coba muat ulang halaman.'}
              actionLabel="Muat ulang"
              onAction={() => void refetch()}
            />
          ) : visibleCategories.length === 0 ? (
            <EmptyState
              title="Menu tidak ditemukan"
              description={`Tidak ada menu yang cocok dengan "${searchQuery.trim()}".`}
              action={
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex min-h-[44px] items-center rounded-full bg-[#1E4D3B] px-5 text-sm font-semibold text-white hover:bg-[#15392B]"
                >
                  Tampilkan semua menu
                </button>
              }
            />
          ) : (
            visibleCategories.map((category) => (
              <section
                key={category.id}
                id={`category-${category.id}`}
                aria-labelledby={`category-heading-${category.id}`}
                className="scroll-mt-32 space-y-3"
              >
                <div className="px-0.5">
                  <h2
                    id={`category-heading-${category.id}`}
                    className="font-display text-lg font-bold tracking-[-0.02em] text-[#18221D]"
                  >
                    {category.name}
                  </h2>
                  {category.subtitle && (
                    <p className="mt-0.5 text-xs text-[#526058]">{category.subtitle}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-x-3.5 gap-y-5 sm:gap-x-4 sm:gap-y-6">
                  {category.items.map((item) => (
                    <MenuCard
                      key={item.id}
                      item={item}
                      qty={getItemQty(item.id)}
                      simpleLineKey={getSimpleLineKey(item.id)}
                      onQuickAdd={(target) => addItem(target)}
                      onUpdateQty={updateQty}
                      onCustomize={setCustomizingItem}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        <footer className="mt-10 border-t border-[#18221D]/10 pt-5 pb-4 text-center text-xs text-[#526058]">
          <p className="font-display font-bold text-[#18221D]">
            {store?.name || 'Kopi Teduh'} — {store?.tagline || 'Kedai Kopi & Roti Harian'}
          </p>
          <p className="mt-1">
            Instagram {store?.instagram || '@kopiteduh.id'} dan WhatsApp{' '}
            <span className="tabular-nums">{store?.whatsapp || '0812-8840-2190'}</span>
          </p>
        </footer>
      </main>

      <MenuItemModal
        item={customizingItem}
        onClose={() => setCustomizingItem(null)}
        onConfirm={({ item, variant, cheeseUpgrade, cheeseUpgradeQty, qty, note }) => {
          addItem(item, {
            variant,
            cheeseUpgrade,
            cheeseUpgradeQty,
            qty,
            note,
          })
        }}
      />

      <CartBar
        totalItems={totalItems}
        totalPrice={totalPrice}
        onOpen={() => {
          setCheckoutError(null)
          setIsCartOpen(true)
        }}
      />

      <CartSheet
        isOpen={isCartOpen}
        tableNumber={table.number}
        items={items}
        totalPrice={totalPrice}
        isSubmitting={checkoutMutation.isPending}
        errorMessage={checkoutError}
        onClose={() => setIsCartOpen(false)}
        onUpdateQty={updateQty}
        onUpdateNote={updateNote}
        onCheckout={() => checkoutMutation.mutate()}
      />
    </div>
  )
}
