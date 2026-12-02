import { useMemo, useRef, type CSSProperties } from 'react'
import { Controller, type FieldPath, type PathValue, type UseFormReturn } from 'react-hook-form'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'
import { ParagraphDatePicker } from '@/features/template/ui/shared/paragraph-date-picker'
import { dateRangeUsesClockTime } from '@/features/template/ui/shared/writing-form-period-date-picker-field'
import { DividerVertical } from '@/shared/components/divider-vertical'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import { CmsCheckbox } from '@/shared/ui/cms-checkbox'
import { CmsInput } from '@/shared/ui/cms-input'
import { CmsPhoneInput } from '@/shared/ui/cms-phone-input'
import { CmsSelect } from '@/shared/ui/cms-select'
import { INTERVIEW_METHOD_OPTIONS } from '@/features/program/shared/lib/program-detail-info-constants'
import { useIsTemplateManagementScreen } from '@/features/template/ui/template-management/detail-view-mode-context'
import '@/features/program/shared/ui/program-detail/project-info/project-info-form-shared.css'
import '@/features/template/ui/form-editor/form-editor.css'
import '../recruit-paragraph-views/volunteer-info-program.css'
export const UJAT_RECRUIT_FORM_MAX_SUFFIX_CLASS = 'detail-info-form-inputs-wrapper-no-gap'
export const UJAT_RECRUIT_PROGRESS_HINT = '일정에 따라 진행 현황이 자동으로 반영됩니다.'
/** UJAT 모집 폼 시안(템플릿 관리 5800:157724·158529 · 등록 위저드 4082:105197·105354·105632) 플레이스홀더 — 프로그램 상세는 기존 문구 */
export const UJAT_TEMPLATE_ANNOUNCEMENT_TITLE_PLACEHOLDER = '모집 시 노출될 프로그램명을 입력해 주세요'
export const UJAT_TEMPLATE_RECRUIT_PERIOD_PLACEHOLDER = '모집 기간을 선택해 주세요'
export const UJAT_TEMPLATE_ANNOUNCE_DATE_PLACEHOLDER = '합격자 발표일을 선택해 주세요'
export const UJAT_TEMPLATE_ANNOUNCE_METHOD_PLACEHOLDER = '발표 방법 안내'
export const UJAT_TEMPLATE_NOTES_PLACEHOLDER = '비고를 입력해 주세요'
const UJAT_RECRUIT_NOTES_PLACEHOLDER = '비고란을 작성하세요'
/**
 * 템플릿 관리 UJAT 모집 폼 시안(5800:157724·158529) 치수 수식 클래스 — `volunteer-info-program.css`.
 * 발표 방법 안내는 남은 폭, 2차 면접 기간은 날짜 남은 폭 + 면접 유형 120, 문의처 입력 200·h36.
 */
export const UJAT_TEMPLATE_RESULT_ROW_SPEC_CLASS = 'ujat-recruit-inline-result-row--template-spec'
export const UJAT_TEMPLATE_CONTACT_INPUTS_SPEC_CLASS =
  'program-detail-info-tab__contact-inputs--template-spec'
const inquiryColumnStyle: CSSProperties = {
  display: 'flex',
  minWidth: 0,
  alignItems: 'center',
  gap: 8,
}
export function UjatRecruitInquiryContactField({
  label,
  placeholder,
  value,
  onChange,
  phone,
}: {
  label: string
  placeholder: string
  value?: string
  onChange?: (next: string) => void
  phone?: boolean
}) {
  const InputComponent = phone ? CmsPhoneInput : CmsInput
  return (
    <div style={inquiryColumnStyle}>
      <span className="nowrap" style={{ flexShrink: 0 }}>
        {label}
      </span>
      <InputComponent
        inputSize="small"
        width={240}
        placeholder={placeholder}
        value={value ?? ''}
        onChange={e => onChange?.(e.target.value)}
      />
    </div>
  )
}
const toDayjs = (iso: string | undefined) => {
  if (!iso?.trim()) return null
  const d = dayjs(iso)
  return d.isValid() ? d : null
}
const toIso = (d: Dayjs | null, clearToUndefined: boolean) =>
  clearToUndefined ? (d ? d.toISOString() : undefined) : d ? d.toISOString() : ''
