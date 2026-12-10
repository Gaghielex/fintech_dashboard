import { useEffect, useRef, useState } from 'react'

/** Damped pull distance (px) needed to trigger a refresh. */
const THRESHOLD = 80
/** Finger travel (px) ignored before the pull starts, so ordinary scrolling and taps never register. */
const DEAD_ZONE = 24
/** Share of finger travel that becomes pull distance. 0.4 means about 200px of drag to refresh. */
const RESISTANCE = 0.4

/**
 * Detects a pull-down-to-refresh gesture when the page is scrolled to the
 * top. Attaches passive touch listeners on `window`.
 *
 * Returns `pullY` — the current rubber-banded pull distance (0 while not
 * pulling). Callers use this to animate an indicator. The hook calls
 * `onRefresh` once the threshold is crossed on release.
 *
 * @param {{
 *   onRefresh: () => void,
 *   disabled?: boolean,
 * }} options
 * @returns {{ pullY: number, threshold: number }}
 */
export function usePullToRefresh({ onRefresh, disabled = false }) {
  const [pullY, setPullY] = useState(0)
  const startYRef = useRef(0)
  const startXRef = useRef(0)
  const isPullingRef = useRef(false)
  const currentPullRef = useRef(0)

  useEffect(() => {
    if (disabled) {
      isPullingRef.current = false
      currentPullRef.current = 0
      setPullY(0)
      return
    }

    function handleTouchStart(e) {
      // Never while a sheet is open, and only from the very top of the page.
      if (document.documentElement.dataset.modalOpen === 'true') return
      if (window.scrollY > 2) return
      startYRef.current = e.touches[0].clientY
      startXRef.current = e.touches[0].clientX
      isPullingRef.current = true
    }

    function handleTouchMove(e) {
      if (!isPullingRef.current) return
      if (window.scrollY > 2 || document.documentElement.dataset.modalOpen === 'true') {
        isPullingRef.current = false
        currentPullRef.current = 0
        setPullY(0)
        return
      }
      const rawDelta = e.touches[0].clientY - startYRef.current
      // A mostly sideways gesture (a swipe between views) is not a pull.
      if (Math.abs(e.touches[0].clientX - startXRef.current) > Math.abs(rawDelta)) {
        isPullingRef.current = false
        currentPullRef.current = 0
        setPullY(0)
        return
      }
      const delta = rawDelta - DEAD_ZONE
      if (delta <= 0) {
        currentPullRef.current = 0
        setPullY(0)
        return
      }
      // Heavy, linear resistance: it takes a deliberate pull to get to the threshold.
      const damped = Math.min(THRESHOLD * 1.4, delta * RESISTANCE)
      currentPullRef.current = damped
      setPullY(damped)
    }

    function handleTouchEnd() {
      if (!isPullingRef.current) return
      isPullingRef.current = false
      const y = currentPullRef.current
      currentPullRef.current = 0
      setPullY(0)
      if (y >= THRESHOLD) {
        onRefresh()
      }
    }

    window.addEventListener('touchstart', handleTouchStart, { passive: true })
    window.addEventListener('touchmove', handleTouchMove, { passive: true })
    window.addEventListener('touchend', handleTouchEnd, { passive: true })
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true })

    return () => {
      window.removeEventListener('touchstart', handleTouchStart)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('touchend', handleTouchEnd)
      window.removeEventListener('touchcancel', handleTouchEnd)
    }
  }, [disabled, onRefresh])

  return { pullY, threshold: THRESHOLD }
}
