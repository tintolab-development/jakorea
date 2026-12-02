import { describe, expect, it } from 'vitest'
import {
  ensureUjatScheduleAssignDays,
  getUjatScheduleAssignDraftRegionState,
  getUjatScheduleAssignRegionState,
  removeUjatScheduleAssignInstitutionRows,
  replaceUjatScheduleAssignRegionState,
} from './store'

describe('removeUjatScheduleAssignInstitutionRows', () => {
  it('해제된 기관 행만 저장·편집 상태에서 지우고, 빈 날짜에는 빈 행을 남긴다', () => {
    replaceUjatScheduleAssignRegionState('seoul', {
      estimation: {
        h1: { maxClassesPerDay: '', expectedVolunteerCount: '' },
        h2: { maxClassesPerDay: '', expectedVolunteerCount: '' },
      },
      days: {
        '2026-04-03': {
          isoDate: '2026-04-03',
          rows: [
            { id: 'r1', institutionRowId: 'released', gradeValues: ['1-1'] },
            { id: 'r2', institutionRowId: 'kept', gradeValues: ['2-1'] },
          ],
        },
        '2026-04-10': {
          isoDate: '2026-04-10',
          rows: [{ id: 'r3', institutionRowId: 'released', gradeValues: ['1-2'] }],
        },
      },
    })

    removeUjatScheduleAssignInstitutionRows(['released'])

    for (const state of [
      getUjatScheduleAssignRegionState('seoul'),
      getUjatScheduleAssignDraftRegionState('seoul'),
    ]) {
      expect(state.days['2026-04-03']?.rows.map(row => row.institutionRowId)).toEqual(['kept'])
      expect(state.days['2026-04-10']?.rows).toHaveLength(1)
      expect(state.days['2026-04-10']?.rows[0]?.institutionRowId).toBeNull()
    }
  })
})


describe('program scoped calendar draft', () => {
  it('같은 지역의 두 프로그램은 날짜와 배정 상태를 공유하지 않는다', () => {
    ensureUjatScheduleAssignDays('seoul', ['2027-04-30', '2027-05-07'], 'program-a')
    ensureUjatScheduleAssignDays('seoul', ['2027-09-10'], 'program-b')
    expect(Object.keys(getUjatScheduleAssignDraftRegionState('seoul', 'program-a').days)).toEqual(['2027-04-30', '2027-05-07'])
    expect(Object.keys(getUjatScheduleAssignDraftRegionState('seoul', 'program-b').days)).toEqual(['2027-09-10'])
    expect(getUjatScheduleAssignDraftRegionState('seoul', 'program-a').days['2027-04-30']?.rows[0]?.institutionRowId).toBeNull()
  })
})
