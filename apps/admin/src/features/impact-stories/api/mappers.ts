/**
 * 임팩트 스토리 · 카테고리 — OpenAPI ↔ 도메인 매핑
 */

import type {
  ImpactStory,
  ImpactStoryAttachment,
  ImpactStoryAttachmentMime,
  ImpactStoryCategory,
  ImpactStoryCreateInput,
  ImpactStoryListFilter,
  ImpactStoryUpdateInput,
} from '@/entities/impact-stories/model/types'
import { markdownToHtml } from '@/shared/rich-text'
import type { BulkDeleteRequest } from '@/shared/api/generated/impact-story/schemas/bulkDeleteRequest'
import type { CategoryCreateRequest } from '@/shared/api/generated/impact-story/schemas/categoryCreateRequest'
import type { CategoryResponse } from '@/shared/api/generated/impact-story/schemas/categoryResponse'
import type { CategoryPayloadRow } from './category-payload'
import type { CategoryUpdateRequest } from '@/shared/api/generated/impact-story/schemas/categoryUpdateRequest'
import type { List6Params } from '@/shared/api/generated/impact-story/schemas/list6Params'
import type { PublishedToggleRequest } from '@/shared/api/generated/impact-story/schemas/publishedToggleRequest'
import type { AssetResponse } from '@/shared/api/generated/impact-story/schemas/assetResponse'
import type { StoryCreateRequest } from '@/shared/api/generated/impact-story/schemas/storyCreateRequest'
import type { StoryListItem } from '@/shared/api/generated/impact-story/schemas/storyListItem'
import type { StoryResponse } from '@/shared/api/generated/impact-story/schemas/storyResponse'
import type { StoryUpdateRequest } from '@/shared/api/generated/impact-story/schemas/storyUpdateRequest'
import { isNoThumbnailPlaceholder } from '@/shared/lib/no-thumbnail-placeholder'
import { generalAttachmentMimeFromContentType } from '@/shared/lib/attachment-policy'

/** BE default / list-page-size.mdc */
export const LIST_PAGE_SIZE = 20

function mimeFromContentType(contentType: string | undefined): ImpactStoryAttachmentMime {
  return generalAttachmentMimeFromContentType(contentType)
}

function looksLikeHtml(value: string): boolean {
  return /^\s*</.test(value)
}

/** FE 본문 → API body (HTML). markdown이면 변환, 이미 HTML이면 그대로. */
export function toApiStoryBody(content: string): string {
  const trimmed = content.trim()
  if (!trimmed) return trimmed
  if (looksLikeHtml(trimmed)) return trimmed
  return markdownToHtml(trimmed)
}

export function mapCategoryResponseToDomain(
  row: CategoryResponse | CategoryPayloadRow,
  sortOrder = 0
): ImpactStoryCategory {
  const storyCount =
    typeof row.storyCount === 'number' && Number.isFinite(row.storyCount)
      ? row.storyCount
      : undefined
  return {
    id: row.id != null ? String(row.id) : '',
    name: row.name ?? '',
    sortOrder,
    version: row.version ?? 0,
    ...(storyCount != null ? { storyCount } : {}),
  }
}

export function toCategoryCreateRequest(name: string): CategoryCreateRequest {
  return { name: name.trim() }
}

export function toCategoryUpdateRequest(name: string, version: number): CategoryUpdateRequest {
  return { name: name.trim(), version }
}

/** 서버에 이미 저장된 카테고리 id (numeric string) */
export function isPersistedCategoryId(id: string): boolean {
  const n = Number(id)
  return Number.isFinite(n) && n > 0 && String(n) === id.trim()
}

export const STORY_ATTACHMENT_MAX_COUNT = 10

/** The current upload/placeholder flow resolves a positive asset id; never send an invalid id to the API. */
function assertValidThumbnailAssetId(thumbnailAssetId: number): void {
  if (!Number.isSafeInteger(thumbnailAssetId) || thumbnailAssetId <= 0) {
    throw new Error('썸네일 자산 ID가 올바르지 않습니다.')
  }
}

export function assertThumbnailNotInAttachments(
  thumbnailAssetId: number,
  attachmentAssetIds: readonly number[]
): void {
  if (attachmentAssetIds.includes(thumbnailAssetId)) {
    throw new Error('썸네일과 첨부 파일은 서로 다른 파일이어야 합니다.')
  }
}

function mapAssetAttachment(
  asset: AssetResponse | null | undefined,
  originalName?: string | null
): ImpactStoryAttachment | null {
  if (asset?.assetId == null) return null
  return {
    id: String(asset.assetId),
    name: originalName ?? asset.originalName ?? 'file',
    mime: mimeFromContentType(asset.contentType),
    dataUrl: asset.publicUrl,
    assetId: asset.assetId,
    sizeBytes: asset.sizeBytes,
  }
}

function mapAttachmentFromResponse(row: StoryResponse): ImpactStoryAttachment[] {
  if (!row.attachments?.length) return []
  return row.attachments
    .flatMap(asset => {
      const mapped = mapAssetAttachment(asset)
      return mapped ? [mapped] : []
    })
    .slice(0, STORY_ATTACHMENT_MAX_COUNT)
}

function isPlaceholderThumbnail(row: StoryResponse): boolean {
  return isNoThumbnailPlaceholder(row.thumbnailOriginalName ?? row.thumbnail?.originalName)
}

