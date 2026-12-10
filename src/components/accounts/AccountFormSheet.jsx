import { useState } from 'react'
import { FormError } from '../forms/FormError.jsx'
import { useWrite } from '../../context/useWrite.js'
import { getActor } from '../../utils/sheetWrite.js'
import {
  ACCOUNT_STATUSES,
  ACCOUNT_TYPES,
  COUNTRIES,
  COUNTRY_DEFAULT_CURRENCY,
  CURRENCIES,
  OWNERS,
  bankOptions,
  accountToForm,
  buildAccountChanges,
  RATE_TYPES,
  buildAccountPayload,
} from '../../utils/formPayloads.js'
import { ActorPicker } from '../ActorPicker.jsx'
import { InstitutionLogo } from '../InstitutionLogo.jsx'
import { ModalSheet } from '../ModalSheet.jsx'
import { Chips, Field, FormFooter, Group, inputClass } from '../forms/FormControls.jsx'
import { Select } from '../forms/Select.jsx'
import { DatePicker } from '../forms/DatePicker.jsx'

const NEW_BANK = '__new__'
const TYPING_OK = /^-?\d*\.?\d*$/

const INITIAL = {
  type: '',
  bankMode: /** @type {'existing' | 'new'} */ ('existing'),
  bank: '',
  newBank: '',
  iconUrl: '',
  accountName: '',
  country: 'AU',
  currency: 'AUD',
  owner: '',
  balance: '',
  status: 'active',
  interestRate: '',
  maturityDate: '',
  notes: '',
}

