/**
 * 에디터 이모지 선택창용 전체 이모지 목록 — Mac·iPhone 이모지 선택창과 같은 분류·순서.
 *
 * - 데이터: emojibase-data 한국어 compact(Tiptap 이모지 확장이 쓰는 것과 같은 판). 선택창을 처음 열 때만 불러온다.
 * - 모양: 이미지를 쓰지 않고 기기 기본 이모지 글꼴로 그린다(Mac·iPhone은 Apple 이모지).
 * - 검색: 한국어 이름·키워드와 영어 이름·키워드를 모두 찾는다.
 * - 삽입: Tiptap 이모지 `name`이 있으면 이모지 노드로, 없으면 문자 그대로 넣는다.
 */
import { emojis } from '@tiptap/extension-emoji'

export type EmojiPickerCategoryKey =
  | 'people'
  | 'nature'
  | 'food'
  | 'activity'
  | 'travel'
  | 'objects'
  | 'symbols'
  | 'flags'

export type EmojiPickerCategory = {
  key: EmojiPickerCategoryKey
  label: string
  /** 분류 탭에 보이는 대표 이모지 */
  icon: string
}

/** Mac·iPhone 이모지 선택창 분류 순서 */
export const EMOJI_PICKER_CATEGORIES: readonly EmojiPickerCategory[] = [
  { key: 'people', label: '스마일리 및 사람', icon: '😀' },
  { key: 'nature', label: '동물 및 자연', icon: '🐻' },
  { key: 'food', label: '음식 및 음료', icon: '🍔' },
  { key: 'activity', label: '활동', icon: '⚽' },
  { key: 'travel', label: '여행 및 장소', icon: '🚗' },
  { key: 'objects', label: '사물', icon: '💡' },
  { key: 'symbols', label: '기호', icon: '🔣' },
  { key: 'flags', label: '깃발', icon: '🏳️' },
] as const

export const EMOJI_PICKER_RECENT_LABEL = '최근 사용'
export const EMOJI_PICKER_RECENT_ICON = '🕘'

/** emojibase group 번호 → 선택창 분류. 2(구성 요소: 피부색·머리 모양 조각)는 단독으로 쓰지 않아 뺀다. */
const GROUP_TO_CATEGORY: Record<number, EmojiPickerCategoryKey> = {
  0: 'people',
  1: 'people',
  3: 'nature',
  4: 'food',
  5: 'travel',
  6: 'activity',
  7: 'objects',
  8: 'symbols',
  9: 'flags',
}

export type EmojiCatalogItem = {
  /** 이모지 문자 */
  unicode: string
  /** Tiptap 이모지 노드 이름. 없으면 문자 그대로 넣는다. */
  name?: string
  /** 한국어 이름 (마우스를 올렸을 때 보임) */
  label: string
  category: EmojiPickerCategoryKey
  /** 검색용 — 소문자·공백 제거 */
  searchKeys: readonly string[]
}

export type EmojiCatalogSection = {
  category: EmojiPickerCategory
  items: readonly EmojiCatalogItem[]
}

export type EmojiCatalog = {
  sections: readonly EmojiCatalogSection[]
  byUnicode: ReadonlyMap<string, EmojiCatalogItem>
}

type EmojibaseCompactEmoji = {
  unicode: string
  label: string
  group?: number
  order?: number
  tags?: string[]
}

const stripVariationSelector = (value: string) => value.replace(/️/g, '')

export function normalizeEmojiSearchText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '')
}

function buildTiptapIndex() {
  const byUnicode = new Map<string, (typeof emojis)[number]>()
  for (const emoji of emojis) {
    if (!emoji.emoji) continue
    const key = stripVariationSelector(emoji.emoji)
    if (!byUnicode.has(key)) byUnicode.set(key, emoji)
  }
  return byUnicode
}

