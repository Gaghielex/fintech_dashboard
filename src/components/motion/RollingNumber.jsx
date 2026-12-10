import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'framer-motion'
import { DURATION, EASE_OUT } from '../../utils/motion.js'

/**
 * A number that rolls to its new value when `value` changes (V3 ME-06). The first render shows the value
 * as is, so nothing counts up on load. With reduced motion it simply swaps.
 * @param {{ value: number, format: (n: number) => string }} props
 */
export function RollingNumber({ value, format }) {
  const reduced = useReducedMotion()
  const formatRef = useRef(format)
  const shown = useRef(value)
  const [text, setText] = useState(() => format(value))

  useEffect(() => {
    formatRef.current = format
  })

  useEffect(() => {
    if (reduced) {
      shown.current = value
      return undefined
    }
    if (shown.current === value) return undefined
    const controls = animate(shown.current, value, {
      duration: DURATION.slow + 0.2,
      ease: EASE_OUT,
      onUpdate: (v) => {
        shown.current = v
        setText(formatRef.current(v))
      },
      onComplete: () => {
        shown.current = value
        setText(formatRef.current(value))
      },
    })
    return () => controls.stop()
  }, [value, reduced])

  return <>{reduced ? format(value) : text}</>
}
