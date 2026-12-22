import type { UjatEducationRegionOption } from '@/features/program/ujat/lib/ujat-education-regions'

export type UjatProgressRegionSelectionState = {
  /** 탭에 보여 줄 선택 가능 권역 */
  options: UjatEducationRegionOption[]
  /** 지역 범위 API에 넘길 key. 서버 활성 목록에 있는 현재 선택일 때만 값이 있다. */
  requestRegionKey: string
  /** 권역 목록 준비 전, 또는 선택 동기화 전 */
  regionsLoading: boolean
  /** 권역 목록 조회 실패 */
  regionsFailed: boolean
}

/**
 * 진행 현황(지역별 배정·출결·과제) 권역 선택 판정.
 * remote 경로는 화면 표시용 기본 8지역(`regions`)이 아니라 서버 활성 목록만 선택·요청에 쓴다.
 * 목록 준비 전·실패·0건·선택 불일치에서는 `requestRegionKey`를 비워 지역 API 호출을 막는다.
 */
export function resolveUjatProgressRegionSelection(input: {
  remoteEnabled: boolean
  regions: UjatEducationRegionOption[]
  activeRegions: UjatEducationRegionOption[]
  activeRegionsLoaded: boolean
  activeRegionsFailed: boolean
  activeRegion: string
}): UjatProgressRegionSelectionState {
  const options = input.remoteEnabled ? input.activeRegions : input.regions
  const loaded = !input.remoteEnabled || input.activeRegionsLoaded
  const selectionValid = loaded && options.some(region => region.key === input.activeRegion)
  const regionsFailed = input.remoteEnabled && input.activeRegionsFailed
  return {
    options,
    requestRegionKey: selectionValid ? input.activeRegion : '',
    regionsLoading:
      input.remoteEnabled && !regionsFailed && (!loaded || (options.length > 0 && !selectionValid)),
    regionsFailed,
  }
}

/** 현재 선택이 유효하지 않을 때 동기화할 다음 key. 유지하면 null. */
export function resolveNextUjatProgressRegionKey(
  options: UjatEducationRegionOption[],
  activeRegion: string
): string | null {
  if (options.length === 0) return null
  if (options.some(region => region.key === activeRegion)) return null
  const next = options[0]?.key?.trim()
  return next && next !== activeRegion ? next : null
}
