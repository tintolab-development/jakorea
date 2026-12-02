import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'
import {
  buildVolunteerAssignmentNotificationByOrganization,
  resolveVolunteerUnassignNotificationSent,
  toVolunteerAssignmentNotificationTiming,
} from './volunteer-assignment-notification'
import type { VolunteerAssignmentRemoteRow } from '@/features/program/general/api/program-progress-api-client'

describe('volunteer-assignment-notification', () => {
  const rows: VolunteerAssignmentRemoteRow[] = [
    { assignmentId: 1, organizationApplicationId: 101, assignmentStatus: 'ASSIGNED' },
    { assignmentId: 2, organizationApplicationId: 102, assignmentStatus: 'ASSIGNED' },
    { assignmentId: 3, organizationApplicationId: 103, assignmentStatus: 'ASSIGNED' },
  ]

  it('배정 응답에 알림 상태가 없으면 기관별 맵을 비운다', () => {
    const map = buildVolunteerAssignmentNotificationByOrganization(rows)
    expect(map.size).toBe(0)
  })

  it('알림 상태를 모르면 발송 여부를 undefined로 둔다', () => {
    const map = buildVolunteerAssignmentNotificationByOrganization(rows)
    expect(resolveVolunteerUnassignNotificationSent(['101', '102'], map)).toBeUndefined()
    expect(resolveVolunteerUnassignNotificationSent(['101'], null)).toBeUndefined()
  })

  it('알림 시점 → notification', () => {
    const at = dayjs('2026-11-20T00:00:00Z')
    expect(toVolunteerAssignmentNotificationTiming('immediate')).toEqual({ timing: 'IMMEDIATE' })
    expect(toVolunteerAssignmentNotificationTiming('manual', at)).toEqual({
      timing: 'SCHEDULED',
      scheduledAt: '2026-11-20T00:00:00.000Z',
    })
  })
})
