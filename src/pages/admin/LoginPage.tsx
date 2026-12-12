import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { loginAdmin } from '../../lib/api'
import { useAuth } from '../../lib/authContext'

const DEMO_ACCOUNTS = [
  { username: 'owner', label: 'Owner', desc: 'Akses penuh menu, meja, rekap, dan staf' },
  { username: 'kasir', label: 'Kasir', desc: 'Papan pesanan, riwayat, dan rekap harian' },
  { username: 'dapur', label: 'Dapur', desc: 'Fokus antrean pesanan masuk' },
]

export function LoginPage() {
  const { isAuthenticated, login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('owner')
  const [password, setPassword] = useState('demo123')

  const loginMutation = useMutation({
    mutationFn: (creds: { username: string; password: string }) => loginAdmin(creds),
    onSuccess: (res, vars) => {
      login(res.token, {
        username: res.username ?? res.name ?? vars.username.trim(),
        role: res.role,
        tenant_id: res.tenant_id,
        tenant_slug: res.tenant_slug ?? 'kopiteduh',
      })
      navigate('/admin/orders', { replace: true })
    },
  })

  if (isAuthenticated) {
    return <Navigate to="/admin/orders" replace />
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) return
    loginMutation.mutate({ username, password })
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F8F5] p-4 text-[#18221D]">
      <section className="w-full max-w-md rounded-[28px] border border-[#18221D]/10 bg-white p-7">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1E4D3B] font-display text-lg font-extrabold text-white">
            KT
          </span>
          <p className="mt-3 text-xs font-semibold text-[#1E4D3B]">Kopi Teduh</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.025em] text-[#18221D]">
            Dashboard staf demo
          </h1>
          <p className="mt-1 text-xs text-[#526058]">
            Pilih peran untuk masuk instan tanpa kata sandi, atau gunakan formulir di bawah.
          </p>
        </div>

        <div className="mb-6 grid grid-cols-3 gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.username}
              type="button"
              disabled={loginMutation.isPending}
              onClick={() => loginMutation.mutate({ username: acc.username, password: 'demo123' })}
              title={acc.desc}
              className="flex min-h-[52px] flex-col items-center justify-center rounded-2xl border border-[#18221D]/10 bg-[#F7F8F5] px-2 py-2 text-center transition-colors hover:border-[#1E4D3B] hover:bg-[#1E4D3B] hover:text-white disabled:opacity-50"
            >
              <span className="text-xs font-bold">{acc.label}</span>
              <span className="text-[11px] opacity-75">@{acc.username}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 border-t border-[#18221D]/8 pt-5">
          <div>
            <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-[#18221D]">
              Username
            </label>
            <input
              id="username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="min-h-[44px] w-full rounded-xl bg-[#F7F8F5] px-3.5 text-sm text-[#18221D] ring-1 ring-inset ring-[#18221D]/10 focus:bg-white focus:ring-[#1E4D3B]"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-[#18221D]">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-h-[44px] w-full rounded-xl bg-[#F7F8F5] px-3.5 text-sm text-[#18221D] ring-1 ring-inset ring-[#18221D]/10 focus:bg-white focus:ring-[#1E4D3B]"
            />
          </div>

          {loginMutation.isError && (
            <div
              role="alert"
              className="rounded-xl border border-[#B42318]/20 bg-[#FEF0EE] px-3.5 py-3 text-sm font-medium text-[#B42318]"
            >
              {loginMutation.error instanceof Error
                ? loginMutation.error.message
                : 'Login gagal. Gunakan username owner, kasir, atau dapur.'}
            </div>
          )}

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#1E4D3B] px-5 text-sm font-semibold text-white transition-transform hover:bg-[#15392B] active:scale-[0.985] disabled:opacity-50"
          >
            {loginMutation.isPending ? 'Memproses...' : 'Masuk ke dashboard'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <Link to="/" className="text-xs font-semibold text-[#1E4D3B] hover:underline">
            Kembali ke halaman pelanggan
          </Link>
        </div>
      </section>
    </main>
  )
}
