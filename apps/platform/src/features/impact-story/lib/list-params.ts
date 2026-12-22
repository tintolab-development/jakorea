import type { ImpactStoriesListParams } from '../model/types'
import {
  DEFAULT_IMPACT_STORIES_LIST_PARAMS,
  IMPACT_STORIES_PATH,
  isImpactStoryListCategory,
} from './constants'
import { parseImpactStoryRoute } from './routes'

function parsePositiveInt(value: string | null, fallback: number) {
  if (!value) {
    return fallback
  }

  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export function readImpactStoriesListParams(
  search = window.location.search
): ImpactStoriesListParams {
  const params = new URLSearchParams(search)
  const categoryRaw = params.get('category') ?? DEFAULT_IMPACT_STORIES_LIST_PARAMS.category

  return {
    category: isImpactStoryListCategory(categoryRaw)
      ? categoryRaw
      : DEFAULT_IMPACT_STORIES_LIST_PARAMS.category,
    q: params.get('q') ?? DEFAULT_IMPACT_STORIES_LIST_PARAMS.q,
    page: parsePositiveInt(params.get('page'), DEFAULT_IMPACT_STORIES_LIST_PARAMS.page),
  }
}

export function buildImpactStoriesListPath(params: ImpactStoriesListParams) {
  const searchParams = new URLSearchParams()

  if (params.category !== DEFAULT_IMPACT_STORIES_LIST_PARAMS.category) {
    searchParams.set('category', params.category)
  }
  if (params.q) {
    searchParams.set('q', params.q)
  }
  if (params.page !== DEFAULT_IMPACT_STORIES_LIST_PARAMS.page) {
    searchParams.set('page', String(params.page))
  }

  const query = searchParams.toString()
  return query ? `${IMPACT_STORIES_PATH}?${query}` : IMPACT_STORIES_PATH
}

export function getImpactStoriesListReturnPath() {
  return `${window.location.pathname}${window.location.search}`
}

export function isImpactStoriesListReturnPath(path: string) {
  if (!path.startsWith('/')) return false
  try {
    const url = new URL(path, window.location.origin)
    if (url.origin !== window.location.origin) return false
    return parseImpactStoryRoute(url.pathname)?.name === 'list'
  } catch {
    return false
  }
}

/** 상세 주소의 `?from=`(목록 주소)을 읽는다. 임팩트 스토리 목록 주소가 아니면 버린다. */
export function readImpactStoriesListReturnPath(search = window.location.search): string | null {
  const from = new URLSearchParams(search).get('from')
  return from && isImpactStoriesListReturnPath(from) ? from : null
}

/**
 * 목록 주소(`from`)에서 목록 파라미터를 읽는다. 상세 이전글·다음글을 같은 목록 범위에서 찾을 때 쓴다.
 * 임팩트 스토리 목록 주소가 아니면 null(목록 밖에서 들어옴).
 */
export function readImpactStoriesListParamsFromPath(
  path: string | null | undefined
): ImpactStoriesListParams | null {
  if (!path || !isImpactStoriesListReturnPath(path)) return null
  return readImpactStoriesListParams(new URL(path, window.location.origin).search)
}
