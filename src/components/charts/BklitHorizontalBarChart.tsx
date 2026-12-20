import { scaleLinear } from 'd3-scale'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

export interface BklitHorizontalDatum {
  key: string
  label: string
  sublabel: string
  value: number
  percentage: number
}

interface BklitHorizontalBarChartProps {
  data: BklitHorizontalDatum[]
  formatValue: (value: number) => string
  ariaLabel: string
}

/**
 * Bklit UI-inspired horizontal bar chart built with d3-scale + Motion.
 * Highlights hovered/focused category rows with smooth width springs and tabular readouts.
 */
export function BklitHorizontalBarChart({
  data,
  formatValue,
  ariaLabel,
}: BklitHorizontalBarChartProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null)

  const widthScale = useMemo(() => {
    const maxPct = Math.max(1, ...data.map((d) => d.percentage))
    return scaleLinear().domain([0, maxPct]).range([0, 100])
  }, [data])

  return (
    <div role="list" aria-label={ariaLabel} className="space-y-3" onMouseLeave={() => setActiveKey(null)}>
      {data.map((item, idx) => {
        const isSelected = activeKey === item.key
        const isDimmed = activeKey !== null && !isSelected
        const barPct = Math.max(item.value > 0 ? 4 : 0, Math.min(100, widthScale(item.percentage)))

        return (
          <div
            key={item.key}
            role="listitem"
            tabIndex={0}
            onMouseEnter={() => setActiveKey(item.key)}
            onFocus={() => setActiveKey(item.key)}
            onBlur={() => setActiveKey(null)}
            className={`space-y-1.5 rounded-xl px-2 py-1.5 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
              isDimmed ? 'opacity-45' : 'opacity-100'
            } ${isSelected ? 'bg-[var(--bg-subtle)]' : ''}`}
          >
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium text-[var(--ink-primary)]">
                {item.label}{' '}
                <span className="text-xs font-normal text-[var(--ink-secondary)]">
                  ({item.sublabel})
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-[var(--ink-primary)]">
                {formatValue(item.value)}{' '}
                <span className="text-xs font-normal text-[var(--ink-secondary)]">
                  ({item.percentage.toFixed(1)}%)
                </span>
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${barPct}%` }}
                transition={{
                  type: 'spring',
                  stiffness: 280,
                  damping: 28,
                  delay: Math.min(idx * 0.04, 0.24),
                }}
                className="h-full rounded-full"
                style={{
                  backgroundColor:
                    idx === 0 ? 'var(--brand-primary)' : 'var(--brand-accent)',
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
