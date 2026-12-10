import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import dots from '../../data/worldDots.json'
import { formatMoney } from '../../utils/formatCurrency.js'
import { SPRING } from '../../utils/motion.js'

const COUNTRIES = [
  { code: 'AU', flag: 'au', name: 'Australia', color: 'var(--palette-primary)', side: 'right' },
  { code: 'JP', flag: 'jp', name: 'Japan', color: 'var(--palette-accent-gold)', side: 'right' },
  // Ecuador sits near the right edge of the Pacific-centred map, so its label opens to the left.
  { code: 'EC', flag: 'ec', name: 'Ecuador', color: 'var(--palette-accent-pink)', side: 'left' },
]

const LAND = 'var(--palette-border)'
const R = 0.34

/** Dots as arrays of [col, row, delay] sorted by nothing; delay grows with distance from the nearest pin. */
function useDotLayers() {
  return useMemo(() => {
    const pins = Object.values(dots.pins)
    const layer = (flat, key) => {
      const out = []
      for (let i = 0; i < flat.length; i += 2) {
        const c = flat[i]
        const r = flat[i + 1]
        let d = Infinity
        for (const p of pins) d = Math.min(d, Math.hypot(c - p.col, r - p.row))
        out.push({ key: `${key}${i}`, cx: c + 0.5, cy: r + 0.5, delay: Math.min(1.6, d * 0.028) })
      }
      return out
    }
    return {
      other: layer(dots.other, 'o'),
      AU: layer(dots.AU, 'a'),
      JP: layer(dots.JP, 'j'),
      EC: layer(dots.EC, 'e'),
    }
  }, [])
}

/**
 * Minimalist dot-matrix world map with an AUD label over Australia, Japan and Ecuador (V3 HE-01).
 * The land is a static asset (src/data/worldDots.json, built from Natural Earth by
 * scripts/generate-world-dots.mjs), so no map library ships in the app.
 * @param {{
 *   geography: { AU: { totalAud: number }, JP: { totalAud: number }, EC: { totalAud: number } },
 *   ratesReady: boolean,
 *   onNavigate: (code: 'AU' | 'JP' | 'EC') => void,
 * }} props
 */
export function WorldDotMap({ geography, ratesReady, onNavigate }) {
  const layers = useDotLayers()
  const reduced = useReducedMotion()
  const wrapRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const [revealed, setRevealed] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const el = wrapRef.current
    if (!el || revealed) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRevealed(true)
          io.disconnect()
        }
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [revealed])

  return (
    <div
      ref={wrapRef}
      data-revealed={revealed ? 'true' : 'false'}
      className="relative w-full select-none"
      style={{ aspectRatio: `${dots.cols} / ${dots.rows}` }}
    >
      <svg
        viewBox={`0 0 ${dots.cols} ${dots.rows}`}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="World map showing where your money is"
      >
        <g fill={LAND}>
          {layers.other.map((d) => (
            <circle key={d.key} className="map-dot" cx={d.cx} cy={d.cy} r={R} style={{ '--d': `${d.delay}s` }} />
          ))}
        </g>
        {COUNTRIES.map((c) => (
          <g key={c.code} fill={c.color}>
            {layers[c.code].map((d) => (
              <circle key={d.key} className="map-dot" cx={d.cx} cy={d.cy} r={R * 1.25} style={{ '--d': `${d.delay}s` }} />
            ))}
          </g>
        ))}
      </svg>

      {COUNTRIES.map((c, i) => {
        const pin = dots.pins[c.code]
        const aud = geography[c.code]?.totalAud ?? 0
        return (
          <div
            key={c.code}
            className="absolute"
            style={{ left: `${(pin.col / dots.cols) * 100}%`, top: `${(pin.row / dots.rows) * 100}%` }}
          >
            <span aria-hidden className="absolute -left-1 -top-1 block h-2 w-2 rounded-full" style={{ background: c.color }} />
            <span
              aria-hidden
              className="map-pin-pulse absolute -left-1 -top-1 block h-2 w-2 rounded-full"
              style={{ background: c.color }}
            />
            <motion.button
              type="button"
              onClick={() => onNavigate(/** @type {'AU' | 'JP' | 'EC'} */ (c.code))}
              aria-label={`Open accounts: ${c.name}`}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.92 }}
              animate={revealed ? { opacity: 1, y: 0, scale: 1 } : undefined}
              transition={reduced ? { duration: 0.15 } : { ...SPRING.snappy, delay: 0.3 + i * 0.12 }}
              whileTap={{ scale: 0.96 }}
              className="absolute top-0 flex -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/10 bg-canvas/85 py-[3px] pl-[3px] pr-2 backdrop-blur-md"
              style={c.side === 'left' ? { right: 8 } : { left: 8 }}
            >
              <span role="img" aria-label={c.name} className="flex h-[18px] w-[18px] shrink-0 overflow-hidden rounded-full border border-border bg-surface-1">
                <img src={`https://flagcdn.com/w40/${c.flag}.png`} alt="" className="h-full w-full object-cover" />
              </span>
              <span className="font-dm-mono text-[10.5px] tabular-nums text-ink">
                {ratesReady ? formatMoney(aud, 'AUD', { maxFractionDigits: 0 }) : '—'}
              </span>
            </motion.button>
          </div>
        )
      })}
    </div>
  )
}
