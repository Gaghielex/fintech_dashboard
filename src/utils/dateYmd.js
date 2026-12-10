const pad = (n) => String(n).padStart(2, '0')

/** The day after a YYYY-MM-DD date, for "must be after" limits. Returns undefined for anything else. */
export function nextDay(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '')
  if (!m) return undefined
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1))
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}
