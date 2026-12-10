/** Mirrors MAX_AMEND_DAYS in apps-script/Code.gs; the script is the authority. */
export const MAX_AMEND_DAYS = 7

export function localToday(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${m}-${d}`
}

function daysBetween(fromStr, toStr) {
  const [fy, fm, fd] = fromStr.split('-').map(Number)
  const [ty, tm, td] = toStr.split('-').map(Number)
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000)
}

/**
 * What the Save snapshot dialog may offer, given the snapshots already in the sheet.
 * @param {import('../types/sheetTypes.js').NetWorthSnapshotRow[]} snapshots
 * @param {string} [today] YYYY-MM-DD
 * @returns {{
 *   latest: import('../types/sheetTypes.js').NetWorthSnapshotRow | null,
 *   latestDate: string | null,
 *   latestIsToday: boolean,
 *   canUpdateLatest: boolean,
 * }}
 */
export function getSnapshotOptions(snapshots, today = localToday()) {
  let latest = null
  let latestDate = ''
  for (const s of snapshots) {
    const d = String(s.date ?? '').slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || s.total_aud == null) continue
    if (d >= latestDate) {
      latest = s
      latestDate = d
    }
  }
  if (!latest) return { latest: null, latestDate: null, latestIsToday: false, canUpdateLatest: false }
  const days = daysBetween(latestDate, today)
  return {
    latest,
    latestDate,
    latestIsToday: days === 0,
    canUpdateLatest: days >= 0 && days <= MAX_AMEND_DAYS,
  }
}
