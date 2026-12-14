import { ensureVisitorSession } from './session'

/**
 * Server-source GETs cannot recover a missing analytics cookie via an event 409.
 * Share the confirmation already in flight, or revalidate a daily session once.
 * Never postpone the business request indefinitely or cancel the shared handshake.
 */
export const SERVER_SOURCE_SESSION_WAIT_MS = 1000

export function waitForServerSourceSession(signal?: AbortSignal): Promise<void> {
  if (typeof window === 'undefined' || signal?.aborted) return Promise.resolve()

  return new Promise<void>(resolve => {
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      window.clearTimeout(timer)
      signal?.removeEventListener('abort', finish)
      resolve()
    }
    const timer = window.setTimeout(finish, SERVER_SOURCE_SESSION_WAIT_MS)
    signal?.addEventListener('abort', finish, { once: true })
    if (signal?.aborted) {
      finish()
      return
    }
    // In daily mode force a cookie recheck; the legacy cached session is reused.
    // An abort/timeout releases only this caller, not another view's confirmation.
    try {
      void ensureVisitorSession(true).then(finish, finish)
    } catch {
      finish()
    }
  })
}
