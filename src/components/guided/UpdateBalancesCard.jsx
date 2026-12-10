import { useGuidedUpdate } from '../../context/guidedUpdateContext.js'
import { UpdateAllIcon } from '../icons/UpdateAllIcon.jsx'

/**
 * Light-fill "update your balances" card (the original reminder design) that opens the guided update
 * (V3 ME-04). Rendered from {@link import('./useUpdateCard.js').useUpdateCard} state; the number is the
 * age of the stalest account. It stays dark for 14-15 days (a normal fortnight) and turns amber from 16.
 * @param {{
 *   state: ReturnType<typeof import('./useUpdateCard.js').useUpdateCard>,
 *   className?: string,
 * }} props
 */
export function UpdateBalancesCard({ state, className = 'mb-4' }) {
  const { openGuidedUpdate } = useGuidedUpdate()
  if (!state.show) return null
  const { days, dismiss, overdue } = state

  return (
    <section aria-label="Update balances" className={`rounded-2xl bg-white px-5 pb-5 pt-4 shadow-xl shadow-black/25 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-syne flex min-w-0 flex-1 items-center gap-3 text-base font-extrabold leading-tight text-gray-900">
          <UpdateAllIcon size={32} className="shrink-0 text-gray-900" />
          <span>Time to update your balances</span>
        </h2>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss reminder"
          className="mt-0.5 shrink-0 rounded-full p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <p className="font-dm-sans mt-2 text-sm leading-relaxed text-gray-500">
        Step through all your accounts one by one, confirm or change each balance, then save a snapshot.
      </p>

      <div className="mt-4 flex items-end justify-between gap-4">
        <div>
          <p className={`font-dm-mono text-4xl font-bold leading-none ${overdue ? 'text-amber-600' : 'text-gray-900'}`}>{days ?? '—'}</p>
          <p className="font-dm-sans mt-1 text-[10px] font-semibold uppercase tracking-widest text-gray-400">
            Days since update
          </p>
        </div>
        <button
          type="button"
          onClick={openGuidedUpdate}
          className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 font-dm-sans text-sm font-semibold text-canvas transition hover:opacity-90"
        >
          Update now
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </section>
  )
}
