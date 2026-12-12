import type { Order, ReceiptPaperWidth, StoreInfo } from './types'

export interface EscPosReceiptOptions {
  paperWidth: ReceiptPaperWidth
  store?: StoreInfo | null
  cashierName?: string
  isReprint?: boolean
  printCount?: number
}

const ESC = 0x1b
const GS = 0x1d
const LF = 0x0a

function formatEscPosRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  return `Rp ${safe.toLocaleString('id-ID')}`
}

function formatEscPosDateTime(iso?: string | null): string {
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

/**
 * Normalizes text to clean printable ASCII so budget 58mm/80mm thermal printers
 * (RP58, Zjiang, Xprinter, RawBT default codepage) never print garbled symbols.
 */
export function sanitizeEscPosText(input: string): string {
  return input
    .replaceAll('×', 'x')
    .replaceAll('·', '-')
    .replaceAll('—', '-')
    .replaceAll('–', '-')
    .replaceAll('“', '"')
    .replaceAll('”', '"')
    .replaceAll('‘', "'")
    .replaceAll('’', "'")
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
}

function wrapText(text: string, maxWidth: number): string[] {
  const clean = sanitizeEscPosText(text)
  if (!clean) return []
  if (clean.length <= maxWidth) return [clean]

  const words = clean.split(/\s+/)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    if (!current) {
      if (word.length <= maxWidth) {
        current = word
      } else {
        for (let i = 0; i < word.length; i += maxWidth) {
          const chunk = word.slice(i, i + maxWidth)
          if (chunk.length === maxWidth) {
            lines.push(chunk)
          } else {
            current = chunk
          }
        }
      }
      continue
    }

    if (current.length + 1 + word.length <= maxWidth) {
      current += ` ${word}`
    } else {
      lines.push(current)
      if (word.length <= maxWidth) {
        current = word
      } else {
        current = ''
        for (let i = 0; i < word.length; i += maxWidth) {
          const chunk = word.slice(i, i + maxWidth)
          if (chunk.length === maxWidth) {
            lines.push(chunk)
          } else {
            current = chunk
          }
        }
      }
    }
  }

  if (current) lines.push(current)
  return lines
}

function padColumns(left: string, right: string, width: number): string {
  const l = sanitizeEscPosText(left)
  const r = sanitizeEscPosText(right)
  const minGap = 1
  if (l.length + r.length + minGap <= width) {
    return l + ' '.repeat(width - l.length - r.length) + r
  }
  const maxLeft = Math.max(4, width - r.length - minGap)
  const truncatedLeft = l.length > maxLeft ? l.slice(0, maxLeft) : l
  const spaces = Math.max(1, width - truncatedLeft.length - r.length)
  return truncatedLeft + ' '.repeat(spaces) + r
}

class EscPosBuilder {
  private readonly bytes: number[] = []

  raw(...values: number[]): this {
    for (const v of values) {
      this.bytes.push(v & 0xff)
    }
    return this
  }

  init(): this {
    return this.raw(ESC, 0x40)
  }

  align(mode: 'left' | 'center' | 'right'): this {
    const code = mode === 'center' ? 1 : mode === 'right' ? 2 : 0
    return this.raw(ESC, 0x61, code)
  }

  bold(on: boolean): this {
    return this.raw(ESC, 0x45, on ? 1 : 0)
  }

  size(doubleWidth: boolean, doubleHeight: boolean): this {
    const n = (doubleWidth ? 0x10 : 0) | (doubleHeight ? 0x01 : 0)
    return this.raw(GS, 0x21, n)
  }

  line(text = ''): this {
    const clean = sanitizeEscPosText(text)
    for (let i = 0; i < clean.length; i++) {
      this.bytes.push(clean.charCodeAt(i) & 0x7f)
    }
    return this.raw(LF)
  }

  divider(width: number, char = '-'): this {
    return this.line(char.repeat(width))
  }

  feed(lines = 3): this {
    return this.raw(ESC, 0x64, Math.max(1, Math.min(lines, 10)))
  }

  cut(): this {
    // GS V 66 0 — partial cut (ignored safely by tear-off printers like RP58)
    return this.raw(GS, 0x56, 0x42, 0x00)
  }

