import { describe, expect, it } from 'vitest'
import { formatInstructorEducationLevelDisplay } from './map-instructor-activity-display'

describe('formatInstructorEducationLevelDisplay', () => {
  it.each([
    ['graduated', '졸업'],
    ['enrolled', '재학'],
    ['on_leave', '휴학'],
    ['dropped_out', '중퇴'],
    ['completed', '수료'],
  ])('학력 상태 %s를 %s로 표시한다', (status, label) => {
    expect(formatInstructorEducationLevelDisplay(`college4 / ${status}`)).toBe(
      `대학교 4년제 / ${label}`
    )
  })
})
