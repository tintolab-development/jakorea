import { createContext, useContext, type MutableRefObject, type ReactNode } from 'react'
import type { Application, UserHistory } from '@/types/domain'
import type { ProgramEnrollmentDisplayStatus } from '@/shared/constants/status'
import type { AffiliatedTeacherLinkTarget, SchoolTeacherEmploymentStatus, User } from '@/types/user'
import type { ApplicantInstructorRow } from '@/features/program/shared/model/applicant-instructor'
import type { TabState } from '@/features/user/detail/lib/user-detail-fullpage-helpers'
import type { UseUserDetailModalsResult } from '@/features/user/detail/lib/use-user-detail-modals'
import type { UserBasicInfoEntrySource } from '@/features/user/detail/ui/user-basic-info-section'
import type { AdminProvisionedMemberBasicInfoDraft } from '@/features/user/detail/lib/admin-provisioned-member-basic-info-draft'
import type { BasicInfoEditScope } from '@/features/user/detail/lib/use-user-detail-controller'
import type { UserDetailFullpageDerived } from '@/features/user/detail/lib/use-user-detail-fullpage-derived'
import type { InstructorPermissionRevokeNotifyTiming } from '@/features/user/detail/lib/use-user-detail-controller'
import type { InstructorPermissionRevokeChannelType } from '@/features/user/detail/lib/instructor-permission-revoke-channel'
import type { AdminPermissionTagVariant } from '@/features/user/shared/lib/admin-permission-display'
import type { CertificateIssueReasonValue } from '@/features/user/detail/ui/modal/certificate-bulk-issue-reason-modal'
export interface UserDetailFullpageShellValue {
  mode: 'default' | 'permission'
  permissionRole?: 'instructor' | 'admin'
  displayUser: Omit<User, 'password'>
  tabState: TabState
  derived: UserDetailFullpageDerived
  applications: Application[]
  applicationsLoading: boolean
  volunteerHistories: UserHistory[]
  volunteerHistoriesLoading: boolean
  personalInfoRevealed: boolean
  instructorResumeApplicantRow: ApplicantInstructorRow | null
  basicInfoEntrySource?: UserBasicInfoEntrySource
  onNavigateToLinkedUser?: (target: AffiliatedTeacherLinkTarget) => void
  modals: UseUserDetailModalsResult
  withdrawConfirmOpen: boolean
  withdrawConfirmLoading: boolean
  /** 학교(기관) 상세 — 소속 교사가 있을 때 삭제 시도 시 목록과 동일한 불가 안내 */
  institutionDeleteBlockedOpen: boolean
  onCloseInstitutionDeleteBlocked: () => void
  onProgressStatusChange: (
    app: Application,
    displayStatus: ProgramEnrollmentDisplayStatus
  ) => void | Promise<void>
  onOpenLectureAttendance: (record: Application) => void
  onOpenAssignmentSubmission: (record: Application) => void
  onOpenEnrollmentProgramDetail: (record: Application) => void
  onOpenVolunteerProgramDetail: (history: UserHistory) => void
  /** 담당 프로그램 이력 등에서 프로그램 상세로 나갈 때 회원 URL sync 억제 */
  onBeforeNavigateToProgramDetail?: () => void
  onBulkDeleteHistory: (rowIds: string[]) => void | Promise<void>
  onStudentCertificateBulkIssue: (
    rowIds: readonly string[],
    reason: CertificateIssueReasonValue,
    reasonLabel: string
  ) => void | Promise<void>
  onVolunteerCertificateBulkIssue: (
    rowIds: readonly string[],
    reason: CertificateIssueReasonValue,
    reasonLabel: string
  ) => void | Promise<void>
  onInstructorCertificateBulkIssue: (
    rowIds: readonly string[],
    reason: CertificateIssueReasonValue,
    reasonLabel: string
  ) => void | Promise<void>
  progressStatusReadOnly: boolean
  onWithdrawModalCancel: () => void
  onWithdrawModalConfirm: (confirmInput?: string) => void | Promise<void>
  basicInfoEditing: boolean
  basicInfoEditScope: BasicInfoEditScope
  basicInfoDraft: AdminProvisionedMemberBasicInfoDraft | null
  /** 관리자 상세 이메일 입력란 서버 에러 문구 */
  basicInfoEmailError: string | null
  basicInfoSaveLoading: boolean
  /** 코멘트 모달 — 저장된 코멘트가 있으면 비워 저장(삭제) 허용 */
  adminCommentAllowEmpty: boolean
  /** 헤더 버튼명 — 저장된 코멘트가 있으면 「코멘트 수정」, 없으면 「코멘트 작성」 */
  hasSavedAdminComment: boolean
  /** 관리자 상세 — 뷰 모드에서 권한 유형만 즉시 저장 중 */
  adminPermissionVariantPatching: boolean
  instructorPermissionRevokeOpen: boolean
  jaGradeEvaluationOpen: boolean
  onOpenJaGradeEvaluation: () => void
  onCloseJaGradeEvaluation: () => void
  onCompleteJaGradeEvaluation: (payload: {
    grade: string
    totalScore: number
    jaEvaluation?: import('@/shared/api/generated/members/schemas/instructorJaEvaluationInput').InstructorJaEvaluationInput
  }) => void | Promise<void>
  scheduleChangeCount?: number
  onStartBasicInfoEdit: () => void
  onStartAdminCommentEdit: () => void
  onCancelBasicInfoEdit: () => void
  onSaveBasicInfoEdit: () => void | Promise<void>
  onBasicInfoDraftChange: (partial: Partial<AdminProvisionedMemberBasicInfoDraft>) => void
  instructorEditDraftFlushRef?: MutableRefObject<
    (() => Partial<AdminProvisionedMemberBasicInfoDraft>) | null
  >
  /** 마스터 관리자 + ADMIN 대상일 때만 정의 — 뷰 모드 권한 유형 즉시 저장 */
  onPatchAdminPermissionVariantFromDetailView?: (
    nextPermission: AdminPermissionTagVariant
  ) => void | Promise<void>
  /** 교사(겸직 아님) 재직 현황 태그 — PATCH 후 교사 상세 재조회 */
  onTeacherEmploymentStatusChange?: (status: SchoolTeacherEmploymentStatus) => void | Promise<void>
  /** 소속 교사 선택 탈퇴 후 학교 교사 수·목록 가드 갱신 */
  onAffiliatedTeachersChanged?: () => void | Promise<void>
  onOpenInstructorPermissionRevoke: () => void
  onCloseInstructorPermissionRevoke: () => void
  onConfirmInstructorPermissionRevoke: (payload: {
    reason: string
    notifyTiming: InstructorPermissionRevokeNotifyTiming
    channelType?: InstructorPermissionRevokeChannelType
    scheduledAt?: string
  }) => void | Promise<void>
  onPermissionResendNotification?: (ctx: {
    userId: string
    permissionRole: 'instructor' | 'admin'
  }) => void
}

const UserDetailFullpageShellContext = createContext<UserDetailFullpageShellValue | null>(null)

export function UserDetailFullpageShellProvider({
  value,
  children,
}: {
  /** 상세 GET 첫 응답 전에는 null — 소비자는 셸이 준비된 뒤에만 렌더된다 */
  value: UserDetailFullpageShellValue | null
  children: ReactNode
}) {
  return (
    <UserDetailFullpageShellContext.Provider value={value}>
      {children}
    </UserDetailFullpageShellContext.Provider>
  )
}

export function useUserDetailFullpageShell(): UserDetailFullpageShellValue {
  const ctx = useContext(UserDetailFullpageShellContext)
  if (!ctx) {
    throw new Error(
      'useUserDetailFullpageShell must be used within UserDetailFullpageShellProvider'
    )
  }
  return ctx
}
