import {
  isAndroidPrinterAvailable,
  sendToAndroidPrinter,
} from './androidPrinter.ts'
import {
  buildEscPosReceipt,
  buildEscPosTestReceipt,
  uint8ArrayToBase64,
} from './escpos.ts'
import type { Order, PrintMode, ReceiptPaperWidth, StoreInfo } from './types'

function formatReceiptRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  return `Rp ${safe.toLocaleString('id-ID')}`
}

function formatReceiptDateTime(iso?: string | null): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export interface PrinterPreferences {
  autoPrint: boolean
  paperWidth: ReceiptPaperWidth
  printMode: PrintMode
}

export interface ThermalReceiptOptions {
  paperWidth: ReceiptPaperWidth
  store?: StoreInfo | null
  cashierName?: string
  isReprint?: boolean
  printCount?: number
}

const PRINTER_PREFS_PREFIX = 'selforder_printer_prefs:'
const LOCAL_PRINTED_PREFIX = 'selforder_local_printed_orders:'
const MAX_LOCAL_PRINTED_ENTRIES = 300

export interface LocalPrintRecord {
  printed_at: string
  print_count: number
}

export type LocalPrintedMap = Record<string, LocalPrintRecord>

export function loadLocalPrintedMap(tenantSlug: string): LocalPrintedMap {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(`${LOCAL_PRINTED_PREFIX}${tenantSlug}`)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, Partial<LocalPrintRecord>>
    const out: LocalPrintedMap = {}
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.printed_at === 'string' && v.printed_at) {
        out[k] = {
          printed_at: v.printed_at,
          print_count: typeof v.print_count === 'number' && v.print_count > 0 ? v.print_count : 1,
        }
      }
    }
    return out
  } catch {
    return {}
  }
}

