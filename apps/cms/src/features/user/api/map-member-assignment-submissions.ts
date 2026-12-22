import dayjs from 'dayjs'
import { formatYmdSpacedParenWeekday } from '@/shared/lib/format-date-korean-weekday'
import type { MemberAssignmentSubmissionResponse } from '@/shared/api/generated/members/schemas/memberAssignmentSubmissionResponse'
import type {
  AssignmentSubmissionDetail,
  AssignmentSubmissionItem,
  AssignmentSubmissionRowStatusKey,
  AssignmentSubmissionTableRow,
  AssignmentTeamRoleKey,
  LectureProgressDisplayKey,
} from '@/features/program/general/model/school-detail-types'

/** OpenAPI 미반영 확장 필드 — REQ-009 BE 스키마 확장 시 매핑 SSOT */
type MemberAssignmentSubmissionResponseExtended = MemberAssignmentSubmissionResponse & {
  roundNumber?: number
  teamRole?: string
  teamName?: string
  educationSessionLabel?: string
  assignmentPeriodStart?: string
  assignmentPeriodEnd?: string
  assignmentPeriodLabel?: string
  lectureProgress?: string
  submissionStatus?: string
  submissionFileIds?: number[]
  formResponseId?: number
}

function mapTeamRole(raw?: string): AssignmentTeamRoleKey {
  const v = raw?.trim().toUpperCase()
  if (v === 'LEADER') return 'leader'
  if (v === 'MEMBER') return 'member'
  return 'individual'
}

function mapSubmissionStatus(raw?: string): AssignmentSubmissionRowStatusKey {
  const v = raw?.trim().toUpperCase()
  /** 승인·수정 요청(피드백) 뒤에도 제출한 내역이다. 서버 목록 기준 `SUBMITTED_STATUSES`와 같게 센다. */
  if (
    v === 'SUBMITTED' ||
    v === 'APPROVED' ||
    v === 'CONFIRMED' ||
    v === 'REJECTED' ||
    v === 'COMPLETED'
  ) {
    return 'submitted'
  }
  if (v === 'SCHEDULED' || v === 'PENDING') return 'scheduled'
  if (v === 'NONE') return 'none'
  return 'not_submitted'
}

function mapLectureProgress(raw?: string): LectureProgressDisplayKey {
  const v = raw?.trim().toUpperCase()
  if (v === 'COMPLETED' || v === 'DONE') return 'completed'
  return 'scheduled'
}

function formatSubmittedAt(value?: string): string {
  if (!value?.trim()) return '-'
  const parsed = dayjs(value)
  return parsed.isValid() ? formatYmdSpacedParenWeekday(parsed) : value
}

/** 서버가 설문 행 일정 칸에 양식 코드를 그대로 보낼 때 쓰는 화면 용어 */
const FORM_TYPE_SESSION_LABELS: Record<string, string> = {
  SURVEY: '설문조사',
  SATISFACTION: '만족도조사',
  SATISFACTION_SURVEY: '만족도조사',
  PROGRAM_SATISFACTION: '만족도조사',
  LECTURE_EVALUATION: '강의평가',
}

/** 「교육 진행 일정」 칸 — 영문 양식 코드(`SATISFACTION` 등)는 한글 용어로 바꾼다. */
function resolveEducationSessionLabel(label: string | undefined, submittedAt: string | undefined): string {
  const trimmed = label?.trim()
  if (!trimmed) return formatSubmittedAt(submittedAt)
  return FORM_TYPE_SESSION_LABELS[trimmed.toUpperCase()] ?? trimmed
}

function finitePositiveId(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined
}

/** 링크는 http(s)만 연다 */
function safeHttpUrl(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim()
  return trimmed && /^https?:\/\//i.test(trimmed) ? trimmed : undefined
}

