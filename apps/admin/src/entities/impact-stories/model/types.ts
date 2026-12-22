/**
 * 임팩트 스토리 도메인
 */

import type { GeneralAttachmentMime } from '@/shared/lib/attachment-policy'

export type ImpactStoryAttachmentMime = GeneralAttachmentMime

export type ImpactStoryAttachment = {
  id: string
  name: string
  mime: ImpactStoryAttachmentMime
  /** mock: data URL / remote: publicUrl */
  dataUrl?: string
  /** remote upload용 원본 File (신규 선택 시) */
  file?: File
  /** remote asset id */
  assetId?: number
  /** 이미 올라간 첨부의 크기(서버 asset sizeBytes) — 총 용량 100MB 검사용 */
  sizeBytes?: number
}

export type ImpactStoryCategory = {
  id: string
  name: string
  sortOrder: number
  /** remote optimistic concurrency */
  version?: number
  /** remote: 연결된 스토리 수 (삭제 가드) */
  storyCount?: number
}

export type ImpactStory = {
  id: string
  categoryId: string
  /** list API 편의 필드 */
  categoryName?: string
  title: string
  /** 에디터 본문 — local은 markdown, remote 응답은 HTML일 수 있음 */
  contentMarkdown: string
  isPublic: boolean
  isPinned: boolean
  authorName: string
  /** ISO — 홈 게시 기준 */
  publishedAt: string
  createdAt: string
  updatedAt: string
  viewCount: number
  /** 홈·목록 카드 썸네일 (첨부 파일과 별도) */
  thumbnail: ImpactStoryAttachment | null
  /** 서버 필수 우회용 「썸네일 없음」 표식 자산 — 화면에는 썸네일 없음으로 보이고, 다시 저장할 때 재사용 */
  placeholderThumbnailAssetId?: number
  attachments: ImpactStoryAttachment[]
  /** Optimistic locking — remote API */
  version?: number
}

export type ImpactStoryListFilter = {
  visibility?: 'public' | 'private'
  categoryId?: string
  title?: string
  authorName?: string
  publishedFrom?: string
  publishedTo?: string
  createdFrom?: string
  createdTo?: string
  /** 0-based. 피커 등 페이징 목록에서만 사용 */
  page?: number
}

export type ImpactStoryCreateInput = {
  categoryId: string
  title: string
  contentMarkdown: string
  isPublic: boolean
  isPinned: boolean
  publishedAt: string
  authorName: string
  thumbnail: ImpactStoryAttachment | null
  attachments: ImpactStoryAttachment[]
}

export type ImpactStoryUpdateInput = ImpactStoryCreateInput & {
  id: string
}

/**
 * 홈페이지 노출 조건 (플랫폼 연동 시 동일 규칙 적용 예정)
 * — 공개 + 게시일시 도래
 */
export function isHomepageVisible(story: ImpactStory, now = new Date()): boolean {
  if (!story.isPublic) return false
  const published = new Date(story.publishedAt)
  if (Number.isNaN(published.getTime())) return false
  return published.getTime() <= now.getTime()
}
