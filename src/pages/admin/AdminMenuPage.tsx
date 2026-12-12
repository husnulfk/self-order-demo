import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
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

  const closeDrawer = () => {
    setIsDrawerOpen(false)
    resetForm()
  }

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

  useEffect(() => {
    if (!isDrawerOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saveMutation.isPending) {
        setIsDrawerOpen(false)
        resetForm()
      }
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isDrawerOpen, saveMutation.isPending])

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
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#1D1D1F]">
            Kelola menu
          </h1>
          <p className="mt-0.5 text-sm text-[#6E6E73]">
            {allItems.length} menu ({availableCount} tersedia · {unavailableCount} habis) di {categories.length} kategori.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={isCategoryPanelOpen}
            onClick={() => setIsCategoryPanelOpen((v) => !v)}
            className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-sm font-medium ring-1 ring-inset transition-colors ${
              isCategoryPanelOpen
                ? 'bg-[#F4ECE6] text-[#6B3E26] ring-[#6B3E26]/20'
                : 'bg-white text-[#1D1D1F] ring-black/[0.08] hover:bg-black/[0.03]'
            }`}
          >
            Kelola kategori ({categories.length})
          </button>
          <button
            type="button"
            onClick={openCreateDrawer}
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#1D1D1F] px-5 text-sm font-medium text-white transition-transform hover:bg-black/85 active:scale-[0.98]"
          >
            + Tambah menu
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-medium ${
            feedback.kind === 'error'
              ? 'border border-[#B42318]/20 bg-[#FEF0EE] text-[#B42318]'
              : 'border border-[#1B6E3A]/20 bg-[#EAF7EE] text-[#1B6E3A]'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="shrink-0 font-semibold underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Collapsible Category Manager */}
      {isCategoryPanelOpen && (
        <section className="rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              Kelola kategori
            </h2>
            <button
              type="button"
              onClick={() => setIsCategoryPanelOpen(false)}
              className="text-xs font-medium text-[#6E6E73] hover:text-[#1D1D1F]"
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
                className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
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
                className="min-h-[44px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:bg-white focus:ring-[#1D1D1F]"
              />
            </div>
            <div>
              <label
                htmlFor="new-category-subtitle"
                className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
              >
                Subjudul kategori (opsional)
              </label>
              <input
                id="new-category-subtitle"
                type="text"
                value={newCategorySubtitle}
                onChange={(e) => setNewCategorySubtitle(e.target.value)}
                placeholder="Deskripsi singkat kategori"
                className="min-h-[44px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:bg-white focus:ring-[#1D1D1F]"
              />
            </div>
            <button
              type="submit"
              disabled={createCategoryMutation.isPending}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#1D1D1F] px-5 text-sm font-medium text-white transition-transform hover:bg-black/85 active:scale-[0.98] disabled:bg-black/15 disabled:text-[#6E6E73]"
            >
              {createCategoryMutation.isPending ? 'Menambahkan...' : 'Tambah kategori'}
            </button>
          </form>

          {createCategoryMutation.isError && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-[#B42318]/20 bg-[#FEF0EE] px-3.5 py-2.5 text-sm font-medium text-[#B42318]"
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
                  className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-[#F5F5F7] py-1.5 pl-3.5 pr-2 text-xs font-medium text-[#1D1D1F]"
                >
                  <span>{cat.name}</span>
                  {cat.subtitle && (
                    <span className="text-[11px] font-normal text-[#6E6E73]">
                      · {cat.subtitle}
                    </span>
                  )}
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-[#6E6E73]">
                    {cat.items.length} menu
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null)
                      setPendingDelete({ kind: 'category', category: cat })
                    }}
                    aria-label={`Hapus kategori ${cat.name}`}
                    className="inline-flex h-7 items-center rounded-full bg-[#FEF0EE] px-2.5 text-[11px] font-medium text-[#B42318] transition-colors hover:bg-[#FDE2DF]"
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
      <section className="rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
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
              className="min-h-[42px] w-full rounded-full bg-[#F5F5F7] px-4 pr-9 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:bg-white focus:ring-[#1D1D1F]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian menu"
                className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-xs font-semibold text-[#6E6E73] hover:bg-black/[0.06]"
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
              className="min-h-[42px] rounded-full bg-[#F5F5F7] px-3.5 text-xs font-semibold text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] focus:bg-white focus:ring-[#1D1D1F]"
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
              className="inline-flex min-h-[42px] items-center rounded-full bg-[#F5F5F7] p-1 ring-1 ring-inset ring-black/[0.08]"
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
                  className={`min-h-[32px] rounded-full px-3 text-xs font-semibold transition-colors ${
                    filterAvailability === opt.id
                      ? 'bg-[#1D1D1F] text-white'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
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
                className="inline-flex min-h-[38px] items-center rounded-full px-3 text-xs font-semibold text-[#6B3E26] hover:bg-[#F4ECE6]"
              >
                Reset filter
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <p role="status" className="text-sm text-[#6E6E73]">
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
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#1D1D1F] px-5 text-sm font-medium text-white hover:bg-black/85"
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
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#F5F5F7] px-5 text-sm font-medium text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] hover:bg-black/[0.06]"
              >
                Reset filter
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-black/[0.08] text-xs font-medium text-[#6E6E73]">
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
              <tbody className="divide-y divide-black/[0.06]">
                {filteredItems.map((item) => {
                  const thumb = resolveAssetUrl(item.image_url)
                  const itemVariants = item.variants ?? []
                  const addonBadge = item.cheese_upgrade_label?.trim() || 'Add-on'
                  const isToggling =
                    toggleMutation.isPending && toggleMutation.variables?.id === item.id
                  return (
                    <tr key={item.id} className="hover:bg-[#FAFAFB]">
                      <td className="py-3 pr-4 font-medium text-[#1D1D1F]">
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={item.name}
                              width={44}
                              height={44}
                              loading="lazy"
                              decoding="async"
                              className="h-11 w-11 shrink-0 rounded-xl bg-[#F5F5F7] object-cover ring-1 ring-black/[0.06]"
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5F5F7] text-[10px] font-medium text-[#6E6E73] ring-1 ring-inset ring-black/[0.06]">
                              Foto
                            </div>
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-medium text-[#1D1D1F]">{item.name}</p>
                              {item.badge && (
                                <span className="rounded-full bg-[#FEF4E6] px-2 py-0.5 text-[10px] font-semibold text-[#8A4B08]">
                                  {item.badge}
                                </span>
                              )}
                              {item.allow_cheese_upgrade && (
                                <span className="rounded-full bg-[#F5F5F7] px-2 py-0.5 text-[10px] font-medium text-[#6B3E26] ring-1 ring-inset ring-black/[0.06]">
                                  +{addonBadge}
                                </span>
                              )}
                            </div>
                            {item.description && (
                              <p className="line-clamp-1 text-xs font-normal text-[#6E6E73]">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-[#6E6E73]">
                        {item.categoryName}
                      </td>
                      <td className="py-3 pr-4 font-medium tabular-nums text-[#1D1D1F]">
                        {itemVariants.length > 0 ? (
                          <div className="space-y-0.5 text-xs">
                            {itemVariants.map((v) => (
                              <div key={v.id} className="tabular-nums">
                                <span className="font-medium text-[#1D1D1F]">
                                  {v.name}:
                                </span>{' '}
                                <span className="font-semibold text-[#6B3E26]">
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
                          className={`inline-flex min-h-[40px] items-center rounded-full px-3.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                            item.is_available
                              ? 'bg-[#EAF7EE] text-[#1B6E3A] hover:bg-[#DCF1E3]'
                              : 'bg-[#FEF0EE] text-[#B42318] hover:bg-[#FDE2DF]'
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
                            className="inline-flex min-h-[40px] items-center rounded-full bg-[#F5F5F7] px-4 text-xs font-medium text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] hover:bg-black/[0.06]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null)
                              setPendingDelete({ kind: 'menu', item })
                            }}
                            className="inline-flex min-h-[40px] items-center rounded-full bg-[#FEF0EE] px-4 text-xs font-medium text-[#B42318] hover:bg-[#FDE2DF]"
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
          className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="menu-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saveMutation.isPending) {
              closeDrawer()
            }
          }}
        >
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-[0_20px_60px_rgba(0,0,0,0.24)]">
            <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4">
              <div>
                <h2
                  id="menu-drawer-title"
                  className="text-lg font-semibold tracking-[-0.015em] text-[#1D1D1F]"
                >
                  {editingItem ? `Edit menu: ${editingItem.name}` : 'Tambah menu baru'}
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  Lengkapi nama, harga, kategori, serta varian atau add-on bila diperlukan.
                </p>
              </div>
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={closeDrawer}
                aria-label="Tutup form menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-sm font-medium text-[#1D1D1F] hover:bg-black/[0.08] disabled:opacity-50"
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
                    className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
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
                    className="min-h-[44px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:bg-white focus:ring-[#1D1D1F]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="menu-price"
                    className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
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
                    className="min-h-[44px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm tabular-nums text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:bg-white focus:ring-[#1D1D1F]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="menu-category"
                    className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
                  >
                    Kategori
                  </label>
                  <select
                    id="menu-category"
                    value={categoryId || String(categories[0]?.id ?? '')}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] focus:bg-white focus:ring-[#1D1D1F]"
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
                    className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
                  >
                    Label promo (opsional)
                  </label>
                  <input
                    id="menu-badge"
                    type="text"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="Mis. Best Seller, Favorit, Baru"
                    className="min-h-[44px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:bg-white focus:ring-[#1D1D1F]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="menu-desc"
                    className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
                  >
                    Deskripsi (opsional)
                  </label>
                  <input
                    id="menu-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Keterangan singkat menu"
                    className="min-h-[44px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:bg-white focus:ring-[#1D1D1F]"
                  />
                </div>

                {/* Variants Editor */}
                <div className="rounded-2xl border border-black/[0.06] bg-[#F5F5F7] p-4 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#1D1D1F]">
                        Varian menu (opsional)
                      </h3>
                      <p className="text-xs text-[#6E6E73]">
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
                      className="inline-flex min-h-[38px] items-center rounded-full bg-white px-3.5 text-xs font-semibold text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] hover:bg-black/[0.03]"
                    >
                      + Tambah varian
                    </button>
                  </div>

                  {variants.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {variants.map((v, idx) => (
                        <div
                          key={idx}
                          className="grid gap-2 rounded-xl bg-white p-2.5 ring-1 ring-inset ring-black/[0.06] sm:grid-cols-[1fr_130px_auto_auto] sm:items-center"
                        >
                          <input
                            type="text"
                            value={v.name}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, name: e.target.value } : row,
                                ),
                              )
                            }
                            placeholder="Nama varian (mis. Regular, Iced)"
                            className="min-h-[40px] rounded-lg bg-[#F5F5F7] px-3 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08]"
                          />
                          <input
                            type="number"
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
                            className="min-h-[40px] rounded-lg bg-[#F5F5F7] px-3 text-sm tabular-nums text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08]"
                          />
                          <label className="inline-flex items-center gap-1.5 px-2 text-xs font-medium text-[#1D1D1F]">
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
                            className="inline-flex min-h-[36px] items-center justify-center rounded-full bg-[#FEF0EE] px-3 text-xs font-medium text-[#B42318] hover:bg-[#FDE2DF]"
                          >
                            Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Add-on / Upgrade Options */}
                <div className="rounded-2xl border border-black/[0.06] bg-[#F5F5F7] p-4 sm:col-span-2">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#1D1D1F]">
                    <input
                      type="checkbox"
                      checked={allowCheeseUpgrade}
                      onChange={(e) => setAllowCheeseUpgrade(e.target.checked)}
                      className="h-4 w-4 accent-[#1D1D1F]"
                    />
                    Aktifkan opsi tambahan (add-on)
                  </label>

                  {allowCheeseUpgrade && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#6E6E73]">
                          Nama opsi tambahan
                        </label>
                        <input
                          type="text"
                          value={cheeseUpgradeLabel}
                          onChange={(e) => setCheeseUpgradeLabel(e.target.value)}
                          placeholder="Mis. Extra Shot / Extra Topping"
                          className="min-h-[40px] w-full rounded-xl bg-white px-3 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#6E6E73]">
                          Biaya tambahan (Rp)
                        </label>
                        <input
                          type="number"
                          min={500}
                          step={500}
                          value={cheeseUpgradePrice}
                          onChange={(e) => setCheeseUpgradePrice(e.target.value)}
                          className="min-h-[40px] w-full rounded-xl bg-white px-3 text-sm tabular-nums text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08]"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs font-medium text-[#1D1D1F]">
                        <input
                          type="checkbox"
                          checked={cheeseUpgradePerPcs}
                          onChange={(e) => setCheeseUpgradePerPcs(e.target.checked)}
                          className="h-4 w-4 accent-[#1D1D1F]"
                        />
                        Hitung per pcs / satuan
                      </label>
                      {cheeseUpgradePerPcs && (
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#6E6E73]">
                            Maks. pcs tambahan
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={cheeseUpgradeMaxPcs}
                            onChange={(e) => setCheeseUpgradeMaxPcs(e.target.value)}
                            className="min-h-[40px] w-full rounded-xl bg-white px-3 text-sm tabular-nums text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08]"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="menu-image-url"
                    className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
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
                        className="h-16 w-16 shrink-0 rounded-xl bg-[#F5F5F7] object-cover ring-1 ring-black/[0.08]"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#F5F5F7] text-[11px] font-medium text-[#6E6E73] ring-1 ring-inset ring-black/[0.06]">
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
                          className="block max-w-xs text-xs text-[#6E6E73] file:mr-3 file:min-h-[38px] file:cursor-pointer file:rounded-full file:border-0 file:bg-[#1D1D1F] file:px-4 file:text-xs file:font-medium file:text-white hover:file:bg-black/85"
                        />
                        {uploadMutation.isPending && (
                          <span className="text-xs font-medium text-[#6E6E73]">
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
                            className="inline-flex min-h-[36px] items-center rounded-full bg-[#FEF0EE] px-3 text-xs font-medium text-[#B42318] hover:bg-[#FDE2DF]"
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
                        className="min-h-[42px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:bg-white focus:ring-[#1D1D1F]"
                      />
                      {uploadMutation.isError && (
                        <p role="alert" className="text-xs font-medium text-[#B42318]">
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
                    className="rounded-xl border border-[#B42318]/20 bg-[#FEF0EE] px-3.5 py-2.5 text-sm font-medium text-[#B42318] sm:col-span-2"
                  >
                    {saveMutation.error instanceof Error
                      ? saveMutation.error.message
                      : 'Gagal menyimpan menu.'}
                  </div>
                )}
              </div>
            </form>

            <div className="flex items-center justify-end gap-2 border-t border-black/[0.06] bg-white px-6 py-4">
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={closeDrawer}
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#F5F5F7] px-5 text-sm font-medium text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] hover:bg-black/[0.06] disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                form="admin-menu-form"
                disabled={saveMutation.isPending || uploadMutation.isPending}
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#1D1D1F] px-6 text-sm font-medium text-white transition-transform hover:bg-black/85 active:scale-[0.98] disabled:bg-black/15 disabled:text-[#6E6E73]"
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
