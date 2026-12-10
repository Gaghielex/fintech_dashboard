/** Mirrors ENUMS.category in apps-script/Code.gs and the sheet's data validation dropdown. */
export const GOAL_CATEGORIES = [
  { id: 'education', label: 'Education' },
  { id: 'travel', label: 'Travel' },
  { id: 'house', label: 'House' },
  { id: 'visa', label: 'Visa' },
  { id: 'health', label: 'Health' },
  { id: 'pet', label: 'Pet' },
  { id: 'vehicle', label: 'Vehicle' },
  { id: 'emergency', label: 'Emergency fund' },
  { id: 'other', label: 'Other' },
]

export const GOAL_ACCENTS = ['teal', 'gold', 'pink', 'orange']

export function isGoalCategory(id) {
  return GOAL_CATEGORIES.some((c) => c.id === id)
}
