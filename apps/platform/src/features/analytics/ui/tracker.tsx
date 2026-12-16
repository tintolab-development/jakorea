import { useLocation } from 'react-router-dom'
import { metricCodeForPathname } from '../lib/route-metrics'
import { isPostMetric } from '../lib/session'
import { useAnalyticsView } from '../lib/use-view-metric'

/** Public layouts only. POST detail events belong to successful detail hooks. */
export function AnalyticsTracker() {
  const { pathname } = useLocation()
  const code = metricCodeForPathname(pathname)
  useAnalyticsView(pathname, code && !isPostMetric(code) ? code : null)
  return null
}
