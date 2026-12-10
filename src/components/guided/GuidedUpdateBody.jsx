import { useEffect, useRef, useState } from 'react'
import { FormError } from '../forms/FormError.jsx'
import { useWrite } from '../../context/useWrite.js'
import { convertToAud } from '../../utils/currencyConvert.js'
import { formatMoney } from '../../utils/formatCurrency.js'
import { daysSinceYmd, decide, round2, summarise } from '../../utils/guidedUpdate.js'
import { getActor } from '../../utils/sheetWrite.js'
import { ActorPicker } from '../ActorPicker.jsx'
import { InstitutionLogo } from '../InstitutionLogo.jsx'
import { inputClass } from '../forms/FormControls.jsx'
import { UpdateAllIcon } from '../icons/UpdateAllIcon.jsx'

const TYPING_OK = /^-?[\d,]*\.?\d*$/
const PRIMARY =
  'font-dm-sans flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-canvas transition hover:opacity-90 disabled:opacity-40'
const GHOST =
  'font-dm-sans rounded-xl px-4 py-2.5 text-sm font-medium text-ink-muted transition hover:text-ink disabled:opacity-40'

function ago(days) {
  if (days === null) return 'never'
  if (days === 0) return 'today'
  return days === 1 ? 'yesterday' : `${days} days ago`
}

function Header({ title, right }) {
  return (
    <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between gap-3 bg-surface px-5 pb-2 pt-1">
      <h2 id="guided-title" className="font-syne flex min-w-0 items-center gap-2 whitespace-nowrap text-base font-extrabold tracking-tight text-ink">
        <UpdateAllIcon size={22} className="shrink-0 text-ink-muted" />
        {title}
      </h2>
      {right}
    </div>
  )
}

function CloseX({ onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label="Close"
      className="-mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-faint transition hover:bg-surface-1 hover:text-ink disabled:opacity-40"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </button>
  )
}

const initialText = (account, decision) =>
  decision && decision.kind !== 'skip' ? String(decision.balance) : String(round2(account.balance))

const keepFocus = (e) => e.preventDefault() // tapping a button must not blur the input, or the keyboard closes

/**
 * One account: prefilled balance, confirm / update / skip. The buttons sit directly under the balance field rather
 * than at the bottom of the sheet, so they stay at the same height whether or not the keyboard is open. The input
 * stays mounted from one account to the next and is refocused, so the keyboard stays open through the whole flow.
 */
