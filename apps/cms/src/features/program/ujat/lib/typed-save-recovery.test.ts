import { describe, expect, it } from 'vitest'
import { adoptUjatTypedServerLinks, mergeUjatPendingSyncHalves } from './typed-save-recovery'

describe('UJAT 교육 일정 부분 저장 복구 (BE #241)', () => {
  const draft = {
    schemaVersion: 1,
    revision: 7,
    halfPlans: [
      {
        semesterType: 'SECOND_HALF' as const,
        stages: [
          {
            stage: 'MAIN_EDUCATION' as const,
            rows: [
              { rowId: 'synced', educationName: '본교육', dates: ['2027-10-08'], scheduleIds: [] },
              { rowId: 'draft-only', educationName: '추가 교육', dates: ['2027-10-22'], scheduleIds: [] },
            ],
          },
        ],
      },
    ],
  }
  const latest = {
    schemaVersion: 1,
    revision: 9,
    halfPlans: [
      {
        semesterType: 'SECOND_HALF' as const,
        stages: [
          {
            stage: 'MAIN_EDUCATION' as const,
            rows: [{ rowId: 'synced', educationName: '서버 이름', dates: ['2027-10-01'], scheduleIds: [301] }],
          },
        ],
      },
    ],
  }

  it('사용자 초안 계획은 유지하고 revision·실제 일정 연결만 최신 문서에서 가져온다', () => {
    const merged = adoptUjatTypedServerLinks(draft, latest)
    expect(merged.revision).toBe(9)
    const rows = merged.halfPlans?.[0]?.stages?.[0]?.rows ?? []
    expect(rows[0]).toEqual({ rowId: 'synced', educationName: '본교육', dates: ['2027-10-08'], scheduleIds: [301] })
    expect(rows[1]).toEqual(draft.halfPlans[0]!.stages[0]!.rows[1])
  })

  it('다시 확인할 반기는 이전 대기분과 이번 저장 대상을 합친다', () => {
    expect(mergeUjatPendingSyncHalves(['SECOND_HALF'], ['FIRST_HALF'])).toEqual(['FIRST_HALF', 'SECOND_HALF'])
    expect(mergeUjatPendingSyncHalves([], [])).toEqual([])
  })
})
