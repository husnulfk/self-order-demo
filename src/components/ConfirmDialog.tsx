import { useRef } from 'react'
import { useDialogFocus } from '../lib/useDialogFocus'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  isPending?: boolean
  errorMessage?: string | null
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Hapus',
  cancelLabel = 'Batal',
  isPending = false,
  errorMessage,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null)

  useDialogFocus(dialogRef, {
    open,
    onClose: onCancel,
    disabled: isPending,
  })

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#201A16]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onClick={() => {
        if (!isPending) onCancel()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[0_16px_40px_rgba(32,26,22,0.2)] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
          >
            <path d="M3 6h18" />
            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            <line x1="10" y1="11" x2="10" y2="17" />
            <line x1="14" y1="11" x2="14" y2="17" />
          </svg>
        </div>

        <h2
          id="confirm-dialog-title"
          className="text-lg font-bold tracking-[-0.015em] text-[var(--ink-primary)]"
        >
          {title}
        </h2>
        <p
          id="confirm-dialog-desc"
          className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]"
        >
          {description}
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger-ink)]"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--bg-subtle)] px-5 text-sm font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--status-danger-ink)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--status-danger-hover)] active:scale-[0.98] disabled:opacity-50"
          >
            {isPending ? 'Menghapus...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
