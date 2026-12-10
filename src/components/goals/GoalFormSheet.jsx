import { useState } from 'react'
import { FormError } from '../forms/FormError.jsx'
import { useWrite } from '../../context/useWrite.js'
import { getActor } from '../../utils/sheetWrite.js'
import { GOAL_CATEGORIES } from '../../utils/goalCategories.js'
import { buildGoalChanges, buildGoalPayload, goalToForm, todayYmd } from '../../utils/formPayloads.js'
import { ActorPicker } from '../ActorPicker.jsx'
import { ModalSheet } from '../ModalSheet.jsx'
import { DatePicker } from '../forms/DatePicker.jsx'
import { nextDay } from '../../utils/dateYmd.js'
import { Chips, Field, FormFooter, Group, inputClass } from '../forms/FormControls.jsx'
import { CategoryIcon } from './CategoryIcon.jsx'
import { GoalAvatar } from './GoalAvatar.jsx'

const TYPING_OK = /^[\d,]*\.?\d*$/

const ACCENT_OPTIONS = [
  { id: 'teal', label: 'Teal', dot: 'bg-primary' },
  { id: 'gold', label: 'Gold', dot: 'bg-accent-gold' },
  { id: 'pink', label: 'Pink', dot: 'bg-accent-pink' },
  { id: 'orange', label: 'Orange', dot: 'bg-accent-orange' },
]

function GoalFormBody({ goal, onClose }) {
  const { write, pending } = useWrite()
  const [form, setForm] = useState(() => goal ? goalToForm(goal) : ({
    name: '',
    subtitle: '',
    target: '',
    start: todayYmd(),
    due: '',
    accent: 'teal',
    category: '',
    iconUrl: '',
    notes: '',
  }))
  const [actor, setActorState] = useState(() => getActor())
  const [error, setError] = useState(/** @type {string | null} */ (null))
  const editing = Boolean(goal)
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  const submit = async (e) => {
    e.preventDefault()
    if (pending || !actor) return
    if (editing) {
      const built = buildGoalChanges(form, goal)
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
        'updateGoal',
        { id: goal.id, changes: built.changes },
        { successMessage: 'Goal updated', toastErrors: false },
      )
      if (res.ok) onClose()
      else setError(res.error)
      return
    }
    const built = buildGoalPayload(form)
    if (!built.ok) {
      setError(built.error)
      return
    }
    setError(null)
    const res = await write('createGoal', built.payload, { successMessage: 'Goal added', toastErrors: false })
    if (res.ok) onClose()
    else setError(res.error)
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="goal-form-title" className="font-syne text-lg font-extrabold tracking-tight text-ink">
          {editing ? 'Edit goal' : 'New goal'}
        </h2>
        {form.category || form.iconUrl.trim() || form.name.trim() ? (
          <GoalAvatar
            name={form.name || 'Goal'}
            iconUrl={form.iconUrl.trim() || null}
            category={form.category}
            accent={form.accent}
            size={40}
          />
        ) : null}
      </div>

      <Field label="Goal name">
        <input
          className={inputClass}
          value={form.name}
          disabled={pending}
          onChange={(e) => set({ name: e.target.value })}
          autoComplete="off"
        />
      </Field>

      <Field label="Subtitle (optional)">
        <input
          className={inputClass}
          value={form.subtitle}
          disabled={pending}
          onChange={(e) => set({ subtitle: e.target.value })}
          autoComplete="off"
        />
      </Field>

      <Field label="Target amount (AUD)">
        <input
          className={`${inputClass} font-dm-mono tabular-nums`}
          value={form.target}
          disabled={pending}
          inputMode="decimal"
          autoComplete="off"
          onChange={(e) => {
            if (TYPING_OK.test(e.target.value)) set({ target: e.target.value })
          }}
        />
      </Field>

      <div className="grid grid-cols-1 gap-4">
        <Field label="Start date">
          <DatePicker value={form.start} disabled={pending} onChange={(v) => set({ start: v })} />
        </Field>
        <Field label="Due date">
          <DatePicker value={form.due} min={nextDay(form.start)} disabled={pending} placeholder="Choose a due date" onChange={(v) => set({ due: v })} />
        </Field>
      </div>

      <Group label="Category">
        <div className="grid grid-cols-3 gap-2">
          {GOAL_CATEGORIES.map((c) => {
            const on = form.category === c.id
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={pending}
                onClick={() => set({ category: c.id })}
                className={`font-dm-sans flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-[11px] font-medium transition disabled:opacity-60 ${
                  on ? 'border-primary bg-primary/15 text-primary' : 'border-border bg-surface-1/50 text-ink-muted hover:bg-surface-1'
                }`}
              >
                <CategoryIcon category={c.id} size={22} />
                <span className="text-center leading-tight">{c.label}</span>
              </button>
            )
          })}
        </div>
      </Group>

      <Group label="Accent colour">
        <Chips options={ACCENT_OPTIONS} value={form.accent} disabled={pending} onChange={(id) => set({ accent: id })} />
      </Group>

      <Field label="Custom image link (optional)" hint="Replaces the category icon, e.g. a university logo. Leave empty to use the category icon.">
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

      <Field label="Notes (optional)">
        <textarea
          className={inputClass}
          rows={2}
          value={form.notes}
          disabled={pending}
          onChange={(e) => set({ notes: e.target.value })}
        />
      </Field>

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
          {pending ? (editing ? 'Saving…' : 'Adding…') : editing ? 'Save changes' : 'Add goal'}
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
 * Create-goal bottom sheet (V3 ME-02), or edit when `goal` is given (ME-03).
 * @param {{ open: boolean, onClose: () => void, goal?: import('../../types/sheetTypes.js').GoalRow }} props
 */
export function GoalFormSheet({ open, onClose, goal }) {
  return (
    <ModalSheet open={open} onClose={onClose} labelledBy="goal-form-title" tall>
      <GoalFormBody goal={goal} onClose={onClose} />
    </ModalSheet>
  )
}
