import type {
  UjatTypedDetail,
  UjatTypedSemesterType,
} from '@/features/program/ujat/api/typed-detail-client'

/**
 * 교육 일정 부분 저장 뒤 편집 초안에 서버가 가진 값만 반영한다.
 *
 * - 사용자가 고친 계획(날짜·이름·방식 등)은 그대로 둔다.
 * - 서버 소유 값인 `revision`과 행별 `scheduleIds`(실제 일정 연결)만 최신 문서에서 가져온다.
 *   이미 동기화된 행이 다음 저장에서 새 일정을 또 만들지 않게 하기 위해서다.
 * - 최신 문서에 없는 행은 초안 그대로 둔다.
 */
export function adoptUjatTypedServerLinks(
  draft: UjatTypedDetail,
  latest: UjatTypedDetail
): UjatTypedDetail {
  const latestIds = new Map<string, number[]>()
  for (const half of latest.halfPlans ?? []) {
    for (const stage of half.stages ?? []) {
      for (const row of stage.rows ?? []) {
        if (row.rowId) {
          latestIds.set(`${half.semesterType}|${stage.stage}|${row.rowId}`, [...(row.scheduleIds ?? [])])
        }
      }
    }
  }
  return {
    ...draft,
    revision: latest.revision ?? draft.revision ?? null,
    halfPlans: (draft.halfPlans ?? []).map(half => ({
      ...half,
      stages: (half.stages ?? []).map(stage => ({
        ...stage,
        rows: (stage.rows ?? []).map(row => {
          const ids = row.rowId ? latestIds.get(`${half.semesterType}|${stage.stage}|${row.rowId}`) : undefined
          return ids ? { ...row, scheduleIds: ids } : row
        }),
      })),
    })),
  }
}

/** 다음 저장에서 실제 일정 동기화를 다시 확인할 반기(이전 대기분 + 이번 저장 대상). */
export function mergeUjatPendingSyncHalves(
  pending: readonly UjatTypedSemesterType[],
  attempted: readonly UjatTypedSemesterType[]
): UjatTypedSemesterType[] {
  return (['FIRST_HALF', 'SECOND_HALF'] as const).filter(
    half => pending.includes(half) || attempted.includes(half)
  )
}
