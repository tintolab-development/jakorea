import { useEffect, useMemo, useState } from 'react'
import { shouldUseUjatEducationRegionsRemoteApi } from '@/features/program/ujat/api/education-regions/capabilities'
import { useUjatEducationRegionsActiveList } from '@/features/program/ujat/api/education-regions/hooks'
import { UJAT_EDUCATION_REGIONS_CHANGED_EVENT } from '@/features/program/ujat/lib/education-region-store'
import {
  listUjatEducationRegionsActive,
  type UjatEducationRegionOption,
} from '@/features/program/ujat/lib/ujat-education-regions'
import { UJAT_DEFAULT_EDUCATION_REGIONS } from '@/features/program/ujat/lib/ujat-default-education-region-rows'

export function useUjatEducationRegions(): {
  regions: UjatEducationRegionOption[]
  /** Authoritative active options for editors, without display-only defaults. */
  activeRegions: UjatEducationRegionOption[]
  activeRegionsReady: boolean
  /** remote: 서버 활성 목록을 한 번이라도 받았는지(재조회 중에도 true). 로컬 모드는 항상 true. */
  activeRegionsLoaded: boolean
  /** remote: 서버 활성 목록을 받지 못한 채 조회가 실패했는지. */
  activeRegionsFailed: boolean
  labels: string[]
  sortOrderMap: Record<string, number>
} {
  const remoteEnabled = shouldUseUjatEducationRegionsRemoteApi()
  const listQuery = useUjatEducationRegionsActiveList(remoteEnabled)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (remoteEnabled) return
    const handler = () => setVersion(current => current + 1)
    window.addEventListener(UJAT_EDUCATION_REGIONS_CHANGED_EVENT, handler)
    return () => window.removeEventListener(UJAT_EDUCATION_REGIONS_CHANGED_EVENT, handler)
  }, [remoteEnabled])

  const { regions, activeRegions } = useMemo(() => {
    if (remoteEnabled && listQuery.data) {
      const active = listQuery.data
        .filter(row => row.active && row.regionKey.trim())
        .map(row => ({ key: row.regionKey, label: row.name }))
      return { regions: active, activeRegions: active }
    }
    void version
    const live = listUjatEducationRegionsActive()
    const display = live.length > 0
      ? live
      : UJAT_DEFAULT_EDUCATION_REGIONS.map(row => ({ key: row.key, label: row.label }))
    return { regions: display, activeRegions: remoteEnabled ? [] : live }
  }, [listQuery.data, remoteEnabled, version])

  const labels = useMemo(() => regions.map(row => row.label), [regions])
  const sortOrderMap = useMemo(() => {
    const map: Record<string, number> = {}
    regions.forEach((row, index) => {
      map[row.key] = index
      map[row.label] = index
    })
    return map
  }, [regions])

  return {
    regions,
    activeRegions,
    activeRegionsReady: !remoteEnabled || (listQuery.isSuccess && !listQuery.isFetching),
    activeRegionsLoaded: !remoteEnabled || listQuery.data !== undefined,
    activeRegionsFailed: remoteEnabled && listQuery.data === undefined && listQuery.isError,
    labels,
    sortOrderMap,
  }
}
