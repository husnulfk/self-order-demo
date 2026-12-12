import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { loginAdmin } from '../../lib/api'
import { useAuth } from '../../lib/authContext'
import { buildTenantPath, getActiveTenantSlug, isQonitaTenant } from '../../lib/tenant'

export function LoginPage() {
  const { isAuthenticated, login } = useAuth()
  const navigate = useNavigate()
  const tenantSlug = getActiveTenantSlug()
  const isQonita = isQonitaTenant(tenantSlug)
  const [username, setUsername] = useState('owner')
  const [password, setPassword] = useState('demo123')

  const loginMutation = useMutation({
    mutationFn: (creds: { username: string; password: string }) => loginAdmin(creds),
    onSuccess: (res, vars) => {
      login(res.token, {
        username: res.username ?? res.name ?? vars.username.trim(),
        role: res.role,
        tenant_id: res.tenant_id,
        tenant_slug: res.tenant_slug ?? tenantSlug,
      })
      navigate(buildTenantPath('/admin/orders'), { replace: true })
    },
  })

  if (isAuthenticated) {
    return <Navigate to={buildTenantPath('/admin/orders')} replace />
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) return
    loginMutation.mutate({ username, password })
  }

  return (
    <main
      className={`flex min-h-screen items-center justify-center p-4 ${
        isQonita ? 'bg-[#8B1A14]' : 'bg-[var(--bg-canvas)]'
      }`}
    >
      <section className="w-full max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7">
        <div className="mb-6 text-center">
          {isQonita ? (
            <>
              <img
                src="/qonita-logo.webp"
                alt="Logo Qonita Dimsum"
                width={80}
                height={80}
                fetchPriority="high"
                decoding="async"
                className="mx-auto mb-3 h-20 w-20 rounded-full object-contain ring-2 ring-[#F8C957]"
              />
              <p className="text-xs font-bold text-[var(--brand-accent-ink)]">
                Qonita Dimsum
              </p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-[-0.025em] text-[var(--ink-primary)]">
                Masuk staf
              </h1>
            </>
          ) : (
            <>
              <span className="inline-flex rounded-full bg-[var(--brand-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--brand-accent-ink)]">
                Kopi Teduh
              </span>
              <h1 className="mt-2.5 text-2xl font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
                Masuk staf
              </h1>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                Pilih akun demo atau isi username dan kata sandi.
              </p>
            </>
          )}
        </div>

        <div className="mb-5 grid grid-cols-3 gap-2">
          {[
            { username: 'owner', label: 'Owner' },
            { username: 'kasir', label: 'Kasir' },
            { username: 'dapur', label: 'Dapur' },
          ].map((acc) => (
            <button
              key={acc.username}
              type="button"
              disabled={loginMutation.isPending}
              onClick={() => loginMutation.mutate({ username: acc.username, password: 'demo123' })}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--brand-primary)] hover:text-[var(--brand-on-primary)] disabled:opacity-50"
            >
              {acc.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="username"
              className="mb-1.5 block text-sm font-semibold text-[var(--ink-primary)]"
            >
              Username
            </label>
            <input
              id="username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-semibold text-[var(--ink-primary)]"
            >
              Kata sandi
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-h-[44px] w-full rounded-xl bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] focus:bg-[var(--bg-surface)] focus:ring-[var(--focus-ring)]"
            />
          </div>

          {loginMutation.isError && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] px-3.5 py-3 text-sm font-medium text-[var(--status-danger-ink)]"
            >
              {loginMutation.error instanceof Error
                ? loginMutation.error.message
                : 'Login gagal. Periksa username dan kata sandi Anda.'}
            </div>
          )}

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.985] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-secondary)]"
          >
            {loginMutation.isPending ? 'Memproses...' : 'Masuk'}
          </button>
        </form>

        <div className="mt-5 border-t border-[var(--border-subtle)] pt-4 text-center">
          <Link
            to="/"
            className="text-xs font-semibold text-[var(--brand-accent-ink)] hover:underline"
          >
            Kembali ke beranda
          </Link>
        </div>
      </section>
    </main>
  )
}
