import { useEffect, useMemo, useRef, useState, useCallback, useSyncExternalStore } from 'react'
import {
  getRecruitTypedInterviewBridgeGeneration,
  subscribeRecruitTypedInterviewBridge,
} from '@/features/program/shared/lib/recruit-typed-interview-record-bridge'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import type { VolunteerInterviewScheduleEditSeed } from '@/features/program/shared/lib/volunteer-interview-schedule-edit-seed'
import { createDefaultUnavailableDatesExclusionState } from '@/features/template/ui/form-set/shared/unavailable-dates-exclusion'
import type { UnavailableDatesExclusionState } from '@/features/template/ui/form-set/shared/unavailable-dates-exclusion'
import { VolunteerInterviewApplicantScheduleParagraph } from '@/features/template/ui/form-set/application-form/volunteer/paragraphs/volunteer-interview-applicant-schedule-paragraph'
import { ParagraphChip } from '@/features/template/ui/shared/paragraph-chip'
import { ParagraphDatePicker } from '@/features/template/ui/shared/paragraph-date-picker'
import { ParagraphTimePicker } from '@/features/template/ui/shared/paragraph-time-picker'
import {
  INTERVIEW_TIME_DEFAULT_START,
  interviewTimeMinuteStep,
} from '@/features/template/ui/form-set/application-form/volunteer/lib/interview-time-picker-options'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import { CmsRadio, CmsRadioGroup } from '@/shared/ui/cms-radio'
import { UnavailableDatesBulkExclusionsRow } from '@/features/template/ui/form-set/shared/unavailable-dates-bulk-exclusions-row'
import { ItemDeleteButton } from '@/features/template/ui/shared/item-delete-button'
import {
  listVolunteerInterviewExceptionBlockIds,
  persistMissingVolunteerInterviewOverlayDefaults,
  nextVolunteerInterviewExceptionBlockKeys,
  removeVolunteerInterviewExceptionBlock,
  updateVolunteerInterviewOverlayKey,
  readVolunteerInterviewLiveRecord,
  useVolunteerInterviewOverlayKv,
  type VolunteerInterviewOverlayStore,
} from '@/features/template/ui/form-set/application-form/volunteer/lib/interview-schedule-overlay-sync'
import { buildVolunteerInterviewOverlayKey } from '@/features/template/ui/form-set/application-form/volunteer/lib/interview-schedule-overlay-keys'
import {
  buildInterviewProtectedTimeAllow,
  interviewDateKey,
  interviewProtectedSlotLabel,
  interviewRecurringExclusionLocks,
  splitInterviewProtectedSlotsByBlock,
  type InterviewProtectedSlot,
} from '@/features/template/ui/form-set/application-form/volunteer/lib/interview-protected-slots'
import { getPublicHolidayDateKeysForSchedule } from '@/features/program/ujat/ui/detail-modal/application-volunteer/screening/interview-assign/schedule-utils'
import { usePublicHolidayDateKeysByYears } from '@/shared/components/calendar/lib/use-calendar-mini-public-holidays'
import { useGeneralRecruitOverlayKv } from '@/features/template/ui/form-set/recruit-form/shared/general-recruit-overlay-sync'
import { useCmsAlert } from '@/shared/ui'
import { useIsGeneralRegistrationWizard } from '@/features/template/context/general-registration-wizard-context'
import { useIsTemplateManagementScreen } from '@/features/template/ui/template-management/detail-view-mode-context'
import {
  isOutsideInclusiveLocalDayRange,
  resolveInterviewCalendarDayBounds,
} from '@/features/template/ui/form-set/shared/unavailable-dates-calendar-range'
import './volunteer-interview-available-schedule-paragraph.css'

type InterviewTimeUnit = '15' | '30' | '60'

type InterviewTimeSlot = {
  key: string
  label: string
}

type RecruitInterviewRangeSeal = { start: string; end: string } | null

/** 일반 개인 참여자 모집 면접 일정 overlay 네임스페이스(예외 블록은 `.exception.<id>` 하위) */
const PARTICIPANT_RECRUIT_INTERVIEW_NAMESPACE = 'recruit.individual.interview'

function isParticipantRecruitInterviewNamespace(namespace: string | undefined): boolean {
  const ns = namespace?.trim() ?? ''
  return (
    ns === PARTICIPANT_RECRUIT_INTERVIEW_NAMESPACE ||
    ns.startsWith(`${PARTICIPANT_RECRUIT_INTERVIEW_NAMESPACE}.`)
  )
}

function slotLabelFromKey(key: string): string | null {
  const match = /^(\d+)-(\d+)$/.exec(key.trim())
  if (!match) return null
  const start = dayjs(Number(match[1]))
  const end = dayjs(Number(match[2]))
  if (!start.isValid() || !end.isValid()) return null
  return `${start.format('HH:mm')} ~ ${end.format('HH:mm')}`
}

