/**
 * 프로그램 신청 진입(application-options) 시 모달 분기.
 *
 * SSOT: GET /api/portal/programs/{programId}/application-options
 * `blockedReason` — HomepageProgramQueryService#blockedReason (Java enum 없음, 문자열 리터럴)
 *
 * 연간 참여 동의 3종(FACILITATOR_PLEDGE 등)은 options에 없음 — 배정 단계 409 / GET /me/consents.
 * `required-consent` 모달은 options 게이트(resolveProgramApplyGateModal)에서 쓰지 않고,
 * GET /me/consents 기반 FE 가드(application-consent-guard.ts, use-program-apply-gate.ts)가 연다.
 */

import type { PortalApplicationBlockedReason } from '../api/application-types'

export type ProgramApplyGateModalKind = 'not-eligible' | 'already-applied' | 'required-consent'

/**
 * Figma 「신청 대상이 아니에요.」 — 모집 대상·회원 유형·소속·강사 승인.
 * 폼 조회 403은 canApply 없이 code만 오므로, 이 사유는 canApply 생략이어도 모달이다.
 */
const NOT_ELIGIBLE_BLOCKED_REASONS = new Set<PortalApplicationBlockedReason>([
  /** 서버 canApply=true 이면 resolveProgramApplyGateModal이 이 사유를 무시한다(기관형 성인·강사 완화). */
  'VOLUNTEER_RECRUITMENT_TARGET_MISMATCH',
  'COLLEGE_STUDENT_REQUIRED',
  'ORGANIZATION_MEMBERSHIP_REQUIRED',
  'SCHOOL_TEACHER_ROLE_REQUIRED',
  'ACTIVE_ORGANIZATION_AFFILIATION_REQUIRED',
  'APPROVED_INSTRUCTOR_REQUIRED',
  'TRAINED_TEACHER_APPLICATION_TARGET_REQUIRED',
  'MEMBER_NOT_ACTIVE',
  'APPLICATION_TYPE_NOT_ALLOWED',
])

/** canApply=false 이어도 신청서 화면 진입(양식·배너) 허용 */
const PROCEED_TO_APPLY_PAGE_REASONS = new Set<PortalApplicationBlockedReason>([
  'PROGRAM_NOT_APPLICABLE',
  'RECRUITMENT_NOT_STARTED',
  'RECRUITMENT_CLOSED',
  'APPLICATION_FORM_NOT_CONFIGURED',
  'CAPACITY_FULL',
])

export function normalizePortalApplicationBlockedReason(
  reason: string | null | undefined,
): PortalApplicationBlockedReason | null {
  if (!reason?.trim()) return null
  return reason.trim().toUpperCase() as PortalApplicationBlockedReason
}

const ALL_PORTAL_APPLICATION_BLOCKED_REASONS = new Set<PortalApplicationBlockedReason>([
  ...NOT_ELIGIBLE_BLOCKED_REASONS,
  ...PROCEED_TO_APPLY_PAGE_REASONS,
  'ALREADY_APPLIED',
])

/** application-options와 form-bindings GET에서 표현이 다른 기존 신청 코드 통합 */
export function isAlreadyAppliedApplicationReason(
  reason: string | null | undefined,
): boolean {
  const key = reason?.trim().toUpperCase()
  return (
    key === 'ALREADY_APPLIED' ||
    key === 'APPLICATION_ALREADY_SUBMITTED' ||
    key === 'UJAT_ORGANIZATION_ALREADY_APPLIED' ||
    key === 'CONSTRAINT_VIOLATION'
  )
}

/**
 * application-options가 이 모집·유형의 기존 신청을 확정한 경우.
 * 신규 신청 양식 GET(form-bindings)을 보내지 않고 기존 신청 안내로 보낸다.
 * `canApply=false` 전체가 아니라 기존 신청 사유만 본다(모집 전·마감 미리보기는 유지).
 */
export function isAlreadyAppliedApplicationOption(
  option: { canApply?: boolean; blockedReason?: string | null } | null | undefined,
): boolean {
  if (!option || option.canApply === true) return false
  return isAlreadyAppliedApplicationReason(option.blockedReason)
}

export function isPortalApplicationBlockedReason(
  value: string,
): value is PortalApplicationBlockedReason {
  const key = value.trim().toUpperCase()
  return ALL_PORTAL_APPLICATION_BLOCKED_REASONS.has(key as PortalApplicationBlockedReason)
}

/**
 * 상세·신청 진입 게이트.
 * - `proceed`: 신청서 라우트로 이동 (모집 전/마감·정원·양식 미설정 등은 신청서 배너)
 * - `not-eligible` | `already-applied`: 모달, 이동 없음
 *
 * 대상 불일치 403은 application-options의 canApply 없이 code만 올 수 있다.
 * canApply가 true가 아니면 그 사유는 신청서 본문 문구 대신 모달로 처리한다.
 */
export function resolveProgramApplyGateModal(
  canApply: boolean | undefined,
  blockedReason: string | null | undefined,
): ProgramApplyGateModalKind | 'proceed' {
  if (canApply === true) return 'proceed'
  const key = normalizePortalApplicationBlockedReason(blockedReason)
  if (isAlreadyAppliedApplicationReason(key)) return 'already-applied'
  if (key && NOT_ELIGIBLE_BLOCKED_REASONS.has(key)) return 'not-eligible'
  if (canApply !== false || !key) return 'proceed'
  if (PROCEED_TO_APPLY_PAGE_REASONS.has(key)) return 'proceed'
  return 'proceed'
}

/** options 배너 대신 모달로 처리하는 사유 — 신청서 상단 blockedMessage 숨김 */
export function shouldHideApplyPageBlockedBanner(
  canApply: boolean | undefined,
  blockedReason: string | null | undefined,
): boolean {
  const modal = resolveProgramApplyGateModal(canApply, blockedReason)
  return modal !== 'proceed'
}
