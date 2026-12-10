import { useState } from 'react'
import { FormError } from '../forms/FormError.jsx'
import { useWrite } from '../../context/useWrite.js'
import { formatMoney } from '../../utils/formatCurrency.js'
import { getActor } from '../../utils/sheetWrite.js'
import { ActorPicker } from '../ActorPicker.jsx'
import { ModalSheet } from '../ModalSheet.jsx'

const ROWS = [
  { key: 'total_aud', label: 'Net worth' },
  { key: 'liquid_aud', label: 'Liquid' },
  { key: 'deposits_aud', label: 'In deposits' },
]

const money = (v) => formatMoney(v, 'AUD', { maxFractionDigits: 0 })

function shortDate(ymd) {
  return new Date(`${ymd}T00:00:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
}

function SnapshotBody({ totals, options, onClose }) {
  const { write, pending } = useWrite()
  const [mode, setMode] = useState(options.latestIsToday ? 'update' : 'new')
  const [actor, setActorState] = useState(() => getActor())
  const [error, setError] = useState(/** @type {string | null} */ (null))

  const canChoose = options.canUpdateLatest && !options.latestIsToday
  const updating = mode === 'update'
  const latestLabel = options.latestDate ? shortDate(options.latestDate) : ''

  const submit = async () => {
    if (pending || !actor) return
    setError(null)
    const res = await write(updating ? 'updateSnapshot' : 'appendSnapshot', totals, {
      successMessage: updating ? 'Snapshot updated' : 'Snapshot saved',
      toastErrors: false,
    })
    if (res.ok) onClose()
    else setError(res.error)
  }

  const title = updating
    ? options.latestIsToday
      ? "Replace today's snapshot"
      : `Update ${latestLabel} snapshot`
    : 'Save snapshot'

  return (
    <>
      <h2 id="snapshot-title" className="font-syne text-lg font-extrabold tracking-tight text-ink">
        {title}
      </h2>
      <p className="font-dm-sans mt-1 text-xs text-ink-muted">
        {updating
          ? `Overwrites the ${latestLabel} totals with your current balances. The date stays ${latestLabel}.`
          : 'Adds a snapshot dated today using your current balances and live FX.'}
      </p>

      {canChoose && (
        <div role="radiogroup" aria-label="Snapshot action" className="mt-4 grid grid-cols-2 gap-2">
          {[
            { id: 'new', label: 'New snapshot', sub: 'Today' },
            { id: 'update', label: 'Update latest', sub: latestLabel },
          ].map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={mode === o.id}
              disabled={pending}
              onClick={() => setMode(o.id)}
              className={`font-dm-sans rounded-xl border px-3 py-2 text-left transition ${
                mode === o.id
                  ? 'border-primary bg-primary/10 text-ink'
                  : 'border-border bg-surface-1/50 text-ink-muted hover:bg-surface-1'
              }`}
            >
              <span className="block text-sm font-semibold">{o.label}</span>
              <span className="block text-xs opacity-70">{o.sub}</span>
            </button>
          ))}
        </div>
      )}

      <dl className="mt-4 divide-y divide-border/40 rounded-xl border border-border/60 bg-canvas/50">
        {ROWS.map((r) => {
          const old = options.latest?.[r.key]
          return (
            <div key={r.key} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="font-dm-sans text-xs text-ink-muted">{r.label}</dt>
              <dd className="font-dm-mono text-sm tabular-nums text-ink">
                {updating && old != null && (
                  <span className="mr-1.5 text-ink-faint">{money(old)} →</span>
                )}
                {money(totals[r.key])}
              </dd>
            </div>
          )
        })}
      </dl>

      {error && (
        <FormError className="mt-3">{error}</FormError>
      )}

      <div className="mt-4">
        <ActorPicker actor={actor} onChange={setActorState} />
      </div>

      <div className="mt-5 flex items-center gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={pending || !actor}
          className="font-dm-sans flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-canvas transition hover:opacity-90 disabled:opacity-40"
        >
          {pending ? 'Saving…' : updating ? 'Update snapshot' : 'Save snapshot'}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={pending}
          className="font-dm-sans rounded-xl px-4 py-2.5 text-sm font-medium text-ink-muted transition hover:text-ink disabled:opacity-40"
        >
          Cancel
        </button>
      </div>
    </>
  )
}

/**
 * Save snapshot confirmation (V3 QW-02).
 * @param {{
 *   open: boolean,
 *   onClose: () => void,
 *   totals: { total_aud: number, liquid_aud: number, deposits_aud: number },
 *   options: ReturnType<typeof import('../../utils/snapshotOptions.js').getSnapshotOptions>,
 * }} props
 */
export function SnapshotDialog({ open, onClose, totals, options }) {
  return (
    <ModalSheet open={open} onClose={onClose} labelledBy="snapshot-title">
      <SnapshotBody totals={totals} options={options} onClose={onClose} />
    </ModalSheet>
  )
}
