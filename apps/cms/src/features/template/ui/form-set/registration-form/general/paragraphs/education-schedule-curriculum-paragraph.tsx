import { TRAINED_TEACHER_TRAINING_SCHEDULE_NAME } from '@/features/program/trained-teachers/lib/is-trained-teachers-primary-program'
import { TEACHER_TRAINING_BLOCK_LABEL } from '@/features/program/trained-teachers/lib/teacher-training-block'
import { Fragment, useEffect, useMemo, type ReactNode } from 'react'
import type { RadioChangeEvent } from 'antd'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { patchInstitutionApplicationProgramBridge } from '@/features/program/general/lib/institution-application-program-bridge'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import { ItemDeleteButton } from '@/features/template/ui/shared/item-delete-button'
import type {
  ProgramRegistrationScheduleDetailKind,
  ProgramRegistrationSessionRoundType,
} from '@/features/template/ui/form-set/registration-form/general/paragraph-body'
import { PROGRAM_REGISTRATION_SCHEDULE_CURRICULUM_MAX_GROUP_COUNT } from '@/features/template/ui/form-set/registration-form/general/paragraph-body'
import { CmsInput } from '@/shared/ui/cms-input'
import { CmsRadio, CmsRadioGroup } from '@/shared/ui/cms-radio'
import { EducationProgressScheduleDatePicker } from '@/features/template/ui/shared/education-progress-schedule-date-picker'
import { ParagraphDatePicker } from '@/features/template/ui/shared/paragraph-date-picker'
import { ParagraphTimePicker } from '@/features/template/ui/shared/paragraph-time-picker'
import {
  getScheduleDetailPerBlockLayoutPlan,
  getScheduleEventPerScheduleExtraPlan,
  isScheduleEducationAndIpsBothPerSchedule,
  PRE_EDUCATION_SCHEDULE_LABEL,
  shouldUseScheduleEventBlockLayout,
  toPreEducationHeadingLabel,
} from '@/features/program/general/lib/schedule-detail-form'
import { getIndividualMultiRoundPerScheduleTableRows } from '@/features/program/general/lib/individual-per-schedule-table'
import {
  getProgramRegistrationCurriculumMultiSessionRowPlan,
  shouldHideCurriculumParticipationRowForCommonEduPartWithIpsPerSchedule,
} from '@/features/template/ui/form-set/registration-form/general/paragraphs/education-curriculum-paragraph'
import {
  DEFAULT_REGISTRATION_EDUCATION_FORM,
  getProgramRegistrationEducationFormOptions,
} from '@/features/template/ui/form-set/registration-form/general/paragraphs/program-registration-education-form-options'
import {
  isEducationPlaceRowVisible,
  resolveEducationPlaceCommonEducationForm,
} from './program-registration-education-place-rules'
import {
  ProgramRegistrationIpsTypeFields,
  PROGRAM_REGISTRATION_IPS_PREPARE_NONE_DEFAULT,
  type ProgramRegistrationIpsTypeValue,
} from '@/features/template/ui/form-set/registration-form/general/paragraphs/program-registration-ips-type-fields'
import { CurriculumAssignmentSettingView } from '@/features/template/ui/shared/curriculum-assignment-setting-view'
import { IndividualPerScheduleExtraRows } from './individual-per-schedule-extra-rows'
import {
  EMPTY_EDUCATION_PLACE_RECORD,
  ProgramRegistrationEducationPlacePerScheduleRow,
  educationPlaceRecordKeyOf,
} from './program-registration-education-place-fields'
import { REGISTRATION_WIZARD_EDUCATION_PLACE_SCHEDULE_DETAIL_KEY } from '@/features/program/general/lib/overlay-phase1/registration-wizard-overlay-path-map'
import {
  educationScheduleAppliedSurfaceRange,
  educationScheduleRangeHasClock,
  formatEducationScheduleLineFromRange,
  parseEducationScheduleClock,
  parseEducationScheduleLineToRange,
  type EducationScheduleGroupTimeSlot,
} from '@/features/template/lib/format-education-schedule-line'
import {
  GENERAL_REGISTRATION_OVERLAY_GROUP_TIMES_KEY,
  useProgramRegistrationOverlayKv,
  updateProgramRegistrationOverlayKey,
} from '@/features/template/ui/form-set/registration-form/general/program-registration-overlay-sync'
import { useIsGeneralRegistrationWizard } from '@/features/template/context/general-registration-wizard-context'
import { useIsTemplateManagementScreen } from '@/features/template/ui/template-management/detail-view-mode-context'
import './program-registration-paragraph.css'

type ScheduleEventAssignmentValue = {
  enabled: boolean
  period: string
}

const EMPTY_SCHEDULE_EVENT_ASSIGNMENT: ScheduleEventAssignmentValue = {
  enabled: false,
  period: '',
}

const PRE_EDUCATION_DETAIL_INDEX = 0
const GENERAL_TEMPLATE_EMPTY_IPS: ProgramRegistrationIpsTypeValue = { category: '', detail: '' }
const EMPTY_EVENT_NAME_BY_DETAIL: Record<number, string> = {}
const SCHEDULE_EVENT_NAME_KEY = 'generalRegistration.educationScheduleCurriculum.eventNameByDetail'
const SCHEDULE_PRE_EDUCATION_NAME_KEY =
  'generalRegistration.educationScheduleCurriculum.preEducationName'

function ScheduleEventNameInput({
  detailIndex,
  disabled = false,
  placeholder,
  forcedValue,
}: {
  detailIndex: number
  disabled?: boolean
  placeholder: string
  forcedValue?: string
}) {
  const [eventNameByDetail] = useProgramRegistrationOverlayKv<Record<number, string>>(
    SCHEDULE_EVENT_NAME_KEY,
    EMPTY_EVENT_NAME_BY_DETAIL
  )
  return (
    <CmsInput
      inputSize="small"
      placeholder={placeholder}
      width="100%"
      style={{ minWidth: 0, flex: '1 1 0' }}
      value={forcedValue ?? eventNameByDetail[detailIndex] ?? ''}
      disabled={disabled}
      onChange={event => {
        if (disabled) return
        const nextValue = event.target.value
        updateProgramRegistrationOverlayKey<Record<number, string>>(
          SCHEDULE_EVENT_NAME_KEY,
          prev => {
            const current = prev ?? EMPTY_EVENT_NAME_BY_DETAIL
            if ((current[detailIndex] ?? '') === nextValue) return current
            return { ...current, [detailIndex]: nextValue }
          }
        )
      }}
    />
  )
}

