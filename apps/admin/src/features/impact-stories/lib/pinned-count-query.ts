import type { UseQueryResult } from '@tanstack/react-query'

import { IMPACT_STORY_PIN_MAX } from './pin-limits.ts'

export type PinnedCountQuerySnapshot = Pick<
  UseQueryResult<number>,
  'isSuccess' | 'isFetching' | 'isError' | 'isPending' | 'isPaused' | 'data' | 'fetchStatus'
>

/** 고정 건수 쿼리가 신뢰 가능할 때만 숫자, 아니면 null (0으로 취급하지 않음) */
export function resolvePinnedCountExcludingSelf(
  query: PinnedCountQuerySnapshot,
  excludeSelfAlreadyPinned: boolean,
): number | null {
  if (query.isError) return null
  if (query.isPending) return null
  if (query.isPaused) return null
  if (query.fetchStatus === 'paused') return null
  if (query.isFetching) return null
  if (!query.isSuccess || query.data === undefined) return null
  const count = query.data
  if (!Number.isFinite(count) || !Number.isInteger(count) || count < 0) return null
  return excludeSelfAlreadyPinned ? Math.max(0, count - 1) : count
}

/** 신규 「고정」 선택 가능 — 기존 고정 글 수정·해제는 별도 분기 */
export function canEnableNewStoryPin(pinnedCountExcludingSelf: number | null): boolean {
  if (pinnedCountExcludingSelf === null) return false
  return pinnedCountExcludingSelf < IMPACT_STORY_PIN_MAX
}
