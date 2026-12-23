import type { CareerJobListItem } from '../model/types'

export type AdjacentCareerPostings = {
  previous: CareerJobListItem | null
  next: CareerJobListItem | null
}

/**
 * 인접글을 찾을 목록을 고른다. 보던 검색 결과에 지금 글이 없으면(검색 뒤 제목이 바뀜 등)
 * 공지·임팩트 스토리와 같이 검색어를 무시하고 전체 목록을 쓴다.
 */
export function shouldUseFullCareerPostings(
  searchedJobs: readonly CareerJobListItem[],
  id: string,
): boolean {
  return !searchedJobs.some(item => item.id === id)
}

/**
 * 게시일 desc 가 이미 반영된 공개 목록 기준 인접 글.
 * - previous(이전글): 목록에서 아래(더 오래된) 글
 * - next(다음글): 목록에서 위(더 최근) 글
 */
export function getAdjacentCareerPostings(
  jobs: readonly CareerJobListItem[],
  id: string,
): AdjacentCareerPostings {
  const index = jobs.findIndex(item => item.id === id)
  if (index < 0) {
    return { previous: null, next: null }
  }
  return {
    next: index > 0 ? (jobs[index - 1] ?? null) : null,
    previous: index < jobs.length - 1 ? (jobs[index + 1] ?? null) : null,
  }
}
