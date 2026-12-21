/**
 * 공개 게시글 상세 하단 이전글·다음글.
 * 서버가 상세 응답에 `previous`·`next`(`{ id, title } | null`)로 함께 준다
 * (공지사항 `PublicNoticeDetail`, 임팩트 스토리 `PublicStoryDetail`).
 * - previous(이전글): 공개 목록 기본 순서에서 바로 아래(더 오래된) 글
 * - next(다음글): 공개 목록 기본 순서에서 바로 위(더 최근) 글
 */
export type PublicPostNeighbor = {
  id: string
  title: string
}

export type PublicPostAdjacent = {
  previous: PublicPostNeighbor | null
  next: PublicPostNeighbor | null
}

export const EMPTY_PUBLIC_POST_ADJACENT: PublicPostAdjacent = { previous: null, next: null }

/** id(양의 정수)·제목이 없으면 이동할 수 없으니 없는 글로 본다. */
export function mapPublicPostNeighbor(raw: unknown): PublicPostNeighbor | null {
  if (!raw || typeof raw !== 'object') return null
  const { id, title } = raw as { id?: unknown; title?: unknown }
  const numericId = typeof id === 'string' && id.trim() !== '' ? Number(id) : id
  if (typeof numericId !== 'number' || !Number.isInteger(numericId) || numericId <= 0) return null
  const trimmedTitle = typeof title === 'string' ? title.trim() : ''
  if (!trimmedTitle) return null
  return { id: String(numericId), title: trimmedTitle }
}

export function mapPublicPostAdjacent(row: {
  previous?: unknown
  next?: unknown
}): PublicPostAdjacent {
  return {
    previous: mapPublicPostNeighbor(row.previous),
    next: mapPublicPostNeighbor(row.next),
  }
}
