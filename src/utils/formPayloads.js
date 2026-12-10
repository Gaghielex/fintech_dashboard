import { GOAL_ACCENTS, isGoalCategory } from './goalCategories.js'

const NUMBER = /^-?(\d+\.?\d*|\.\d+)$/
const URL_RE = /^https?:\/\/\S+$/i

export const COUNTRIES = [
  { id: 'AU', label: 'Australia' },
  { id: 'JP', label: 'Japan' },
  { id: 'EC', label: 'Ecuador' },
]
export const CURRENCIES = ['AUD', 'JPY', 'USD', 'EUR']
export const COUNTRY_DEFAULT_CURRENCY = { AU: 'AUD', JP: 'JPY', EC: 'USD' }
export const ACCOUNT_TYPES = [
  { id: 'cash', label: 'Cash' },
  { id: 'transaction', label: 'Transaction' },
  { id: 'savings', label: 'Savings' },
  { id: 'term_deposit', label: 'Term deposit' },
  { id: 'super', label: 'Super' },
  { id: 'other', label: 'Other' },
]
/** Account types that can carry an interest rate (super funds report a rate too). */
export const RATE_TYPES = ['savings', 'term_deposit', 'super']
export const ACCOUNT_STATUSES = [
  { id: 'active', label: 'Active' },
  { id: 'matured', label: 'Matured' },
  { id: 'pending_renewal', label: 'Pending renewal' },
  { id: 'inactive', label: 'Inactive' },
]
export const OWNERS = [
  { id: 'gabriel', label: 'Gabriel' },
  { id: 'ana', label: 'Ana' },
  { id: 'joint', label: 'Joint' },
]

