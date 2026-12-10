import { CmsTextTabs } from '@/shared/ui/cms-text-tabs'
import { useUjatEducationRegions } from '@/features/program/ujat/hooks/use-ujat-education-regions'
import type { UjatEducationRegionOption } from '@/features/program/ujat/lib/ujat-education-regions'
import { type UjatInstitutionApplicationRegionKey } from './regions'
import './region-tabs.css'

/** 프로그램 정보 > 모집 정보(`UjatProgramRecruitmentTabsRow`)와 동일한 탭 UI */
export function UjatInstitutionApplicationRegionTabs({
  activeRegion,
  onChange,
  options,
}: {
  activeRegion: UjatInstitutionApplicationRegionKey
  onChange: (region: UjatInstitutionApplicationRegionKey) => void
  /** 지정하면 이 권역만 탭으로 보인다(진행 현황: 서버 활성 권역). 생략 시 기존 표시 목록. */
  options?: UjatEducationRegionOption[]
}) {
  const { regions: displayRegions } = useUjatEducationRegions()
  const regions = options ?? displayRegions
  return (
    <CmsTextTabs
      className="ujat-institution-application-region-tabs"
      activeKey={activeRegion}
        onChange={key => {
        const next = String(key).trim()
        if (next) onChange(next)
      }}
      wrap
      items={regions.map(region => ({
        key: region.key,
        label: region.label,
      }))}
    />
  )
}
