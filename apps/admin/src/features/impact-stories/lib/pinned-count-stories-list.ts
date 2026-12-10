import { toStoryListParams } from '../api/mappers'
import type { List6Params } from '@/shared/api/generated/impact-story/schemas/list6Params'

export class PinnedCountStoriesListError extends Error {
  override name = 'PinnedCountStoriesListError'
}

function assertRecord(value: unknown, label: string): Record<string, unknown> {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    throw new PinnedCountStoriesListError(`${label}은(는) 객체여야 합니다.`)
  }
  return value as Record<string, unknown>
}

function readPinnedStoryId(value: unknown, index: number): string {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new PinnedCountStoriesListError(`items[${index}].id는 양의 정수여야 합니다.`)
  }
  return String(value)
}

function readPinnedFlag(value: unknown, index: number): boolean {
  if (typeof value !== 'boolean') {
    throw new PinnedCountStoriesListError(`items[${index}].pinned은(는) boolean이어야 합니다.`)
  }
  return value
}

export function countPinnedFromStoriesListResponse(response: unknown, excludeId?: string): number {
  const body = assertRecord(response, 'list response')
  if (!('items' in body)) {
    throw new PinnedCountStoriesListError('items 필드가 없습니다.')
  }
  const { items } = body
  if (items === null) {
    throw new PinnedCountStoriesListError('items는 null일 수 없습니다.')
  }
  if (!Array.isArray(items)) {
    throw new PinnedCountStoriesListError('items는 배열이어야 합니다.')
  }

  const pinnedIds = new Set<string>()
  for (let index = 0; index < items.length; index += 1) {
    const row = assertRecord(items[index], `items[${index}]`)
    const id = readPinnedStoryId(row.id, index)
    const isPinned = readPinnedFlag(row.pinned, index)
    if (!isPinned || id === excludeId) continue
    pinnedIds.add(id)
  }
  return pinnedIds.size
}

export function pinnedCountListParams(): List6Params {
  return toStoryListParams({ page: 0 })
}
