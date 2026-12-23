/**
 * 메뉴 바로가기 위젯
 * 대시보드 설정에서 켜진 바로가기 항목을 그리드로 표시하고,
 * 각 항목의 미확인 내역 뱃지를 렌더링한다.
 */

import { Card } from 'antd'
import { useNavigate } from 'react-router-dom'
import { useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { WidgetTitleWithHandle } from './widget-title-with-handle'
import { shouldUseDashboardRemoteApi } from '../api/admin-dashboard-service'
import { invalidateQueriesForMemberManagementNavigation } from '@/features/user/api/invalidate-member-management-navigation-queries'
import { useDashboardSettingsStore } from '../model/dashboard-settings-store'
import { useDashboardShortcuts } from '../hooks/use-dashboard-shortcuts'
import { useDashboardShortcutBadges } from '../hooks/use-dashboard-shortcut-badges'
import { useMarkDashboardShortcutRead } from '../hooks/use-mark-dashboard-shortcut-read'
import { resolveDashboardShortcutItems } from '../lib/resolve-dashboard-shortcut-items'
import { formatShortcutBadgeCount, shortcutBadgeScopeLabel } from '../lib/shortcut-navigation'
import {
  readCountMapValue,
  shouldPostDashboardShortcutRead,
  shouldShowShortcutBadge,
} from '../api/adapters/dashboard-adapters'
import { ShortcutIcon } from './shortcut-icons'
import './menu-shortcut-widget.css'

export function MenuShortcutWidget() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const shortcutEnabled = useDashboardSettingsStore(s => s.shortcutEnabled)
  const useRemoteShortcuts = shouldUseDashboardRemoteApi()
  const { data: apiShortcuts } = useDashboardShortcuts(useRemoteShortcuts)
  const { data: remoteBadgeCounts, isFetched: remoteBadgesFetched } =
    useDashboardShortcutBadges(useRemoteShortcuts)

  const markShortcutRead = useMarkDashboardShortcutRead()

  const visibleItems = useMemo(
    () => resolveDashboardShortcutItems(apiShortcuts, shortcutEnabled),
    [apiShortcuts, shortcutEnabled]
  )

  const liveBadgeCounts = useRemoteShortcuts
    ? remoteBadgesFetched
      ? (remoteBadgeCounts ?? {})
      : undefined
    : {}

  if (visibleItems.length === 0) return null

  return (
    <Card
      className="menu-shortcut-widget"
      title={
        <WidgetTitleWithHandle>
          <span className="widget-card-title">메뉴 바로가기</span>
        </WidgetTitleWithHandle>
      }
    >
      <div className="menu-shortcut-widget__body">
        <div className="menu-shortcut-widget__grid">
          {visibleItems.map(item => {
            const count = readCountMapValue(liveBadgeCounts, item.id)
            const badgeCount = shouldShowShortcutBadge(liveBadgeCounts, item.id) ? count : undefined
            const badgeScopeLabel =
              badgeCount != null ? shortcutBadgeScopeLabel(item.id, badgeCount, item.label) : undefined
            return (
              <button
                key={item.id}
                type="button"
                className="menu-shortcut-widget__item"
                aria-label={badgeScopeLabel ? `${item.label}, ${badgeScopeLabel}` : undefined}
                onClick={() => {
                  if (
                    useRemoteShortcuts &&
                    shouldPostDashboardShortcutRead(item.id, liveBadgeCounts)
                  ) {
                    markShortcutRead(item.id)
                  }
                  navigate(item.path)
                  queueMicrotask(() => {
                    invalidateQueriesForMemberManagementNavigation(queryClient, item.path)
                  })
                }}
              >
                <span className="menu-shortcut-widget__item-inner">
                  <span className="menu-shortcut-widget__item-left">
                    <span className="menu-shortcut-widget__icon">
                      <ShortcutIcon shortcutId={item.id} />
                    </span>
                    <span className="menu-shortcut-widget__label">{item.label}</span>
                  </span>
                  {badgeCount != null && (
                    <span className="menu-shortcut-widget__badge" aria-hidden>
                      {formatShortcutBadgeCount(badgeCount)}
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
