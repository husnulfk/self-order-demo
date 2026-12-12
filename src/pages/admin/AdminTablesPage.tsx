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
      <h1 className="text-2xl font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
        Kelola meja &amp; QR
      </h1>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
          Tambah meja baru
        </h2>
        <form onSubmit={handleSubmit} className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <label
              htmlFor="table-number"
              className="mb-1.5 block text-sm font-semibold text-[var(--ink-primary)]"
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
              className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] placeholder:text-[var(--ink-secondary)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
            />
          </div>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.98] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-secondary)]"
          >
            {createMutation.isPending ? 'Membuat...' : 'Buat meja & QR'}
          </button>
        </form>
        {createMutation.isError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-danger-ink)]"
          >
            {createMutation.error instanceof Error
              ? createMutation.error.message
              : 'Gagal membuat meja.'}
          </div>
        )}
        {successMsg && (
          <div
            role="status"
            className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[var(--status-success-ink)]/25 bg-[var(--status-success-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-success-ink)]"
          >
            <span>{successMsg}</span>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              className="min-h-[44px] shrink-0 px-2 text-xs font-semibold underline"
            >
              Tutup
            </button>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
          Daftar meja
        </h2>

        {isLoading ? (
          <p role="status" className="text-sm text-[var(--ink-secondary)]">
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
                  className="flex flex-col items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-center"
                >
                  <h3 className="text-lg font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
                    Meja {table.number}
                  </h3>
                  <span
                    className={`mt-1.5 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      table.is_active
                        ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
                        : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]'
                    }`}
                  >
                    Status: {table.is_active ? 'Aktif' : 'Nonaktif'}
                  </span>

                  <div className="my-4 rounded-xl border border-[var(--border-subtle)] bg-white p-3">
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
                    className="w-full truncate rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5 font-mono text-xs text-[var(--ink-secondary)]"
                  >
                    {localTablePath}
                  </p>

                  <div className="mt-4 flex w-full flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadQr(table.id, table.number)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-semibold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.985]"
                    >
                      Unduh QR (PNG)
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopyTableUrl(table.id, tableUrl)
                        }}
                        className={`inline-flex min-h-[44px] items-center justify-center rounded-xl px-3 text-xs font-semibold transition-colors ${
                          copiedTableId === table.id
                            ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle-hover)]'
                        }`}
                      >
                        {copiedTableId === table.id ? '✓ Tersalin' : 'Salin link'}
                      </button>
                      <a
                        href={localTablePath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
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
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--status-danger-bg)] px-4 text-xs font-semibold text-[var(--status-danger-ink)] transition-colors hover:bg-[#FDE2DF]"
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
