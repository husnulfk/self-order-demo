import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'

interface AnimatedNumberProps {
  value: string | number
  className?: string
}

function parseNumericValue(value: string | number): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const digits = value.replace(/[^0-9-]/g, '')
  if (!digits) return null
  const parsed = Number(digits)
  return Number.isFinite(parsed) ? parsed : null
}

const numberVariants = {
  enter: (direction: number) => ({
    y: direction >= 0 ? 8 : -8,
    opacity: 0,
  }),
  center: {
    y: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    y: direction >= 0 ? -8 : 8,
    opacity: 0,
  }),
}

/**
 * Direction-aware numeric counter for live totals and quantities.
 * Slides upward when incrementing and downward when decrementing,
 * keeping tabular numerals aligned with zero layout shift.
 */
export function AnimatedNumber({ value, className = '' }: AnimatedNumberProps) {
  const key = String(value)
  const numericValue = parseNumericValue(value)
  const [prevNumeric, setPrevNumeric] = useState<number | null>(numericValue)
  const [direction, setDirection] = useState<number>(1)

  if (numericValue !== prevNumeric) {
    if (numericValue !== null && prevNumeric !== null) {
      setDirection(numericValue >= prevNumeric ? 1 : -1)
    }
    setPrevNumeric(numericValue)
  }

  return (
    <span className={`relative inline-flex overflow-hidden tabular-nums ${className}`}>
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.span
          key={key}
          custom={direction}
          variants={numberVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
