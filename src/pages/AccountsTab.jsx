import { useCallback, useEffect, useMemo, useState } from 'react'
import { scrollAppToTop } from '../utils/scrollAppToTop.js'
import { AnimatePresence, motion } from 'framer-motion'
import { useNavigation } from '../context/useNavigation.js'
import { DURATION, EASE_OUT, SPRING } from '../utils/motion.js'
import { convertToAud } from '../utils/currencyConvert.js'
import { formatMoney } from '../utils/formatCurrency.js'
import { getAccountsSheetEditUrl } from '../utils/goalsSheetUrl.js'
import { InstitutionLogo } from '../components/InstitutionLogo.jsx'
import { BalanceEditor } from '../components/accounts/BalanceEditor.jsx'
import { ArchiveAccount } from '../components/accounts/ArchiveAccount.jsx'
import { UpdateBalancesCard } from '../components/guided/UpdateBalancesCard.jsx'
import { useUpdateCard } from '../components/guided/useUpdateCard.js'
import { useGuidedUpdate } from '../context/guidedUpdateContext.js'
import { useWrite } from '../context/useWrite.js'
import { AccountFormSheet } from '../components/accounts/AccountFormSheet.jsx'
import { UpdateAllIcon } from '../components/icons/UpdateAllIcon.jsx'
import { NewButton } from '../components/forms/NewButton.jsx'

// ─── constants ───────────────────────────────────────────────────────────────

const COUNTRY_ORDER = ['AU', 'JP', 'EC']
const COUNTRY_META = {
  AU: { label: 'Australia', flagCode: 'au', native: 'AUD' },
  JP: { label: 'Japan', flagCode: 'jp', native: 'JPY' },
  EC: { label: 'Ecuador', flagCode: 'ec', native: 'USD' },
}

const TYPE_ORDER = ['cash', 'transaction', 'savings', 'term_deposit', 'super', 'other']
const TYPE_LABEL = {
  cash: 'Cash',
  transaction: 'Transaction',
  savings: 'Savings',
  term_deposit: 'Term deposit',
  super: 'Super',
  other: 'Other',
}

const OWNER_ORDER = ['gabriel', 'ana', 'joint']
const OWNER_LABEL = { gabriel: 'Gabriel', ana: 'Ana', joint: 'Joint' }
const OWNER_INITIAL = { gabriel: 'G', ana: 'A', joint: 'J' }
const AVATAR_G_URL = `${import.meta.env.BASE_URL}Avatar-G.png`
const AVATAR_A_URL = `${import.meta.env.BASE_URL}Avatar-A.png`

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'gabriel', label: 'Gabriel' },
  { id: 'ana', label: 'Ana' },
  { id: 'joint', label: 'Joint' },
]

const GROUP_OPTIONS = [
  { id: 'country', label: 'By Country' },
  { id: 'type', label: 'By Type' },
  { id: 'person', label: 'By Person' },
]

// ─── helpers ─────────────────────────────────────────────────────────────────

function norm(s) {
  return String(s ?? '').trim().toLowerCase()
}

function toAud(account, rates) {
  return convertToAud(Number(account.balance) || 0, String(account.currency), rates)
}

function sumToAud(accounts, rates) {
  return accounts.reduce((s, a) => s + toAud(a, rates), 0)
}

function daysAgo(iso) {
  if (!iso) return null
  const d = new Date(iso)
  if (isNaN(d.getTime())) return null
  return Math.floor((Date.now() - d.getTime()) / 86_400_000)
}

/**
 * Strip the bank name prefix from the account name to avoid repetition.
 * "CommBank" + "CommBank Savings" → "Savings"
 * "CommBank" + "CommBank" → null (fully duplicate, hide it)
 */
function stripBankPrefix(bank, accountName) {
  if (!accountName || !bank) return accountName || null
  const prefix = bank.trim()
  const name = accountName.trim()
  if (name.toLowerCase() === prefix.toLowerCase()) return null
  if (name.toLowerCase().startsWith(prefix.toLowerCase())) {
    const rest = name.slice(prefix.length).replace(/^[\s\-–—:]+/, '')
    return rest || null
  }
  return name
}

