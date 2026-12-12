import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/authContext'
import { buildTenantPath } from '../lib/tenant'

export function RequireAdmin() {
  const { user } = useAuth()

  if (user?.role && user.role !== 'admin' && user.role !== 'owner') {
    return (
      <section className="mx-auto max-w-lg rounded-[24px] border border-black/[0.06] bg-white p-6 text-center shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <span className="inline-flex rounded-full bg-[#FEF0EE] px-3 py-1 text-xs font-semibold text-[#B42318]">
          Akses Ditolak (403)
        </span>
        <h1 className="mt-3 text-xl font-semibold tracking-[-0.02em] text-[#1D1D1F]">
          Halaman khusus Owner / Admin
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#6E6E73]">
          Akun <strong className="font-semibold text-[#1D1D1F]">{user.username}</strong>{' '}
          tidak memiliki izin untuk membuka halaman ini. Fitur Meja &amp; QR,
          Kelola Menu, dan Manajemen Akun hanya dapat diakses oleh Owner atau Admin.
        </p>
        <div className="mt-6">
          <Link
            to={buildTenantPath('/admin/orders')}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#1D1D1F] px-5 text-sm font-medium text-white transition-transform hover:bg-black/85 active:scale-[0.985]"
          >
            Kembali ke Pesanan
          </Link>
        </div>
      </section>
    )
  }

  return <Outlet />
}
