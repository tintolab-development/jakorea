export type ImpactStoryCategoryKey =
  | 'story'
  | 'press'
  | 'report'
  | 'video'
  | 'newsletter'

/**
 * 목록 탭·주소 `category` 값.
 * - `'all'`
 * - 서버 카테고리 ID 문자열(예: `'12'`) — 원격 API일 때 탭은 서버 카테고리 목록으로 만든다.
 * - 고정 이름 키(`'story'` 등) — 로컬 대체 데이터 탭, 예전 주소 호환
 */
export type ImpactStoryListCategory = 'all' | ImpactStoryCategoryKey | `${number}`

export type ImpactStoryListItem = {
  id: string
  category: ImpactStoryCategoryKey
  categoryLabel: string
  title: string
  summary: string
  /** 표시용 — 예: 2026년 8월 15일 */
  publishedAtLabel: string
  /** 정렬용 ISO */
  publishedAt: string
  isFeatured: boolean
  /** 썸네일 플레이스홀더 배경색 */
  placeholderColor: string
  /** 목록 카드 썸네일(461×256). 없으면 placeholderColor만 표시 */
  imageUrl?: string
  /** 피처드 캐러셀 전용 크롭(630×355). 없으면 imageUrl 사용 */
  featuredImageUrl?: string
}

/** 본문 블록 — 이미지는 플레이스홀더만 (실제 에셋 없음) */
export type ImpactStoryContentBlock =
  | { type: 'paragraph'; text: string }
  | {
      type: 'image'
      /** CSS aspect-ratio 값 — 예: '16 / 9' */
      aspectRatio?: string
      /** 고정 높이(px). 지정 시 aspect-ratio보다 우선 */
      heightPx?: number
    }

export type ImpactStoryBodyFormat = 'html' | 'markdown'

export type ImpactStoryDetail = ImpactStoryListItem & {
  /** 상세 메타용 — 예: 2026년 8월 15일 오전 12:00 */
  publishedAtDetailLabel: string
  viewCount: number
  blocks: ImpactStoryContentBlock[]
  /** 공개 API `body`. 있으면 RichTextViewer로 렌더 */
  body?: string
  bodyFormat?: ImpactStoryBodyFormat
  attachments: Array<{
    id: string
    name: string
    fileUrl?: string
  }>
}

export type ImpactStoryDetailStatus = 'loading' | 'ready' | 'not-found' | 'error'

export type ImpactStoriesListParams = {
  category: ImpactStoryListCategory
  q: string
  page: number
}
