/**
 * 사업 KPI 목표 테이블 섹션
 * 프로그램 상세 공통 정보 탭 하단에 표시 (참여자 최종 인원, 최종 파견 학교 수, 교육진행자 최종 인원, 최종 파견 학급 수)
 * td 영역에서는 숫자 텍스트만 볼드·천단위 콤마 처리.
 * 수정 모드 시 form 연동으로 Input 표시.
 */

import { Fragment, type ReactNode, useEffect, useMemo, useRef } from 'react'
import { Controller } from 'react-hook-form'
import { useKpiAchievementList } from '@/features/dashboard/hooks/use-kpi-achievement-list'
import type { ProgramKpiItem } from '@/features/dashboard/api/admin-dashboard-service'
import {
  hasProgramKpiTargets,
  resolveProgramKpiTargets,
} from '@/features/program/shared/lib/resolve-program-kpi-targets'
import type { Program } from '@/types/domain'
import type { UseFormReturn } from 'react-hook-form'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'
import { DetailInfoForm } from '@/shared/components/detail-info-form/detail-info-form'
import { CmsInput, CmsNumericInput } from '@/shared/ui'
import { formatNumberDisplay } from '@/shared/utils'
import { fieldValidationHelp } from '@/shared/utils/error-handler'
import './program-kpi-target-section.css'

export interface ProgramKpiTargetSectionProps {
  programId: string
  /** 대시보드 KPI API가 비어 있을 때 serviceDetailJson·top-level KPI 목표 표시용 */
  program?: Program | null
  showVolunteerKpi?: boolean
  isEditMode?: boolean
  form?: UseFormReturn<ProgramDetailEditFormValues>
}

const KPI_SEGMENT_REGEX = /([^:]+?):\s*(\d+(?:\.\d+)?)/g

function boldNumbersInSegment(segment: string, keyPrefix: string): ReactNode[] {
  const parts = segment.split(/(\d+)/)
  return parts.map((part, i) =>
    /^\d+$/.test(part) ? (
      <span key={`${keyPrefix}-${i}`} style={{ fontWeight: 'bold' }}>
        {formatNumberDisplay(part)}
      </span>
    ) : (
      <span key={`${keyPrefix}-${i}`}>{part}</span>
    )
  )
}

/** td 내용 중 숫자만 볼드·천단위 콤마. 여러 "라벨: 숫자" 구간은 세로 디바이더로 연결 */
function formatKpiValueWithBoldNumbers(value: string | number | undefined): ReactNode {
  if (value === undefined || value === null || value === '') return '-'
  const str = String(value).trim()
  if (str === '-') return '-'
  if (/^\d+(\.\d+)?$/.test(str)) {
    return <span style={{ fontWeight: 'bold' }}>{formatNumberDisplay(str)}</span>
  }

  const matches = [...str.matchAll(KPI_SEGMENT_REGEX)]

  if (matches.length >= 2) {
    return (
      <span className="program-kpi-target-section__inline-segments">
        {matches.map((match, index) => (
          <Fragment key={`kpi-seg-wrap-${index}`}>
            {index > 0 ? <DetailInfoForm.InputsSeparator /> : null}
            {boldNumbersInSegment(match[0], `kpi-seg-${index}`)}
          </Fragment>
        ))}
      </span>
    )
  }

  if (matches.length === 1) {
    const [first] = matches
    const rest = str.slice(first.index! + first[0].length).trim()
    if (!rest) {
      return <>{boldNumbersInSegment(first[0], 'kpi-seg-0')}</>
    }
  }

  return <>{boldNumbersInSegment(str, 'kpi-flat')}</>
}

function formatEducationInstructorTargets(
  targets: ProgramKpiItem['educationInstructorTargets'] | undefined,
  showVolunteerKpi: boolean,
  isFormEdit: boolean | undefined
): ReactNode {
  if (showVolunteerKpi) {
    if (isFormEdit) return undefined
    return formatKpiValueWithBoldNumbers(
      `강사: ${targets?.instructors ?? '-'} 봉사자: ${targets?.volunteers ?? '-'}`
    )
  }

  return (
    <span className="program-kpi-target-section__inline-segments">
      <span>
        강사:{' '}
        <span style={{ fontWeight: 'bold' }}>
          {targets?.instructors == null ? '-' : formatNumberDisplay(targets.instructors)}
        </span>
      </span>
      <DetailInfoForm.InputsSeparator />
      <span>봉사자: 해당 없음</span>
    </span>
  )
}

