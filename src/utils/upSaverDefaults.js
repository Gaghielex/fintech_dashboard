/** Up savers that start switched off on the Goals tab (UP Savings, 2Up Gabs Saver). */
export const UP_SAVERS_OFF_BY_DEFAULT = ['au-up-05', 'au-up-03']

/**
 * A saver is counted unless the user switched it off, or it is off by default and not yet touched.
 * @param {Record<string, boolean>} selection explicit choices only
 * @param {string} id
 */
export function isUpSaverSelected(selection, id) {
  return selection[id] ?? !UP_SAVERS_OFF_BY_DEFAULT.includes(id)
}
