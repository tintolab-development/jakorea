import { useEffect, useMemo, useRef, useState } from 'react'
import fieldDeleteUrl from '@/shared/assets/icons/inputs/delete-20-default.svg'
import type { Dayjs } from 'dayjs'
import type { UjatVolunteerApplicantRow } from '@/features/program/ujat/model/ujat-volunteer-applicant'
import { useProgramRegistrationScheduleTopCalendarHeightSync } from '@/features/template/hooks/use-program-registration-schedule-top-calendar-height-sync'
import { UjatVolunteerInterviewAssignCalendarMini } from './calendar-mini'
import { ParagraphChip } from '@/features/template/ui/shared/paragraph-chip'
import '@/shared/components/calendar/styles/calendar.css'
import '@/shared/components/permission-modal.css'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import { DateTimePickerPopover } from '@/shared/components/date-time-picker-modal'
import {
  getDefaultManualNotifyAt,
  getMinimumManualNotifyAt,
  isFutureNotificationTime,
} from '@/shared/lib/notification-schedule'
import { formatYmdHmWithKoreanWeekday } from '@/shared/lib/format-date-korean-weekday'
import {
  REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
  REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
} from '@/shared/constants/messages'
import { cmsAlertModal } from '@/shared/ui/cms-alert-modal-api'
import { alertUjatVolunteerInterviewAssignSlotRequired } from '../applicant/guard-actions'
import { ContentModal } from '@/shared/ui/content-modal'
import { CmsButton } from '@/shared/ui/cms-button'
import { CmsRadio } from '@/shared/ui/cms-radio'
import { useProgramDetail } from '@/features/program/ujat/api/queries'
import { useKoreanPublicHolidayDateKeys } from '@/features/program/ujat/api/korean-public-holidays'
import {
  resolveUjatVolunteerInterviewAssignmentRange,
  resolveUjatVolunteerInterviewScheduleDisplay,
} from '@/features/program/ujat/lib/ujat-volunteer-interview-schedule-display'
import { EMPTY_UJAT_VOLUNTEER_INTERVIEW_SCHEDULE } from '@/features/program/ujat/model/ujat-volunteer-interview-schedule'
import {
  countSlotAssignments,
  formatInterviewAssignScheduledSummary,
  formatStoredInterviewDateLabel,
  normalizeTimeRangeKey,
  getApplicantAssignedSlotKey,
  getAssignedInterviewDateKeys,
  buildProgramInterviewUnavailableDateKeys,
  getSlotsForDate,
  parseInterviewScheduleFromDisplay,
  resolveInterviewAssignModalCalendarState,
  scopeUjatInterviewScheduleToApplicant,
  type InterviewAssignSlot,
  type ParsedInterviewSchedule,
} from './schedule-utils'
import './modal.css'

const MODAL_Z_INDEX = 2500
const DATE_TIME_PICKER_Z_OFFSET = 100

export type UjatInterviewAssignNotifyTiming = 'immediate' | 'manual'

export type UjatInterviewAssignConfirmPayload = {
  dateLabel: string
  timeRange: string
  notifyTiming: UjatInterviewAssignNotifyTiming
  manualNotifyAt?: Dayjs
}

export type UjatVolunteerInterviewAssignModalProps = {
  open: boolean
  applicant: UjatVolunteerApplicantRow
  programId: string
  allApplicants: UjatVolunteerApplicantRow[]
  mode: 'assign' | 'reassign'
  /** 프로그램 유형별 스케줄 주입. 없으면 프로그램 상세의 면접 일정만 사용 */
  schedule?: ParsedInterviewSchedule
  /** 본문 호칭 — 기본 `봉사자`, 참여자 신청 목록에서는 `참여자` */
  subjectNoun?: string
  onCancel: () => void
  onConfirm: (payload: UjatInterviewAssignConfirmPayload) => void
}

function applicantAssignmentSummary(applicant: UjatVolunteerApplicantRow): string | null {
  if (applicant.interviewAssignmentStatus !== 'assigned' ||
      !applicant.assignedInterviewDateLabel || !applicant.assignedInterviewTime) return null
  return applicant.assignedInterviewDateLabel + ' ' + normalizeTimeRangeKey(applicant.assignedInterviewTime)
}

