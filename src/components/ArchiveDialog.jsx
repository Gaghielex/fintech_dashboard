import { useState } from 'react'
import { FormError } from './forms/FormError.jsx'
import { useWrite } from '../context/useWrite.js'
import { getActor } from '../utils/sheetWrite.js'
import { ActorPicker } from './ActorPicker.jsx'
import { ModalSheet } from './ModalSheet.jsx'

function ArchiveBody({ action, id, title, intro, warnings, successMessage, onClose }) {
  const { write, pending } = useWrite()
  const [actor, setActorState] = useState(() => getActor())
  const [error, setError] = useState(/** @type {string | null} */ (null))

  const submit = async () => {
    if (pending || !actor) return
    setError(null)
    const res = await write(action, { id }, { successMessage, toastErrors: false })
    if (res.ok) onClose()
    else setError(res.error)
  }

  return (
    <>
      <h2 id="archive-title" className="font-syne text-lg font-extrabold tracking-tight text-ink">
        {title}
      </h2>
      <p className="font-dm-sans mt-1.5 text-sm text-ink-muted">{intro}</p>

      {warnings.map((w) => (
        <p
          key={w}
          role="note"
          className="font-dm-sans mt-3 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning"
        >
          {w}
        </p>
      ))}

      {error && (
        <FormError className="mt-3">{error}</FormError>
      )}

      <div className="mt-4">
        <ActorPicker actor={actor} onChange={setActorState} />
      </div>

      <div className="mt-5 flex items-center gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={pending || !actor}
          className="font-dm-sans flex-1 rounded-xl bg-negative py-2.5 text-sm font-semibold text-canvas transition hover:opacity-90 disabled:opacity-40"
        >
          {pending ? 'Archiving…' : 'Archive'}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={pending}
          className="font-dm-sans rounded-xl px-4 py-2.5 text-sm font-medium text-ink-muted transition hover:text-ink disabled:opacity-40"
        >
          Cancel
        </button>
      </div>
    </>
  )
}

/**
 * Confirmation for archiving an account or goal (V3 QW-03).
 * @param {{
 *   open: boolean,
 *   onClose: () => void,
 *   action: 'archiveAccount' | 'archiveGoal',
 *   id: string,
 *   title: string,
 *   intro: string,
 *   warnings?: string[],
 *   successMessage: string,
 * }} props
 */
export function ArchiveDialog({ open, onClose, action, id, title, intro, warnings = [], successMessage }) {
  return (
    <ModalSheet open={open} onClose={onClose} labelledBy="archive-title">
      <ArchiveBody
        action={action}
        id={id}
        title={title}
        intro={intro}
        warnings={warnings}
        successMessage={successMessage}
        onClose={onClose}
      />
    </ModalSheet>
  )
}
