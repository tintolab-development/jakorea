export type NotificationDropdownStatus =
  | 'ready'
  | 'loading'
  | 'error'
  | 'forbidden'
  | 'unauthorized'

export function resolveNotificationDropdownStatus(input: {
  listUnauthorized: boolean
  unreadUnauthorized: boolean
  listForbidden: boolean
  unreadForbidden: boolean
  listLoading: boolean
  listError: boolean
}): NotificationDropdownStatus {
  if (input.listUnauthorized || input.unreadUnauthorized) return 'unauthorized'
  if (input.listForbidden || input.unreadForbidden) return 'forbidden'
  if (input.listLoading) return 'loading'
  if (input.listError) return 'error'
  return 'ready'
}

export function inboxUnreadCountForDisplay(input: {
  authBlocked: boolean
  unreadCount: number | undefined
}): number {
  if (input.authBlocked) return 0
  return input.unreadCount ?? 0
}