function remapSelectedSlotKeys(prev: string[], slots: InterviewTimeSlot[]): string[] {
  if (slots.length === 0) return prev
  const byKey = new Set(slots.map(slot => slot.key))
  const byLabel = new Map(slots.map(slot => [slot.label, slot.key]))
  const next: string[] = []
  const seen = new Set<string>()
  for (const key of prev) {
    const remapped = byKey.has(key) ? key : byLabel.get(slotLabelFromKey(key) ?? '')
    if (!remapped || seen.has(remapped)) continue
    seen.add(remapped)
    next.push(remapped)
  }
  return next
}

function buildInterviewTimeSlots(
  range: [Dayjs, Dayjs] | null,
  unit: InterviewTimeUnit
): InterviewTimeSlot[] {
  if (range == null) return []

  const start = dayjs(range[0])
  const end = dayjs(range[1])
  if (!start.isValid() || !end.isValid()) return []

  const minutes = Number(unit)
  const slots: InterviewTimeSlot[] = []
  let cursor = start

  while (slots.length < 96) {
    const next = cursor.add(minutes, 'minute')
    if (next.isAfter(end)) break

    slots.push({
      key: `${cursor.valueOf()}-${next.valueOf()}`,
      label: `${cursor.format('HH:mm')} ~ ${next.format('HH:mm')}`,
    })
    cursor = next
  }

  return slots
}

function buildDayjsTimeRange(
  range: VolunteerInterviewScheduleEditSeed['interviewTimeRange']
): [Dayjs, Dayjs] {
  const base = dayjs().startOf('day')
  const start = base.hour(range.startHour).minute(range.startMinute).second(0)
  const end = base.hour(range.endHour).minute(range.endMinute).second(0)
  return [start, end]
}

function coerceDayjs(value: unknown): Dayjs | null {
  if (value == null) return null
  if (dayjs.isDayjs(value)) return value.isValid() ? value : null
  const parsed = dayjs(value as string | number | Date)
  return parsed.isValid() ? parsed : null
}

function coerceDayjsRange(value: unknown): [Dayjs, Dayjs] | null {
  if (!Array.isArray(value) || value.length < 2) return null
  const start = coerceDayjs(value[0])
  const end = coerceDayjs(value[1])
  if (start == null || end == null) return null
  return [start, end]
}

function exceptionInterviewOverlayNamespace(
  overlayStore: VolunteerInterviewOverlayStore,
  overlayNamespace: string | undefined,
  blockKey: number
): string {
  const base =
    overlayNamespace?.trim() ||
    (overlayStore === 'recruit' ? 'recruit.volunteer.interview' : 'application.volunteer.interview')
  return `${base}.exception.${blockKey}`
}

