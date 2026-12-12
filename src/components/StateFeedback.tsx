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
  const isQonita = isQonitaTenant()
  const resolvedTitle = title ?? (isQonita ? 'Ada Kendala' : 'Terjadi kesalahan')

  return (
    <div
      role="alert"
      className={
        isQonita
          ? 'mx-auto flex w-full max-w-md flex-col items-center justify-center rounded-2xl border border-[#8B1A14]/12 bg-white px-6 py-7 text-center shadow-[0_2px_10px_rgba(36,18,14,0.05)]'
          : 'mx-auto flex w-full max-w-md flex-col items-center justify-center rounded-2xl border border-black/[0.06] bg-white px-6 py-7 text-center shadow-[0_1px_3px_rgba(0,0,0,0.04)]'
      }
    >
      <div
        aria-hidden="true"
        className={
          isQonita
            ? 'mb-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-[#FDE8E6] text-base font-bold text-[#8B1A14]'
            : 'mb-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-[#FEF0EE] text-base font-semibold text-[#B42318]'
        }
      >
        !
      </div>
      <h2
        className={`text-[17px] tracking-[-0.015em] ${
          isQonita ? 'font-bold text-[#24120E]' : 'font-semibold text-[#1D1D1F]'
        }`}
      >
        {resolvedTitle}
      </h2>
      <p
        className={`mt-1.5 max-w-xs text-sm leading-relaxed ${
          isQonita ? 'text-[#6E5349]' : 'text-[#6E6E73]'
        }`}
      >
        {message}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={
            isQonita
              ? 'mt-5 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#8B1A14] px-6 text-sm font-bold text-white transition-transform hover:bg-[#74140F] active:scale-[0.98]'
              : 'mt-5 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#1D1D1F] px-6 text-sm font-medium text-white transition-transform hover:bg-black/85 active:scale-[0.98]'
          }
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
  const isQonita = isQonitaTenant()
  return (
    <div
      className={
        isQonita
          ? 'flex flex-col items-center justify-center rounded-2xl border border-[#8B1A14]/10 bg-white px-6 py-10 text-center'
          : 'flex flex-col items-center justify-center rounded-2xl border border-black/[0.06] bg-white px-6 py-10 text-center'
      }
    >
      <h3
        className={`text-[15px] tracking-[-0.01em] ${
          isQonita ? 'font-bold text-[#24120E]' : 'font-semibold text-[#1D1D1F]'
        }`}
      >
        {title}
      </h3>
      {description && (
        <p
          className={`mt-1.5 max-w-xs text-sm leading-relaxed ${
            isQonita ? 'text-[#6E5349]' : 'text-[#6E6E73]'
          }`}
        >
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
        <div key={item} className="flex flex-col">
          <div
            className={`aspect-square w-full animate-pulse rounded-[20px] ${
              isQonita ? 'bg-[#EFE2CE]' : 'bg-black/[0.06]'
            }`}
          />
          <div
            className={`mt-2.5 h-4 w-4/5 animate-pulse rounded-md ${
              isQonita ? 'bg-[#EEDCC5]' : 'bg-black/[0.07]'
            }`}
          />
          <div
            className={`mt-1.5 h-4 w-2/5 animate-pulse rounded-md ${
              isQonita ? 'bg-[#E4CCB0]' : 'bg-black/[0.09]'
            }`}
          />
        </div>
      ))}
      <span className="sr-only">
        {isQonita ? 'Memuat daftar menu Qonita Dimsum...' : 'Memuat daftar menu...'}
      </span>
    </div>
  )
}
