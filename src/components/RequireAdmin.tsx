import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/authContext'
import { buildTenantPath } from '../lib/tenant'

export function RequireAdmin() {
  const { user } = useAuth()

  if (user?.role && user.role !== 'admin' && user.role !== 'owner') {
    return (
      <section className="mx-auto max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
        <span className="inline-flex rounded-full bg-[var(--status-danger-bg)] px-3 py-1 text-xs font-semibold text-[var(--status-danger-ink)]">
          Akses Ditolak (403)
        </span>
        <h1 className="mt-3 text-xl font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
          Halaman khusus Owner / Admin
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
          Akun <strong className="font-semibold text-[var(--ink-primary)]">{user.username}</strong>{' '}
          tidak memiliki izin untuk membuka halaman ini. Fitur Meja &amp; QR,
          Kelola Menu, dan Manajemen Akun hanya dapat diakses oleh Owner atau Admin.
        </p>
        <div className="mt-6">
          <Link
            to={buildTenantPath('/admin/orders')}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.985]"
          >
            Kembali ke Pesanan
          </Link>
        </div>
      </section>
    )
  }

  return <Outlet />
}
