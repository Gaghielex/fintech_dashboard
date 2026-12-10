import { useState } from 'react'
import { useWrite } from '../../context/useWrite.js'
import { GoalFormSheet } from './GoalFormSheet.jsx'
import { ArchiveDialog } from '../ArchiveDialog.jsx'

/** @param {{ goal: import('../../types/sheetTypes.js').GoalRow }} props */
export function ArchiveGoal({ goal }) {
  const { configured } = useWrite()
  const [open, setOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  if (!configured) return null

  return (
    <div className="mt-3 flex items-center justify-end gap-3">
      <button
        type="button"
        onClick={() => setEditOpen(true)}
        className="font-dm-sans text-xs font-medium text-ink-faint underline-offset-2 transition hover:text-primary hover:underline"
      >
        Edit
      </button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="font-dm-sans text-xs font-medium text-ink-faint underline-offset-2 transition hover:text-negative hover:underline"
      >
        Archive
      </button>
      <GoalFormSheet open={editOpen} onClose={() => setEditOpen(false)} goal={goal} />
      <ArchiveDialog
        open={open}
        onClose={() => setOpen(false)}
        action="archiveGoal"
        id={goal.id}
        title={`Archive ${goal.goal_name || 'this goal'}?`}
        intro="It will disappear from your goals. You can undo this by unticking archived on its row in the Google Sheet."
        successMessage="Goal archived"
      />
    </div>
  )
}
