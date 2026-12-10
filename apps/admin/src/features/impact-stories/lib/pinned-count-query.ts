import type { UseQueryResult } from '@tanstack/react-query'

/** 고정 건수 쿼리가 신뢰 가능할 때만 숫자, 아니면 null (0으로 취급하지 않음) */
export function resolvePinnedCountExcludingSelf(
  query: Pick<UseQueryResult<number>, 'isSuccess' | 'isFetching' | 'isError' | 'data'>,
  excludeSelfAlreadyPinned: boolean,
): number | null {
  if (query.isError) return null
  if (!query.isSuccess || query.data === undefined) return null
  const count = query.data
  return excludeSelfAlreadyPinned ? Math.max(0, count - 1) : count
}