/** @vitest-environment node */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  inboxUnreadCountForDisplay,
  resolveNotificationDropdownStatus,
} from './dropdown-status'

describe('GNB 알림 인증 실패', () => {
  it('401은 이전 목록을 성공 상태로 두지 않고 읽지 않은 수를 0으로 둔다', () => {
    expect(
      resolveNotificationDropdownStatus({
        listUnauthorized: true,
        unreadUnauthorized: false,
        listForbidden: false,
        unreadForbidden: false,
        listLoading: false,
        listError: true,
      }),
    ).toBe('unauthorized')
    expect(inboxUnreadCountForDisplay({ authBlocked: true, unreadCount: 4 })).toBe(0)
  })

  it('403은 권한 없음이고 서버 오류는 별도 상태다', () => {
    expect(
      resolveNotificationDropdownStatus({
        listUnauthorized: false,
        unreadUnauthorized: false,
        listForbidden: true,
        unreadForbidden: false,
        listLoading: false,
        listError: true,
      }),
    ).toBe('forbidden')
    expect(
      resolveNotificationDropdownStatus({
        listUnauthorized: false,
        unreadUnauthorized: false,
        listForbidden: false,
        unreadForbidden: false,
        listLoading: false,
        listError: true,
      }),
    ).toBe('error')
  })
})

describe('알림 읽음은 API 성공 후에만 반영한다', () => {
  const srcRoot = join(dirname(fileURLToPath(import.meta.url)), '../../..')

  it('수신함 mutation은 성공 응답으로만 캐시를 갱신한다', () => {
    const source = readFileSync(join(srcRoot, 'features/system-inbox/api/hooks.ts'), 'utf8')
    expect(source).not.toContain('onMutate')
    expect(source).not.toContain('markInboxItemReadLocally')
    expect(source).toContain('onSuccess')
    expect(source).toContain('mergeConfirmedInboxItem')
  })

  it('안내 팝업을 닫는 동작은 읽음 API를 호출하지 않는다', () => {
    const modal = readFileSync(join(srcRoot, 'widgets/layout/notification-detail-modal.tsx'), 'utf8')
    const header = readFileSync(join(srcRoot, 'widgets/layout/main-header.tsx'), 'utf8')
    expect(modal).toContain('onCancel={onClose}')
    expect(modal).not.toContain('mutate')
    expect(header).toContain('onClose={() => setDetailNotification(null)}')
    expect(header).toContain('mutateAsync')
    expect(header).not.toContain('onMutate')
  })
})