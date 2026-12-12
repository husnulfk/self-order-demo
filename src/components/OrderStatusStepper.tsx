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
  { key: 'ready', label: 'Siap Disajikan' },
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

function getStatusBadgeClass(status: OrderStatus, isQonita: boolean): string {
  switch (status) {
    case 'ready':
    case 'completed':
      return 'bg-[#EAF7EE] text-[#1B6E3A]'
    case 'expired':
    case 'cancelled':
      return isQonita ? 'bg-[#FDE8E6] text-[#8B1A14]' : 'bg-[#FEF0EE] text-[#B42318]'
    case 'pending_payment':
      return isQonita ? 'bg-[#FFF3CF] text-[#844E1B]' : 'bg-[#FEF4E6] text-[#8A4B08]'
    default:
      return 'bg-[#1E4D3B]/10 text-[#1E4D3B]'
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
          className={`inline-flex items-center rounded-full px-3.5 py-1.5 text-sm ${
            isQonita ? 'font-bold' : 'font-semibold'
          } ${getStatusBadgeClass(status, isQonita)}`}
        >
          {isQonita
            ? ORDER_STATUS_LABELS[status] ?? status
            : `Status: ${ORDER_STATUS_LABELS[status] ?? status}`}
        </span>
      </div>
    )
  }

  return (
    <div className="space-y-5" aria-label="Progres pesanan">
      <div className="flex justify-center" role="status" aria-live="polite">
        <span
          className={`inline-flex items-center rounded-full px-3.5 py-1 text-xs ${
            isQonita ? 'font-bold' : 'font-semibold'
          } ${getStatusBadgeClass(status, isQonita)}`}
        >
          {isQonita
            ? ORDER_STATUS_LABELS[status] ?? status
            : `Status saat ini: ${ORDER_STATUS_LABELS[status] ?? status}`}
        </span>
      </div>

      <ol className="relative grid grid-cols-3 gap-2">
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-4 right-[16.666%] left-[16.666%] h-0.5 ${
            isQonita ? 'bg-[#8B1A14]/15' : 'bg-black/[0.08]'
          }`}
        />
        {steps.map((step, index) => {
          const isCompleted = index < activeIdx || status === 'completed'
          const isCurrent = index === activeIdx && status !== 'completed'

          return (
            <li
              key={step.key}
              aria-current={isCurrent ? 'step' : undefined}
              className="relative flex flex-col items-center text-center"
            >
              <span
                className={`z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs transition-colors ${
                  isQonita ? 'font-bold' : 'font-semibold'
                } ${
                  isCompleted
                    ? 'bg-[#1E4D3B] text-white'
                    : isCurrent
                      ? 'bg-[#1E4D3B] text-white ring-4 ring-[#1E4D3B]/15'
                      : 'bg-white text-[#526058] ring-1 ring-inset ring-[#18221D]/15'
                }`}
              >
                {isCompleted ? '✓' : index + 1}
              </span>
              <span
                className={`mt-2 text-xs sm:text-[13px] ${
                  isCompleted || isCurrent
                    ? isQonita
                      ? 'font-bold text-[#24120E]'
                      : 'font-semibold text-[#1D1D1F]'
                    : isQonita
                      ? 'font-medium text-[#6E5349]'
                      : 'font-medium text-[#6E6E73]'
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