function AccountFormBody({ accounts, account, onClose }) {
  const { write, pending } = useWrite()
  const [form, setForm] = useState(() => (account ? accountToForm(account) : INITIAL))
  const [currencyTouched, setCurrencyTouched] = useState(Boolean(account))
  const [actor, setActorState] = useState(() => getActor())
  const [error, setError] = useState(/** @type {string | null} */ (null))

  const banks = bankOptions(accounts)
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const editing = Boolean(account)
  const isCash = form.type === 'cash'
  const showRate = RATE_TYPES.includes(form.type)
  const existingIcon = banks.find((b) => b.name === form.bank)?.iconUrl ?? ''
  const previewName = form.bankMode === 'new' ? form.newBank : form.bank

  const submit = async (e) => {
    e.preventDefault()
    if (pending || !actor) return
    if (editing) {
      const built = buildAccountChanges(form, banks, account)
      if (!built.ok) {
        setError(built.error)
        return
      }
      if (Object.keys(built.changes).length === 0) {
        setError('No changes to save.')
        return
      }
      setError(null)
      const res = await write(
        'updateAccount',
        { id: account.id, changes: built.changes },
        { successMessage: 'Account updated', toastErrors: false },
      )
      if (res.ok) onClose()
      else setError(res.error)
      return
    }
    const built = buildAccountPayload(form, banks)
    if (!built.ok) {
      setError(built.error)
      return
    }
    setError(null)
    const res = await write('createAccount', built.payload, { successMessage: 'Account added', toastErrors: false })
    if (res.ok) onClose()
    else setError(res.error)
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      <h2 id="account-form-title" className="font-syne text-lg font-extrabold tracking-tight text-ink">
        {editing ? 'Edit account' : 'New account'}
      </h2>

      <Field label="Type">
        <Select
          options={ACCOUNT_TYPES}
          value={form.type}
          placeholder="Choose a type"
          disabled={pending}
          onChange={(id) => set({ type: id })}
        />
      </Field>

      {form.type && !isCash && (
        <div className="space-y-3">
          <Field label="Bank">
            <Select
              options={[...banks.map((b) => ({ id: b.name, label: b.name })), { id: NEW_BANK, label: '+ Add new bank…', accent: true }]}
              value={form.bankMode === 'new' ? NEW_BANK : form.bank}
              placeholder="Choose a bank"
              disabled={pending}
              onChange={(id) =>
                id === NEW_BANK ? set({ bankMode: 'new', bank: '' }) : set({ bankMode: 'existing', bank: id })
              }
            />
          </Field>

          {form.bankMode === 'new' && (
            <>
              <Field label="Bank name">
                <input
                  className={inputClass}
                  value={form.newBank}
                  disabled={pending}
                  onChange={(e) => set({ newBank: e.target.value })}
                  autoComplete="off"
                />
              </Field>
              <Field label="Icon link (optional)" hint="Leave empty to use an initials avatar.">
                <input
                  className={inputClass}
                  value={form.iconUrl}
                  disabled={pending}
                  onChange={(e) => set({ iconUrl: e.target.value })}
                  inputMode="url"
                  autoComplete="off"
                  placeholder="https://…"
                />
              </Field>
            </>
          )}

          {previewName.trim() && (
            <div className="flex items-center gap-2">
              <InstitutionLogo
                name={previewName}
                iconUrl={form.bankMode === 'new' ? form.iconUrl.trim() : existingIcon}
                size={32}
              />
              <p className="font-dm-sans text-xs text-ink-faint">
                {form.bankMode === 'existing' && existingIcon ? 'Icon copied from your existing accounts.' : 'Icon preview'}
              </p>
            </div>
          )}
        </div>
      )}

      <Field label="Account name">
        <input
          className={inputClass}
          value={form.accountName}
          disabled={pending}
          onChange={(e) => set({ accountName: e.target.value })}
          autoComplete="off"
        />
      </Field>

      <Group label="Country">
        <Chips
          options={COUNTRIES}
          value={form.country}
          disabled={pending}
          onChange={(id) =>
            set({ country: id, ...(currencyTouched ? {} : { currency: COUNTRY_DEFAULT_CURRENCY[id] }) })
          }
        />
      </Group>

      <Group label="Currency">
        <Chips
          options={CURRENCIES.map((c) => ({ id: c, label: c }))}
          value={form.currency}
          disabled={pending}
          onChange={(id) => {
            setCurrencyTouched(true)
            set({ currency: id })
          }}
        />
      </Group>

      <Group label="Owner">
        <Chips options={OWNERS} value={form.owner} disabled={pending} onChange={(id) => set({ owner: id })} />
      </Group>

      {!editing && (
        <Field label={`Current balance (${form.currency})`}>
          <input
            className={`${inputClass} font-dm-mono tabular-nums`}
            value={form.balance}
            disabled={pending}
            inputMode="decimal"
            autoComplete="off"
            onChange={(e) => {
              if (TYPING_OK.test(e.target.value)) set({ balance: e.target.value })
            }}
          />
        </Field>
      )}

      <Field label="Status">
        <Select options={ACCOUNT_STATUSES} value={form.status} disabled={pending} onChange={(id) => set({ status: id })} />
      </Field>

      {showRate && (
        <Field label="Interest rate (% p.a., optional)">
          <input
            className={`${inputClass} font-dm-mono tabular-nums`}
            value={form.interestRate}
            disabled={pending}
            inputMode="decimal"
            autoComplete="off"
            onChange={(e) => {
              if (TYPING_OK.test(e.target.value)) set({ interestRate: e.target.value })
            }}
          />
        </Field>
      )}

      {form.type === 'term_deposit' && (
        <Field label="Maturity date (optional)">
          <DatePicker
            value={form.maturityDate}
            disabled={pending}
            clearable
            placeholder="Choose a date"
            onChange={(v) => set({ maturityDate: v })}
          />
        </Field>
      )}

      {editing && (
        <Field label="Notes (optional)">
          <textarea
            className={inputClass}
            rows={2}
            value={form.notes}
            disabled={pending}
            onChange={(e) => set({ notes: e.target.value })}
          />
        </Field>
      )}

      {editing && (
        <p className="font-dm-sans text-xs text-ink-faint">
          Account ID <span className="font-dm-mono">{account.id}</span> can't be changed. Update the balance from the account's own card.
        </p>
      )}

      {error && (
        <FormError className="">{error}</FormError>
      )}

      <ActorPicker actor={actor} onChange={setActorState} />

      <FormFooter>
        <button
          type="submit"
          disabled={pending || !actor}
          className="font-dm-sans flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-canvas transition hover:opacity-90 disabled:opacity-40"
        >
          {pending ? (editing ? 'Saving…' : 'Adding…') : editing ? 'Save changes' : 'Add account'}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={pending}
          className="font-dm-sans rounded-xl px-4 py-2.5 text-sm font-medium text-ink-muted transition hover:text-ink disabled:opacity-40"
        >
          Cancel
        </button>
      </FormFooter>
    </form>
  )
}

/**
 * Create-account bottom sheet (V3 ME-01), or edit when `account` is given (ME-03).
 * The script generates the id and sets last_updated; edits send only the fields that changed.
 * @param {{
 *   open: boolean, onClose: () => void,
 *   accounts: import('../../types/sheetTypes.js').AccountRow[],
 *   account?: import('../../types/sheetTypes.js').AccountRow,
 * }} props
 */
export function AccountFormSheet({ open, onClose, accounts, account }) {
  return (
    <ModalSheet open={open} onClose={onClose} labelledBy="account-form-title" tall>
      <AccountFormBody accounts={accounts} account={account} onClose={onClose} />
    </ModalSheet>
  )
}