export function buildEmojiCatalog(data: readonly EmojibaseCompactEmoji[]): EmojiCatalog {
  const tiptapByUnicode = buildTiptapIndex()
  const buckets = new Map<EmojiPickerCategoryKey, { order: number; item: EmojiCatalogItem }[]>()
  const byUnicode = new Map<string, EmojiCatalogItem>()

  for (const entry of data) {
    if (entry.group == null) continue
    const category = GROUP_TO_CATEGORY[entry.group]
    if (!category) continue
    const tiptap = tiptapByUnicode.get(stripVariationSelector(entry.unicode))
    const keys = new Set<string>()
    const add = (value: string | undefined) => {
      if (!value) return
      const normalized = normalizeEmojiSearchText(value)
      if (normalized) keys.add(normalized)
    }
    add(entry.label)
    entry.tags?.forEach(add)
    add(tiptap?.name)
    tiptap?.shortcodes?.forEach(add)
    tiptap?.tags?.forEach(add)

    const item: EmojiCatalogItem = {
      unicode: entry.unicode,
      name: tiptap?.name,
      label: entry.label,
      category,
      searchKeys: [...keys],
    }
    const bucket = buckets.get(category) ?? []
    bucket.push({ order: entry.order ?? Number.MAX_SAFE_INTEGER, item })
    buckets.set(category, bucket)
    byUnicode.set(stripVariationSelector(entry.unicode), item)
  }

  const sections = EMOJI_PICKER_CATEGORIES.map(category => ({
    category,
    items: (buckets.get(category.key) ?? [])
      .sort((a, b) => a.order - b.order)
      .map(entry => entry.item),
  })).filter(section => section.items.length > 0)

  return { sections, byUnicode }
}

let catalogPromise: Promise<EmojiCatalog> | null = null
let loadedCatalog: EmojiCatalog | null = null

/** 이미 불러온 목록 (없으면 null) — 선택창을 다시 열 때 로딩 없이 바로 보이게 한다. */
export function peekEmojiCatalog(): EmojiCatalog | null {
  return loadedCatalog
}

/** 한국어 이모지 데이터를 처음 한 번만 불러온다(약 600KB, 선택창을 열 때). */
export function loadEmojiCatalog(): Promise<EmojiCatalog> {
  if (!catalogPromise) {
    catalogPromise = import('emojibase-data/ko/compact.json')
      .then(module => {
        const catalog = buildEmojiCatalog(module.default as EmojibaseCompactEmoji[])
        loadedCatalog = catalog
        return catalog
      })
      .catch(error => {
        catalogPromise = null
        throw error
      })
  }
  return catalogPromise
}

export function findEmojiCatalogItem(
  catalog: EmojiCatalog,
  unicode: string
): EmojiCatalogItem | undefined {
  return catalog.byUnicode.get(stripVariationSelector(unicode))
}

/**
 * 한국어·영어 검색. 이름·키워드가 검색어와 같으면 먼저, 검색어로 시작하면 그다음, 포함하면 그다음 순서.
 * 공백은 무시한다(「웃는 얼굴」 = 「웃는얼굴」).
 */
export function searchEmojiCatalog(
  catalog: EmojiCatalog,
  query: string,
  limit = 240
): EmojiCatalogItem[] {
  const normalized = normalizeEmojiSearchText(query)
  if (!normalized) return []
  const exact: EmojiCatalogItem[] = []
  const prefix: EmojiCatalogItem[] = []
  const partial: EmojiCatalogItem[] = []
  for (const section of catalog.sections) {
    for (const item of section.items) {
      if (item.searchKeys.some(key => key === normalized)) exact.push(item)
      else if (item.searchKeys.some(key => key.startsWith(normalized))) prefix.push(item)
      else if (item.searchKeys.some(key => key.includes(normalized))) partial.push(item)
    }
  }
  return [...exact, ...prefix, ...partial].slice(0, limit)
}

const RECENT_STORAGE_KEY = 'jakorea.richText.recentEmojis'
export const EMOJI_PICKER_RECENT_LIMIT = 32

/** 최근 사용 이모지 문자 목록 (최근 것이 앞). 브라우저 저장소에 둔다. */
export function readRecentEmojis(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed
          .filter((value): value is string => typeof value === 'string')
          .slice(0, EMOJI_PICKER_RECENT_LIMIT)
      : []
  } catch {
    return []
  }
}

export function rememberRecentEmoji(unicode: string): string[] {
  const next = [unicode, ...readRecentEmojis().filter(value => value !== unicode)].slice(
    0,
    EMOJI_PICKER_RECENT_LIMIT
  )
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // 저장소를 쓸 수 없으면 이번 화면에서만 기억한다.
  }
  return next
}
