import { createContext } from 'react'

/**
 * @type {React.Context<null | {
 *   write: (action: string, payload: Record<string, unknown>, opts?: { successMessage?: string | null, toastErrors?: boolean }) => Promise<{ ok: true, data: Record<string, any> } | { ok: false, error: string, code?: string }>,
 *   pending: boolean,
 *   configured: boolean,
 *   newRowId: string | null,
 * }>}
 */
export const WriteContext = createContext(null)
