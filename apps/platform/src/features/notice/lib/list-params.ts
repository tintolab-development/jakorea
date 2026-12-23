import type { NoticesListParams } from '../model/types'
import { DEFAULT_NOTICES_LIST_PARAMS, NOTICES_PATH } from './constants'
import { parseNoticeRoute } from './routes'

export const NOTICES_LIST_RETURN_STATE_KEY = 'noticesListReturnPath'

function parsePositiveInt(value: string | null, fallback: number) {
  if (!value) {
    return fallback
  }

  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export function readNoticesListParams(search = window.location.search): NoticesListParams {
  const params = new URLSearchParams(search)

  return {
    q: params.get('q') ?? DEFAULT_NOTICES_LIST_PARAMS.q,
    page: parsePositiveInt(params.get('page'), DEFAULT_NOTICES_LIST_PARAMS.page),
  }
}

export function buildNoticesListPath(params: NoticesListParams) {
  const searchParams = new URLSearchParams()

  if (params.q) {
    searchParams.set('q', params.q)
  }
  if (params.page !== DEFAULT_NOTICES_LIST_PARAMS.page) {
    searchParams.set('page', String(params.page))
  }

  const query = searchParams.toString()
  return query ? `${NOTICES_PATH}?${query}` : NOTICES_PATH
}

export function getNoticesListReturnPath() {
  return `${window.location.pathname}${window.location.search}`
}

export function isNoticesListReturnPath(path: string) {
  try {
    const url = new URL(path, window.location.origin)
    if (url.origin !== window.location.origin) return false
    return parseNoticeRoute(url.pathname)?.name === 'list'
  } catch {
    return false
  }
}

function readReturnPathFromState(state: unknown) {
  if (!state || typeof state !== 'object') return ''
  if (!(NOTICES_LIST_RETURN_STATE_KEY in state)) return ''
  const value = (state as Record<string, unknown>)[NOTICES_LIST_RETURN_STATE_KEY]
  return typeof value === 'string' ? value : ''
}

/**
 * 목록에서 상세로 넘어올 때 `state`로 넘긴 목록 주소를 읽는다. 홈·알림 등 목록 밖에서 들어오면 null.
 * 상세 이전글·다음글의 검색 범위와 [목록으로] 이동에 함께 쓴다.
 */
export function readNoticesListReturnPathFromState(state?: unknown): string | null {
  const fromState = readReturnPathFromState(state)
  return isNoticesListReturnPath(fromState) ? fromState : null
}

/** 목록 주소에서 목록 파라미터를 읽는다. 목록 주소가 아니면 null. */
export function readNoticesListParamsFromPath(path: string | null | undefined): NoticesListParams | null {
  if (!path || !isNoticesListReturnPath(path)) return null
  return readNoticesListParams(new URL(path, window.location.origin).search)
}

export function canNavigateBackInApp() {
  const idx = window.history.state?.idx
  return typeof idx === 'number' && idx > 0
}
