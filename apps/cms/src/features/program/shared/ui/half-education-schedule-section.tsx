/**
 * 상·하반기 교육 일정 블록 — 등록 양식·프로그램 상세 공통
 */
import { createContext, useContext, useEffect, useState } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useWatch } from 'react-hook-form'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import {
  PRE_EDUCATION_DISPLAY_LABEL,
  PRE_EDUCATION_HEADING_LABEL,
} from '@/features/program/general/lib/schedule-detail-form'
import { useUjatEducationRegions } from '@/features/program/ujat/hooks/use-ujat-education-regions'
import { useCmsAlert } from '@/shared/ui'
import { ujatScheduleDatePatch, ujatSchedulePickerRange } from '@/features/program/ujat/lib/ujat-schedule-clock'
import {
  groupUjatRegionDateRows, hasLinkedUjatSchedule, nextUjatRegionRowOrder,
  replaceUjatRegionGroupRegions, isConcreteUjatRegionCode, resolveUjatRegionSelectChange,
  ujatRegionSelectValue, UJAT_SELECT_ALL_REGIONS, withUjatStageFields,
} from '@/features/program/ujat/lib/ujat-region-date-rows'
import {
  type UjatEducationDelivery,
  type UjatHalfSemesterKey,
} from '@/features/program/ujat/lib/ujat-half-education-schedule-types'
import type { UjatHalfScheduleTableRow } from '@/features/program/ujat/lib/ujat-half-education-schedule-display'
import {
  resolveUjatHalfEducationScheduleDisplayFromTypedDetail,
} from '@/features/program/ujat/lib/ujat-half-education-schedule-display'
import type {
  UjatTypedDetail,
  UjatTypedEducationStagePlan,
  UjatTypedHalfPlan,
  UjatTypedScheduleRow,
} from '@/features/program/ujat/api/typed-detail-client'
import { ItemDeleteButton } from '@/features/template/ui/shared/item-delete-button'
import { ParagraphDatePicker } from '@/features/template/ui/shared/paragraph-date-picker'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import { CmsCircleAddButton } from '@/shared/ui/cms-circle-add-button'
import { CmsInput } from '@/shared/ui/cms-input'
import { CmsRadio, CmsRadioGroup } from '@/shared/ui/cms-radio'
import { CmsSelect } from '@/shared/ui/cms-select'
import { fetchAllMembersPagesRemote } from '@/features/user/api/fetch-all-members-pages-remote'
import { instructorListRolesExactAnyOf } from '@/features/user/api/map-roles-exact-any-of'
import { useIsTemplateManagementScreen } from '@/features/template/ui/template-management/detail-view-mode-context'
import '@/features/template/ui/form-set/registration-form/general/paragraphs/program-registration-paragraph.css'
import './half-education-schedule-section.css'

/**
 * 진행 일정 조회 텍스트.
 * `\n` 다중 행을 fragment+span으로 나누면 `.detail-info-form__field-content`(display:flex)
 * 직계 자식이 가로로 나열되어 일정이 옆으로 붙는다 → 단일 래퍼 + pre-line 로 세로 유지.
 */
function ScheduleTextView({ text }: { text: string }) {
  if (!text || text === '-') return <>-</>
  return <span className="half-education-schedule__schedule-text">{text}</span>
}

/**
 * UJAT 등록 양식 시안(등록 폼_공통 4082:104345 · 템플릿 관리 5767:194428) 값 적용 여부.
 * 등록 양식 단락(템플릿 관리·등록 위저드)만 `designPreset="registration-form"` 으로 켠다 — 프로그램 상세는 기존 기본값 유지.
 */
const RegistrationFormDesignContext = createContext(false)

function useRegistrationFormDesign(): boolean {
  const isTemplateManagementScreen = useIsTemplateManagementScreen()
  const registrationFormDesign = useContext(RegistrationFormDesignContext)
  return isTemplateManagementScreen || registrationFormDesign
}

