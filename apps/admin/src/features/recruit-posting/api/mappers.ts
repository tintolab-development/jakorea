/**
 * 채용공고 — OpenAPI ↔ 도메인 매핑
 */

import type {
  RecruitPosting,
  RecruitPostingAttachment,
  RecruitPostingAttachmentMime,
  RecruitPostingCreateInput,
  RecruitPostingFormStatus,
  RecruitPostingListFilter,
  RecruitPostingStatus,
  RecruitPostingUpdateInput,
} from '@/entities/recruit-posting/model/types'
import {
  normalizeCareerPostingLinkFields,
  readCareerPostingLinkFields,
} from '../lib/link-fields.ts'
import { ADMIN_LIST_PAGE_SIZE } from '@/shared/lib/admin-infinite-list'
import type { AssetResponse } from '@/shared/api/generated/careers/schemas/assetResponse'
import type { CareerPostingAdminDetail } from '@/shared/api/generated/careers/schemas/careerPostingAdminDetail'
import type { CareerPostingAdminItem } from '@/shared/api/generated/careers/schemas/careerPostingAdminItem'
import type { CareerPostingAdminItemStatus } from '@/shared/api/generated/careers/schemas/careerPostingAdminItemStatus'
import type { List9Params } from '@/shared/api/generated/careers/schemas/list9Params'
import { List9Status } from '@/shared/api/generated/careers/schemas/list9Status'
import { List9Visibility } from '@/shared/api/generated/careers/schemas/list9Visibility'
import type { CareerPostingCreateRequestStatus } from '@/shared/api/generated/careers/schemas/careerPostingCreateRequestStatus'
import type { CareerPostingUpdateRequestStatus } from '@/shared/api/generated/careers/schemas/careerPostingUpdateRequestStatus'
import { generalAttachmentMimeFromContentType } from '@/shared/lib/attachment-policy'
import {
  type CareerPostingLocalTimeFields,
  readWireLocalTime,
} from './career-posting-local-time-wire.ts'
import type { CareerPostingCreateRequest } from '@/shared/api/generated/careers/schemas/careerPostingCreateRequest'
import type { CareerPostingUpdateRequest } from '@/shared/api/generated/careers/schemas/careerPostingUpdateRequest'

type CareerPostingCreateRequestWire = CareerPostingCreateRequest & CareerPostingLocalTimeFields
type CareerPostingUpdateRequestWire = CareerPostingUpdateRequest & CareerPostingLocalTimeFields

function mapStatus(
  status: CareerPostingAdminItemStatus | CareerPostingAdminDetail['status'] | undefined,
): RecruitPostingStatus | null {
  if (status === 'RECRUITING') return 'recruiting'
  if (status === 'RESULT') return 'result'
  if (status === 'CLOSED') return 'closed'
  return null
}

function text(value: string | null | undefined): string {
  return value ?? ''
}

/** API date / ISO → `YYYY-MM-DD` */
export function toYmd(value: string | undefined | null): string {
  if (!value) return ''
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim())
  return match?.[1] ?? ''
}

function mapMime(contentType: string | undefined): RecruitPostingAttachmentMime {
  return generalAttachmentMimeFromContentType(contentType)
}

export const RECRUIT_POSTING_ATTACHMENT_MAX_COUNT = 10

function mapAttachments(assets: AssetResponse[] | undefined | null): RecruitPostingAttachment[] {
  if (!assets?.length) return []
  return assets
    .flatMap(asset => {
      if (asset.assetId == null) return []
      return [
        {
          id: String(asset.assetId),
          name: text(asset.originalName) || `attachment-${asset.assetId}`,
          mime: mapMime(asset.contentType),
          dataUrl: asset.publicUrl?.trim() || undefined,
          assetId: asset.assetId,
        },
      ]
    })
    .slice(0, RECRUIT_POSTING_ATTACHMENT_MAX_COUNT)
}