/** 서버 필수 우회로 올린 「썸네일 없음」 표식은 화면에서 썸네일 없음으로 보인다 */
function mapThumbnailFromResponse(row: StoryResponse): ImpactStoryAttachment | null {
  if (isPlaceholderThumbnail(row)) return null
  return mapAssetAttachment(row.thumbnail, row.thumbnailOriginalName)
}

export function mapStoryListItemToDomain(row: StoryListItem): ImpactStory {
  return {
    id: row.id != null ? String(row.id) : '',
    categoryId: row.categoryId != null ? String(row.categoryId) : '',
    categoryName: row.categoryName,
    title: row.title ?? '',
    contentMarkdown: '',
    isPublic: Boolean(row.published),
    isPinned: Boolean(row.pinned),
    authorName: row.authorName ?? '',
    publishedAt: row.publishAt ?? '',
    createdAt: row.createdAt ?? '',
    updatedAt: row.updatedAt ?? '',
    viewCount: row.viewCount ?? 0,
    thumbnail: null,
    attachments: [],
    version: row.version ?? 0,
  }
}

export function mapStoryResponseToDomain(row: StoryResponse): ImpactStory {
  return {
    id: row.id != null ? String(row.id) : '',
    categoryId: row.categoryId != null ? String(row.categoryId) : '',
    categoryName: row.categoryName,
    title: row.title ?? '',
    contentMarkdown: row.body ?? '',
    isPublic: Boolean(row.published),
    isPinned: Boolean(row.pinned),
    authorName: row.authorName ?? '',
    publishedAt: row.publishAt ?? '',
    createdAt: row.createdAt ?? '',
    updatedAt: row.updatedAt ?? '',
    viewCount: row.viewCount ?? 0,
    thumbnail: mapThumbnailFromResponse(row),
    placeholderThumbnailAssetId: isPlaceholderThumbnail(row)
      ? (row.thumbnail?.assetId ?? undefined)
      : undefined,
    attachments: mapAttachmentFromResponse(row),
    version: row.version ?? 0,
  }
}

/**
 * applied 필터 → list GET query (list-filter-query-api.mdc)
 */
export function toStoryListParams(filter?: ImpactStoryListFilter): List6Params {
  const params: List6Params = {
    page: filter?.page ?? 0,
    size: LIST_PAGE_SIZE,
  }
  if (!filter) return params

  if (filter.visibility === 'public') params.published = true
  if (filter.visibility === 'private') params.published = false

  const categoryId = filter.categoryId?.trim()
  if (categoryId) {
    const n = Number(categoryId)
    if (Number.isFinite(n) && n > 0) params.categoryId = n
  }

  const title = filter.title?.trim()
  if (title) params.title = title

  const authorName = filter.authorName?.trim()
  if (authorName) params.authorName = authorName

  if (filter.publishedFrom?.trim()) params.publishFrom = filter.publishedFrom.trim()
  if (filter.publishedTo?.trim()) params.publishTo = filter.publishedTo.trim()
  if (filter.createdFrom?.trim()) params.createdFrom = filter.createdFrom.trim()
  if (filter.createdTo?.trim()) params.createdTo = filter.createdTo.trim()

  return params
}

export function toStoryCreateRequest(
  input: ImpactStoryCreateInput,
  attachmentAssetIds: number[],
  thumbnailAssetId: number
): StoryCreateRequest {
  assertValidThumbnailAssetId(thumbnailAssetId)
  const ids = attachmentAssetIds.slice(0, STORY_ATTACHMENT_MAX_COUNT)
  assertThumbnailNotInAttachments(thumbnailAssetId, ids)
  return {
    published: input.isPublic,
    pinned: input.isPinned,
    publishAt: input.publishedAt,
    categoryId: Number(input.categoryId),
    title: input.title.trim(),
    body: toApiStoryBody(input.contentMarkdown),
    thumbnailAssetId,
    attachmentAssetIds: ids,
    thumbnailDistinctFromAttachments: ids.length > 0,
  }
}

export function toStoryUpdateRequest(
  input: ImpactStoryUpdateInput,
  version: number,
  attachmentAssetIds: number[],
  thumbnailAssetId: number
): StoryUpdateRequest {
  assertValidThumbnailAssetId(thumbnailAssetId)
  const ids = attachmentAssetIds.slice(0, STORY_ATTACHMENT_MAX_COUNT)
  assertThumbnailNotInAttachments(thumbnailAssetId, ids)
  return {
    published: input.isPublic,
    pinned: input.isPinned,
    publishAt: input.publishedAt,
    categoryId: Number(input.categoryId),
    title: input.title.trim(),
    body: toApiStoryBody(input.contentMarkdown),
    thumbnailAssetId,
    attachmentAssetIds: ids,
    thumbnailDistinctFromAttachments: ids.length > 0,
    version,
  }
}

export function toPublishedToggleRequest(
  row: ImpactStory,
  published: boolean
): PublishedToggleRequest {
  return {
    published,
    version: row.version ?? 0,
  }
}

export function toBulkDeleteRequest(rows: ImpactStory[]): BulkDeleteRequest {
  return {
    items: rows.map(row => ({
      id: Number(row.id),
      version: row.version ?? 0,
    })),
  }
}
