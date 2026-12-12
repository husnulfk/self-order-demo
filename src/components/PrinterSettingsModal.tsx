import { useRef, useState } from 'react'
import {
  getAndroidPrinterStatus,
  openAndroidPrinterPicker,
} from '../lib/androidPrinter'
import {
  printTestThermalReceipt,
  type PrinterPreferences,
} from '../lib/receiptPrinter'
import { useDialogFocus } from '../lib/useDialogFocus'
import type { PrintMode, ReceiptPaperWidth, StoreInfo } from '../lib/types'

interface PrinterSettingsModalProps {
  open: boolean
  prefs: PrinterPreferences
  store?: StoreInfo | null
  onSave: (patch: Partial<PrinterPreferences>) => void
  onClose: () => void
}

const PRINT_MODES: {
  id: PrintMode
  title: string
  badge: string
  description: string
}[] = [
  {
    id: 'android_bridge',
    title: 'Printer Android',
    badge: 'Tanpa Pop-up',
    description:
      'Cetak langsung ke printer Bluetooth, USB, atau LAN dari aplikasi kasir.',
  },
  {
    id: 'browser',
    title: 'Cetak Browser',
    badge: 'Standar',
    description:
      'Buka jendela cetak bawaan browser.',
  },
]

export function PrinterSettingsModal({
  open,
  prefs,
  store,
  onSave,
  onClose,
}: PrinterSettingsModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const [printMode, setPrintMode] = useState<PrintMode>(prefs.printMode)
  const [paperWidth, setPaperWidth] = useState<ReceiptPaperWidth>(prefs.paperWidth)
  const [autoPrint, setAutoPrint] = useState(prefs.autoPrint)
  const [isTesting, setIsTesting] = useState(false)
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error'
    message: string
  } | null>(null)

  useDialogFocus(dialogRef, {
    open,
    onClose,
  })

  if (!open) return null

  const bridgeStatus = getAndroidPrinterStatus()

  const buildDraftPrefs = (): PrinterPreferences => ({
    autoPrint,
    paperWidth,
    printMode,
  })

  const handleSave = () => {
    onSave(buildDraftPrefs())
    onClose()
  }

  const handleTestPrint = async () => {
    setFeedback(null)
    setIsTesting(true)
    try {
      const draft = buildDraftPrefs()
      onSave(draft)
      await printTestThermalReceipt(draft, store)
      setFeedback({
        kind: 'success',
        message:
          draft.printMode === 'browser'
            ? 'Jendela cetak terbuka.'
            : 'Struk uji dikirim ke printer.',
      })
    } catch (err) {
      setFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Gagal mencetak struk uji.',
      })
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="printer-settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#201A16]/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_20px_50px_rgba(32,26,22,0.22)] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2
              id="printer-settings-title"
              className="text-base font-bold tracking-[-0.015em] text-[var(--ink-primary)]"
            >
              Pengaturan Printer
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Atur cara cetak struk dan ukuran kertas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan printer"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle-hover)]"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-[var(--ink-primary)]">Mode Cetak</p>
            <div className="space-y-2">
              {PRINT_MODES.map((m) => {
                const selected = printMode === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setPrintMode(m.id)
                      setFeedback(null)
                    }}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-[var(--brand-primary)] bg-[var(--bg-canvas)] ring-1 ring-[var(--brand-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--ink-primary)]">
                        {m.title}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          selected
                            ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        {m.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {m.description}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          {printMode === 'android_bridge' && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[var(--ink-primary)]">
                    Status Printer
                  </p>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    {bridgeStatus.available
                      ? bridgeStatus.printerName
                        ? `Terhubung: ${bridgeStatus.printerName}`
                        : bridgeStatus.connected === false
                          ? 'Printer belum terhubung.'
                          : 'Printer siap digunakan.'
                      : 'Buka halaman kasir lewat aplikasi Android untuk cetak langsung.'}
                  </p>
                </div>
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                    bridgeStatus.available
                      ? bridgeStatus.connected === false
                        ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]'
                        : 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {bridgeStatus.available
                    ? bridgeStatus.connected === false
                      ? 'Belum terhubung'
                      : 'Siap'
                    : 'Tidak aktif'}
                </span>
              </div>

              {bridgeStatus.canSelectPrinter && (
                <button
                  type="button"
                  onClick={() => {
                    openAndroidPrinterPicker()
                  }}
                  className="mt-3 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
                >
                  Pilih Printer Bluetooth
                </button>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <p className="text-xs font-bold text-[var(--ink-primary)]">Ukuran Kertas</p>
              <div className="mt-2 inline-flex w-full rounded-xl bg-[var(--bg-subtle)] p-1">
                {(['58mm', '80mm'] as ReceiptPaperWidth[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setPaperWidth(size)}
                    className={`min-h-[44px] flex-1 rounded-lg text-xs font-semibold transition-colors ${
                      paperWidth === size
                        ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <p className="text-xs font-bold text-[var(--ink-primary)]">Cetak Otomatis</p>
              <button
                type="button"
                aria-pressed={autoPrint}
                onClick={() => setAutoPrint((v) => !v)}
                className={`mt-2 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl text-xs font-semibold transition-colors ${
                  autoPrint
                    ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)] ring-1 ring-inset ring-[var(--status-success-ink)]/25'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border-subtle)]'
                }`}
              >
                {autoPrint ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>
          </div>

          {feedback && (
            <div
              role={feedback.kind === 'error' ? 'alert' : 'status'}
              className={`rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                feedback.kind === 'error'
                  ? 'border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]'
                  : 'border border-[var(--status-success-ink)]/25 bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
              }`}
            >
              {feedback.message}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-5 py-3.5">
          <button
            type="button"
            disabled={isTesting}
            onClick={() => {
              void handleTestPrint()
            }}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-accent-soft)] px-4 text-xs font-semibold text-[var(--brand-accent-ink)] hover:opacity-90 disabled:opacity-50"
          >
            {isTesting ? 'Mengirim...' : 'Tes cetak'}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-subtle)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle-hover)]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-primary)] px-4 text-xs font-semibold text-[var(--brand-on-primary)] hover:bg-[var(--brand-primary-hover)]"
            >
              Simpan
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
