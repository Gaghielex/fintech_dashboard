import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useWrite } from '../context/useWrite.js'
import { SPRING } from '../utils/motion.js'

/**
 * The area a sheet is laid out in. When `followKeyboard` is true it is the visible area, which shrinks while the
 * on-screen keyboard is open (so the sheet sits above it). When false it is the full screen and ignores the keyboard,
 * so the keyboard slides over the sheet and nothing in it moves.
 */
function useSheetViewport(followKeyboard) {
  const read = () => {
    const vv = window.visualViewport
    return followKeyboard && vv ? { height: vv.height, top: vv.offsetTop } : { height: window.innerHeight, top: 0 }
  }
  const [vp, setVp] = useState(read)
  useEffect(() => {
    const vv = followKeyboard ? window.visualViewport : null
    const update = () => setVp(read())
    vv?.addEventListener('resize', update)
    vv?.addEventListener('scroll', update)
    window.addEventListener('resize', update)
    return () => {
      vv?.removeEventListener('resize', update)
      vv?.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read is recreated each render but only depends on followKeyboard
  }, [followKeyboard])
  return vp
}

let lockCount = 0
let lockedScrollY = 0

/** Freeze the page behind a sheet so scrolling inside it can never scroll or pull-to-refresh the page. */
function useBodyScrollLock() {
  useEffect(() => {
    const body = document.body
    if (lockCount === 0) {
      lockedScrollY = window.scrollY
      body.style.position = 'fixed'
      body.style.top = `-${lockedScrollY}px`
      body.style.left = '0'
      body.style.right = '0'
      body.style.width = '100%'
      document.documentElement.dataset.modalOpen = 'true'
    }
    lockCount += 1
    return () => {
      lockCount -= 1
      if (lockCount === 0) {
        body.style.position = ''
        body.style.top = ''
        body.style.left = ''
        body.style.right = ''
        body.style.width = ''
        delete document.documentElement.dataset.modalOpen
        window.scrollTo(0, lockedScrollY)
      }
    }
  }, [])
}

function Sheet({ onClose, labelledBy, tall, top, overlayKeyboard, children }) {
  const { pending } = useWrite()
  const vp = useSheetViewport(!overlayKeyboard)
  useBodyScrollLock()

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !pending) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, pending])

  // A tall sheet fills the visible screen (above the keyboard when it is open); a regular one only grows to fit.
  // `top` is a compact card anchored to the top of the screen: it keeps its place when the keyboard opens, so
  // controls inside it never jump. Both variants stay clear of the status bar / notch.
  const panelStyle = top
    ? { maxHeight: 'calc(100% - 0.75rem)' }
    : tall
      ? { height: Math.min(vp.height - 12, 820), maxHeight: 'calc(100% - env(safe-area-inset-top, 0px) - 8px)' }
      : { maxHeight: Math.min(vp.height - 16, vp.height * 0.92) }

  return (
    <motion.div
      className={`fixed inset-x-0 z-[70] flex justify-center ${top ? 'items-start px-3' : 'items-end sm:items-center'}`}
      style={{ top: vp.top, height: vp.height, paddingTop: top ? 'max(0.75rem, env(safe-area-inset-top))' : undefined }}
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
        className={`relative flex w-full max-w-md flex-col overflow-hidden border border-white/10 bg-surface shadow-2xl ${
          top ? 'rounded-3xl' : 'rounded-t-3xl sm:rounded-3xl'
        }`}
        style={panelStyle}
        initial={{ y: top ? -24 : 48, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: top ? -16 : 32, opacity: 0 }}
        transition={SPRING.soft}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain px-5 pt-5">
          {/* No bottom padding on a tall sheet: its sticky footer must sit flush with the bottom edge. */}
          <div
            className="flex min-h-full min-w-0 flex-col"
            style={tall ? undefined : { paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
          >
            {children}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

/**
 * Bottom sheet on mobile, centred card on wider screens. Rendered in a portal so ancestor
 * transforms can't trap its fixed positioning. Children mount only while open, so their
 * state resets on every open. It follows the visible viewport, so the on-screen keyboard never
 * covers it, and it locks the page behind it. `tall` makes it fill the visible screen; `top` (unused for now) is a
 * compact card pinned to the top of the screen.
 * With `overlayKeyboard` the sheet keeps its full size and the keyboard simply covers its lower part.
 * @param {{ open: boolean, onClose: () => void, labelledBy: string, tall?: boolean, top?: boolean, overlayKeyboard?: boolean, children: import('react').ReactNode }} props
 */
export function ModalSheet({ open, onClose, labelledBy, tall = false, top = false, overlayKeyboard = false, children }) {
  return createPortal(
    <AnimatePresence>
      {open ? <Sheet key="sheet" onClose={onClose} labelledBy={labelledBy} tall={tall} top={top} overlayKeyboard={overlayKeyboard}>{children}</Sheet> : null}
    </AnimatePresence>,
    document.body,
  )
}
