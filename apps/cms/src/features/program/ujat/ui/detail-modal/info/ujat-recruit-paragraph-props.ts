import type { UseFormReturn } from 'react-hook-form'
import type { Program } from '@/types/domain'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'
import type { InterviewProtectedSlot } from '@/features/template/ui/form-set/application-form/volunteer/lib/interview-protected-slots'

export type UjatRecruitParagraphMode = 'edit' | 'view'

export type UjatVolunteerRecruitHalf = 'h1' | 'h2'

export type UjatRecruitParagraphProps = {
  mode?: UjatRecruitParagraphMode
  program?: Program
  sponsorName?: string
  form?: UseFormReturn<ProgramDetailEditFormValues>
  /** 기존 모집행 일반정보 편집: 보호 설정과 별도 미디어 저장은 조회 모드 유지. */
  startedInfoOnly?: boolean
  /** 모집 시작 후 면접 일정 수정 — 신청자가 고른 칸. 해당 칩·날짜·시간 단위를 처음부터 잠근다 */
  protectedInterviewSlots?: readonly InterviewProtectedSlot[]
  volunteerHalf?: UjatVolunteerRecruitHalf
  onRegisterGetAdditionalContentHtml?: (getter: () => string) => void
  /** 면접 일정 — 단락 헤더「예외 일정 추가」와 연동 */
  exceptionScheduleCount?: number
  /** draft `paragraphTitle` — 프로그램 상세에서만 노출 (`paragraphDescription`은 미노출) */
  sectionTitle?: string
  /** 양식 편집기·등록 위저드 단락 타이틀이 있을 때 내부 테이블 헤더 중복 제거 */
  hideSectionHeader?: boolean
  /** 등록 시드 단락 id — 상세 수정 필수 누락 제목 강조 */
  highlightParagraphId?: string
  /** 독립 Template Authoring — Form Version settingsJson의 typed 상태 키 */
  templateCode?: string
  templateAuthoring?: boolean
  /** UJAT 등록 위저드 — 시안 placeholder·모집 현황 안내 적용(프로그램 상세는 생략) */
  designPreset?: 'registration-form'
}

export function resolveUjatRecruitParagraphMode(props: UjatRecruitParagraphProps): UjatRecruitParagraphMode {
  if (props.mode) return props.mode
  if (props.program && props.form) return 'edit'
  if (props.program) return 'view'
  return 'edit'
}

export function isUjatRecruitProgramContext(props: UjatRecruitParagraphProps): boolean {
  return props.program != null
}
