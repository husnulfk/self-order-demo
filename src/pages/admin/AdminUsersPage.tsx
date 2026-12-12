import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { EmptyState, ErrorState } from '../../components/StateFeedback'
import {
  ApiError,
  createAdminUser,
  deleteAdminUser,
  getAdminUsers,
} from '../../lib/api'
import { useAuth } from '../../lib/authContext'
import { formatDateTime } from '../../lib/format'
import type { AdminUser, StaffRole } from '../../lib/types'

const ROLE_DESCRIPTIONS: Record<StaffRole, string> = {
  cashier: 'Kelola pesanan, riwayat, dan rekap harian.',
  kitchen: 'Proses pesanan masuk hingga siap disajikan.',
  admin: 'Kelola pesanan, laporan, menu, meja, dan akun staf.',
  owner: 'Akses penuh ke semua menu dan pengaturan outlet.',
}

function roleLabel(role: string): string {
  switch (role) {
    case 'owner':
      return 'Owner'
    case 'admin':
      return 'Admin'
    case 'kitchen':
      return 'Dapur'
    default:
      return 'Kasir'
  }
}

function roleBadgeClass(role: string): string {
  switch (role) {
    case 'owner':
    case 'admin':
      return 'bg-[#F4ECE6] text-[#6B3E26]'
    case 'kitchen':
      return 'bg-[#FEF4E6] text-[#8A4B08]'
    default:
      return 'bg-[#EAF7EE] text-[#1B6E3A]'
  }
}

