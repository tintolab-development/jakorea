/**
 * 과제·설문 제출 내역 모달
 * 학교 상세 > 학생 명단, 회원 상세 등에서 "내역 보기" 시 노출
 * 회원 상세(프로그램 수강 이력)에서는 조회만 — [피드백 작성]을 두지 않는다.
 */

import { useCallback, useMemo, useState } from 'react'
import { ContentModal } from '@/shared/ui/content-modal'
import { CmsButton } from '@/shared/ui'
import { FilterTableLayout } from '@/shared/components/filter-table-layout'
import type { Application } from '@/types/domain'
import type { SchoolDetailStudentRow } from '../model/school-detail-types'
import {
  type AssignmentSubmissionDetail,
  type AssignmentSubmissionFileItem,
  type AssignmentSubmissionTableRow,
  type AssignmentTeamRoleKey,
} from '../model/school-detail-types'
import {
  getAssignmentSubmissionDetail,
  getAssignmentSubmissionDetailForApplication,
  updateAssignmentSubmissionTeamRole,
} from '../lib/school-detail'
import { downloadFormSubmissionFileRemote } from '@/features/user/api/member-program-history-api-client'
import { downloadAdminFile } from '@/shared/lib/admin-file-upload'
import { getMemberApiErrorMessage } from '@/features/user/api/get-member-api-error'
import { useCmsAlert } from '@/shared/ui/cms-alert-modal-provider'
import { handleError } from '@/shared/utils/error-handler'
import {
  AssignmentSubmissionHistoryTable,
  mapAssignmentSubmissionRowsWithNo,
  useAssignmentSubmissionHistoryColumns,
} from './assignment-submission-history-table'
import { ButtonDownloadIcon } from '@/shared/ui/icons/ButtonIcons'
import './assignment-submission-modal.css'

export interface AssignmentSubmissionModalProps {
  open: boolean
  onCancel: () => void
  programTitle?: string
  student?: SchoolDetailStudentRow | null
  schoolId?: string
  application?: Application | null
  userName?: string
  /** remote API 상세 — 지정 시 mock 미사용 */
  remoteDetail?: AssignmentSubmissionDetail | null
  remoteDetailLoading?: boolean
  onBulkDownload?: () => void | Promise<void>
  bulkDownloadLoading?: boolean
}

const DEFAULT_PROGRAM_TITLE = '프로그램'

