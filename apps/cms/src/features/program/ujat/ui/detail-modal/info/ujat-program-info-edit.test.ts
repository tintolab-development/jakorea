import { describe, expect, it } from 'vitest'
import type { Program } from '@/types/domain'
import { canUjatRecruitmentInfoEdit, isStartedUjatRecruitmentInfoOnly, isUjatRecruitmentInfoWindowOpen } from './ujat-program-info-edit'
import { toProgramRecruitmentWindows } from '@/features/program/shared/lib/program-edit-window'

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
        ujatRecruitmentInfoWindow: { firstEducationDate: null, editable: true },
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
  it('allows the institution row until the first education day in Seoul, not business end', () => {
    const program = { ...programWith([{ id: 11, contentRevision: 4, recruitmentType: 'PARTICIPANT',
      startAt: '2026-01-01T00:00:00+09:00',
      ujatRecruitmentInfoWindow: { firstEducationDate: '2026-09-29', editable: true } }]), endDate: '2026-09-01' }
    expect(canUjatRecruitmentInfoEdit(program, 'recruit_participant', new Date('2026-09-28T23:59:59.999+09:00'))).toBe(true)
    expect(canUjatRecruitmentInfoEdit(program, 'recruit_participant', new Date('2026-09-29T00:00:00+09:00'))).toBe(false)
  })

  it('does not unlock a started row without a revision', () => {
    const program = programWith([{ id: 11, recruitmentType: 'PARTICIPANT', startAt: '2026-01-01T00:00:00+09:00', ujatRecruitmentInfoWindow: { firstEducationDate: null, editable: true } }])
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

describe('UJAT server row information window contract', () => {
  it('maps explicit null date, keeps old-server absence distinct, and rejects malformed fields', () => {
    const rows = toProgramRecruitmentWindows([
      { id: 1, ujatRecruitmentInfoWindow: { firstEducationDate: null, editable: true } },
      { id: 2 },
      { id: 3, ujatRecruitmentInfoWindow: { firstEducationDate: '2026-02-30', editable: true } },
      { id: 4, ujatRecruitmentInfoWindow: { editable: true } },
      { id: 5, ujatRecruitmentInfoWindow: { firstEducationDate: null, editable: 'true' } },
    ])!
    expect(rows[0].ujatRecruitmentInfoWindow).toEqual({ firstEducationDate: null, editable: true })
    expect(rows[1]).not.toHaveProperty('ujatRecruitmentInfoWindow')
    expect(rows.slice(2).map(row => row.ujatRecruitmentInfoWindow)).toEqual([null, null, null])
  })

  it('requires an affirmative projection for started rows, with no business-date fallback', () => {
    const row = { id: 11, recruitmentType: 'PARTICIPANT', contentRevision: 1, startAt: '2026-01-01T00:00:00+09:00' }
    expect(canUjatRecruitmentInfoEdit(programWith([row]), 'recruit_participant', now)).toBe(false)
    expect(canUjatRecruitmentInfoEdit(programWith([{ ...row, ujatRecruitmentInfoWindow: null }]), 'recruit_participant', now)).toBe(false)
    expect(canUjatRecruitmentInfoEdit(programWith([{ ...row, ujatRecruitmentInfoWindow: { firstEducationDate: null, editable: false } }]), 'recruit_participant', now)).toBe(false)
    expect(canUjatRecruitmentInfoEdit(programWith([{ ...row, ujatRecruitmentInfoWindow: { firstEducationDate: null, editable: true } }]), 'recruit_participant', now)).toBe(true)
  })

  it('rechecks the exact Seoul date for a cached open projection', () => {
    const window = { firstEducationDate: '2026-09-29', editable: true }
    expect(isUjatRecruitmentInfoWindowOpen(window, new Date('2026-09-28T14:59:59.999Z'))).toBe(true)
    expect(isUjatRecruitmentInfoWindowOpen(window, new Date('2026-09-28T15:00:00Z'))).toBe(false)
  })

  it('keeps both half windows independent and refuses a duplicate canonical row', () => {
    const first = { id: 11, contentRevision: 1, recruitmentType: 'VOLUNTEER', recruitTerm: 'FIRST_HALF' as const,
      startAt: '2026-01-01T00:00:00+09:00', ujatRecruitmentInfoWindow: { firstEducationDate: '2026-03-06', editable: false } }
    const second = { ...first, id: 12, recruitTerm: 'SECOND_HALF' as const, ujatRecruitmentInfoWindow: { firstEducationDate: '2026-10-02', editable: true } }
    expect(canUjatRecruitmentInfoEdit(programWith([first, second]), 'recruit_volunteer_h1', now)).toBe(false)
    expect(canUjatRecruitmentInfoEdit(programWith([first, second]), 'recruit_volunteer_h2', now)).toBe(true)
    expect(canUjatRecruitmentInfoEdit(programWith([first, second, { ...second, id: undefined }]), 'recruit_volunteer_h2', now)).toBe(false)
  })
})
