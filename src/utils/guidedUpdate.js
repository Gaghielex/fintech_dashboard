import { convertToAud } from './currencyConvert.js'

const NUMBER = /^-?(\d+\.?\d*|\.\d+)$/

export const round2 = (n) => Math.round(Number(n) * 100) / 100

/** Accounts the guided flow walks through: everything except inactive ones, in sheet order. */
export function getUpdatableAccounts(accounts) {
  return accounts.filter((a) => String(a.status ?? '').trim().toLowerCase() !== 'inactive')
}

/** @returns {number | null} null when the text is not a number */
export function parseBalance(text) {
  const t = String(text ?? '').trim().replace(/,/g, '')
  return NUMBER.test(t) ? round2(t) : null
}

/**
 * @typedef {{ kind: 'update' | 'confirm' | 'skip', balance: number }} Decision
 */

/**
 * Turns the typed text and chosen action into a decision. A "new" balance equal to the current one
 * is a confirmation, so it still stamps last_updated.
 * @param {import('../types/sheetTypes.js').AccountRow} account
 * @param {string} text
 * @returns {Decision | null} null when the text isn't a valid number
 */
export function decide(account, text) {
  const n = parseBalance(text)
  if (n === null) return null
  const current = round2(account.balance)
  return n === current ? { kind: 'confirm', balance: current } : { kind: 'update', balance: n }
}

/**
 * @param {import('../types/sheetTypes.js').AccountRow[]} list
 * @param {Record<string, Decision>} decisions
 * @param {{ JPY: number, USD: number } | null} rates
 */
export function summarise(list, decisions, rates) {
  const ratesReady = Boolean(rates && rates.JPY > 0 && rates.USD > 0)
  const updated = []
  const confirmed = []
  const skipped = []
  const undecided = []
  let netAud = 0
  for (const a of list) {
    const d = decisions[a.id]
    if (!d) undecided.push(a)
    else if (d.kind === 'skip') skipped.push(a)
    else if (d.kind === 'confirm') confirmed.push(a)
    else {
      const from = round2(a.balance)
      const currency = String(a.currency || 'AUD').toUpperCase()
      const deltaAud = ratesReady && rates ? convertToAud(d.balance - from, currency, rates) : null
      if (deltaAud !== null) netAud += deltaAud
      updated.push({ account: a, from, to: d.balance, deltaAud })
    }
  }
  const updates = [
    ...updated.map((u) => ({ id: u.account.id, balance: u.to })),
    ...confirmed.map((a) => ({ id: a.id, balance: round2(a.balance) })),
  ]
  return { updated, confirmed, skipped, undecided, updates, netAud, ratesReady }
}

/** True once the refetched accounts show every changed balance, so totals are safe to snapshot. */
export function isSynced(accounts, updates) {
  const byId = new Map(accounts.map((a) => [a.id, a]))
  return updates.every((u) => {
    const a = byId.get(u.id)
    return !a || round2(a.balance) === round2(u.balance)
  })
}

/** Newest last_updated (YYYY-MM-DD) across accounts, or null. */
export function latestUpdateYmd(accounts) {
  let best = ''
  for (const a of accounts) {
    const d = String(a.last_updated ?? '').slice(0, 10)
    if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d > best) best = d
  }
  return best || null
}

/** Whole days from a YYYY-MM-DD date to today (local), never negative; null when the date is missing. */
export function daysSinceYmd(ymd, now = new Date()) {
  if (!ymd) return null
  const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return null
  const from = Date.UTC(y, m - 1, d)
  const to = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.max(0, Math.round((to - from) / 86400000))
}

/**
 * The stalest update date among accounts the flow covers (YYYY-MM-DD). Null when there is none, or when
 * any account has no valid date, since an account that was never updated is the stalest of all.
 */
export function oldestUpdateYmd(accounts) {
  const list = getUpdatableAccounts(accounts)
  if (list.length === 0) return null
  let oldest = ''
  for (const a of list) {
    const d = String(a.last_updated ?? '').slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null
    if (!oldest || d < oldest) oldest = d
  }
  return oldest
}
