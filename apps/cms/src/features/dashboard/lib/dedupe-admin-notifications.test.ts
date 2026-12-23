import { describe, expect, it } from 'vitest'
import type { Notification } from '@/features/dashboard/api/notification-service'
import { dedupeAdminNotifications } from './dedupe-admin-notifications'

function row(id: string, read: boolean): Notification {
  return {
    id,
    read,
    type: 'system',
    title: '알림',
    body: '본문',
    createdAt: '2026-10-27T00:00:00.000Z',
  }
}

describe('dedupeAdminNotifications', () => {
  it('keeps the server order regardless of read state', () => {
    const rows = [row('3', true), row('2', false), row('1', true)]
    expect(dedupeAdminNotifications(rows).map(item => item.id)).toEqual(['3', '2', '1'])
  })

  it('drops a row repeated at the page boundary', () => {
    const rows = [row('3', false), row('2', true), row('2', true), row('1', false)]
    expect(dedupeAdminNotifications(rows).map(item => item.id)).toEqual(['3', '2', '1'])
  })
})
