import type { ReactNode } from 'react'
import type { InstructorAvailableScheduleSlot } from '@/features/program/general/lib/instructor-application-available-schedule'
import type { HorizontalTableParagraph } from '@/features/template/model/writing-form-draft.schema'
import { PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS } from '@/features/template/model/program-application-form-volunteer-draft'
import { VolunteerFreeTextItemsParagraph } from '@/features/template/ui/form-set/application-form/shared/volunteer-free-text-items-paragraph'
import { VolunteerActivityAvailableScheduleParagraph } from '@/features/template/ui/form-set/application-form/volunteer/paragraphs/volunteer-activity-available-schedule-paragraph'
import { VolunteerInterviewApplicantScheduleParagraph } from '@/features/template/ui/form-set/application-form/volunteer/paragraphs/volunteer-interview-applicant-schedule-paragraph'
import { VolunteerInterviewAvailableScheduleParagraph } from '@/features/template/ui/form-set/application-form/volunteer/paragraphs/volunteer-interview-available-schedule-paragraph'
import { VolunteerPreviousJaProgramParagraph } from '@/features/template/ui/form-set/application-form/volunteer/paragraphs/volunteer-previous-ja-program-paragraph'
import type { VolunteerInterviewScheduleEditSeed } from '@/features/program/shared/lib/volunteer-interview-schedule-edit-seed'
import type { UnavailableDatesExclusionState } from '@/features/template/ui/form-set/shared/unavailable-dates-exclusion'

export type ProgramApplicationFormVolunteerBodyOptions = {
  enabled: boolean
  /** 프로그램 상세 양식 수정·미리보기 — 등록·모집 설정 연동 면접 일정 UI */
  programLinkedPreview?: boolean
  isTemplateAuthoringMode?: boolean
  readOnlyPreview?: boolean
  exceptionScheduleCount?: number
  exceptionScheduleAddDisabled?: boolean
  onAddExceptionSchedule?: () => void
  /** 단락이 실제 예외 일정 블록 수를 돌려준다(삭제·반기 전환 반영) */
  onExceptionScheduleCountChange?: (count: number) => void
  onCommonExclusionChange?: (state: UnavailableDatesExclusionState) => void
  /** 모집 폼·프로그램에 등록된 면접 일정 시드 — 미지정 시 mock fallback */
  commonScheduleSeed?: VolunteerInterviewScheduleEditSeed
  /** 템플릿 관리만 true — 진행 불가일 모달 달력 월 이동·선택 고정 */
  freezeUnavailableCalendar?: boolean
  /** 봉사 진행 가능 일정 슬롯 (프로그램 상세 연동) */
  activityScheduleSlots?: readonly InstructorAvailableScheduleSlot[]
  hideActivityScheduleCalendar?: boolean
  formatActivityScheduleSummarySegment?: (slot: InstructorAvailableScheduleSlot) => string
}

export function renderProgramApplicationFormVolunteerParagraphBody(
  paragraph: HorizontalTableParagraph,
  options: ProgramApplicationFormVolunteerBodyOptions | undefined
): ReactNode | null {
  if (options?.enabled !== true) return null
  switch (paragraph.id) {
    case PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.previousJaProgram:
      return <VolunteerPreviousJaProgramParagraph />
    case PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.freeTextItems:
      return <VolunteerFreeTextItemsParagraph />
    case PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.interviewSchedule: {
      const isTemplateAuthoringMode = options.isTemplateAuthoringMode === true
      const readOnlyPreview = options.readOnlyPreview === true
      if (isTemplateAuthoringMode && !readOnlyPreview) {
        return <VolunteerInterviewApplicantScheduleParagraph isTemplateAuthoringMode />
      }
      return (
        <VolunteerInterviewAvailableScheduleParagraph
          isTemplateAuthoringMode={isTemplateAuthoringMode}
          readOnlyPreview={readOnlyPreview}
          exceptionScheduleCount={options.exceptionScheduleCount ?? 0}
          onExceptionScheduleCountChange={options.onExceptionScheduleCountChange}
          onCommonExclusionChange={options.onCommonExclusionChange}
          commonScheduleSeed={options.commonScheduleSeed}
        />
      )
    }
    case PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.activitySchedule:
      return (
        <VolunteerActivityAvailableScheduleParagraph
          scheduleSlots={options.activityScheduleSlots}
          isTemplateAuthoringMode={options.isTemplateAuthoringMode === true}
          readOnlyPreview={options.readOnlyPreview === true}
          hideCalendar={options.hideActivityScheduleCalendar === true}
          formatSummarySegment={options.formatActivityScheduleSummarySegment}
        />
      )
    default:
      return null
  }
}
