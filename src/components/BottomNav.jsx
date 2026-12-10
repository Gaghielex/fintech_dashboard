import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { animate, motion, useDragControls, useMotionValue } from 'framer-motion'
import { useNavigation } from '../context/useNavigation.js'

const tabs = [
  { id: 'home', label: 'Home' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'goals', label: 'Goals' },
  { id: 'convert', label: 'Convert' },
]

function IconHome({ active }) {
  const c = active ? 'var(--palette-primary)' : 'var(--palette-text-tertiary)'
  return (
    <svg width="25" height="25" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z"
        stroke={c}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconAccounts({ active }) {
  const c = active ? 'var(--palette-primary)' : 'var(--palette-text-tertiary)'
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="25" height="25" viewBox="0 0 24 24" style={{ color: c }} aria-hidden>
      <path fill="currentColor" fillRule="evenodd" d="M11.415 2.395a2 2 0 0 1 1.17 0l2.986.918a16.7 16.7 0 0 1 4.39 2.089c1.054.705.555 2.348-.713 2.348H4.752c-1.268 0-1.767-1.643-.714-2.348a16.7 16.7 0 0 1 4.391-2.09zm.73 1.434a.5.5 0 0 0-.29 0l-2.985.918A15.2 15.2 0 0 0 5.5 6.25h13a15.2 15.2 0 0 0-3.37-1.503z" clipRule="evenodd" />
      <path fill="currentColor" d="M4.25 21a.75.75 0 0 1 .75-.75h14a.75.75 0 0 1 0 1.5H5a.75.75 0 0 1-.75-.75m2-4a.75.75 0 0 0 1.5 0v-6a.75.75 0 0 0-1.5 0zm5.75.75a.75.75 0 0 1-.75-.75v-6a.75.75 0 0 1 1.5 0v6a.75.75 0 0 1-.75.75m4.25-.75a.75.75 0 0 0 1.5 0v-6a.75.75 0 0 0-1.5 0z" />
    </svg>
  )
}

function IconGoals({ active }) {
  const c = active ? 'var(--palette-primary)' : 'var(--palette-text-tertiary)'
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="25" height="25" viewBox="0 0 48 48" style={{ color: c }} aria-hidden>
      <g fill="none">
        <path stroke="currentColor" strokeLinejoin="round" strokeWidth="4" d="M14.054 9.644a9 9 0 0 1 1.414 1.845a15.95 15.95 0 0 1 8.483-2.426c3.146 0 6.08.906 8.555 2.471c.4-.691.886-1.337 1.44-1.89c2.521-2.516 6.946-3.624 8.991-1.583c2.045 2.04.934 6.456-1.587 8.972a9.4 9.4 0 0 1-2.638 1.824a15.9 15.9 0 0 1 1.24 6.175c0 8.819-7.164 15.968-16 15.968C15.113 41 7.95 33.85 7.95 25.032c0-2.204.447-4.304 1.256-6.214a9.3 9.3 0 0 1-2.556-1.785c-2.522-2.516-3.632-6.932-1.587-8.972s6.47-.933 8.99 1.583Z" />
        <ellipse cx="24" cy="29" stroke="currentColor" strokeWidth="4" rx="8" ry="7" />
        <circle cx="17" cy="18" r="2" fill="currentColor" />
        <circle cx="21" cy="29" r="2" fill="currentColor" />
        <circle cx="31" cy="18" r="2" fill="currentColor" />
        <circle cx="27" cy="29" r="2" fill="currentColor" />
      </g>
    </svg>
  )
}

function IconConvert({ active }) {
  const c = active ? 'var(--palette-primary)' : 'var(--palette-text-tertiary)'
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="25" height="25" viewBox="0 0 24 24" style={{ color: c }} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
        <path d="m5.795 14.306l-1.772-1.775l-1.773 1.775m15.955-4.579l1.772 1.776l1.773-1.776" />
        <path d="M19.977 11.503c0-2.12-.84-4.151-2.336-5.65A7.97 7.97 0 0 0 12 3.513a7.9 7.9 0 0 0-2.97.577a7.98 7.98 0 0 0-4.555 4.75m-.452 3.69a8 8 0 0 0 1.827 5.082a7.97 7.97 0 0 0 9.966 1.927a8 8 0 0 0 3.585-4.034" />
        <path d="M9.58 13.978A2.28 2.28 0 0 0 12 16.054c1.952 0 2.42-1.123 2.42-2.076s-.807-1.963-2.42-1.963s-2.42-.638-2.42-1.938a2.22 2.22 0 0 1 1.537-2.003c.285-.092.585-.125.883-.097a2.33 2.33 0 0 1 2.42 2.1M12 17.264v-1.051m0-9.45v1.21" />
      </g>
    </svg>
  )
}

