import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QRCodeCanvas } from 'qrcode.react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { EmptyState, ErrorState } from '../../components/StateFeedback'
import {
  ApiError,
  createAdminTable,
  deleteAdminTable,
  getAdminTables,
} from '../../lib/api'
import { buildTenantPath, getActiveTenantSlug } from '../../lib/tenant'
import type { TableInfo } from '../../lib/types'

export function AdminTablesPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const tenantSlug = getActiveTenantSlug()
  const [tableNumber, setTableNumber] = useState('')
  const [pendingDeleteTable, setPendingDeleteTable] = useState<TableInfo | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [copiedTableId, setCopiedTableId] = useState<number | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const {
    data: tables = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-tables', tenantSlug],
    queryFn: getAdminTables,
    retry: (failureCount, err) => {
      if (err instanceof ApiError && err.status === 403) return false
      return failureCount < 1
    },
  })

  const createMutation = useMutation({
    mutationFn: (number: string) => createAdminTable({ number }),
    onSuccess: (created) => {
      setTableNumber('')
      setSuccessMsg(`Meja ${created?.number || ''} dibuat.`)
      void queryClient.invalidateQueries({ queryKey: ['admin-tables', tenantSlug] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAdminTable(id),
    onSuccess: () => {
      setPendingDeleteTable(null)
      setDeleteError(null)
      void queryClient.invalidateQueries({ queryKey: ['admin-tables', tenantSlug] })
    },
    onError: (err) => {
      setDeleteError(
        err instanceof Error ? err.message : 'Gagal menghapus meja.',
      )
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!tableNumber.trim()) return
    createMutation.mutate(tableNumber.trim())
  }

  const handleDownloadQr = (tableId: number, number: string) => {
    const canvas = document.getElementById(
      `table-qr-${tableId}`,
    ) as HTMLCanvasElement | null
    if (!canvas) return
    const dataUrl = canvas.toDataURL('image/png')
    const link = document.createElement('a')
    link.href = dataUrl
    link.download = `qr-${tenantSlug}-meja-${number}.png`
    link.click()
  }

  const handleCopyTableUrl = async (tableId: number, url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedTableId(tableId)
      window.setTimeout(() => {
        setCopiedTableId((prev) => (prev === tableId ? null : prev))
      }, 2000)
    } catch {
      // Fallback for non-HTTPS local preview
      const ta = document.createElement('textarea')
      ta.value = url
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
      setCopiedTableId(tableId)
      window.setTimeout(() => {
        setCopiedTableId((prev) => (prev === tableId ? null : prev))
      }, 2000)
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#1D1D1F]">
        Kelola meja & QR
      </h1>

      <section className="rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
          Tambah meja baru
        </h2>
        <form onSubmit={handleSubmit} className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <label
              htmlFor="table-number"
              className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
            >
              Nomor / nama meja
            </label>
            <input
              id="table-number"
              type="text"
              required
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="Contoh: 01 atau A1"
              className="min-h-[44px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:bg-white focus:ring-[#1D1D1F]"
            />
          </div>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#1D1D1F] px-5 text-sm font-medium text-white transition-transform hover:bg-black/85 active:scale-[0.98] disabled:bg-black/15 disabled:text-[#6E6E73]"
          >
            {createMutation.isPending ? 'Membuat...' : 'Buat meja & QR'}
          </button>
        </form>
        {createMutation.isError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-[#B42318]/20 bg-[#FEF0EE] px-3.5 py-2.5 text-sm font-medium text-[#B42318]"
          >
            {createMutation.error instanceof Error
              ? createMutation.error.message
              : 'Gagal membuat meja.'}
          </div>
        )}
        {successMsg && (
          <div
            role="status"
            className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#1B6E3A]/20 bg-[#EAF7EE] px-3.5 py-2.5 text-sm font-medium text-[#1B6E3A]"
          >
            <span>{successMsg}</span>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              className="shrink-0 text-xs font-semibold underline"
            >
              Tutup
            </button>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
          Daftar meja
        </h2>

        {isLoading ? (
          <p role="status" className="text-sm text-[#6E6E73]">
            Memuat daftar meja...
          </p>
        ) : isError ? (
          <ErrorState
            title={
              error instanceof ApiError && error.status === 403
                ? 'Akses khusus Owner / Admin'
                : 'Gagal memuat daftar meja'
            }
            message={
              error instanceof ApiError && error.status === 403
                ? 'Akun Anda tidak memiliki izin untuk mengakses Meja & QR.'
                : error instanceof Error
                  ? error.message
                  : 'Koneksi gagal.'
            }
            actionLabel={
              error instanceof ApiError && error.status === 403
                ? 'Kembali ke Pesanan'
                : 'Coba lagi'
            }
            onAction={() => {
              if (error instanceof ApiError && error.status === 403) {
                navigate(buildTenantPath('/admin/orders'), { replace: true })
              } else {
                void refetch()
              }
            }}
          />
        ) : tables.length === 0 ? (
          <EmptyState
            title="Belum ada meja terdaftar"
            description="Buat meja baru di atas untuk menghasilkan kode QR pemesanan."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tables.map((table) => {
              const localTablePath = buildTenantPath(`/t/${table.token}`)
              const tableUrl = table.qr_url || `${window.location.origin}${localTablePath}`
              return (
                <article
                  key={table.id}
                  className="flex flex-col items-center rounded-[24px] border border-black/[0.06] bg-white p-5 text-center shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
                >
                  <h3 className="text-lg font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                    Meja {table.number}
                  </h3>
                  <span
                    className={`mt-1.5 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      table.is_active
                        ? 'bg-[#EAF7EE] text-[#1B6E3A]'
                        : 'bg-[#FEF0EE] text-[#B42318]'
                    }`}
                  >
                    Status: {table.is_active ? 'Aktif' : 'Nonaktif'}
                  </span>

                  <div className="my-4 rounded-2xl border border-black/[0.06] bg-white p-3">
                    <QRCodeCanvas
                      id={`table-qr-${table.id}`}
                      value={tableUrl}
                      size={180}
                      level="M"
                      includeMargin
                    />
                  </div>

                  <p
                    title={tableUrl}
                    className="w-full truncate rounded-xl bg-[#F5F5F7] px-3 py-1.5 font-mono text-xs text-[#6E6E73]"
                  >
                    {localTablePath}
                  </p>

                  <div className="mt-4 flex w-full flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadQr(table.id, table.number)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#1D1D1F] px-4 text-sm font-medium text-white transition-transform hover:bg-black/85 active:scale-[0.985]"
                    >
                      Unduh QR (PNG)
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopyTableUrl(table.id, tableUrl)
                        }}
                        className={`inline-flex min-h-[40px] items-center justify-center rounded-full px-3 text-xs font-semibold transition-colors ${
                          copiedTableId === table.id
                            ? 'bg-[#EAF7EE] text-[#1B6E3A]'
                            : 'bg-[#F5F5F7] text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] hover:bg-black/[0.06]'
                        }`}
                      >
                        {copiedTableId === table.id ? '✓ Tersalin' : 'Salin link'}
                      </button>
                      <a
                        href={localTablePath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-white px-3 text-xs font-semibold text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] hover:bg-black/[0.03]"
                      >
                        Buka menu
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null)
                        setPendingDeleteTable(table)
                      }}
                      className="inline-flex min-h-[40px] w-full items-center justify-center rounded-full bg-[#FEF0EE] px-4 text-xs font-semibold text-[#B42318] transition-colors hover:bg-[#FDE2DF]"
                    >
                      Hapus meja
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={pendingDeleteTable !== null}
        title={
          pendingDeleteTable
            ? `Hapus Meja ${pendingDeleteTable.number}?`
            : ''
        }
        description="Meja dan QR ini dihapus permanen. Meja dengan riwayat pesanan tidak bisa dihapus."
        confirmLabel="Hapus meja"
        isPending={deleteMutation.isPending}
        errorMessage={deleteError}
        onConfirm={() => {
          if (!pendingDeleteTable) return
          setDeleteError(null)
          deleteMutation.mutate(pendingDeleteTable.id)
        }}
        onCancel={() => {
          setPendingDeleteTable(null)
          setDeleteError(null)
        }}
      />
    </div>
  )
}
