import { motion } from 'motion/react'
import { ORDER_STATUS_LABELS } from '../lib/format'
import { isQonitaTenant } from '../lib/tenant'
import type { OrderStatus } from '../lib/types'

const DEFAULT_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'paid', label: 'Dibayar' },
  { key: 'preparing', label: 'Diproses' },
  { key: 'ready', label: 'Siap' },
]

const QONITA_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'paid', label: 'Diterima' },
  { key: 'preparing', label: 'Dimasak' },
  { key: 'ready', label: 'Siap disajikan' },
]

function getStepIndex(status: OrderStatus): number {
  switch (status) {
    case 'paid':
      return 0
    case 'preparing':
      return 1
    case 'ready':
    case 'completed':
      return 2
    default:
      return -1
  }
}

function getStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'ready':
    case 'completed':
      return 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
    case 'expired':
    case 'cancelled':
      return 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]'
    case 'pending_payment':
      return 'bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]'
    default:
      return 'bg-[var(--brand-accent-soft)] text-[var(--brand-accent-ink)]'
  }
}

interface OrderStatusStepperProps {
  status: OrderStatus
}

export function OrderStatusStepper({ status }: OrderStatusStepperProps) {
  const isQonita = isQonitaTenant()
  const activeIdx = getStepIndex(status)
  const steps = isQonita ? QONITA_STEPS : DEFAULT_STEPS

  if (activeIdx === -1) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center gap-2 py-2 text-center"
      >
        <span
          className={`inline-flex items-center rounded-full px-3.5 py-1.5 text-sm font-semibold ${getStatusBadgeClass(status)}`}
        >
          {ORDER_STATUS_LABELS[status] ?? status}
        </span>
      </div>
    )
  }

  return (
    <div className="space-y-5" aria-label="Progres pesanan">
      <div className="flex justify-center" role="status" aria-live="polite">
        <span
          className={`inline-flex items-center rounded-full px-3.5 py-1 text-xs font-semibold ${getStatusBadgeClass(status)}`}
        >
          Status: {ORDER_STATUS_LABELS[status] ?? status}
        </span>
      </div>

      <ol className="relative grid grid-cols-3 gap-2">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-4 right-[16.666%] left-[16.666%] h-0.5 overflow-hidden bg-[var(--border-strong)]"
        >
          <motion.div
            className="h-full origin-left bg-[var(--status-success-ink)]"
            initial={false}
            animate={{
              scaleX:
                status === 'completed'
                  ? 1
                  : activeIdx <= 0
                    ? 0
                    : activeIdx / (steps.length - 1),
            }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          />
        </div>
        {steps.map((step, index) => {
          const isCompleted = index < activeIdx || status === 'completed'
          const isCurrent = index === activeIdx && status !== 'completed'

          return (
            <li
              key={step.key}
              aria-current={isCurrent ? 'step' : undefined}
              className="relative flex flex-col items-center text-center"
            >
              <motion.span
                initial={false}
                animate={{ scale: isCurrent ? 1.06 : 1 }}
                transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                className={`z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                  isCompleted
                    ? 'bg-[var(--status-success-ink)] text-white'
                    : isCurrent
                      ? isQonita
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-accent)] ring-4 ring-[var(--brand-primary)]/15'
                        : 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)] ring-4 ring-[var(--brand-primary)]/15'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border-strong)]'
                }`}
              >
                {isCompleted ? '✓' : index + 1}
              </motion.span>
              <span
                className={`mt-2 text-xs sm:text-[13px] ${
                  isCompleted || isCurrent
                    ? 'font-bold text-[var(--ink-primary)]'
                    : 'font-medium text-[var(--ink-secondary)]'
                }`}
              >
                {step.label}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
