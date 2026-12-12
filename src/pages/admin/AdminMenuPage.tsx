import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { EmptyState, ErrorState } from '../../components/StateFeedback'
import {
  createAdminCategory,
  createMenuItem,
  deleteAdminCategory,
  deleteMenuItem,
  getPublicMenu,
  resolveAssetUrl,
  toggleMenuItemAvailability,
  updateMenuItem,
  uploadMenuImage,
} from '../../lib/api'
import { formatRupiah } from '../../lib/format'
import { compressImageToWebP } from '../../lib/imageCompress'
import { useDialogFocus } from '../../lib/useDialogFocus'
import type { MenuCategory, MenuItem } from '../../lib/types'

type PendingDelete =
  | { kind: 'menu'; item: MenuItem }
  | { kind: 'category'; category: MenuCategory }

interface VariantDraft {
  name: string
  price: string
  is_available: boolean
}

export function AdminMenuPage() {
  const qc = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const drawerRef = useRef<HTMLDivElement | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [isCategoryPanelOpen, setIsCategoryPanelOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null)
  const [categoryId, setCategoryId] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [badge, setBadge] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [allowCheeseUpgrade, setAllowCheeseUpgrade] = useState(false)
  const [cheeseUpgradeLabel, setCheeseUpgradeLabel] = useState('')
  const [cheeseUpgradePrice, setCheeseUpgradePrice] = useState('3000')
  const [cheeseUpgradePerPcs, setCheeseUpgradePerPcs] = useState(false)
  const [cheeseUpgradeMaxPcs, setCheeseUpgradeMaxPcs] = useState('16')
  const [variants, setVariants] = useState<VariantDraft[]>([])
  const [newCategoryName, setNewCategoryName] = useState('')
  const [newCategorySubtitle, setNewCategorySubtitle] = useState('')
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ kind: 'info' | 'error'; message: string } | null>(null)

  // Table filter states
  const [searchQuery, setSearchQuery] = useState('')
  const [filterCategoryId, setFilterCategoryId] = useState<number | 'all'>('all')
  const [filterAvailability, setFilterAvailability] = useState<'all' | 'available' | 'unavailable'>('all')

  const {
    data: categories = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-menu'],
    queryFn: getPublicMenu,
  })

  const allItems = useMemo(
    () =>
      categories.flatMap((cat) =>
        cat.items.map((item) => ({ ...item, categoryName: cat.name })),
      ),
    [categories],
  )

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return allItems.filter((item) => {
      if (filterCategoryId !== 'all' && item.category_id !== filterCategoryId) {
        return false
      }
      if (filterAvailability === 'available' && !item.is_available) return false
      if (filterAvailability === 'unavailable' && item.is_available) return false
      if (q) {
        const matchesName = item.name.toLowerCase().includes(q)
        const matchesCat = item.categoryName.toLowerCase().includes(q)
        const matchesDesc = (item.description ?? '').toLowerCase().includes(q)
        if (!matchesName && !matchesCat && !matchesDesc) return false
      }
      return true
    })
  }, [allItems, filterCategoryId, filterAvailability, searchQuery])

  const resetForm = () => {
    setEditingItem(null)
    setName('')
    setDescription('')
    setPrice('')
    setBadge('')
    setImageUrl('')
    setAllowCheeseUpgrade(false)
    setCheeseUpgradeLabel('')
    setCheeseUpgradePrice('3000')
    setCheeseUpgradePerPcs(false)
    setCheeseUpgradeMaxPcs('16')
    setVariants([])
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false)
    resetForm()
  }, [])

  const openCreateDrawer = () => {
    resetForm()
    if (categories[0]?.id) {
      setCategoryId(String(categories[0].id))
    }
    setIsDrawerOpen(true)
  }

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const optimized = await compressImageToWebP(file, 512, 0.82)
      return uploadMenuImage(optimized)
    },
    onSuccess: (res) => {
      setImageUrl(res.image_url)
    },
  })

  const saveMutation = useMutation({
    mutationFn: () => {
      const cleanedVariants = variants
        .map((v, idx) => ({
          name: v.name.trim(),
          price: Math.max(0, Math.round(Number(v.price) || 0)),
          sort_order: idx + 1,
          is_available: v.is_available,
        }))
        .filter((v) => v.name.length > 0 && v.price > 0)

      const fallbackPrice =
        cleanedVariants.length > 0
          ? Math.min(...cleanedVariants.map((v) => v.price))
          : Math.max(0, Math.round(Number(price) || 0))

      const upgradePriceNum = allowCheeseUpgrade
        ? Math.max(500, Math.round(Number(cheeseUpgradePrice) || 3000))
        : 0

      const payload = {
        category_id: Number(categoryId || categories[0]?.id || 1),
        name: name.trim(),
        description: description.trim() || undefined,
        price: Math.max(1, fallbackPrice),
        image_url: imageUrl.trim(),
        badge: badge.trim(),
        allow_cheese_upgrade: allowCheeseUpgrade,
        cheese_upgrade_label: allowCheeseUpgrade ? cheeseUpgradeLabel.trim() : '',
        cheese_upgrade_price: upgradePriceNum,
        cheese_upgrade_per_pcs: allowCheeseUpgrade && cheeseUpgradePerPcs,
        cheese_upgrade_max_pcs:
          allowCheeseUpgrade && cheeseUpgradePerPcs
            ? Math.max(1, Math.min(30, Math.round(Number(cheeseUpgradeMaxPcs) || 16)))
            : 1,
        variants: cleanedVariants,
      }
      if (editingItem) {
        return updateMenuItem(editingItem.id, payload)
      }
      return createMenuItem({ ...payload, is_available: true })
    },
    onSuccess: (saved) => {
      const wasEdit = Boolean(editingItem)
      const savedName = saved?.name || name.trim()
      closeDrawer()
      setFeedback({
        kind: 'info',
        message: wasEdit
          ? `"${savedName}" disimpan.`
          : `"${savedName}" ditambahkan.`,
      })
      void qc.invalidateQueries({ queryKey: ['admin-menu'] })
      void qc.invalidateQueries({ queryKey: ['public-menu'] })
    },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, isAvailable }: { id: number; isAvailable: boolean; name: string }) =>
      toggleMenuItemAvailability(id, isAvailable),
    onSuccess: (_res, vars) => {
      setFeedback({
        kind: 'info',
        message: `Status "${vars.name}": ${vars.isAvailable ? 'Tersedia' : 'Habis'}.`,
      })
      void qc.invalidateQueries({ queryKey: ['admin-menu'] })
      void qc.invalidateQueries({ queryKey: ['public-menu'] })
    },
    onError: (err) => {
      setFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengubah ketersediaan menu.',
      })
    },
  })

  const createCategoryMutation = useMutation({
    mutationFn: ({ catName, subtitle }: { catName: string; subtitle: string }) =>
      createAdminCategory({
        name: catName,
        subtitle: subtitle || undefined,
        sort_order: categories.length + 1,
      }),
    onSuccess: (created) => {
      setNewCategoryName('')
      setNewCategorySubtitle('')
      if (!categoryId && created?.id) {
        setCategoryId(String(created.id))
      }
      setFeedback({
        kind: 'info',
        message: `Kategori "${created?.name || 'baru'}" ditambahkan.`,
      })
      void qc.invalidateQueries({ queryKey: ['admin-menu'] })
      void qc.invalidateQueries({ queryKey: ['public-menu'] })
    },
  })

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: number) => deleteAdminCategory(id),
    onSuccess: (_res, deletedId) => {
      if (categoryId === String(deletedId)) {
        setCategoryId('')
      }
      if (filterCategoryId === deletedId) {
        setFilterCategoryId('all')
      }
      setPendingDelete(null)
      setDeleteError(null)
      setFeedback({ kind: 'info', message: 'Kategori dihapus.' })
      void qc.invalidateQueries({ queryKey: ['admin-menu'] })
      void qc.invalidateQueries({ queryKey: ['public-menu'] })
    },
    onError: (err) => {
      setDeleteError(
        err instanceof Error ? err.message : 'Gagal menghapus kategori.',
      )
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteMenuItem(id),
    onSuccess: (_res, deletedId) => {
      if (editingItem?.id === deletedId) {
        closeDrawer()
      }
      setPendingDelete(null)
      setDeleteError(null)
      setFeedback({ kind: 'info', message: 'Menu dihapus.' })
      void qc.invalidateQueries({ queryKey: ['admin-menu'] })
      void qc.invalidateQueries({ queryKey: ['public-menu'] })
    },
    onError: (err) => {
      setDeleteError(
        err instanceof Error ? err.message : 'Gagal menghapus menu.',
      )
    },
  })

  useDialogFocus(drawerRef, {
    open: isDrawerOpen,
    onClose: closeDrawer,
    disabled: saveMutation.isPending,
  })

  const handleCreateCategory = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = newCategoryName.trim()
    if (!trimmed) return
    createCategoryMutation.mutate({
      catName: trimmed,
      subtitle: newCategorySubtitle.trim(),
    })
  }

  const handleConfirmDelete = () => {
    if (!pendingDelete) return
    setDeleteError(null)
    if (pendingDelete.kind === 'menu') {
      deleteMutation.mutate(pendingDelete.item.id)
    } else {
      deleteCategoryMutation.mutate(pendingDelete.category.id)
    }
  }

  const handleCancelDelete = () => {
    setPendingDelete(null)
    setDeleteError(null)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    if (variants.length === 0 && !price) return
    saveMutation.mutate()
  }

  const handleEdit = (item: MenuItem) => {
    setEditingItem(item)
    setCategoryId(String(item.category_id))
    setName(item.name)
    setDescription(item.description ?? '')
    setPrice(String(item.price))
    setBadge(item.badge ?? '')
    setImageUrl(item.image_url ?? '')
    setAllowCheeseUpgrade(Boolean(item.allow_cheese_upgrade))
    setCheeseUpgradeLabel(item.cheese_upgrade_label ?? '')
    setCheeseUpgradePrice(String(item.cheese_upgrade_price || 3000))
    setCheeseUpgradePerPcs(Boolean(item.cheese_upgrade_per_pcs))
    setCheeseUpgradeMaxPcs(String(item.cheese_upgrade_max_pcs || 16))
    setVariants(
      (item.variants ?? []).map((v) => ({
        name: v.name,
        price: String(v.price),
        is_available: v.is_available,
      })),
    )
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    setIsDrawerOpen(true)
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    uploadMutation.mutate(file)
  }

  const previewSrc = resolveAssetUrl(imageUrl.trim())
  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    filterCategoryId !== 'all' ||
    filterAvailability !== 'all'

  const resetFilters = () => {
    setSearchQuery('')
    setFilterCategoryId('all')
    setFilterAvailability('all')
  }

  const availableCount = allItems.filter((it) => it.is_available).length
  const unavailableCount = allItems.length - availableCount

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
            Kelola menu
          </h1>
          <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
            {allItems.length} menu ({availableCount} tersedia · {unavailableCount} habis) di {categories.length} kategori.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={isCategoryPanelOpen}
            onClick={() => setIsCategoryPanelOpen((v) => !v)}
            className={`inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold ring-1 ring-inset transition-colors ${
              isCategoryPanelOpen
                ? 'bg-[var(--brand-accent-soft)] text-[var(--brand-accent-ink)] ring-[var(--border-strong)]'
                : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Kelola kategori ({categories.length})
          </button>
          <button
            type="button"
            onClick={openCreateDrawer}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.98]"
          >
            + Tambah menu
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-xs font-medium ${
            feedback.kind === 'error'
              ? 'border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]'
              : 'border border-[var(--status-success-ink)]/25 bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="min-h-[44px] shrink-0 px-2 font-semibold underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Collapsible Category Manager */}
      {isCategoryPanelOpen && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
              Kelola kategori
            </h2>
            <button
              type="button"
              onClick={() => setIsCategoryPanelOpen(false)}
              className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Sembunyikan
            </button>
          </div>

          <form
            onSubmit={handleCreateCategory}
            className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          >
            <div>
              <label
                htmlFor="new-category-name"
                className="mb-1.5 block text-sm font-semibold text-[var(--ink-primary)]"
              >
                Nama kategori baru
              </label>
              <input
                id="new-category-name"
                type="text"
                required
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Contoh: Kopi, Non-Kopi, Snack"
                className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
              />
            </div>
            <div>
              <label
                htmlFor="new-category-subtitle"
                className="mb-1.5 block text-sm font-semibold text-[var(--ink-primary)]"
              >
                Subjudul kategori (opsional)
              </label>
              <input
                id="new-category-subtitle"
                type="text"
                value={newCategorySubtitle}
                onChange={(e) => setNewCategorySubtitle(e.target.value)}
                placeholder="Deskripsi singkat kategori"
                className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
              />
            </div>
            <button
              type="submit"
              disabled={createCategoryMutation.isPending}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.98] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-secondary)]"
            >
              {createCategoryMutation.isPending ? 'Menambahkan...' : 'Tambah kategori'}
            </button>
          </form>

          {createCategoryMutation.isError && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-danger-ink)]"
            >
              {createCategoryMutation.error instanceof Error
                ? createCategoryMutation.error.message
                : 'Gagal menambah kategori.'}
            </div>
          )}

          {categories.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] py-1 pl-3.5 pr-1 text-xs font-medium text-[var(--ink-primary)]"
                >
                  <span>{cat.name}</span>
                  {cat.subtitle && (
                    <span className="text-xs font-normal text-[var(--ink-secondary)]">
                      · {cat.subtitle}
                    </span>
                  )}
                  <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-xs text-[var(--ink-secondary)]">
                    {cat.items.length} menu
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null)
                      setPendingDelete({ kind: 'category', category: cat })
                    }}
                    aria-label={`Hapus kategori ${cat.name}`}
                    className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--status-danger-bg)] px-3 text-xs font-semibold text-[var(--status-danger-ink)] transition-colors hover:bg-[#FDE2DF]"
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Primary Task: Menu List with Search & Filters */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <label htmlFor="admin-menu-search" className="sr-only">
              Cari nama menu atau kategori
            </label>
            <input
              id="admin-menu-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama menu..."
              className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-4 pr-11 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian menu"
                className="absolute top-1/2 right-0.5 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--ink-primary)]"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter kategori"
              value={filterCategoryId}
              onChange={(e) => {
                const v = e.target.value
                setFilterCategoryId(v === 'all' ? 'all' : Number(v))
              }}
              className="min-h-[44px] rounded-xl bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
            >
              <option value="all">Semua kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.items.length})
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label="Filter ketersediaan menu"
              className="inline-flex items-center rounded-xl bg-[var(--bg-subtle)] p-1 ring-1 ring-inset ring-[var(--border-subtle)]"
            >
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'available', label: 'Tersedia' },
                  { id: 'unavailable', label: 'Habis' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterAvailability(opt.id)}
                  className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                    filterAvailability === opt.id
                      ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-xs font-semibold text-[var(--brand-accent-ink)] hover:bg-[var(--brand-accent-soft)]"
              >
                Reset filter
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <p role="status" className="text-sm text-[var(--ink-secondary)]">
            Memuat menu...
          </p>
        ) : isError ? (
          <ErrorState
            message={error instanceof Error ? error.message : 'Gagal memuat menu.'}
            actionLabel="Coba lagi"
            onAction={() => {
              void refetch()
            }}
          />
        ) : allItems.length === 0 ? (
          <EmptyState
            title="Belum ada menu"
            description="Tambah menu pertama agar pelanggan bisa mulai memesan."
            action={
              <button
                type="button"
                onClick={openCreateDrawer}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-[var(--brand-on-primary)] hover:bg-[var(--brand-primary-hover)]"
              >
                + Tambah menu pertama
              </button>
            }
          />
        ) : filteredItems.length === 0 ? (
          <EmptyState
            title="Menu tidak ditemukan"
            description="Tidak ada menu yang sesuai dengan pencarian atau filter aktif."
            action={
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-subtle)] px-5 text-sm font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]"
              >
                Reset filter
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-secondary)]">
                  <th scope="col" className="py-3 pr-4">
                    Menu ({filteredItems.length})
                  </th>
                  <th scope="col" className="py-3 pr-4">
                    Kategori
                  </th>
                  <th scope="col" className="py-3 pr-4">
                    Harga / Varian
                  </th>
                  <th scope="col" className="py-3 pr-4">
                    Status (klik untuk ubah)
                  </th>
                  <th scope="col" className="py-3 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredItems.map((item) => {
                  const thumb = resolveAssetUrl(item.image_url)
                  const itemVariants = item.variants ?? []
                  const addonBadge = item.cheese_upgrade_label?.trim() || 'Add-on'
                  const isToggling =
                    toggleMutation.isPending && toggleMutation.variables?.id === item.id
                  return (
                    <tr key={item.id} className="hover:bg-[var(--bg-canvas)]/60">
                      <td className="py-3 pr-4 font-medium text-[var(--ink-primary)]">
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={item.name}
                              width={44}
                              height={44}
                              loading="lazy"
                              decoding="async"
                              className="h-11 w-11 shrink-0 rounded-xl bg-[var(--bg-subtle)] object-cover ring-1 ring-[var(--border-subtle)]"
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border-subtle)]">
                              Foto
                            </div>
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-semibold text-[var(--ink-primary)]">{item.name}</p>
                              {item.badge && (
                                <span className="rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-accent-ink)]">
                                  {item.badge}
                                </span>
                              )}
                              {item.allow_cheese_upgrade && (
                                <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--brand-accent-ink)] ring-1 ring-inset ring-[var(--border-subtle)]">
                                  +{addonBadge}
                                </span>
                              )}
                            </div>
                            {item.description && (
                              <p className="line-clamp-1 text-xs font-normal text-[var(--ink-secondary)]">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-[var(--ink-secondary)]">
                        {item.categoryName}
                      </td>
                      <td className="py-3 pr-4 font-medium tabular-nums text-[var(--ink-primary)]">
                        {itemVariants.length > 0 ? (
                          <div className="space-y-0.5 text-xs">
                            {itemVariants.map((v) => (
                              <div key={v.id} className="tabular-nums">
                                <span className="font-medium text-[var(--ink-primary)]">
                                  {v.name}:
                                </span>{' '}
                                <span className="font-semibold text-[var(--brand-accent-ink)]">
                                  {formatRupiah(v.price)}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          formatRupiah(item.price)
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() =>
                            toggleMutation.mutate({
                              id: item.id,
                              isAvailable: !item.is_available,
                              name: item.name,
                            })
                          }
                          aria-label={`Ubah status ${item.name}, saat ini ${item.is_available ? 'Tersedia' : 'Habis'}`}
                          className={`inline-flex min-h-[44px] items-center rounded-xl px-3.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                            item.is_available
                              ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)] hover:bg-[#DCF1E3]'
                              : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)] hover:bg-[#FDE2DF]'
                          }`}
                        >
                          {isToggling
                            ? 'Menyimpan...'
                            : item.is_available
                              ? 'Tersedia'
                              : 'Habis'}
                        </button>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(item)}
                            className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-subtle)] px-4 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null)
                              setPendingDelete({ kind: 'menu', item })
                            }}
                            className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--status-danger-bg)] px-4 text-xs font-semibold text-[var(--status-danger-ink)] hover:bg-[#FDE2DF]"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Slide-over Drawer for Create / Edit Menu */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-[#201A16]/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="menu-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saveMutation.isPending) {
              closeDrawer()
            }
          }}
        >
          <div
            ref={drawerRef}
            tabIndex={-1}
            className="flex h-full w-full max-w-2xl flex-col bg-[var(--bg-surface)] shadow-[0_20px_50px_rgba(32,26,22,0.24)] focus:outline-none"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
              <div>
                <h2
                  id="menu-drawer-title"
                  className="text-lg font-bold tracking-[-0.015em] text-[var(--ink-primary)]"
                >
                  {editingItem ? `Edit menu: ${editingItem.name}` : 'Tambah menu baru'}
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Lengkapi nama, harga, kategori, serta varian atau add-on bila diperlukan.
                </p>
              </div>
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={closeDrawer}
                aria-label="Tutup form menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle-hover)] disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            <form
              id="admin-menu-form"
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-6 py-5"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="menu-name"
                    className="mb-1.5 block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    Nama menu
                  </label>
                  <input
                    id="menu-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Kopi Susu Gula Aren"
                    className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="menu-price"
                    className="mb-1.5 block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    Harga dasar (Rp)
                  </label>
                  <input
                    id="menu-price"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    required={variants.length === 0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="25000"
                    className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm tabular-nums text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="menu-category"
                    className="mb-1.5 block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    Kategori
                  </label>
                  <select
                    id="menu-category"
                    value={categoryId || String(categories[0]?.id ?? '')}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
                  >
                    {categories.length === 0 ? (
                      <option value="1">Default</option>
                    ) : (
                      categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="menu-badge"
                    className="mb-1.5 block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    Label promo (opsional)
                  </label>
                  <input
                    id="menu-badge"
                    type="text"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="Mis. Best Seller, Favorit, Baru"
                    className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="menu-desc"
                    className="mb-1.5 block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    Deskripsi (opsional)
                  </label>
                  <input
                    id="menu-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Keterangan singkat menu"
                    className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
                  />
                </div>

                {/* Variants Editor */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                        Varian menu (opsional)
                      </h3>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        Tambahkan jika menu memiliki pilihan ukuran, suhu, atau varian harga berbeda.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setVariants((prev) => [
                          ...prev,
                          { name: '', price: price || '15000', is_available: true },
                        ])
                      }
                      className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                    >
                      + Tambah varian
                    </button>
                  </div>

                  {variants.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {variants.map((v, idx) => (
                        <div
                          key={idx}
                          className="grid gap-2 rounded-xl bg-[var(--bg-surface)] p-2.5 ring-1 ring-inset ring-[var(--border-subtle)] sm:grid-cols-[1fr_130px_auto_auto] sm:items-center"
                        >
                          <input
                            type="text"
                            aria-label={`Nama varian ${idx + 1}`}
                            value={v.name}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, name: e.target.value } : row,
                                ),
                              )
                            }
                            placeholder="Nama varian (mis. Regular, Iced)"
                            className="min-h-[44px] rounded-lg bg-[var(--bg-subtle)] px-3 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)]"
                          />
                          <input
                            type="number"
                            aria-label={`Harga varian ${idx + 1}`}
                            min={1}
                            value={v.price}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, price: e.target.value } : row,
                                ),
                              )
                            }
                            placeholder="Harga (Rp)"
                            className="min-h-[44px] rounded-lg bg-[var(--bg-subtle)] px-3 text-sm tabular-nums text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)]"
                          />
                          <label className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-medium text-[var(--ink-primary)]">
                            <input
                              type="checkbox"
                              checked={v.is_available}
                              onChange={(e) =>
                                setVariants((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? { ...row, is_available: e.target.checked }
                                      : row,
                                  ),
                                )
                              }
                            />
                            Tersedia
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setVariants((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--status-danger-bg)] px-3 text-xs font-semibold text-[var(--status-danger-ink)] hover:bg-[#FDE2DF]"
                          >
                            Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Add-on / Upgrade Options */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:col-span-2">
                  <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-semibold text-[var(--ink-primary)]">
                    <input
                      type="checkbox"
                      checked={allowCheeseUpgrade}
                      onChange={(e) => setAllowCheeseUpgrade(e.target.checked)}
                      className="h-4 w-4 accent-[var(--brand-primary)]"
                    />
                    Aktifkan opsi tambahan (add-on)
                  </label>

                  {allowCheeseUpgrade && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="addon-label"
                          className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
                        >
                          Nama opsi tambahan
                        </label>
                        <input
                          id="addon-label"
                          type="text"
                          value={cheeseUpgradeLabel}
                          onChange={(e) => setCheeseUpgradeLabel(e.target.value)}
                          placeholder="Mis. Extra Shot / Extra Topping"
                          className="min-h-[44px] w-full rounded-xl bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="addon-price"
                          className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
                        >
                          Biaya tambahan (Rp)
                        </label>
                        <input
                          id="addon-price"
                          type="number"
                          min={500}
                          step={500}
                          value={cheeseUpgradePrice}
                          onChange={(e) => setCheeseUpgradePrice(e.target.value)}
                          className="min-h-[44px] w-full rounded-xl bg-[var(--bg-surface)] px-3 text-sm tabular-nums text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)]"
                        />
                      </div>
                      <label className="flex min-h-[44px] items-center gap-2 text-xs font-semibold text-[var(--ink-primary)]">
                        <input
                          type="checkbox"
                          checked={cheeseUpgradePerPcs}
                          onChange={(e) => setCheeseUpgradePerPcs(e.target.checked)}
                          className="h-4 w-4 accent-[var(--brand-primary)]"
                        />
                        Hitung per pcs / satuan
                      </label>
                      {cheeseUpgradePerPcs && (
                        <div>
                          <label
                            htmlFor="addon-max-pcs"
                            className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
                          >
                            Maks. pcs tambahan
                          </label>
                          <input
                            id="addon-max-pcs"
                            type="number"
                            min={1}
                            max={30}
                            value={cheeseUpgradeMaxPcs}
                            onChange={(e) => setCheeseUpgradeMaxPcs(e.target.value)}
                            className="min-h-[44px] w-full rounded-xl bg-[var(--bg-surface)] px-3 text-sm tabular-nums text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)]"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="menu-image-url"
                    className="mb-1.5 block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    Foto menu (opsional)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {previewSrc ? (
                      <img
                        src={previewSrc}
                        alt="Preview foto menu"
                        width={64}
                        height={64}
                        loading="lazy"
                        decoding="async"
                        className="h-16 w-16 shrink-0 rounded-xl bg-[var(--bg-subtle)] object-cover ring-1 ring-[var(--border-subtle)]"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border-subtle)]">
                        Tanpa foto
                      </div>
                    )}

                    <div className="min-w-[220px] flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={fileInputRef}
                          id="menu-image-file"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleFileChange}
                          disabled={uploadMutation.isPending}
                          className="block max-w-xs text-xs text-[var(--ink-secondary)] file:mr-3 file:min-h-[44px] file:cursor-pointer file:rounded-xl file:border-0 file:bg-[var(--brand-primary)] file:px-4 file:text-xs file:font-semibold file:text-[var(--brand-on-primary)] hover:file:bg-[var(--brand-primary-hover)]"
                        />
                        {uploadMutation.isPending && (
                          <span className="text-xs font-medium text-[var(--ink-secondary)]">
                            Mengunggah foto...
                          </span>
                        )}
                        {imageUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setImageUrl('')
                              if (fileInputRef.current) {
                                fileInputRef.current.value = ''
                              }
                            }}
                            className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--status-danger-bg)] px-3.5 text-xs font-semibold text-[var(--status-danger-ink)] hover:bg-[#FDE2DF]"
                          >
                            Hapus foto
                          </button>
                        )}
                      </div>

                      <input
                        id="menu-image-url"
                        type="text"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="Atau tempel URL gambar (/uploads/menu/... atau https://...)"
                        className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
                      />
                      {uploadMutation.isError && (
                        <p role="alert" className="text-xs font-medium text-[var(--status-danger-ink)]">
                          {uploadMutation.error instanceof Error
                            ? uploadMutation.error.message
                            : 'Gagal mengunggah gambar.'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {saveMutation.isError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-danger-ink)] sm:col-span-2"
                  >
                    {saveMutation.error instanceof Error
                      ? saveMutation.error.message
                      : 'Gagal menyimpan menu.'}
                  </div>
                )}
              </div>
            </form>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4">
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={closeDrawer}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-subtle)] px-5 text-sm font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)] disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                form="admin-menu-form"
                disabled={saveMutation.isPending || uploadMutation.isPending}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-primary)] px-6 text-sm font-semibold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.98] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-secondary)]"
              >
                {saveMutation.isPending
                  ? 'Menyimpan...'
                  : editingItem
                    ? 'Simpan perubahan'
                    : 'Tambah menu'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete?.kind === 'category'
            ? `Hapus kategori "${pendingDelete.category.name}"?`
            : pendingDelete?.kind === 'menu'
              ? `Hapus menu "${pendingDelete.item.name}"?`
              : ''
        }
        description={
          pendingDelete?.kind === 'category'
            ? 'Kategori yang dihapus tidak dapat dikembalikan. Pastikan tidak ada menu aktif di dalam kategori ini.'
            : 'Menu ini akan dihapus dari daftar pemesanan pelanggan. Riwayat pesanan sebelumnya tetap tersimpan.'
        }
        confirmLabel={
          pendingDelete?.kind === 'category' ? 'Hapus kategori' : 'Hapus menu'
        }
        isPending={deleteMutation.isPending || deleteCategoryMutation.isPending}
        errorMessage={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
      />
    </div>
  )
}
