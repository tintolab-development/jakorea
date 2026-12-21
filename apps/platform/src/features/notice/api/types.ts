/**
 * 공개 공지 — Homepage Admin OpenAPI 계약
 * GET /api/public/ja-korea/notices · GET /api/public/ja-korea/notices/{id}
 */

export type PublicNoticeListItem = {
  id?: number
  pinned?: boolean
  publishAt?: string
  title?: string
  authorName?: string
  viewCount?: number
}

export type PublicNoticeAttachment = {
  assetId?: number
  originalName?: string
  publicUrl?: string
}

/** 상세 하단 이전글·다음글 (`PublicNoticeNeighbor`) */
export type PublicNoticeNeighbor = {
  id?: number
  title?: string
}

export type PublicNoticeDetail = {
  id?: number
  pinned?: boolean
  publishAt?: string
  title?: string
  body?: string
  attachments?: PublicNoticeAttachment[]
  authorName?: string
  viewCount?: number
  /** 공개 목록 기본 순서에서 바로 아래(더 오래된) 글. 맨 마지막 글이면 null */
  previous?: PublicNoticeNeighbor | null
  /** 공개 목록 기본 순서에서 바로 위(더 최근) 글. 맨 위 글이면 null */
  next?: PublicNoticeNeighbor | null
}

export type PublicNoticeListPage = {
  items?: PublicNoticeListItem[]
  totalCount?: number
  page?: number
  size?: number
  totalPages?: number
}

export type PublicNoticeListQuery = {
  /** 제목·본문 부분일치. 빈 값이면 보내지 않음 */
  q?: string
  page?: number
  size?: number
}