export function UjatVolunteerInterviewAssignModal({
  open,
  applicant,
  programId,
  allApplicants,
  mode,
  schedule: scheduleOverride,
  subjectNoun: _subjectNoun = '봉사자',
  onCancel,
  onConfirm,
}: UjatVolunteerInterviewAssignModalProps) {
  // 스케줄을 주입한 호출(일반 프로그램)은 UJAT 상세·지역 정원을 조회하지 않는다.
  const programDetail = useProgramDetail(open && scheduleOverride == null ? programId : undefined)
  const interviewRange = useMemo(
    () => resolveUjatVolunteerInterviewAssignmentRange(programDetail.data, applicant.half),
    [applicant.half, programDetail.data]
  )
  const publicHolidayDateKeys = useKoreanPublicHolidayDateKeys({
    from: interviewRange?.startIso,
    to: interviewRange?.endIso,
    enabled: open && !scheduleOverride && interviewRange != null,
  })
  const scheduleFromProgram = useMemo(() => {
    const program = programDetail.data
    // No date range for this half means no assignable slots; never use another half or today.
    if (!program || !interviewRange) {
      return parseInterviewScheduleFromDisplay(EMPTY_UJAT_VOLUNTEER_INTERVIEW_SCHEDULE)
    }
    return parseInterviewScheduleFromDisplay(
      resolveUjatVolunteerInterviewScheduleDisplay(program, applicant.half, {
        allowOverlayFallback: false,
      }),
      interviewRange,
      publicHolidayDateKeys,
      { enforceUjatUnavailableDays: true }
    )
  }, [applicant.half, programDetail.data, interviewRange, publicHolidayDateKeys])
  // The general/individual screen already injects its own schedule. Do not change it.
  const isUjatApplicantScope = scheduleOverride == null
  const applicantSelection = useMemo(
    () => isUjatApplicantScope
      ? scopeUjatInterviewScheduleToApplicant(scheduleFromProgram, applicant)
      : null,
    [isUjatApplicantScope, scheduleFromProgram, applicant]
  )
  const schedule = scheduleOverride ?? applicantSelection?.schedule ?? scheduleFromProgram
  const scheduleNotReady = isUjatApplicantScope &&
    (programDetail.isLoading || programDetail.isError || !programDetail.data)

  const assignedDateKeys = useMemo(
    () => getAssignedInterviewDateKeys(isUjatApplicantScope ? [applicant] : allApplicants),
    [allApplicants, applicant, isUjatApplicantScope]
  )

  const applicantAssignedSlotKey = useMemo(
    () => getApplicantAssignedSlotKey(applicant),
    [applicant]
  )

  const [currentMonth, setCurrentMonth] = useState<Dayjs>(() => schedule.scheduleMonth)
  const [selectedDate, setSelectedDate] = useState<Dayjs>(() => schedule.scheduleMonth)
  const [selectedSlotKey, setSelectedSlotKey] = useState<string | null>(null)
  const [notifyTiming, setNotifyTiming] = useState<UjatInterviewAssignNotifyTiming | null>(null)
  const [manualNotifyAt, setManualNotifyAt] = useState<Dayjs | null>(null)
  const [dateTimePickerOpen, setDateTimePickerOpen] = useState(false)
  const [notifyError, setNotifyError] = useState('')

  const programUnavailableDateKeys = useMemo(
    () => buildProgramInterviewUnavailableDateKeys(schedule),
    [schedule]
  )

  /** 캘린더·시간대 SSOT = 프로그램 면접 일정 */
  const disabledDate = useMemo(
    () => (date: Dayjs) => {
      const key = date.format('YYYY-MM-DD')
      if (scheduleNotReady || !schedule.clickableDateKeys.has(key)) return true
      /** Shared legacy modal retains its selection lock; UJAT keeps every chosen date navigable. */
      if (!isUjatApplicantScope && selectedSlotKey != null && !date.isSame(selectedDate, 'day')) return true
      return false
    },
    [schedule.clickableDateKeys, selectedDate, selectedSlotKey, scheduleNotReady, isUjatApplicantScope]
  )

  const scheduleTopRef = useRef<HTMLDivElement>(null)
  const calendarWrapRef = useRef<HTMLDivElement>(null)
  const modalContentRef = useRef<HTMLDivElement>(null)
  const manualRadioAnchorRef = useRef<HTMLSpanElement>(null)

  useProgramRegistrationScheduleTopCalendarHeightSync(scheduleTopRef, calendarWrapRef)

  useEffect(() => {
    if (!open) return

    const {
      scheduleMonth,
      selectedDate: initialSelectedDate,
      selectedSlotKey: initialSlotKey,
    } = resolveInterviewAssignModalCalendarState(schedule, applicant, {
      requireExistingSlot: isUjatApplicantScope,
    })

    setCurrentMonth(scheduleMonth)
    setSelectedDate(initialSelectedDate)
    setSelectedSlotKey(initialSlotKey)
    setNotifyTiming(null)
    setManualNotifyAt(null)
    setDateTimePickerOpen(false)
    setNotifyError('')
  }, [open, applicant, schedule, isUjatApplicantScope])

  const selectedDateKey = selectedDate.format('YYYY-MM-DD')
  const slotsForDay = useMemo(
    () => getSlotsForDate(schedule, selectedDateKey, applicant),
    [schedule, selectedDateKey, applicant]
  )

  const selectedSlot = useMemo(
    () => slotsForDay.find(slot => slot.key === selectedSlotKey) ?? null,
    [slotsForDay, selectedSlotKey]
  )

  const storedDateLabel = useMemo(
    () => formatStoredInterviewDateLabel(selectedDate),
    [selectedDate]
  )

  const handleSelectDate = (date: Dayjs) => {
    if (disabledDate(date)) return
    if (!date.isSame(selectedDate, 'day')) {
      setSelectedDate(date)
      setSelectedSlotKey(null)
    } else if (!isUjatApplicantScope) {
      setSelectedSlotKey(null)
    }
  }

  const handleSelectSlot = (slot: InterviewAssignSlot) => {
    if (scheduleNotReady || !slotsForDay.some(candidate => candidate.key === slot.key)) return
    setSelectedSlotKey(prev => (prev === slot.key ? null : slot.key))
  }

  const handleClearSelectedSchedule = () => {
    setSelectedSlotKey(null)
  }

  const handleNotifyTimingChange = (next: UjatInterviewAssignNotifyTiming) => {
    setNotifyTiming(next)
    setNotifyError('')
    if (next === 'manual') {
      setManualNotifyAt(getDefaultManualNotifyAt())
      setDateTimePickerOpen(true)
    } else {
      setDateTimePickerOpen(false)
    }
  }

  const handleConfirm = () => {
    if (scheduleNotReady || !selectedSlot) {
      alertUjatVolunteerInterviewAssignSlotRequired()
      return
    }
    if (notifyTiming == null) {
      cmsAlertModal.show({
        title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
        content: REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
      })
      return
    }
    if (notifyTiming === 'manual' && !manualNotifyAt) {
      setNotifyError('알림 발송 일시를 설정해 주세요.')
      return
    }
    if (notifyTiming === 'manual' && !isFutureNotificationTime(manualNotifyAt)) {
      setNotifyError('현재 시각보다 최소 1분 이후의 시간을 선택해 주세요.')
      return
    }
    setNotifyError('')
    onConfirm({
      dateLabel: storedDateLabel,
      timeRange: selectedSlot.timeRange,
      notifyTiming,
      manualNotifyAt: notifyTiming === 'manual' ? (manualNotifyAt ?? undefined) : undefined,
    })
  }

  const summaryBlock = selectedSlot ? (
    <span className="ujat-volunteer-interview-assign-modal__summary-selected">
      <span className="ujat-volunteer-interview-assign-modal__summary-value">
        {formatInterviewAssignScheduledSummary(selectedDate, selectedSlot.timeRange)}
      </span>
      <button
        type="button"
        className="ujat-volunteer-interview-assign-modal__summary-clear"
        aria-label="선택한 면접 일정 지우기"
        onClick={handleClearSelectedSchedule}
      >
        <img src={fieldDeleteUrl} width={20} height={20} alt="" aria-hidden draggable={false} />
      </button>
    </span>
  ) : (
    <span className="ujat-volunteer-interview-assign-modal__summary-placeholder">
      면접 일정을 선택해 주세요.
    </span>
  )

  const confirmLabel = mode === 'reassign' ? '면접일 재배정' : '면접일 배정'

  return (
    <>
      <ContentModal
        open={open}
        onCancel={onCancel}
        title="면접일 배정 안내"
        width={800}
        className="ujat-volunteer-interview-assign-modal"
        zIndex={MODAL_Z_INDEX}
        description={`**[${applicant.name}]** 님의 면접을 진행할 일정을 선택해 주세요.\n면접은 한 차례만 진행할 수 있습니다.`}
        footer={
          <div className="ujat-volunteer-interview-assign-modal__footer">
            <CmsButton variant="secondary" size="medium" type="button" onClick={onCancel}>
              취소
            </CmsButton>
            <CmsButton
              variant="primary" size="medium" type="button" onClick={handleConfirm}
              disabled={isUjatApplicantScope && (scheduleNotReady || !selectedSlot)}
            >
              {confirmLabel}
            </CmsButton>
          </div>
        }
      >
        <div ref={modalContentRef}>
          <div ref={scheduleTopRef} className="ujat-volunteer-interview-assign-modal__schedule-top">
            <div
              ref={calendarWrapRef}
              className="ujat-volunteer-interview-assign-modal__calendar-panel"
            >
              <UjatVolunteerInterviewAssignCalendarMini
                currentMonth={currentMonth}
                selectedDate={selectedDate}
                onMonthChange={setCurrentMonth}
                onSelectDate={handleSelectDate}
                programDates={schedule.clickableDateKeys}
                programUnavailableDateKeys={programUnavailableDateKeys}
                holidayDateKeys={schedule.holidayDateKeys}
                assignedDateKeys={assignedDateKeys}
                strictApplicantScope={isUjatApplicantScope}
                disabledDate={disabledDate}
              />
            </div>
            <div className="ujat-volunteer-interview-assign-modal__slots-panel">
              {isUjatApplicantScope && (
                <div className="ujat-volunteer-interview-assign-modal__choice-count">
                  신청한 면접 가능 일정 {applicantSelection?.selectedCount ?? 0}건
                </div>
              )}
              <div className="ujat-volunteer-interview-assign-modal__slots-list">
                {scheduleNotReady ? (
                  <div className="ujat-volunteer-interview-assign-modal__slots-empty" role="status">
                    {programDetail.isError ? '면접 일정을 불러오지 못했습니다. 다시 열어 주세요.' : '면접 일정을 불러오는 중입니다.'}
                  </div>
                ) : slotsForDay.length === 0 ? (
                  <div className="ujat-volunteer-interview-assign-modal__slots-empty" role="status">
                    이 날짜에 배정 가능한 시간대가 없습니다.
                  </div>
                ) : (
                  slotsForDay.map(slot => {
                    const assignedCount = countSlotAssignments(
                      allApplicants,
                      storedDateLabel,
                      slot.timeRange,
                      applicant.id
                    )
                    const isSelected = selectedSlotKey === slot.key
                    /** 시간대 선택 시 나머지 항목 비활성화(재클릭으로 선택 해제) */
                    const isDisabledBySiblingSelection =
                      !isUjatApplicantScope && selectedSlotKey != null && !isSelected
                    const isApplicantAssignedSlot = applicantAssignedSlotKey === slot.key
                    return (
                      <ParagraphChip
                        key={slot.key}
                        aria-pressed={isSelected}
                        disabled={isDisabledBySiblingSelection}
                        className={[
                          'ujat-volunteer-interview-assign-modal__slot-chip',
                          isApplicantAssignedSlot
                            ? 'ujat-volunteer-interview-assign-modal__slot-chip--assignment-complete'
                            : '',
                          isDisabledBySiblingSelection
                            ? 'ujat-volunteer-interview-assign-modal__slot-chip--disabled'
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        selected={isSelected}
                        onClick={() => handleSelectSlot(slot)}
                      >
                        <span className="ujat-volunteer-interview-assign-modal__slot-time">
                          {normalizeTimeRangeKey(slot.timeRange)}
                        </span>
                        {isUjatApplicantScope && isApplicantAssignedSlot && (
                          <span className="ujat-volunteer-interview-assign-modal__assigned-label">배정 완료</span>
                        )}
                        <span className="ujat-volunteer-interview-assign-modal__slot-count">
                          {assignedCount}명
                        </span>
                      </ParagraphChip>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          {isUjatApplicantScope && applicantAssignmentSummary(applicant) && (
            <div className="ujat-volunteer-interview-assign-modal__existing-assignment" role="status">
              <span className="ujat-volunteer-interview-assign-modal__assigned-label">현재 배정 완료</span>
              <span>{applicantAssignmentSummary(applicant)}</span>
            </div>
          )}
          {!scheduleNotReady && applicantSelection && applicantSelection.unavailable.length > 0 && (
            <div className="ujat-volunteer-interview-assign-modal__unavailable-choices">
              <strong>신청한 일정 중 현재 배정 불가</strong>
              <ul>
                {applicantSelection.unavailable.map(choice => (
                  <li key={choice.dateLabel + '|' + choice.timeRange}>
                    {choice.dateLabel} {choice.timeRange}
                  </li>
                ))}
              </ul>
              <span>현재 면접 진행 가능 일정과 일치하지 않아 배정할 수 없습니다.</span>
            </div>
          )}
          <div className="ujat-volunteer-interview-assign-modal__summary-section">
            <DetailInfoForm title="" hideHeader mode="edit">
              <DetailInfoForm.Row type="single">
                <DetailInfoForm.Field label="배정된 일정" edit={summaryBlock} view={summaryBlock} />
              </DetailInfoForm.Row>
            </DetailInfoForm>
          </div>

          <div className="ujat-volunteer-interview-assign-modal__notify-field permission-modal__field">
            <CmsRadio.Group
              label="알림 발송"
              required
              size="medium"
              value={notifyTiming}
              onChange={e =>
                handleNotifyTimingChange(e.target.value as UjatInterviewAssignNotifyTiming)
              }
            >
              <CmsRadio value="immediate" size="medium">
                즉시
              </CmsRadio>
              <span ref={manualRadioAnchorRef} className="permission-modal__manual-anchor">
                <CmsRadio
                  value="manual"
                  size="medium"
                  onClick={() => {
                    if (notifyTiming === 'manual') {
                      setManualNotifyAt(prev => prev ?? getDefaultManualNotifyAt())
                      setDateTimePickerOpen(true)
                    }
                  }}
                >
                  직접 설정
                  {notifyTiming === 'manual' && manualNotifyAt != null ? (
                    <span className="permission-modal__manual-summary">
                      {' '}
                      ({formatYmdHmWithKoreanWeekday(manualNotifyAt)})
                    </span>
                  ) : null}
                </CmsRadio>
              </span>
            </CmsRadio.Group>
            {notifyError ? (
              <span className="permission-modal__field-error" role="alert">
                {notifyError}
              </span>
            ) : null}
          </div>
        </div>
      </ContentModal>

      <DateTimePickerPopover
        open={open && notifyTiming === 'manual' && dateTimePickerOpen}
        onClose={() => setDateTimePickerOpen(false)}
        anchorRef={manualRadioAnchorRef}
        dismissExcludeRef={modalContentRef}
        value={manualNotifyAt ?? getDefaultManualNotifyAt()}
        onChange={setManualNotifyAt}
        onApply={value => {
          setManualNotifyAt(value)
          setDateTimePickerOpen(false)
          setNotifyError('')
        }}
        minDateTime={getMinimumManualNotifyAt()}
        zIndex={MODAL_Z_INDEX + DATE_TIME_PICKER_Z_OFFSET}
      />
    </>
  )
}