export function recordLocalOrderPrint(
  tenantSlug: string,
  orderId: number,
  printedAtIso?: string | null,
  explicitCount?: number,
): LocalPrintRecord {
  const existing = loadLocalPrintedMap(tenantSlug)
  const key = String(orderId)
  const prev = existing[key]
  const next: LocalPrintRecord = {
    printed_at: printedAtIso || new Date().toISOString(),
    print_count:
      typeof explicitCount === 'number' && explicitCount > 0
        ? Math.max(explicitCount, prev?.print_count ?? 0)
        : (prev?.print_count ?? 0) + 1,
  }
  existing[key] = next

  const keys = Object.keys(existing)
  if (keys.length > MAX_LOCAL_PRINTED_ENTRIES) {
    keys
      .sort((a, b) => existing[a].printed_at.localeCompare(existing[b].printed_at))
      .slice(0, keys.length - MAX_LOCAL_PRINTED_ENTRIES)
      .forEach((oldKey) => {
        delete existing[oldKey]
      })
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${LOCAL_PRINTED_PREFIX}${tenantSlug}`, JSON.stringify(existing))
    } catch {
      // Ignore storage quota / private mode failures
    }
  }
  return next
}

export function mergeLocalPrintState(order: Order, localMap: LocalPrintedMap): Order {
  const local = localMap[String(order.id)]
  if (!local) return order
  if (order.printed_at) {
    return {
      ...order,
      print_count: Math.max(order.print_count ?? 1, local.print_count),
    }
  }
  return {
    ...order,
    printed_at: local.printed_at,
    print_count: Math.max(order.print_count ?? 0, local.print_count),
  }
}

export function getDefaultPrinterPreferences(role?: string): PrinterPreferences {
  const autoPrint = role !== 'kitchen'
  const printMode: PrintMode = isAndroidPrinterAvailable() ? 'android_bridge' : 'browser'
  return {
    autoPrint,
    paperWidth: '58mm',
    printMode,
  }
}

export function loadPrinterPreferences(tenantSlug: string, role?: string): PrinterPreferences {
  const defaults = getDefaultPrinterPreferences(role)
  if (typeof window === 'undefined') return defaults
  try {
    const raw = window.localStorage.getItem(`${PRINTER_PREFS_PREFIX}${tenantSlug}`)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<PrinterPreferences>
    const validMode: PrintMode =
      parsed.printMode === 'android_bridge' || parsed.printMode === 'browser'
        ? parsed.printMode
        : defaults.printMode
    return {
      autoPrint: typeof parsed.autoPrint === 'boolean' ? parsed.autoPrint : defaults.autoPrint,
      paperWidth: parsed.paperWidth === '80mm' ? '80mm' : '58mm',
      printMode: validMode,
    }
  } catch {
    return defaults
  }
}

export function savePrinterPreferences(tenantSlug: string, prefs: PrinterPreferences): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(`${PRINTER_PREFS_PREFIX}${tenantSlug}`, JSON.stringify(prefs))
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/**
 * Selects orders eligible for automatic receipt printing:
 * - status === 'paid'
 * - printed_at is null/empty (prevents duplicate printing)
 * - not currently in-flight
 * Ordered FIFO by paid_at/created_at ascending so older paid orders print first.
 */
export function selectAutoPrintableOrders(
  orders: Order[],
  inFlightIds: ReadonlySet<number>,
): Order[] {
  return orders
    .filter((o) => o.status === 'paid' && !o.printed_at && !inFlightIds.has(o.id))
    .sort((a, b) => {
      const ta = new Date(a.paid_at ?? a.created_at).getTime()
      const tb = new Date(b.paid_at ?? b.created_at).getTime()
      if (ta !== tb) return ta - tb
      return a.id - b.id
    })
}

export function buildThermalReceiptHtml(order: Order, options: ThermalReceiptOptions): string {
  const is80 = options.paperWidth === '80mm'
  const pageWidth = is80 ? '80mm' : '58mm'
  const contentWidth = is80 ? '72mm' : '48mm'
  const baseFontSize = is80 ? '12px' : '10.5px'
  const titleFontSize = is80 ? '15px' : '13px'
  const tableFontSize = is80 ? '14px' : '12.5px'
  const totalFontSize = is80 ? '14px' : '12.5px'

  const storeName = escapeHtml(options.store?.name?.trim() || 'Self-Order Cafe')
  const storeTagline = options.store?.tagline?.trim() ? escapeHtml(options.store.tagline.trim()) : ''
  const storeInstagram = options.store?.instagram?.trim()
    ? escapeHtml(options.store.instagram.trim())
    : ''
  const storeWhatsapp = options.store?.whatsapp?.trim()
    ? escapeHtml(options.store.whatsapp.trim())
    : ''

  const tableLabel = escapeHtml(order.table_number || String(order.table_id))
  const orderCode = escapeHtml(order.code)
  const paidTime = escapeHtml(formatReceiptDateTime(order.paid_at ?? order.created_at))
  const cashierName = options.cashierName?.trim() ? escapeHtml(options.cashierName.trim()) : ''
  const totalQty = order.items.reduce((sum, it) => sum + it.qty, 0)
  const effectivePrintCount = options.printCount ?? order.print_count ?? 1

  const reprintBanner = options.isReprint
    ? `<div class="reprint-badge">*** CETAK ULANG${effectivePrintCount > 1 ? ` (#${effectivePrintCount})` : ''} ***</div>`
    : ''

  const itemsHtml = order.items
    .map((item) => {
      const lineTotal = formatReceiptRupiah(item.price * item.qty)
      const unitLine =
        item.qty > 1
          ? `<div class="item-meta">${item.qty} x ${escapeHtml(formatReceiptRupiah(item.price))}</div>`
          : ''
      const variantLine = item.variant_name
        ? `<div class="item-meta">Varian: ${escapeHtml(item.variant_name)}</div>`
        : ''
      const addonLine = item.addons_summary
        ? `<div class="item-meta">+ ${escapeHtml(item.addons_summary)}</div>`
        : ''
      const noteLine = item.note
        ? `<div class="item-note">Cat: ${escapeHtml(item.note)}</div>`
        : ''

      return `
        <div class="item-row">
          <div class="item-main">
            <span class="item-name">${item.qty}x ${escapeHtml(item.name)}</span>
            <span class="item-price">${escapeHtml(lineTotal)}</span>
          </div>
          ${unitLine}
          ${variantLine}
          ${addonLine}
          ${noteLine}
        </div>
      `
    })
    .join('')

  const contactLines = [
    storeInstagram ? `IG: ${storeInstagram}` : '',
    storeWhatsapp ? `WA: ${storeWhatsapp}` : '',
  ]
    .filter(Boolean)
    .join(' · ')

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Struk ${orderCode}</title>
  <style>
    @page {
      size: ${pageWidth} auto;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: ${pageWidth};
      background: #ffffff;
      color: #000000;
      font-family: "Courier New", Courier, ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: ${baseFontSize};
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .receipt {
      width: ${contentWidth};
      margin: 0 auto;
      padding: 3mm 0 8mm;
    }
    .center {
      text-align: center;
    }
    .store-name {
      font-size: ${titleFontSize};
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .store-tagline {
      margin-top: 2px;
      font-size: 0.9em;
    }
    .reprint-badge {
      margin-top: 4px;
      padding: 2px 4px;
      border: 1px dashed #000000;
      text-align: center;
      font-weight: 700;
      font-size: 0.92em;
    }
    .divider {
      border: 0;
      border-top: 1px dashed #000000;
      margin: 6px 0;
    }
    .table-box {
      text-align: center;
      font-size: ${tableFontSize};
      font-weight: 700;
      padding: 3px 0;
      border: 1px solid #000000;
      margin: 4px 0 6px;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 2px;
    }
    .meta-label {
      flex-shrink: 0;
    }
    .meta-val {
      text-align: right;
      word-break: break-word;
    }
    .item-row {
      margin-bottom: 5px;
    }
    .item-main {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 6px;
      font-weight: 700;
    }
    .item-name {
      flex: 1;
      word-break: break-word;
    }
    .item-price {
      flex-shrink: 0;
      white-space: nowrap;
    }
    .item-meta, .item-note {
      padding-left: 8px;
      font-size: 0.9em;
      word-break: break-word;
    }
    .item-note {
      font-style: italic;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-size: ${totalFontSize};
      font-weight: 700;
      margin: 4px 0;
    }
    .footer {
      margin-top: 6px;
      text-align: center;
      font-size: 0.9em;
    }
    .footer-contact {
      margin-top: 3px;
      font-size: 0.85em;
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="center">
      <div class="store-name">${storeName}</div>
      ${storeTagline ? `<div class="store-tagline">${storeTagline}</div>` : ''}
    </div>
    ${reprintBanner}
    <hr class="divider" />
    <div class="table-box">MEJA ${tableLabel}</div>
    <div class="meta-row">
      <span class="meta-label">No. Order</span>
      <span class="meta-val">${orderCode}</span>
    </div>
    <div class="meta-row">
      <span class="meta-label">Waktu</span>
      <span class="meta-val">${paidTime}</span>
    </div>
    ${
      cashierName
        ? `<div class="meta-row"><span class="meta-label">Kasir</span><span class="meta-val">${cashierName}</span></div>`
        : ''
    }
    <hr class="divider" />
    ${itemsHtml}
    <hr class="divider" />
    <div class="meta-row">
      <span class="meta-label">Total Item</span>
      <span class="meta-val">${totalQty} pcs</span>
    </div>
    <div class="total-row">
      <span>TOTAL</span>
      <span>${escapeHtml(formatReceiptRupiah(order.total))}</span>
    </div>
    <div class="meta-row">
      <span class="meta-label">Pembayaran</span>
      <span class="meta-val">QRIS (LUNAS)</span>
    </div>
    <hr class="divider" />
    <div class="footer">
      <div>Terima kasih atas pesanan Anda!</div>
      ${contactLines ? `<div class="footer-contact">${contactLines}</div>` : ''}
    </div>
  </div>
</body>
</html>`
}

// Memakai iframe tersembunyi agar tidak terblokir popup blocker dan kasir tetap berada di papan pesanan;
// penghapusan iframe ditunda 60 detik karena beberapa browser membatalkan cetak jika iframe dihapus saat dialog masih terbuka.
export function printThermalReceipt(order: Order, options: ThermalReceiptOptions): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    const html = buildThermalReceiptHtml(order, options)
    const iframe = document.createElement('iframe')
    iframe.setAttribute('aria-hidden', 'true')
    iframe.style.position = 'fixed'
    iframe.style.right = '0'
    iframe.style.bottom = '0'
    iframe.style.width = '0'
    iframe.style.height = '0'
    iframe.style.border = '0'
    iframe.style.visibility = 'hidden'

    let resolved = false
    let removed = false
    const finish = () => {
      if (resolved) return
      resolved = true
      resolve()
    }
    const removeFrame = () => {
      if (removed) return
      removed = true
      iframe.remove()
    }
    const handleAfterPrint = () => {
      finish()
      setTimeout(removeFrame, 250)
    }

    document.body.appendChild(iframe)
    const doc = iframe.contentDocument ?? iframe.contentWindow?.document
    const win = iframe.contentWindow
    if (!doc || !win) {
      finish()
      removeFrame()
      return
    }

    doc.open()
    doc.write(html)
    doc.close()

    const triggerPrint = () => {
      try {
        win.addEventListener('afterprint', handleAfterPrint, { once: true })
        win.focus()
        win.print()
      } catch {
        handleAfterPrint()
        return
      }
      // Resolve caller promptly once print() returns, while keeping the iframe
      // mounted long enough for interactive browser print dialogs to complete.
      setTimeout(finish, 300)
      setTimeout(removeFrame, 60_000)
    }

    // Wait one animation frame + brief settle time so layout/fonts are ready before print()
    setTimeout(triggerPrint, 80)
  })
}