  build(): Uint8Array {
    return new Uint8Array(this.bytes)
  }
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

/**
 * Generates standard ESC/POS binary bytes for a thermal receipt (58mm = 32 cols, 80mm = 48 cols).
 */
export function buildEscPosReceipt(order: Order, options: EscPosReceiptOptions): Uint8Array {
  const cols = options.paperWidth === '80mm' ? 48 : 32
  const b = new EscPosBuilder()

  const storeName = sanitizeEscPosText(options.store?.name || 'SELF-ORDER CAFE').toUpperCase()
  const storeTagline = sanitizeEscPosText(options.store?.tagline || '')
  const storeInstagram = sanitizeEscPosText(options.store?.instagram || '')
  const storeWhatsapp = sanitizeEscPosText(options.store?.whatsapp || '')
  const tableLabel = sanitizeEscPosText(order.table_number || String(order.table_id))
  const orderCode = sanitizeEscPosText(order.code)
  const paidTime = formatEscPosDateTime(order.paid_at ?? order.created_at)
  const cashierName = sanitizeEscPosText(options.cashierName || '')
  const totalQty = order.items.reduce((sum, it) => sum + it.qty, 0)
  const effectivePrintCount = options.printCount ?? order.print_count ?? 1

  b.init()

  // Store Header
  b.align('center').bold(true).size(false, true)
  for (const ln of wrapText(storeName, cols)) {
    b.line(ln)
  }
  b.size(false, false).bold(false)
  if (storeTagline) {
    for (const ln of wrapText(storeTagline, cols)) {
      b.line(ln)
    }
  }

  if (options.isReprint) {
    b.bold(true)
    b.line(`*** CETAK ULANG${effectivePrintCount > 1 ? ` (#${effectivePrintCount})` : ''} ***`)
    b.bold(false)
  }

  b.align('left').divider(cols)

  // Prominent Table Header
  b.align('center').bold(true).size(true, true)
  b.line(`MEJA ${tableLabel}`)
  b.size(false, false).bold(false).align('left')

  b.line(padColumns('No. Order', orderCode, cols))
  b.line(padColumns('Waktu', paidTime, cols))
  if (cashierName) {
    b.line(padColumns('Kasir', cashierName, cols))
  }

  b.divider(cols)

  // Items
  for (const item of order.items) {
    const title = `${item.qty}x ${item.name}`
    const lineTotal = formatEscPosRupiah(item.price * item.qty)

    b.bold(true)
    const maxFirstLeft = cols - lineTotal.length - 1
    if (sanitizeEscPosText(title).length <= maxFirstLeft) {
      b.line(padColumns(title, lineTotal, cols))
    } else {
      for (const ln of wrapText(title, cols)) {
        b.line(ln)
      }
      b.line(padColumns('', lineTotal, cols))
    }
    b.bold(false)

    if (item.qty > 1) {
      b.line(`  ${item.qty} x ${formatEscPosRupiah(item.price)}`)
    }
    if (item.variant_name) {
      for (const ln of wrapText(`Varian: ${item.variant_name}`, cols - 2)) {
        b.line(`  ${ln}`)
      }
    }
    if (item.addons_summary) {
      for (const ln of wrapText(`+ ${item.addons_summary}`, cols - 2)) {
        b.line(`  ${ln}`)
      }
    }
    if (item.note) {
      for (const ln of wrapText(`Cat: ${item.note}`, cols - 2)) {
        b.line(`  ${ln}`)
      }
    }
  }

  b.divider(cols)

  // Totals
  b.line(padColumns('Total Item', `${totalQty} pcs`, cols))
  b.bold(true).size(false, true)
  b.line(padColumns('TOTAL', formatEscPosRupiah(order.total), cols))
  b.size(false, false).bold(false)
  b.line(padColumns('Pembayaran', 'QRIS (LUNAS)', cols))

  b.divider(cols)

  // Footer
  b.align('center')
  b.line('Terima kasih atas pesanan Anda!')
  const contact = [
    storeInstagram ? `IG: ${storeInstagram}` : '',
    storeWhatsapp ? `WA: ${storeWhatsapp}` : '',
  ]
    .filter(Boolean)
    .join(' - ')
  if (contact) {
    for (const ln of wrapText(contact, cols)) {
      b.line(ln)
    }
  }

  b.feed(4).cut()
  return b.build()
}

export function buildEscPosTestReceipt(
  paperWidth: ReceiptPaperWidth,
  store?: StoreInfo | null,
): Uint8Array {
  const cols = paperWidth === '80mm' ? 48 : 32
  const b = new EscPosBuilder()
  const storeName = sanitizeEscPosText(store?.name || 'SELF-ORDER CAFE').toUpperCase()

  b.init()
    .align('center')
    .bold(true)
    .size(false, true)
    .line(storeName)
    .size(false, false)
    .line('TES KONEKSI PRINTER THERMAL')
    .bold(false)
    .align('left')
    .divider(cols)
    .line(padColumns('Kertas', `${paperWidth} (${cols} kol)`, cols))
    .line(padColumns('Waktu', formatEscPosDateTime(new Date().toISOString()), cols))
    .line(padColumns('Status', 'TERHUBUNG', cols))
    .divider(cols)
    .align('center')
    .line('Auto-print siap digunakan!')
    .feed(4)
    .cut()

  return b.build()
}
