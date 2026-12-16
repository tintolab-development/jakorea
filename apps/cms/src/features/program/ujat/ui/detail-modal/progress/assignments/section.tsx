import { useEffect, useMemo } from 'react'
import { FilterTableLayout } from '@/shared/components/filter-table-layout'
import { UjatInstitutionApplicationRegionTabs } from '../../application-institution/list/region-tabs'
import { useUjatProgressRegionSelection } from '../shared/use-region-selection'
import type { EducationProgressHalfKey } from '../tabs'
import {
  UjatAssignmentSessionExcelButton,
  UjatAssignmentSessionGroupHeader,
  UjatAssignmentSessionGroupPanel,
} from './session-group-panel'
import { useUjatEducationProgressAssignments } from './use-list'
import './section.css'

export function UjatEducationProgressAssignmentsSection({
  programId,
  half,
}: {
  programId: string
  half: EducationProgressHalfKey
}) {
  const {
    options: regionOptions,
    activeRegion,
    setActiveRegion,
    requestRegionKey,
    regionsLoading,
    regionsFailed,
  } = useUjatProgressRegionSelection()

  const {
    pendingFilters,
    handleFilterChange,
    handleSearch,
    filterFields,
    sessionGroups,
    hasActiveFilters,
    resetRegionState,
    isLoading: isAssignmentsLoading,
    isError: isAssignmentsError,
    isRemote,
  } = useUjatEducationProgressAssignments(programId, half, requestRegionKey)
  const isLoading = regionsLoading || isAssignmentsLoading
  const isError = regionsFailed || isAssignmentsError

  const regionLabel = useMemo(
    () => regionOptions.find(region => region.key === activeRegion)?.label ?? activeRegion,
    [activeRegion, regionOptions]
  )

  const firstSession = sessionGroups[0]

  useEffect(() => {
    resetRegionState()
  }, [activeRegion, half, resetRegionState])

  return (
    <div className="ujat-education-progress-assignments">
      <UjatInstitutionApplicationRegionTabs
        activeRegion={activeRegion}
        onChange={setActiveRegion}
        options={regionOptions}
      />

      <FilterTableLayout
        className="ujat-education-progress-assignments__filter-layout"
        bordered={false}
        fields={filterFields}
        filters={pendingFilters}
        onFilterChange={handleFilterChange}
        onSearch={handleSearch}
        showFilter
        filterResponsiveWrap={false}
        hasActiveFilters={hasActiveFilters}
        title={firstSession ? <UjatAssignmentSessionGroupHeader session={firstSession} /> : null}
        hideExcelDownload
        actions={
          firstSession && (
            <UjatAssignmentSessionExcelButton session={firstSession} regionLabel={regionLabel} />
          
)
        }
        contentLoading={isLoading}
      >
        {isError ? (
          <div className="ujat-education-progress-assignments__empty" role="alert">
            과제 제출 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
          </div>
        ) : !isRemote ? (
          <div className="ujat-education-progress-assignments__empty">
            원격 API를 사용할 수 없어 과제 제출 목록을 표시하지 않습니다.
          </div>
        ) : sessionGroups.length === 0 ? (
          <div className="ujat-education-progress-assignments__empty">
            {hasActiveFilters ? '검색 결과가 없습니다.' : '등록된 교육 일정이 없습니다.'}
          </div>
        ) : (
          <div className="ujat-education-progress-assignments__groups">
            {sessionGroups.map((session, index) => (
              <UjatAssignmentSessionGroupPanel
                key={session.id}
                session={session}
                regionLabel={regionLabel}
                showHeader={index > 0}
              />
            ))}
          </div>
        )}
      </FilterTableLayout>
    </div>
  )
}