export function AdminUsersPage() {
  const qc = useQueryClient()
  const { user: currentUser } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<StaffRole>('cashier')
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [pendingDeleteUser, setPendingDeleteUser] = useState<AdminUser | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const {
    data: users = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-users'],
    queryFn: getAdminUsers,
    retry: (failureCount, err) => {
      if (err instanceof ApiError && err.status === 403) return false
      return failureCount < 1
    },
  })

  const createMutation = useMutation({
    mutationFn: () =>
      createAdminUser({
        username: username.trim(),
        password,
        role,
      }),
    onSuccess: (created) => {
      setUsername('')
      setPassword('')
      setRole('cashier')
      setSuccessMsg(
        `Akun ${created.username} (${roleLabel(created.role)}) berhasil dibuat.`,
      )
      void qc.invalidateQueries({ queryKey: ['admin-users'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAdminUser(id),
    onSuccess: () => {
      const deletedName = pendingDeleteUser?.username
      setPendingDeleteUser(null)
      setDeleteError(null)
      setSuccessMsg(deletedName ? `Akun "${deletedName}" berhasil dihapus.` : null)
      void qc.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (err) => {
      setDeleteError(
        err instanceof Error ? err.message : 'Gagal menghapus akun.',
      )
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) return
    setSuccessMsg(null)
    createMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#1D1D1F]">
          Kelola akun staf &amp; pemilik
        </h1>
        <p className="mt-0.5 text-sm text-[#6E6E73]">
          Tambah dan atur akun staf outlet ini.
        </p>
      </div>

      <section className="rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
          Tambah akun baru
        </h2>

        <form onSubmit={handleSubmit} className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="new-username"
              className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
            >
              Username
            </label>
            <input
              id="new-username"
              type="text"
              required
              minLength={3}
              maxLength={50}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: kasir1"
              className="min-h-[44px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:bg-white focus:ring-[#1D1D1F]"
            />
          </div>

          <div>
            <label
              htmlFor="new-password"
              className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
            >
              Password
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="min-h-[44px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] placeholder:text-[#6E6E73]/80 focus:bg-white focus:ring-[#1D1D1F]"
            />
          </div>

          <div>
            <label
              htmlFor="new-role"
              className="mb-1.5 block text-sm font-medium text-[#1D1D1F]"
            >
              Role
            </label>
            <select
              id="new-role"
              value={role}
              onChange={(e) => {
                const v = e.target.value
                if (v === 'owner' || v === 'admin' || v === 'kitchen' || v === 'cashier') {
                  setRole(v)
                }
              }}
              className="min-h-[44px] w-full rounded-xl bg-[#F5F5F7] px-3.5 text-sm text-[#1D1D1F] ring-1 ring-inset ring-black/[0.08] focus:bg-white focus:ring-[#1D1D1F]"
            >
              <option value="cashier">Kasir</option>
              <option value="kitchen">Dapur</option>
              <option value="admin">Admin</option>
              <option value="owner">Owner</option>
            </select>
            <p className="mt-1.5 text-xs text-[#6E6E73]">
              {ROLE_DESCRIPTIONS[role]}
            </p>
          </div>

          {createMutation.isError && (
            <div
              role="alert"
              className="rounded-xl border border-[#B42318]/20 bg-[#FEF0EE] px-3.5 py-2.5 text-sm font-medium text-[#B42318] sm:col-span-3"
            >
              {createMutation.error instanceof Error
                ? createMutation.error.message
                : 'Gagal membuat akun baru.'}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="rounded-xl border border-[#1B6E3A]/20 bg-[#EAF7EE] px-3.5 py-2.5 text-sm font-medium text-[#1B6E3A] sm:col-span-3"
            >
              {successMsg}
            </div>
          )}

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#1D1D1F] px-5 text-sm font-medium text-white transition-transform hover:bg-black/85 active:scale-[0.98] disabled:bg-black/15 disabled:text-[#6E6E73]"
            >
              {createMutation.isPending ? 'Menyimpan...' : 'Buat akun'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <h2 className="mb-4 text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
          Daftar akun
        </h2>

        {deleteMutation.isError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-[#B42318]/20 bg-[#FEF0EE] px-3.5 py-2.5 text-sm font-medium text-[#B42318]"
          >
            {deleteMutation.error instanceof Error
              ? deleteMutation.error.message
              : 'Gagal menghapus akun.'}
          </div>
        )}

        {isLoading ? (
          <p role="status" className="text-sm text-[#6E6E73]">
            Memuat daftar akun...
          </p>
        ) : isError ? (
          <ErrorState
            message={error instanceof Error ? error.message : 'Gagal memuat akun.'}
            actionLabel="Coba lagi"
            onAction={() => {
              void refetch()
            }}
          />
        ) : users.length === 0 ? (
          <EmptyState title="Belum ada akun" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-black/[0.08] text-xs font-medium text-[#6E6E73]">
                  <th scope="col" className="py-3 pr-4">
                    Username
                  </th>
                  <th scope="col" className="py-3 pr-4">
                    Role
                  </th>
                  <th scope="col" className="py-3 pr-4">
                    Dibuat pada
                  </th>
                  <th scope="col" className="py-3 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {users.map((item) => {
                  const isSelf = currentUser?.username === item.username
                  return (
                    <tr key={item.id}>
                      <td className="py-3 pr-4 font-medium text-[#1D1D1F]">
                        {item.username}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${roleBadgeClass(item.role)}`}
                        >
                          {roleLabel(item.role)}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#6E6E73]">
                        {formatDateTime(item.created_at)}
                      </td>
                      <td className="py-3 text-right">
                        {isSelf ? (
                          <span className="inline-flex min-h-[44px] items-center px-3 text-xs font-medium text-[#6E6E73]">
                            Akun aktif
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={deleteMutation.isPending}
                            onClick={() => {
                              setDeleteError(null)
                              setPendingDeleteUser(item)
                            }}
                            className="inline-flex min-h-[44px] items-center rounded-full bg-[#FEF0EE] px-4 text-xs font-medium text-[#B42318] hover:bg-[#FDE2DF] disabled:opacity-50"
                          >
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={pendingDeleteUser !== null}
        title={
          pendingDeleteUser
            ? `Hapus akun "${pendingDeleteUser.username}"?`
            : ''
        }
        description={
          pendingDeleteUser
            ? `Akun ${roleLabel(pendingDeleteUser.role)} ini akan langsung kehilangan akses ke dashboard staf.`
            : ''
        }
        confirmLabel="Hapus akun"
        isPending={deleteMutation.isPending}
        errorMessage={deleteError}
        onConfirm={() => {
          if (!pendingDeleteUser) return
          setDeleteError(null)
          deleteMutation.mutate(pendingDeleteUser.id)
        }}
        onCancel={() => {
          setPendingDeleteUser(null)
          setDeleteError(null)
        }}
      />
    </div>
  )
}
