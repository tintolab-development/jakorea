import { describe, expect, it } from 'vitest'
import { cmsQueryKeys } from '@/shared/api/query-keys'
import { queryKeys as ujatQueryKeys } from '@/features/program/ujat/api/query-keys'
import { attendanceSaveInvalidationQueryKeys } from './save-invalidation'

describe('attendanceSaveInvalidationQueryKeys', () => {
  const keys = attendanceSaveInvalidationQueryKeys({
    programId: '42',
    educationRegionCode: 'SEOUL',
    semesterType: 'FIRST_HALF',
  })

  it('이 탭의 배정표·1365 출결을 다시 읽는다', () => {
    expect(keys).toContainEqual(ujatQueryKeys.allocationMatrix('42', 'SEOUL', 'FIRST_HALF'))
    expect(keys).toContainEqual(ujatQueryKeys.volunteer1365AttendanceAll('42'))
  })

  it('봉사자 상세의 수료 여부·출결과 인증서 발급 사전 확인도 다시 읽는다', () => {
    expect(keys).toContainEqual(ujatQueryKeys.volunteerAssignmentProgressRoot('42'))
    expect(keys).toContainEqual(cmsQueryKeys.certificates.all())
  })

  it('다른 프로그램의 봉사자 상세는 건드리지 않는다', () => {
    const otherProgramDetail = ujatQueryKeys.volunteerAssignmentProgress(
      '99',
      '101',
      '70',
      'FIRST_HALF',
      'SEOUL'
    )
    const detailRoot = ujatQueryKeys.volunteerAssignmentProgressRoot('42')
    expect(otherProgramDetail.slice(0, detailRoot.length)).not.toEqual([...detailRoot])
  })
})