const icons = { home: IconHome, accounts: IconAccounts, goals: IconGoals, convert: IconConvert }

const SPRING = { type: 'spring', stiffness: 420, damping: 46, mass: 0.8 }

export function BottomNav() {
  const { tab, setTab, goToAccountsDefault } = useNavigation()

  const containerRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const pillRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const buttonRefs = useRef(/** @type {Record<string, HTMLButtonElement | null>} */ ({}))
  const x = useMotionValue(0)
  const width = useMotionValue(0)
  const controls = useDragControls()
  const placed = useRef(false)
  const dragging = useRef(false)
  const didDrag = useRef(false)
  const [hoverId, setHoverId] = useState(/** @type {string | null} */ (null))
  const [box, setBox] = useState({ top: 0, height: 0, minX: 0, maxX: 0 })

  const switchTo = useCallback((id) => {
    if (id === 'accounts') { goToAccountsDefault(); return }
    setTab(/** @type {any} */ (id))
  }, [setTab, goToAccountsDefault])

  // Where the indicator belongs once the labels have finished animating. Computed from final widths
  // (not measured mid-animation) so the target never moves while the old tab collapses.
  const finalGeometry = useCallback((id) => {
    const container = containerRef.current
    const activeBtn = buttonRefs.current[id]
    if (!container || !activeBtn) return null
    const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const cs = getComputedStyle(container)
    const padL = parseFloat(cs.paddingLeft) || 0
    const padR = parseFloat(cs.paddingRight) || 0
    const gap = parseFloat(cs.columnGap) || 0
    const inactiveW = 3.25 * root

    const inner = /** @type {HTMLElement} */ (activeBtn.firstElementChild)
    const ics = getComputedStyle(inner)
    const icon = /** @type {HTMLElement} */ (inner.firstElementChild)
    const label = /** @type {HTMLElement} */ (inner.lastElementChild)
    const activeW =
      (parseFloat(ics.paddingLeft) || 0) +
      (parseFloat(ics.paddingRight) || 0) +
      icon.offsetWidth +
      (parseFloat(ics.columnGap) || 0) +
      label.scrollWidth

    const index = tabs.findIndex((t) => t.id === id)
    const widths = tabs.map((_, i) => (i === index ? activeW : inactiveW))
    const free = container.clientWidth - padL - padR - widths.reduce((a, b) => a + b, 0) - gap * (tabs.length - 1)
    const spacing = gap + free / (tabs.length - 1)
    let left = padL
    for (let i = 0; i < index; i++) left += widths[i] + spacing

    const cr = container.getBoundingClientRect()
    const br = activeBtn.getBoundingClientRect()
    return {
      left,
      width: activeW,
      top: br.top - cr.top - container.clientTop,
      height: br.height,
      minX: padL,
      maxX: container.clientWidth - padR - activeW,
    }
  }, [])

  const target = useRef(/** @type {{ left: number, width: number } | null} */ (null))

  const place = useCallback(() => {
    if (dragging.current) return
    const g = finalGeometry(tab)
    const container = containerRef.current
    if (!g || !container) return
    setBox((prev) =>
      prev.top === g.top && prev.height === g.height && prev.minX === g.minX && prev.maxX === g.maxX
        ? prev
        : { top: g.top, height: g.height, minX: g.minX, maxX: g.maxX },
    )
    if (!placed.current) {
      x.set(g.left)
      width.set(g.width)
      placed.current = true
      target.current = g
      return
    }
    const t = target.current
    if (t && Math.abs(t.left - g.left) < 0.5 && Math.abs(t.width - g.width) < 0.5) return
    target.current = g
    animate(x, g.left, SPRING)
    animate(width, g.width, SPRING)
  }, [tab, x, width, finalGeometry])

  useLayoutEffect(() => {
    place()
  }, [place])

  useEffect(() => {
    const ro = new ResizeObserver(() => place())
    Object.values(buttonRefs.current).forEach((el) => el && ro.observe(el))
    if (containerRef.current) ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [place])

  const nearestId = () => {
    const pill = pillRef.current?.getBoundingClientRect()
    if (!pill) return null
    const cx = pill.left + pill.width / 2
    let best = null
    let bestDist = Infinity
    for (const { id } of tabs) {
      const r = buttonRefs.current[id]?.getBoundingClientRect()
      if (!r) continue
      const d = Math.abs(cx - (r.left + r.width / 2))
      if (d < bestDist) {
        bestDist = d
        best = id
      }
    }
    return best
  }

  // Dragging starts only from the selected indicator, so taps on other tabs stay plain taps.
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const pill = pillRef.current?.getBoundingClientRect()
    if (!pill) return
    if (e.clientX < pill.left || e.clientX > pill.right || e.clientY < pill.top || e.clientY > pill.bottom) return
    controls.start(e)
  }

  const onDragEnd = () => {
    const id = nearestId()
    dragging.current = false
    setHoverId(null)
    if (id && id !== tab) switchTo(id)
    else {
      target.current = null
      place()
    }
    // The click that follows a drag must not re-trigger the tab (Accounts would reset its filters).
    window.setTimeout(() => { didDrag.current = false }, 120)
  }

  const shownId = hoverId ?? tab

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 flex justify-center lg:hidden"
      style={{ paddingBottom: 'max(12px, calc(env(safe-area-inset-bottom) - 2px))' }}
      aria-label="Main"
    >
      <div
        ref={containerRef}
        onPointerDown={onPointerDown}
        className="relative flex w-[calc(100vw-1rem)] max-w-[377px] items-center justify-between gap-1 rounded-full px-[0.7rem] py-[0.72rem]"
        style={{
          touchAction: 'pan-y',
          background: 'rgba(42, 52, 70, 0.42)',
          backdropFilter: 'blur(28px) saturate(1.6)',
          WebkitBackdropFilter: 'blur(28px) saturate(1.6)',
          border: '1px solid rgba(255,255,255,0.10)',
          boxShadow: '0 1px 0 rgba(255,255,255,0.06) inset, 0 8px 40px rgba(0,0,0,0.4)',
        }}
      >
        <motion.div
          ref={pillRef}
          aria-hidden
          drag="x"
          dragControls={controls}
          dragListener={false}
          dragConstraints={{ left: box.minX, right: box.maxX }}
          dragElastic={0}
          dragMomentum={false}
          onDragStart={() => {
            dragging.current = true
            didDrag.current = true
          }}
          onDrag={() => {
            const id = nearestId()
            setHoverId((prev) => (prev === id ? prev : id))
          }}
          onDragEnd={onDragEnd}
          className="pointer-events-none absolute left-0 rounded-full"
          style={{
            x,
            width,
            top: box.top,
            height: box.height,
            background: 'linear-gradient(160deg, rgba(0, 230, 175, 0.28) 0%, rgba(0, 200, 150, 0.10) 55%, rgba(0, 175, 130, 0.18) 100%)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid rgba(0, 210, 160, 0.30)',
            boxShadow: [
              'inset 0 1.5px 0 rgba(255, 255, 255, 0.50)',
              'inset 1px 0 0 rgba(255, 255, 255, 0.18)',
              'inset -1px 0 0 rgba(255, 255, 255, 0.10)',
              'inset 0 -1px 0 rgba(0, 0, 0, 0.12)',
              '0 4px 16px rgba(0, 200, 150, 0.22)',
              '0 1px 4px rgba(0, 0, 0, 0.25)',
            ].join(', '),
          }}
        />

        {tabs.map(({ id, label }) => {
          const active = tab === id
          const Icon = icons[id]
          return (
            <button
              key={id}
              ref={(el) => { buttonRefs.current[id] = el }}
              type="button"
              onClick={() => { if (!didDrag.current) switchTo(id) }}
              aria-current={active ? 'page' : undefined}
              className={`relative z-10 flex items-center justify-center overflow-visible rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                active ? 'shrink-0' : 'w-13 shrink-0'
              }`}
            >
              <span className="relative flex items-center gap-[0.475rem] rounded-full px-3 py-[0.7rem]">
                <span className="pointer-events-none">
                  <Icon active={shownId === id} />
                </span>

                <motion.span
                  animate={{ maxWidth: active ? 110 : 0, opacity: active ? 1 : 0 }}
                  transition={SPRING}
                  className={`pointer-events-none overflow-hidden whitespace-nowrap font-dm-sans text-[1.07rem] font-semibold transition-colors ${
                    shownId === id ? 'text-primary' : 'text-ink-muted'
                  }`}
                  aria-hidden={!active}
                >
                  {label}
                </motion.span>
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