const toDateOnly = (d: Dayjs | null, clearToUndefined: boolean) => {
  if (!d) return clearToUndefined ? undefined : ''
  return d.format('YYYY-MM-DD')
}
/** 시작일 고정 모집 기간의 날짜 칸 너비 — 「2026.12.03(목)」이 잘리지 않는 폭 */
const LOCKED_PERIOD_PICKER_WIDTH = 160

export function UjatRecruitFormPeriodDatePicker({
  form,
  startName,
  endName,
  placeholder,
  clearToUndefined = false,
  dateOnly = false,
  lockStart = false,
}: {
  form: UseFormReturn<ProgramDetailEditFormValues>
  startName: FieldPath<ProgramDetailEditFormValues>
  endName: FieldPath<ProgramDetailEditFormValues>
  placeholder?: string
  clearToUndefined?: boolean
  /** true: 모집 기간 등 — 시간 토글/표시 없이 날짜만 */
  dateOnly?: boolean
  lockStart?: boolean
}) {
  const startIso = form.watch(startName) as string | undefined
  const endIso = form.watch(endName) as string | undefined
  const appliedSurfaceRange = useMemo((): [Dayjs, Dayjs] | null => {
    const start = toDayjs(startIso)
    const end = toDayjs(endIso)
    if (start && end) return [start, end]
    return null
  }, [startIso, endIso])
  const anchor = appliedSurfaceRange?.[0] ?? null
  const formStampRef = useRef({ form, stamp: 0 })
  if (formStampRef.current.form !== form) {
    formStampRef.current = { form, stamp: formStampRef.current.stamp + 1 }
  }
  const rangeWithTime = useMemo(
    () =>
      dateOnly
        ? false
        : appliedSurfaceRange == null
          ? false
          : dateRangeUsesClockTime(appliedSurfaceRange[0], appliedSurfaceRange[1]),
    [appliedSurfaceRange, dateOnly]
  )
  const emit = (d: Dayjs | null) =>
    dateOnly ? toDateOnly(d, clearToUndefined) : toIso(d, clearToUndefined)
  if (lockStart) {
    const fixedStart = toDayjs(startIso)
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, width: '100%' }}>
        {/* 모집 시작 뒤 시작일은 고정(JA-45) — 종료일 칸과 같은 날짜 칸 모양의 비활성 칸으로 보여 준다. */}
        <ParagraphDatePicker
          inputSize="small"
          mode="single"
          presetMode="date"
          value={fixedStart}
          width={LOCKED_PERIOD_PICKER_WIDTH}
          suppressAutoTodayWhenEmpty
          disabled
          onChange={() => {}}
        />
        <span aria-hidden>~</span>
        <ParagraphDatePicker
          inputSize="small"
          mode="single"
          presetMode="date"
          value={toDayjs(endIso)}
          width={LOCKED_PERIOD_PICKER_WIDTH}
          placeholder={placeholder}
          suppressAutoTodayWhenEmpty
          disabledDate={date => fixedStart != null && date.isBefore(fixedStart, 'day')}
          onChange={next => form.setValue(
            endName,
            emit(next) as PathValue<ProgramDetailEditFormValues, typeof endName>,
            { shouldDirty: true }
          )}
        />
      </div>
    )
  }
  return (
    <ParagraphDatePicker
      key={`${formStampRef.current.stamp}:${startName}:${endName}`}
      inputSize="small"
      mode="single"
      presetMode="period"
      value={anchor}
      width="100%"
      placeholder={placeholder}
      preferPeriodModeInPopover
      showTimeToggle={!dateOnly}
      appliedSurfaceRange={appliedSurfaceRange}
      appliedSurfaceWithTime={rangeWithTime}
      onChange={() => {
        // Period confirm writes both ends via onRangeChange; form fields drive the trigger.
      }}
      onRangeChange={range => {
        form.setValue(
          startName,
          emit(range[0]) as PathValue<ProgramDetailEditFormValues, typeof startName>,
          {
            shouldDirty: true,
          }
        )
        form.setValue(
          endName,
          emit(range[1]) as PathValue<ProgramDetailEditFormValues, typeof endName>,
          {
            shouldDirty: true,
          }
        )
      }}
    />
  )
}
export function UjatRecruitFormSingleDatePicker({
  form,
  name,
  placeholder,
  clearToUndefined = true,
  style,
  className,
  width,
}: {
  form: UseFormReturn<ProgramDetailEditFormValues>
  name: FieldPath<ProgramDetailEditFormValues>
  placeholder?: string
  clearToUndefined?: boolean
  style?: CSSProperties
  className?: string
  width?: number | string
}) {
  const iso = form.watch(name) as string | undefined
  const value = toDayjs(iso)
  return (
    <Controller
      name={name}
      control={form.control}
      render={({ field }) => (
        <ParagraphDatePicker
          inputSize="small"
          mode="single"
          presetMode="date"
          style={style}
          className={className}
          width={width}
          value={value}
          placeholder={placeholder}
          suppressAutoTodayWhenEmpty
          onChange={next => {
            field.onChange(
              toIso(next, clearToUndefined) as PathValue<ProgramDetailEditFormValues, typeof name>
            )
          }}
        />
      )}
    />
  )
}
export function UjatRecruitFormDateMethodRow({
  form,
  dateName,
  methodName,
  datePlaceholder = '합격자 발표일',
  methodPlaceholder = '발표 방법 안내',
}: {
  form: UseFormReturn<ProgramDetailEditFormValues>
  dateName: FieldPath<ProgramDetailEditFormValues>
  methodName: FieldPath<ProgramDetailEditFormValues>
  datePlaceholder?: string
  methodPlaceholder?: string
}) {
  const isTemplateManagementScreen = useIsTemplateManagementScreen()
  return (
    <div
      className={[
        'program-detail-info-tab__result-row ujat-recruit-inline-result-row',
        isTemplateManagementScreen && UJAT_TEMPLATE_RESULT_ROW_SPEC_CLASS,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <UjatRecruitFormSingleDatePicker
        form={form}
        name={dateName}
        placeholder={datePlaceholder}
        clearToUndefined={false}
        className="ujat-recruit-inline-result-row__date"
        width={240}
      />
      <DividerVertical height={13} className="program-detail-info-tab__result-row-divider" />
      <Controller
        name={methodName}
        control={form.control}
        render={({ field }) => (
          <CmsInput
            {...field}
            value={(field.value as string | undefined) ?? ''}
            inputSize="small"
            width={160}
            className="program-detail-info-tab__result-method-input"
            placeholder={methodPlaceholder}
          />
        )}
      />
    </div>
  )
}

const UJAT_VOLUNTEER_INTERVIEW_METHOD_OPTIONS = INTERVIEW_METHOD_OPTIONS.filter(
  o => o.value === '온라인' || o.value === '오프라인'
)

export function UjatRecruitFormInterviewPeriodRow({
  form,
  startName,
  endName,
  methodName,
  periodPlaceholder = '면접 기간을 선택해 주세요',
  methodPlaceholder = '면접 유형',
  clearToUndefined = true,
}: {
  form: UseFormReturn<ProgramDetailEditFormValues>
  startName: FieldPath<ProgramDetailEditFormValues>
  endName: FieldPath<ProgramDetailEditFormValues>
  methodName: FieldPath<ProgramDetailEditFormValues>
  periodPlaceholder?: string
  methodPlaceholder?: string
  clearToUndefined?: boolean
}) {
  const isTemplateManagementScreen = useIsTemplateManagementScreen()
  return (
    <div
      className={[
        'program-detail-info-tab__result-row ujat-recruit-inline-result-row',
        isTemplateManagementScreen && UJAT_TEMPLATE_RESULT_ROW_SPEC_CLASS,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="ujat-recruit-inline-result-row__period">
        <UjatRecruitFormPeriodDatePicker
          form={form}
          startName={startName}
          endName={endName}
          placeholder={periodPlaceholder}
          clearToUndefined={clearToUndefined}
        />
      </div>
      <DividerVertical height={13} className="program-detail-info-tab__result-row-divider" />
      <Controller
        name={methodName}
        control={form.control}
        render={({ field }) => (
          <CmsSelect
            inputSize="small"
            width={160}
            className="program-detail-info-tab__select--interview-method"
            placeholder={methodPlaceholder}
            value={(field.value as string | undefined) ?? undefined}
            options={[...UJAT_VOLUNTEER_INTERVIEW_METHOD_OPTIONS]}
            onChange={v => field.onChange(v ?? undefined)}
          />
        )}
      />
    </div>
  )
}

export function UjatRecruitVolunteerNotesField({
  form,
  placeholder = UJAT_RECRUIT_NOTES_PLACEHOLDER,
}: {
  form: UseFormReturn<ProgramDetailEditFormValues>
  placeholder?: string
}) {
  const notApplicable = form.watch('volunteerRecruitmentNotesNotApplicable') === 'not_applicable'

  return (
    <div className={`${UJAT_RECRUIT_FORM_MAX_SUFFIX_CLASS} ujat-recruit-volunteer-notes-field`}>
      <Controller
        name="volunteerRecruitmentNotesNotApplicable"
        control={form.control}
        render={({ field }) => (
          <CmsCheckbox
            checkboxSize="medium"
            checked={field.value === 'not_applicable'}
            onChange={e => {
              const checked = e.target.checked
              field.onChange(checked ? 'not_applicable' : 'applicable')
              if (checked) {
                form.setValue('oneLineIntroduction', '', { shouldDirty: true })
              }
            }}
          >
            해당 없음
          </CmsCheckbox>
        )}
      />
      <DetailInfoForm.InputsSeparator />
      <Controller
        name="oneLineIntroduction"
        control={form.control}
        render={({ field }) => (
          <CmsInput
            {...field}
            value={field.value ?? ''}
            disabled={notApplicable}
            inputSize="small"
            width="100%"
            style={{ flex: '1 1 0', minWidth: 0, width: '100%' }}
            placeholder={placeholder}
          />
        )}
      />
    </div>
  )
}

export function UjatRecruitParticipantNotesField({
  form,
  placeholder = UJAT_RECRUIT_NOTES_PLACEHOLDER,
}: {
  form: UseFormReturn<ProgramDetailEditFormValues>
  placeholder?: string
}) {
  const notApplicable = form.watch('participantRecruitmentNotesNotApplicable') === 'not_applicable'

  return (
    <div className={`${UJAT_RECRUIT_FORM_MAX_SUFFIX_CLASS} ujat-recruit-participant-notes-field`}>
      <Controller
        name="participantRecruitmentNotesNotApplicable"
        control={form.control}
        render={({ field }) => (
          <CmsCheckbox
            checkboxSize="medium"
            checked={field.value === 'not_applicable'}
            onChange={e => {
              const checked = e.target.checked
              field.onChange(checked ? 'not_applicable' : 'applicable')
              if (checked) {
                form.setValue('oneLineIntroduction', '', { shouldDirty: true })
              }
            }}
          >
            해당 없음
          </CmsCheckbox>
        )}
      />
      <DetailInfoForm.InputsSeparator />
      <Controller
        name="oneLineIntroduction"
        control={form.control}
        render={({ field }) => (
          <CmsInput
            {...field}
            value={field.value ?? ''}
            disabled={notApplicable}
            inputSize="small"
            width="100%"
            style={{ flex: '1 1 0', minWidth: 0, width: '100%' }}
            placeholder={placeholder}
          />
        )}
      />
    </div>
  )
}
