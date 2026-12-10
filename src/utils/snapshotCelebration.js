/**
 * "Net worth is up" celebration armed when a snapshot is saved (V3 ME-06). It is held in sessionStorage so it
 * survives the page reload that pull-to-refresh does, and it plays only once the amounts are unblurred.
 */
const KEY = 'finance-dashboard-snapshot-celebration'
const MAX_AGE_MS = 6 * 60 * 60 * 1000

const round2 = (n) => Math.round(Number(n) * 100) / 100

export function armSnapshotCelebration(totalAud) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ total: round2(totalAud), at: Date.now() }))
  } catch {
    /* storage unavailable: the celebration is just skipped */
  }
}

/** @returns {{ total: number } | null} */
export function readSnapshotCelebration() {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const v = JSON.parse(raw)
    if (typeof v?.total !== 'number' || Date.now() - Number(v.at) > MAX_AGE_MS) {
      sessionStorage.removeItem(KEY)
      return null
    }
    return { total: v.total }
  } catch {
    return null
  }
}

export function clearSnapshotCelebration() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

/** True once the refetched snapshots show the total that was just saved, so the delta is the new one. */
export function celebrationMatches(pending, latestTotal) {
  return latestTotal != null && round2(latestTotal) === pending.total
}
