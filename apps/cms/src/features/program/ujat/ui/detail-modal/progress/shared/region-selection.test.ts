import { describe, expect, it } from 'vitest'
import {
  resolveNextUjatProgressRegionKey,
  resolveUjatProgressRegionSelection,
} from './region-selection'

const DISPLAY_DEFAULTS = [
  { key: 'seoul', label: '서울' },
  { key: 'gyeonggi_south', label: '경기(남부)' },
]
const SERVER_ACTIVE = [
  { key: 'CUSTOM_1795588846939', label: '권역 A' },
  { key: 'CUSTOM_1795588851101', label: '권역 B' },
]

function remote(overrides: Partial<Parameters<typeof resolveUjatProgressRegionSelection>[0]>) {
  return resolveUjatProgressRegionSelection({
    remoteEnabled: true,
    regions: DISPLAY_DEFAULTS,
    activeRegions: [],
    activeRegionsLoaded: false,
    activeRegionsFailed: false,
    activeRegion: '',
    ...overrides,
  })
}

describe('resolveUjatProgressRegionSelection — remote', () => {
  it('서버 목록 준비 전에는 표시용 기본 권역을 선택지로 쓰지 않고 요청 key를 비운다', () => {
    const state = remote({ activeRegion: 'seoul' })
    expect(state.options).toEqual([])
    expect(state.requestRegionKey).toBe('')
    expect(state.regionsLoading).toBe(true)
    expect(state.regionsFailed).toBe(false)
  })

  it('서버 활성 목록에 있는 선택만 요청 key로 넘긴다', () => {
    const state = remote({
      regions: SERVER_ACTIVE,
      activeRegions: SERVER_ACTIVE,
      activeRegionsLoaded: true,
      activeRegion: 'CUSTOM_1795588851101',
    })
    expect(state.options).toBe(SERVER_ACTIVE)
    expect(state.requestRegionKey).toBe('CUSTOM_1795588851101')
    expect(state.regionsLoading).toBe(false)
  })

  it('삭제·비활성·과거 기본 key가 남아 있으면 동기화 전까지 요청하지 않는다', () => {
    const state = remote({
      regions: SERVER_ACTIVE,
      activeRegions: SERVER_ACTIVE,
      activeRegionsLoaded: true,
      activeRegion: 'seoul',
    })
    expect(state.requestRegionKey).toBe('')
    expect(state.regionsLoading).toBe(true)
  })

  it('활성 권역 0건이면 요청하지 않고 로딩에도 머무르지 않는다', () => {
    const state = remote({ activeRegionsLoaded: true, activeRegion: 'seoul' })
    expect(state.options).toEqual([])
    expect(state.requestRegionKey).toBe('')
    expect(state.regionsLoading).toBe(false)
    expect(state.regionsFailed).toBe(false)
  })

  it('목록 조회 실패면 기본 권역으로 요청하지 않고 실패 상태를 알린다', () => {
    const state = remote({ activeRegionsFailed: true, activeRegion: 'seoul' })
    expect(state.requestRegionKey).toBe('')
    expect(state.regionsLoading).toBe(false)
    expect(state.regionsFailed).toBe(true)
  })

  it('기본 권역 코드가 실제 서버 활성 목록에 있으면 그대로 조회한다', () => {
    const serverSeoul = [{ key: 'SEOUL', label: '서울' }]
    const state = remote({
      activeRegions: serverSeoul,
      activeRegionsLoaded: true,
      activeRegion: 'SEOUL',
    })
    expect(state.requestRegionKey).toBe('SEOUL')
  })
})

describe('resolveUjatProgressRegionSelection — local', () => {
  it('원격이 꺼져 있으면 기존 표시 목록을 그대로 쓴다', () => {
    const state = resolveUjatProgressRegionSelection({
      remoteEnabled: false,
      regions: DISPLAY_DEFAULTS,
      activeRegions: [],
      activeRegionsLoaded: true,
      activeRegionsFailed: false,
      activeRegion: 'seoul',
    })
    expect(state.options).toBe(DISPLAY_DEFAULTS)
    expect(state.requestRegionKey).toBe('seoul')
    expect(state.regionsLoading).toBe(false)
  })
})

describe('resolveNextUjatProgressRegionKey', () => {
  it('유효한 선택은 유지한다', () => {
    expect(resolveNextUjatProgressRegionKey(SERVER_ACTIVE, 'CUSTOM_1795588851101')).toBeNull()
  })

  it('무효한 선택은 서버 정렬 첫 권역으로 옮긴다', () => {
    expect(resolveNextUjatProgressRegionKey(SERVER_ACTIVE, 'seoul')).toBe('CUSTOM_1795588846939')
    expect(resolveNextUjatProgressRegionKey(SERVER_ACTIVE, '')).toBe('CUSTOM_1795588846939')
  })

  it('선택지가 없으면 바꾸지 않는다', () => {
    expect(resolveNextUjatProgressRegionKey([], 'seoul')).toBeNull()
  })
})