/** 「제출 파일」 칸 — 서버 `files[]`·`links[]`. `files[]`가 없으면 `submissionFileIds[]`로만 만든다. */
function mapSubmissionItems(
  item: MemberAssignmentSubmissionResponse,
  submissionFileIds: number[] | undefined
): AssignmentSubmissionItem[] {
  const files: AssignmentSubmissionItem[] = (item.files ?? []).flatMap(file => {
    const fileObjectId = finitePositiveId(file.fileObjectId)
    const submissionFileId = finitePositiveId(file.submissionFileId)
    if (fileObjectId == null && submissionFileId == null) return []
    return [
      {
        kind: 'file' as const,
        fileName: file.originalFileName?.trim() || '제출 파일',
        ...(fileObjectId != null ? { fileObjectId } : {}),
        ...(submissionFileId != null ? { submissionFileId } : {}),
        ...(typeof file.downloadable === 'boolean' ? { downloadable: file.downloadable } : {}),
      },
    ]
  })
  const fallbackFiles: AssignmentSubmissionItem[] =
    files.length === 0
      ? (submissionFileIds ?? []).map((submissionFileId, index, ids) => ({
          kind: 'file' as const,
          fileName: ids.length > 1 ? `제출 파일 ${index + 1}` : '제출 파일',
          submissionFileId,
        }))
      : []
  const links: AssignmentSubmissionItem[] = (item.links ?? []).flatMap(link => {
    const href = safeHttpUrl(link.url)
    if (!href) return []
    return [{ kind: 'link' as const, label: link.displayName?.trim() || href, href }]
  })
  return [...files, ...fallbackFiles, ...links]
}

function formatPeriodLabel(start?: string, end?: string, label?: string): string {
  if (label?.trim()) return label.trim()
  const startLabel = formatSubmittedAt(start)
  const endLabel = formatSubmittedAt(end)
  if (startLabel !== '-' && endLabel !== '-') return `${startLabel} ~ ${endLabel}`
  if (startLabel !== '-') return startLabel
  if (endLabel !== '-') return endLabel
  return '-'
}

export function mapMemberAssignmentSubmissionsToDetail(
  submissions: MemberAssignmentSubmissionResponse[],
  programTitle: string,
  studentName: string
): AssignmentSubmissionDetail {
  const rows: AssignmentSubmissionTableRow[] = submissions.map((item, index) => {
    const extended = item as MemberAssignmentSubmissionResponseExtended
    const submissionFileIds = extended.submissionFileIds?.filter(
      (id): id is number => typeof id === 'number' && Number.isFinite(id)
    )
    const canViewFromFiles = (submissionFileIds?.length ?? 0) > 0
    const canViewFromCount = (item.fileCount ?? 0) > 0
    const formResponseIdRaw = extended.formResponseId ?? item.submissionId
    const formResponseId =
      typeof formResponseIdRaw === 'number' && Number.isFinite(formResponseIdRaw)
        ? formResponseIdRaw
        : undefined

    return {
      id: String(item.submissionId ?? index + 1),
      // 회차 번호는 서버 값만. 행 순서로 회차를 만들지 않는다
      roundNumber: extended.roundNumber ?? null,
      teamRole: mapTeamRole(extended.teamRole),
      teamName: extended.teamName?.trim() || '-',
      educationDateLabel: resolveEducationSessionLabel(
        extended.educationSessionLabel,
        item.submittedAt
      ),
      assignmentPeriodLabel: formatPeriodLabel(
        extended.assignmentPeriodStart,
        extended.assignmentPeriodEnd,
        extended.assignmentPeriodLabel
      ),
      lectureProgress: extended.lectureProgress
        ? mapLectureProgress(extended.lectureProgress)
        : mapLectureProgress(item.responseStatus),
      submissionStatus: extended.submissionStatus
        ? mapSubmissionStatus(extended.submissionStatus)
        : mapSubmissionStatus(item.responseStatus),
      canViewAssignment: canViewFromFiles || canViewFromCount || formResponseId != null,
      submissionFileIds,
      submissionItems: mapSubmissionItems(item, submissionFileIds),
      formResponseId,
    }
  })

  return {
    programTitle: programTitle.trim() || '프로그램',
    studentName: studentName.trim() || '-',
    rows,
  }
}
