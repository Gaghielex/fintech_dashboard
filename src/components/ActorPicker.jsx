import { useState } from 'react'
import { setActor } from '../utils/sheetWrite.js'

const ACTORS = [
  { id: 'gabriel', label: 'Gabriel' },
  { id: 'ana', label: 'Ana' },
]

/**
 * Asks once which person this device writes as (recorded in the AuditLog).
 * @param {{ actor: string, onChange: (id: string) => void }} props
 */
export function ActorPicker({ actor, onChange }) {
  const [changing, setChanging] = useState(false)

  const choose = (id) => {
    setActor(id)
    onChange(id)
    setChanging(false)
  }

  if (!actor || changing) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-dm-sans text-xs text-ink-muted">Saving as</span>
        {ACTORS.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => choose(a.id)}
            className={`font-dm-sans rounded-full border px-3 py-1 text-xs font-medium transition ${
              actor === a.id
                ? 'border-primary bg-primary text-canvas'
                : 'border-border bg-surface text-ink-muted hover:bg-surface-1'
            }`}
          >
            {a.label}
          </button>
        ))}
      </div>
    )
  }

  return (
    <p className="font-dm-sans text-xs text-ink-faint">
      Saving as {ACTORS.find((a) => a.id === actor)?.label ?? actor} ·{' '}
      <button type="button" onClick={() => setChanging(true)} className="underline">
        change
      </button>
    </p>
  )
}
