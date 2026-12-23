import { unwrapApiBody } from '@/features/data-management/api/unwrap-api-body'
import {
  BULK_DELETE_CHUNK_SIZE,
  assertBulkDeleteSucceeded,
  parseBulkPositiveIntegerId,
} from '@/features/data-management/api/bulk-delete'
import { getJAKoreaCMSBackendAPIPostsSubset } from '@/shared/api/generated/posts/posts-api'
import type {
  BulkActionResponse,
  CategoryRequest,
  Inquiries1Params,
  InquiryAnswerRequest,
  InquiryAnswerResponse,
  InquiryCategoriesParams,
  InquiryResponse,
  PageResponse,
  PageResponseMapStringObject,
} from '@/shared/api/generated/posts/schemas'
import {
  patchCategoryBatchChanges,
  type CategoryBatchSaveResponse,
} from '@/features/posts/api/shared/category-bulk-api'
import type { CategoryManagementDraftChanges } from '@/features/posts/model/category-management-draft'

const postsApi = getJAKoreaCMSBackendAPIPostsSubset()

function pathId(id: string): number {
  const parsed = Number(id)
  return Number.isFinite(parsed) ? parsed : (id as unknown as number)
}

export async function fetchInquiriesRemote(params: Inquiries1Params): Promise<PageResponse> {
  return unwrapApiBody(await postsApi.inquiries1(params))
}

export async function fetchInquiryRemote(id: string): Promise<InquiryResponse> {
  return unwrapApiBody(await postsApi.inquiry1(pathId(id)))
}

export async function fetchInquiryAnswersRemote(
  inquiryId: string
): Promise<InquiryAnswerResponse[]> {
  return unwrapApiBody(await postsApi.answers(pathId(inquiryId)))
}

export async function createInquiryAnswerRemote(
  inquiryId: string,
  body: InquiryAnswerRequest
): Promise<unknown> {
  return unwrapApiBody(await postsApi.answer(pathId(inquiryId), body))
}

export async function deleteInquiryRemote(id: string): Promise<void> {
  await postsApi.deleteInquiry(pathId(id))
}

export const INQUIRY_BULK_DELETE_LIMIT_MESSAGE = `한 번에 ${BULK_DELETE_CHUNK_SIZE}건까지 삭제할 수 있습니다.`

/**
 * POST /api/admin/inquiries/bulk-delete 는 요청당 최대 100건이고 한 요청 안에서만 전체 롤백된다.
 * 그래서 100건씩 나누거나 개별 DELETE 로 돌리지 않고, 100건 이하를 한 요청으로만 보낸다.
 */
export async function bulkDeleteInquiriesRemote(ids: string[]): Promise<void> {
  const numericIds = [...new Set(ids.map(id => id.trim()).filter(Boolean))].map(id => {
    const parsed = parseBulkPositiveIntegerId(id)
    if (parsed == null) throw new Error('삭제할 수 없는 문의가 포함되어 있습니다.')
    return parsed
  })
  if (numericIds.length === 0) return
  if (numericIds.length > BULK_DELETE_CHUNK_SIZE) {
    throw new Error(INQUIRY_BULK_DELETE_LIMIT_MESSAGE)
  }
  const result = unwrapApiBody<BulkActionResponse>(await postsApi.bulkDelete2({ ids: numericIds }))
  assertBulkDeleteSucceeded(result, '문의 일괄 삭제에 실패했습니다.')
}

function categoryPathId(id: string): string {
  return id
}

export async function fetchInquiryCategoriesRemote(
  params?: InquiryCategoriesParams
): Promise<PageResponseMapStringObject> {
  return unwrapApiBody(await postsApi.inquiryCategories(params))
}

export async function createInquiryCategoryRemote(body: CategoryRequest): Promise<unknown> {
  return unwrapApiBody(await postsApi.createInquiryCategory(body))
}

export async function updateInquiryCategoryRemote(
  categoryId: string,
  body: CategoryRequest
): Promise<void> {
  await postsApi.updateInquiryCategory(categoryPathId(categoryId), body)
}

export async function deleteInquiryCategoryRemote(categoryId: string): Promise<void> {
  await postsApi.deleteInquiryCategory(categoryPathId(categoryId))
}

export async function bulkChangeInquiryCategoriesRemote(
  changes: CategoryManagementDraftChanges
): Promise<CategoryBatchSaveResponse> {
  return patchCategoryBatchChanges('/api/admin/inquiry-categories/bulk-changes', changes)
}