export function formatPrintModeLabel(mode: PrintMode): string {
  switch (mode) {
    case 'android_bridge':
      return 'Printer Android'
    case 'browser':
      return 'Browser'
  }
}

/**
 * Unified receipt dispatcher that routes to `window.AndroidPrinter` (silent ESC/POS)
 * or Browser iframe print according to the cashier's PrinterPreferences.
 */
export async function dispatchThermalReceipt(
  order: Order,
  options: Omit<ThermalReceiptOptions, 'paperWidth'>,
  prefs: PrinterPreferences,
): Promise<void> {
  if (prefs.printMode === 'browser') {
    await printThermalReceipt(order, {
      ...options,
      paperWidth: prefs.paperWidth,
    })
    return
  }

  const escPosBytes = buildEscPosReceipt(order, {
    ...options,
    paperWidth: prefs.paperWidth,
  })
  const base64Payload = uint8ArrayToBase64(escPosBytes)
  await sendToAndroidPrinter(base64Payload)
}

/**
 * Sends a short test receipt using the active printer preferences so cashiers
 * can verify `window.AndroidPrinter` or browser print connectivity.
 */
export async function printTestThermalReceipt(
  prefs: PrinterPreferences,
  store?: StoreInfo | null,
): Promise<void> {
  if (prefs.printMode === 'browser') {
    const sampleOrder: Order = {
      id: 0,
      code: 'TEST-PRINT',
      table_id: 1,
      table_number: '01',
      status: 'paid',
      total: 0,
      created_at: new Date().toISOString(),
      paid_at: new Date().toISOString(),
      items: [
        {
          id: 1,
          menu_item_id: 0,
          name: 'Tes Koneksi Printer',
          price: 0,
          qty: 1,
          note: `Ukuran kertas ${prefs.paperWidth}`,
        },
      ],
    }
    await printThermalReceipt(sampleOrder, {
      paperWidth: prefs.paperWidth,
      store,
      isReprint: false,
    })
    return
  }

  const escPosBytes = buildEscPosTestReceipt(prefs.paperWidth, store)
  const base64Payload = uint8ArrayToBase64(escPosBytes)
  await sendToAndroidPrinter(base64Payload)
}