export function todayYmd(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${m}-${d}`
}

function isRealDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return false
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3])
}

/**
 * Unique banks already in the Accounts tab (trimmed, case-insensitive), with the first icon found.
 * "Cash" is excluded because cash accounts don't use a bank.
 * @param {import('../types/sheetTypes.js').AccountRow[]} accounts
 * @returns {{ name: string, iconUrl: string }[]}
 */
export function bankOptions(accounts) {
  const map = new Map()
  for (const a of accounts) {
    const name = String(a.bank ?? '').trim()
    const key = name.toLowerCase()
    if (!key || key === 'cash') continue
    const hit = map.get(key)
    if (!hit) map.set(key, { name, iconUrl: a.icon_url ? String(a.icon_url) : '' })
    else if (!hit.iconUrl && a.icon_url) hit.iconUrl = String(a.icon_url)
  }
  return [...map.values()].sort((x, y) => x.name.localeCompare(y.name))
}

/**
 * @typedef {{ ok: true, payload: Record<string, unknown> } | { ok: false, error: string }} PayloadResult
 */

/**
 * @param {{
 *   type: string, bankMode: 'existing' | 'new', bank: string, newBank: string, iconUrl: string,
 *   accountName: string, country: string, currency: string, owner: string, balance: string,
 *   status: string, interestRate: string, maturityDate: string,
 * }} form
 * @param {{ name: string, iconUrl: string }[]} banks
 * @returns {PayloadResult}
 */
export function buildAccountPayload(form, banks) {
  const type = form.type
  if (!type) return { ok: false, error: 'Choose an account type.' }

  let bank = ''
  let iconUrl = ''
  if (type !== 'cash') {
    if (form.bankMode === 'new') {
      bank = form.newBank.trim()
      if (!bank) return { ok: false, error: 'Enter the bank name.' }
      iconUrl = form.iconUrl.trim()
      if (iconUrl && !URL_RE.test(iconUrl)) {
        return { ok: false, error: 'The icon link must start with http:// or https://.' }
      }
    } else {
      if (!form.bank) return { ok: false, error: 'Choose a bank, or add a new one.' }
      bank = form.bank
      iconUrl = banks.find((b) => b.name === form.bank)?.iconUrl ?? ''
    }
  }

  const accountName = form.accountName.trim()
  if (!accountName) return { ok: false, error: 'Enter an account name.' }
  if (!form.owner) return { ok: false, error: 'Choose who owns it.' }
  if (!NUMBER.test(form.balance.trim())) return { ok: false, error: 'Enter the current balance as a number.' }

  /** @type {Record<string, unknown>} */
  const payload = {
    account_name: accountName,
    country: form.country,
    currency: form.currency,
    type,
    owner: form.owner,
    balance: Number(form.balance.trim()),
    status: form.status,
  }
  if (bank) payload.bank = bank
  if (iconUrl) payload.icon_url = iconUrl

  if (RATE_TYPES.includes(type) && form.interestRate.trim() !== '') {
    const rate = form.interestRate.trim()
    if (!NUMBER.test(rate) || Number(rate) < 0 || Number(rate) > 100) {
      return { ok: false, error: 'Interest rate must be a number between 0 and 100.' }
    }
    payload.interest_rate = Number(rate)
  }
  if (type === 'term_deposit' && form.maturityDate) {
    if (!isRealDate(form.maturityDate)) return { ok: false, error: 'Enter a valid maturity date.' }
    payload.maturity_date = form.maturityDate
  }
  return { ok: true, payload }
}

/**
 * @param {{
 *   name: string, subtitle: string, target: string, start: string, due: string,
 *   accent: string, category: string, iconUrl: string, notes: string,
 * }} form
 * @returns {PayloadResult}
 */
export function buildGoalPayload(form) {
  const name = form.name.trim()
  if (!name) return { ok: false, error: 'Enter a goal name.' }
  const target = form.target.trim().replace(/,/g, '')
  if (!NUMBER.test(target) || Number(target) <= 0) {
    return { ok: false, error: 'Enter a target amount greater than zero.' }
  }
  if (!isRealDate(form.start)) return { ok: false, error: 'Choose a start date.' }
  if (!isRealDate(form.due)) return { ok: false, error: 'Choose a due date.' }
  if (form.due <= form.start) return { ok: false, error: 'The due date must be after the start date.' }
  if (!isGoalCategory(form.category)) return { ok: false, error: 'Choose a category.' }
  if (!GOAL_ACCENTS.includes(form.accent)) return { ok: false, error: 'Choose an accent colour.' }
  const iconUrl = form.iconUrl.trim()
  if (iconUrl && !URL_RE.test(iconUrl)) {
    return { ok: false, error: 'The image link must start with http:// or https://.' }
  }

  /** @type {Record<string, unknown>} */
  const payload = {
    goal_name: name,
    target_amount_aud: Number(target),
    start_date: form.start,
    due_date: form.due,
    accent: form.accent,
    category: form.category,
  }
  if (form.subtitle.trim()) payload.subtitle = form.subtitle.trim()
  if (iconUrl) payload.icon_url = iconUrl
  if (form.notes.trim()) payload.notes = form.notes.trim()
  return { ok: true, payload }
}

// ─── edit (V3 ME-03) ─────────────────────────────────────────────────────────

/** Sheet dates arrive as strings; keep only a clean yyyy-mm-dd, else blank so the picker starts empty. */
function ymd(v) {
  const s = String(v ?? '').trim().slice(0, 10)
  return isRealDate(s) ? s : ''
}

const numStr = (n) => (n === null || n === undefined || Number.isNaN(Number(n)) ? '' : String(n))

/**
 * Prefill for the account form. Bank stays "existing" mode when the bank is known.
 * @param {import('../types/sheetTypes.js').AccountRow} a
 */
export function accountToForm(a) {
  return {
    type: String(a.type || ''),
    bankMode: /** @type {'existing' | 'new'} */ ('existing'),
    bank: String(a.bank ?? '').trim().toLowerCase() === 'cash' ? '' : String(a.bank ?? '').trim(),
    newBank: '',
    iconUrl: '',
    accountName: String(a.account_name || ''),
    country: String(a.country || 'AU'),
    currency: String(a.currency || 'AUD'),
    owner: String(a.owner || ''),
    balance: numStr(a.balance),
    status: String(a.status || 'active'),
    interestRate: numStr(a.interest_rate),
    maturityDate: ymd(a.maturity_date),
    notes: String(a.notes ?? ''),
  }
}

/**
 * Only the fields that changed, ready for `updateAccount`. The balance is edited inline, so it is never
 * part of this form. Fields hidden for the chosen type are left alone, never cleared.
 * @returns {{ ok: true, changes: Record<string, unknown> } | { ok: false, error: string }}
 */
export function buildAccountChanges(form, banks, account) {
  const built = buildAccountPayload({ ...form, balance: numStr(account.balance) || '0' }, banks)
  if (!built.ok) return built
  const p = built.payload
  const changes = /** @type {Record<string, unknown>} */ ({})
  const same = (a, b) => String(a ?? '').trim() === String(b ?? '').trim()

  for (const k of ['account_name', 'country', 'currency', 'type', 'owner', 'status']) {
    if (!same(p[k], account[k])) changes[k] = p[k]
  }

  if (p.type !== 'cash') {
    const bankChanged = !same(p.bank, account.bank)
    if (bankChanged) {
      changes.bank = p.bank
      // A different bank brings its own icon (or none), so the old one is never carried over.
      changes.icon_url = p.icon_url ?? null
    } else if (form.bankMode === 'new' && p.icon_url && !same(p.icon_url, account.icon_url)) {
      changes.icon_url = p.icon_url
    }
  }

  if (RATE_TYPES.includes(String(p.type))) {
    const was = account.interest_rate
    const now = p.interest_rate ?? null
    if ((was ?? null) !== now) changes.interest_rate = now
  }
  if (p.type === 'term_deposit') {
    const was = ymd(account.maturity_date)
    const now = typeof p.maturity_date === 'string' ? p.maturity_date : ''
    if (was !== now) changes.maturity_date = now || null
  }
  if (!same(form.notes, account.notes)) changes.notes = form.notes.trim() || null
  return { ok: true, changes }
}

/**
 * @param {import('../types/sheetTypes.js').GoalRow} g
 */
export function goalToForm(g) {
  return {
    name: String(g.goal_name || ''),
    subtitle: String(g.subtitle ?? ''),
    target: numStr(g.target_amount_aud),
    start: ymd(g.start_date),
    due: ymd(g.due_date),
    accent: GOAL_ACCENTS.includes(String(g.accent)) ? String(g.accent) : 'teal',
    category: isGoalCategory(String(g.category)) ? String(g.category) : '',
    iconUrl: String(g.icon_url ?? ''),
    notes: String(g.notes ?? ''),
  }
}

/**
 * Only the fields that changed, ready for `updateGoal`. Category may stay empty for goals that have none yet.
 * @returns {{ ok: true, changes: Record<string, unknown> } | { ok: false, error: string }}
 */
export function buildGoalChanges(form, goal) {
  const noCategoryYet = !form.category && !goal.category
  const built = buildGoalPayload(noCategoryYet ? { ...form, category: 'other' } : form)
  if (!built.ok) return built
  const p = built.payload
  const changes = /** @type {Record<string, unknown>} */ ({})
  const same = (a, b) => String(a ?? '').trim() === String(b ?? '').trim()

  if (!same(p.goal_name, goal.goal_name)) changes.goal_name = p.goal_name
  if (Number(p.target_amount_aud) !== Number(goal.target_amount_aud)) changes.target_amount_aud = p.target_amount_aud
  if (p.start_date !== ymd(goal.start_date)) changes.start_date = p.start_date
  if (p.due_date !== ymd(goal.due_date)) changes.due_date = p.due_date
  if (!same(p.accent, goal.accent)) changes.accent = p.accent
  if (!noCategoryYet && !same(p.category, goal.category)) changes.category = p.category
  if (!same(p.subtitle, goal.subtitle)) changes.subtitle = p.subtitle ?? null
  if (!same(p.icon_url, goal.icon_url)) changes.icon_url = p.icon_url ?? null
  if (!same(p.notes, goal.notes)) changes.notes = p.notes ?? null
  return { ok: true, changes }
}
