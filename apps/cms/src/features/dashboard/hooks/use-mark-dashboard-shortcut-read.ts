import { useMutation, useQueryClient } from '@tanstack/react-query'
import { readDashboardShortcutBadge } from '@/features/dashboard/api/admin-dashboard-service'
import { countsAfterShortcutReadOptimistic } from '@/features/dashboard/api/adapters/dashboard-adapters'
import { dashboardQueryKeys } from '@/features/dashboard/api/dashboard-query-keys'

/** 바로가기 배지 확인 처리 — 숫자를 먼저 지우고 POST /read, 실패하면 되돌린다. 메뉴 바로가기·LNB 공용 */
export function useMarkDashboardShortcutRead() {
  const queryClient = useQueryClient()
  const badgeQueryKey = dashboardQueryKeys.shortcutBadges('remote')

  const { mutate } = useMutation({
    mutationFn: (shortcutId: string) => readDashboardShortcutBadge(shortcutId),
    retry: false,
    onMutate: async shortcutId => {
      await queryClient.cancelQueries({ queryKey: badgeQueryKey })
      const previous = queryClient.getQueryData<Record<string, number>>(badgeQueryKey)
      queryClient.setQueryData(
        badgeQueryKey,
        countsAfterShortcutReadOptimistic(previous, shortcutId)
      )
      return { previous }
    },
    onError: (_error, _shortcutId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(badgeQueryKey, context.previous)
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: badgeQueryKey })
    },
  })
  return mutate
}
