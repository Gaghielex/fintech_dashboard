import { useState } from 'react'
import { FormError } from '../forms/FormError.jsx'
import { useWrite } from '../../context/useWrite.js'
import { convertToAud } from '../../utils/currencyConvert.js'
import { formatMoney } from '../../utils/formatCurrency.js'
import { getActor } from '../../utils/sheetWrite.js'
import { ActorPicker } from '../ActorPicker.jsx'

const TYPING_OK = /^-?\d*\.?\d*$/
const VALID_NUMBER = /^-?(\d+\.?\d*|\.\d+)$/

/**
 * Inline balance edit for one account (V3 QW-01). Saving also stamps last_updated server-side.
 * @param {{
 *   account: import('../../types/sheetTypes.js').AccountRow,
 *   rates: { JPY: number, USD: number },
 *   trailing?: import('react').ReactNode,
 * }} props
 */
export function BalanceEditor({ account, rates, trailing }) {
  const { write, pending, configured } = useWrite()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState(/** @type {string | null} */ (null))
  const [actor, setActorState] = useState(() => getActor())

  if (!configured) return null

  const currency = String(account.currency || 'AUD').toUpperCase()
  const valid = VALID_NUMBER.test(value)
  const amount = valid ? Number(value) : null
  const unchanged = amount !== null && amount === Number(account.balance)
  const ratesReady = rates?.JPY > 0 && rates?.USD > 0
  const showAud = currency !== 'AUD' && amount !== null && ratesReady

  const start = () => {
    setValue(String(account.balance ?? ''))
    setError(null)
    setEditing(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!valid || pending || !actor) return
    setError(null)
    const res = await write(
      'updateBalance',
      { id: account.id, balance: amount },
      { successMessage: unchanged ? 'Marked as up to date' : 'Balance updated', toastErrors: false },
    )
    if (res.ok) setEditing(false)
    else setError(res.error)
  }

  return (
    <div className="mt-3 border-t border-border/30 pt-3">
      {!editing ? (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={start}
            className="font-dm-sans rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/15"
          >
            Update balance
          </button>
          {trailing}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-2.5">
          <label className="block">
            <span className="font-dm-sans text-xs text-ink-muted">New balance</span>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-dm-mono shrink-0 text-sm text-ink-muted">{currency}</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                autoFocus
                value={value}
                disabled={pending}
                onChange={(e) => {
                  if (TYPING_OK.test(e.target.value)) setValue(e.target.value)
                }}
                aria-invalid={value !== '' && !valid}
                className="font-dm-mono min-w-0 flex-1 rounded-lg border border-border bg-surface-1 px-3 py-2 text-base tabular-nums text-ink outline-none focus:border-primary disabled:opacity-60"
              />
            </div>
          </label>

          {showAud && (
            <p className="font-dm-mono text-xs tabular-nums text-ink-muted">
              ≈ {formatMoney(convertToAud(amount, currency, rates), 'AUD')}
            </p>
          )}

          {error && (
            <FormError className="">{error}</FormError>
          )}

          <ActorPicker actor={actor} onChange={setActorState} />

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={!valid || pending || !actor}
              className="font-dm-sans rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-canvas transition hover:opacity-90 disabled:opacity-40"
            >
              {pending ? 'Saving…' : unchanged ? 'Mark as up to date' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              disabled={pending}
              className="font-dm-sans rounded-lg px-3 py-2 text-xs font-medium text-ink-muted transition hover:text-ink disabled:opacity-40"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
