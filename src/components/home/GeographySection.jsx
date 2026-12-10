import { useCallback, useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { GeographyTile } from './GeographyTile.jsx'
import { WorldDotMap } from './WorldDotMap.jsx'
import { GEO_FLAGS } from './geographyFlags.js'
import { useNavigation } from '../../context/useNavigation.js'
import { HOME_SECTION_TITLE_CLASS } from './sectionTitle.js'

const VIEWS = ['Cards', 'Map']

/**
 * Two-view geography section: country cards, and a dot-matrix map (V3 HE-01), swiped horizontally with
 * pagination dots. Both views share one height (the taller cards view sets it), so nothing below shifts.
 * @param {{
 *   geography: {
 *     AU: { totalAud: number, native: string },
 *     JP: { totalAud: number, native: string },
 *     EC: { totalAud: number, native: string },
 *   },
 *   retirementAud: number,
 *   rates: { JPY: number, USD: number },
 *   ratesReady: boolean,
 *   retirementIconUrl?: string | null,
 * }} props
 */
export function GeographySection({
  geography,
  retirementAud,
  rates,
  ratesReady,
  retirementIconUrl,
}) {
  const {
    goToAccountsByCountry,
    goToAccountsRetirement,
  } = useNavigation()

  const scrollerRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const [active, setActive] = useState(0)
  const reduced = useReducedMotion()
  // Slight parallax: each view's content drifts a little against the swipe (V3 ME-06).
  const { scrollXProgress } = useScroll({ container: scrollerRef })
  const cardsX = useTransform(scrollXProgress, [0, 1], [0, 16])
  const mapX = useTransform(scrollXProgress, [0, 1], [-16, 0])

  /** Distance between one slide's start and the next, including the gap between slides. */
  const stride = () => {
    const sc = scrollerRef.current
    if (!sc) return 0
    const [a, b] = [sc.children[0], sc.children[1]]
    return a instanceof HTMLElement && b instanceof HTMLElement ? b.offsetLeft - a.offsetLeft : sc.clientWidth
  }

  const onScroll = useCallback(() => {
    const sc = scrollerRef.current
    if (!sc) return
    const step = stride()
    if (step > 0) setActive(Math.round(sc.scrollLeft / step))
  }, [])

  const goTo = (i) => {
    const sc = scrollerRef.current
    if (sc) sc.scrollTo({ left: i * stride(), behavior: 'smooth' })
  }

  return (
    <section className="mb-8">
      <h2 className={HOME_SECTION_TITLE_CLASS}>Where is our money?</h2>
      <div
        ref={scrollerRef}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ overscrollBehaviorX: 'contain' }}
      >
        <div className="w-full shrink-0 snap-start">
          <motion.div className="grid auto-rows-fr grid-cols-2 gap-3" style={reduced ? undefined : { x: cardsX }}>
            <GeographyTile
              flag={GEO_FLAGS.AU}
              title="Australia"
              subtitle="Cash & deposits"
              regionNative="AUD"
              totalAud={geography.AU.totalAud}
              rates={rates}
              ratesReady={ratesReady}
              onNavigate={() => goToAccountsByCountry('AU')}
            />
            <GeographyTile
              flag={GEO_FLAGS.JP}
              title="Japan"
              subtitle="Cash & deposits"
              regionNative="JPY"
              totalAud={geography.JP.totalAud}
              rates={rates}
              ratesReady={ratesReady}
              onNavigate={() => goToAccountsByCountry('JP')}
            />
            <GeographyTile
              flag={GEO_FLAGS.EC}
              title="Ecuador"
              subtitle="Cash & deposits"
              regionNative="USD"
              totalAud={geography.EC.totalAud}
              rates={rates}
              ratesReady={ratesReady}
              onNavigate={() => goToAccountsByCountry('EC')}
            />
            <GeographyTile
              flag={retirementIconUrl ?? GEO_FLAGS.retirement}
              title="Retirement"
              subtitle="Superannuation"
              regionNative="AUD"
              totalAud={retirementAud}
              rates={rates}
              ratesReady={ratesReady}
              onNavigate={goToAccountsRetirement}
              variant="retirement"
            />
          </motion.div>
        </div>

        <div className="w-full shrink-0 snap-start">
          <div
            className="flex h-full items-center rounded-xl border border-white/[0.06] p-3 backdrop-blur-xl"
            style={{
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.055) 0%, rgba(255,255,255,0.012) 45%, transparent 75%), rgba(22,27,34,0.6)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.13), inset 1px 0 0 rgba(255,255,255,0.05), inset -1px 0 0 rgba(255,255,255,0.05)',
            }}
          >
            <motion.div className="w-full" style={reduced ? undefined : { x: mapX }}>
              <WorldDotMap
                geography={geography}
                ratesReady={ratesReady}
                onNavigate={(code) => goToAccountsByCountry(code)}
              />
            </motion.div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-2" role="tablist" aria-label="Geography views">
        {VIEWS.map((label, i) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={active === i}
            aria-label={`${label} view`}
            onClick={() => goTo(i)}
            className={`h-1.5 rounded-full transition-all ${active === i ? 'w-5 bg-primary' : 'w-1.5 bg-ink-faint/60'}`}
          />
        ))}
      </div>
    </section>
  )
}
