import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { inputClass } from './FormControls.jsx'

const MAX_LIST_PX = 264
const GAP = 6

/**
 * Styled replacement for the native <select>, so it looks the same on macOS and iOS.
 * The list is rendered in a portal (so a scrolling sheet can't clip it) and positioned from the
 * trigger; it flips above when there is no room below, and closes if anything scrolls.
 * @param {{
 *   options: { id: string, label: string, accent?: boolean }[],
 *   value: string,
 *   onChange: (id: string) => void,
 *   placeholder?: string,
 *   disabled?: boolean,
 * }} props
 */
export function Select({ options, value, onChange, placeholder = 'Choose…', disabled }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [rect, setRect] = useState(/** @type {{ left: number, width: number, top?: number, bottom?: number, maxH: number } | null} */ (null))
  const btnRef = useRef(/** @type {HTMLButtonElement | null} */ (null))
  const listId = useId()
  // Looked up by id rather than a ref: framer's AnimatePresence reads a direct child's ref, which warns on React 18.
  const listEl = useCallback(() => document.getElementById(listId), [listId])

  const selectedIndex = options.findIndex((o) => o.id === value)
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null

  const openList = useCallback(() => {
    const el = btnRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    // Space is measured against the visible area, so an open on-screen keyboard counts as the bottom edge.
    const vv = window.visualViewport
    const vh = window.innerHeight
    const visibleTop = vv ? vv.offsetTop : 0
    const visibleBottom = vv ? vv.offsetTop + vv.height : vh
    const below = visibleBottom - r.bottom - GAP - 12
    const above = r.top - visibleTop - GAP - 12
    const flip = below < Math.min(MAX_LIST_PX, options.length * 44 + 8) && above > below
    setRect(
      flip
        ? { left: r.left, width: r.width, bottom: vh - r.top + GAP, maxH: Math.min(MAX_LIST_PX, above) }
        : { left: r.left, width: r.width, top: r.bottom + GAP, maxH: Math.min(MAX_LIST_PX, below) },
    )
    setActive(Math.max(0, selectedIndex))
    setOpen(true)
  }, [options.length, selectedIndex])

  const close = useCallback(() => setOpen(false), [])

  const choose = useCallback(
    (id) => {
      onChange(id)
      setOpen(false)
      btnRef.current?.focus()
    },
    [onChange],
  )

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (e) => {
      const t = /** @type {Node} */ (e.target)
      if (btnRef.current?.contains(t) || listEl()?.contains(t)) return
      close()
    }
    const onScroll = (e) => {
      if (listEl()?.contains(/** @type {Node} */ (e.target))) return
      close()
    }
    // Capture + stopPropagation so Escape closes only the list, not the sheet underneath.
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        close()
        btnRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', close)
    }
  }, [open, close, listEl])

  useEffect(() => {
    if (open) listEl()?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active, listEl])

  const onKeyDown = (e) => {
    if (disabled) return
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        openList()
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(options.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Home') {
      e.preventDefault()
      setActive(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      setActive(options.length - 1)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (options[active]) choose(options[active].id)
    } else if (e.key === 'Tab') {
      close()
    }
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        className={`${inputClass} flex items-center justify-between gap-3 pr-4 text-left ${open ? 'border-primary' : ''}`}
      >
        <span className={`truncate ${selected ? 'text-ink' : 'text-ink-faint'}`}>{selected ? selected.label : placeholder}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className="shrink-0 text-ink-faint"
          style={{ transition: 'transform 0.18s', transform: open ? 'rotate(180deg)' : 'none' }}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {createPortal(
        <AnimatePresence>
          {open && rect ? (
            <motion.div
              key="list"
              id={listId}
              role="listbox"
              initial={{ opacity: 0, y: rect.top !== undefined ? -4 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="fixed z-[90] overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface p-1 shadow-2xl"
              style={{ left: rect.left, width: rect.width, top: rect.top, bottom: rect.bottom, maxHeight: rect.maxH }}
            >
              {options.map((o, i) => {
                const isSel = o.id === value
                return (
                  <div
                    key={o.id}
                    data-index={i}
                    role="option"
                    aria-selected={isSel}
                    onPointerEnter={() => setActive(i)}
                    onClick={() => choose(o.id)}
                    className={`font-dm-sans flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-[15px] ${
                      o.accent ? 'text-primary' : 'text-ink'
                    } ${i === active ? 'bg-surface-1' : ''}`}
                  >
                    <span className="truncate">{o.label}</span>
                    {isSel ? (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-primary">
                        <path d="m5 12.5 4.5 4.5L19 7.5" />
                      </svg>
                    ) : null}
                  </div>
                )
              })}
            </motion.div>
          ) : null}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}
