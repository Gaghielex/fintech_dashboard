import { useEffect, useRef, useState } from 'react'
import { GOAL_SORT_OPTIONS } from '../../utils/goalSort.js'

const ICON_PROPS = {
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: /** @type {const} */ ('round'),
  strokeLinejoin: /** @type {const} */ ('round'),
  'aria-hidden': true,
}

const ICONS = {
  due: (
    <svg {...ICON_PROPS}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  ),
  category: (
    <svg {...ICON_PROPS}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
    </svg>
  ),
}

/**
 * Sort button with a small menu. Choosing an option reorders the goals once; dragging still works afterwards.
 * @param {{ onSort: (mode: import('../../utils/goalSort.js').GoalSortMode) => void }} props
 */
export function GoalSortMenu({ onSort }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(/** @type {HTMLDivElement | null} */ (null))

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="font-dm-sans inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-1/50 px-3 py-1.5 text-xs font-semibold text-ink-muted transition hover:bg-surface-1 hover:text-ink"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" />
        </svg>
        Sort
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-44 overflow-hidden rounded-xl border border-border bg-surface shadow-xl"
        >
          {GOAL_SORT_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="menuitem"
              onClick={() => {
                onSort(o.id)
                setOpen(false)
              }}
              className="font-dm-sans flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium text-ink transition hover:bg-surface-1"
            >
              <span className="text-ink-muted">{ICONS[o.id]}</span>
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
