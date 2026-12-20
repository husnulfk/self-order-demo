import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { BklitBarChart } from '../../components/charts/BklitBarChart'
import { BklitHorizontalBarChart } from '../../components/charts/BklitHorizontalBarChart'
import { EmptyState, ErrorState } from '../../components/StateFeedback'
import { getDailyRecap } from '../../lib/api'
import { formatDateTime, formatRupiah, getTodayDateInput } from '../../lib/format'
import type { DailyRecapResponse } from '../../lib/types'

function formatCompactRupiah(amount: number): string {
  if (amount <= 0) return '0'
  if (amount >= 1_000_000) {
    const jt = amount / 1_000_000
    return `${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1)}jt`
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}rb`
  }
  return String(amount)
}

function csvEscape(val: string | number): string {
  const s = String(val)
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

function downloadRecapCsv(recap: DailyRecapResponse): void {
  const rows: (string | number)[][] = [
    ['REKAP PENJUALAN HARIAN', recap.date],
    ['Zona Waktu', recap.timezone],
    ['Operator', recap.generated_by || '-'],
    ['Dicetak Pada', recap.generated_at],
    [],
    ['RINGKASAN PENJUALAN'],
    ['Penjualan Kotor (Gross Sales)', recap.summary.gross_sales],
    ['Penjualan Bersih (Net Sales)', recap.summary.net_sales],
    ['Transaksi Dibayar', recap.summary.paid_orders],
    ['Pesanan Selesai', recap.summary.completed_orders],
    ['Pesanan Dalam Proses', recap.summary.in_progress_orders],
    ['Pesanan Kedaluwarsa / Dibatalkan', recap.summary.cancelled_or_expired_orders],
    ['Potensi Penjualan Hilang', recap.summary.lost_revenue],
    ['Menunggu Pembayaran', recap.summary.pending_payment_orders],
    ['Total Item Terjual', recap.summary.total_items_sold],
    ['Rata-rata Transaksi (AOV)', recap.summary.average_order_value],
    ['Jam Ramai (Peak Hour)', recap.summary.peak_hour],
    [],
    ['METODE PEMBAYARAN', 'Jumlah Transaksi', 'Nominal'],
    ...recap.payment_breakdown.map((p) => [p.method, p.order_count, p.total_amount]),
    [],
    ['PENJUALAN PER KATEGORI', 'Qty Terjual', 'Pendapatan', 'Persentase (%)'],
    ...recap.category_breakdown.map((c) => [c.category_name, c.qty_sold, c.revenue, c.percentage]),
    [],
    ['PRODUCT MIX (ITEM TERJUAL)', 'Kategori', 'Qty Terjual', 'Pendapatan'],
    ...recap.item_breakdown.map((it) => [it.name, it.category_name, it.qty_sold, it.revenue]),
  ]

  const csv = `\uFEFF${rows.map((r) => r.map(csvEscape).join(',')).join('\r\n')}`
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `rekap-harian-${recap.date}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function DailyRecapPage() {
  const [date, setDate] = useState(() => getTodayDateInput(0))
  const todayDate = getTodayDateInput(0)
  const yesterdayDate = getTodayDateInput(-1)

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['daily-recap', date],
    queryFn: () => getDailyRecap(date),
  })

  const visibleHours = (data?.hourly_breakdown ?? []).filter(
    (h) => (h.hour >= 8 && h.hour <= 22) || h.order_count > 0,
  )

  const maxHourlyRevenue = Math.max(
    0,
    ...visibleHours.map((h) => h.revenue),
  )

  const hourlyChartData = visibleHours.map((hb) => ({
    key: String(hb.hour),
    label: hb.label,
    value: hb.revenue,
    secondaryLabel: `${hb.order_count} transaksi`,
    isHighlighted: maxHourlyRevenue > 0 && hb.revenue === maxHourlyRevenue,
  }))

  const categoryChartData = (data?.category_breakdown ?? []).map((cat) => ({
    key: cat.category_name,
    label: cat.category_name,
    sublabel: `${cat.qty_sold} item`,
    value: cat.revenue,
    percentage: cat.percentage,
  }))

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
            Rekap harian
          </h1>
          <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
            Ringkasan penjualan harian (WIB).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            aria-pressed={date === todayDate}
            onClick={() => setDate(todayDate)}
            className={`inline-flex min-h-[44px] items-center rounded-xl px-4 text-xs font-semibold transition-colors ${
              date === todayDate
                ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Hari ini
          </button>
          <button
            type="button"
            aria-pressed={date === yesterdayDate}
            onClick={() => setDate(yesterdayDate)}
            className={`inline-flex min-h-[44px] items-center rounded-xl px-4 text-xs font-semibold transition-colors ${
              date === yesterdayDate
                ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Kemarin
          </button>
          <label htmlFor="recap-date" className="sr-only">
            Tanggal rekapan
          </label>
          <input
            id="recap-date"
            type="date"
            value={date}
            onChange={(e) => {
              if (e.target.value) setDate(e.target.value)
            }}
            className="min-h-[44px] rounded-xl bg-[var(--bg-surface)] px-4 text-sm text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] focus:ring-[var(--focus-ring)]"
          />
          {data && (
            <>
              <button
                type="button"
                onClick={() => downloadRecapCsv(data)}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
              >
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-semibold text-[var(--brand-on-primary)] hover:bg-[var(--brand-primary-hover)]"
              >
                Cetak rekap
              </button>
            </>
          )}
        </div>
      </div>

      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-5">
          <div className="h-5 w-72 animate-pulse rounded bg-[var(--bg-subtle)]" />
          <div className="grid gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((slot) => (
              <div key={slot} className="space-y-2">
                <div className="h-3.5 w-24 animate-pulse rounded bg-[var(--bg-subtle)]" />
                <div className="h-7 w-32 animate-pulse rounded-md bg-[var(--bg-subtle-hover)]" />
                <div className="h-3 w-28 animate-pulse rounded bg-[var(--bg-subtle)]" />
              </div>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="h-64 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />
            <div className="h-64 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />
          </div>
          <span className="sr-only">Memuat rekapan harian...</span>
        </div>
      ) : isError || !data ? (
        <ErrorState
          title="Gagal memuat rekapan harian"
          message={error instanceof Error ? error.message : 'Terjadi kesalahan.'}
          actionLabel="Muat ulang"
          onAction={() => {
            void refetch()
          }}
        />
      ) : (
        <>
          {/* Flat Report Metadata Strip (no redundant card box) */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[var(--border-subtle)] py-2.5 text-xs text-[var(--ink-secondary)]">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <span>
                Tanggal laporan:{' '}
                <strong className="font-semibold text-[var(--ink-primary)]">{data.date}</strong>
              </span>
              <span>
                Zona waktu:{' '}
                <strong className="font-semibold text-[var(--ink-primary)]">{data.timezone}</strong>
              </span>
              <span>
                Operator:{' '}
                <strong className="font-semibold text-[var(--ink-primary)]">
                  {data.generated_by || '-'}
                </strong>
              </span>
            </div>
            <span>
              Diperbarui: {formatDateTime(data.generated_at)}
              {isFetching ? ' (menyegarkan...)' : ''}
            </span>
          </div>

          {/* Unified KPI Metric Strip (replaces 4 separate identical cards) */}
          <section
            aria-label="Ringkasan angka harian"
            className="grid divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
          >
            <div className="p-5 sm:border-b sm:border-r sm:border-[var(--border-subtle)] lg:border-b-0 lg:border-r-0">
              <p className="text-xs font-semibold text-[var(--ink-secondary)]">
                Total penjualan
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-[-0.02em] text-[var(--status-success-ink)]">
                {formatRupiah(data.summary.gross_sales)}
              </p>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                Bersih: {formatRupiah(data.summary.net_sales)}
              </p>
            </div>

            <div className="p-5 sm:border-b sm:border-[var(--border-subtle)] lg:border-b-0">
              <p className="text-xs font-semibold text-[var(--ink-secondary)]">Transaksi dibayar</p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-[-0.02em] text-[var(--ink-primary)]">
                {data.summary.paid_orders}
              </p>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                {data.summary.completed_orders} selesai, {data.summary.in_progress_orders} diproses
              </p>
            </div>

            <div className="p-5 sm:border-r sm:border-[var(--border-subtle)] lg:border-r-0">
              <p className="text-xs font-semibold text-[var(--ink-secondary)]">
                Rata-rata transaksi
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-[-0.02em] text-[var(--brand-accent-ink)]">
                {formatRupiah(data.summary.average_order_value)}
              </p>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                Jam ramai: {data.summary.peak_hour}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-semibold text-[var(--ink-secondary)]">Total item terjual</p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-[-0.02em] text-[var(--ink-primary)]">
                {data.summary.total_items_sold}
              </p>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                Batal/kedaluwarsa: {data.summary.cancelled_or_expired_orders}
              </p>
            </div>
          </section>

          {/* Payment Tender & Void/Expired Summary */}
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
                Metode pembayaran
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-secondary)]">
                      <th scope="col" className="py-2.5 pr-4">
                        Metode
                      </th>
                      <th scope="col" className="py-2.5 pr-4 text-right">
                        Transaksi
                      </th>
                      <th scope="col" className="py-2.5 text-right">
                        Nominal
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {data.payment_breakdown.map((p) => (
                      <tr key={p.method}>
                        <td className="py-3 pr-4 font-medium text-[var(--ink-primary)]">
                          {p.method}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums text-[var(--ink-secondary)]">
                          {p.order_count}
                        </td>
                        <td className="py-3 text-right font-semibold tabular-nums text-[var(--ink-primary)]">
                          {formatRupiah(p.total_amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
                Ringkasan operasional &amp; pembatalan
              </h2>
              <dl className="mt-4 divide-y divide-[var(--border-subtle)] text-sm">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[var(--ink-secondary)]">Pesanan kedaluwarsa / dibatalkan</dt>
                  <dd className="font-semibold tabular-nums text-[var(--status-danger-ink)]">
                    {data.summary.cancelled_or_expired_orders} pesanan
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[var(--ink-secondary)]">Nominal kedaluwarsa / dibatalkan</dt>
                  <dd className="font-semibold tabular-nums text-[var(--status-danger-ink)]">
                    {formatRupiah(data.summary.lost_revenue)}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[var(--ink-secondary)]">Menunggu pembayaran</dt>
                  <dd className="font-semibold tabular-nums text-[var(--ink-primary)]">
                    {data.summary.pending_payment_orders} pesanan
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* Category Breakdown & Hourly Distribution (Bklit UI Charts) */}
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
                Penjualan per kategori
              </h2>
              {categoryChartData.length === 0 ? (
                <div className="mt-4">
                  <EmptyState title="Belum ada penjualan kategori" />
                </div>
              ) : (
                <div className="mt-4">
                  <BklitHorizontalBarChart
                    data={categoryChartData}
                    formatValue={formatRupiah}
                    ariaLabel="Grafik penjualan per kategori"
                  />
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
                Distribusi penjualan per jam
              </h2>
              {data.summary.paid_orders === 0 ? (
                <div className="mt-4">
                  <EmptyState title="Belum ada transaksi per jam" />
                </div>
              ) : (
                <div className="mt-4">
                  <BklitBarChart
                    data={hourlyChartData}
                    formatValue={formatRupiah}
                    formatAxisTick={formatCompactRupiah}
                    ariaLabel="Grafik distribusi penjualan per jam"
                  />
                </div>
              )}
            </div>
          </section>

          {/* Product Mix (Item Breakdown) & Table Performance */}
          <section className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-2">
              <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
                Penjualan per menu
              </h2>
              {data.item_breakdown.length === 0 ? (
                <div className="mt-4">
                  <EmptyState title="Belum ada item terjual pada tanggal ini" />
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-secondary)]">
                        <th scope="col" className="py-2.5 pr-3">
                          #
                        </th>
                        <th scope="col" className="py-2.5 pr-4">
                          Menu
                        </th>
                        <th scope="col" className="py-2.5 pr-4">
                          Kategori
                        </th>
                        <th scope="col" className="py-2.5 pr-4 text-right">
                          Terjual
                        </th>
                        <th scope="col" className="py-2.5 text-right">
                          Pendapatan
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {data.item_breakdown.map((item, idx) => (
                        <tr key={`${item.menu_item_id}-${item.name}`}>
                          <td className="py-2.5 pr-3 text-xs tabular-nums text-[var(--ink-secondary)]">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 pr-4 font-medium text-[var(--ink-primary)]">
                            {item.name}
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-[var(--ink-secondary)]">
                            {item.category_name}
                          </td>
                          <td className="py-2.5 pr-4 text-right font-semibold tabular-nums text-[var(--ink-primary)]">
                            {item.qty_sold}
                          </td>
                          <td className="py-2.5 text-right font-semibold tabular-nums text-[var(--ink-primary)]">
                            {formatRupiah(item.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--ink-primary)]">
                Performa meja
              </h2>
              {data.table_breakdown.length === 0 ? (
                <div className="mt-4">
                  <EmptyState title="Belum ada transaksi meja" />
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-secondary)]">
                        <th scope="col" className="py-2.5 pr-3">
                          Meja
                        </th>
                        <th scope="col" className="py-2.5 pr-3 text-right">
                          Trx
                        </th>
                        <th scope="col" className="py-2.5 text-right">
                          Pendapatan
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {data.table_breakdown.map((tbl) => (
                        <tr key={tbl.table_number}>
                          <td className="py-2.5 pr-3 font-medium text-[var(--ink-primary)]">
                            Meja {tbl.table_number}
                          </td>
                          <td className="py-2.5 pr-3 text-right tabular-nums text-[var(--ink-secondary)]">
                            {tbl.order_count}
                          </td>
                          <td className="py-2.5 text-right font-semibold tabular-nums text-[var(--ink-primary)]">
                            {formatRupiah(tbl.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
