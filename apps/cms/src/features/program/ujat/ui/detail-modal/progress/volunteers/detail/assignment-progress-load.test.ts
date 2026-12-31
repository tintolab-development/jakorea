import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  fetchUjatAllocationMatrix,
  fetchUjatAssignmentSubmissions,
  fetchUjatAttendancesByScheduleIds,
  fetchUjatPartnerAssignments,
} from '@/features/program/ujat/api/education-execution-api'
import { fetchUjatOrganizationScheduleAssignments } from '@/features/program/ujat/api/temporary-schedule-api'
import { fetchProgramAbsenceReasons } from '@/features/program/general/api/absence-reasons'
import { fetchUjatVolunteerParticipants } from '@/features/program/ujat/api/volunteer-participants'
import { loadVolunteerAssignmentProgress } from './assignment-progress-load'
import { UNRESOLVED_VOLUNTEER_ASSIGNMENT_BUNDLE } from './assignment-progress-adapter'

vi.mock('@/features/program/ujat/api/education-execution-api', () => ({
  fetchUjatAllocationMatrix: vi.fn(),
  fetchUjatAssignmentSubmissions: vi.fn(),
  fetchUjatAttendancesByScheduleIds: vi.fn(),
  fetchUjatPartnerAssignments: vi.fn(),
}))

vi.mock('@/features/program/ujat/api/temporary-schedule-api', () => ({
  fetchUjatOrganizationScheduleAssignments: vi.fn(),
}))

vi.mock('@/features/program/general/api/absence-reasons', () => ({
  fetchProgramAbsenceReasons: vi.fn(),
}))

vi.mock('@/features/program/ujat/api/volunteer-participants', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/program/ujat/api/volunteer-participants')>()),
  fetchUjatVolunteerParticipants: vi.fn(),
}))

