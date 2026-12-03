import { useEffect, useMemo } from 'react'
import type { UjatInstitutionApplicationRegionKey } from '../list/regions'
import { UjatInstitutionScheduleAssignDateBlock } from './date-block'
import { UjatInstitutionScheduleAssignEstimationTable } from './estimation-table'
import { UjatInstitutionScheduleAssignSectionSkeleton } from './section-skeleton'
import { useUjatInstitutionScheduleAssign } from './use-schedule-assign'
import {
  buildScheduleAssignGradeOwnerIndex,
  collectScheduleAssignPendingInstitutionNames,
} from './utils'

export type UjatScheduleAssignRemoteSave = () => Promise<
  | { ok: true; message?: string }
  | { ok: false; message: string }
>

export type UjatScheduleAssignBindMeta = {
  saving: boolean
  contentLoading: boolean
  remoteEnabled: boolean
  pendingInstitutionNames: string[]
}

export function UjatInstitutionScheduleAssignSection({
  regionKey,
  programId,
  onBindRemoteSave,
}: {
  regionKey: UjatInstitutionApplicationRegionKey
  programId?: string | null
  onBindRemoteSave?: (
    save: UjatScheduleAssignRemoteSave | null,
    meta: UjatScheduleAssignBindMeta
  ) => void
}) {
  const {
    assignDates,
    scheduleIdByIsoDate,
    contentError,
    regionState,
    schoolsByDate,
    organizationNamesByApplicationId,
    addAssignmentRow,
    updateAssignmentRow,
    removeAssignmentRow,
    setMaxClassesPerDay,
    setExpectedVolunteerCount,
    semesterClassTotals,
    volunteerEducationDays,
    saveTemporarySchedules,
    contentLoading,
    saving,
    remoteEnabled,
  } = useUjatInstitutionScheduleAssign(regionKey, programId)

  const pendingInstitutionNames = useMemo(
    () =>
      collectScheduleAssignPendingInstitutionNames(
        regionState.days,
        organizationNamesByApplicationId
      ),
    [organizationNamesByApplicationId, regionState.days]
  )

  const gradeOwnerIndex = useMemo(
    () => buildScheduleAssignGradeOwnerIndex(regionState.days),
    [regionState.days]
  )

  useEffect(() => {
    onBindRemoteSave?.(saveTemporarySchedules, {
      saving,
      contentLoading,
      remoteEnabled: remoteEnabled && !contentError,
      pendingInstitutionNames: contentLoading || contentError ? [] : pendingInstitutionNames,
    })
    return () =>
      onBindRemoteSave?.(null, {
        saving: false,
        contentLoading: false,
        remoteEnabled: false,
        pendingInstitutionNames: [],
      })
  }, [
    contentLoading,
    contentError,
    onBindRemoteSave,
    pendingInstitutionNames,
    remoteEnabled,
    saveTemporarySchedules,
    saving,
  ])

  if (contentError) {
    return <div role="alert">교육 일정을 불러오지 못했습니다. 다시 조회해 주세요.</div>
  }

  if (contentLoading) {
    return <UjatInstitutionScheduleAssignSectionSkeleton />
  }

  return (
    <div className="ujat-schedule-assign-section">
      <div className="ujat-schedule-assign-section__dates">
        {assignDates.length === 0 && <p>등록된 교육 진행 일정이 없습니다.</p>}
        {assignDates.map(({ isoDate, title }) => {
          const day = regionState.days[isoDate]
          if (!day) return null
          return (
            <UjatInstitutionScheduleAssignDateBlock
              key={isoDate}
              title={title}
              day={day}
              assignmentDisabled={!scheduleIdByIsoDate.has(isoDate)}
              schoolOptions={schoolsByDate[isoDate] ?? []}
              organizationNamesByApplicationId={organizationNamesByApplicationId}
              gradeOwnerIndex={gradeOwnerIndex}
              onAddRow={() => addAssignmentRow(isoDate)}
              onUpdateRow={(rowId, patch) => updateAssignmentRow(isoDate, rowId, patch)}
              onRemoveRow={rowId => removeAssignmentRow(isoDate, rowId)}
            />
          )
        })}
      </div>

      <hr className="ujat-schedule-assign-section__divider" aria-hidden />

      <UjatInstitutionScheduleAssignEstimationTable
        estimation={regionState.estimation}
        semesterClassTotals={semesterClassTotals}
        volunteerEducationDays={volunteerEducationDays}
        onMaxClassesPerDayChange={setMaxClassesPerDay}
        onExpectedVolunteerCountChange={setExpectedVolunteerCount}
      />
    </div>
  )
}
