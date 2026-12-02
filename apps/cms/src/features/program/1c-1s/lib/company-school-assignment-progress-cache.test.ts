import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { companySchoolQueryKeys } from '@/features/program/1c-1s/api/query-keys'
import {
  generalApplicationsQueryKeys,
  generalProgramProgressQueryKeys,
} from '@/features/program/general/api/general-applications-query-keys'
import { invalidateCompanySchoolAssignmentProgress } from './company-school-assignment-progress-cache'

describe('1사1교 배정 후 진행 일정 조회', () => {
  it('해당 프로그램의 배정·기관·강사·교육 범위만 재조회한다', async () => {
    const client = new QueryClient()
    const changed = [
      companySchoolQueryKeys.instructorAssignmentConflicts('10'),
      generalProgramProgressQueryKeys.institutions('10'),
      generalProgramProgressQueryKeys.instructors('10'),
      generalProgramProgressQueryKeys.participants('10', 'ORGANIZATION'),
      generalProgramProgressQueryKeys.schedules('10'),
      generalProgramProgressQueryKeys.educationScope('10', '200'),
      generalApplicationsQueryKeys.organizationRequestedSchedules('101'),
      generalApplicationsQueryKeys.organizationDetail('101'),
      generalApplicationsQueryKeys.organizationDetailInProgram('10', '101'),
    ]
    const unchanged = [
      companySchoolQueryKeys.instructorAssignmentConflicts('11'),
      generalProgramProgressQueryKeys.institutions('11'),
      generalProgramProgressQueryKeys.participants('11', 'ORGANIZATION'),
      generalProgramProgressQueryKeys.educationScope('11', '201'),
      generalApplicationsQueryKeys.organizationRequestedSchedules('102'),
    ]
    for (const key of [...changed, ...unchanged]) client.setQueryData(key, [])
    await invalidateCompanySchoolAssignmentProgress(client, '10', '101')
    for (const key of changed) expect(client.getQueryState(key)?.isInvalidated).toBe(true)
    for (const key of unchanged) expect(client.getQueryState(key)?.isInvalidated).toBe(false)
    client.clear()
  })
})