export function AssignmentSubmissionModal({
  open,
  onCancel,
  programTitle = DEFAULT_PROGRAM_TITLE,
  student = null,
  schoolId = '',
  application = null,
  userName = '',
  remoteDetail = undefined,
  remoteDetailLoading = false,
  onBulkDownload,
  bulkDownloadLoading = false,
}: AssignmentSubmissionModalProps) {
  const { showAlert } = useCmsAlert()
  const isRemoteDetail = remoteDetail !== undefined
  const [assignmentRoleRevision, setAssignmentRoleRevision] = useState(0)
  const detail: AssignmentSubmissionDetail | null = useMemo(() => {
    if (remoteDetail !== undefined) return remoteDetail
    void assignmentRoleRevision
    if (!open) return null
    const title = programTitle.trim() || DEFAULT_PROGRAM_TITLE
    if (application && userName) {
      return getAssignmentSubmissionDetailForApplication(application, userName, title)
    }
    if (student && schoolId) {
      return getAssignmentSubmissionDetail(student, schoolId, title)
    }
    return null
  }, [
    open,
    student,
    schoolId,
    application,
    userName,
    programTitle,
    assignmentRoleRevision,
    remoteDetail,
  ])

  const [openTeamRoleDropdownRowId, setOpenTeamRoleDropdownRowId] = useState<string | null>(null)

  const handleModalCancel = useCallback(() => {
    setOpenTeamRoleDropdownRowId(null)
    onCancel()
  }, [onCancel])

  /** 제출 파일 이름 클릭 — 프로그램 참여자 상세와 같이 미리보기 없이 바로 내려받는다 */
  const handleDownloadSubmissionFile = useCallback(
    async (item: AssignmentSubmissionFileItem, row: AssignmentSubmissionTableRow) => {
      if (item.downloadable === false) {
        showAlert({ title: '안내', content: '이 과제는 다운로드할 수 없습니다.' })
        return
      }
      try {
        if (item.fileObjectId != null) {
          await downloadAdminFile({ fileObjectId: item.fileObjectId, fileName: item.fileName })
          return
        }
        if (item.submissionFileId != null) {
          await downloadFormSubmissionFileRemote(
            item.submissionFileId,
            row.roundNumber != null ? `과제_${row.roundNumber}회차` : '과제'
          )
          return
        }
        showAlert({ title: '안내', content: '다운로드할 과제 파일 정보가 없습니다.' })
      } catch (error) {
        handleError(error, { context: 'assignmentSubmissionModal.downloadFile' })
        showAlert({
          title: '안내',
          content: getMemberApiErrorMessage(error, '과제 파일 다운로드에 실패했습니다.'),
        })
      }
    },
    [showAlert]
  )

  const downloadSubmissionFileFromCell = useCallback(
    (item: AssignmentSubmissionFileItem, row: AssignmentSubmissionTableRow) => {
      void handleDownloadSubmissionFile(item, row)
    },
    [handleDownloadSubmissionFile]
  )

  const handleAssignmentTeamRoleChange = useCallback(
    (rowId: string, newRole: AssignmentTeamRoleKey) => {
      updateAssignmentSubmissionTeamRole(rowId, newRole)
      setAssignmentRoleRevision(n => n + 1)
    },
    []
  )

  const handleTeamRoleDropdownOpenChange = useCallback((rowId: string, openDropdown: boolean) => {
    setOpenTeamRoleDropdownRowId(openDropdown ? rowId : null)
  }, [])

  const columns = useAssignmentSubmissionHistoryColumns({
    isRemoteDetail,
    openTeamRoleDropdownRowId,
    onTeamRoleDropdownOpenChange: handleTeamRoleDropdownOpenChange,
    onTeamRoleChange: handleAssignmentTeamRoleChange,
    onDownloadFile: downloadSubmissionFileFromCell,
  })

  const tableRows = useMemo(
    () => (detail?.rows ? mapAssignmentSubmissionRowsWithNo(detail.rows) : []),
    [detail?.rows]
  )

  const footer = (
    <>
      <CmsButton
        variant="secondary"
        size="medium"
        className="assignment-submission-modal__footer-btn assignment-submission-modal__footer-btn--close"
        onClick={handleModalCancel}
      >
        닫기
      </CmsButton>
      <CmsButton
        variant="primary"
        size="medium"
        className="assignment-submission-modal__footer-btn assignment-submission-modal__footer-btn--bulk"
        icon={<ButtonDownloadIcon />}
        loading={bulkDownloadLoading}
        disabled={onBulkDownload == null}
        onClick={() => {
          if (onBulkDownload) void onBulkDownload()
        }}
      >
        과제 일괄 다운로드
      </CmsButton>
    </>
  )

  const headerDescription =
    detail != null
      ? `**[${detail.programTitle}]** 프로그램의 과제 및 설문 제출 내역입니다.`
      : undefined

  return (
    <ContentModal
      open={open}
      onCancel={handleModalCancel}
      title="과제 및 설문 제출 내역"
      description={headerDescription}
      footer={footer}
      size="large"
      className="assignment-submission-modal"
    >
      <div className="assignment-submission-modal__body">
        {detail != null || remoteDetailLoading ? (
          <FilterTableLayout
            className="assignment-submission-modal__table-layout"
            showFilter={false}
            bordered={false}
            fields={[]}
            filters={{}}
            onFilterChange={() => {}}
            onSearch={() => {}}
            title="과제 및 설문 제출 목록"
            description={detail != null ? `총 ${detail.rows.length}건` : undefined}
            hideExcelDownload
            contentLoading={remoteDetailLoading}
          >
            {detail != null ? (
              <AssignmentSubmissionHistoryTable rows={tableRows} columns={columns} />
            ) : null}
          </FilterTableLayout>
        ) : null}
      </div>
    </ContentModal>
  )
}
