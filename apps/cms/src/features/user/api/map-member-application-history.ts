import type { MemberApplicationHistoryResponse } from '@/shared/api/generated/members/schemas/memberApplicationHistoryResponse'
import type {
  Application,
  ApplicationRejectionKind,
  ApplicationStatus,
  ApplicationSubjectType,
} from '@/types/domain'
import type { ApplicationProgressStatus } from '@/types/application-progress'

function mapApplicationSubjectType(raw?: string): ApplicationSubjectType {
  const v = raw?.trim().toUpperCase()
  if (v === 'SCHOOL' || v === 'INSTITUTION' || v === 'ORGANIZATION') return 'school'
  if (v === 'INSTRUCTOR') return 'instructor'
  if (v === 'VOLUNTEER') return 'volunteer'
  return 'student'
}

function mapApplicationStatus(raw?: string): ApplicationStatus {
  const v = raw?.trim().toUpperCase()
  if (v === 'APPROVED') return 'approved'
  if (v === 'REJECTED' || v === 'AUTO_REJECTED') return 'rejected'
  if (v === 'WAITING_REVIEW' || v === 'DOCUMENT_PASS') return 'reviewing'
  if (v === 'WAITING_ASSIGNMENT' || v === 'ASSIGNED') return 'approved'
  return 'submitted'
}

function mapRejectionKind(
  applicationStatus?: string,
  interviewStatus?: string
): ApplicationRejectionKind | undefined {
  const interview = interviewStatus?.trim().toUpperCase()
  if (interview === 'FAILED' || interview === 'REJECTED') return 'INTERVIEW'
  const status = applicationStatus?.trim().toUpperCase()
  if (status === 'REJECTED' || status === 'AUTO_REJECTED') return 'APPLICATION'
  return undefined
}

function mapProgressStatus(
  finalResultStatus?: string,
  applicationStatus?: string
): ApplicationProgressStatus | undefined {
  const result = finalResultStatus?.trim().toUpperCase()
  if (result === 'IN_PROGRESS' || result === 'EDUCATION_IN_PROGRESS') return 'IN_PROGRESS'
  if (result === 'REPORT_SUBMITTED' || result === 'PROGRAM_ENDED') return 'REPORT_SUBMITTED'
  if (result === 'RECEIVED' || result === 'EDUCATION_SCHEDULED') return 'RECEIVED'
  const status = applicationStatus?.trim().toUpperCase()
  if (status === 'ASSIGNED' || status === 'APPROVED') return 'RECEIVED'
  return undefined
}

function isProgressYear(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

export function mapMemberApplicationHistoryItem(
  item: MemberApplicationHistoryResponse,
  subjectId: string
): Application {
  const now = new Date().toISOString()
  const applicationId = item.applicationId
  // live 응답에만 있는 필드(BE 스냅샷 미반영). 이 신청으로 생성된 program_participant.id, 아직 없으면 null.
  const rawParticipantId = (item as MemberApplicationHistoryResponse & { participantId?: number | null })
    .participantId
  const participantId =
    typeof rawParticipantId === 'number' && Number.isFinite(rawParticipantId)
      ? rawParticipantId
      : undefined
  const programId = item.programId != null ? String(item.programId) : 'unknown'
  const id =
    applicationId != null ? `app-${applicationId}` : `app-${programId}-${item.submittedAt ?? now}`

  return {
    id,
    programId,
    subjectType: mapApplicationSubjectType(item.applicationType),
    subjectId,
    status: mapApplicationStatus(item.applicationStatus ?? item.finalResultStatus),
    rejectionKind: mapRejectionKind(item.applicationStatus, item.interviewStatus),
    rejectionReason: item.rejectReason?.trim() || undefined,
    progressStatus: mapProgressStatus(item.finalResultStatus, item.applicationStatus),
    submittedAt: item.submittedAt ?? now,
    reviewedAt: item.approvedAt ?? item.rejectedAt ?? undefined,
    createdAt: item.submittedAt ?? now,
    updatedAt: item.approvedAt ?? item.rejectedAt ?? item.submittedAt ?? now,
    // 「과제 제출 내역」 [내역 보기] 활성 — 목록 응답 값. enrollment-summary가 값을 주면 그쪽이 덮어쓴다.
    ...(typeof item.hasAssignmentSubmission === 'boolean'
      ? { hasAssignmentSubmission: item.hasAssignmentSubmission }
      : {}),
    customFields: {
      ...(item.programName?.trim() ? { programName: item.programName.trim() } : {}),
      ...(applicationId != null ? { memberApplicationId: applicationId } : {}),
      ...(participantId != null ? { participantId } : {}),
      // 진행년도 — 서버 progressYear 그대로
      ...(isProgressYear(item.progressYear) ? { progressYear: item.progressYear } : {}),
      // 과제 일괄 다운로드(assignment-files/download)의 applicationType에 서버 원값을 그대로 돌려준다.
      ...(item.applicationType?.trim()
        ? { memberApplicationType: item.applicationType.trim().toUpperCase() }
        : {}),
    },
  }
}

export function mapMemberApplicationHistoryItems(
  items: MemberApplicationHistoryResponse[] | undefined,
  subjectId: string
): Application[] {
  if (!items?.length) return []
  return items.map(item => mapMemberApplicationHistoryItem(item, subjectId))
}

export function filterApplicationsBySubjectType(
  applications: Application[],
  subjectType: ApplicationSubjectType
): Application[] {
  return applications.filter(app => app.subjectType === subjectType)
}
