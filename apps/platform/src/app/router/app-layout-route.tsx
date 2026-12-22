import { Outlet } from 'react-router-dom'
import { AnalyticsTracker } from '@/features/analytics'
import { AppLayout } from '@/widgets/layout'
import type { HeaderTheme } from '@/widgets/layout/header-theme'
import type { LayoutVariant } from '@/widgets/layout/layout-variant'

const PUBLIC_ANALYTICS_LAYOUTS = new Set<LayoutVariant>([
  'home',
  'default',
  'hero',
  'introduction',
  'support',
])

type AppLayoutRouteProps = {
  layout: LayoutVariant
  headerTheme?: HeaderTheme
  /** PC GNB 하단 라인을 숨기는 페이지(시안에 라인 없음). 메가메뉴가 열리면 라인은 다시 보인다 */
  hideHeaderBottomLine?: boolean
}

export function AppLayoutRoute({ layout, headerTheme, hideHeaderBottomLine }: AppLayoutRouteProps) {
  return (
    <AppLayout
      layout={layout}
      headerTheme={headerTheme}
      hideHeaderBottomLine={hideHeaderBottomLine}
    >
      {PUBLIC_ANALYTICS_LAYOUTS.has(layout) ? <AnalyticsTracker /> : null}
      <Outlet />
    </AppLayout>
  )
}