function SchedulePreEducationNameInput({
  fallback,
  placeholder = '행사 일정명을 작성하세요',
  templateDesign = false,
}: {
  fallback: string
  placeholder?: string
  /** 일반 등록 폼 + 템플릿 관리 — 시안 폭 240 */
  templateDesign?: boolean
}) {
  const [preEducationName, setPreEducationName] = useProgramRegistrationOverlayKv(
    SCHEDULE_PRE_EDUCATION_NAME_KEY,
    fallback
  )
  return (
    <CmsInput
      inputSize="small"
      value={preEducationName}
      placeholder={placeholder}
      width={templateDesign ? GENERAL_TEMPLATE_FIELD_WIDTH : '100%'}
      style={templateDesign ? undefined : { minWidth: 0, flex: '1 1 0' }}
      onChange={event => setPreEducationName(event.target.value)}
    />
  )
}

function reindexDetailRecordAfterDelete<T>(
  record: Record<number, T>,
  deletedIndex: number
): Record<number, T> {
  const next: Record<number, T> = {}
  for (const [key, value] of Object.entries(record)) {
    const index = Number(key)
    if (index < deletedIndex) next[index] = value
    else if (index > deletedIndex) next[index - 1] = value
  }
  return next
}

/** Overlay는 ISO 또는 표기 줄(`26년 4월 20일…`)을 가질 수 있다. */
function overlayScheduleToRange(raw: string | null | undefined): [Dayjs, Dayjs] | null {
  const fromLine = parseEducationScheduleLineToRange(raw ?? undefined)
  if (fromLine) return fromLine
  if (!raw?.trim()) return null
  const parsed = dayjs(raw)
  return parsed.isValid() ? [parsed, parsed] : null
}

/** 일반 등록 폼 템플릿 관리 시안(12934:675 · 12935:682) — 입력 폭 240 */
const GENERAL_TEMPLATE_FIELD_WIDTH = 240