function AccountStep({ account, decision, index, total, rates, ratesReady, onDecide, onBack, onClose, reviewing }) {
  const currency = String(account.currency || 'AUD').toUpperCase()
  const inputRef = useRef(/** @type {HTMLInputElement | null} */ (null))
  const [text, setText] = useState(() => initialText(account, decision))
  const [seenId, setSeenId] = useState(account.id)
  if (seenId !== account.id) {
    // A different account: start from its recorded (or earlier entered) balance.
    setSeenId(account.id)
    setText(initialText(account, decision))
  }

  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.focus({ preventScroll: true })
    el.select()
  }, [account.id])

  const next = decide(account, text)
  const unchanged = next?.kind === 'confirm'
  const days = daysSinceYmd(account.last_updated)
  const aud = ratesReady && currency !== 'AUD' && next ? convertToAud(next.balance, currency, rates) : null
  // Change against the recorded balance, in percent. Not shown for a zero starting balance (no meaningful %).
  const current = round2(account.balance)
  const changePct = next?.kind === 'update' && current !== 0 ? ((next.balance - current) / Math.abs(current)) * 100 : null
  const up = changePct !== null && changePct >= 0

  const submit = (e) => {
    e.preventDefault()
    if (next) onDecide(next)
  }

  return (
    <form onSubmit={submit}>
      <Header title="Update balances" right={<CloseX onClick={onClose} />} />

      <div className="mt-3 flex items-center gap-3">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-1"
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
        >
          <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${((index + 1) / total) * 100}%` }} />
        </div>
        <p className="font-dm-mono text-xs tabular-nums text-ink-muted">
          {index + 1}/{total}
        </p>
      </div>
      {reviewing ? <p className="font-dm-sans mt-1.5 text-xs text-primary">Editing from review</p> : null}

      {/* One card: which account, what is on record, and how fresh it is. */}
      <div className="mt-4 divide-y divide-border/40 rounded-xl border border-border/60 bg-canvas/50">
        <div className="flex items-center gap-3 px-4 py-3">
          <InstitutionLogo name={account.bank || account.account_name} iconUrl={account.icon_url} size={40} />
          <div className="min-w-0">
            <p className="font-syne truncate text-base font-bold text-ink">{account.account_name}</p>
            <p className="font-dm-sans truncate text-xs text-ink-muted">
              {[account.bank, account.country].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-2.5">
          <p className="font-dm-sans text-xs text-ink-muted">Recorded</p>
          <p className="font-dm-mono text-sm tabular-nums text-ink">
            {formatMoney(account.balance, currency)}
            <span className={`font-dm-sans ml-2 text-xs ${days === null || days > 14 ? 'text-warning' : 'text-ink-faint'}`}>
              {ago(days)}
            </span>
          </p>
        </div>
      </div>

      <label className="mt-4 block">
        <span className="flex items-baseline justify-between gap-3">
          <span id="guided-title-balance" className="font-dm-sans text-xs font-medium text-ink-muted">
            Balance now ({currency})
          </span>
          {aud !== null ? <span className="font-dm-sans text-[11px] text-ink-faint">≈ {formatMoney(aud, 'AUD')}</span> : null}
        </span>
        <div className="relative mt-1">
          <input
            ref={inputRef}
            className={`${inputClass} font-dm-mono text-xl tabular-nums ${changePct !== null ? 'pr-28' : ''}`}
            value={text}
            inputMode="decimal"
            enterKeyHint="next"
            autoComplete="off"
            autoFocus
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              if (TYPING_OK.test(e.target.value)) setText(e.target.value)
            }}
          />
          {changePct !== null ? (
            <span
              aria-label={`${up ? 'Up' : 'Down'} ${Math.abs(changePct).toFixed(1)} percent`}
              className={`font-dm-mono pointer-events-none absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                up ? 'bg-primary/15 text-primary' : 'bg-accent-pink/15 text-accent-pink'
              }`}
            >
              <span aria-hidden>{up ? '▲' : '▼'}</span>
              {up ? '+' : '-'}
              {Math.abs(changePct) >= 100 ? Math.abs(changePct).toFixed(0) : Math.abs(changePct).toFixed(1)}%
            </span>
          ) : null}
        </div>
      </label>

      <div className="mt-4 flex items-center gap-2">
        {index > 0 || reviewing ? (
          <button type="button" onClick={onBack} onMouseDown={keepFocus} className={GHOST}>
            Back
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onDecide({ kind: 'skip', balance: round2(account.balance) })}
          onMouseDown={keepFocus}
          className={GHOST}
        >
          Skip
        </button>
        <button type="submit" onMouseDown={keepFocus} disabled={!next} className={PRIMARY}>
          {unchanged ? 'Still correct' : next ? 'Save new balance' : 'Enter a number'}
        </button>
      </div>
    </form>
  )
}

function Row({ left, right, onClick }) {
  const inner = (
    <>
      <span className="font-dm-sans min-w-0 truncate text-sm text-ink">{left}</span>
      <span className="font-dm-mono shrink-0 text-xs tabular-nums text-ink-muted">{right}</span>
    </>
  )
  return onClick ? (
    <button type="button" onClick={onClick} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-surface-1/60">
      {inner}
    </button>
  ) : (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">{inner}</div>
  )
}

function Review({ list, decisions, rates, onJump, onBack, onClose, onSave }) {
  const { pending } = useWrite()
  const [actor, setActorState] = useState(() => getActor())
  const [error, setError] = useState(/** @type {string | null} */ (null))
  const s = summarise(list, decisions, rates)
  const writes = s.updates.length

  const save = async () => {
    if (pending || !actor || writes === 0) return
    setError(null)
    const res = await onSave(s.updates)
    if (!res.ok) setError(res.error)
  }

  return (
    <div className="flex flex-1 flex-col">
      <Header
        title="Review"
        right={<CloseX onClick={onClose} disabled={pending} />}
      />
      <p className="font-dm-sans mt-1 text-xs text-ink-muted">
        {s.updated.length} updated · {s.confirmed.length} still correct · {s.skipped.length} skipped
        {s.undecided.length ? ` · ${s.undecided.length} not reached` : ''}
      </p>

      {s.updated.length > 0 && (
        <div className="mt-4">
          <p className="font-dm-sans mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Updated</p>
          <div className="divide-y divide-border/40 overflow-hidden rounded-xl border border-border/60 bg-canvas/50">
            {s.updated.map((u) => {
              const cur = String(u.account.currency || 'AUD').toUpperCase()
              return (
                <Row
                  key={u.account.id}
                  left={u.account.account_name}
                  right={`${formatMoney(u.from, cur)} → ${formatMoney(u.to, cur)}`}
                  onClick={() => onJump(u.account.id)}
                />
              )
            })}
          </div>
          {s.ratesReady && (
            <p className="font-dm-sans mt-2 text-right text-xs text-ink-muted">
              Net change <span className={`font-dm-mono tabular-nums ${s.netAud >= 0 ? 'text-primary' : 'text-negative'}`}>
                {s.netAud >= 0 ? '+' : ''}{formatMoney(s.netAud, 'AUD', { maxFractionDigits: 0 })}
              </span>
            </p>
          )}
        </div>
      )}

      {s.confirmed.length > 0 && (
        <p className="font-dm-sans mt-4 text-xs text-ink-muted">
          <span className="text-ink">{s.confirmed.length} still correct.</span> Their last-updated date will be set to today.
        </p>
      )}
      {s.skipped.length > 0 && (
        <p className="font-dm-sans mt-2 text-xs text-ink-muted">
          <span className="text-ink">{s.skipped.length} skipped.</span> Nothing is written for these.
        </p>
      )}
      {writes === 0 && <p className="font-dm-sans mt-4 text-sm text-ink-muted">Nothing to save yet.</p>}

      {error && (
        <FormError className="mt-3">{error}</FormError>
      )}

      <div className="mt-4">
        <ActorPicker actor={actor} onChange={setActorState} />
      </div>

      <div className="sticky bottom-0 z-10 -mx-5 mt-auto flex items-center gap-2 border-t border-border bg-surface px-5 pt-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        <button type="button" onClick={onBack} disabled={pending} className={GHOST}>
          Back
        </button>
        <button type="button" onClick={save} disabled={pending || !actor || writes === 0} className={PRIMARY}>
          {pending ? 'Saving…' : `Save ${writes} account${writes === 1 ? '' : 's'}`}
        </button>
      </div>
    </div>
  )
}

function Done({ count, synced, onSnapshot, onClose }) {
  return (
    <div className="flex flex-1 flex-col text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </div>
      <h2 id="guided-title" className="font-syne mt-3 text-lg font-extrabold tracking-tight text-ink">
        Balances saved
      </h2>
      <p className="font-dm-sans mt-1 text-sm text-ink-muted">
        {count} account{count === 1 ? '' : 's'} written. Save a snapshot now to record this check-in.
      </p>
      <div className="mt-auto flex items-center gap-2 pb-4 pt-5">
        <button type="button" onClick={onClose} className={GHOST}>
          Not now
        </button>
        <button type="button" onClick={onSnapshot} disabled={!synced} className={PRIMARY}>
          {synced ? 'Save snapshot' : 'Refreshing totals…'}
        </button>
      </div>
    </div>
  )
}

function ExitPrompt({ onKeepGoing, onKeep, onDiscard }) {
  return (
    <div className="flex flex-1 flex-col">
      <h2 id="guided-title" className="font-syne text-lg font-extrabold tracking-tight text-ink">
        Leave this update?
      </h2>
      <p className="font-dm-sans mt-1 text-sm text-ink-muted">
        Nothing has been saved to the sheet yet. You can keep your progress and finish later, or discard it.
      </p>
      <div className="mt-auto grid gap-2 pb-4 pt-5">
        <button type="button" onClick={onKeep} className={`${PRIMARY} flex-none`}>
          Keep progress and close
        </button>
        <button type="button" onClick={onKeepGoing} className="font-dm-sans rounded-xl border border-border py-2.5 text-sm font-medium text-ink transition hover:bg-surface-1">
          Keep going
        </button>
        <button type="button" onClick={onDiscard} className="font-dm-sans rounded-xl py-2.5 text-sm font-medium text-negative transition hover:bg-negative/10">
          Discard progress
        </button>
      </div>
    </div>
  )
}

export { AccountStep, Review, Done, ExitPrompt }
