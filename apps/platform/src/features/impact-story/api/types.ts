/**
 * GET /api/public/impact-story/* 계약 (Admin OpenAPI Public* 와 동일, Platform 로컬 타입)
 */

export type PublicCategoryResponse = {
  id?: number
  name?: string
}

export type PublicStoryListItem = {
  id?: number
  pinned?: boolean
  publishAt?: string
  categoryId?: number
  categoryName?: string
  title?: string
  summary?: string
  imageUrl?: string
  authorName?: string
  viewCount?: number
}

export type PublicStoryAttachment = {
  assetId?: number
  originalName?: string
  publicUrl?: string
}

/** 상세 하단 이전글·다음글 (`PublicStoryNeighbor`) */
export type PublicStoryNeighbor = {
  id?: number
  title?: string
}

export type PublicStoryDetail = PublicStoryListItem & {
  body?: string
  attachments?: PublicStoryAttachment[]
  /** 공개 목록 기본 순서(카테고리 무관)에서 바로 아래(더 오래된) 글. 맨 마지막 글이면 null */
  previous?: PublicStoryNeighbor | null
  /** 공개 목록 기본 순서(카테고리 무관)에서 바로 위(더 최근) 글. 맨 위 글이면 null */
  next?: PublicStoryNeighbor | null
}

export type PublicStoryListPage = {
  items?: PublicStoryListItem[]
  totalCount?: number
  page?: number
  size?: number
  totalPages?: number
}

export type PublicStoryListQuery = {
  categoryId?: number
  q?: string
  page?: number
  size?: number
}
