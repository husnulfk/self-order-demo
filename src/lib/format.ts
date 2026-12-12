import type { OrderStatus } from './types'

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  return `Rp${safe.toLocaleString('id-ID')}`
}

export function formatWaitDuration(iso?: string | null, nowMs: number = Date.now()): {
  label: string
  minutes: number
} {
  if (!iso) return { label: '-', minutes: 0 }
  const ts = new Date(iso).getTime()
  if (Number.isNaN(ts)) return { label: '-', minutes: 0 }
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60_000))
  if (diffMin < 1) return { label: 'Baru saja', minutes: 0 }
  if (diffMin < 60) return { label: `${diffMin} mnt lalu`, minutes: diffMin }
  const hours = Math.floor(diffMin / 60)
  const remMin = diffMin % 60
  return {
    label: remMin > 0 ? `${hours} j ${remMin} mnt` : `${hours} jam lalu`,
    minutes: diffMin,
  }
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: 'Menunggu Pembayaran',
  paid: 'Dibayar',
  preparing: 'Diproses',
  ready: 'Siap',
  completed: 'Selesai',
  expired: 'Kedaluwarsa',
  cancelled: 'Dibatalkan',
}

export const ORDER_STATUS_DESCRIPTIONS: Record<OrderStatus, string> = {
  pending_payment: 'Selesaikan pembayaran QRIS agar dapur segera menyiapkan pesanan.',
  paid: 'Pembayaran diterima. Pesanan masuk ke antrean dapur.',
  preparing: 'Dapur sedang menyiapkan pesanan.',
  ready: 'Pesanan siap disajikan ke meja.',
  completed: 'Pesanan selesai. Terima kasih.',
  expired: 'Waktu pembayaran habis. Buat pesanan baru untuk melanjutkan.',
  cancelled: 'Pesanan dibatalkan. Kembali ke menu untuk memesan lagi.',
}

export function formatDateTime(iso?: string | null): string {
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

export function formatTime(iso?: string | null): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export function getTodayDateInput(offsetDays = 0): string {
  const target = new Date(Date.now() + offsetDays * 86_400_000)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(target)
}
