import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Outlet, useOutletContext, useParams } from 'react-router-dom'
import { ApiError, getTableByToken } from '../lib/api'
import { getCustomerSession, setCustomerSession } from '../lib/storage'
import { getActiveTenantSlug, isQonitaTenant } from '../lib/tenant'
import type { TableInfo } from '../lib/types'
import { ErrorState, MenuSkeleton } from './StateFeedback'

export interface TableGateContext {
  table: TableInfo
  token: string
  sessionToken: string
  tenantSlug: string
}

export function useTableGate(): TableGateContext {
  return useOutletContext<TableGateContext>()
}

// Hanya terima token acak dari QR agar pengunjung tidak bisa menebak URL meja (seperti meja-01).
const TABLE_TOKEN_RE = /^[A-Za-z0-9_-]{8,64}$/

export function TableGate() {
  const { token: paramToken } = useParams<{
    token?: string
  }>()
  const identifier = (paramToken ?? '').trim()
  const tenantSlug = getActiveTenantSlug()
  const isQonita = isQonitaTenant(tenantSlug)
  const isTokenFormatValid = TABLE_TOKEN_RE.test(identifier)

  const { data: table, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['public-table', tenantSlug, identifier],
    queryFn: () => getTableByToken(identifier),
    enabled: isTokenFormatValid,
    retry: false,
  })

  useEffect(() => {
    if (!table?.session_token) return
    if (table.token) {
      setCustomerSession(table.token, table.session_token, table.session_expires_at, tenantSlug)
    }
    if (table.slug) {
      setCustomerSession(table.slug, table.session_token, table.session_expires_at, tenantSlug)
    }
  }, [table, tenantSlug])

  if (!isTokenFormatValid) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
        <ErrorState
          title="QR meja tidak valid"
          message="Pindai ulang kode QR yang tersedia di meja Anda untuk membuka menu."
        />
      </main>
    )
  }

  if (isLoading) {
    return (
      <main className="mx-auto min-h-screen max-w-lg bg-[var(--bg-canvas)] px-4 py-6">
        <div className="mb-5 flex items-center gap-3">
          {isQonita && (
            <div className="h-11 w-11 animate-pulse rounded-full bg-[var(--bg-subtle)]" />
          )}
          <div className="space-y-2">
            <div className="h-3.5 w-28 animate-pulse rounded bg-[var(--bg-subtle)]" />
            <div className="h-6 w-36 animate-pulse rounded-md bg-[var(--bg-subtle-hover)]" />
          </div>
        </div>
        <MenuSkeleton />
      </main>
    )
  }

  if (isError || !table || !table.is_active) {
    const isTenantError =
      error instanceof ApiError && (error.status === 403 || error.status === 404)
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
        <ErrorState
          title={
            isTenantError && error.message.toLowerCase().includes('tenant')
              ? 'Restoran tidak tersedia'
              : 'Meja belum aktif'
          }
          message={
            error instanceof Error
              ? error.message
              : 'Token meja tidak valid atau sedang nonaktif. Pindai ulang QR di meja Anda atau hubungi kasir.'
          }
          actionLabel="Coba lagi"
          onAction={() => {
            void refetch()
          }}
        />
      </main>
    )
  }

  const effectiveToken = table.token || identifier
  const sessionToken =
    table.session_token || getCustomerSession(effectiveToken, tenantSlug)?.token || ''

  return (
    <Outlet
      context={
        {
          table,
          token: effectiveToken,
          sessionToken,
          tenantSlug,
        } satisfies TableGateContext
      }
    />
  )
}