/** #82·#89: 목록 응답 `viewCount`(숫자, 기본 0). 생성 타입에 아직 없어 직접 읽는다. 없으면 0 */
function readViewCount(row: CareerPostingAdminItem | CareerPostingAdminDetail): number {
  const value = (row as { viewCount?: unknown }).viewCount
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

function mapAdminFields(
  row: CareerPostingAdminItem | CareerPostingAdminDetail,
): Omit<RecruitPosting, 'contentMarkdown' | 'attachments' | 'buttonLabel' | 'linkUrl'> | null {
  if (row.id == null) return null
  const status = mapStatus(row.status)
  if (!status) return null
  const publishedTime = readWireLocalTime(row, 'publishedTime')
  const recruitStartTime = readWireLocalTime(row, 'recruitStartTime')
  const recruitEndTime = readWireLocalTime(row, 'recruitEndTime')
  return {
    id: String(row.id),
    isPublic: row.isPublic ?? false,
    status,
    title: text(row.title),
    authorName: text(row.authorName),
    recruitStart: text(row.recruitStart),
    recruitEnd: text(row.recruitEnd),
    publishedAt: text(row.publishedOn),
    ...(publishedTime != null ? { publishedTime } : {}),
    ...(recruitStartTime != null ? { recruitStartTime } : {}),
    ...(recruitEndTime != null ? { recruitEndTime } : {}),
    createdAt: text(row.createdAt),
    viewCount: readViewCount(row),
    version: row.version ?? 0,
  }
}

/** 목록 item — body·첨부·CTA 없음. CTA는 상세 GET에서만 읽는다. */
export function mapCareerPostingAdminItem(row: CareerPostingAdminItem): RecruitPosting | null {
  const base = mapAdminFields(row)
  if (!base) return null
  return {
    ...base,
    contentMarkdown: '',
    attachments: [],
    buttonLabel: '',
    linkUrl: '',
  }
}

/** 상세·create/update 응답 */
export function mapCareerPostingAdminDetail(row: CareerPostingAdminDetail): RecruitPosting | null {
  const base = mapAdminFields(row)
  if (!base) return null
  const link = readCareerPostingLinkFields(row)
  return {
    ...base,
    contentMarkdown: text(row.body),
    attachments: mapAttachments(row.attachments),
    buttonLabel: link.buttonLabel,
    linkUrl: link.linkUrl,
  }
}

/**
 * 모집기간 요청 값. RESULT는 서버가 기간을 저장하지 않으므로 항상 null.
 * 그 외 상태도 빈 값은 "" 대신 null로 보낸다.
 */
function toRecruitPeriodWire(
  wireStatus: CareerPostingCreateRequestStatus | CareerPostingUpdateRequestStatus,
  input: Pick<
    RecruitPostingCreateInput,
    'recruitStart' | 'recruitEnd' | 'recruitStartTime' | 'recruitEndTime'
  >,
): {
  recruitStart: string | null
  recruitEnd: string | null
  recruitStartTime?: string | null
  recruitEndTime?: string | null
} {
  if (wireStatus === 'RESULT') {
    return {
      recruitStart: null,
      recruitEnd: null,
      recruitStartTime: null,
      recruitEndTime: null,
    }
  }
  const period = {
    recruitStart: toYmd(input.recruitStart) || null,
    recruitEnd: toYmd(input.recruitEnd) || null,
  }
  if (input.recruitStartTime !== undefined) {
    return {
      ...period,
      recruitStartTime: input.recruitStartTime,
      recruitEndTime: input.recruitEndTime ?? null,
    }
  }
  return period
}

function attachPublishedTimeWire(
  body: CareerPostingCreateRequestWire | CareerPostingUpdateRequestWire,
  publishedTime: string | undefined,
): void {
  if (publishedTime !== undefined) body.publishedTime = publishedTime
}

export function toCreateWireStatus(
  status: RecruitPostingFormStatus | 'closed',
): CareerPostingCreateRequestStatus {
  if (status === 'recruiting') return 'RECRUITING'
  // 등록 API는 CLOSED 거부 — closed가 오면 RESULT로 보내지 말고 호출 전에 막는다
  return 'RESULT'
}

export function toUpdateWireStatus(
  status: RecruitPostingFormStatus | RecruitPostingStatus,
): CareerPostingUpdateRequestStatus {
  if (status === 'recruiting') return 'RECRUITING'
  if (status === 'closed') return 'CLOSED'
  return 'RESULT'
}

export function toCareerPostingCreateRequest(
  input: RecruitPostingCreateInput,
  attachmentAssetIds: number[] = [],
): CareerPostingCreateRequestWire {
  const link = normalizeCareerPostingLinkFields({
    buttonLabel: input.buttonLabel,
    linkUrl: input.linkUrl,
  })
  const status = toCreateWireStatus(input.status)
  const body: CareerPostingCreateRequestWire = {
    title: input.title.trim(),
    body: input.contentMarkdown,
    isPublic: input.isPublic,
    status,
    publishedOn: toYmd(input.publishedAt),
    ...toRecruitPeriodWire(status, input),
    authorName: input.authorName.trim(),
    attachmentAssetIds: attachmentAssetIds.slice(0, RECRUIT_POSTING_ATTACHMENT_MAX_COUNT),
    buttonLabel: link.buttonLabel,
    linkUrl: link.linkUrl,
  }
  attachPublishedTimeWire(body, input.publishedTime)
  return body
}

export function toCareerPostingUpdateRequest(
  input: RecruitPostingUpdateInput,
  version: number,
  attachmentAssetIds: number[] = [],
): CareerPostingUpdateRequestWire {
  const link = normalizeCareerPostingLinkFields({
    buttonLabel: input.buttonLabel,
    linkUrl: input.linkUrl,
  })
  const status = toUpdateWireStatus(input.status)
  const body: CareerPostingUpdateRequestWire = {
    title: input.title.trim(),
    body: input.contentMarkdown,
    isPublic: input.isPublic,
    status,
    publishedOn: toYmd(input.publishedAt),
    ...toRecruitPeriodWire(status, input),
    authorName: input.authorName.trim(),
    version,
    attachmentAssetIds: attachmentAssetIds.slice(0, RECRUIT_POSTING_ATTACHMENT_MAX_COUNT),
    buttonLabel: link.buttonLabel,
    linkUrl: link.linkUrl,
  }
  attachPublishedTimeWire(body, input.publishedTime)
  return body
}

export function toNumericId(id: string): number {
  const numericId = Number(id)
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new Error('채용공고 id가 올바르지 않습니다.')
  }
  return numericId
}

export function toRecruitPostingListParams(
  filter: RecruitPostingListFilter | undefined,
  page = 0,
  size = ADMIN_LIST_PAGE_SIZE,
): List9Params {
  const params: List9Params = { page, size }
  if (!filter) return params

  if (filter.visibility === 'public') params.visibility = List9Visibility.PUBLIC
  if (filter.visibility === 'private') params.visibility = List9Visibility.PRIVATE

  if (filter.status === 'recruiting') params.status = List9Status.RECRUITING
  if (filter.status === 'result') params.status = List9Status.RESULT
  if (filter.status === 'closed') params.status = List9Status.CLOSED

  const title = filter.title?.trim()
  if (title) params.title = title
  const authorName = filter.authorName?.trim()
  if (authorName) params.authorName = authorName

  if (filter.recruitFrom) params.recruitFrom = filter.recruitFrom
  if (filter.recruitTo) params.recruitTo = filter.recruitTo
  if (filter.publishedFrom) params.publishedFrom = filter.publishedFrom
  if (filter.publishedTo) params.publishedTo = filter.publishedTo

  return params
}