export function ProgramKpiTargetSection({
  programId,
  program,
  showVolunteerKpi = true,
  isEditMode = false,
  form,
}: ProgramKpiTargetSectionProps) {
  const programIds = useMemo(() => (programId ? [programId] : []), [programId])
  const { data: kpiData } = useKpiAchievementList(programIds)
  const kpiItem = (kpiData?.items ?? []).find(p => p.programId === programId) ?? null
  const isFormEdit = isEditMode && form
  const kpis = kpiItem?.kpis ?? null
  const programKpi = useMemo(() => resolveProgramKpiTargets(program), [program])
  const kpiSeededForEditRef = useRef(false)

  // 수정 모드 진입 시 API → program KPI 순으로 폼 시드 (한 번만).
  // null 이면 다시 채우면, 값을 지운 뒤에도 이전 목표로 복원된다.
  useEffect(() => {
    if (!isFormEdit || !form) {
      kpiSeededForEditRef.current = false
      return
    }
    if (kpiSeededForEditRef.current) return
    const hasDashboardKpi = kpis != null && kpis.length > 0
    if (!hasDashboardKpi && !hasProgramKpiTargets(programKpi)) return

    const participantsRow = kpis?.find(k => k.key === 'finalParticipants')
    const schoolsRow = kpis?.find(k => k.key === 'finalSchools')
    const classesRow = kpis?.find(k => k.key === 'finalClasses')
    const instructorTarget = kpiItem?.educationInstructorTargets?.instructors
    const current = form.getValues()
    if (participantsRow?.target != null && current.kpiFinalParticipants == null) {
      form.setValue('kpiFinalParticipants', Number(participantsRow.target))
    } else if (
      programKpi.finalParticipants != null &&
      current.kpiFinalParticipants == null
    ) {
      form.setValue('kpiFinalParticipants', programKpi.finalParticipants)
    }
    if (schoolsRow?.target != null && current.kpiFinalSchools == null) {
      form.setValue('kpiFinalSchools', Number(schoolsRow.target))
    } else if (programKpi.finalSchools != null && current.kpiFinalSchools == null) {
      form.setValue('kpiFinalSchools', programKpi.finalSchools)
    }
    if (classesRow?.target != null && current.kpiFinalClasses == null) {
      form.setValue('kpiFinalClasses', Number(classesRow.target))
    } else if (programKpi.finalClasses != null && current.kpiFinalClasses == null) {
      form.setValue('kpiFinalClasses', programKpi.finalClasses)
    }
    if (instructorTarget != null && current.kpiInstructorCount == null) {
      form.setValue('kpiInstructorCount', Number(instructorTarget))
    } else if (programKpi.instructorCount != null && current.kpiInstructorCount == null) {
      form.setValue('kpiInstructorCount', programKpi.instructorCount)
    }
    if (!showVolunteerKpi && current.kpiVolunteerCount == null) {
      form.setValue('kpiVolunteerCount', 0)
    } else if (
      showVolunteerKpi &&
      programKpi.volunteerCount != null &&
      current.kpiVolunteerCount == null
    ) {
      form.setValue('kpiVolunteerCount', programKpi.volunteerCount)
    }
    kpiSeededForEditRef.current = true
  }, [isFormEdit, kpis, kpiItem, programKpi, showVolunteerKpi, form])

  const participantsRow = kpis?.find(k => k.key === 'finalParticipants')
  const schoolsRow = kpis?.find(k => k.key === 'finalSchools')
  const classesRow = kpis?.find(k => k.key === 'finalClasses')
  const participantsTarget = participantsRow?.target ?? programKpi.finalParticipants
  const schoolsTarget = schoolsRow?.target ?? programKpi.finalSchools
  const classesTarget = classesRow?.target ?? programKpi.finalClasses
  const educationInstructorTargets =
    kpiItem?.educationInstructorTargets ??
    (programKpi.instructorCount != null || programKpi.volunteerCount != null
      ? {
          instructors: programKpi.instructorCount ?? null,
          volunteers: programKpi.volunteerCount ?? null,
        }
      : undefined)
  const instructorDisplay = formatEducationInstructorTargets(
    educationInstructorTargets,
    showVolunteerKpi,
    Boolean(isFormEdit)
  )
  const hasKpiData =
    Boolean(isFormEdit) ||
    (kpis != null && kpis.length > 0) ||
    hasProgramKpiTargets(programKpi)

  return (
    <DetailInfoForm
      title="사업 KPI 목표"
      mode={isFormEdit ? 'edit' : 'view'}
      className="detail-info-form--gap"
    >
      {!hasKpiData ? (
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field label="안내" view="KPI 목표 데이터가 없습니다." />
        </DetailInfoForm.Row>
      ) : (
        <>
          <DetailInfoForm.Row type="double">
            <DetailInfoForm.Field
              label="참여자 최종 인원"
              required
              view={formatKpiValueWithBoldNumbers(participantsTarget)}
              edit={
                form ? (
                  <>
                    <Controller
                      name="kpiFinalParticipants"
                      control={form.control}
                      render={({ field }) => (
                        <CmsNumericInput inputSize="small"
                          width={'50%'}
                          mode="integer"
                          min={0}
                          value={field.value == null ? '' : String(field.value)}
                          onValueChange={raw =>
                            field.onChange(raw === '' ? null : Number.parseInt(raw, 10))
                          }
                          status={form.formState.errors.kpiFinalParticipants ? 'error' : undefined}
                        />
                      )}
                    />
                  </>
                ) : undefined
              }
            />
            <DetailInfoForm.Field
              label="교육진행자 최종 인원"
              required
              view={instructorDisplay}
              edit={
                form ? (
                  <div className="program-kpi-target-section__instructor-edit">
                    <div className="program-kpi-target-section__instructor-edit-group">
                      <span>강사</span>
                      <Controller
                        name="kpiInstructorCount"
                        control={form.control}
                        render={({ field }) => (
                          <CmsNumericInput inputSize="small"
                            width={120}
                            mode="integer"
                            min={0}
                            value={field.value == null ? '' : String(field.value)}
                            onValueChange={raw =>
                              field.onChange(raw === '' ? null : Number.parseInt(raw, 10))
                            }
                            status={form.formState.errors.kpiInstructorCount ? 'error' : undefined}
                          />
                        )}
                      />
                    </div>
                    <DetailInfoForm.InputsSeparator />
                    <div className="program-kpi-target-section__instructor-edit-group">
                      <span>봉사자</span>
                      {showVolunteerKpi ? (
                        <Controller
                          name="kpiVolunteerCount"
                          control={form.control}
                          render={({ field }) => (
                            <CmsNumericInput inputSize="small"
                              width={120}
                              mode="integer"
                              min={0}
                              value={field.value == null ? '' : String(field.value)}
                              onValueChange={raw =>
                                field.onChange(raw === '' ? null : Number.parseInt(raw, 10))
                              }
                              status={form.formState.errors.kpiVolunteerCount ? 'error' : undefined}
                            />
                          )}
                        />
                      ) : (
                        <CmsInput
                          disabled
                          inputSize="small"
                          placeholder="해당 없음"
                          width={120}
                          value=""
                        />
                      )}
                    </div>
                  </div>
                ) : undefined
              }
            />
          </DetailInfoForm.Row>

          <DetailInfoForm.Row type="double">
            <DetailInfoForm.Field
              label="최종 파견 학교 수"
              required
              view={formatKpiValueWithBoldNumbers(schoolsTarget)}
              edit={
                form ? (
                  <>
                    <Controller
                      name="kpiFinalSchools"
                      control={form.control}
                      render={({ field }) => (
                        <CmsNumericInput inputSize="small"
                          width={'50%'}
                          mode="integer"
                          min={0}
                          value={field.value == null ? '' : String(field.value)}
                          onValueChange={raw =>
                            field.onChange(raw === '' ? null : Number.parseInt(raw, 10))
                          }
                          status={form.formState.errors.kpiFinalSchools ? 'error' : undefined}
                        />
                      )}
                    />
                  </>
                ) : undefined
              }
            />
            <DetailInfoForm.Field
              label="최종 파견 학급 수"
              required
              view={formatKpiValueWithBoldNumbers(classesTarget)}
              edit={
                form ? (
                  <>
                    <Controller
                      name="kpiFinalClasses"
                      control={form.control}
                      render={({ field }) => (
                        <CmsNumericInput inputSize="small"
                          width={'50%'}
                          mode="integer"
                          min={0}
                          value={field.value == null ? '' : String(field.value)}
                          onValueChange={raw =>
                            field.onChange(raw === '' ? null : Number.parseInt(raw, 10))
                          }
                          status={form.formState.errors.kpiFinalClasses ? 'error' : undefined}
                        />
                      )}
                    />
                    {fieldValidationHelp(form.formState.errors.kpiFinalClasses) && (
                      <span>{fieldValidationHelp(form.formState.errors.kpiFinalClasses)}</span>
                    )}
                  </>
                ) : undefined
              }
            />
          </DetailInfoForm.Row>
        </>
      )}
    </DetailInfoForm>
  )
}
