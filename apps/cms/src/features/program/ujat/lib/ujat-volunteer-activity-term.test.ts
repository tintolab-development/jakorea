import { describe, expect, it } from 'vitest'
import type { Program, ProgramRecruitmentWindow } from '@/types/domain'
import { buildProgramRecruitmentRowSaveRequest } from '@/features/program/shared/lib/persist-recruitment-row-save'
import { toProgramRecruitmentWindows } from '@/features/program/shared/lib/program-edit-window'
import {
  readUjatVolunteerActivityTerm,
  resolveUjatVolunteerActivityTermCanonicalDisplay,
} from '@/features/program/ujat/ui/detail-modal/info/ujat-recruit-program-round'
import {
  applyUjatRecruitFormValuesToProgram,
  programToUjatRecruitCanonicalFormValues,
} from './ujat-recruit-display-program'
import {
  buildStartedUjatRecruitmentInfoPlan,
  captureStartedUjatRecruitmentSession,
} from './started-ujat-recruitment-info-save'

function volunteerRow(
  id: number,
  recruitTerm: 'FIRST_HALF' | 'SECOND_HALF',
  extra: Partial<ProgramRecruitmentWindow> = {}
): ProgramRecruitmentWindow {
  return {
    id,
    recruitmentType: 'VOLUNTEER',
    targetType: 'COLLEGE_STUDENT',
    applicationType: 'VOLUNTEER',
    recruitTerm,
    startAt: '2026-03-01T00:00:00+09:00',
    endAt: '2026-03-31T23:59:59+09:00',
    ...extra,
  }
}

function ujatProgram(rows: ProgramRecruitmentWindow[], rounds: Program['rounds'] = []): Program {
  return {
    id: '9001',
    title: 'UJAT',
    type: 'offline',
    format: 'course',
    category: 'school',
    sponsorId: 's1',
    status: 'pending',
    backendProgramType: 'UJAT',
    rounds,
    startDate: '2026-03-01',
    endDate: '2026-12-31',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    programRecruitments: rows,
  } as Program
}

/** BE `program_schedule` 교육 일정명 — 활동 기수가 아니다. */
const scheduleRounds = [
  {
    id: 'r1',
    programId: '9001',
    roundNumber: 1,
    startDate: '2026-03-01',
    endDate: '2026-03-01',
    status: 'pending',
    curriculum: '상반기 사전교육(발대식)',
  },
] as Program['rounds']