function HalfEducationScheduleSubheading({ children }: { children: string }) {
  return <div className="half-education-schedule__subheading">{children}</div>
}
type UjatScheduleForm = Pick<UseFormReturn<UjatTypedDetail>, 'control' | 'getValues' | 'setValue'>

function semesterForHalf(half: UjatHalfSemesterKey): 'FIRST_HALF' | 'SECOND_HALF' {
  return half === 'h1' ? 'FIRST_HALF' : 'SECOND_HALF'
}

function stageForSection(
  section: 'pre' | 'event' | 'closing'
): 'PRE_EDUCATION' | 'MAIN_EDUCATION' | 'POST_EDUCATION' {
  return section === 'pre'
    ? 'PRE_EDUCATION'
    : section === 'event'
      ? 'MAIN_EDUCATION'
      : 'POST_EDUCATION'
}

function typedRowsFor(
  detail: UjatTypedDetail | undefined,
  half: UjatHalfSemesterKey,
  section: 'pre' | 'event' | 'closing'
): UjatTypedScheduleRow[] {
  return (
    detail?.halfPlans
      ?.find(item => item.semesterType === semesterForHalf(half))
      ?.stages?.find(item => item.stage === stageForSection(section))?.rows ?? []
  )
}

function updateTypedRows(
  form: UjatScheduleForm,
  half: UjatHalfSemesterKey,
  section: 'pre' | 'event' | 'closing',
  updater: (rows: UjatTypedScheduleRow[]) => UjatTypedScheduleRow[]
) {
  const current = form.getValues()
  const halfPlans = [...(current.halfPlans ?? [])]
  const semesterType = semesterForHalf(half)
  const halfIndex = halfPlans.findIndex(item => item.semesterType === semesterType)
  const halfPlan: UjatTypedHalfPlan =
    halfIndex >= 0
      ? { ...(halfPlans[halfIndex] ?? {}), semesterType }
      : { semesterType, stages: [] }
  const stages = [...(halfPlan.stages ?? [])]
  const stage = stageForSection(section)
  const stageIndex = stages.findIndex(item => item.stage === stage)
  const nextStage: UjatTypedEducationStagePlan = {
    ...(stageIndex >= 0 ? stages[stageIndex] : {}),
    stage,
    rows: updater(stageIndex >= 0 ? stages[stageIndex]?.rows ?? [] : []),
  }
  if (stageIndex >= 0) stages[stageIndex] = nextStage
  else stages.push(nextStage)
  halfPlan.stages = stages
  if (halfIndex >= 0) halfPlans[halfIndex] = halfPlan
  else halfPlans.push(halfPlan)
  form.setValue('halfPlans', halfPlans, { shouldDirty: true, shouldTouch: true })
}

function newTypedScheduleRow(
  half: UjatHalfSemesterKey,
  section: 'pre' | 'event' | 'closing',
  order: number,
  registrationFormDesign = false
): UjatTypedScheduleRow {
  const randomId = globalThis.crypto?.randomUUID?.()
  // 등록 양식 시안(4082:104345): 사전 교육 「사전 교육(발대식)」, 행사 일정명 빈 칸, 교육 형태 미선택
  const educationName = registrationFormDesign
    ? section === 'pre' ? '사전 교육(발대식)' : section === 'event' ? null : '해단식'
    : section === 'pre' ? '사전교육(발대식)' : section === 'event' ? '교육 진행' : '해단식'
  const educationMethod = registrationFormDesign ? null : section === 'event' ? 'offline' : 'online'
  return {
    rowId: randomId ?? `${half}-${section}-${order}`,
    displayOrder: order,
    educationName,
    educationMethod,
    regionCode: null,
    startDate: null,
    endDate: null,
    dates: [],
    scheduleIds: [],
    textbook: null,
    excludedDates: [],
    exclusion: null,
  }
}

