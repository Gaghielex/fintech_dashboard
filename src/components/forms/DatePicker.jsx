import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { inputClass } from './FormControls.jsx'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const POP_W = 304
const POP_H = 392
const GAP = 6

const pad = (n) => String(n).padStart(2, '0')
const ymd = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`

function parse(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '')
  return m ? { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null
}

function todayLocal() {
  const n = new Date()
  return ymd(n.getFullYear(), n.getMonth(), n.getDate())
}

function formatShort(s) {
  const p = parse(s)
  return p ? `${p.d} ${MONTHS[p.m].slice(0, 3)} ${p.y}` : ''
}

function Chevron({ dir, double }) {
  const d = dir === 'left' ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'
  const d2 = dir === 'left' ? 'm11 6-6 6 6 6' : 'm13 6 6 6-6 6'
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {double ? (
        <>
          <path d={d2} />
          <path d={dir === 'left' ? 'm19 6-6 6 6 6' : 'm5 6 6 6-6 6'} />
        </>
      ) : (
        <path d={d} />
      )}
    </svg>
  )
}

/**
 * App-styled date picker that replaces the native iOS/Android one. Values are YYYY-MM-DD strings.
 * The calendar opens in a portal (so a scrolling sheet can't clip it), flips above when there's no room,
 * starts weeks on Monday, and closes on a tap outside or Escape (Escape closes only the calendar).
 * @param {{
 *   value: string,
 *   onChange: (ymd: string) => void,
 *   min?: string,
 *   placeholder?: string,
 *   disabled?: boolean,
 *   clearable?: boolean,
 * }} props
 */
export function DatePicker({ value, onChange, min, placeholder = 'Choose a date', disabled, clearable = false }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState({ y: 2026, m: 0 })
  const [pos, setPos] = useState(/** @type {{ left: number, top?: number, bottom?: number, width: number } | null} */ (null))
  const btnRef = useRef(/** @type {HTMLButtonElement | null} */ (null))
  const popId = useId()
  const popEl = useCallback(() => document.getElementById(popId), [popId])
  const today = todayLocal()

  const openCal = useCallback(() => {
    const el = btnRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const vv = window.visualViewport
    const visibleTop = vv ? vv.offsetTop : 0
    const visibleBottom = vv ? vv.offsetTop + vv.height : window.innerHeight
    const width = Math.min(Math.max(r.width, POP_W), window.innerWidth - 16)
    const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8)
    const below = visibleBottom - r.bottom - GAP - 8
    const above = r.top - visibleTop - GAP - 8
    const flip = below < POP_H && above > below
    setPos(flip ? { left, width, bottom: window.innerHeight - r.top + GAP } : { left, width, top: r.bottom + GAP })
    const p = parse(value) ?? parse(min) ?? parse(today)
    setView({ y: p.y, m: p.m })
    setOpen(true)
  }, [value, min, today])

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (e) => {
      const t = /** @type {Node} */ (e.target)
      if (btnRef.current?.contains(t) || popEl()?.contains(t)) return
      setOpen(false)
    }
    const onScroll = (e) => {
      if (popEl()?.contains(/** @type {Node} */ (e.target))) return
      setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        setOpen(false)
        btnRef.current?.focus()
      }
    }
    const close = () => setOpen(false)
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
  }, [open, popEl])

  // Monday-first grid for the viewed month, with leading and trailing days from neighbouring months.
  const cells = useMemo(() => {
    const first = new Date(view.y, view.m, 1)
    const lead = (first.getDay() + 6) % 7
    const daysIn = new Date(view.y, view.m + 1, 0).getDate()
    const out = []
    for (let i = 0; i < 42; i++) {
      const dt = new Date(view.y, view.m, 1 - lead + i)
      out.push({ s: ymd(dt.getFullYear(), dt.getMonth(), dt.getDate()), d: dt.getDate(), inMonth: dt.getMonth() === view.m })
    }
    // Drop a trailing row that holds only the next month.
    return lead + daysIn <= 35 ? out.slice(0, 35) : out
  }, [view])

  const step = (dm) =>
    setView((v) => {
      const d = new Date(v.y, v.m + dm, 1)
      return { y: d.getFullYear(), m: d.getMonth() }
    })

  const choose = (s) => {
    onChange(s)
    setOpen(false)
    btnRef.current?.focus()
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openCal())}
        className={`${inputClass} flex min-w-0 items-center justify-between gap-3 pr-4 text-left ${open ? 'border-primary' : ''}`}
      >
        <span className={`truncate ${value ? 'text-ink' : 'text-ink-faint'}`}>{value ? formatShort(value) : placeholder}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-ink-faint">
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
      </button>
      {createPortal(
        <AnimatePresence>
          {open && pos ? (
            <motion.div
              key="cal"
              id={popId}
              role="dialog"
              aria-label="Choose a date"
              initial={{ opacity: 0, y: pos.top !== undefined ? -4 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="fixed z-[90] rounded-2xl border border-border bg-surface p-3 shadow-2xl"
              style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <NavBtn label="Previous year" onClick={() => step(-12)}><Chevron dir="left" double /></NavBtn>
                  <NavBtn label="Previous month" onClick={() => step(-1)}><Chevron dir="left" /></NavBtn>
                </div>
                <p className="font-syne text-sm font-bold text-ink" aria-live="polite">
                  {MONTHS[view.m]} {view.y}
                </p>
                <div className="flex items-center">
                  <NavBtn label="Next month" onClick={() => step(1)}><Chevron dir="right" /></NavBtn>
                  <NavBtn label="Next year" onClick={() => step(12)}><Chevron dir="right" double /></NavBtn>
                </div>
              </div>

              <div className="mt-2 grid grid-cols-7 text-center">
                {WEEKDAYS.map((w) => (
                  <span key={w} className="font-dm-sans py-1 text-[10px] font-semibold uppercase tracking-wide text-ink-faint">
                    {w.slice(0, 2)}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-y-0.5">
                {cells.map((c) => {
                  const disabledDay = Boolean(min) && c.s < /** @type {string} */ (min)
                  const selected = c.s === value
                  const isToday = c.s === today
                  return (
                    <button
                      key={c.s}
                      type="button"
                      disabled={disabledDay}
                      onClick={() => choose(c.s)}
                      aria-label={formatShort(c.s)}
                      aria-pressed={selected}
                      className={`font-dm-sans mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm transition ${
                        selected
                          ? 'bg-primary font-semibold text-canvas'
                          : disabledDay
                            ? 'text-ink-faint/40'
                            : c.inMonth
                              ? 'text-ink hover:bg-surface-1'
                              : 'text-ink-faint hover:bg-surface-1'
                      } ${isToday && !selected ? 'ring-1 ring-primary/60' : ''}`}
                    >
                      {c.d}
                    </button>
                  )
                })}
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-2">
                <button
                  type="button"
                  disabled={Boolean(min) && today < /** @type {string} */ (min)}
                  onClick={() => choose(today)}
                  className="font-dm-sans rounded-lg px-2 py-1 text-xs font-semibold text-primary transition hover:bg-surface-1 disabled:opacity-40"
                >
                  Today
                </button>
                {clearable && value ? (
                  <button
                    type="button"
                    onClick={() => choose('')}
                    className="font-dm-sans rounded-lg px-2 py-1 text-xs font-medium text-ink-muted transition hover:bg-surface-1 hover:text-ink"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}

function NavBtn({ label, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-1 hover:text-ink"
    >
      {children}
    </button>
  )
}
