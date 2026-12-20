import { useMutation, useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CartBar } from '../../components/CartBar'
import { CartSheet } from '../../components/CartSheet'
import { CategoryTabs } from '../../components/CategoryTabs'
import { DemoModeBar } from '../../components/DemoModeBar'
import { MenuCard } from '../../components/MenuCard'
import { MenuItemModal } from '../../components/MenuItemModal'
import { EmptyState, ErrorState, MenuSkeleton } from '../../components/StateFeedback'
import { useTableGate } from '../../components/TableGate'
import { UndoToast } from '../../components/ui/UndoToast'
import { createOrder, getPublicMenuData } from '../../lib/api'
import { useCart } from '../../lib/cartContext'
import { formatRupiah } from '../../lib/format'
import { getActiveOrderCode, setActiveOrderCode } from '../../lib/storage'
import { isQonitaTenant, tenantPath } from '../../lib/tenant'
import type { CartItem, MenuItem } from '../../lib/types'

export function MenuPage() {
  const { table, token, sessionToken, tenantSlug } = useTableGate()
  const isQonita = isQonitaTenant(tenantSlug)
  const navigate = useNavigate()
  const {
    items,
    totalItems,
    totalPrice,
    setActiveTableToken,
    addItem,
    updateQty,
    updateNote,
    restoreItem,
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
  const [undoEntry, setUndoEntry] = useState<{
    entry: CartItem
    index: number
    key: number
  } | null>(null)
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
      { rootMargin: '-200px 0px -60% 0px', threshold: 0 },
    )

    for (const cat of visibleCategories) {
      const el = document.getElementById(`category-${cat.id}`)
      if (el) observer.observe(el)
    }

    return () => observer.disconnect()
  }, [visibleCategories, searchQuery])

  const bestSellerItem = useMemo(() => {
    if (!isQonita) return null
    for (const cat of categories) {
      const found = cat.items.find(
        (it) =>
          it.is_available &&
          (it.badge?.toLowerCase().includes('best seller') ||
            it.name.toLowerCase().includes('goreng keju lumer')),
      )
      if (found) return found
    }
    return null
  }, [categories, isQonita])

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
      setUndoEntry(null)
      setActiveOrderCode(token, order.code)
      clearCart()
      setIsCartOpen(false)
      navigate(
        tenantPath(`/orders/${encodeURIComponent(order.code)}/payment?t=${encodeURIComponent(token)}`),
        {
          state: {
            initialOrder: order,
            tableToken: token,
            tableNumber: table.number,
          },
        },
      )
    },
    onError: (err) => {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : 'Gagal membuat pesanan. Pastikan semua item tersedia.',
      )
    },
  })

  const handleUpdateQty = useCallback(
    (lineKey: string, nextQty: number) => {
      if (nextQty <= 0) {
        const idx = items.findIndex((it) => it.lineKey === lineKey)
        if (idx !== -1) {
          setUndoEntry({
            entry: items[idx],
            index: idx,
            key: Date.now(),
          })
        }
      } else {
        setUndoEntry((prev) => (prev?.entry.lineKey === lineKey ? null : prev))
      }
      updateQty(lineKey, nextQty)
    },
    [items, updateQty],
  )

  const handleUndoRemove = useCallback(() => {
    if (!undoEntry) return
    restoreItem(undoEntry.entry, undoEntry.index)
    setUndoEntry(null)
  }, [undoEntry, restoreItem])

  const handleDismissUndo = useCallback(() => {
    setUndoEntry(null)
  }, [])

  const handleSelectCategory = (categoryId: number) => {
    setSelectedCategoryId(categoryId)
    // Tahan pembaruan observer sesaat setelah tab diklik agar tab aktif tidak berkedip selama smooth scroll.
    programmaticScrollUntilRef.current = Date.now() + 650
    const section = document.getElementById(`category-${categoryId}`)
    if (!section) return
    const stickyOffset = isQonita ? 140 : 136
    const top = section.getBoundingClientRect().top + window.scrollY - stickyOffset
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-32">
      <a href="#main-menu" className="skip-link">
        Lewati ke daftar menu
      </a>

      <DemoModeBar />

      {isQonita ? (
        <header className="sticky top-0 z-20 border-b border-[#F8C957]/25 bg-[#8B1A14] text-white">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src="/qonita-logo.webp"
                alt="Qonita Dimsum"
                width={44}
                height={44}
                fetchPriority="high"
                decoding="async"
                className="h-11 w-11 shrink-0 rounded-full bg-white/10 object-contain ring-1 ring-[#F8C957]/60"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#F8C957]">
                  {store?.name || 'Qonita Dimsum'}
                </p>
                <h1 className="text-lg font-extrabold leading-tight tracking-[-0.02em] text-white">
                  Meja {table.number}
                </h1>
              </div>
            </div>

            {activeOrderCode && (
              <Link
                to={tenantPath(`/orders/${encodeURIComponent(activeOrderCode)}?t=${encodeURIComponent(token)}`)}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl bg-[#F8C957] px-4 text-xs font-extrabold text-[#24120E] transition-colors hover:bg-[#FFD670]"
              >
                Cek pesanan
              </Link>
            )}
          </div>
        </header>
      ) : (
        <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-2.5">
            <div>
              <Link
                to="/scan"
                className="text-xs font-semibold text-[var(--brand-accent-ink)] hover:underline"
              >
                {store?.name || 'Kopi Teduh'}
              </Link>
              <h1 className="text-lg font-bold leading-tight tracking-[-0.02em] text-[var(--ink-primary)]">
                Meja {table.number}
              </h1>
            </div>
            {activeOrderCode ? (
              <Link
                to={tenantPath(`/orders/${encodeURIComponent(activeOrderCode)}?t=${encodeURIComponent(token)}`)}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-subtle)] px-4 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)]"
              >
                Cek pesanan
              </Link>
            ) : (
              <Link
                to="/scan"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)]"
              >
                Ganti meja
              </Link>
            )}
          </div>
        </header>
      )}

      <main id="main-menu" className="mx-auto max-w-lg px-4">
        {isQonita && !isLoading && !isError && categories.length > 0 && (
          <section
            aria-label="Menu terlaris Qonita Dimsum"
            className="mt-4 overflow-hidden rounded-2xl bg-[#8B1A14] text-white"
          >
            <div className="relative flex items-center justify-between gap-3 p-4 sm:p-5">
              <div className="min-w-0 flex-1">
                <span className="qonita-brush-ribbon font-qonita-brush text-lg font-bold leading-none">
                  Menu Terlaris
                </span>
                <h2 className="mt-2.5 text-lg font-extrabold leading-snug tracking-[-0.02em] text-[#F8C957]">
                  {bestSellerItem?.name || 'Dimsum Goreng Keju Lumer 3 pcs'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#FFF3CF]">
                  Kulit goreng renyah, isi daging ayam dan keju lumer. Isi 3 pcs.
                </p>
                {bestSellerItem && (
                  <div className="mt-3 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const needsCustomize =
                          (bestSellerItem.variants?.length ?? 0) > 0 ||
                          Boolean(
                            bestSellerItem.allow_cheese_upgrade &&
                              (bestSellerItem.cheese_upgrade_price ?? 0) > 0,
                          )
                        if (needsCustomize) {
                          setCustomizingItem(bestSellerItem)
                        } else {
                          addItem(bestSellerItem)
                        }
                      }}
                      className="inline-flex min-h-[44px] items-center rounded-xl bg-[#F8C957] px-4 text-xs font-extrabold text-[#24120E] transition-colors hover:bg-[#FFD670] active:scale-[0.97]"
                    >
                      {(bestSellerItem.variants?.length ?? 0) > 0 ||
                      (bestSellerItem.allow_cheese_upgrade &&
                        (bestSellerItem.cheese_upgrade_price ?? 0) > 0)
                        ? `Pilih · ${formatRupiah(bestSellerItem.price)}`
                        : `Tambah · ${formatRupiah(bestSellerItem.price)}`}
                    </button>
                  </div>
                )}
              </div>

              <div className="relative h-28 w-28 shrink-0 sm:h-32 sm:w-32">
                <img
                  src="/qonita-best-seller.webp"
                  alt="Dimsum Goreng Keju Lumer Qonita"
                  width={128}
                  height={128}
                  fetchPriority="high"
                  decoding="async"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 border-t border-white/15 bg-[#6B110D] px-4 py-2.5">
              <img
                src="/qonita-upgrade-keju.webp"
                alt=""
                aria-hidden="true"
                width={36}
                height={36}
                decoding="async"
                className="h-9 w-9 shrink-0 object-contain"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#F8C957]">
                  {store?.promo_title || 'Tambah Isi Keju'} (+Rp3.000)
                </p>
                <p className="truncate text-xs text-[#FFF3CF]">
                  {store?.promo_subtitle ||
                    'Berlaku di Original, Speciality, Kuah, dan Platter (+Rp1.000/pcs).'}
                </p>
              </div>
            </div>
          </section>
        )}

        {!isLoading && !isError && categories.length > 0 && (
          <>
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
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  id="customer-menu-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isQonita ? 'Cari dimsum atau minuman...' : 'Cari menu...'}
                  className="min-h-[44px] w-full rounded-xl bg-[var(--bg-surface)] pr-12 pl-10 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:ring-[var(--focus-ring)]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian menu"
                    className="absolute top-1/2 right-0.5 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--ink-secondary)] transition-[transform,background-color,color] duration-100 ease-out hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] active:scale-95"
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
                )}
              </div>
            </div>

            <CategoryTabs
              categories={visibleCategories}
              activeCategoryId={activeCategoryId}
              onSelect={handleSelectCategory}
              className="mt-2.5"
            />
          </>
        )}

        <div className="mt-5 space-y-8">
          {isLoading ? (
            <MenuSkeleton />
          ) : isError ? (
            <ErrorState
              title="Gagal memuat menu"
              message={
                error instanceof Error
                  ? error.message
                  : 'Koneksi bermasalah. Periksa jaringan internet, lalu muat ulang.'
              }
              actionLabel="Muat ulang"
              onAction={() => {
                void refetch()
              }}
            />
          ) : categories.length === 0 ? (
            <EmptyState
              title="Menu belum tersedia"
              description="Daftar menu sedang diperbarui kasir. Hubungi staf kami untuk informasi menu."
            />
          ) : visibleCategories.length === 0 ? (
            <EmptyState
              title="Menu tidak ditemukan"
              description={`Tidak ada menu yang cocok dengan "${searchQuery.trim()}".`}
              action={
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-[var(--brand-on-primary)] hover:bg-[var(--brand-primary-hover)]"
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
                className="scroll-mt-36 space-y-3"
              >
                <div className="border-b border-[var(--border-subtle)] pb-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2
                      id={`category-heading-${category.id}`}
                      className="text-lg font-bold tracking-[-0.02em] text-[var(--ink-primary)]"
                    >
                      {category.name}
                    </h2>
                    <span className="text-xs font-medium tabular-nums text-[var(--ink-secondary)]">
                      {category.items.length} menu
                    </span>
                  </div>
                  {category.subtitle && (
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      {category.subtitle}
                    </p>
                  )}
                </div>
                {category.items.length === 0 ? (
                  <p className="px-1 text-sm text-[var(--ink-secondary)]">
                    Menu di kategori ini belum tersedia.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    {category.items.map((item) => (
                      <MenuCard
                        key={item.id}
                        item={item}
                        qty={getItemQty(item.id)}
                        simpleLineKey={getSimpleLineKey(item.id)}
                        onQuickAdd={(target) => addItem(target)}
                        onUpdateQty={handleUpdateQty}
                        onCustomize={setCustomizingItem}
                      />
                    ))}
                  </div>
                )}
              </section>
            ))
          )}
        </div>

        {isQonita && (
          <footer className="mt-10 flex flex-col items-center gap-1.5 border-t border-[var(--border-subtle)] pt-6 pb-4 text-center text-xs text-[var(--ink-secondary)]">
            <div className="flex items-center gap-2">
              <img
                src="/qonita-logo.webp"
                alt=""
                aria-hidden="true"
                width={24}
                height={24}
                loading="lazy"
                decoding="async"
                className="h-6 w-6 rounded-full object-contain"
              />
              <span className="font-bold text-[var(--ink-primary)]">
                {store?.tagline || 'Pabrik Dimsum - Qonita Food Store'}
              </span>
            </div>
            <p>
              Instagram{' '}
              <span className="font-semibold text-[var(--brand-primary)]">
                {store?.instagram || '@qonitafoodstore'}
              </span>{' '}
              · WA{' '}
              <span className="font-semibold tabular-nums text-[var(--ink-primary)]">
                {store?.whatsapp || '0895-3203-22726'}
              </span>
            </p>
          </footer>
        )}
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
        onUpdateQty={handleUpdateQty}
        onUpdateNote={updateNote}
        onCheckout={() => checkoutMutation.mutate()}
      />

      <UndoToast
        message={
          undoEntry
            ? `${undoEntry.entry.menuItem.name} dihapus dari keranjang`
            : null
        }
        toastKey={undoEntry?.key ?? 0}
        offsetAboveCartBar={totalItems > 0 && !isCartOpen}
        onUndo={handleUndoRemove}
        onDismiss={handleDismissUndo}
      />
    </div>
  )
}
