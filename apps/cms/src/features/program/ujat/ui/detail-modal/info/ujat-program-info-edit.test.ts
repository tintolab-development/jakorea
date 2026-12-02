import { describe, expect, it } from 'vitest'
import type { Program } from '@/types/domain'
import { canUjatRecruitmentInfoEdit, isStartedUjatRecruitmentInfoOnly } from './ujat-program-info-edit'

const now = new Date('2026-09-28T12:00:00+09:00')

function programWith(recruitments: Program['programRecruitments']): Program {
  return {
    id: 'ujat-1',
    sponsorId: 'sponsor-1',
    title: 'UJAT',
    type: 'offline',
    format: 'course',
    category: 'school',
    rounds: [],
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'active',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    programRecruitments: recruitments,
  } as Program
}

describe('canUjatRecruitmentInfoEdit', () => {
  it('시작한 반기는 일반 정보만, 시작 전 반기는 기존 편집을 허용한다', () => {
    const program = programWith([
      {
        id: 1,
        contentRevision: 3,
        recruitmentType: 'VOLUNTEER',
        recruitTerm: 'FIRST_HALF',
        startAt: '2020-01-01T00:00:00+09:00',
      },
      {
        id: 2,
        recruitmentType: 'VOLUNTEER',
        recruitTerm: 'SECOND_HALF',
        startAt: '2099-08-01T00:00:00+09:00',
      },
    ])
    expect(canUjatRecruitmentInfoEdit(program, 'recruit_volunteer_h1', now)).toBe(true)
    expect(isStartedUjatRecruitmentInfoOnly(program, 'recruit_volunteer_h1', now)).toBe(true)
    expect(canUjatRecruitmentInfoEdit(program, 'recruit_volunteer_h2', now)).toBe(true)
    expect(isStartedUjatRecruitmentInfoOnly(program, 'recruit_volunteer_h2', now)).toBe(false)
  })

  it('아직 저장되지 않은 하반기는 수정 화면을 연다', () => {
    const program = programWith([
      {
        id: 1,
        recruitmentType: 'VOLUNTEER',
        recruitTerm: 'FIRST_HALF',
        startAt: '2020-01-01T00:00:00+09:00',
      },
    ])
    expect(canUjatRecruitmentInfoEdit(program, 'recruit_volunteer_h2', now)).toBe(true)
  })
})

describe('JA-45 UJAT started information window', () => {
  it('allows the institution row through the Seoul business end date', () => {
    const program = { ...programWith([{ id: 11, contentRevision: 4, recruitmentType: 'PARTICIPANT', startAt: '2026-01-01T00:00:00+09:00' }]), endDate: '2026-09-28' }
    expect(canUjatRecruitmentInfoEdit(program, 'recruit_participant', new Date('2026-09-28T23:59:59+09:00'))).toBe(true)
    expect(canUjatRecruitmentInfoEdit(program, 'recruit_participant', new Date('2026-09-29T00:00:00+09:00'))).toBe(false)
  })

  it('does not unlock a started row without a revision', () => {
    const program = programWith([{ id: 11, recruitmentType: 'PARTICIPANT', startAt: '2026-01-01T00:00:00+09:00' }])
    expect(canUjatRecruitmentInfoEdit(program, 'recruit_participant', now)).toBe(false)
  })

  it('does not infer a started volunteer term from a legacy start date', () => {
    const program = programWith([{ id: 11, contentRevision: 2, recruitmentType: 'VOLUNTEER', startAt: '2026-01-01T00:00:00+09:00' }])
    expect(isStartedUjatRecruitmentInfoOnly(program, 'recruit_volunteer_h1', now)).toBe(false)
    expect(canUjatRecruitmentInfoEdit(program, 'recruit_volunteer_h1', now)).toBe(false)
  })

  it('does not unlock duplicate canonical half rows', () => {
    const row = { id: 11, contentRevision: 2, recruitmentType: 'VOLUNTEER', recruitTerm: 'FIRST_HALF' as const, startAt: '2026-01-01T00:00:00+09:00' }
    expect(canUjatRecruitmentInfoEdit(programWith([row, { ...row, id: 12 }]), 'recruit_volunteer_h1', now)).toBe(false)
    expect(canUjatRecruitmentInfoEdit(programWith([{ ...row, startAt: '2099-01-01T00:00:00+09:00' }, row]), 'recruit_volunteer_h1', now)).toBe(false)
  })
})
