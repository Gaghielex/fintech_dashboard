import { ACTOR_STORAGE_KEY } from './storageKeys.js'

const WRITE_TIMEOUT_MS = 30000

export class WriteError extends Error {
  /** @param {string} message plain-language, safe to show to the user */
  constructor(message, code) {
    super(message)
    this.name = 'WriteError'
    this.code = code
  }
}

export function isWriteConfigured() {
  return Boolean(import.meta.env.VITE_WRITE_URL && import.meta.env.VITE_WRITE_SECRET)
}

export function getActor() {
  try {
    return localStorage.getItem(ACTOR_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

/** @param {'gabriel' | 'ana'} actor */
export function setActor(actor) {
  try {
    localStorage.setItem(ACTOR_STORAGE_KEY, actor)
  } catch {
    /* private mode / blocked storage */
  }
}

/**
 * Sends one action to the Apps Script endpoint. Resolves with the response `data`,
 * rejects with a WriteError whose message is always plain language.
 * Body is text/plain so the browser treats it as a simple request (no CORS preflight).
 * @param {string} action
 * @param {Record<string, unknown>} payload
 * @returns {Promise<Record<string, any>>}
 */
export async function writeToSheet(action, payload) {
  const url = import.meta.env.VITE_WRITE_URL
  const secret = import.meta.env.VITE_WRITE_SECRET
  if (!url || !secret) {
    throw new WriteError('Saving is not set up yet.', 'NOT_CONFIGURED')
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), WRITE_TIMEOUT_MS)
  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ secret, action, actor: getActor(), payload }),
      signal: controller.signal,
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new WriteError('That took too long. Check your connection and try again.', 'TIMEOUT')
    }
    throw new WriteError("Couldn't reach the sheet. Check your connection and try again.", 'NETWORK')
  } finally {
    clearTimeout(timer)
  }

  let body
  try {
    body = await res.json()
  } catch {
    throw new WriteError('The sheet sent back something unexpected. Try again in a moment.', 'BAD_RESPONSE')
  }
  if (!body || body.ok !== true) {
    throw new WriteError(body?.error || "Couldn't save that change. Try again.", body?.code)
  }
  return body.data ?? {}
}
