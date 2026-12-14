import { useEffect, useRef } from 'react'
import {
  canonicalPostTargetId,
  ensureVisitorSession,
  isPostMetric,
  nextKstMidnight,
  sendMetric,
} from './session'

/**
 * One mounted view owns its event. The backend is the only daily dedup authority.
 * Lifecycle checks do not replay legacy page events on focus.
 */
export function useAnalyticsView(
  viewKey: string | null,
  metricCode: string | null,
  targetId?: string,
): void {
  const lastLegacyKey = useRef<string | null>(null)

  useEffect(() => {
    if (viewKey === null) {
      lastLegacyKey.current = null
      return
    }
    let active = true
    let running = false
    let pendingRefresh = false
    let timer: number | undefined

    const track = async (refresh: boolean): Promise<void> => {
      if (!active || (refresh && document.visibilityState === 'hidden')) return
      if (running) {
        pendingRefresh ||= refresh
        return
      }
      running = true
      try {
        const session = await ensureVisitorSession(refresh)
        if (!active || !session || !metricCode) return
        if (session.mode === 'legacy') {
          if (lastLegacyKey.current === viewKey) return
          // Legacy events are not deduplicated by the server. Do not replay them.
          lastLegacyKey.current = viewKey
        }
        await sendMetric(metricCode, targetId)
      } finally {
        running = false
        if (active && pendingRefresh) {
          pendingRefresh = false
          void track(true)
        }
      }
    }

    const scheduleMidnight = () => {
      if (timer !== undefined) window.clearTimeout(timer)
      // Recalculate against KST on each wake; browser timers may be throttled.
      timer = window.setTimeout(() => {
        void track(true)
        scheduleMidnight()
      }, Math.max(1, nextKstMidnight() - Date.now() + 100))
    }
    const onVisible = () => {
      if (document.visibilityState === 'hidden') return
      void track(true)
      scheduleMidnight()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') onVisible()
    }

    // A route/key transition owns a new legacy view, even after A -> B -> A.
    if (lastLegacyKey.current !== viewKey) lastLegacyKey.current = null
    void track(false)
    scheduleMidnight()
    window.addEventListener('focus', onVisible)
    window.addEventListener('pageshow', onVisible)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      active = false
      if (timer !== undefined) window.clearTimeout(timer)
      window.removeEventListener('focus', onVisible)
      window.removeEventListener('pageshow', onVisible)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [viewKey, metricCode, targetId])
}

/** Only call with a successful remote detail response's own ID, never a route slug. */
export function usePostViewMetric(metricCode: string, rawTargetId: unknown): void {
  const targetId = isPostMetric(metricCode) ? canonicalPostTargetId(rawTargetId) : undefined
  useAnalyticsView(
    targetId ? metricCode + ':' + targetId : null,
    targetId ? metricCode : null,
    targetId,
  )
}
