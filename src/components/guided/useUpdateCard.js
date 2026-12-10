import { useCallback, useState } from 'react'
import { useGuidedUpdate } from '../../context/guidedUpdateContext.js'
import { daysSinceYmd, oldestUpdateYmd } from '../../utils/guidedUpdate.js'

export const DISMISSED_KEY = 'update_reminder_dismissed_at'
const DISMISS_MS = 14 * 24 * 60 * 60 * 1000
/** The fortnightly cadence: the card appears once any account's balance is this many days old. */
export const DUE_AFTER_DAYS = 14
/** From here the number turns amber: 14-15 days is still a normal fortnight, 16+ means one was missed. */
export const OVERDUE_AFTER_DAYS = 16

/**
 * Whether the "Update your balances" card should show, and what it says. It shows when saving is set up,
 * at least one account hasn't been updated for {@link DUE_AFTER_DAYS} days, and it wasn't dismissed
 * (dismissal lasts 14 days, per placement via `dismissKey`). `overdue` is true from {@link OVERDUE_AFTER_DAYS},
 * i.e. once the fortnightly check-in has clearly been missed, which is when the number turns amber.
 * @param {import('../../types/sheetTypes.js').AccountRow[]} accounts
 * @param {string} [dismissKey]
 */
export function useUpdateCard(accounts, dismissKey = DISMISSED_KEY) {
  const { canGuidedUpdate } = useGuidedUpdate()
  const [dismissed, setDismissed] = useState(() => {
    const ts = localStorage.getItem(dismissKey)
    return ts ? Date.now() - Number(ts) < DISMISS_MS : false
  })
  const dismiss = useCallback(() => {
    localStorage.setItem(dismissKey, String(Date.now()))
    setDismissed(true)
  }, [dismissKey])

  const days = daysSinceYmd(oldestUpdateYmd(accounts))
  const due = days === null || days >= DUE_AFTER_DAYS
  const overdue = days === null || days >= OVERDUE_AFTER_DAYS
  return { canGuidedUpdate, show: canGuidedUpdate && due && !dismissed, days, overdue, dismiss }
}
