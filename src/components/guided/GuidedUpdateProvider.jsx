import { useCallback, useEffect, useMemo, useState } from 'react'
import { GuidedUpdateContext } from '../../context/guidedUpdateContext.js'
import { useWrite } from '../../context/useWrite.js'
import { computeHomeMetrics } from '../../utils/financeAggregate.js'
import { getUpdatableAccounts, isSynced } from '../../utils/guidedUpdate.js'
import { getSnapshotOptions } from '../../utils/snapshotOptions.js'
import { ModalSheet } from '../ModalSheet.jsx'
import { SnapshotDialog } from '../home/SnapshotDialog.jsx'
import { AccountStep, Done, ExitPrompt, Review } from './GuidedUpdateBody.jsx'

const FRESH = { decisions: {}, index: 0, reviewing: false }
const SYNC_TIMEOUT_MS = 8000

/**
 * Guided "Update balances" flow (V3 ME-04). Holds the draft here so closing with "keep progress"
 * and reopening resumes where the user left off. Nothing is sent until the review screen: one
 * updateBalances call writes every changed and confirmed account.
 * @param {{
 *   accounts: import('../../types/sheetTypes.js').AccountRow[],
 *   settings: import('../../types/sheetTypes.js').SettingsRow | null,
 *   latestRates: { JPY: number, USD: number } | null,
 *   netWorthSnapshots: import('../../types/sheetTypes.js').NetWorthSnapshotRow[],
 *   children: import('react').ReactNode,
 * }} props
 */
export function GuidedUpdateProvider({ accounts, settings, latestRates, netWorthSnapshots, children }) {
  const { configured, write } = useWrite()
  const list = useMemo(() => getUpdatableAccounts(accounts), [accounts])

  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(FRESH)
  const [confirmExit, setConfirmExit] = useState(false)
  const [saved, setSaved] = useState(/** @type {{ updates: { id: string, balance: number }[] } | null} */ (null))
  const [timedOut, setTimedOut] = useState(false)
  const [snapshotOpen, setSnapshotOpen] = useState(false)

  const total = list.length
  const decidedCount = Object.keys(draft.decisions).length

  const openGuidedUpdate = useCallback(() => {
    if (!configured) return
    setConfirmExit(false)
    if (saved) {
      setDraft(FRESH)
      setSaved(null)
    }
    setOpen(true)
  }, [configured, saved])

  const requestClose = useCallback(() => {
    if (saved || decidedCount === 0) {
      setOpen(false)
      return
    }
    setConfirmExit(true)
  }, [saved, decidedCount])

  const decide = (d) => {
    const acct = list[draft.index]
    if (!acct) return
    const decisions = { ...draft.decisions, [acct.id]: d }
    const last = draft.index + 1 >= total
    setDraft({
      decisions,
      index: draft.reviewing || last ? total : draft.index + 1,
      reviewing: false,
    })
  }

  const onSave = async (updates) => {
    const res = await write('updateBalances', { updates }, { successMessage: 'Balances saved', toastErrors: false })
    if (res.ok) {
      setTimedOut(false)
      setSaved({ updates })
      setDraft(FRESH)
    }
    return res
  }

  // Don't block "Save snapshot" forever if the refetch never reflects a balance (e.g. rounding).
  useEffect(() => {
    if (!saved) return undefined
    const id = setTimeout(() => setTimedOut(true), SYNC_TIMEOUT_MS)
    return () => clearTimeout(id)
  }, [saved])

  const synced = saved ? timedOut || isSynced(accounts, saved.updates) : false

  const metrics = useMemo(() => computeHomeMetrics(accounts, settings, latestRates), [accounts, settings, latestRates])
  const snapshotTotals = {
    total_aud: metrics.netWorthAud,
    liquid_aud: metrics.liquidAud,
    deposits_aud: metrics.depositsAud,
  }
  const snapshotOptions = useMemo(() => getSnapshotOptions(netWorthSnapshots), [netWorthSnapshots])
  const ratesReady = Boolean(latestRates && latestRates.JPY > 0 && latestRates.USD > 0)

  const value = useMemo(
    () => ({ openGuidedUpdate, canGuidedUpdate: configured && total > 0 }),
    [openGuidedUpdate, configured, total],
  )

  const current = draft.index < total ? list[draft.index] : null

  let body
  if (confirmExit) {
    body = (
      <ExitPrompt
        onKeepGoing={() => setConfirmExit(false)}
        onKeep={() => {
          setConfirmExit(false)
          setOpen(false)
        }}
        onDiscard={() => {
          setConfirmExit(false)
          setDraft(FRESH)
          setOpen(false)
        }}
      />
    )
  } else if (saved) {
    body = (
      <Done
        count={saved.updates.length}
        synced={synced}
        onClose={() => setOpen(false)}
        onSnapshot={() => {
          setOpen(false)
          setSnapshotOpen(true)
        }}
      />
    )
  } else if (current) {
    body = (
      <AccountStep
        key={current.id}
        account={current}
        decision={draft.decisions[current.id]}
        index={draft.index}
        total={total}
        rates={latestRates}
        ratesReady={ratesReady}
        reviewing={draft.reviewing}
        onDecide={decide}
        onBack={() =>
          setDraft((d) => ({ ...d, index: d.reviewing ? total : Math.max(0, d.index - 1), reviewing: false }))
        }
        onClose={requestClose}
      />
    )
  } else {
    body = (
      <Review
        list={list}
        decisions={draft.decisions}
        rates={latestRates}
        onJump={(id) => setDraft((d) => ({ ...d, index: Math.max(0, list.findIndex((a) => a.id === id)), reviewing: true }))}
        onBack={() => setDraft((d) => ({ ...d, index: Math.max(0, total - 1), reviewing: false }))}
        onClose={requestClose}
        onSave={onSave}
      />
    )
  }

  return (
    <GuidedUpdateContext.Provider value={value}>
      {children}
      <ModalSheet open={open} onClose={requestClose} labelledBy="guided-title" tall>
        {body}
      </ModalSheet>
      <SnapshotDialog
        open={snapshotOpen}
        onClose={() => setSnapshotOpen(false)}
        totals={snapshotTotals}
        options={snapshotOptions}
      />
    </GuidedUpdateContext.Provider>
  )
}
