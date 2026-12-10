import { formatMoney } from '../../utils/formatCurrency.js'
import { useState } from 'react'
import { computeGoalsStripStatus } from '../../utils/goalProgress.js'
import { isUpSaverSelected } from '../../utils/upSaverDefaults.js'

/**
 * @param {{
 *   liquidAud: number,
 *   ratesReady: boolean,
 *   goals: import('../../types/sheetTypes.js').GoalRow[],
 *   upSaversOnly: boolean,
 *   onUpSaversOnlyChange: (value: boolean) => void,
 *   upSaverAccounts: import('../../types/sheetTypes.js').AccountRow[],
 *   upSaverSelection: Record<string, boolean>,
 *   onUpSaverSelectionChange: (id: string, value: boolean) => void,
 * }} props
 */
export function GoalsLiquidStrip({
  liquidAud,
  ratesReady,
  goals,
  upSaversOnly,
  onUpSaversOnlyChange,
  upSaverAccounts,
  upSaverSelection,
  onUpSaverSelectionChange,
}) {
  const status = computeGoalsStripStatus(goals, liquidAud)
  const [listOpen, setListOpen] = useState(true)

  const hint = (() => {
    if (!upSaversOnly) return 'AUD liquid across all accounts'
    const selected = upSaverAccounts
      .filter((a) => isUpSaverSelected(upSaverSelection, a.id))
      .map((a) => a.account_name)
    if (selected.length === 0) return 'No Up savers selected'
    return selected.join(' + ')
  })()

  return (
    <section className="mb-6 space-y-3" aria-label="Available today for goals">
      <div className="rounded-xl border glass-card px-4 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-dm-sans text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
              Available today
            </p>
            <p className="font-dm-mono mt-1 text-2xl font-bold tabular-nums text-primary">
              {ratesReady ? formatMoney(liquidAud, 'AUD') : '—'}
            </p>
            <p className="font-dm-sans mt-1 text-xs text-ink-muted">{hint}</p>
          </div>
          <div className="text-right">
            <p className="font-dm-sans text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
              Combined goals
            </p>
            {ratesReady && goals.length > 0 ? (
              <StripStatusBadge tone={status.tone} label={status.headline} />
            ) : (
              <p className="font-dm-sans mt-1 text-xs text-ink-muted">—</p>
            )}
          </div>
        </div>
      </div>

      {/* Main toggle + sub-toggles in one card */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex items-center gap-2 pr-4">
          <label className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 py-3 pl-4">
            <span className="font-dm-sans text-sm text-ink-muted">
              Only Up savers account
            </span>
            <Toggle checked={upSaversOnly} onChange={onUpSaversOnlyChange} />
          </label>
          {upSaversOnly && upSaverAccounts.length > 0 && (
            <button
              type="button"
              onClick={() => setListOpen((o) => !o)}
              aria-expanded={listOpen}
              aria-label={listOpen ? 'Hide Up savers list' : 'Show Up savers list'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-faint transition hover:bg-surface-1 hover:text-ink"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
                style={{ transition: 'transform 0.2s', transform: listOpen ? 'rotate(180deg)' : 'none' }}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          )}
        </div>

        {upSaversOnly && listOpen && upSaverAccounts.length > 0 && (
          <div className="border-t border-border/50 bg-surface-1/40 px-4 py-2.5 space-y-2.5">
            {upSaverAccounts.map((a) => (
              <SubToggleRow
                key={a.id}
                label={a.account_name}
                checked={isUpSaverSelected(upSaverSelection, a.id)}
                onChange={(v) => onUpSaverSelectionChange(a.id, v)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function Toggle({ checked, onChange }) {
  return (
    <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        className="absolute inset-0 rounded-full bg-surface-1 transition-colors peer-checked:bg-primary/40 peer-focus-visible:ring-2 peer-focus-visible:ring-primary/50"
        aria-hidden
      />
      <span
        className="pointer-events-none relative ml-0.5 h-5 w-5 rounded-full bg-ink-faint transition-transform peer-checked:translate-x-5 peer-checked:bg-primary"
        aria-hidden
      />
    </span>
  )
}

function SubToggleRow({ label, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      <span className="font-dm-sans text-xs text-ink-muted">{label}</span>
      <span className="relative inline-flex h-5 w-9 shrink-0 items-center">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          className="absolute inset-0 rounded-full bg-surface-1 transition-colors peer-checked:bg-primary/40"
          aria-hidden
        />
        <span
          className="pointer-events-none relative ml-0.5 h-4 w-4 rounded-full bg-ink-faint transition-transform peer-checked:translate-x-4 peer-checked:bg-primary"
          aria-hidden
        />
      </span>
    </label>
  )
}

/**
 * @param {{ tone: string, label: string }} props
 */
function StripStatusBadge({ tone, label }) {
  const cls =
    tone === 'ok'
      ? 'bg-primary/15 text-primary'
      : tone === 'critical'
        ? 'bg-negative/15 text-negative'
        : tone === 'behind'
          ? 'bg-warning/15 text-warning'
          : 'bg-surface-1 text-ink-muted'
  return (
    <span
      className={`font-dm-sans mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}
    >
      {label}
    </span>
  )
}
