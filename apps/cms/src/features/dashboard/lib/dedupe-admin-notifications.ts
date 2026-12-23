import type { Notification } from '@/features/dashboard/api/notification-service'

/**
 * 이어 붙인 페이지에서 같은 알림을 한 번만 남긴다(서버 순서 유지).
 * page/size 방식이라 스크롤 도중 새 알림이 오면 앞 페이지의 마지막 알림이 다음 페이지에 또 올 수 있다.
 */
export function dedupeAdminNotifications(rows: readonly Notification[]): Notification[] {
  const seen = new Set<string>()
  return rows.filter(row => {
    if (seen.has(row.id)) return false
    seen.add(row.id)
    return true
  })
}
