import { describe, expect, it } from 'vitest'
import { assignedInstitutionCrimeCheckTargetKey, getAssignedInstitutionCrimeCheckTargets, parseCrimeCheckApplicationId, parseInstitutionCrimeCheck, supportsAssignedInstitutionCrimeCheck } from '../src/features/mypage/education/schedules/lib/assigned-institution-crime-check'
import { mapLectureReportAssignmentToInstructorItem, type InstructorAssignmentItem } from '../src/features/mypage/education/schedules/api/instructor-assignment-client'
import type { LectureReportAssignment } from '../src/features/mypage/education/schedules/api/lecture-report-client'

function row(id: number, applicationId: number | null): InstructorAssignmentItem {
  return { assignmentId: id, instructorApplicationId: applicationId, organizationApplicationId: null, scheduleId: 10, institutionName: '테스트 기관', grade: null, requestedGrade: null, instructorRole: null, institutionAddress: null, scheduleLocation: null, startAt: null, endAt: null, sessionNo: null, scheduleName: null, distanceKm: null, distanceStatus: null }
}

describe('83번 본인 배정 기관 조회 경계', () => {
  it('강사 신청 원본 ID를 보존한다', () => {
    const input: LectureReportAssignment = { assignmentId: 12, instructorApplicationId: 20, programId: 30, scheduleId: 10, startAt: null, endAt: null, scheduleName: null, sessionNo: null, institutionName: '테스트 기관', grade: null, lectureStatus: 'UPCOMING', reportStatus: null, submitDueAt: null, canSubmit: false, reportId: null }
    expect(mapLectureReportAssignmentToInstructorItem(input).instructorApplicationId).toBe(20)
  })
  it('동일 기관 이름이어도 타 신청, 미연결 ID, 중복 및 잘못된 ID를 제외한다', () => {
    expect(getAssignedInstitutionCrimeCheckTargets([row(1, 20), row(1, 20), row(2, 21), row(3, null), row(0, 20), row(4, 20)], '20').map(item => item.assignmentId)).toEqual([1, 4])
    expect(getAssignedInstitutionCrimeCheckTargets([row(1, 20)], 'invalid')).toEqual([])
    expect(parseCrimeCheckApplicationId('9007199254740992')).toBeNull()
  })
  it('본교육 일정만 조회 후보이며 사전교육과 일정 미정은 제외한다', () => {
    const items = [
      { ...row(1, 20), scheduleKind: 'PRE_EDUCATION' },
      { ...row(2, 20), scheduleRole: 'PRE_EDUCATION' },
      { ...row(3, 20), scheduleKind: 'INTERVIEW' },
      { ...row(4, 20), scheduleId: 0 },
      { ...row(5, 20), scheduleKind: 'SESSION' },
      { ...row(6, 20), scheduleKind: 'EDUCATION' },
      row(7, 20),
    ]
    expect(getAssignedInstitutionCrimeCheckTargets(items, '20').map(item => item.assignmentId)).toEqual([5, 6, 7])
  })
  it('같은 배정 ID라도 기관이나 일정 변경 시 이전 조회 정보를 재사용하지 않는다', () => {
    const original = row(1, 20)
    const key = assignedInstitutionCrimeCheckTargetKey('20', original)
    expect(assignedInstitutionCrimeCheckTargetKey('20', { ...original })).toBe(key)
    expect(assignedInstitutionCrimeCheckTargetKey('20', { ...original, scheduleId: 11 })).not.toBe(key)
    expect(assignedInstitutionCrimeCheckTargetKey('20', { ...original, institutionName: '변경 기관' })).not.toBe(key)
    expect(assignedInstitutionCrimeCheckTargetKey('21', original)).not.toBe(key)
  })
  it('지원하는 기관형 프로그램만 노출한다', () => {
    expect(supportsAssignedInstitutionCrimeCheck('COMPANY_SCHOOL')).toBe(true)
    expect(supportsAssignedInstitutionCrimeCheck('ONE_COMPANY_ONE_SCHOOL')).toBe(true)
    expect(supportsAssignedInstitutionCrimeCheck('GENERAL_ORGANIZATION')).toBe(true)
    expect(supportsAssignedInstitutionCrimeCheck('GEMINI')).toBe(false)
    expect(supportsAssignedInstitutionCrimeCheck(null)).toBe(false)
  })
  it('계약에 맞는 두 값 또는 정보 없음만 수락한다', () => {
    const fixture = { available: true, institutionId: 'fixture-org', verificationNumber: 'fixture-code' }
    expect(parseInstitutionCrimeCheck({ success: true, data: fixture })).toEqual(fixture)
    expect(parseInstitutionCrimeCheck({ available: false, institutionId: null, verificationNumber: null }).available).toBe(false)
    expect(() => parseInstitutionCrimeCheck({ available: true, institutionId: 'fixture-org', verificationNumber: '' })).toThrow()
    expect(() => parseInstitutionCrimeCheck({ available: false, institutionId: 'fixture-org', verificationNumber: null })).toThrow()
    expect(() => parseInstitutionCrimeCheck({ success: false, data: fixture })).toThrow()
  })
})
