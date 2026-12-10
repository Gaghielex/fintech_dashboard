/**
 * Action that opens a create form. `square` gives it a rectangular shape so it can't be mistaken for a
 * filter chip when it sits next to a row of pills.
 */
export function NewButton({ label, onClick, square = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`font-dm-sans inline-flex shrink-0 items-center gap-1.5 border border-primary/30 bg-primary/10 text-xs font-semibold text-primary transition hover:bg-primary/15 ${
        square ? 'rounded-lg px-3 py-2' : 'rounded-full px-3 py-1.5'
      }`}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
        <path d="M12 5v14M5 12h14" />
      </svg>
      {label}
    </button>
  )
}
