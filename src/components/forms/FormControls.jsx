export const inputClass =
  'font-dm-sans w-full rounded-lg border border-border bg-surface-1 px-3 py-2.5 text-base text-ink outline-none placeholder:text-ink-faint focus:border-primary disabled:opacity-60'

/** Single control wrapped in a label. */
export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="font-dm-sans text-xs font-medium text-ink-muted">{label}</span>
      <div className="mt-1">{children}</div>
      {hint ? <p className="font-dm-sans mt-1 text-[11px] text-ink-faint">{hint}</p> : null}
    </label>
  )
}

/** Wrapper for a group of buttons (chips, tiles) so screen readers announce one labelled group. */
export function Group({ label, hint, children }) {
  return (
    <div role="radiogroup" aria-label={label}>
      <span className="font-dm-sans text-xs font-medium text-ink-muted">{label}</span>
      <div className="mt-1">{children}</div>
      {hint ? <p className="font-dm-sans mt-1 text-[11px] text-ink-faint">{hint}</p> : null}
    </div>
  )
}

/**
 * @param {{
 *   options: { id: string, label: string, dot?: string }[],
 *   value: string,
 *   onChange: (id: string) => void,
 *   disabled?: boolean,
 * }} props
 */
export function Chips({ options, value, onChange, disabled }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          disabled={disabled}
          onClick={() => onChange(o.id)}
          className={`font-dm-sans inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition disabled:opacity-60 ${
            value === o.id
              ? 'border-primary bg-primary/15 text-ink'
              : 'border-border bg-surface-1/50 text-ink-muted hover:bg-surface-1'
          }`}
        >
          {o.dot ? <span className={`h-2.5 w-2.5 rounded-full ${o.dot}`} aria-hidden /> : null}
          {o.label}
        </button>
      ))}
    </div>
  )
}

/**
 * Action bar pinned to the bottom of a sheet so Save stays reachable. It is solid, so nothing shows through
 * it, and it sits flush with the bottom edge (padded for the home indicator).
 */
export function FormFooter({ children }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 mt-auto flex items-center gap-2 border-t border-border bg-surface px-5 pt-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
      {children}
    </div>
  )
}