function VolunteerInterviewScheduleBlock({
  title,
  type,
  commonScheduleSeed,
  onCommonExclusionChange,
  overlayStore = 'application',
  overlayNamespace,
  interviewRangeSealKey = 'recruit.volunteer.interviewRangeSeal',
  freezeUnavailableCalendar = false,
  typedTemplateAuthoring = false,
  interviewPeriodRange: interviewPeriodFromParent,
  formInterviewPeriod,
  protectedSlots,
  blockedDates,
}: {
  /** 예외 일정이 있을 때만 공통 블록에 전달 */
  title?: string
  type: 'common' | 'exception'
  commonScheduleSeed?: VolunteerInterviewScheduleEditSeed
  onCommonExclusionChange?: (state: UnavailableDatesExclusionState) => void
  overlayStore?: VolunteerInterviewOverlayStore
  overlayNamespace?: string
  interviewRangeSealKey?: string
  /** 템플릿 편집 — 진행 불가일 모달 달력 월 이동·선택 고정 */
  freezeUnavailableCalendar?: boolean
  typedTemplateAuthoring?: boolean
  interviewPeriodRange?: [Dayjs, Dayjs] | null
  formInterviewPeriod?: [Dayjs, Dayjs] | null
  /**
   * opt-in: 이 블록에서 신청자가 이미 고른 칸. 있으면 그 칸이 사라지는 조작을 처음부터 막는다
   * (칩·시간 단위 잠금, 시간 범위 제한, 날짜 선택 차단). 없으면 기존 동작.
   */
  protectedSlots?: readonly InterviewProtectedSlot[]
  /** opt-in: 예외 일정 날짜로 고를 수 없는 `YYYY-MM-DD`(신청된 날짜) */
  blockedDates?: ReadonlySet<string>
}) {
  const { showAlert } = useCmsAlert()
  const participantRecruitInterview =
    overlayStore === 'recruit' && isParticipantRecruitInterviewNamespace(overlayNamespace)
  const seed = type === 'common' ? commonScheduleSeed : undefined
  const initialTimeRange = useMemo(
    () => (seed ? buildDayjsTimeRange(seed.interviewTimeRange) : null),
    [seed]
  )

  /** 봉사자 모집 정보「2차 면접 기간」— 진행 불가일·예외 일정 선택 가능 범위 */
  const [interviewRangeSeal] = useGeneralRecruitOverlayKv<RecruitInterviewRangeSeal>(
    interviewRangeSealKey,
    null,
    { typedTemplateAuthoring }
  )
  const applyInterviewPeriodConstraint = overlayStore === 'recruit' && !freezeUnavailableCalendar
  const interviewPeriodRange = useMemo((): [Dayjs, Dayjs] | null => {
    if (!applyInterviewPeriodConstraint) return null
    return resolveInterviewCalendarDayBounds(
      formInterviewPeriod,
      interviewPeriodFromParent,
      interviewRangeSeal
    )
  }, [applyInterviewPeriodConstraint, formInterviewPeriod, interviewPeriodFromParent, interviewRangeSeal])
  const interviewPeriodComplete = interviewPeriodRange != null
  const disableOutsideInterviewPeriod = useCallback(
    (date: Dayjs) => {
      if (!applyInterviewPeriodConstraint) return false
      // 기간 미정일 때 isOutsideInclusiveLocalDayRange(null)은 전일 차단 — 모달 오픈은 canOpen으로 막고 달력은 막지 않음
      if (interviewPeriodRange == null) return false
      return isOutsideInclusiveLocalDayRange(date, interviewPeriodRange)
    },
    [applyInterviewPeriodConstraint, interviewPeriodRange]
  )
  const hasProtectedSlots = (protectedSlots?.length ?? 0) > 0
  /** 공통 블록 진행 불가일 달력 — 이 블록의 신청된 날짜는 고를 수 없다 */
  const protectedOwnDates = useMemo(
    () => new Set((protectedSlots ?? []).map(slot => slot.date)),
    [protectedSlots]
  )
  const withBlockedDates = useCallback(
    (blocked: ReadonlySet<string> | undefined) => {
      const outside = applyInterviewPeriodConstraint ? disableOutsideInterviewPeriod : undefined
      if (blocked == null || blocked.size === 0) return outside
      return (date: Dayjs) => blocked.has(date.format('YYYY-MM-DD')) || (outside?.(date) ?? false)
    },
    [applyInterviewPeriodConstraint, disableOutsideInterviewPeriod]
  )
  const unavailableDisabledDate = useMemo(
    () => withBlockedDates(protectedOwnDates),
    [protectedOwnDates, withBlockedDates]
  )
  const exceptionDisabledDate = useMemo(
    () => withBlockedDates(blockedDates),
    [blockedDates, withBlockedDates]
  )
  // 동기 집합은 교육 기간 공휴일만 담고 있을 수 있어 신청된 날짜의 해를 따로 조회해 함께 본다
  const protectedYearHolidayDateKeys = usePublicHolidayDateKeysByYears(
    [...protectedOwnDates].map(date => dayjs(date).year())
  )
  const recurringExclusionLocks = hasProtectedSlots
    ? interviewRecurringExclusionLocks(
        protectedOwnDates,
        new Set([...getPublicHolidayDateKeysForSchedule(), ...protectedYearHolidayDateKeys])
      )
    : undefined
  const protectedSlotLabels = useMemo(
    () => new Set((protectedSlots ?? []).map(interviewProtectedSlotLabel)),
    [protectedSlots]
  )
  const handleDirectUnavailableModalBlocked = useCallback(() => {
    showAlert({
      title: '진행 불가일 추가 불가',
      content: participantRecruitInterview
        ? '참여자 모집 정보의 2차 면접 기간을 먼저 선택해 주세요.'
        : '봉사자 모집 정보의 2차 면접 기간을 먼저 선택해 주세요.',
    })
  }, [participantRecruitInterview, showAlert])

  const ujatInterviewHalf = overlayNamespace?.includes('.h1.')
    ? 'h1'
    : overlayNamespace?.includes('.h2.')
      ? 'h2'
      : null
  /** 일반 개인 참여자 모집 면접 일정 — 검증 키 루트만 참여자 접두사, 그 외(봉사자·UJAT)는 기존 키 */
  const recruitInterviewKeyRoot = participantRecruitInterview
    ? PARTICIPANT_RECRUIT_INTERVIEW_NAMESPACE
    : 'recruit.volunteer.interview'
  const interviewTimeValidationKey = ujatInterviewHalf
    ? `recruit.volunteer.${ujatInterviewHalf}.interviewSchedule`
    : overlayStore === 'recruit'
      ? [
          `${recruitInterviewKeyRoot}.interviewTimeRange`,
          `${recruitInterviewKeyRoot}.timeUnit`,
          `${recruitInterviewKeyRoot}.selectedSlotKeys`,
        ]
      : undefined
  const exceptionDateValidationKey = ujatInterviewHalf
    ? `recruit.volunteer.${ujatInterviewHalf}.interviewSchedule`
    : overlayStore === 'recruit'
      ? `${recruitInterviewKeyRoot}.exceptionDate`
      : undefined

  const [exceptionDate, setExceptionDate] = useVolunteerInterviewOverlayKv<Dayjs | null>(
    overlayStore,
    'exceptionDate',
    null,
    overlayNamespace
  )
  const [interviewTime, setInterviewTime] = useVolunteerInterviewOverlayKv<Dayjs | null>(
    overlayStore,
    'interviewTime',
    initialTimeRange?.[0] ?? null,
    overlayNamespace
  )
  const [interviewTimeRange, setInterviewTimeRange] = useVolunteerInterviewOverlayKv<
    [Dayjs, Dayjs] | null
  >(overlayStore, 'interviewTimeRange', initialTimeRange, overlayNamespace)
  const isTemplateManagementScreen = useIsTemplateManagementScreen()
  /** 템플릿 관리 모집 폼 시안(5767:39903) — 시간 단위 기본 15분. 그 외 화면은 30분 */
  const defaultTimeUnit: InterviewTimeUnit =
    isTemplateManagementScreen && overlayStore === 'recruit' ? '15' : '30'
  const [timeUnit, setTimeUnit] = useVolunteerInterviewOverlayKv<InterviewTimeUnit>(
    overlayStore,
    'timeUnit',
    seed?.timeUnit ?? defaultTimeUnit,
    overlayNamespace
  )
  const [selectedSlotKeys] = useVolunteerInterviewOverlayKv<string[]>(
    overlayStore,
    'selectedSlotKeys',
    [],
    overlayNamespace
  )
  const [appliedUnavailableDates, setAppliedUnavailableDates] = useVolunteerInterviewOverlayKv<
    string[]
  >(overlayStore, 'appliedUnavailableDates', seed?.appliedUnavailableDates ?? [], overlayNamespace)
  const [exclusionState, setExclusionState] =
    useVolunteerInterviewOverlayKv<UnavailableDatesExclusionState>(
      overlayStore,
      'exclusionState',
      seed
        ? {
            excludeNone: seed.excludeNone,
            excludeSaturday: seed.excludeSaturday,
            excludeSunday: seed.excludeSunday,
            excludeHoliday: seed.excludeHoliday,
          }
        : createDefaultUnavailableDatesExclusionState(),
      overlayNamespace
    )
  const seedSlotsAppliedRef = useRef(false)
  const normalizedInterviewTime = useMemo(() => coerceDayjs(interviewTime), [interviewTime])
  const normalizedExceptionDate = useMemo(() => coerceDayjs(exceptionDate), [exceptionDate])
  const normalizedInterviewTimeRange = useMemo(
    () => coerceDayjsRange(interviewTimeRange) ?? initialTimeRange,
    [interviewTimeRange, initialTimeRange]
  )

  useEffect(() => {
    persistMissingVolunteerInterviewOverlayDefaults({
      store: overlayStore,
      namespace: overlayNamespace,
      typedTemplateAuthoring,
      values: {
        timeUnit,
        exclusionState,
        interviewTime: normalizedInterviewTime,
        interviewTimeRange: normalizedInterviewTimeRange,
        appliedUnavailableDates,
      },
    })
  }, [
    appliedUnavailableDates,
    exclusionState,
    normalizedInterviewTime,
    normalizedInterviewTimeRange,
    overlayNamespace,
    overlayStore,
    timeUnit,
    typedTemplateAuthoring,
  ])
  // 일반 프로그램 등록 위저드만 시안 문구(진행 불가일 선택 팝업) — UJAT·신청 폼은 기존 유지
  const isGeneralWizard = useIsGeneralRegistrationWizard()
  /**
   * 템플릿 관리 봉사자 모집 폼 — 진행 불가일 선택 팝업 시안(5767:40137) 제목·안내 문구,
   * 면접 진행 가능 일정 단락 시안(5767:39903·UJAT 5800:158529) 시간 입력 폭·빈 상태 박스
   */
  const isTemplateRecruitInterviewModalSpec = isTemplateManagementScreen && overlayStore === 'recruit'
  const interviewTimeSlots = useMemo(
    () => buildInterviewTimeSlots(normalizedInterviewTimeRange, timeUnit),
    [normalizedInterviewTimeRange, timeUnit]
  )
  /** 신청된 시간대 칩이 남는 범위만 고를 수 있다(시간 단위는 아래에서 통째로 잠근다) */
  const protectedTimeAllow = useMemo(
    () =>
      protectedSlots && protectedSlots.length > 0
        ? buildInterviewProtectedTimeAllow(protectedSlots, Number(timeUnit))
        : undefined,
    [protectedSlots, timeUnit]
  )

  useEffect(() => {
    updateVolunteerInterviewOverlayKey<string[]>(
      overlayStore,
      'selectedSlotKeys',
      prev => {
        const currentSlots = prev ?? []
        const filtered = remapSelectedSlotKeys(currentSlots, interviewTimeSlots)

        let next: string[]
        if (filtered.length > 0 || interviewTimeSlots.length === 0) {
          next = filtered
        } else if (seed && !seedSlotsAppliedRef.current) {
          const labelSet = new Set(seed.selectedTimeSlotLabels)
          const keys = interviewTimeSlots
            .filter(slot => labelSet.has(slot.label))
            .map(slot => slot.key)
          if (keys.length > 0) {
            seedSlotsAppliedRef.current = true
            next = keys
          } else {
            next = []
          }
        } else {
          next = filtered
        }

        if (
          prev != null &&
          prev.length === next.length &&
          prev.every((key, index) => key === next[index])
        ) {
          return prev
        }
        return next
      },
      overlayNamespace
    )
  }, [interviewTimeSlots, overlayNamespace, overlayStore, seed])

  const handleExclusionChange = (state: UnavailableDatesExclusionState) => {
    setExclusionState(state)
    if (type === 'common') {
      onCommonExclusionChange?.(state)
    }
  }

  useEffect(() => {
    if (type !== 'common') return
    onCommonExclusionChange?.(exclusionState)
  }, [exclusionState, onCommonExclusionChange, type])

  const toggleTimeSlot = (slotKey: string) => {
    updateVolunteerInterviewOverlayKey<string[]>(
      overlayStore,
      'selectedSlotKeys',
      prev =>
        (prev ?? []).includes(slotKey)
          ? (prev ?? []).filter(key => key !== slotKey)
          : [...(prev ?? []), slotKey],
      overlayNamespace
    )
  }

  return (
    <div
      className={
        isTemplateRecruitInterviewModalSpec
          ? 'volunteer-interview-available-schedule__schedule-block volunteer-interview-available-schedule__schedule-block--spec'
          : 'volunteer-interview-available-schedule__schedule-block'
      }
    >
      {title ? (
        <div className="detail-info-form--text-bold volunteer-interview-available-schedule__block-title">
          {title}
        </div>
      ) : null}

      <DetailInfoForm title="면접 진행 가능 일정" hideHeader mode="edit">
        {type === 'common' ? (
          <DetailInfoForm.Row type="single">
            <DetailInfoForm.Field
              label="면접 진행 불가일"
              fullRow
              edit={
                <UnavailableDatesBulkExclusionsRow
                  modalTitle={isTemplateRecruitInterviewModalSpec ? '진행 불가일 선택' : undefined}
                  // 시안 5767:40137 「2026년 03월 24일(화)」·5767:39903 버튼 h36
                  dateLabelFormat={isTemplateRecruitInterviewModalSpec ? 'korean-full' : undefined}
                  addButtonSize={isTemplateRecruitInterviewModalSpec ? 'h36' : undefined}
                  modalUnavailableDescriptionLead={
                    isTemplateRecruitInterviewModalSpec
                      ? '면접 진행이 불가한 날짜를 모두 선택해 주세요.'
                      : isGeneralWizard
                        ? '면접 진행이 불가한 날짜를 모두 선택해 주세요'
                        : '면접 진행 불가한 날짜를 모두 선택해 주세요.'
                  }
                  modalUnavailableDescriptionSecond={
                    isGeneralWizard || isTemplateRecruitInterviewModalSpec
                      ? '선택된 날짜는 사용자가 신청 불가합니다.'
                      : applyInterviewPeriodConstraint
                        ? '2차 면접 기간(봉사자 모집 정보) 안의 날짜만 선택할 수 있습니다. 선택된 날짜는 면접 일정으로 신청할 수 없습니다. 오른쪽 칩(토·일·공휴일 제외)은 요일·공휴일 전체 제외이며, 달력에서 해당 날짜는 클릭할 수 없습니다.'
                        : '선택된 날짜는 면접 일정으로 신청할 수 없습니다.'
                  }
                  appliedDates={appliedUnavailableDates}
                  onApplyDatesChange={setAppliedUnavailableDates}
                  exclusionState={exclusionState}
                  onExclusionChange={handleExclusionChange}
                  defaultExcludeSaturday={seed?.excludeSaturday}
                  defaultExcludeSunday={seed?.excludeSunday}
                  defaultExcludeHoliday={seed?.excludeHoliday}
                  defaultExcludeNone={seed?.excludeNone}
                  freezeCalendarInteraction={freezeUnavailableCalendar}
                  disabledDate={unavailableDisabledDate}
                  lockedRecurringExclusions={recurringExclusionLocks}
                  initialCalendarDate={
                    applyInterviewPeriodConstraint ? (interviewPeriodRange?.[0] ?? null) : undefined
                  }
                  canOpenDirectUnavailableModal={
                    applyInterviewPeriodConstraint ? interviewPeriodComplete : undefined
                  }
                  onDirectUnavailableModalBlocked={
                    applyInterviewPeriodConstraint ? handleDirectUnavailableModalBlocked : undefined
                  }
                />
              }
              view="-"
            />
          </DetailInfoForm.Row>
        ) : (
          <DetailInfoForm.Row type="single">
            <DetailInfoForm.Field
              label="예외 진행 일정"
              validationKey={exceptionDateValidationKey}
              fullRow
              edit={
                <ParagraphDatePicker
                  inputSize="small"
                  mode="single"
                  presetMode="date"
                  value={normalizedExceptionDate}
                  onChange={setExceptionDate}
                  width={240}
                  placeholder="날짜를 선택해 주세요"
                  suppressAutoTodayWhenEmpty
                  disabled={hasProtectedSlots}
                  disabledDate={exceptionDisabledDate}
                />
              }
              view="-"
            />
          </DetailInfoForm.Row>
        )}

        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="면접 진행 가능 시간"
            validationKey={
              type === 'exception' && overlayStore === 'recruit' && ujatInterviewHalf == null
                ? [
                    `${recruitInterviewKeyRoot}.interviewTime`,
                    `${recruitInterviewKeyRoot}.interviewTimeRange`,
                    `${recruitInterviewKeyRoot}.selectedSlotKeys`,
                  ]
                : interviewTimeValidationKey
            }
            fullRow
            edit={
              <div className="detail-info-form-inputs-wrapper">
                <ParagraphTimePicker
                  inputSize="small"
                  value={normalizedInterviewTime}
                  onChange={setInterviewTime}
                  onTimeRangeChange={setInterviewTimeRange}
                  initialTimeRange={normalizedInterviewTimeRange ?? initialTimeRange}
                  width={isTemplateRecruitInterviewModalSpec ? 200 : 240}
                  placeholder="시간을 선택해 주세요"
                  endTimeAlwaysOn
                  defaultStartTime={INTERVIEW_TIME_DEFAULT_START}
                  minuteStep={interviewTimeMinuteStep(timeUnit)}
                  emphasizeActiveMinute
                  isTimeAllowed={protectedTimeAllow}
                />
                <DetailInfoForm.InputsSeparator />
                <CmsRadioGroup
                  size="medium"
                  disabled={hasProtectedSlots}
                  value={timeUnit}
                  onChange={event => setTimeUnit(String(event.target.value) as InterviewTimeUnit)}
                >
                  <CmsRadio size="medium" value="15">
                    15분 단위
                  </CmsRadio>
                  <CmsRadio size="medium" value="30">
                    30분 단위
                  </CmsRadio>
                  <CmsRadio size="medium" value="60">
                    1시간 단위
                  </CmsRadio>
                </CmsRadioGroup>
              </div>
            }
            view="-"
          />
        </DetailInfoForm.Row>
      </DetailInfoForm>

      {isTemplateRecruitInterviewModalSpec && interviewTimeSlots.length === 0 ? (
        /* 시안 빈 상태 — 테두리 박스 하나, 안내 문구 없음 */
        <div className="volunteer-interview-available-schedule__empty volunteer-interview-available-schedule__empty--spec">
          설정된 면접 시간이 없습니다. 면접 시간을 설정해 주세요.
        </div>
      ) : (
        <div className="volunteer-interview-available-schedule__summary">
          <span className="volunteer-interview-available-schedule__summary-hint">
            진행 가능한 시간대를 선택해 주세요. 미선택 된 시간은 사용자가 신청 불가합니다.
          </span>
          {interviewTimeSlots.length > 0 ? (
            <div className="volunteer-interview-available-schedule__time-slots">
              {interviewTimeSlots.map(slot => (
                <ParagraphChip
                  key={slot.key}
                  className="volunteer-interview-available-schedule__time-slot"
                  selected={selectedSlotKeys.includes(slot.key)}
                  disabled={protectedSlotLabels.has(slot.label)}
                  onClick={() => toggleTimeSlot(slot.key)}
                >
                  {slot.label}
                </ParagraphChip>
              ))}
            </div>
          ) : (
            <div className="volunteer-interview-available-schedule__empty">
              설정된 면접 시간이 없습니다. 면접 시간을 설정해 주세요.
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function VolunteerInterviewScheduleTemplateUi({
  exceptionScheduleCount = 0,
  exceptionBlockKeys,
  onRemoveExceptionBlock,
  onExceptionScheduleCountChange,
  commonScheduleSeed,
  onCommonExclusionChange,
  overlayStore = 'application',
  overlayNamespace,
  interviewRangeSealKey,
  freezeUnavailableCalendar = false,
  typedTemplateAuthoring = false,
  interviewPeriodRange,
  formInterviewPeriod,
  protectedInterviewSlots,
}: {
  exceptionScheduleCount?: number
  exceptionBlockKeys?: number[]
  onRemoveExceptionBlock?: (key: number) => void
  /** 「예외 일정 추가」 개수를 화면 블록 수에 맞춘다(삭제·반기 전환 반영). 제어 모드에서는 쓰지 않는다. */
  onExceptionScheduleCountChange?: (count: number) => void
  commonScheduleSeed?: VolunteerInterviewScheduleEditSeed
  onCommonExclusionChange?: (state: UnavailableDatesExclusionState) => void
  overlayStore?: VolunteerInterviewOverlayStore
  overlayNamespace?: string
  interviewRangeSealKey?: string
  freezeUnavailableCalendar?: boolean
  typedTemplateAuthoring?: boolean
  interviewPeriodRange?: [Dayjs, Dayjs] | null
  formInterviewPeriod?: [Dayjs, Dayjs] | null
  protectedInterviewSlots?: readonly InterviewProtectedSlot[]
}) {
  // 초안 복원으로 브리지 레코드가 통째로 바뀌면 저장된 예외 일정 블록을 다시 읽는다.
  const bridgeGeneration = useSyncExternalStore(
    subscribeRecruitTypedInterviewBridge,
    getRecruitTypedInterviewBridgeGeneration,
    getRecruitTypedInterviewBridgeGeneration
  )
  const blockScope = `${overlayStore}|${overlayNamespace ?? ''}${
    overlayStore === 'recruit' ? `|g${bridgeGeneration}` : ''
  }`
  const readSavedBlockKeys = () =>
    listVolunteerInterviewExceptionBlockIds(
      readVolunteerInterviewLiveRecord(overlayStore),
      overlayStore,
      overlayNamespace
    )
  /** keys: 화면 블록 · count: 마지막으로 반영한「예외 일정 추가」개수(부모 값) */
  const [internalBlockState, setInternalBlockState] = useState<{
    scope: string
    keys: number[]
    count: number
  }>(() => ({
    scope: blockScope,
    keys: exceptionBlockKeys != null ? [] : readSavedBlockKeys(),
    count: exceptionScheduleCount,
  }))
  // 블록 계산은 렌더 중 한 곳에서만 한다. 효과(effect) 두 개가 개수를 주고받으면
  // 화면 블록 수 알림이 되돌아온 값을 「추가」로 다시 세어 한 번에 2개씩 생기고, 삭제가 되살아난다.
  if (exceptionBlockKeys == null) {
    if (internalBlockState.scope !== blockScope) {
      // 반기(네임스페이스)가 바뀐 첫 렌더에서 바로 맞춘다. 앞 반기 블록 id로 한 번이라도 그리면
      // 각 블록이 새 반기에 기본값을 써 넣어 빈 예외 일정이 저장 블록으로 남는다.
      setInternalBlockState({
        scope: blockScope,
        keys: readSavedBlockKeys(),
        count: exceptionScheduleCount,
      })
    } else if (internalBlockState.count !== exceptionScheduleCount) {
      const previous = internalBlockState.keys
      // 화면 블록 수를 알린 값이 그대로 돌아온 것이면 추가가 아니다(삭제 반영 포함)
      const keys =
        exceptionScheduleCount === previous.length
          ? previous
          : nextVolunteerInterviewExceptionBlockKeys({
              previous,
              saved: readSavedBlockKeys(),
              count: exceptionScheduleCount,
              scope: blockScope,
              last: { scope: blockScope, count: internalBlockState.count },
            })
      setInternalBlockState({ scope: blockScope, keys, count: exceptionScheduleCount })
    }
  }
  const internalBlockKeys = internalBlockState.scope === blockScope ? internalBlockState.keys : []

  useEffect(() => {
    if (exceptionBlockKeys != null || !onExceptionScheduleCountChange) return
    if (internalBlockKeys.length !== exceptionScheduleCount) {
      onExceptionScheduleCountChange(internalBlockKeys.length)
    }
  }, [exceptionBlockKeys, exceptionScheduleCount, internalBlockKeys.length, onExceptionScheduleCountChange])

  const blockKeys = exceptionBlockKeys ?? internalBlockKeys
  const hasExceptionSchedules = blockKeys.length > 0

  /**
   * 신청 칸을 블록별로 나눈다. 신청된 날짜를 가진 예외 블록은 날짜·삭제가 잠기고,
   * 다른 블록은 신청된 날짜를 고를 수 없어 소유 관계가 편집 중에 바뀌지 않는다.
   */
  const protectedByBlock = useMemo(() => {
    if (protectedInterviewSlots == null) return null
    const record = readVolunteerInterviewLiveRecord(overlayStore)
    const exceptionDateByBlock = new Map(
      blockKeys.map(key => [
        key,
        interviewDateKey(
          record[
            buildVolunteerInterviewOverlayKey(
              overlayStore,
              'exceptionDate',
              exceptionInterviewOverlayNamespace(overlayStore, overlayNamespace, key)
            )
          ]
        ),
      ])
    )
    return {
      ...splitInterviewProtectedSlotsByBlock(protectedInterviewSlots, exceptionDateByBlock),
      appliedDates: new Set(protectedInterviewSlots.map(slot => slot.date)),
    }
  }, [blockKeys, overlayNamespace, overlayStore, protectedInterviewSlots])

  const handleRemoveException = (key: number) => {
    removeVolunteerInterviewExceptionBlock({
      store: overlayStore,
      namespace: overlayNamespace,
      blockKey: key,
    })
    if (onRemoveExceptionBlock) {
      onRemoveExceptionBlock(key)
      return
    }
    setInternalBlockState(prev => ({ ...prev, keys: prev.keys.filter(blockKey => blockKey !== key) }))
  }

  return (
    <div className="volunteer-interview-available-schedule">
      <VolunteerInterviewScheduleBlock
        title={hasExceptionSchedules ? '■ 공통 진행 일정' : undefined}
        type="common"
        commonScheduleSeed={commonScheduleSeed}
        onCommonExclusionChange={onCommonExclusionChange}
        overlayStore={overlayStore}
        overlayNamespace={overlayNamespace}
        interviewRangeSealKey={interviewRangeSealKey}
        freezeUnavailableCalendar={freezeUnavailableCalendar}
        typedTemplateAuthoring={typedTemplateAuthoring}
        interviewPeriodRange={interviewPeriodRange}
        formInterviewPeriod={formInterviewPeriod}
        protectedSlots={protectedByBlock?.common}
      />
      {blockKeys.map((key, index) => {
        const exceptionProtectedSlots = protectedByBlock?.byException.get(key)
        return (
        <div key={key} className="volunteer-interview-available-schedule__exception-row">
          <VolunteerInterviewScheduleBlock
            title={`■ 예외 일정 ${String(index + 1).padStart(2, '0')}`}
            type="exception"
            overlayStore={overlayStore}
            overlayNamespace={exceptionInterviewOverlayNamespace(
              overlayStore,
              overlayNamespace,
              key
            )}
            interviewRangeSealKey={interviewRangeSealKey}
            typedTemplateAuthoring={typedTemplateAuthoring}
            interviewPeriodRange={interviewPeriodRange}
            formInterviewPeriod={formInterviewPeriod}
            protectedSlots={exceptionProtectedSlots}
            blockedDates={protectedByBlock?.appliedDates}
          />
          <div className="volunteer-interview-available-schedule__exception-delete-cell">
            <ItemDeleteButton
              className="item-delete-button"
              aria-label={`예외 일정 ${String(index + 1).padStart(2, '0')} 삭제`}
              disabled={(exceptionProtectedSlots?.length ?? 0) > 0}
              onClick={event => {
                event.stopPropagation()
                handleRemoveException(key)
              }}
            />
          </div>
        </div>
        )
      })}
    </div>
  )
}

/** 봉사자 신청 폼 — 면접 진행 가능 일정 */
export function VolunteerInterviewAvailableScheduleParagraph({
  isTemplateAuthoringMode = false,
  readOnlyPreview = false,
  exceptionScheduleCount = 0,
  exceptionBlockKeys,
  onRemoveExceptionBlock,
  onExceptionScheduleCountChange,
  commonScheduleSeed,
  onCommonExclusionChange,
  overlayStore = 'application',
  overlayNamespace,
  interviewRangeSealKey,
  freezeUnavailableCalendar = false,
  typedTemplateAuthoring = false,
  interviewPeriodRange,
  formInterviewPeriod,
  protectedInterviewSlots,
}: {
  isTemplateAuthoringMode?: boolean
  readOnlyPreview?: boolean
  exceptionScheduleCount?: number
  exceptionBlockKeys?: number[]
  onRemoveExceptionBlock?: (key: number) => void
  onExceptionScheduleCountChange?: (count: number) => void
  commonScheduleSeed?: VolunteerInterviewScheduleEditSeed
  onCommonExclusionChange?: (state: UnavailableDatesExclusionState) => void
  overlayStore?: VolunteerInterviewOverlayStore
  overlayNamespace?: string
  interviewRangeSealKey?: string
  /** 템플릿 관리 화면 — 진행 불가일 모달 달력 샘플 고정 */
  freezeUnavailableCalendar?: boolean
  typedTemplateAuthoring?: boolean
  interviewPeriodRange?: [Dayjs, Dayjs] | null
  formInterviewPeriod?: [Dayjs, Dayjs] | null
  /** opt-in: 신청자가 이미 고른 면접 칸 — 편집기에서 처음부터 잠근다(UJAT 모집 시작 후 수정) */
  protectedInterviewSlots?: readonly InterviewProtectedSlot[]
}) {
  if (isTemplateAuthoringMode && !readOnlyPreview) {
    return (
      <VolunteerInterviewScheduleTemplateUi
        exceptionScheduleCount={exceptionScheduleCount}
        exceptionBlockKeys={exceptionBlockKeys}
        onRemoveExceptionBlock={onRemoveExceptionBlock}
        onExceptionScheduleCountChange={onExceptionScheduleCountChange}
        commonScheduleSeed={commonScheduleSeed}
        onCommonExclusionChange={onCommonExclusionChange}
        overlayStore={overlayStore}
        overlayNamespace={overlayNamespace}
        interviewRangeSealKey={interviewRangeSealKey}
        freezeUnavailableCalendar={freezeUnavailableCalendar}
        typedTemplateAuthoring={typedTemplateAuthoring}
        interviewPeriodRange={interviewPeriodRange}
        formInterviewPeriod={formInterviewPeriod}
        protectedInterviewSlots={protectedInterviewSlots}
      />
    )
  }

  return (
    <VolunteerInterviewApplicantScheduleParagraph
      commonScheduleSeed={commonScheduleSeed}
      readOnlyPreview={readOnlyPreview}
    />
  )
}
