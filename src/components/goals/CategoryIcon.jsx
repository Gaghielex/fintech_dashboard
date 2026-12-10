const SHAPES = {
  education: (
    <>
      <path d="M12 4 2 9l10 5 10-5-10-5Z" />
      <path d="M6 11.5V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.5" />
      <path d="M22 9v6" />
    </>
  ),
  travel: (
    <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5Z" />
  ),
  house: (
    <>
      <path d="M3 11 12 3.5 21 11" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M10 20v-5.5h4V20" />
    </>
  ),
  visa: (
    <>
      <rect x="5" y="2.5" width="14" height="19" rx="2.2" />
      <circle cx="12" cy="10" r="3.2" />
      <path d="M8.8 10h6.4M12 6.8c-1.2 1.6-1.2 4.8 0 6.4M12 6.8c1.2 1.6 1.2 4.8 0 6.4" />
      <path d="M9 17.5h6" />
    </>
  ),
  health: (
    <>
      <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z" />
      <path d="M12 10.2v4M10 12.2h4" />
    </>
  ),
  pet: (
    <>
      <path d="M12 20.2c-2.7 0-4.6-1.5-4.6-3.5 0-1.9 2.2-4 4.6-4s4.6 2.1 4.6 4c0 2-1.9 3.5-4.6 3.5Z" />
      <circle cx="6.3" cy="9.8" r="1.6" />
      <circle cx="9.9" cy="6.2" r="1.6" />
      <circle cx="14.1" cy="6.2" r="1.6" />
      <circle cx="17.7" cy="9.8" r="1.6" />
    </>
  ),
  vehicle: (
    <>
      <path d="M4.5 12.5 6.2 8c.2-.6.8-1 1.4-1h8.8c.6 0 1.2.4 1.4 1l1.7 4.5" />
      <rect x="3" y="12.5" width="18" height="5" rx="1.5" />
      <circle cx="7.5" cy="18.8" r="1.5" />
      <circle cx="16.5" cy="18.8" r="1.5" />
    </>
  ),
  emergency: (
    <>
      <path d="M12 3 4.5 6v5.6c0 4.3 3 7.6 7.5 9.4 4.5-1.8 7.5-5.1 7.5-9.4V6L12 3Z" />
      <path d="M12 9v5.5M9.25 11.75h5.5" />
    </>
  ),
  other: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z" />,
}

/**
 * Built-in goal category icon. Renders nothing for an unknown category.
 * @param {{ category: string | null | undefined, size?: number, className?: string }} props
 */
export function CategoryIcon({ category, size = 16, className }) {
  const shape = SHAPES[String(category ?? '')]
  if (!shape) return null
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {shape}
    </svg>
  )
}