function ScheduleDetailAssignmentInputs({
  value,
  onChange,
  templateDesign = false,
  untouched = false,
}: {
  value: ScheduleEventAssignmentValue
  onChange: (next: ScheduleEventAssignmentValue) => void
  /** 일반 등록 폼 + 템플릿 관리 — 라디오 미선택 시작 · 제출 기한 240 (등록·상세는 기존) */
  templateDesign?: boolean
  /** 해당 세부 일정 과제 설정 overlay가 아직 없음 */
  untouched?: boolean
}) {
  const appliedSurfaceRange = parseEducationScheduleLineToRange(value.period)
  const radioValue = templateDesign && untouched ? '' : value.enabled ? 'yes' : 'no'

  return (
    <div className="detail-info-form-inputs-wrapper detail-info-form-inputs-wrapper-no-gap program-registration-paragraph__assignment-row">
      <CmsRadioGroup
        size="medium"
        value={radioValue}
        onChange={e => {
          const enabled = e.target.value === 'yes'
          onChange({
            enabled,
            period: enabled ? value.period : '',
          })
        }}
      >
        <CmsRadio size="medium" value="yes">있음</CmsRadio>
        <CmsRadio size="medium" value="no">없음</CmsRadio>
      </CmsRadioGroup>
      <DetailInfoForm.InputsSeparator />
      <ParagraphDatePicker inputSize="small"
        mode="single"
        presetMode="period"
        customizable={false}
        suppressAutoTodayWhenEmpty
        disabled={!value.enabled}
        value={appliedSurfaceRange?.[0] ?? null}
        onChange={() => {}}
        appliedSurfaceRange={appliedSurfaceRange}
        appliedSurfaceWithTime={Boolean(
          appliedSurfaceRange && educationScheduleRangeHasClock(appliedSurfaceRange)
        )}
        onRangeChange={([start, end]) => {
          onChange({
            enabled: true,
            period: formatEducationScheduleLineFromRange([start, end]),
          })
        }}
        width={templateDesign ? GENERAL_TEMPLATE_FIELD_WIDTH : 360}
        placeholder="제출 기한을 설정해 주세요"
      />
    </div>
  )
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function groupLetter(index: number): string {
  return String.fromCharCode('A'.charCodeAt(0) + index)
}

type ScheduleGroupTimeSlot = EducationScheduleGroupTimeSlot | null

function ScheduleCurriculumGroupTimeRow({
  groupLetter,
  showGroupLabel,
  timePlaceholder = '시간 선택',
  slot,
  onChange,
  onDelete,
}: {
  groupLetter: string
  showGroupLabel: boolean
  timePlaceholder?: string
  slot: ScheduleGroupTimeSlot
  onChange: (value: EducationScheduleGroupTimeSlot | null) => void
  onDelete?: () => void
}) {
  const initialTimeRange = useMemo((): [Dayjs, Dayjs] | null => {
    const start = parseEducationScheduleClock(slot?.startTime, dayjs())
    const end = parseEducationScheduleClock(slot?.endTime, dayjs())
    if (!start || !end) return null
    return [start, end]
  }, [slot?.startTime, slot?.endTime])

  return (
    <div className="program-registration-schedule-curriculum__time-group">
      {showGroupLabel ? `그룹 ${groupLetter}` : null}
      <div className="program-registration-schedule-curriculum__time-group-control">
        <ParagraphTimePicker inputSize="small"
          endTimeAlwaysOn
          placeholder={timePlaceholder}
          width={200}
          value={initialTimeRange?.[0] ?? null}
          initialTimeRange={initialTimeRange}
          onTimeRangeChange={([start, end]) => {
            onChange({
              startTime: start.format('HH:mm'),
              endTime: end.format('HH:mm'),
            })
          }}
        />
        {onDelete ? (
          <ItemDeleteButton
            className="item-delete-button"
            aria-label={`그룹 ${groupLetter} 삭제`}
            onClick={event => {
              event.stopPropagation()
              onDelete()
            }}
          />
        ) : null}
      </div>
    </div>
  )
}

export type ProgramRegistrationEducationScheduleCurriculumParagraphProps = {
  scheduleDetailCount: number
  onDeleteScheduleCurriculumDetail: (detailIndex: number) => void
  scheduleGroupCount: number
  onDeleteScheduleCurriculumGroup: (groupIndex: number) => void
  /** 프로그램 유형 설정에서 IPS 유형이「일정 별 상이」일 때만 (단일·일부 복수 조합) 세부 일정 하단에 IPS 행 */
  ipsPerSchedule?: boolean
  sessionRoundType: ProgramRegistrationSessionRoundType
  participantIndividual: boolean
  participantOrganization: boolean
  educationFormScheduleDetail: ProgramRegistrationScheduleDetailKind
  participationScheduleDetail: ProgramRegistrationScheduleDetailKind
  ipsScheduleDetail: ProgramRegistrationScheduleDetailKind
  /** 카드 헤더「사전 교육」ON이면 일정 앞에 사전 교육 블록을 두고, 그 블록의 IPS만 Prepare로 고정 */
  scheduleCurriculumPreEducation?: boolean
  /** 사전 교육/교육 연수 블록 헤딩 라벨 (기본: 사전 교육) */
  preEducationBlockLabel?: string
  /**
   * prepend: 별도 사전교육 블록을 앞에 추가 (일반 기본)
   * replaceFirst: 첫 세부/행사 일정을 연수로 치환 (교육받은 교사)
   */
  preEducationDisplayMode?: 'prepend' | 'replaceFirst'
  /** 교육받은 교사 — 과제 설정 비노출 (교육일지와 구분) */
  hideAssignmentSettings?: boolean
  /** 교육받은 교사 일정형+복수 — 행사별 날짜는 단일 날짜만 허용 */
  directScheduleEventDateOnly?: boolean
  /** 일반 등록·참여자 <개인> — 교육 진행 장소(일정 별 상이 시 블록 최하단) */
  educationPlaceEnabled?: boolean
  /**
   * 일반 프로그램 등록 폼(템플릿 관리·등록 위저드) — 시안 라벨·placeholder 문구.
   * 생략 시(교육받은 교사) 기존 문구 그대로.
   */
  generalDesignCopy?: boolean
}

/** 일반 프로그램 등록 폼 시안 문구 (generalDesignCopy) */
const GENERAL_DESIGN_COPY = {
  eventNamePlaceholder: '행사 일정명을 작성해 주세요',
  detailNamePlaceholder: '세부 일정명을 작성해 주세요',
  timePlaceholder: '시간을 선택해 주세요',
  progressSchedulePlaceholder: '일정을 선택해 주세요',
} as const

export function ProgramRegistrationEducationScheduleCurriculumParagraph({
  scheduleDetailCount,
  onDeleteScheduleCurriculumDetail,
  scheduleGroupCount,
  onDeleteScheduleCurriculumGroup,
  ipsPerSchedule = false,
  sessionRoundType,
  participantIndividual,
  participantOrganization,
  educationFormScheduleDetail,
  participationScheduleDetail,
  ipsScheduleDetail,
  scheduleCurriculumPreEducation = false,
  preEducationBlockLabel = PRE_EDUCATION_SCHEDULE_LABEL,
  preEducationDisplayMode = 'prepend',
  hideAssignmentSettings = false,
  directScheduleEventDateOnly = false,
  educationPlaceEnabled = false,
  generalDesignCopy = false,
}: ProgramRegistrationEducationScheduleCurriculumParagraphProps) {
  // 일반 등록 폼 + 템플릿 관리에서만 시안 폭·라디오 미선택·IPS 미선택 시작. 교육받은 교사·등록·상세는 기존
  const isTemplateManagementScreen = useIsTemplateManagementScreen()
  const generalTemplateDesign = generalDesignCopy && isTemplateManagementScreen
  /** 템플릿 관리·일반 등록 위저드 — 일정별 교육 형태·참여 방식을 미선택으로 시작한다(위저드는 필수 검사로 막는다) */
  const isGeneralWizard = useIsGeneralRegistrationWizard()
  const startsUnselected = generalTemplateDesign || isGeneralWizard
  const [educationPlaceScheduleDetail] = useProgramRegistrationOverlayKv<string>(
    REGISTRATION_WIZARD_EDUCATION_PLACE_SCHEDULE_DETAIL_KEY,
    'common'
  )
  const showEducationPlacePerSchedule =
    educationPlaceEnabled && educationPlaceScheduleDetail === 'perSchedule'
  const educationPlaceRecordKey = educationPlaceRecordKeyOf('scheduleDetail')
  const [educationPlaceRecord] = useProgramRegistrationOverlayKv<Record<number, string>>(
    educationPlaceRecordKey,
    EMPTY_EDUCATION_PLACE_RECORD
  )
  const handleEducationPlaceChange = (index: number, next: string) => {
    updateProgramRegistrationOverlayKey<Record<number, string>>(educationPlaceRecordKey, prev => ({
      ...(prev ?? {}),
      [index]: next,
    }))
  }
  const replaceFirstTraining =
    scheduleCurriculumPreEducation && preEducationDisplayMode === 'replaceFirst'
  const prependTraining = scheduleCurriculumPreEducation && preEducationDisplayMode === 'prepend'
  const detailCount = Math.max(1, scheduleDetailCount)
  const groupCount =
    sessionRoundType === 'multi'
      ? 1
      : Math.min(
          Math.max(1, scheduleGroupCount),
          PROGRAM_REGISTRATION_SCHEDULE_CURRICULUM_MAX_GROUP_COUNT
        )
  const multiAllPer = shouldUseScheduleEventBlockLayout({
    sessionRound: sessionRoundType,
    participantOrganization,
    educationFormScheduleDetail,
    participationScheduleDetail,
    ipsScheduleDetail,
  })

  const [ipsByDetailIndex] = useProgramRegistrationOverlayKv<
    Record<number, ProgramRegistrationIpsTypeValue>
  >('generalRegistration.educationScheduleCurriculum.ipsByDetailIndex', {})

  const [scheduleDateByDetail] = useProgramRegistrationOverlayKv<Record<number, string | null>>(
    'generalRegistration.educationScheduleCurriculum.scheduleDateByDetailIso',
    {}
  )

  const [assignmentByDetail] = useProgramRegistrationOverlayKv<
    Record<number, ScheduleEventAssignmentValue>
  >('generalRegistration.educationScheduleCurriculum.assignmentByDetail', {})

  const [groupTimeByDetail] = useProgramRegistrationOverlayKv<
    Record<number, Array<ScheduleGroupTimeSlot>>
  >(GENERAL_REGISTRATION_OVERLAY_GROUP_TIMES_KEY, {})

  const [educationFormByDetail] = useProgramRegistrationOverlayKv<Record<number, string>>(
    'generalRegistration.educationScheduleCurriculum.educationFormByDetail',
    {}
  )

  const [participationByDetail] = useProgramRegistrationOverlayKv<Record<number, string>>(
    'generalRegistration.educationScheduleCurriculum.participationByDetail',
    {}
  )
  // 블록 제목 표시만 「사전 교육」 — overlay 기본 일정명은 preEducationBlockLabel 그대로 기록한다.
  // 교육받은 교사 — 일정명 데이터는 「교육 연수」(BE SoT) 그대로, 블록 제목만 「교사 연수」(QA 2026-11-13 교육받은 교사 #6)
  const preEducationHeadingLabel =
    preEducationBlockLabel === TRAINED_TEACHER_TRAINING_SCHEDULE_NAME
      ? TEACHER_TRAINING_BLOCK_LABEL
      : toPreEducationHeadingLabel(preEducationBlockLabel)
  // UI 기본 일정명을 overlay에 기록 — 미터치 시에도 등록 완료·검증에 반영
  useEffect(() => {
    if (!scheduleCurriculumPreEducation) return
    updateProgramRegistrationOverlayKey<string>(SCHEDULE_PRE_EDUCATION_NAME_KEY, prev =>
      typeof prev === 'string' && prev.trim() ? prev : preEducationBlockLabel
    )
  }, [preEducationBlockLabel, scheduleCurriculumPreEducation])
  // 사전 교육 교육 형태 — 라디오 표시 기본값(online)을 overlay에 기록. 미터치 시 payload 누락 방지
  useEffect(() => {
    // 템플릿 관리(일반)·일반 등록 위저드: 사전 교육 교육 형태 미선택 — 기본값을 기록하지 않음
    if (startsUnselected) return
    if (!prependTraining) return
    updateProgramRegistrationOverlayKey<Record<number, string>>(
      'generalRegistration.educationScheduleCurriculum.educationFormByDetail',
      prev =>
        prev?.[PRE_EDUCATION_DETAIL_INDEX]
          ? prev
          : { ...(prev ?? {}), [PRE_EDUCATION_DETAIL_INDEX]: 'online' }
    )
  }, [startsUnselected, prependTraining])

  const setIpsForDetail = (detailIndex: number, next: ProgramRegistrationIpsTypeValue) => {
    updateProgramRegistrationOverlayKey<Record<number, ProgramRegistrationIpsTypeValue>>(
      'generalRegistration.educationScheduleCurriculum.ipsByDetailIndex',
      prev => ({ ...(prev ?? {}), [detailIndex]: next })
    )
  }

  const ipsTypeValueForDetail = (
    detailIndex: number,
    locked = false
  ): ProgramRegistrationIpsTypeValue =>
    locked
      ? PROGRAM_REGISTRATION_IPS_PREPARE_NONE_DEFAULT
      : (ipsByDetailIndex[detailIndex] ??
        // 템플릿 관리(일반) 시안(12800:303159 · 14858:605197): 세부 일정 IPS는 미선택 표시
        (generalTemplateDesign
          ? GENERAL_TEMPLATE_EMPTY_IPS
          : PROGRAM_REGISTRATION_IPS_PREPARE_NONE_DEFAULT))

  const setIpsForDetailUnlessLocked = (
    detailIndex: number,
    next: ProgramRegistrationIpsTypeValue,
    locked = false
  ) => {
    if (locked) return
    setIpsForDetail(detailIndex, next)
  }

  const educationFormForDetail = (detailIndex: number) =>
    educationFormByDetail[detailIndex] ?? (startsUnselected ? '' : 'online')
  const [singleEducationForm] = useProgramRegistrationOverlayKv<string>(
    'generalRegistration.typeSettings.singleEducationForm',
    DEFAULT_REGISTRATION_EDUCATION_FORM
  )
  const [multiCommonEducationForm] = useProgramRegistrationOverlayKv<string>(
    'generalRegistration.typeSettings.multiCommonEducationForm',
    DEFAULT_REGISTRATION_EDUCATION_FORM
  )
  /** 교육 형태 「온라인」 행·사전 교육은 교육 진행 장소 숨김·필수 제외 */
  const isEducationPlaceVisibleAt = (detailIndex: number, isTrainingDetail: boolean) =>
    showEducationPlacePerSchedule &&
    !isTrainingDetail &&
    isEducationPlaceRowVisible({
      sessionRoundType,
      educationFormScheduleDetail,
      commonEducationForm: resolveEducationPlaceCommonEducationForm({
        sessionRoundType,
        singleEducationForm,
        multiCommonEducationForm,
      }),
      rowEducationForm: educationFormByDetail[detailIndex],
    })
  const participationForDetail = (detailIndex: number) =>
    participationByDetail[detailIndex] ?? (startsUnselected ? '' : 'individual')

  const onEducationFormRadioChange = (detailIndex: number) => (e: RadioChangeEvent) => {
    const nextValue = String(e.target.value)
    updateProgramRegistrationOverlayKey<Record<number, string>>(
      'generalRegistration.educationScheduleCurriculum.educationFormByDetail',
      prev => {
        const next = { ...(prev ?? {}), [detailIndex]: nextValue }
        if (educationFormScheduleDetail === 'perSchedule') {
          patchInstitutionApplicationProgramBridge({
            showPreferredEducationForm: Object.values(next).some(
              value => value === 'participant_selection'
            ),
          })
        }
        return next
      }
    )
  }

  const onParticipationRadioChange = (detailIndex: number) => (e: RadioChangeEvent) => {
    updateProgramRegistrationOverlayKey<Record<number, string>>(
      'generalRegistration.educationScheduleCurriculum.participationByDetail',
      prev => ({ ...(prev ?? {}), [detailIndex]: String(e.target.value) })
    )
  }

  const groupTimeSlot = (detailIndex: number, groupIndex: number): ScheduleGroupTimeSlot =>
    groupTimeByDetail[detailIndex]?.[groupIndex] ?? null

  const setGroupTime = (
    detailIndex: number,
    groupIndex: number,
    value: EducationScheduleGroupTimeSlot | null
  ) => {
    updateProgramRegistrationOverlayKey<Record<number, Array<ScheduleGroupTimeSlot>>>(
      GENERAL_REGISTRATION_OVERLAY_GROUP_TIMES_KEY,
      prev => {
        const base = prev ?? {}
        const nextValues = [...(base[detailIndex] ?? [])]
        while (nextValues.length <= groupIndex) nextValues.push(null)
        nextValues[groupIndex] = value
        return { ...base, [detailIndex]: nextValues }
      }
    )
  }

  const deleteScheduleGroup = (groupIndex: number) => {
    updateProgramRegistrationOverlayKey<Record<number, Array<ScheduleGroupTimeSlot>>>(
      GENERAL_REGISTRATION_OVERLAY_GROUP_TIMES_KEY,
      prev =>
        Object.fromEntries(
          Object.entries(prev ?? {}).map(([detailIndex, values]) => [
            detailIndex,
            values.filter((_, index) => index !== groupIndex),
          ])
        )
    )
    onDeleteScheduleCurriculumGroup(groupIndex)
  }

  const handleDeleteScheduleDetail = (detailIndex: number) => {
    if (detailIndex <= 1) return
    updateProgramRegistrationOverlayKey(
      'generalRegistration.educationScheduleCurriculum.ipsByDetailIndex',
      prev =>
        reindexDetailRecordAfterDelete(
          (prev as Record<number, ProgramRegistrationIpsTypeValue>) ?? {},
          detailIndex
        )
    )
    updateProgramRegistrationOverlayKey(
      'generalRegistration.educationScheduleCurriculum.scheduleDateByDetailIso',
      prev =>
        reindexDetailRecordAfterDelete((prev as Record<number, string | null>) ?? {}, detailIndex)
    )
    updateProgramRegistrationOverlayKey(
      'generalRegistration.educationScheduleCurriculum.assignmentByDetail',
      prev =>
        reindexDetailRecordAfterDelete(
          (prev as Record<number, ScheduleEventAssignmentValue>) ?? {},
          detailIndex
        )
    )
    updateProgramRegistrationOverlayKey(GENERAL_REGISTRATION_OVERLAY_GROUP_TIMES_KEY, prev =>
      reindexDetailRecordAfterDelete(
        (prev as Record<number, Array<ScheduleGroupTimeSlot>>) ?? {},
        detailIndex
      )
    )
    updateProgramRegistrationOverlayKey(
      'generalRegistration.educationScheduleCurriculum.educationFormByDetail',
      prev => reindexDetailRecordAfterDelete((prev as Record<number, string>) ?? {}, detailIndex)
    )
    updateProgramRegistrationOverlayKey(
      'generalRegistration.educationScheduleCurriculum.participationByDetail',
      prev => reindexDetailRecordAfterDelete((prev as Record<number, string>) ?? {}, detailIndex)
    )
    updateProgramRegistrationOverlayKey(
      'generalRegistration.educationScheduleCurriculum.eventNameByDetail',
      prev => reindexDetailRecordAfterDelete((prev as Record<number, string>) ?? {}, detailIndex)
    )
    updateProgramRegistrationOverlayKey<Record<number, string>>(educationPlaceRecordKey, prev =>
      reindexDetailRecordAfterDelete(prev ?? {}, detailIndex)
    )
    onDeleteScheduleCurriculumDetail(detailIndex)
  }

  const perScheduleEducationFormOptions = getProgramRegistrationEducationFormOptions(
    participantOrganization,
    { context: 'perScheduleBlock' }
  )

  const showParticipationMethod = !participantOrganization

  const multiRowPlan =
    sessionRoundType === 'multi'
      ? getProgramRegistrationCurriculumMultiSessionRowPlan(
          educationFormScheduleDetail,
          participationScheduleDetail,
          ipsScheduleDetail
        )
      : null

  const showEducationWithIpsPerBlock = isScheduleEducationAndIpsBothPerSchedule(
    educationFormScheduleDetail,
    ipsScheduleDetail
  )

  const perBlockLayoutPlan = getScheduleDetailPerBlockLayoutPlan(
    sessionRoundType,
    educationFormScheduleDetail,
    ipsScheduleDetail
  )

  const eventExtraPlan = getScheduleEventPerScheduleExtraPlan({
    educationFormScheduleDetail,
    participationScheduleDetail,
    ipsScheduleDetail,
    participantOrganization,
  })

  const assignmentForDetail = (detailIndex: number) =>
    assignmentByDetail[detailIndex] ?? EMPTY_SCHEDULE_EVENT_ASSIGNMENT

  const setAssignmentForDetail = (detailIndex: number, next: ScheduleEventAssignmentValue) => {
    updateProgramRegistrationOverlayKey<Record<number, ScheduleEventAssignmentValue>>(
      'generalRegistration.educationScheduleCurriculum.assignmentByDetail',
      prev => ({ ...(prev ?? {}), [detailIndex]: next })
    )
  }

  const renderEducationFormField = (detailIndex: number, options?: { fullRow?: boolean }) => (
    <DetailInfoForm.Field
      label="교육 형태"
      validationKey={`scheduleCurriculum.educationForm[${detailIndex}]`}
      fullRow={options?.fullRow}
      edit={
        <CmsRadioGroup
          size="medium"
          value={educationFormForDetail(detailIndex)}
          onChange={onEducationFormRadioChange(detailIndex)}
        >
          {perScheduleEducationFormOptions.map(opt => (
            <CmsRadio size="medium" key={opt.value} value={opt.value}>
              {opt.label}
            </CmsRadio>
          ))}
        </CmsRadioGroup>
      }
      view="-"
    />
  )

  const renderParticipationField = (detailIndex: number, options?: { fullRow?: boolean }) => (
    <DetailInfoForm.Field
      label="참여 방식"
      validationKey={`scheduleCurriculum.participation[${detailIndex}]`}
      fullRow={options?.fullRow}
      edit={
        <CmsRadioGroup
          size="medium"
          value={participationForDetail(detailIndex)}
          onChange={onParticipationRadioChange(detailIndex)}
        >
          <CmsRadio size="medium" value="individual">개인</CmsRadio>
          <CmsRadio size="medium" value="team">팀</CmsRadio>
        </CmsRadioGroup>
      }
      view="-"
    />
  )

  const renderEventPerScheduleExtraRows = (detailIndex: number): ReactNode => {
    const assignment = assignmentForDetail(detailIndex)
    const assignmentField = (fullRow: boolean) => (
      <DetailInfoForm.Field
        label="과제 설정"
        validationKey={`scheduleCurriculum.assignment[${detailIndex}]`}
        fullRow={fullRow}
        view={
          <CurriculumAssignmentSettingView
            assignmentEnabled={assignment.enabled}
            assignmentPeriod={assignment.period}
          />
        }
        edit={
          <ScheduleDetailAssignmentInputs
            value={assignment}
            templateDesign={generalTemplateDesign}
            untouched={assignmentByDetail[detailIndex] == null}
            onChange={next => setAssignmentForDetail(detailIndex, next)}
          />
        }
      />
    )
    const isTrainingDetail = replaceFirstTraining && detailIndex === 1
    const showEducation = eventExtraPlan.showEducation
    const showIps = eventExtraPlan.showIps || isTrainingDetail
    const showAssignment = eventExtraPlan.showAssignment && !hideAssignmentSettings

    if (showAssignment) {
      return (
        <IndividualPerScheduleExtraRows
          rows={getIndividualMultiRoundPerScheduleTableRows({
            educationFormScheduleDetail,
            participationScheduleDetail,
            ipsScheduleDetail,
          })}
          renderField={(field, options) => {
            if (field === 'assignment') return assignmentField(options.fullRow)
            if (field === 'education') {
              return renderEducationFormField(detailIndex, { fullRow: options.fullRow })
            }
            if (field === 'ips') {
              return renderIpsFormField(detailIndex, {
                fullRow: options.fullRow,
                layout: options.layout,
                disabled: isTrainingDetail,
              })
            }
            return renderParticipationField(detailIndex, { fullRow: options.fullRow })
          }}
        />
      )
    }

    return (
      <>
        {showEducation && showIps ? (
          <DetailInfoForm.Row type="double">
            {renderEducationFormField(detailIndex)}
            {renderIpsFormField(detailIndex, {
              layout: 'inline',
              disabled: isTrainingDetail,
            })}
          </DetailInfoForm.Row>
        ) : showEducation ? (
          <DetailInfoForm.Row type="single">
            {renderEducationFormField(detailIndex, { fullRow: true })}
          </DetailInfoForm.Row>
        ) : showIps ? (
          <DetailInfoForm.Row type="single">
            {renderIpsFormField(detailIndex, {
              fullRow: true,
              disabled: isTrainingDetail,
            })}
          </DetailInfoForm.Row>
        ) : null}
      </>
    )
  }

  const renderIpsFormField = (
    detailIndex: number,
    options?: { fullRow?: boolean; layout?: 'default' | 'inline'; disabled?: boolean }
  ) => (
    <DetailInfoForm.Field
      label="IPS 유형"
      validationKey={`scheduleCurriculum.ips[${detailIndex}]`}
      fullRow={options?.fullRow}
      edit={
        <ProgramRegistrationIpsTypeFields
          layout={options?.layout}
          value={ipsTypeValueForDetail(detailIndex, options?.disabled)}
          onChange={next => setIpsForDetailUnlessLocked(detailIndex, next, options?.disabled)}
          disabled={options?.disabled}
        />
      }
      view="-"
    />
  )

  const renderPreEducationPerScheduleExtraRows = (): ReactNode => {
    if (eventExtraPlan.showIps) {
      return (
        <DetailInfoForm.Row type="double">
          {renderEducationFormField(PRE_EDUCATION_DETAIL_INDEX)}
          {renderIpsFormField(PRE_EDUCATION_DETAIL_INDEX, {
            layout: 'inline',
            disabled: true,
          })}
        </DetailInfoForm.Row>
      )
    }
    return (
      <DetailInfoForm.Row type="single">
        {renderEducationFormField(PRE_EDUCATION_DETAIL_INDEX, { fullRow: true })}
      </DetailInfoForm.Row>
    )
  }

  const renderPerBlockLayoutRows = (detailIndex: number): ReactNode => {
    if (perBlockLayoutPlan === 'none') return null
    const assignment = assignmentForDetail(detailIndex)
    const showAssignment = !participantOrganization

    if (perBlockLayoutPlan === 'assignment_education_then_ips') {
      if (!showAssignment) {
        return (
          <DetailInfoForm.Row type="double">
            {renderEducationFormField(detailIndex)}
            {renderIpsFormField(detailIndex, { layout: 'inline' })}
          </DetailInfoForm.Row>
        )
      }
      return (
        <>
          <DetailInfoForm.Row type="double">
            <DetailInfoForm.Field
              label="과제 설정"
              validationKey={`scheduleCurriculum.assignment[${detailIndex}]`}
              edit={
                <ScheduleDetailAssignmentInputs
                  value={assignment}
                  templateDesign={generalTemplateDesign}
                  untouched={assignmentByDetail[detailIndex] == null}
                  onChange={next => setAssignmentForDetail(detailIndex, next)}
                />
              }
              view="-"
            />
            {renderEducationFormField(detailIndex)}
          </DetailInfoForm.Row>
          <DetailInfoForm.Row type="single">
            {renderIpsFormField(detailIndex, { fullRow: true })}
          </DetailInfoForm.Row>
        </>
      )
    }

    if (perBlockLayoutPlan === 'assignment_with_education') {
      if (!showAssignment) {
        return (
          <DetailInfoForm.Row type="single">
            {renderEducationFormField(detailIndex, { fullRow: true })}
          </DetailInfoForm.Row>
        )
      }
      return (
        <DetailInfoForm.Row type="double">
          <DetailInfoForm.Field
            label="과제 설정"
            validationKey={`scheduleCurriculum.assignment[${detailIndex}]`}
            edit={
              <ScheduleDetailAssignmentInputs
                value={assignment}
                templateDesign={generalTemplateDesign}
                untouched={assignmentByDetail[detailIndex] == null}
                onChange={next => setAssignmentForDetail(detailIndex, next)}
              />
            }
            view="-"
          />
          {renderEducationFormField(detailIndex)}
        </DetailInfoForm.Row>
      )
    }

    if (perBlockLayoutPlan === 'assignment_with_ips') {
      if (!showAssignment) {
        return (
          <DetailInfoForm.Row type="single">
            {renderIpsFormField(detailIndex, { fullRow: true })}
          </DetailInfoForm.Row>
        )
      }
      return (
        <DetailInfoForm.Row type="double">
          <DetailInfoForm.Field
            label="과제 설정"
            validationKey={`scheduleCurriculum.assignment[${detailIndex}]`}
            edit={
              <ScheduleDetailAssignmentInputs
                value={assignment}
                templateDesign={generalTemplateDesign}
                untouched={assignmentByDetail[detailIndex] == null}
                onChange={next => setAssignmentForDetail(detailIndex, next)}
              />
            }
            view="-"
          />
          {renderIpsFormField(detailIndex, { layout: 'inline' })}
        </DetailInfoForm.Row>
      )
    }

    return null
  }

  const renderParticipationRows = (detailIndex: number): ReactNode => {
    if (sessionRoundType !== 'multi' || multiRowPlan == null) return null

    if (multiRowPlan === 'c_allCommon_piBothPer') {
      if (
        !showParticipationMethod ||
        shouldHideCurriculumParticipationRowForCommonEduPartWithIpsPerSchedule(
          educationFormScheduleDetail,
          participationScheduleDetail,
          ipsScheduleDetail
        )
      ) {
        return null
      }
      return (
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="참여 방식"
            edit={
              <CmsRadioGroup
                size="medium"
                value={participationForDetail(detailIndex)}
                onChange={onParticipationRadioChange(detailIndex)}
              >
                <CmsRadio size="medium" value="individual">개인</CmsRadio>
                <CmsRadio size="medium" value="team">팀</CmsRadio>
              </CmsRadioGroup>
            }
            view="-"
          />
        </DetailInfoForm.Row>
      )
    }

    if (showParticipationMethod && multiRowPlan === 'c_allCommon_piPartPerOnly') {
      return (
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="참여 방식"
            edit={
              <CmsRadioGroup
                size="medium"
                value={participationForDetail(detailIndex)}
                onChange={onParticipationRadioChange(detailIndex)}
              >
                <CmsRadio size="medium" value="individual">개인</CmsRadio>
                <CmsRadio size="medium" value="team">팀</CmsRadio>
              </CmsRadioGroup>
            }
            view="-"
          />
        </DetailInfoForm.Row>
      )
    }

    if (
      multiRowPlan === 'p_eduPer_piAnyPer' &&
      participationScheduleDetail === 'perSchedule' &&
      showParticipationMethod
    ) {
      if (showEducationWithIpsPerBlock) {
        return (
          <DetailInfoForm.Row type="single">
            <DetailInfoForm.Field
              label="참여 방식"
              edit={
                <CmsRadioGroup
                  size="medium"
                  value={participationForDetail(detailIndex)}
                  onChange={onParticipationRadioChange(detailIndex)}
                >
                  <CmsRadio size="medium" value="individual">개인</CmsRadio>
                  <CmsRadio size="medium" value="team">팀</CmsRadio>
                </CmsRadioGroup>
              }
              view="-"
            />
          </DetailInfoForm.Row>
        )
      }

      if (educationFormScheduleDetail === 'perSchedule') {
        return (
          <DetailInfoForm.Row type="double">
            {renderEducationFormField(detailIndex)}
            <DetailInfoForm.Field
              label="참여 방식"
              edit={
                <CmsRadioGroup
                  size="medium"
                  value={participationForDetail(detailIndex)}
                  onChange={onParticipationRadioChange(detailIndex)}
                >
                  <CmsRadio size="medium" value="individual">개인</CmsRadio>
                  <CmsRadio size="medium" value="team">팀</CmsRadio>
                </CmsRadioGroup>
              }
              view="-"
            />
          </DetailInfoForm.Row>
        )
      }
    }

    return null
  }

  const renderGroupTimeField = (detailIndex: number) => (
    <div className="program-registration-schedule-curriculum__time-groups">
      {Array.from({ length: groupCount }, (_, gi) => {
        const letter = groupLetter(gi)
        return (
          <Fragment key={`${detailIndex}-${letter}`}>
            {gi > 0 ? <DetailInfoForm.InputsSeparator /> : null}
            <ScheduleCurriculumGroupTimeRow
              groupLetter={letter}
              showGroupLabel={groupCount > 1}
              timePlaceholder={generalDesignCopy ? GENERAL_DESIGN_COPY.timePlaceholder : undefined}
              slot={groupTimeSlot(detailIndex, gi)}
              onChange={value => setGroupTime(detailIndex, gi, value)}
              onDelete={gi > 0 ? () => deleteScheduleGroup(gi) : undefined}
            />
          </Fragment>
        )
      })}
    </div>
  )

  const renderDetailDeleteButton = (detailIndex: number, label: string) =>
    detailIndex > 1 ? (
      <ItemDeleteButton
        className="item-delete-button program-registration-curriculum__session-delete"
        aria-label={`${label} 삭제`}
        onClick={event => {
          event.stopPropagation()
          handleDeleteScheduleDetail(detailIndex)
        }}
      />
    ) : null

  const renderEventProgressScheduleField = (detailIndex: number) => {
    const scheduleRange = overlayScheduleToRange(scheduleDateByDetail[detailIndex])
    const scheduleHasClock = Boolean(scheduleRange && educationScheduleRangeHasClock(scheduleRange))
    return (
      <div className="detail-info-form-inputs-wrapper-no-gap">
        <EducationProgressScheduleDatePicker
          participantIndividual={participantIndividual}
          participantOrganization={participantOrganization}
          programType="schedule"
          sessionRound={sessionRoundType}
          directEventDateOnly={directScheduleEventDateOnly}
          width={generalTemplateDesign ? GENERAL_TEMPLATE_FIELD_WIDTH : undefined}
          placeholder={
            generalDesignCopy ? GENERAL_DESIGN_COPY.progressSchedulePlaceholder : undefined
          }
          value={scheduleRange?.[0] ?? null}
          appliedSurfaceRange={educationScheduleAppliedSurfaceRange(scheduleRange)}
          appliedSurfaceWithTime={scheduleHasClock}
          onChange={() => {}}
          onRangeChange={([start, end]) =>
            updateProgramRegistrationOverlayKey<Record<number, string | null>>(
              'generalRegistration.educationScheduleCurriculum.scheduleDateByDetailIso',
              prev => ({
                ...(prev ?? {}),
                [detailIndex]: formatEducationScheduleLineFromRange([start, end]),
              })
            )
          }
        />
      </div>
    )
  }

  const renderPreEducationEventBlock = () =>
    prependTraining ? (
      <div key="pre-education" className="program-registration-schedule-curriculum__block">
        <div className="program-registration-schedule-curriculum__session-heading">
          ■ {preEducationHeadingLabel}
        </div>
        <div className="program-registration-curriculum__session-row">
          <div className="program-registration-schedule-curriculum__session-panel">
            <DetailInfoForm
              title="교육 진행 (일정형)"
              hideHeader
              mode="edit"
              className="program-registration-paragraph"
            >
              <DetailInfoForm.Row type="double">
                <DetailInfoForm.Field
                  label="일정명"
                  validationKey="scheduleCurriculum.preEducationName"
                  edit={
                    <SchedulePreEducationNameInput
                      fallback={preEducationBlockLabel}
                      templateDesign={generalTemplateDesign}
                      placeholder={
                        generalDesignCopy ? GENERAL_DESIGN_COPY.eventNamePlaceholder : undefined
                      }
                    />
                  }
                  view="-"
                />
                <DetailInfoForm.Field
                  label="진행 일정"
                  validationKey="scheduleCurriculum.preEducationScheduleDate"
                  edit={renderEventProgressScheduleField(PRE_EDUCATION_DETAIL_INDEX)}
                  view="-"
                />
              </DetailInfoForm.Row>
              {renderPreEducationPerScheduleExtraRows()}
            </DetailInfoForm>
          </div>
        </div>
      </div>
    ) : null

  if (multiAllPer) {
    const showEventHeadings = detailCount > 1 || scheduleCurriculumPreEducation
    return (
      <>
        {renderPreEducationEventBlock()}
        {Array.from({ length: detailCount }, (_, i) => {
          const n = i + 1
          const isTrainingDetail = replaceFirstTraining && n === 1
          const eventHeading = isTrainingDetail ? preEducationHeadingLabel : `행사 일정 ${pad2(n)}`
          return (
            <div key={n} className="program-registration-schedule-curriculum__block">
              {showEventHeadings || isTrainingDetail ? (
                <div className="program-registration-schedule-curriculum__session-heading">
                  ■ {eventHeading}
                </div>
              ) : null}
              <div className="program-registration-curriculum__session-row">
                <div className="program-registration-schedule-curriculum__session-panel">
                  <DetailInfoForm
                    title="교육 진행 (일정형)"
                    hideHeader
                    mode="edit"
                    className="program-registration-paragraph"
                  >
                    <DetailInfoForm.Row type="double">
                      <DetailInfoForm.Field
                        label="일정명"
                        validationKey={`scheduleCurriculum.eventName[${n}]`}
                        edit={
                          <ScheduleEventNameInput
                            detailIndex={n}
                            disabled={isTrainingDetail}
                            placeholder={
                              generalDesignCopy
                                ? GENERAL_DESIGN_COPY.eventNamePlaceholder
                                : '행사 일정명을 작성하세요'
                            }
                            forcedValue={isTrainingDetail ? preEducationBlockLabel : undefined}
                          />
                        }
                        view="-"
                      />
                      <DetailInfoForm.Field
                        label="진행 일정"
                        validationKey={`scheduleCurriculum.scheduleDate[${n}]`}
                        edit={renderEventProgressScheduleField(n)}
                        view="-"
                      />
                    </DetailInfoForm.Row>
                    {renderEventPerScheduleExtraRows(n)}
                    {isEducationPlaceVisibleAt(n, isTrainingDetail) ? (
                      <ProgramRegistrationEducationPlacePerScheduleRow
                        kind="scheduleDetail"
                        index={n}
                        value={educationPlaceRecord[n] ?? ''}
                        onChange={handleEducationPlaceChange}
                      />
                    ) : null}
                  </DetailInfoForm>
                </div>
                {isTrainingDetail ? null : renderDetailDeleteButton(n, `행사 일정 ${pad2(n)}`)}
              </div>
            </div>
          )
        })}
      </>
    )
  }

  const isSingleRound = sessionRoundType === 'single'

  return (
    <>
      {renderPreEducationEventBlock()}
      {Array.from({ length: detailCount }, (_, i) => {
        const n = i + 1
        const isTrainingDetail = replaceFirstTraining && n === 1
        const detailHeading = isTrainingDetail ? preEducationHeadingLabel : `세부 일정 ${pad2(n)}`
        return (
          <div key={n} className="program-registration-schedule-curriculum__block">
            {detailCount > 1 || scheduleCurriculumPreEducation || isTrainingDetail ? (
              <div className="program-registration-schedule-curriculum__session-heading">
                ■ {detailHeading}
              </div>
            ) : null}
            <div className="program-registration-curriculum__session-row">
              <div className="program-registration-schedule-curriculum__session-panel">
                <DetailInfoForm
                  title="교육 진행 (일정형)"
                  hideHeader
                  mode="edit"
                  className="program-registration-paragraph"
                >
                  <DetailInfoForm.Row type="single">
                    <DetailInfoForm.Field
                      // 일반 시안: 그룹 수와 관계없이「일정명」. 그 외 유형은 기존 분기 유지
                      label={generalDesignCopy || groupCount > 1 ? '일정명' : '일정 상세'}
                      validationKey={`scheduleCurriculum.eventName[${n}]`}
                      fullRow
                      edit={
                        <ScheduleEventNameInput
                          detailIndex={n}
                          disabled={isTrainingDetail}
                          placeholder={
                            generalDesignCopy
                              ? GENERAL_DESIGN_COPY.detailNamePlaceholder
                              : groupCount > 1
                                ? '세부 일정명을 작성하세요'
                                : '일정 상세 내용을 작성하세요'
                          }
                          forcedValue={isTrainingDetail ? preEducationBlockLabel : undefined}
                        />
                      }
                      view="-"
                    />
                  </DetailInfoForm.Row>
                  <DetailInfoForm.Row type="single">
                    <DetailInfoForm.Field
                      label="진행 시간"
                      validationKey={`scheduleCurriculum.groupTimes[${n}]`}
                      fullRow
                      edit={renderGroupTimeField(n)}
                      view="-"
                    />
                  </DetailInfoForm.Row>
                  {isSingleRound && (ipsPerSchedule || isTrainingDetail) ? (
                    <DetailInfoForm.Row type="single">
                      {renderIpsFormField(n, {
                        fullRow: true,
                        disabled: isTrainingDetail,
                      })}
                    </DetailInfoForm.Row>
                  ) : null}
                  {!isSingleRound ? (
                    <>
                      {renderPerBlockLayoutRows(n)}
                      {renderParticipationRows(n)}
                    </>
                  ) : null}
                  {isEducationPlaceVisibleAt(n, isTrainingDetail) ? (
                    <ProgramRegistrationEducationPlacePerScheduleRow
                      kind="scheduleDetail"
                      index={n}
                      value={educationPlaceRecord[n] ?? ''}
                      onChange={handleEducationPlaceChange}
                    />
                  ) : null}
                </DetailInfoForm>
              </div>
              {isTrainingDetail ? null : renderDetailDeleteButton(n, `세부 일정 ${pad2(n)}`)}
            </div>
          </div>
        )
      })}
    </>
  )
}