describe('loadVolunteerAssignmentProgress', () => {
  beforeEach(() => {
    vi.mocked(fetchUjatAllocationMatrix).mockReset()
    vi.mocked(fetchUjatAssignmentSubmissions).mockReset()
    vi.mocked(fetchUjatAttendancesByScheduleIds).mockReset()
    vi.mocked(fetchUjatPartnerAssignments).mockReset()
    vi.mocked(fetchUjatOrganizationScheduleAssignments).mockReset()
    vi.mocked(fetchProgramAbsenceReasons).mockReset()
    vi.mocked(fetchUjatVolunteerParticipants).mockReset()
    vi.mocked(fetchUjatOrganizationScheduleAssignments).mockResolvedValue({ content: [] })
  })

  it('신청 번호에 연결된 참여 기록이 없으면 빈 묶음을 반환하고 배정 API를 호출하지 않는다', async () => {
    vi.mocked(fetchUjatAllocationMatrix).mockResolvedValue({
      volunteers: [{ participantId: 7, memberId: 70 }],
      columns: [{ scheduleId: 10 }],
    })
    vi.mocked(fetchUjatVolunteerParticipants).mockResolvedValue([
      { participantId: 7, memberId: 70, sourceApplicationId: 101 },
    ])

    const result = await loadVolunteerAssignmentProgress({
      programId: '42',
      applicationId: 999,
      memberId: '70',
      semesterType: 'FIRST_HALF',
      educationRegionCode: 'SEOUL',
    })

    expect(result.participantId).toBeNull()
    expect(result.bundle).toEqual(UNRESOLVED_VOLUNTEER_ASSIGNMENT_BUNDLE)
    expect(fetchUjatPartnerAssignments).not.toHaveBeenCalled()
    expect(fetchUjatAssignmentSubmissions).not.toHaveBeenCalled()
    expect(fetchProgramAbsenceReasons).not.toHaveBeenCalled()
  })

  it('해석된 봉사자의 일정에 파트너 배정·출결·불참 사유를 조회한다', async () => {
    vi.mocked(fetchUjatAllocationMatrix).mockResolvedValue({
      educationRegionCode: 'SEOUL',
      columns: [{ columnKey: 'col-1', scheduleId: 10, educationStartAt: '2026-05-08' }],
      volunteers: [{ participantId: 7, memberId: 70, volunteerName: '이봉사', cells: [] }],
    })
    vi.mocked(fetchUjatAssignmentSubmissions).mockResolvedValue({ sessions: [] })
    vi.mocked(fetchUjatPartnerAssignments).mockResolvedValue([])
    vi.mocked(fetchUjatAttendancesByScheduleIds).mockResolvedValue({ '10': [] })
    vi.mocked(fetchProgramAbsenceReasons).mockResolvedValue([])
    vi.mocked(fetchUjatVolunteerParticipants).mockResolvedValue([
      { participantId: 7, memberId: 70, sourceApplicationId: 101, completionStatus: 'NOT_STARTED' },
    ])

    const result = await loadVolunteerAssignmentProgress({
      programId: '42',
      applicationId: 101,
      memberId: '70',
      semesterType: 'FIRST_HALF',
    })

    expect(result.participantId).toBe(7)
    expect(fetchUjatAssignmentSubmissions).toHaveBeenCalledWith('42', {
      semesterType: 'FIRST_HALF',
      educationRegionCode: 'SEOUL',
    })
    expect(fetchUjatPartnerAssignments).toHaveBeenCalledWith('42', 10)
    expect(fetchUjatAttendancesByScheduleIds).toHaveBeenCalledWith('42', [10])
    expect(fetchUjatOrganizationScheduleAssignments).toHaveBeenCalledWith('42', {
      educationRegionCode: 'SEOUL',
    })
    expect(fetchProgramAbsenceReasons).toHaveBeenCalledWith(42)
    expect(result.bundle.rows).toHaveLength(1)
    expect(result.bundle.attendanceSummary.completionStatus).toBe('교육 진행 전')
  })

  it('계약 B: 희망 지역 matrix의 ASSIGNED 셀만 쓰고 반기 전체로 재조회하지 않는다', async () => {
    vi.mocked(fetchUjatAllocationMatrix).mockResolvedValue({
      educationRegionCode: 'INCHEON',
      semesterType: 'SECOND_HALF',
      columns: [
        {
          columnKey: 'col-1',
          scheduleId: 187580,
          educationStartAt: '2026-10-31T15:00:00Z',
          organizationName: '대전초록중학교',
          educationRegionCode: 'DAEJEON',
        },
      ],
      volunteers: [
        {
          participantId: 1695054,
          memberId: 190066,
          volunteerName: '백소리',
          educationRegionCode: 'INCHEON',
          totalAssignedDays: 1,
          cells: [
            {
              scheduleId: 187580,
              assignmentStatus: 'ASSIGNED',
              classLabel: '1학년 2반',
            },
          ],
        },
      ],
    })
    vi.mocked(fetchUjatAssignmentSubmissions).mockResolvedValue({ sessions: [] })
    vi.mocked(fetchUjatPartnerAssignments).mockResolvedValue([])
    vi.mocked(fetchUjatAttendancesByScheduleIds).mockResolvedValue({ '187580': [] })
    vi.mocked(fetchProgramAbsenceReasons).mockResolvedValue([])

    vi.mocked(fetchUjatVolunteerParticipants).mockResolvedValue([
      { participantId: 1695054, memberId: 190066, sourceApplicationId: 3301 },
    ])

    const result = await loadVolunteerAssignmentProgress({
      programId: '186495',
      applicationId: 3301,
      memberId: '190066',
      semesterType: 'SECOND_HALF',
      educationRegionCode: 'INCHEON',
    })

    expect(fetchUjatAllocationMatrix).toHaveBeenCalledTimes(1)
    expect(fetchUjatAllocationMatrix).toHaveBeenCalledWith('186495', {
      semesterType: 'SECOND_HALF',
      educationRegionCode: 'INCHEON',
    })
    expect(result.participantId).toBe(1695054)
    expect(result.educationRegionCode).toBe('INCHEON')
    expect(fetchUjatAssignmentSubmissions).toHaveBeenCalledWith('186495', {
      semesterType: 'SECOND_HALF',
      educationRegionCode: 'INCHEON',
    })
    expect(result.bundle.rows[0]?.classDisplay).toEqual({ kind: 'class', label: '1학년 2반' })
    expect(result.bundle.rows[0]?.assignedInstitution).toEqual({
      kind: 'name',
      value: '대전초록중학교',
    })
  })

  it('희망 지역 응답에 ASSIGNED 셀이 없으면 반기 전체를 치지 않고 빈 배정으로 둔다', async () => {
    vi.mocked(fetchUjatAllocationMatrix).mockResolvedValue({
      educationRegionCode: 'INCHEON',
      columns: [],
      volunteers: [
        {
          participantId: 1695054,
          memberId: 190066,
          volunteerName: '백소리',
          educationRegionCode: 'INCHEON',
          totalAssignedDays: 0,
          cells: [],
        },
      ],
    })
    vi.mocked(fetchUjatAssignmentSubmissions).mockResolvedValue({ sessions: [] })
    vi.mocked(fetchUjatPartnerAssignments).mockResolvedValue([])
    vi.mocked(fetchUjatAttendancesByScheduleIds).mockResolvedValue({})
    vi.mocked(fetchProgramAbsenceReasons).mockResolvedValue([])

    vi.mocked(fetchUjatVolunteerParticipants).mockResolvedValue([
      { participantId: 1695054, memberId: 190066, sourceApplicationId: 3301 },
    ])

    const result = await loadVolunteerAssignmentProgress({
      programId: '186495',
      applicationId: 3301,
      memberId: '190066',
      semesterType: 'SECOND_HALF',
      educationRegionCode: 'INCHEON',
    })

    expect(fetchUjatAllocationMatrix).toHaveBeenCalledTimes(1)
    expect(fetchUjatAllocationMatrix).not.toHaveBeenCalledWith('186495', {
      semesterType: 'SECOND_HALF',
    })
    expect(result.participantId).toBe(1695054)
    expect(result.bundle.rows).toEqual([])
  })

  it('같은 회원이 상·하반기에 모두 참여하면 지금 보는 신청 건의 참여 기록만 고른다', async () => {
    // 하반기 배정표 — 같은 회원(77)의 상반기 참여 기록(501)은 들어 있지 않다
    vi.mocked(fetchUjatAllocationMatrix).mockResolvedValue({
      educationRegionCode: 'SEOUL',
      columns: [{ columnKey: 'col-1', scheduleId: 20, educationStartAt: '2026-10-09' }],
      volunteers: [{ participantId: 702, memberId: 77, volunteerName: '김반기', cells: [] }],
    })
    vi.mocked(fetchUjatVolunteerParticipants).mockResolvedValue([
      { participantId: 501, memberId: 77, sourceApplicationId: 101, completionStatus: 'COMPLETED' },
      {
        participantId: 702,
        memberId: 77,
        sourceApplicationId: 102,
        completionStatus: 'NOT_COMPLETED',
      },
    ])
    vi.mocked(fetchUjatAssignmentSubmissions).mockResolvedValue({ sessions: [] })
    vi.mocked(fetchUjatPartnerAssignments).mockResolvedValue([])
    vi.mocked(fetchUjatAttendancesByScheduleIds).mockResolvedValue({ '20': [] })
    vi.mocked(fetchProgramAbsenceReasons).mockResolvedValue([
      { submissionId: 1, participantId: 501, memberId: 77, scheduleId: 20, reason: '상반기 사유' },
      { submissionId: 2, participantId: 702, memberId: 77, scheduleId: 20, reason: '하반기 사유' },
    ])

    const result = await loadVolunteerAssignmentProgress({
      programId: '42',
      applicationId: 102,
      memberId: '77',
      semesterType: 'SECOND_HALF',
      educationRegionCode: 'SEOUL',
    })

    expect(result.participantId).toBe(702)
    expect(result.bundle.attendanceSummary.completionStatus).toBe('수료 불가')
    expect(result.bundle.absenceReasons.map(item => item.reason)).toEqual(['하반기 사유'])
  })

  it('신청 건의 참여 기록이 이 반기·지역 배정표에 없으면 같은 회원의 다른 행으로 대신하지 않는다', async () => {
    vi.mocked(fetchUjatAllocationMatrix).mockResolvedValue({
      volunteers: [{ participantId: 501, memberId: 77 }],
      columns: [{ scheduleId: 10 }],
    })
    vi.mocked(fetchUjatVolunteerParticipants).mockResolvedValue([
      { participantId: 501, memberId: 77, sourceApplicationId: 101 },
      { participantId: 702, memberId: 77, sourceApplicationId: 102 },
    ])

    const result = await loadVolunteerAssignmentProgress({
      programId: '42',
      applicationId: 102,
      memberId: '77',
      semesterType: 'FIRST_HALF',
    })

    expect(result.participantId).toBeNull()
    expect(result.bundle).toEqual(UNRESOLVED_VOLUNTEER_ASSIGNMENT_BUNDLE)
    expect(fetchProgramAbsenceReasons).not.toHaveBeenCalled()
  })

  it('신청 번호가 없으면 참여자 목록을 조회하지 않고 미해석으로 둔다', async () => {
    vi.mocked(fetchUjatAllocationMatrix).mockResolvedValue({
      volunteers: [{ participantId: 7, memberId: 70 }],
      columns: [{ scheduleId: 10 }],
    })

    const result = await loadVolunteerAssignmentProgress({
      programId: '42',
      applicationId: null,
      memberId: '70',
      semesterType: 'FIRST_HALF',
    })

    expect(fetchUjatVolunteerParticipants).not.toHaveBeenCalled()
    expect(result.participantId).toBeNull()
  })

  it('참여자 목록 조회가 실패하면 빈 화면으로 숨기지 않고 오류를 그대로 올린다', async () => {
    vi.mocked(fetchUjatAllocationMatrix).mockResolvedValue({ volunteers: [], columns: [] })
    vi.mocked(fetchUjatVolunteerParticipants).mockRejectedValue(new Error('NETWORK'))

    await expect(
      loadVolunteerAssignmentProgress({
        programId: '42',
        applicationId: 101,
        memberId: '70',
        semesterType: 'FIRST_HALF',
      })
    ).rejects.toThrow('NETWORK')
  })
})
