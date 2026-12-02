import { describe, expect, it } from 'vitest'
import { buildUjatScheduleConfirmRows } from '../schedule-confirm/build-confirm-rows'
import { listRegisteredConfirmScheduleFilterOptions } from '../schedule-confirm/filter-fields'
import type { UjatInstitutionApplicationRow } from '../list/types'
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


it('교육 일정 확인 목록과 필터가 현재 프로그램의 저장 상태만 읽는다', () => {
  const state = (isoDate: string, gradeValues: string[]) => ({
    estimation: {
      h1: { maxClassesPerDay: '', expectedVolunteerCount: '' },
      h2: { maxClassesPerDay: '', expectedVolunteerCount: '' },
    },
    days: { [isoDate]: { isoDate, rows: [{ id: 'row-1', institutionRowId: 'same-app', gradeValues }] } },
  })
  replaceUjatScheduleAssignRegionState('seoul', state('2027-04-30', ['1학년:1']), 'confirm-a')
  replaceUjatScheduleAssignRegionState('seoul', state('2027-09-10', ['2학년:1', '2학년:2']), 'confirm-b')
  const source: UjatInstitutionApplicationRow[] = [{
    id: 'same-app', no: 1, institutionName: '테스트 학교', regionKey: 'seoul',
    tempAssignmentStatus: 'temp_assigned', gradeClassCounts: [{ gradeLabel: '3학년', classCount: 5 }],
    totalClassCount: 5, scheduleSlots: {}, preferredScheduleIdByIso: {}, sessionIsoDates: ['2027-11-05'],
    teacherName: '-',
  }]
  expect(buildUjatScheduleConfirmRows('seoul', source, 'confirm-a')[0]).toMatchObject({
    confirmedScheduleIsoDates: ['2027-04-30'], totalEducationClassCount: 1,
  })
  expect(buildUjatScheduleConfirmRows('seoul', source, 'confirm-b')[0]).toMatchObject({
    confirmedScheduleIsoDates: ['2027-09-10'], totalEducationClassCount: 2,
  })
  expect(listRegisteredConfirmScheduleFilterOptions('seoul', 'confirm-a').map(x => x.value)).toEqual(['2027-04-30'])
  expect(listRegisteredConfirmScheduleFilterOptions('seoul', 'confirm-b', ['2027-11-05']).map(x => x.value)).toEqual(['2027-09-10', '2027-11-05'])
  expect(listRegisteredConfirmScheduleFilterOptions('seoul', 'confirm-new', ['2027-11-05']).map(x => x.value)).toEqual(['2027-11-05'])
})