function TypedRegionDateMultiScheduleRows({
  half,
  section,
  form,
  detail,
}: {
  half: UjatHalfSemesterKey
  section: 'pre' | 'closing'
  form: UjatScheduleForm
  detail: UjatTypedDetail | undefined
}) {
  const { activeRegions, activeRegionsReady } = useUjatEducationRegions()
  const regionOptions = activeRegions.filter(
    region => isConcreteUjatRegionCode(region.key) && region.label.trim() !== '전체'
  )
  const activeRegionKeys = regionOptions.map(region => region.key)
  const { showAlert } = useCmsAlert()
  const registrationFormDesign = useRegistrationFormDesign()
  const regionSelectWidth = registrationFormDesign ? 320 : 360
  const datePickerWidth = registrationFormDesign ? 240 : 360
  const [emptyRow] = useState(() => newTypedScheduleRow(half, section, 1, registrationFormDesign))
  const rows = typedRowsFor(detail, half, section)
  const visibleRows = rows.length > 0 ? rows : [emptyRow]
  const groups = groupUjatRegionDateRows(visibleRows)

  const showLinkedScheduleAlert = () => showAlert({
    title: '일정을 확인해 주세요',
    content: '실제 교육 일정이 연결된 지역이나 날짜는 이 화면에서 삭제 또는 변경할 수 없습니다. 연결된 교육 일정을 먼저 확인해 주세요.',
  })

  return (
    <div className="half-education-schedule__schedule-rows">
      {groups.map((group, index) => {
        const row = group.rows[0]!
        const ids = group.rows.map(item => String(item.rowId))
        const linked = group.rows.some(hasLinkedUjatSchedule)
        const clockRange = ujatSchedulePickerRange(row)
        const writeDate = (range: [Dayjs, Dayjs] | null) => {
          const patch = ujatScheduleDatePatch(range)
          if (!patch) {
            showAlert({ title: '일정을 확인해 주세요', content: '같은 날짜의 시작·종료 시간을 올바르게 선택해 주세요.' })
            return
          }
          const source = typedRowsFor(form.getValues(), half, section)
          const currentRows = source.length ? source : visibleRows
          const members = currentRows.filter(item => ids.includes(String(item.rowId)))
          if (members.length !== ids.length) return
          if (members.some(hasLinkedUjatSchedule)) {
            if (members.some(item => (item.startDate ?? null) !== patch.startDate ||
              (item.endDate ?? null) !== patch.endDate ||
              (item.startTime ?? null) !== patch.startTime ||
              (item.endTime ?? null) !== patch.endTime)) showLinkedScheduleAlert()
            return
          }
          updateTypedRows(form, half, section, current =>
            (current.length ? current : visibleRows).map(item =>
              ids.includes(String(item.rowId)) ? { ...item, ...patch } : item
            )
          )
        }
        return (
          <div key={row.rowId ?? index} className="detail-info-form-inputs-wrapper half-education-schedule__schedule-row">
            <CmsSelect
              mode="multiple"
              withAllOption={false}
              inputSize="small"
              placeholder="교육 지역을 선택해 주세요"
              disabled={!activeRegionsReady}
              loading={!activeRegionsReady}
              options={[
                ...(activeRegionKeys.length > 0
                  ? [{ label: '전체', value: UJAT_SELECT_ALL_REGIONS }]
                  : []),
                ...regionOptions.map(region => ({ label: region.label, value: region.key })),
                ...group.regionCodes.filter(code =>
                  isConcreteUjatRegionCode(code) && !activeRegionKeys.includes(code)
                ).map(code => ({ label: code, value: code })),
              ]}
              value={ujatRegionSelectValue(group.regionCodes, activeRegionKeys)}
              onChange={value => {
                if (!activeRegionsReady) return
                const source = typedRowsFor(form.getValues(), half, section)
                const currentRows = source.length ? source : visibleRows
                const currentRegions = currentRows
                  .filter(item => ids.includes(String(item.rowId)))
                  .flatMap(item => item.regionCode ? [item.regionCode] : [])
                const selected = resolveUjatRegionSelectChange(
                  currentRegions,
                  Array.isArray(value) ? value.map(String) : [],
                  activeRegionKeys
                )
                const result = replaceUjatRegionGroupRegions(
                  currentRows,
                  ids,
                  selected,
                  order => newTypedScheduleRow(half, section, order, registrationFormDesign).rowId!
                )
                if (!result.ok) {
                  if (result.reason === 'LINKED_SCHEDULE') showLinkedScheduleAlert()
                  else showAlert({ title: '일정을 확인해 주세요', content: '일정이 변경되었습니다. 다시 선택해 주세요.' })
                  return
                }
                updateTypedRows(form, half, section, () => result.rows)
              }}
              style={{ width: regionSelectWidth }}
            />
            <DetailInfoForm.InputsSeparator />
            <ParagraphDatePicker
              inputSize="small"
              mode="single"
              presetMode="schedule"
              customizable={false}
              suppressAutoTodayWhenEmpty
              placeholder="일정을 선택해 주세요"
              showPeriodToggle={false}
              value={clockRange?.[0] ?? (row.startDate ? dayjs(row.startDate) : null)}
              appliedSurfaceRange={clockRange}
              appliedSurfaceWithTime={clockRange != null}
              onRangeChange={writeDate}
              onChange={next => {
                if (next == null) writeDate(null)
              }}
              width={datePickerWidth}
            />
            {index === 0 ? (
              <AddScheduleRowButton
                onClick={() =>
                  updateTypedRows(form, half, section, current => {
                    const source = current.length ? current : visibleRows
                    return [
                      ...source,
                      withUjatStageFields(
                        newTypedScheduleRow(
                          half, section, nextUjatRegionRowOrder(source), registrationFormDesign
                        ),
                        source[0]
                      ),
                    ]
                  })
                }
              />
            ) : (
              <ItemDeleteButton
                className="item-delete-button"
                aria-label="진행 일정 행 삭제"
                onClick={event => {
                  event.stopPropagation()
                  if (linked) {
                    showLinkedScheduleAlert()
                    return
                  }
                  updateTypedRows(form, half, section, current =>
                    current.filter(item => !ids.includes(String(item.rowId)))
                  )
                }}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

function TypedScheduleEducationRadioRow({
  half,
  section,
  form,
  detail,
  initial,
}: {
  half: UjatHalfSemesterKey
  section: 'pre' | 'event' | 'closing'
  form: UjatScheduleForm
  detail: UjatTypedDetail | undefined
  initial: UjatEducationDelivery
}) {
  // 등록 양식 라디오는 미선택으로 시작(시안 4082:104345·5767:194428 교육 형태 모두 미선택)
  const registrationFormDesign = useRegistrationFormDesign()
  const rows = typedRowsFor(detail, half, section)
  const value = rows[0]?.educationMethod === 'online' || rows[0]?.educationMethod === 'hybrid' || rows[0]?.educationMethod === 'offline'
    ? rows[0].educationMethod
    : registrationFormDesign
      ? undefined
      : initial
  return (
    <CmsRadioGroup
      size="medium"
      value={value}
      onChange={event => updateTypedRows(form, half, section, current => {
        const source =
          current.length > 0 ? current : [newTypedScheduleRow(half, section, 1, registrationFormDesign)]
        return source.map(row => ({ ...row, educationMethod: event.target.value }))
      })}
    >
      <CmsRadio size="medium" value="online">온라인</CmsRadio>
      <CmsRadio size="medium" value="offline">오프라인</CmsRadio>
      <CmsRadio size="medium" value="hybrid">온/오프라인</CmsRadio>
    </CmsRadioGroup>
  )
}

function TypedScheduleNameField({
  half,
  section,
  form,
  detail,
  fallback,
  templatePlaceholder,
}: {
  half: UjatHalfSemesterKey
  section: 'pre' | 'event' | 'closing'
  form: UjatScheduleForm
  detail: UjatTypedDetail | undefined
  fallback: string
  /** 등록 양식(템플릿 관리·등록 위저드) 전용 — 저장값이 없을 때 fallback 대신 빈 칸 + placeholder */
  templatePlaceholder?: string
}) {
  const registrationFormDesign = useRegistrationFormDesign()
  const rows = typedRowsFor(detail, half, section)
  const showTemplatePlaceholder = registrationFormDesign && templatePlaceholder != null
  const value = rows[0]?.educationName ?? (showTemplatePlaceholder ? '' : fallback)
  return (
    <CmsInput
      inputSize="small"
      width="100%"
      placeholder={showTemplatePlaceholder ? templatePlaceholder : undefined}
      value={value}
      onChange={event => updateTypedRows(form, half, section, current => {
        const source =
          current.length > 0 ? current : [newTypedScheduleRow(half, section, 1, registrationFormDesign)]
        return source.map(row => ({ ...row, educationName: event.target.value }))
      })}
    />
  )
}

function TypedTextbookEducationField({
  half,
  form,
  detail,
}: {
  half: UjatHalfSemesterKey
  form: UjatScheduleForm
  detail: UjatTypedDetail | undefined
}) {
  const [instructorOptions, setInstructorOptions] = useState<Array<{ value: string; label: string }>>([])
  // 등록 양식 시안(4082:104345·5767:194428 「default 미선택」): 저장값이 없으면 JA 진행·강사 섭외 모두 미선택
  const registrationFormDesign = useRegistrationFormDesign()
  const rows = typedRowsFor(detail, half, 'pre')
  const provisionMethod = rows[0]?.textbook?.provisionMethod
  const mode =
    provisionMethod === 'instructor_outsource'
      ? 'instructor_outsource'
      : registrationFormDesign && provisionMethod !== 'ja'
        ? undefined
        : 'ja'
  const instructorId = rows[0]?.textbook?.responsiblePerson ?? undefined

  useEffect(() => {
    if (mode !== 'instructor_outsource') return
    let cancelled = false
    void fetchAllMembersPagesRemote({ rolesExactAnyOf: instructorListRolesExactAnyOf() })
      .then(users => {
        if (cancelled) return
        setInstructorOptions(users.map(user => ({ value: String(user.id), label: user.name.trim() })).filter(option => option.value && option.label))
      })
      .catch(() => {
        if (!cancelled) setInstructorOptions([])
      })
    return () => { cancelled = true }
  }, [mode])

  const setTextbook = (patch: { provisionMethod?: string | null; responsiblePerson?: string | null }) =>
    updateTypedRows(form, half, 'pre', current => {
      const source =
        current.length > 0 ? current : [newTypedScheduleRow(half, 'pre', 1, registrationFormDesign)]
      return source.map(row => ({ ...row, textbook: { ...(row.textbook ?? {}), ...patch } }))
    })

  return (
    <div
      className={[
        'detail-info-form-inputs-wrapper half-education-schedule__textbook-row',
        registrationFormDesign ? 'half-education-schedule__textbook-row--template' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <CmsRadioGroup size="medium" value={mode} onChange={event => {
        const next = event.target.value
        setTextbook({ provisionMethod: next, ...(next === 'ja' ? { responsiblePerson: null } : {}) })
      }}>
        <CmsRadio size="medium" value="ja">JA 진행</CmsRadio>
        <CmsRadio size="medium" value="instructor_outsource">강사 섭외</CmsRadio>
      </CmsRadioGroup>
      {mode === 'instructor_outsource' ? (
        <>
          <DetailInfoForm.InputsSeparator />
          <CmsSelect inputSize="small" showSearch optionFilterProp="label" placeholder="교재 교육 강사를 선택해 주세요" style={registrationFormDesign ? { width: 240 } : { minWidth: 200, flex: 1 }} options={instructorOptions} value={instructorId} onChange={value => setTextbook({ responsiblePerson: value == null || value === '' ? null : String(value) })} />
        </>
      ) : null}
    </div>
  )
}

function TypedEventRangeField({
  half,
  form,
  detail,
}: {
  half: UjatHalfSemesterKey
  form: UjatScheduleForm
  detail: UjatTypedDetail | undefined
}) {
  const registrationFormDesign = useRegistrationFormDesign()
  const row = typedRowsFor(detail, half, 'event')[0]
  const range: [Dayjs | null, Dayjs | null] = [
    row?.startDate ? dayjs(row.startDate) : null,
    row?.endDate ? dayjs(row.endDate) : null,
  ]
  const writeRange = (start: Dayjs | null, end: Dayjs | null) =>
    updateTypedRows(form, half, 'event', current => {
      const source =
        current.length > 0 ? current : [newTypedScheduleRow(half, 'event', 1, registrationFormDesign)]
      return source.map((item, index) => index === 0 ? {
        ...item,
        startDate: start?.format('YYYY-MM-DD') ?? null,
        endDate: end?.format('YYYY-MM-DD') ?? null,
        dates: start ? [start.format('YYYY-MM-DD')] : [],
      } : item)
    })
  if (registrationFormDesign) {
    // 등록 양식 시안(4082:104345·5767:194428): 기간 캘린더 칸 1개(≈240) · 「일정을 선택해 주세요」
    const appliedRange: [Dayjs, Dayjs] | null =
      range[0] != null && range[1] != null ? [range[0], range[1]] : null
    return (
      <ParagraphDatePicker
        inputSize="small"
        mode="single"
        presetMode="period"
        customizable={false}
        showTimeToggle={false}
        suppressAutoTodayWhenEmpty
        value={range[0]}
        appliedSurfaceRange={appliedRange}
        appliedSurfaceWithTime={false}
        width={240}
        placeholder="일정을 선택해 주세요"
        onRangeChange={next => writeRange(next?.[0] ?? null, next?.[1] ?? null)}
        onChange={next => {
          if (next == null) writeRange(null, null)
        }}
      />
    )
  }
  return (
    <ParagraphDatePicker
      inputSize="small"
      mode="range"
      value={range}
      onChange={next => updateTypedRows(form, half, 'event', current => {
        const source = current.length > 0 ? current : [newTypedScheduleRow(half, 'event', 1)]
        return source.map((item, index) => index === 0 ? {
          ...item,
          startDate: next[0]?.format('YYYY-MM-DD') ?? null,
          endDate: next[1]?.format('YYYY-MM-DD') ?? null,
          dates: next[0] ? [next[0].format('YYYY-MM-DD')] : [],
        } : item)
      })}
      placeholder={['일정을 선택해 주세요', '일정을 선택해 주세요']}
      className="half-education-schedule__range-picker"
    />
  )
}

function AddScheduleRowButton({ onClick }: { onClick: () => void }) {
  return (
    <CmsCircleAddButton
      className="half-education-schedule__add-row-button"
      aria-label="진행 일정 행 추가"
      onClick={e => {
        e.stopPropagation()
        onClick()
      }}
    />
  )
}

function UjatPreEducationBlock({
  half,
  mode,
  viewRow,
  scheduleForm,
  typedDetail,
}: {
  half: UjatHalfSemesterKey
  mode: 'view' | 'edit'
  viewRow: UjatHalfScheduleTableRow
  scheduleForm?: UjatScheduleForm
  typedDetail?: UjatTypedDetail
}) {
  const registrationFormDesign = useRegistrationFormDesign()
  return (
    <div className="half-education-schedule__block half-education-schedule__block--first">
      <HalfEducationScheduleSubheading>{`■ ${PRE_EDUCATION_HEADING_LABEL}`}</HalfEducationScheduleSubheading>
      <DetailInfoForm
        title={PRE_EDUCATION_DISPLAY_LABEL}
        hideHeader
        mode={mode}
        className="program-registration-paragraph"
      >
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="일정명"
            validationKey={`${half}.pre.name`}
            view={viewRow.scheduleName}
            edit={mode === 'edit' && scheduleForm ? (
              <TypedScheduleNameField
                half={half}
                section="pre"
                form={scheduleForm}
                detail={typedDetail}
                fallback={
                  // 등록 양식 시안(4082:104345·5767:194428) 표기 「사전 교육(발대식)」 — 프로그램 상세 기본값은 그대로
                  registrationFormDesign ? '사전 교육(발대식)' : '사전교육(발대식)'
                }
              />
            ) : undefined}
          />
        </DetailInfoForm.Row>
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="진행 일정"
            validationKey={`${half}.pre.schedule`}
            fullRow
            view={<ScheduleTextView text={viewRow.scheduleText} />}
            edit={mode === 'edit' && scheduleForm ? (
              <TypedRegionDateMultiScheduleRows
                half={half}
                section="pre"
                form={scheduleForm}
                detail={typedDetail}
              />
            ) : undefined}
          />
        </DetailInfoForm.Row>
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="교육 형태"
            validationKey={`${half}.pre.delivery`}
            view={viewRow.deliveryLabel}
            edit={mode === 'edit' && scheduleForm ? (
              <TypedScheduleEducationRadioRow
                half={half}
                section="pre"
                form={scheduleForm}
                detail={typedDetail}
                initial="online"
              />
            ) : undefined}
          />
        </DetailInfoForm.Row>
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="교재 교육"
            view={viewRow.textbookEducationLabel ?? '-'}
            edit={mode === 'edit' && scheduleForm ? (
              <TypedTextbookEducationField half={half} form={scheduleForm} detail={typedDetail} />
            ) : undefined}
          />
        </DetailInfoForm.Row>
      </DetailInfoForm>
    </div>
  )
}

function UjatEventScheduleBlock({
  half,
  mode,
  viewRow,
  scheduleForm,
  typedDetail,
}: {
  half: UjatHalfSemesterKey
  mode: 'view' | 'edit'
  viewRow: UjatHalfScheduleTableRow
  scheduleForm?: UjatScheduleForm
  typedDetail?: UjatTypedDetail
}) {
  return (
    <div className="half-education-schedule__block">
      <HalfEducationScheduleSubheading>■ 행사 일정</HalfEducationScheduleSubheading>
      <DetailInfoForm
        title="행사 일정"
        hideHeader
        mode={mode}
        className="program-registration-paragraph"
      >
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="일정명"
            validationKey={`${half}.event.name`}
            view={viewRow.scheduleName}
            edit={mode === 'edit' && scheduleForm ? (
              <TypedScheduleNameField
                half={half}
                section="event"
                form={scheduleForm}
                detail={typedDetail}
                fallback="교육 진행"
                templatePlaceholder="일정명을 입력해 주세요"
              />
            ) : undefined}
          />
        </DetailInfoForm.Row>
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="진행 일정"
            validationKey={`${half}.event.range`}
            view={<ScheduleTextView text={viewRow.scheduleText} />}
            edit={mode === 'edit' && scheduleForm ? (
              <TypedEventRangeField half={half} form={scheduleForm} detail={typedDetail} />
            ) : undefined}
          />
        </DetailInfoForm.Row>
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="교육 형태"
            validationKey={`${half}.event.delivery`}
            view={viewRow.deliveryLabel}
            edit={mode === 'edit' && scheduleForm ? (
              <TypedScheduleEducationRadioRow
                half={half}
                section="event"
                form={scheduleForm}
                detail={typedDetail}
                initial="offline"
              />
            ) : undefined}
          />
        </DetailInfoForm.Row>
      </DetailInfoForm>
    </div>
  )
}

function UjatClosingCeremonyBlock({
  half,
  mode,
  viewRow,
  scheduleForm,
  typedDetail,
}: {
  half: UjatHalfSemesterKey
  mode: 'view' | 'edit'
  viewRow: UjatHalfScheduleTableRow
  scheduleForm?: UjatScheduleForm
  typedDetail?: UjatTypedDetail
}) {
  return (
    <div className="half-education-schedule__block">
      <HalfEducationScheduleSubheading>■ 해단식</HalfEducationScheduleSubheading>
      <DetailInfoForm
        title="해단식"
        hideHeader
        mode={mode}
        className="program-registration-paragraph"
      >
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="일정명"
            view={viewRow.scheduleName}
            edit={mode === 'edit' && scheduleForm ? (
              <TypedScheduleNameField
                half={half}
                section="closing"
                form={scheduleForm}
                detail={typedDetail}
                fallback="해단식"
              />
            ) : undefined}
          />
        </DetailInfoForm.Row>
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="진행 일정"
            validationKey={`${half}.closing.multi`}
            fullRow
            view={<ScheduleTextView text={viewRow.scheduleText} />}
            edit={mode === 'edit' && scheduleForm ? (
              <TypedRegionDateMultiScheduleRows
                half={half}
                section="closing"
                form={scheduleForm}
                detail={typedDetail}
              />
            ) : undefined}
          />
        </DetailInfoForm.Row>
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="교육 형태"
            validationKey={`${half}.closing.delivery`}
            view={viewRow.deliveryLabel}
            edit={mode === 'edit' && scheduleForm ? (
              <TypedScheduleEducationRadioRow
                half={half}
                section="closing"
                form={scheduleForm}
                detail={typedDetail}
                initial="online"
              />
            ) : undefined}
          />
        </DetailInfoForm.Row>
      </DetailInfoForm>
    </div>
  )
}

type HalfEducationScheduleSectionProps = {
  half: UjatHalfSemesterKey
  mode: 'view' | 'edit'
  display: import('@/features/program/ujat/lib/ujat-half-education-schedule-display').UjatHalfEducationScheduleDisplay
  scheduleForm?: UseFormReturn<UjatTypedDetail>
  /**
   * `registration-form` — UJAT 등록 양식 단락(템플릿 관리·등록 위저드) 시안 값 적용.
   * 생략 시(프로그램 상세) 기존 기본값 유지.
   */
  designPreset?: 'registration-form'
}

function HalfEducationScheduleTypedSection({
  half,
  mode,
  scheduleForm,
}: Required<Pick<HalfEducationScheduleSectionProps, 'half' | 'mode' | 'scheduleForm'>>) {
  const typedDetail = useWatch({ control: scheduleForm.control }) as UjatTypedDetail | undefined
  const typedDisplay = resolveUjatHalfEducationScheduleDisplayFromTypedDetail(typedDetail, half)
  const registrationFormDesign = useRegistrationFormDesign()
  return (
    <div
      className={
        registrationFormDesign
          ? 'half-education-schedule-section half-education-schedule-section--template'
          : 'half-education-schedule-section'
      }
    >
      <UjatPreEducationBlock half={half} mode={mode} viewRow={typedDisplay.preEducation} scheduleForm={scheduleForm} typedDetail={typedDetail} />
      <UjatEventScheduleBlock half={half} mode={mode} viewRow={typedDisplay.eventSchedule} scheduleForm={scheduleForm} typedDetail={typedDetail} />
      <UjatClosingCeremonyBlock half={half} mode={mode} viewRow={typedDisplay.closingCeremony} scheduleForm={scheduleForm} typedDetail={typedDetail} />
    </div>
  )
}

function HalfEducationScheduleLegacySection({ half, mode, display }: Omit<HalfEducationScheduleSectionProps, 'scheduleForm'>) {
  return (
    <div className="half-education-schedule-section">
      <UjatPreEducationBlock half={half} mode={mode} viewRow={display.preEducation} />
      <UjatEventScheduleBlock half={half} mode={mode} viewRow={display.eventSchedule} />
      <UjatClosingCeremonyBlock half={half} mode={mode} viewRow={display.closingCeremony} />
    </div>
  )
}

export function HalfEducationScheduleSection({
  half,
  mode,
  display,
  scheduleForm,
  designPreset,
}: HalfEducationScheduleSectionProps) {
  return (
    <RegistrationFormDesignContext.Provider value={designPreset === 'registration-form'}>
      {scheduleForm ? (
        <HalfEducationScheduleTypedSection half={half} mode={mode} scheduleForm={scheduleForm} />
      ) : (
        <HalfEducationScheduleLegacySection half={half} mode={mode} display={display} />
      )}
    </RegistrationFormDesignContext.Provider>
  )
}
