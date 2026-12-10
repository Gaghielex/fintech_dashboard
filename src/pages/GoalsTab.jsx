import { useMemo, useState, useCallback, useRef } from 'react'
import { AnimatePresence, motion, Reorder, useDragControls } from 'framer-motion'
import { computeGoalsLiquidAud, getUpSaverAccounts } from '../utils/financeAggregate.js'
import { computeGoalsLiquidAllocation } from '../utils/goalProgress.js'
import { getGoalsSheetEditUrl } from '../utils/goalsSheetUrl.js'
import { GoalsLiquidStrip } from '../components/goals/GoalsLiquidStrip.jsx'
import { GoalCard } from '../components/goals/GoalCard.jsx'
import { GoalFormSheet } from '../components/goals/GoalFormSheet.jsx'
import { GoalSortMenu } from '../components/goals/GoalSortMenu.jsx'
import { NewButton } from '../components/forms/NewButton.jsx'
import { sortGoals } from '../utils/goalSort.js'
import { isUpSaverSelected } from '../utils/upSaverDefaults.js'
import { useWrite } from '../context/useWrite.js'
import { DURATION, EASE_OUT, SPRING } from '../utils/motion.js'

const GOAL_ORDER_KEY = 'goal_order'

function goalKey(g) {
  return g.id ? String(g.id) : (g.goal_name ?? '')
}

function applyStoredOrder(goals, storedIds) {
  if (!storedIds) return goals
  const idToGoal = new Map(goals.map((g) => [goalKey(g), g]))
  const ordered = storedIds.filter((id) => idToGoal.has(id)).map((id) => idToGoal.get(id))
  const storedSet = new Set(storedIds)
  const newGoals = goals.filter((g) => !storedSet.has(goalKey(g)))
  return [...ordered, ...newGoals]
}

function DraggableGoalCard({ goal, allocatedAud, ratesReady, onReorderStart, onReorderEnd, flashToken = 0 }) {
  const { newRowId } = useWrite()
  const controls = useDragControls()
  const [isDragging, setIsDragging] = useState(false)
  /** Counts completed drags; each one remounts the flash so it plays again. */
  const [drops, setDrops] = useState(0)
  const timerRef = useRef(null)
  const savedEvent = useRef(null)
  const startPos = useRef(null)

  const cancelTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  const activate = () => {
    setIsDragging(true)
    onReorderStart()
    controls.start(savedEvent.current)
  }

  const deactivate = () => {
    setIsDragging(false)
    onReorderEnd()
  }

  const handlePointerDown = (e) => {
    savedEvent.current = e
    startPos.current = { x: e.clientX, y: e.clientY }
    const delay = e.pointerType === 'mouse' ? 0 : 300
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      activate()
    }, delay)
  }

  const handlePointerMove = (e) => {
    if (!timerRef.current || !startPos.current) return
    const dx = e.clientX - startPos.current.x
    const dy = e.clientY - startPos.current.y
    if (Math.sqrt(dx * dx + dy * dy) > 8) cancelTimer()
  }

  const handlePointerUp = () => {
    cancelTimer()
    deactivate()
  }

  const handleDragEnd = () => {
    deactivate()
    setDrops((n) => n + 1)
  }

  return (
    <Reorder.Item
      as="div"
      value={goal}
      dragListener={false}
      dragControls={controls}
      onDragEnd={handleDragEnd}
      whileDrag={{ scale: 1.02, boxShadow: '0 18px 40px rgba(0, 0, 0, 0.45)' }}
      transition={SPRING.snappy}
      className="relative"
      exit={{ opacity: 0, x: 48, transition: { duration: DURATION.base, ease: EASE_OUT } }}
      style={{
        opacity: isDragging ? 0.55 : 1,
        transition: 'opacity 0.2s ease',
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none',
        userSelect: 'none',
      }}
    >
      {drops > 0 || flashToken > 0 ? (
        <motion.span
          key={`${drops}-${flashToken}`}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 rounded-xl bg-primary/10 ring-2 ring-primary"
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
        />
      ) : null}
      <GoalCard
        goal={goal}
        allocatedAud={allocatedAud}
        ratesReady={ratesReady}
        highlight={Boolean(goal.id) && goal.id === newRowId}
        dragHandle={
          <button
            type="button"
            aria-label="Drag to reorder"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onContextMenu={(e) => e.preventDefault()}
            className="absolute inset-x-0 top-0 flex h-7 items-center justify-center touch-none cursor-grab active:cursor-grabbing"
            style={{ WebkitTouchCallout: 'none' }}
          >
            <svg width="20" height="8" viewBox="0 0 20 8" aria-hidden className="text-ink-faint/40" fill="currentColor">
              <circle cx="2.5" cy="2" r="1.5" />
              <circle cx="10"  cy="2" r="1.5" />
              <circle cx="17.5" cy="2" r="1.5" />
              <circle cx="2.5" cy="6" r="1.5" />
              <circle cx="10"  cy="6" r="1.5" />
              <circle cx="17.5" cy="6" r="1.5" />
            </svg>
          </button>
        }
      />
    </Reorder.Item>
  )
}

/**
 * @param {{
 *   goals: import('../types/sheetTypes.js').GoalRow[],
 *   accounts: import('../types/sheetTypes.js').AccountRow[],
 *   settings: import('../types/sheetTypes.js').SettingsRow | null,
 *   latestRates: { JPY: number, USD: number } | null,
 *   spreadsheetId: string | undefined,
 *   sheetGids: Record<string, number> | undefined,
 * }} props
 */
