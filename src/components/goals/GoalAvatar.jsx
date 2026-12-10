import { useState } from 'react'
import { CategoryIcon } from './CategoryIcon.jsx'
import { isGoalCategory } from '../../utils/goalCategories.js'

const ACCENT_TINT = {
  gold: 'bg-accent-gold/20 text-accent-gold',
  pink: 'bg-accent-pink/20 text-accent-pink',
  orange: 'bg-accent-orange/20 text-accent-orange',
  teal: 'bg-primary/15 text-primary',
}

/**
 * Goal icon. Resolution order (V3): the goal's own image (cropped to fill the square, so every goal's icon is
 * the same size), then its category icon,
 * then an initials avatar in the goal's accent colour. A broken image falls back to the category icon.
 * @param {{
 *   name: string,
 *   iconUrl?: string | null,
 *   category?: string | null,
 *   accent?: string,
 *   size?: number,
 * }} props
 */
export function GoalAvatar({ name, iconUrl, category, accent = 'teal', size = 32 }) {
  const [failedUrl, setFailedUrl] = useState(/** @type {string | null} */ (null))

  if (iconUrl && failedUrl !== iconUrl) {
    return (
      <div className="shrink-0 overflow-hidden rounded-lg bg-surface-1" style={{ width: size, height: size }} aria-hidden>
        <img
          src={iconUrl}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(iconUrl)}
        />
      </div>
    )
  }

  if (category && isGoalCategory(category)) {
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-lg ${ACCENT_TINT[accent] ?? ACCENT_TINT.teal}`}
        style={{ width: size, height: size }}
        aria-hidden
      >
        <CategoryIcon category={category} size={Math.round(size * 0.55)} />
      </span>
    )
  }

  const initials =
    String(name ?? '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? '')
      .join('')
      .toUpperCase() || '?'
  return (
    <span
      className={`font-syne flex shrink-0 items-center justify-center rounded-lg font-bold ${ACCENT_TINT[accent] ?? ACCENT_TINT.teal}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      aria-hidden
    >
      {initials}
    </span>
  )
}