function fmtDate(iso) {
  if (!iso) return null
  const d = new Date(iso)
  if (isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
}

// ─── badges ──────────────────────────────────────────────────────────────────

function TypeBadge({ type }) {
  const cls =
    type === 'cash'
      ? 'bg-ink/10 text-ink'
      : type === 'savings'
        ? 'bg-primary/10 text-primary'
        : type === 'term_deposit' || type === 'super'
          ? 'bg-accent-gold/10 text-accent-gold'
          : 'bg-surface-1 text-ink-muted'
  return (
    <span
      className={`font-dm-sans inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${cls}`}
    >
      {TYPE_LABEL[type] ?? type}
    </span>
  )
}

function StatusBadge({ status }) {
  const map = {
    matured: ['bg-positive/10 text-positive', 'Matured'],
    pending_renewal: ['bg-accent-gold/10 text-accent-gold', 'Pending renewal'],
    inactive: ['bg-surface-1 text-ink-faint', 'Inactive'],
  }
  const entry = map[status]
  if (!entry) return null
  return (
    <span
      className={`font-dm-sans inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${entry[0]}`}
    >
      {entry[1]}
    </span>
  )
}

function OwnerInitial({ owner }) {
  const cls =
    owner === 'gabriel'
      ? 'bg-primary/15 text-primary'
      : owner === 'ana'
        ? 'bg-accent-pink/15 text-accent-pink'
        : 'bg-surface-1 text-ink-muted'
  return (
    <span
      className={`font-syne inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${cls}`}
    >
      {OWNER_INITIAL[owner] ?? (owner?.[0] ?? '?').toUpperCase()}
    </span>
  )
}

// ─── account row ─────────────────────────────────────────────────────────────

function AccountRow({ account, rates, staleThresholdDays, onEdit }) {
  const [open, setOpen] = useState(false)
  const { configured: canEdit, newRowId } = useWrite()
  const isNew = Boolean(account.id) && account.id === newRowId

  const t = norm(account.type)
  const st = norm(account.status)
  const owner = norm(account.owner)
  const days = daysAgo(account.last_updated)
  const isStale = days != null && days > staleThresholdDays
  const isInactive = st === 'inactive'
  const audAmt = toAud(account, rates)
  const showNativeAud = account.currency !== 'AUD' && rates?.JPY > 0 && rates?.USD > 0
  const showRate =
    (t === 'savings' || t === 'term_deposit' || t === 'super') &&
    account.interest_rate != null
  const hasDetail =
    canEdit || showRate || account.maturity_date || account.last_updated || account.notes

  return (
    <motion.div
      className={`overflow-hidden border-t border-border/40 ${isInactive ? 'opacity-40' : isStale ? 'border-l-2 border-l-warning/60' : ''}`}
      initial={isNew ? { backgroundColor: 'rgba(0, 200, 150, 0.22)' } : false}
      animate={{ backgroundColor: isNew ? ['rgba(0, 200, 150, 0.22)', 'rgba(0, 200, 150, 0)'] : 'rgba(0, 200, 150, 0)' }}
      exit={{ opacity: 0, x: 48, height: 0, transition: { duration: DURATION.base, ease: EASE_OUT } }}
      transition={{ duration: 1.6, ease: 'easeOut' }}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[44px] w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-1/50"
        aria-expanded={open}
      >
        <InstitutionLogo
          name={account.bank}
          iconUrl={account.icon_url}
          size={32}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-dm-sans text-sm font-medium text-ink">
              {account.bank}
            </span>
            {(() => {
              const label = stripBankPrefix(account.bank, account.account_name)
              return label ? (
                <span className="font-dm-sans truncate text-sm text-ink-muted">
                  {label}
                </span>
              ) : null
            })()}
            {isStale && (
              <span className="font-dm-mono animate-pulse shrink-0 text-[10px] text-warning">
                🕐 {days}d ago
              </span>
            )}
          </div>
          <div className="pointer-events-none mt-1.5 flex flex-wrap items-center gap-1.5">
            <TypeBadge type={t} />
            <StatusBadge status={st} />
            <OwnerInitial owner={owner} />
          </div>
        </div>

        <div className="shrink-0 text-right">
          <p className="font-dm-mono text-sm font-medium tabular-nums text-ink">
            {formatMoney(account.balance, account.currency)}
          </p>
          {showNativeAud && (
            <p className="font-dm-mono text-xs tabular-nums text-ink-muted">
              ≈ {formatMoney(audAmt, 'AUD')}
            </p>
          )}
        </div>

        {hasDetail && (
          <span
            className="mt-0.5 shrink-0 font-dm-sans text-xs text-ink-faint"
            style={{
              transition: 'transform 0.15s',
              transform: open ? 'rotate(180deg)' : 'none',
            }}
            aria-hidden
          >
            ▾
          </span>
        )}
      </button>

      <AnimatePresence initial={false}>
        {open && hasDetail && (
          <motion.div
            key="detail"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            style={{ overflow: 'hidden' }}
          >
            <div className="border-t border-border/30 bg-canvas px-4 pb-4 pt-3">
              <dl className="font-dm-mono space-y-1.5 text-xs">
                {showRate && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-muted">Interest rate</dt>
                    <dd className="text-ink">{account.interest_rate}% p.a.</dd>
                  </div>
                )}
                {account.maturity_date && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-muted">Maturity date</dt>
                    <dd className="text-ink">{fmtDate(account.maturity_date)}</dd>
                  </div>
                )}
                {account.last_updated && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-muted">Last updated</dt>
                    <dd className={isStale ? 'text-warning' : 'text-ink'}>
                      {fmtDate(account.last_updated)}
                    </dd>
                  </div>
                )}
                {account.notes && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-muted">Notes</dt>
                    <dd className="max-w-[65%] text-right text-ink">{account.notes}</dd>
                  </div>
                )}
              </dl>
              <BalanceEditor account={account} rates={rates} trailing={
                  <div className="flex items-center gap-3">
                    {onEdit && (
                      <button
                        type="button"
                        onClick={() => onEdit(account)}
                        className="font-dm-sans text-xs font-medium text-ink-faint underline-offset-2 transition hover:text-primary hover:underline"
                      >
                        Edit
                      </button>
                    )}
                    <ArchiveAccount account={account} rates={rates} />
                  </div>
                } />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// ─── collapsible section ─────────────────────────────────────────────────────

function AccountSection({
  sectionKey,
  title,
  subtitle,
  flagUrl,
  totalAud,
  nativeTotal,
  nativeCcy,
  count,
  collapsed,
  onToggle,
  accounts,
  rates,
  staleThresholdDays,
  onEdit,
  variant = 'default',
}) {
  const isRetirement = variant === 'retirement'

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: DURATION.fast } }}
      transition={{ layout: SPRING.soft, opacity: { duration: DURATION.base } }}
      className={`overflow-hidden rounded-xl border backdrop-blur-xl ${
        isRetirement ? 'border-accent-gold/40' : 'border-white/[0.06]'
      }`}
      style={{ background: 'rgba(22,27,34,0.6)', boxShadow: '0 1px 0 0 rgba(255,255,255,0.08) inset' }}
    >
      <button
        type="button"
        onClick={() => onToggle(sectionKey)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-1/30"
        aria-expanded={!collapsed}
      >
        <div className="flex min-w-0 items-center gap-2">
          {flagUrl && (
            <div className={`h-5 w-5 shrink-0 overflow-hidden rounded-full ${isRetirement ? 'bg-white' : ''}`}>
              <img
                src={flagUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            </div>
          )}
          <div className="min-w-0">
            <p className="font-syne text-sm font-bold text-ink">{title}</p>
            {subtitle && (
              <p className="font-dm-sans text-xs text-ink-muted">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="text-right">
            {nativeTotal != null && nativeCcy && nativeCcy !== 'AUD' && (
              <p className="font-dm-mono text-xs font-medium tabular-nums text-ink">
                {formatMoney(nativeTotal, nativeCcy)}
              </p>
            )}
            <p
              className={`font-dm-mono text-xs tabular-nums ${
                nativeCcy !== 'AUD' ? 'text-ink-muted' : 'font-medium text-ink'
              }`}
            >
              {formatMoney(totalAud, 'AUD')}
            </p>
            <p className="font-dm-sans text-[10px] text-ink-faint">
              {count} account{count === 1 ? '' : 's'}
            </p>
          </div>
          <span
            className="font-dm-sans text-xs text-ink-faint"
            style={{
              transition: 'transform 0.2s',
              transform: collapsed ? 'rotate(-90deg)' : 'none',
            }}
            aria-hidden
          >
            ▾
          </span>
        </div>
      </button>

      {!collapsed && (
        <div>
          <AnimatePresence initial={false}>
          {accounts.map((a) => (
            <AccountRow
              key={a.id || `${a.bank}-${a.account_name}`}
              account={a}
              rates={rates}
              staleThresholdDays={staleThresholdDays}
              onEdit={onEdit}
            />
          ))}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  )
}

// ─── main ────────────────────────────────────────────────────────────────────

/**
 * @param {{
 *   accounts: import('../types/sheetTypes.js').AccountRow[],
 *   loading: boolean,
 *   error: string | null,
 *   latestRates: { JPY: number, USD: number } | null,
 *   settings: import('../types/sheetTypes.js').SettingsRow | null,
 *   onRetryLoad?: () => void,
 *   spreadsheetId?: string,
 *   sheetGids?: Record<string, number>,
 * }} props
 */
export function AccountsTab({
  accounts = [],
  loading,
  error,
  latestRates,
  settings,
  onRetryLoad,
  spreadsheetId,
  sheetGids,
}) {
  const { accountsEntry } = useNavigation()
  const { configured: canWrite } = useWrite()
  const { openGuidedUpdate } = useGuidedUpdate()
  const updateCard = useUpdateCard(accounts, 'update_card_dismissed_accounts')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(/** @type {import('../types/sheetTypes.js').AccountRow | null} */ (null))
  const rates = useMemo(
    () => latestRates ?? { JPY: 0, USD: 0 },
    [latestRates],
  )
  const staleThresholdDays = settings?.stale_threshold_days ?? 30

  const accountsUrl = useMemo(
    () => spreadsheetId ? getAccountsSheetEditUrl(spreadsheetId, sheetGids) : null,
    [spreadsheetId, sheetGids],
  )

  const [activeFilter, setActiveFilter] = useState('all')
  const [groupMode, setGroupMode] = useState('country')
  const [collapsedSections, setCollapsedSections] = useState(() => new Set())
  const [searchQuery, setSearchQuery] = useState('')

  /* eslint-disable react-hooks/set-state-in-effect -- reset filters when Home drill-down context changes */
  useEffect(() => {
    setSearchQuery('')
    setGroupMode('country')
    if (accountsEntry.owner) {
      setActiveFilter(accountsEntry.owner)
      setCollapsedSections(new Set())
    } else if (accountsEntry.country) {
      setActiveFilter('all')
      const all = ['AU', 'JP', 'EC', 'retirement']
      setCollapsedSections(new Set(all.filter((s) => s !== accountsEntry.country)))
    } else if (accountsEntry.retirementOnly) {
      setActiveFilter('all')
      setCollapsedSections(new Set(['AU', 'JP', 'EC']))
    } else {
      setActiveFilter('all')
      setCollapsedSections(new Set())
    }
  }, [accountsEntry])
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    scrollAppToTop()
  }, [accountsEntry])

  const toggleSection = useCallback((key) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const handleGroupChange = useCallback((mode) => {
    setGroupMode(mode)
    setCollapsedSections(new Set())
  }, [])

  // Gabriel/Ana filters include joint to match home screen ownership totals
  const filteredAccounts = useMemo(() => {
    let result = accounts
    if (activeFilter === 'gabriel') {
      result = result.filter(
        (a) => norm(a.owner) === 'gabriel' || norm(a.owner) === 'joint',
      )
    } else if (activeFilter === 'ana') {
      result = result.filter(
        (a) => norm(a.owner) === 'ana' || norm(a.owner) === 'joint',
      )
    } else if (activeFilter === 'joint') {
      result = result.filter((a) => norm(a.owner) === 'joint')
    }
    return result
  }, [accounts, activeFilter])

  // Search filter applied on top of owner filter
  const searchedAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return filteredAccounts
    return filteredAccounts.filter(
      (a) =>
        norm(a.account_name).includes(q) ||
        norm(a.bank).includes(q) ||
        norm(a.owner).includes(q),
    )
  }, [filteredAccounts, searchQuery])

  const totalVisibleAud = useMemo(
    () => sumToAud(searchedAccounts, rates),
    [searchedAccounts, rates],
  )

  const sections = useMemo(() => {
    if (groupMode === 'country') {
      const result = []
      for (const cc of COUNTRY_ORDER) {
        const meta = COUNTRY_META[cc]
        const accs = searchedAccounts.filter(
          (a) => norm(a.country) === cc.toLowerCase() && norm(a.type) !== 'super',
        )
        if (!accs.length) continue
        const allSameCcy = accs.every(
          (a) => norm(a.currency) === meta.native.toLowerCase(),
        )
        result.push({
          key: cc,
          title: meta.label,
          flagUrl: `https://flagcdn.com/w40/${meta.flagCode}.png`,
          totalAud: sumToAud(accs, rates),
          nativeTotal: allSameCcy
            ? accs.reduce((s, a) => s + (Number(a.balance) || 0), 0)
            : null,
          nativeCcy: meta.native,
          count: accs.length,
          accounts: accs,
          variant: 'default',
        })
      }
      const superAccs = searchedAccounts.filter((a) => norm(a.type) === 'super')
      if (superAccs.length) {
        result.push({
          key: 'retirement',
          title: 'Retirement',
          subtitle: 'Superannuation',
          flagUrl: `${import.meta.env.BASE_URL}retirement-couple.png`,
          totalAud: sumToAud(superAccs, rates),
          nativeTotal: null,
          nativeCcy: 'AUD',
          count: superAccs.length,
          accounts: superAccs,
          variant: 'retirement',
        })
      }
      return result
    }

    if (groupMode === 'type') {
      return TYPE_ORDER.flatMap((type) => {
        const accs = searchedAccounts.filter((a) => norm(a.type) === type)
        if (!accs.length) return []
        return [
          {
            key: type,
            title: TYPE_LABEL[type] ?? type,
            totalAud: sumToAud(accs, rates),
            nativeTotal: null,
            nativeCcy: 'AUD',
            count: accs.length,
            accounts: accs,
            variant: 'default',
          },
        ]
      })
    }

    if (groupMode === 'person') {
      return OWNER_ORDER.flatMap((owner) => {
        const accs = searchedAccounts.filter((a) => norm(a.owner) === owner)
        if (!accs.length) return []
        return [
          {
            key: owner,
            title: OWNER_LABEL[owner] ?? owner,
            totalAud: sumToAud(accs, rates),
            nativeTotal: null,
            nativeCcy: 'AUD',
            count: accs.length,
            accounts: accs,
            variant: 'default',
          },
        ]
      })
    }

    return []
  }, [searchedAccounts, groupMode, rates])

  const isEmptyAccountSheet = !loading && !error && accounts.length === 0

  if (isEmptyAccountSheet) {
    return (
      <div className="space-y-4 pb-6">
        <header>
          <h1 className="font-syne text-2xl font-extrabold tracking-tight text-ink">
            Accounts
          </h1>
          <p className="font-dm-sans mt-1 text-sm text-ink-muted">No data loaded yet.</p>
        </header>
        <div className="rounded-xl border border-dashed border-border bg-surface/60 px-4 py-8 text-center">
          <p className="font-dm-sans text-sm text-ink-muted">
            No account rows were returned from Google Sheets.
          </p>
          <p className="font-dm-sans mt-2 text-xs text-ink-faint">
            Add accounts on the Accounts tab in your spreadsheet, then save.
          </p>
          {onRetryLoad ? (
            <button
              type="button"
              onClick={onRetryLoad}
              className="font-dm-sans mt-4 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-canvas transition hover:opacity-90"
            >
              Try again
            </button>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 pb-6 pt-8 px-5">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-syne text-2xl font-extrabold tracking-tight text-ink">
            Accounts
          </h1>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            {loading ? (
              <p className="font-dm-sans text-sm text-ink-muted">Loading…</p>
            ) : (
              <>
                <span className="font-dm-mono text-xl font-bold tabular-nums text-primary">
                  {formatMoney(totalVisibleAud, 'AUD', { maxFractionDigits: 0 })}
                </span>
                <span className="font-dm-sans text-xs text-ink-muted">
                  · {searchedAccounts.length} account
                  {searchedAccounts.length === 1 ? '' : 's'}
                </span>
              </>
            )}
          </div>
        </div>
      </header>

      {canWrite ? (
        <div className="flex flex-wrap items-center gap-2">
          <NewButton label="New account" square onClick={() => setFormOpen(true)} />
          {updateCard.canGuidedUpdate ? (
            <button
              type="button"
              onClick={openGuidedUpdate}
              aria-label="Update all balances"
              title="Update all balances"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-1/50 text-ink-muted transition hover:bg-surface-1 hover:text-ink"
            >
              <UpdateAllIcon size={18} />
            </button>
          ) : null}
        </div>
      ) : null}

      <UpdateBalancesCard state={updateCard} className="" />

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-negative/40 bg-negative/10 px-3 py-2">
          <p className="font-dm-sans min-w-0 flex-1 text-sm text-negative">{error}</p>
          {onRetryLoad ? (
            <button
              type="button"
              onClick={onRetryLoad}
              className="font-dm-sans shrink-0 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-surface-1"
            >
              Try again
            </button>
          ) : null}
        </div>
      )}

      <div className="flex flex-wrap gap-2 pb-0.5">
        {FILTER_OPTIONS.map((opt) => {
          const isActive = activeFilter === opt.id
          const hasSingleAvatar = isActive && (opt.id === 'gabriel' || opt.id === 'ana')
          const hasJointAvatar = isActive && opt.id === 'joint'
          const avatarSrc = opt.id === 'gabriel' ? AVATAR_G_URL : opt.id === 'ana' ? AVATAR_A_URL : null
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setActiveFilter(opt.id)}
              className={`font-dm-sans shrink-0 rounded-full text-sm font-medium transition-colors ${
                hasSingleAvatar ? 'flex items-center gap-1.5 py-1 pl-1 pr-3.5'
                : hasJointAvatar ? 'flex items-center gap-1.5 py-1 pl-1 pr-3.5'
                : 'px-4 py-1.5'
              } ${
                isActive
                  ? 'bg-primary text-canvas'
                  : 'border border-border bg-surface text-ink-muted hover:bg-surface-1'
              }`}
            >
              {hasSingleAvatar && (
                <img src={avatarSrc} alt="" className="h-6 w-6 rounded-full object-cover border border-white/20" />
              )}
              {hasJointAvatar && (
                <div className="relative h-6 w-8 shrink-0">
                  <img src={AVATAR_G_URL} alt="" className="absolute left-0 h-6 w-6 rounded-full object-cover border border-white/20" />
                  <img src={AVATAR_A_URL} alt="" className="absolute right-0 h-6 w-6 rounded-full object-cover border border-white/20" />
                </div>
              )}
              {opt.label}
            </button>
          )
        })}
      </div>

      {/* Search input */}
      <div className="relative">
        <svg
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <circle cx="11" cy="11" r="8" />
          <path d="M21 21l-4.35-4.35" />
        </svg>
        <input
          type="text"
          placeholder="Search accounts…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="font-dm-sans w-full rounded-xl border border-border bg-surface py-2.5 pl-9 pr-9 text-base text-ink placeholder:text-ink-faint focus:border-primary focus:outline-none"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint transition hover:text-ink"
            aria-label="Clear search"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        ) : null}
      </div>

      <div className="flex gap-1 rounded-lg border border-border bg-surface p-1">
        {GROUP_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => handleGroupChange(opt.id)}
            className={`font-dm-sans flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
              groupMode === opt.id
                ? 'bg-surface-1 text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {!loading && sections.length === 0 ? (
        <p className="font-dm-sans py-10 text-center text-sm text-ink-muted">
          {searchQuery.trim()
            ? 'No accounts match your search.'
            : 'No accounts match this filter.'}
        </p>
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
          {sections.map((s) => (
            <AccountSection
              key={s.key}
              sectionKey={s.key}
              title={s.title}
              subtitle={s.subtitle}
              flagUrl={s.flagUrl}
              totalAud={s.totalAud}
              nativeTotal={s.nativeTotal}
              nativeCcy={s.nativeCcy}
              count={s.count}
              collapsed={collapsedSections.has(s.key)}
              onToggle={toggleSection}
              accounts={s.accounts}
              rates={rates}
              staleThresholdDays={staleThresholdDays}
              onEdit={canWrite ? setEditing : undefined}
              variant={s.variant}
            />
          ))}
          </AnimatePresence>
        </div>
      )}

      {!canWrite && (
        <div className="pt-2">
          {accountsUrl ? (
            <a
              href={accountsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-dm-sans flex w-full items-center justify-center rounded-xl bg-primary py-3 text-center text-sm font-semibold text-canvas transition hover:opacity-90"
            >
              Update accounts in Google Sheets
            </a>
          ) : (
            <p className="font-dm-sans text-center text-xs text-ink-faint">
              Set VITE_SHEET_ID to enable the sheet link.
            </p>
          )}
        </div>
      )}

      <AccountFormSheet open={formOpen} onClose={() => setFormOpen(false)} accounts={accounts} />
      <AccountFormSheet
        key={editing?.id ?? 'none'}
        open={editing !== null}
        onClose={() => setEditing(null)}
        accounts={accounts}
        account={editing ?? undefined}
      />
    </div>
  )
}
