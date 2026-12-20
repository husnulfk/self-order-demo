import { scaleBand, scaleLinear } from 'd3-scale'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

export interface BklitBarDatum {
  key: string
  label: string
  value: number
  secondaryLabel: string
  isHighlighted?: boolean
}

interface BklitBarChartProps {
  data: BklitBarDatum[]
  formatValue: (value: number) => string
  formatAxisTick?: (value: number) => string
  ariaLabel: string
  height?: number
}

/**
 * Bklit UI-inspired composable vertical BarChart built with d3-scale + Motion.
 * Supports keyboard/pointer hover tooltips, peak highlight, semantic tenant tokens,
 * and a clean accessible summary for print/screen readers.
 */
export function BklitBarChart({
  data,
  formatValue,
  formatAxisTick = formatValue,
  ariaLabel,
  height = 230,
}: BklitBarChartProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null)

  const chartWidth = 560
  const margin = { top: 18, right: 12, bottom: 28, left: 56 }
  const innerWidth = chartWidth - margin.left - margin.right
  const innerHeight = height - margin.top - margin.bottom

  const { xScale, yScale, ticks } = useMemo(() => {
    const maxVal = Math.max(1, ...data.map((d) => d.value))
    const x = scaleBand<string>()
      .domain(data.map((d) => d.key))
      .range([0, innerWidth])
      .padding(0.28)
    const y = scaleLinear().domain([0, maxVal]).nice(4).range([innerHeight, 0])
    return {
      xScale: x,
      yScale: y,
      ticks: y.ticks(4),
    }
  }, [data, innerWidth, innerHeight])

  const activeDatum =
    data.find((d) => d.key === activeKey) ??
    data.find((d) => d.isHighlighted && d.value > 0) ??
    null

  const xTickStep = data.length > 12 ? 2 : 1

  return (
    <div className="space-y-3">
      {/* Interactive readout strip (Bklit tooltip-style header) */}
      <div className="flex min-h-[28px] flex-wrap items-baseline justify-between gap-2 text-xs">
        {activeDatum ? (
          <>
            <span className="font-semibold text-[var(--ink-primary)]">
              Pukul {activeDatum.label}
              {activeDatum.isHighlighted ? ' (Jam ramai)' : ''}
            </span>
            <span className="font-bold tabular-nums text-[var(--brand-primary)]">
              {formatValue(activeDatum.value)}{' '}
              <span className="font-medium text-[var(--ink-secondary)]">
                ({activeDatum.secondaryLabel})
              </span>
            </span>
          </>
        ) : (
          <span className="text-[var(--ink-secondary)]">
            Arahkan kursor atau sentuh batang untuk detail jam.
          </span>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          role="img"
          aria-label={ariaLabel}
          viewBox={`0 0 ${chartWidth} ${height}`}
          className="h-auto w-full min-w-[360px] select-none overflow-visible"
          onMouseLeave={() => setActiveKey(null)}
        >
          <g transform={`translate(${margin.left}, ${margin.top})`}>
            {/* Subtle horizontal reference ticks */}
            {ticks.map((tick) => {
              const yPos = yScale(tick)
              return (
                <g key={tick} transform={`translate(0, ${yPos})`}>
                  <line
                    x1={0}
                    x2={innerWidth}
                    stroke="var(--border-subtle)"
                    strokeDasharray={tick === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={-8}
                    dy="0.32em"
                    textAnchor="end"
                    className="fill-[var(--ink-secondary)] text-[10px] font-medium tabular-nums"
                  >
                    {formatAxisTick(tick)}
                  </text>
                </g>
              )
            })}

            {/* Animated bars */}
            {data.map((datum, idx) => {
              const barX = xScale(datum.key) ?? 0
              const barW = xScale.bandwidth()
              const barY = yScale(datum.value)
              const barH = Math.max(datum.value > 0 ? 3 : 0, innerHeight - barY)
              const isSelected = activeKey === datum.key
              const isDimmed = activeKey !== null && !isSelected

              const fillColor = datum.isHighlighted
                ? 'var(--brand-accent)'
                : isSelected
                  ? 'var(--brand-primary)'
                  : 'var(--status-success-ink)'

              return (
                <g
                  key={datum.key}
                  transform={`translate(${barX}, 0)`}
                  onMouseEnter={() => setActiveKey(datum.key)}
                  onFocus={() => setActiveKey(datum.key)}
                  onClick={() => setActiveKey(datum.key)}
                  tabIndex={0}
                  role="button"
                  aria-label={`Pukul ${datum.label}: ${formatValue(datum.value)}, ${datum.secondaryLabel}`}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Full-height invisible hit target for easy hover/tap */}
                  <rect
                    x={-2}
                    y={0}
                    width={barW + 4}
                    height={innerHeight}
                    fill="transparent"
                  />

                  <motion.rect
                    x={0}
                    width={barW}
                    rx={Math.min(6, barW / 2)}
                    initial={{ y: innerHeight, height: 0, opacity: 0.6 }}
                    animate={{
                      y: innerHeight - barH,
                      height: barH,
                      opacity: isDimmed ? 0.35 : 1,
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: 320,
                      damping: 28,
                      delay: Math.min(idx * 0.015, 0.2),
                    }}
                    fill={fillColor}
                  />

                  {idx % xTickStep === 0 && (
                    <text
                      x={barW / 2}
                      y={innerHeight + 18}
                      textAnchor="middle"
                      className={`text-[10px] tabular-nums ${
                        isSelected || datum.isHighlighted
                          ? 'fill-[var(--ink-primary)] font-bold'
                          : 'fill-[var(--ink-secondary)] font-medium'
                      }`}
                    >
                      {datum.label.slice(0, 2)}
                    </text>
                  )}
                </g>
              )
            })}
          </g>
        </svg>
      </div>
    </div>
  )
}
