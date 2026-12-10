import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { WriteContext } from './writeContext.js'
import { isWriteConfigured, writeToSheet, WriteError } from '../utils/sheetWrite.js'

function Toast({ toast }) {
  const isError = toast.tone === 'error'
  return (
    <motion.div
      key={toast.id}
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ type: 'spring', stiffness: 420, damping: 46, mass: 0.8 }}
      role={isError ? 'alert' : 'status'}
      className={`font-dm-sans pointer-events-auto flex max-w-[min(92vw,26rem)] items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium shadow-lg backdrop-blur-xl ${
        isError
          ? 'border-negative/40 bg-negative/15 text-negative'
          : 'border-primary/30 bg-primary/15 text-primary'
      }`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0">
        {isError ? (
          <path d="M12 8v5M12 16.5h.01M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
      <span>{toast.message}</span>
    </motion.div>
  )
}

/**
 * Owns the single write path for the app: runs the action, refetches sheet data on success,
 * and shows a toast. Failures resolve (never throw) so forms keep what the user typed.
 * @param {{ onWritten: () => void, children: import('react').ReactNode }} props
 */
export function WriteProvider({ onWritten, children }) {
  const [toast, setToast] = useState(/** @type {{ id: number, tone: 'success' | 'error', message: string } | null} */ (null))
  const [pendingCount, setPendingCount] = useState(0)
  const timer = useRef(/** @type {ReturnType<typeof setTimeout> | null} */ (null))
  const nextId = useRef(0)

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const show = useCallback((tone, message) => {
    if (timer.current) clearTimeout(timer.current)
    nextId.current += 1
    setToast({ id: nextId.current, tone, message })
    timer.current = setTimeout(() => setToast(null), tone === 'error' ? 6000 : 3000)
  }, [])

  const write = useCallback(
    async (action, payload, opts = {}) => {
      setPendingCount((n) => n + 1)
      try {
        const data = await writeToSheet(action, payload)
        onWritten()
        if (opts.successMessage !== null) show('success', opts.successMessage ?? 'Saved')
        return { ok: true, data }
      } catch (e) {
        const err = e instanceof WriteError ? e : new WriteError("Couldn't save that change. Try again.")
        if (opts.toastErrors !== false) show('error', err.message)
        return { ok: false, error: err.message, code: err.code }
      } finally {
        setPendingCount((n) => n - 1)
      }
    },
    [onWritten, show],
  )

  const value = useMemo(
    () => ({ write, pending: pendingCount > 0, configured: isWriteConfigured() }),
    [write, pendingCount],
  )

  return (
    <WriteContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center"
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5.5rem)' }}
      >
        <AnimatePresence mode="wait">{toast ? <Toast toast={toast} /> : null}</AnimatePresence>
      </div>
    </WriteContext.Provider>
  )
}