export function GoalsTab({
  goals,
  accounts,
  settings,
  latestRates,
  spreadsheetId,
  sheetGids,
}) {
  const { configured: canWrite } = useWrite()
  const [formOpen, setFormOpen] = useState(false)
  const [upSaversOnly, setUpSaversOnly] = useState(true)
  const [upSaverSelection, setUpSaverSelection] = useState(/** @type {Record<string, boolean>} */ ({}))

  const upSaverAccounts = useMemo(() => getUpSaverAccounts(accounts), [accounts])

  const upSaverIds = useMemo(() => {
    if (!upSaversOnly) return undefined
    return upSaverAccounts
      .filter((a) => isUpSaverSelected(upSaverSelection, a.id))
      .map((a) => a.id)
  }, [upSaversOnly, upSaverAccounts, upSaverSelection])

  const liquidAud = useMemo(
    () => computeGoalsLiquidAud(accounts, latestRates, { upSaversOnly, upSaverIds }),
    [accounts, latestRates, upSaversOnly, upSaverIds],
  )

  const ratesReady = Boolean(
    latestRates && latestRates.JPY > 0 && latestRates.USD > 0,
  )

  const [anyReordering, setAnyReordering] = useState(false)

  const [customOrder, setCustomOrder] = useState(() => {
    try {
      const stored = localStorage.getItem(GOAL_ORDER_KEY)
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  const orderedGoals = useMemo(
    () => applyStoredOrder(goals, customOrder),
    [goals, customOrder],
  )

  const goalAllocations = useMemo(
    () => computeGoalsLiquidAllocation(orderedGoals, liquidAud),
    [orderedGoals, liquidAud],
  )

  const handleReorder = useCallback((newGoals) => {
    const ids = newGoals.map(goalKey)
    setCustomOrder(ids)
    localStorage.setItem(GOAL_ORDER_KEY, JSON.stringify(ids))
  }, [])

  /** Goals that moved in the last sort flash once they are in their new place. */
  const [sortFlash, setSortFlash] = useState(/** @type {Record<string, number>} */ ({}))

  const handleSort = useCallback(
    (mode) => {
      const next = sortGoals(orderedGoals, mode)
      const before = new Map(orderedGoals.map((g, i) => [goalKey(g), i]))
      setSortFlash((prev) => {
        const out = { ...prev }
        next.forEach((g, i) => {
          const k = goalKey(g)
          if (before.get(k) !== i) out[k] = (out[k] ?? 0) + 1
        })
        return out
      })
      handleReorder(next)
    },
    [orderedGoals, handleReorder],
  )

  const goalsUrl = useMemo(
    () =>
      spreadsheetId
        ? getGoalsSheetEditUrl(spreadsheetId, sheetGids)
        : null,
    [spreadsheetId, sheetGids],
  )

  return (
    <div className="flex min-h-[calc(100dvh-6rem)] flex-col space-y-5 pb-6 pt-8 px-5">
      <header>
        <h1 className="font-syne text-2xl font-extrabold tracking-tight text-ink">
          Goals
        </h1>
      </header>

      <GoalsLiquidStrip
        liquidAud={liquidAud}
        ratesReady={ratesReady}
        goals={goals}
        upSaversOnly={upSaversOnly}
        onUpSaversOnlyChange={setUpSaversOnly}
        upSaverAccounts={upSaverAccounts}
        upSaverSelection={upSaverSelection}
        onUpSaverSelectionChange={(id, value) =>
          setUpSaverSelection((prev) => ({ ...prev, [id]: value }))
        }
      />

      <section>
        <div className="mb-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-syne text-base font-bold text-ink">Your goals</h2>
            <div className="flex items-center gap-2">
              {goals.length > 1 ? <GoalSortMenu onSort={handleSort} /> : null}
              {canWrite ? <NewButton label="New goal" onClick={() => setFormOpen(true)} /> : null}
            </div>
          </div>
          {anyReordering && (
            <p className="font-dm-sans mt-1 flex items-center gap-1 text-xs text-ink-muted">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden>
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" />
                <path d="M12 11v5M12 8h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Prioritize your goals by reordering them
            </p>
          )}
        </div>
        {!goals.length ? (
          <p className="font-dm-sans rounded-xl border border-dashed border-border bg-surface/60 px-4 py-6 text-center text-sm text-ink-muted">
            No rows on the <span className="font-dm-mono">Goals</span> tab yet.
            Use <span className="font-semibold text-ink">Add a goal</span> below.
          </p>
        ) : (
          <Reorder.Group
            as="div"
            axis="y"
            values={orderedGoals}
            onReorder={handleReorder}
            className="space-y-4"
          >
            <AnimatePresence>
            {orderedGoals.map((g, idx) => (
              <DraggableGoalCard
                key={goalKey(g) || `goal-${idx}`}
                goal={g}
                allocatedAud={goalAllocations[idx] ?? 0}
                ratesReady={ratesReady}
                onReorderStart={() => setAnyReordering(true)}
                onReorderEnd={() => setAnyReordering(false)}
                flashToken={sortFlash[goalKey(g)] ?? 0}
              />
            ))}
            </AnimatePresence>
          </Reorder.Group>
        )}
      </section>

      {!canWrite && (
        <div className="mt-auto pt-2">
          {goalsUrl ? (
            <a
              href={goalsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-dm-sans flex w-full items-center justify-center rounded-xl bg-primary py-3 text-center text-sm font-semibold text-canvas transition hover:opacity-90"
            >
              Add a goal in Google Sheets
            </a>
          ) : (
            <p className="font-dm-sans text-center text-xs text-ink-faint">
              Set VITE_SHEET_ID to enable the sheet link.
            </p>
          )}
        </div>
      )}

      <GoalFormSheet open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  )
}
