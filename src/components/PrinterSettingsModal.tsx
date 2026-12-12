import { useEffect, useState } from 'react'
import {
  getAndroidPrinterStatus,
  openAndroidPrinterPicker,
} from '../lib/androidPrinter'
import {
  printTestThermalReceipt,
  type PrinterPreferences,
} from '../lib/receiptPrinter'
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
  const [printMode, setPrintMode] = useState<PrintMode>(prefs.printMode)
  const [paperWidth, setPaperWidth] = useState<ReceiptPaperWidth>(prefs.paperWidth)
  const [autoPrint, setAutoPrint] = useState(prefs.autoPrint)
  const [isTesting, setIsTesting] = useState(false)
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error'
    message: string
  } | null>(null)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl ring-1 ring-black/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4">
          <div>
            <h2
              id="printer-settings-title"
              className="text-base font-semibold tracking-[-0.015em] text-[#1D1D1F]"
            >
              Pengaturan Printer
            </h2>
            <p className="text-xs text-[#6E6E73]">
              Atur cara cetak struk dan ukuran kertas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan printer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] hover:bg-black/[0.08]"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#1D1D1F]">Mode Cetak</p>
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
                    className={`w-full rounded-2xl border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-[#1D1D1F] bg-[#FAFAFC] ring-1 ring-[#1D1D1F]'
                        : 'border-black/[0.08] bg-white hover:bg-[#FAFAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#1D1D1F]">{m.title}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          selected
                            ? 'bg-[#1D1D1F] text-white'
                            : 'bg-[#F5F5F7] text-[#6E6E73]'
                        }`}
                      >
                        {m.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#6E6E73]">
                      {m.description}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          {printMode === 'android_bridge' && (
            <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFC] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[#1D1D1F]">
                    Status Printer
                  </p>
                  <p className="text-xs text-[#6E6E73]">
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
                  className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    bridgeStatus.available
                      ? bridgeStatus.connected === false
                        ? 'bg-[#FEF4E6] text-[#8A4B08]'
                        : 'bg-[#EAF7EE] text-[#1B6E3A]'
                      : 'bg-[#F5F5F7] text-[#6E6E73]'
                  }`}
                >
                  {bridgeStatus.available
                    ? bridgeStatus.connected === false
                      ? 'Belum Terhubung'
                      : 'Siap'
                    : 'Tidak Aktif'}
                </span>
              </div>

              {bridgeStatus.canSelectPrinter && (
                <button
                  type="button"
                  onClick={() => {
                    openAndroidPrinterPicker()
                  }}
                  className="mt-3 inline-flex min-h-[36px] items-center rounded-full bg-white px-3.5 text-xs font-semibold text-[#1D1D1F] ring-1 ring-inset ring-black/[0.1] hover:bg-black/[0.03]"
                >
                  Pilih Printer Bluetooth
                </button>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-black/[0.06] bg-[#FAFAFC] p-3">
              <p className="text-xs font-semibold text-[#1D1D1F]">Ukuran Kertas</p>
              <div className="mt-2 inline-flex w-full rounded-full bg-black/[0.06] p-1">
                {(['58mm', '80mm'] as ReceiptPaperWidth[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setPaperWidth(size)}
                    className={`min-h-[34px] flex-1 rounded-full text-xs font-semibold transition-colors ${
                      paperWidth === size
                        ? 'bg-white text-[#1D1D1F] shadow-xs'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-black/[0.06] bg-[#FAFAFC] p-3">
              <p className="text-xs font-semibold text-[#1D1D1F]">Cetak Otomatis</p>
              <button
                type="button"
                aria-pressed={autoPrint}
                onClick={() => setAutoPrint((v) => !v)}
                className={`mt-2 inline-flex min-h-[36px] w-full items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                  autoPrint
                    ? 'bg-[#EAF7EE] text-[#1B6E3A] ring-1 ring-inset ring-[#1B6E3A]/20'
                    : 'bg-white text-[#6E6E73] ring-1 ring-inset ring-black/[0.08]'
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
                  ? 'border border-[#B42318]/20 bg-[#FEF0EE] text-[#B42318]'
                  : 'border border-[#1B6E3A]/20 bg-[#EAF7EE] text-[#1B6E3A]'
              }`}
            >
              {feedback.message}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] px-5 py-3.5">
          <button
            type="button"
            disabled={isTesting}
            onClick={() => {
              void handleTestPrint()
            }}
            className="inline-flex min-h-[40px] items-center rounded-full bg-[#F4ECE6] px-4 text-xs font-semibold text-[#6B3E26] hover:bg-[#EADBD0] disabled:opacity-50"
          >
            {isTesting ? 'Mengirim...' : 'Tes Cetak'}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[40px] items-center rounded-full bg-[#F5F5F7] px-4 text-xs font-medium text-[#1D1D1F] hover:bg-black/[0.06]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex min-h-[40px] items-center rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white hover:bg-black/85"
            >
              Simpan
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
