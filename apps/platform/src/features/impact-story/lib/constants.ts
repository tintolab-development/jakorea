import type { ImpactStoryListCategory, ImpactStoriesListParams } from '../model/types'
import type { PFTabItem } from '@/shared/ui'
import { IMPACT_STORY_CATEGORY_LABEL, isNumericImpactCategoryKey } from './category'

export {
  IMPACT_STORY_CATEGORY_LABEL,
  IMPACT_STORY_PLACEHOLDER_COLORS,
  categoryIdFromKey,
  categoryKeyFromName,
  isNumericImpactCategoryKey,
  parsePublicStoryId,
} from './category'

export const IMPACT_STORIES_PATH = '/impact'

/** `from`: 상세 [목록으로]가 돌아갈 목록 주소(탭·검색어·페이지 포함). 목록에서 들어올 때만 붙인다. */
export const impactStoryDetailPath = (id: string, from?: string | null) => {
  const path = `${IMPACT_STORIES_PATH}/${id}`
  return from ? `${path}?${new URLSearchParams({ from }).toString()}` : path
}

export { IMPACT_STORY_PIN_MAX } from './pin-max'

export const IMPACT_STORIES_PAGE_SIZE = 9

/**
 * GET /api/public/impact-story/stories?page=0&size=20
 * 고정글(최대 9)과 인접글·홈 서브카드용 미리보기. 그리드(size=9)와 섞지 않는다.
 */
export const IMPACT_STORIES_PREVIEW_SIZE = 20

export const DEFAULT_IMPACT_STORIES_LIST_PARAMS = {
  category: 'all',
  q: '',
  page: 1,
} as const satisfies ImpactStoriesListParams

/** 로컬 대체 데이터용 고정 탭. 원격 API일 때는 `buildRemoteImpactStoryCategoryTabItems`를 쓴다. */
export const IMPACT_STORY_CATEGORY_TAB_ITEMS: readonly PFTabItem[] = [
  { key: 'all', label: '전체' },
  { key: 'story', label: IMPACT_STORY_CATEGORY_LABEL.story },
  { key: 'press', label: IMPACT_STORY_CATEGORY_LABEL.press },
  { key: 'report', label: IMPACT_STORY_CATEGORY_LABEL.report },
  { key: 'video', label: IMPACT_STORY_CATEGORY_LABEL.video },
  { key: 'newsletter', label: IMPACT_STORY_CATEGORY_LABEL.newsletter },
]

const CATEGORY_KEYS = new Set<ImpactStoryListCategory>([
  'all',
  'story',
  'press',
  'report',
  'video',
  'newsletter',
])

export function isImpactStoryListCategory(value: string): value is ImpactStoryListCategory {
  return CATEGORY_KEYS.has(value as ImpactStoryListCategory) || isNumericImpactCategoryKey(value)
}

export function getImpactStoryCategoryTabItems(): PFTabItem[] {
  return IMPACT_STORY_CATEGORY_TAB_ITEMS.map(item => ({ ...item }))
}

/** 원격 탭 — 전체 + Admin에 등록된 카테고리(서버 응답 순서). 키는 카테고리 ID 문자열. */
export function buildRemoteImpactStoryCategoryTabItems(
  categories: readonly { id: number; name: string }[]
): PFTabItem[] {
  return [
    { key: 'all', label: '전체' },
    ...categories.map(category => ({ key: String(category.id), label: category.name })),
  ]
}
