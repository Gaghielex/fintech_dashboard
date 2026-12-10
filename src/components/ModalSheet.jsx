import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useWrite } from '../context/useWrite.js'
import { SPRING } from '../utils/motion.js'

function Sheet({ onClose, labelledBy, children }) {
  const { pending } = useWrite()

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !pending) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, pending])

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <div
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        onClick={() => { if (!pending) onClose() }}
        aria-hidden
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border border-white/10 bg-surface px-5 pb-6 pt-5 shadow-2xl sm:rounded-3xl"
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
        initial={{ y: 48, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={SPRING.soft}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}

/**
 * Bottom sheet on mobile, centred card on wider screens. Rendered in a portal so ancestor
 * transforms can't trap its fixed positioning. Children mount only while open, so their
 * state resets on every open.
 * @param {{ open: boolean, onClose: () => void, labelledBy: string, children: import('react').ReactNode }} props
 */
export function ModalSheet({ open, onClose, labelledBy, children }) {
  return createPortal(
    <AnimatePresence>
      {open ? <Sheet key="sheet" onClose={onClose} labelledBy={labelledBy}>{children}</Sheet> : null}
    </AnimatePresence>,
    document.body,
  )
}
