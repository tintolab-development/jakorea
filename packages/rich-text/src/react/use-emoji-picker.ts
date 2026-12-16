import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  EMOJI_PICKER_RECENT_ICON,
  EMOJI_PICKER_RECENT_LABEL,
  findEmojiCatalogItem,
  loadEmojiCatalog,
  peekEmojiCatalog,
  readRecentEmojis,
  rememberRecentEmoji,
  searchEmojiCatalog,
  type EmojiCatalog,
  type EmojiCatalogItem,
  type EmojiPickerCategoryKey,
} from '../core/emoji-catalog'

export type EmojiPickerSectionKey = 'recent' | EmojiPickerCategoryKey

export type EmojiPickerSectionView = {
  key: EmojiPickerSectionKey
  label: string
  icon: string
  items: readonly EmojiCatalogItem[]
}

export type EmojiPickerStatus = 'loading' | 'ready' | 'error'

/**
 * 에디터 이모지 선택창 상태 — Mac·iPhone 선택창처럼 「최근 사용 + 분류별 전체 목록」을 한 스크롤로 보이고,
 * 분류 탭을 누르면 해당 분류로 이동한다. 화면(마크업·스타일)은 앱마다 그린다.
 *
 * 최근 사용은 선택창을 열 때(마운트) 한 번 읽는다. 고르는 동안 목록이 밀리지 않게, 고른 것은 다음에 열 때 보인다.
 */
export function useEmojiPicker() {
  const [catalog, setCatalog] = useState<EmojiCatalog | null>(() => peekEmojiCatalog())
  const [status, setStatus] = useState<EmojiPickerStatus>(() =>
    peekEmojiCatalog() ? 'ready' : 'loading'
  )
  const [query, setQuery] = useState('')
  const [recentUnicodes] = useState<string[]>(() => readRecentEmojis())
  const [activeKey, setActiveKey] = useState<EmojiPickerSectionKey | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const sectionElements = useRef(new Map<EmojiPickerSectionKey, HTMLElement>())
  const sectionRefCallbacks = useRef(
    new Map<EmojiPickerSectionKey, (element: HTMLElement | null) => void>()
  )

  const reload = useCallback(() => {
    setStatus('loading')
    loadEmojiCatalog()
      .then(loaded => {
        setCatalog(loaded)
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    if (catalog) return
    let cancelled = false
    loadEmojiCatalog()
      .then(loaded => {
        if (cancelled) return
        setCatalog(loaded)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [catalog])

  const sections = useMemo<EmojiPickerSectionView[]>(() => {
    if (!catalog) return []
    const views: EmojiPickerSectionView[] = []
    const recentItems = recentUnicodes
      .map(unicode => findEmojiCatalogItem(catalog, unicode))
      .filter((item): item is EmojiCatalogItem => item != null)
    if (recentItems.length > 0) {
      views.push({
        key: 'recent',
        label: EMOJI_PICKER_RECENT_LABEL,
        icon: EMOJI_PICKER_RECENT_ICON,
        items: recentItems,
      })
    }
    for (const section of catalog.sections) {
      views.push({
        key: section.category.key,
        label: section.category.label,
        icon: section.category.icon,
        items: section.items,
      })
    }
    return views
  }, [catalog, recentUnicodes])

  const searching = query.trim().length > 0
  const results = useMemo(
    () => (catalog && searching ? searchEmojiCatalog(catalog, query) : []),
    [catalog, query, searching]
  )

  const currentKey = activeKey ?? sections[0]?.key ?? null

  /** 분류 머리글 요소 등록 — 탭 이동·현재 분류 표시에 쓴다 */
  const registerSection = useCallback((key: EmojiPickerSectionKey) => {
    let callback = sectionRefCallbacks.current.get(key)
    if (!callback) {
      callback = (element: HTMLElement | null) => {
        if (element) sectionElements.current.set(key, element)
        else sectionElements.current.delete(key)
      }
      sectionRefCallbacks.current.set(key, callback)
    }
    return callback
  }, [])

  const scrollToSection = useCallback((key: EmojiPickerSectionKey) => {
    const container = scrollRef.current
    const element = sectionElements.current.get(key)
    setActiveKey(key)
    if (!container || !element) return
    container.scrollTop =
      element.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop
  }, [])

  const handleScroll = useCallback(() => {
    const container = scrollRef.current
    if (!container) return
    const containerTop = container.getBoundingClientRect().top
    let current: EmojiPickerSectionKey | null = null
    for (const section of sections) {
      const element = sectionElements.current.get(section.key)
      if (!element) continue
      if (element.getBoundingClientRect().top - containerTop <= 8) current = section.key
      else break
    }
    setActiveKey(current ?? sections[0]?.key ?? null)
  }, [sections])

  /** 스크롤 영역 요소 등록 (ref 콜백) */
  const setScrollContainer = useCallback((element: HTMLDivElement | null) => {
    scrollRef.current = element
  }, [])

  /** 고른 이모지를 최근 사용에 기록한다(다음에 열 때 보임) */
  const remember = useCallback((item: EmojiCatalogItem) => {
    rememberRecentEmoji(item.unicode)
  }, [])

  const changeQuery = useCallback((value: string) => {
    setQuery(value)
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [])

  return {
    status,
    reload,
    query,
    setQuery: changeQuery,
    searching,
    results,
    sections,
    currentKey,
    setScrollContainer,
    registerSection,
    scrollToSection,
    handleScroll,
    remember,
  }
}

export const EMOJI_PICKER_COPY = {
  searchPlaceholder: '이모지 검색',
  loading: '이모지를 불러오는 중입니다.',
  error: '이모지를 불러오지 못했습니다.',
  retry: '다시 시도',
  noResult: '검색 결과가 없습니다.',
  searchResultLabel: '검색 결과',
} as const
