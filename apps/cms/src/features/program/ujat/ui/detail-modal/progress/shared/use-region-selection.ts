import { useEffect, useState } from 'react'
import { shouldUseUjatEducationRegionsRemoteApi } from '@/features/program/ujat/api/education-regions/capabilities'
import { useUjatEducationRegions } from '@/features/program/ujat/hooks/use-ujat-education-regions'
import { getDefaultUjatEducationRegionKey } from '@/features/program/ujat/lib/ujat-education-regions'
import type { UjatInstitutionApplicationRegionKey } from '../../application-institution/list/regions'
import {
  resolveNextUjatProgressRegionKey,
  resolveUjatProgressRegionSelection,
} from './region-selection'

/** 진행 현황 지역 탭 선택 — 서버 활성 권역에 있는 선택만 지역 API에 넘긴다. */
export function useUjatProgressRegionSelection() {
  const remoteEnabled = shouldUseUjatEducationRegionsRemoteApi()
  const { regions, activeRegions, activeRegionsLoaded, activeRegionsFailed } =
    useUjatEducationRegions()
  const [activeRegion, setActiveRegion] = useState<UjatInstitutionApplicationRegionKey>(
    getDefaultUjatEducationRegionKey
  )

  const selection = resolveUjatProgressRegionSelection({
    remoteEnabled,
    regions,
    activeRegions,
    activeRegionsLoaded,
    activeRegionsFailed,
    activeRegion,
  })
  const { options } = selection

  useEffect(() => {
    const next = resolveNextUjatProgressRegionKey(options, activeRegion)
    if (next) setActiveRegion(next)
  }, [activeRegion, options])

  return { ...selection, activeRegion, setActiveRegion }
}
