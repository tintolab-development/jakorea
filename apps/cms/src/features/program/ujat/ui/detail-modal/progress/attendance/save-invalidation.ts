import { cmsQueryKeys } from '@/shared/api/query-keys'
import { queryKeys as ujatQueryKeys } from '@/features/program/ujat/api/query-keys'
import type { UjatSemesterType } from '@/features/program/ujat/api/education-execution-api'

/**
 * 출석 관리에서 출결을 정정한 뒤 다시 읽어야 하는 조회.
 * 출결이 바뀌면 서버가 수료·인정 시간을 다시 계산하므로, 이 탭의 목록뿐 아니라
 * 봉사자 상세(배정·출결·수료 여부)와 인증서 발급 사전 확인도 이전 값을 쓰지 않게 한다.
 */
export function attendanceSaveInvalidationQueryKeys(input: {
  programId: string
  educationRegionCode: string
  semesterType: UjatSemesterType
}) {
  return [
    ujatQueryKeys.allocationMatrix(input.programId, input.educationRegionCode, input.semesterType),
    ujatQueryKeys.volunteer1365AttendanceAll(input.programId),
    ujatQueryKeys.volunteerAssignmentProgressRoot(input.programId),
    cmsQueryKeys.certificates.all(),
  ] as const
}
