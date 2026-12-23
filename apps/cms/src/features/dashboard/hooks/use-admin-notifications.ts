import { useInfiniteQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { getAdminNotificationInboxPage } from '@/features/dashboard/api/admin-dashboard-service'
import { dashboardQueryKeys } from '@/features/dashboard/api/dashboard-query-keys'
import { useDashboardRemoteQueryEnabled } from '@/features/dashboard/hooks/use-dashboard-query-scope'
import {
  ADMIN_NOTIFICATION_INBOX_PAGE_SIZE,
  nextAdminNotificationPageParam,
} from '@/features/dashboard/lib/admin-notification-inbox-page'
import { dedupeAdminNotifications } from '@/features/dashboard/lib/dedupe-admin-notifications'

/**
 * 서버가 읽음 여부와 관계없이 최신순(createdAt·recipientId 내림차순)으로 내려주는 목록 하나만 쓴다.
 * @param category BE notificationCategory. 생략하면 전체 목록
 */
export function useAdminNotifications(enabled = true, category?: string) {
  const remoteEnabled = useDashboardRemoteQueryEnabled(enabled)
  // 탭(category)마다 키를 나눠 캐시·무한 스크롤을 따로 이어 간다
  const params = {
    size: ADMIN_NOTIFICATION_INBOX_PAGE_SIZE,
    ...(category ? { category } : {}),
  }
  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } =
    useInfiniteQuery({
      queryKey: dashboardQueryKeys.notifications('remote', params),
      queryFn: ({ pageParam }) =>
        getAdminNotificationInboxPage({ page: pageParam, size: params.size, category }),
      initialPageParam: 0,
      getNextPageParam: lastPage => nextAdminNotificationPageParam(lastPage),
      enabled: remoteEnabled,
      staleTime: 30_000,
      retry: false,
    })

  const notifications = useMemo(
    () => dedupeAdminNotifications(data?.pages.flatMap(page => page.items) ?? []),
    [data?.pages]
  )

  return {
    notifications,
    isLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  }
}
