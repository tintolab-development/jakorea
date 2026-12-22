import { useMemo, useCallback, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { MemberWithdrawGuideModal } from '@/features/user/shared/ui/member-withdraw-guide-modal'
import { LectureAttendanceModal } from '@/features/program/general/ui/lecture-attendance-modal'
import { AssignmentSubmissionModal } from '@/features/program/general/ui/assignment-submission-modal'
import { InstructorPermissionRevokeModal } from '@/features/user/detail/ui/modal/instructor-permission-revoke-modal'
import { MemberAdminCommentModal } from '@/features/user/detail/ui/modal/member-admin-comment-modal'
import { useUserDetailFullpageShell } from './user-detail-fullpage-shell-context'
import { InstitutionDeleteBlockedModal } from '@/features/user/shared/ui/institution-delete-blocked-modal'
import { JaGradeEvaluationModal } from '@/features/user/detail/ui/modal/ja-grade-evaluation-modal'
import { isMembersRemoteEnabled } from '@/features/user/api/member-remote-capabilities'
import {
  resolveMemberApplicationIdFromApplication,
  resolveMemberApplicationTypeFromApplication,
} from '@/features/user/api/member-program-history-ids'
import { fetchApplicationAssignmentSubmissionsRemote } from '@/features/user/api/members-api-client'
import {
  downloadMemberApplicationAssignmentFilesZipRemote,
  fetchApplicationLectureAttendanceRemote,
  formatAssignmentFilesDownloadErrorMessage,
} from '@/features/user/api/member-program-history-api-client'
import { mapMemberAssignmentSubmissionsToDetail } from '@/features/user/api/map-member-assignment-submissions'
import { mapMemberLectureAttendanceToDetail } from '@/features/user/api/map-member-lecture-attendance'
import {
  downloadBlob,
  generateFilename,
  ruleFileNameFromContentDisposition,
} from '@/shared/utils/file-download'
import { useCmsAlert } from '@/shared/ui/cms-alert-modal-provider'

export function UserDetailFullpageModalsStack() {
  const { showAlert } = useCmsAlert()
  const {
    modals,
    displayUser,
    withdrawConfirmOpen,
    withdrawConfirmLoading,
    onWithdrawModalCancel,
    onWithdrawModalConfirm,
    institutionDeleteBlockedOpen,
    onCloseInstitutionDeleteBlocked,
    derived,
    instructorPermissionRevokeOpen,
    onCloseInstructorPermissionRevoke,
    onConfirmInstructorPermissionRevoke,
    jaGradeEvaluationOpen,
    onCloseJaGradeEvaluation,
    onCompleteJaGradeEvaluation,
    scheduleChangeCount,
    basicInfoEditing,
    basicInfoEditScope,
    basicInfoDraft,
    basicInfoSaveLoading,
    adminCommentAllowEmpty,
    onCancelBasicInfoEdit,
    onSaveBasicInfoEdit,
    onBasicInfoDraftChange,
  } = useUserDetailFullpageShell()

  const { sections } = derived
  const membersRemote = isMembersRemoteEnabled()
  const assignmentApplication = modals.assignment.data
  const attendanceApplication = modals.lectureAttendance.data
  const memberId = displayUser.memberId
  const assignmentId =
    assignmentApplication != null
      ? resolveMemberApplicationIdFromApplication(assignmentApplication)
      : undefined
  const attendanceApplicationId =
    attendanceApplication != null
      ? resolveMemberApplicationIdFromApplication(attendanceApplication)
      : undefined

  const assignmentSubmissionsQuery = useQuery({
    queryKey: ['member-detail-assignment-submissions', memberId, assignmentId],
    enabled: Boolean(
      membersRemote && modals.assignment.open && memberId != null && assignmentId != null
    ),
    queryFn: () => fetchApplicationAssignmentSubmissionsRemote(memberId!, assignmentId!),
  })

  const lectureAttendanceQuery = useQuery({
    queryKey: ['member-detail-lecture-attendance', memberId, attendanceApplicationId],
    enabled: Boolean(
      membersRemote &&
      modals.lectureAttendance.open &&
      memberId != null &&
      attendanceApplicationId != null
    ),
    queryFn: () => fetchApplicationLectureAttendanceRemote(memberId!, attendanceApplicationId!),
    retry: false,
  })

  const attendanceSummaryOnly = useMemo(() => {
    if (!membersRemote || !modals.lectureAttendance.open || !attendanceApplication) return undefined
    const summary = attendanceApplication.lectureAttendance?.trim()
    return summary || undefined
  }, [membersRemote, modals.lectureAttendance.open, attendanceApplication])

  const assignmentRemoteDetail = useMemo(() => {
    if (!membersRemote || !assignmentApplication || !modals.assignment.open) return undefined
    const submissions = assignmentSubmissionsQuery.data
    if (!submissions) return null
    const programTitle =
      (assignmentApplication.customFields?.programName as string | undefined)?.trim() || '프로그램'
    return mapMemberAssignmentSubmissionsToDetail(submissions, programTitle, displayUser.name)
  }, [
    membersRemote,
    assignmentApplication,
    modals.assignment.open,
    assignmentSubmissionsQuery.data,
    displayUser.name,
  ])

  const attendanceRemoteDetail = useMemo(() => {
    if (!membersRemote || !modals.lectureAttendance.open) return undefined
    if (lectureAttendanceQuery.isLoading) return undefined
    if (lectureAttendanceQuery.isError || !lectureAttendanceQuery.data) {
      return attendanceSummaryOnly ? undefined : null
    }
    const mapped = mapMemberLectureAttendanceToDetail(lectureAttendanceQuery.data, displayUser.name)
    if (mapped.sessions.length === 0 && attendanceSummaryOnly) return undefined
    return mapped
  }, [
    membersRemote,
    modals.lectureAttendance.open,
    lectureAttendanceQuery.isLoading,
    lectureAttendanceQuery.isError,
    lectureAttendanceQuery.data,
    attendanceSummaryOnly,
    displayUser.name,
  ])

  const [assignmentBulkDownloading, setAssignmentBulkDownloading] = useState(false)

  const handleAssignmentBulkDownload = useCallback(async () => {
    if (memberId == null || assignmentId == null || assignmentApplication == null) return
    setAssignmentBulkDownloading(true)
    try {
      // 서버 명세의 과제 ZIP API(assignment-files/download) — 프로그램 참여자 상세와 같은 경로.
      const { zip, contentDisposition } = await downloadMemberApplicationAssignmentFilesZipRemote({
        memberId,
        applicationId: assignmentId,
        applicationType: resolveMemberApplicationTypeFromApplication(assignmentApplication),
      })
      const fileName = ruleFileNameFromContentDisposition(
        contentDisposition,
        generateFilename(`과제_일괄_${displayUser.name.trim() || '회원'}`, 'zip')
      )
      // 서버가 파일별 다운로드 감사 로그를 남긴다.
      await downloadBlob(zip, fileName, { skipAccessLog: true })
    } catch (error) {
      showAlert({
        title: '안내',
        content: formatAssignmentFilesDownloadErrorMessage(error),
      })
    } finally {
      setAssignmentBulkDownloading(false)
    }
  }, [memberId, assignmentId, assignmentApplication, displayUser.name, showAlert])

  return (
    <>
      <InstitutionDeleteBlockedModal
        open={institutionDeleteBlockedOpen}
        onClose={onCloseInstitutionDeleteBlocked}
        selectedCount={1}
      />
      {withdrawConfirmOpen && sections.withdraw.isSchoolDelete ? (
        <MemberWithdrawGuideModal
          open
          onCancel={onWithdrawModalCancel}
          onConfirm={onWithdrawModalConfirm}
          variant="school_delete"
          displayName={displayUser.schoolInfo?.schoolName?.trim() || displayUser.name}
          confirmLoading={withdrawConfirmLoading}
        />
      ) : null}
      {withdrawConfirmOpen && !sections.withdraw.isSchoolDelete ? (
        <MemberWithdrawGuideModal
          open
          onCancel={onWithdrawModalCancel}
          onConfirm={onWithdrawModalConfirm}
          variant="member_withdraw"
          displayName={displayUser.name}
          confirmLoading={withdrawConfirmLoading}
        />
      ) : null}
      <InstructorPermissionRevokeModal
        open={instructorPermissionRevokeOpen}
        instructorName={displayUser.name}
        onCancel={onCloseInstructorPermissionRevoke}
        onConfirm={onConfirmInstructorPermissionRevoke}
      />
      <MemberAdminCommentModal
        open={basicInfoEditing && basicInfoEditScope === 'comment'}
        value={basicInfoDraft?.adminComment ?? ''}
        loading={basicInfoSaveLoading}
        allowEmpty={adminCommentAllowEmpty}
        mode={adminCommentAllowEmpty ? 'edit' : 'create'}
        onChange={value => onBasicInfoDraftChange({ adminComment: value })}
        onCancel={onCancelBasicInfoEdit}
        onConfirm={() => {
          void onSaveBasicInfoEdit()
        }}
      />

      <LectureAttendanceModal
        open={modals.lectureAttendance.open}
        onCancel={modals.lectureAttendance.close}
        application={modals.lectureAttendance.data ?? undefined}
        userName={displayUser.name}
        remoteDetail={membersRemote ? attendanceRemoteDetail : undefined}
        attendanceSummaryOnly={membersRemote ? attendanceSummaryOnly : undefined}
        remoteDetailLoading={membersRemote && lectureAttendanceQuery.isLoading}
      />
      <AssignmentSubmissionModal
        open={modals.assignment.open}
        onCancel={modals.assignment.close}
        application={modals.assignment.data ?? undefined}
        userName={displayUser.name}
        programTitle={(
          assignmentApplication?.customFields?.programName as string | undefined
        )?.trim()}
        remoteDetail={membersRemote ? assignmentRemoteDetail : undefined}
        remoteDetailLoading={membersRemote && assignmentSubmissionsQuery.isLoading}
        onBulkDownload={membersRemote ? handleAssignmentBulkDownload : undefined}
        bulkDownloadLoading={assignmentBulkDownloading}
      />
      <JaGradeEvaluationModal
        open={jaGradeEvaluationOpen}
        instructorMemberId={displayUser.memberId}
        instructorUserId={displayUser.id}
        scheduleChangeCount={scheduleChangeCount ?? 0}
        onClose={onCloseJaGradeEvaluation}
        onComplete={onCompleteJaGradeEvaluation}
      />
    </>
  )
}
