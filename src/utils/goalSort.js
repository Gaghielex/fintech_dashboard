import { GOAL_CATEGORIES } from './goalCategories.js'

/** @typedef {'due' | 'category'} GoalSortMode */

export const GOAL_SORT_OPTIONS = [
  { id: 'due', label: 'Due date' },
  { id: 'category', label: 'Category' },
]

function dueTime(g) {
  const t = g.due_date ? new Date(g.due_date).getTime() : NaN
  return Number.isNaN(t) ? Infinity : t
}

function categoryRank(g) {
  const i = GOAL_CATEGORIES.findIndex((c) => c.id === g.category)
  return i === -1 ? GOAL_CATEGORIES.length : i
}

/**
 * Returns a new array; the sort is stable, so equal goals keep their current relative order.
 * Goals with no due date (or no category) go last.
 * @template {import('../types/sheetTypes.js').GoalRow} T
 * @param {T[]} goals
 * @param {GoalSortMode} mode
 * @returns {T[]}
 */
export function sortGoals(goals, mode) {
  const cmpDue = (a, b) => {
    const x = dueTime(a)
    const y = dueTime(b)
    return x === y ? 0 : x < y ? -1 : 1
  }
  const cmp =
    mode === 'category' ? (a, b) => categoryRank(a) - categoryRank(b) || cmpDue(a, b) : cmpDue
  return goals
    .map((g, i) => ({ g, i }))
    .sort((a, b) => cmp(a.g, b.g) || a.i - b.i)
    .map((x) => x.g)
}
