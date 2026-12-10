/**
 * Shared motion tokens (V3 ME-06). Two spring presets only: snappy for controls and small elements,
 * soft for sheets and cards. Durations stay between 150 and 400ms.
 */
export const SPRING = {
  snappy: { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 },
  soft: { type: 'spring', stiffness: 260, damping: 30, mass: 0.9 },
}

export const DURATION = { fast: 0.15, base: 0.25, slow: 0.4 }

export const EASE_OUT = [0.33, 1, 0.68, 1]

/** Transition used in place of movement when the user prefers reduced motion. */
export const REDUCED = { duration: DURATION.fast, ease: 'linear' }