describe('UJAT 봉사자 모집 활동 기수(activityTerm)', () => {
  it('응답의 activityTerm을 반기 행에 읽고 조회는 「N기」로 보인다', () => {
    const rows = toProgramRecruitmentWindows([
      { ...volunteerRow(1, 'FIRST_HALF'), activityTerm: '36' } as never,
      { ...volunteerRow(2, 'SECOND_HALF'), activityTerm: null } as never,
    ])
    const program = ujatProgram(rows ?? [], scheduleRounds)
    expect(readUjatVolunteerActivityTerm(program, 'h1')).toBe('36')
    expect(resolveUjatVolunteerActivityTermCanonicalDisplay(program, 'h1')).toBe('36기')
    // 교육 일정명(rounds)은 기수로 읽지 않는다
    expect(resolveUjatVolunteerActivityTermCanonicalDisplay(program, 'h2')).toBe('-')
  })

  it('수정 폼 초기값은 행 값이고, 서버 행에 값이 없으면 교육 일정명 대신 빈 값이다', () => {
    const program = ujatProgram(
      [volunteerRow(1, 'FIRST_HALF', { activityTerm: '36' }), volunteerRow(2, 'SECOND_HALF')],
      scheduleRounds
    )
    expect(programToUjatRecruitCanonicalFormValues(program, 'volunteer_h1').rounds[0]?.curriculum).toBe('36')
    const h2 = programToUjatRecruitCanonicalFormValues(program, 'volunteer_h2')
    expect(h2.rounds[1]?.curriculum).toBe('')
    // 하반기 칸을 위해 채운 빈 회차도 스키마 필수값을 갖는다
    expect(h2.rounds[1]).toMatchObject({ roundNumber: 2, status: 'pending' })
  })

  it('폼 값은 해당 반기 행에만 저장하고 다른 반기 행은 그대로 둔다', () => {
    const program = ujatProgram([
      volunteerRow(1, 'FIRST_HALF', { activityTerm: '36' }),
      volunteerRow(2, 'SECOND_HALF', { activityTerm: '37' }),
    ])
    const values = programToUjatRecruitCanonicalFormValues(program, 'volunteer_h2')
    values.rounds[1] = { ...values.rounds[1], curriculum: ' 38 ' }
    const next = applyUjatRecruitFormValuesToProgram(program, 'volunteer_h2', values)
    expect(next.programRecruitments?.find(row => row.id === 1)?.activityTerm).toBe('36')
    expect(next.programRecruitments?.find(row => row.id === 2)?.activityTerm).toBe('38')

    const body = buildProgramRecruitmentRowSaveRequest({
      baseline: program,
      draft: next,
      patch: {},
      audience: 'volunteer',
      volunteerHalf: 'h2',
    })
    expect(body?.activityTerm).toBe('38')
  })

  it('활동 기수를 비우면 빈 문자열로 보내 그 행만 비운다', () => {
    const program = ujatProgram([volunteerRow(1, 'FIRST_HALF', { activityTerm: '36' })])
    const values = programToUjatRecruitCanonicalFormValues(program, 'volunteer_h1')
    values.rounds[0] = { ...values.rounds[0], curriculum: '' }
    const next = applyUjatRecruitFormValuesToProgram(program, 'volunteer_h1', values)
    const body = buildProgramRecruitmentRowSaveRequest({
      baseline: program,
      draft: next,
      patch: {},
      audience: 'volunteer',
      volunteerHalf: 'h1',
    })
    expect(body?.activityTerm).toBe('')
  })
})

describe('모집 시작 후 활동 기수 수정', () => {
  const now = new Date('2026-09-15T12:00:00+09:00')
  const window = { firstEducationDate: null, editable: true, inlineImageBindingSupported: true }
  const program = ujatProgram([
    volunteerRow(12, 'FIRST_HALF', { contentRevision: 2, ujatRecruitmentInfoWindow: window }),
    volunteerRow(13, 'SECOND_HALF', {
      contentRevision: 3,
      startAt: '2026-09-01T00:00:00+09:00',
      activityTerm: '37',
      ujatRecruitmentInfoWindow: window,
    }),
  ])
  const tab = 'recruit_volunteer_h2' as const
  const session = captureStartedUjatRecruitmentSession(program, tab, now)
  const round = (curriculum: string, startDate = '') => ({
    id: 'x', programId: '9001', roundNumber: 2, startDate, endDate: '', status: 'pending', curriculum,
  })
  const defaults = { announcementTitle: 'Second half', rounds: [round('', ''), round('37')] }
  const build = (values: object) =>
    buildStartedUjatRecruitmentInfoPlan({ program, tab, session, values, defaults, now })

  it('활동 기수만 바꾸면 activityTerm만 보낸다', () => {
    expect(build({ ...defaults, rounds: [round(''), round('38')] })).toEqual({
      ok: true,
      plan: { rowId: 13, body: { recruitmentType: 'VOLUNTEER', activityTerm: '38', expectedRevision: 3 } },
    })
  })

  it('활동 기수를 비우면 clearFields로 보낸다', () => {
    expect(build({ ...defaults, rounds: [round(''), round('')] })).toEqual({
      ok: true,
      plan: { rowId: 13, body: { recruitmentType: 'VOLUNTEER', clearFields: ['activityTerm'], expectedRevision: 3 } },
    })
  })

  it('회차의 다른 값이나 다른 반기 칸을 바꾸면 막는다', () => {
    expect(build({ ...defaults, rounds: [round(''), round('37', '2026-10-01')] }).ok).toBe(false)
    expect(build({ ...defaults, rounds: [round('99'), round('37')] }).ok).toBe(false)
  })
})
