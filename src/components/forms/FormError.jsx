import { motion, useReducedMotion } from 'framer-motion'

/**
 * Inline error that gives a small horizontal shake when it appears (V3 ME-06). Remounts on a new message,
 * so a repeated failure shakes again. With reduced motion it just fades in.
 * @param {{ children: import('react').ReactNode, className?: string }} props
 */
export function FormError({ children, className = '' }) {
  const reduced = useReducedMotion()
  return (
    <motion.p
      key={typeof children === 'string' ? children : undefined}
      role="alert"
      initial={reduced ? { opacity: 0 } : { x: 0 }}
      animate={reduced ? { opacity: 1 } : { x: [0, -6, 6, -4, 4, 0] }}
      transition={{ duration: reduced ? 0.15 : 0.35, ease: 'easeOut' }}
      className={`font-dm-sans text-xs text-negative ${className}`}
    >
      {children}
    </motion.p>
  )
}
