import type { ReactNode } from 'react'
import { isQonitaTenant } from '../lib/tenant'

interface ErrorStateProps {
  title?: string
  message: string
  actionLabel?: string
  onAction?: () => void
}

export function ErrorState({
  title,
  message,
  actionLabel,
  onAction,
}: ErrorStateProps) {
  const resolvedTitle = title ?? 'Terjadi kendala'

  return (
    <div
      role="alert"
      className="mx-auto flex w-full max-w-md flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-7 text-center"
    >
      <div
        aria-hidden="true"
        className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--status-danger-bg)] text-base font-bold text-[var(--status-danger-ink)]"
      >
        !
      </div>
      <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
        {resolvedTitle}
      </h2>
      <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-[var(--ink-secondary)]">
        {message}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--brand-primary)] px-6 text-sm font-semibold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.98]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}

interface EmptyStateProps {
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 text-center">
      <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
        {title}
      </h3>
      {description && (
        <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-[var(--ink-secondary)]">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function MenuSkeleton() {
  const isQonita = isQonitaTenant()
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={isQonita ? 'Memuat daftar menu Qonita Dimsum' : 'Memuat daftar menu'}
      className="grid grid-cols-2 gap-x-3.5 gap-y-5 sm:gap-x-4 sm:gap-y-6"
    >
      {[1, 2, 3, 4].map((item) => (
        <div
          key={item}
          className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          <div className="aspect-square w-full animate-pulse bg-[var(--bg-subtle)]" />
          <div className="space-y-2 p-3">
            <div className="h-4 w-4/5 animate-pulse rounded-md bg-[var(--bg-subtle)]" />
            <div className="h-4 w-2/5 animate-pulse rounded-md bg-[var(--bg-subtle-hover)]" />
            <div className="mt-2 h-11 w-full animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
          </div>
        </div>
      ))}
      <span className="sr-only">
        {isQonita ? 'Memuat daftar menu Qonita Dimsum...' : 'Memuat daftar menu...'}
      </span>
    </div>
  )
}
