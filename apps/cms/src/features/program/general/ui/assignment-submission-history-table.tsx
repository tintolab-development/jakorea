/**
 * 과제·설문 제출 내역 테이블 — 회원 상세 모달·프로그램 참여자 상세 공통 SSOT
 * (열 순서·라벨·제출 파일 셀·역할 태그)
 */

import { useMemo, type ReactNode } from 'react'
import type { ColumnsType } from 'antd/es/table'
import { CMS_DATA_TABLE_CELL_H40_ACTION_STACK_CLASS } from '@/shared/constants/table'
import { CmsDataTable } from '@/shared/ui/cms-data-table'
import { StatusDropdownCell, STATUS_DROPDOWN_CELL_CLASSNAME } from '@/shared/components'
import { StatusTag } from '@/shared/components/status-tag'
import { getAssignmentTeamRoleTag } from '@/shared/lib/status-tag-specs'
import { CmsButton } from '@/shared/ui'
import { formatCmsScheduleDisplayLabel } from '@/features/program/general/lib/organization-preferred-schedule-label'
import { renderProgramDetailPipeSeparated } from '@/features/program/shared/ui/program-detail-td-divider'
import {
  ASSIGNMENT_TEAM_ROLE_OPTIONS,
  LECTURE_PROGRESS_DISPLAY_LABELS,
  type AssignmentSubmissionFileItem,
  type AssignmentSubmissionTableRow,
  type AssignmentTeamRoleKey,
  type LectureProgressDisplayKey,
} from '@/features/program/general/model/school-detail-types'
import './assignment-submission-history-table.css'

export type AssignmentSubmissionHistoryTableRow = AssignmentSubmissionTableRow & {
  no: number
}

type StatusTextKind = 'scheduled' | 'completed' | 'undone'

function statusTextClassNames(kind: StatusTextKind): string {
  return `assignment-submission-modal__status-text assignment-submission-modal__status-text--${kind}`
}

function lectureProgressClass(key: LectureProgressDisplayKey): string {
  return key === 'scheduled' ? statusTextClassNames('scheduled') : statusTextClassNames('completed')
}

export function AssignmentSubmissionCellActionButton({
  children,
  onClick,
  disabled,
  loading,
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  loading?: boolean
}) {
  return (
    <div className="assignment-submission-history-table__cell-action">
      <CmsButton
        variant="default"
        size="medium" className="assignment-submission-history-table__cell-action-btn"
        disabled={disabled}
        loading={loading}
        onClick={onClick} >
        {children}
      </CmsButton>
    </div>
  )
}

/** 제출 파일 이름·링크 — 프로그램 참여자 상세와 같이 이름을 누르면 바로 내려받는다(미리보기 없음) */
function renderSubmissionItems(
  record: AssignmentSubmissionTableRow,
  onDownloadFile: (item: AssignmentSubmissionFileItem, row: AssignmentSubmissionTableRow) => void
) {
  const items = record.submissionItems ?? []
  return (
    <div className="assignment-submission-history-table__submission-links">
      {items.map((item, index) =>
        item.kind === 'link' ? (
          <a
            key={`${item.href}-${index}`}
            className="assignment-submission-history-table__submission-link"
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {item.label}
          </a>
        ) : (
          <button
            key={`${item.fileObjectId ?? item.submissionFileId ?? item.fileName}-${index}`}
            type="button"
            className="assignment-submission-history-table__submission-link"
            onClick={() => onDownloadFile(item, record)}
          >
            {item.fileName}
          </button>
        )
      )}
    </div>
  )
}

function renderSubmissionCell(
  record: AssignmentSubmissionTableRow,
  onDownloadFile: (item: AssignmentSubmissionFileItem, row: AssignmentSubmissionTableRow) => void,
  onOpenFeedback?: (row: AssignmentSubmissionTableRow) => void
) {
  if (record.lectureProgress === 'scheduled' || record.submissionStatus === 'none') {
    return '-'
  }

  if (record.submissionStatus === 'not_submitted') {
    return <span className={statusTextClassNames('undone')}>미제출</span>
  }

  if (record.submissionStatus === 'scheduled') {
    return <span className={statusTextClassNames('scheduled')}>진행 예정</span>
  }

  const hasSubmissionItems = (record.submissionItems?.length ?? 0) > 0
  const showFeedback =
    onOpenFeedback != null && record.formResponseId != null && Number.isFinite(record.formResponseId)

  if (record.submissionStatus === 'submitted' && (hasSubmissionItems || showFeedback)) {
    return (
      <div className="assignment-submission-history-table__cell-actions">
        {hasSubmissionItems ? (
          renderSubmissionItems(record, onDownloadFile)
        ) : (
          <span className={statusTextClassNames('completed')}>제출 완료</span>
        )}
        {showFeedback ? (
          <AssignmentSubmissionCellActionButton onClick={() => onOpenFeedback(record)}>
            피드백 작성
          </AssignmentSubmissionCellActionButton>
        ) : null}
      </div>
    )
  }

  if (record.submissionStatus === 'submitted') {
    return <span className={statusTextClassNames('completed')}>제출 완료</span>
  }

  return '-'
}

export function useAssignmentSubmissionHistoryColumns(options: {
  isRemoteDetail: boolean
  openTeamRoleDropdownRowId: string | null
  onTeamRoleDropdownOpenChange: (rowId: string, open: boolean) => void
  onTeamRoleChange: (rowId: string, role: AssignmentTeamRoleKey) => void
  onDownloadFile: (item: AssignmentSubmissionFileItem, row: AssignmentSubmissionTableRow) => void
  onOpenFeedback?: (row: AssignmentSubmissionTableRow) => void
}): ColumnsType<AssignmentSubmissionHistoryTableRow> {
  const {
    isRemoteDetail,
    openTeamRoleDropdownRowId,
    onTeamRoleDropdownOpenChange,
    onTeamRoleChange,
    onDownloadFile,
    onOpenFeedback,
  } = options

  return useMemo(
    () => [
      // 시안 4427:28184: No. 열 없음 — 역할120 / 팀명180 / 일정320 / 기간260 / 파일320 / 현황140
      {
        title: '역할',
        key: 'teamRole',
        width: 120,
        align: 'center',
        onCell: () => ({ className: STATUS_DROPDOWN_CELL_CLASSNAME }),
        render: (_value, record) => {
          if (record.teamRole === 'individual' || isRemoteDetail) {
            return (
              <div className="assignment-submission-modal__role-static">
                <StatusTag {...getAssignmentTeamRoleTag(record.teamRole)} />
              </div>
            )
          }

          return (
            <StatusDropdownCell<AssignmentTeamRoleKey>
              status={record.teamRole}
              statusOptions={ASSIGNMENT_TEAM_ROLE_OPTIONS}
              getTag={getAssignmentTeamRoleTag}
              isItemDisabled={(cur, opt) => cur === opt}
              onChange={newRole => onTeamRoleChange(record.id, newRole)}
              isOpen={openTeamRoleDropdownRowId === record.id}
              onOpenChange={open => onTeamRoleDropdownOpenChange(record.id, open)}
              emptyPlaceholder="-"
            />
          )
        },
      },
      {
        title: '팀명',
        dataIndex: 'teamName',
        key: 'teamName',
        width: 180,
        align: 'center',
        render: (value: string) => value?.trim() || '-',
      },
      {
        title: '교육 진행 일정',
        dataIndex: 'educationDateLabel',
        key: 'educationDateLabel',
        width: 320,
        align: 'center',
        render: (value: string | undefined) =>
          renderProgramDetailPipeSeparated(value ? formatCmsScheduleDisplayLabel(value) : value),
      },
      {
        title: '과제 제출 기간',
        dataIndex: 'assignmentPeriodLabel',
        key: 'assignmentPeriodLabel',
        width: 260,
        align: 'center',
        render: (value: string | undefined) =>
          value?.trim() ? formatCmsScheduleDisplayLabel(value) : '-',
      },
      {
        title: '제출 파일',
        key: 'submission',
        width: 320,
        align: 'center',
        onHeaderCell: () => ({ className: CMS_DATA_TABLE_CELL_H40_ACTION_STACK_CLASS }),
        onCell: () => ({ className: CMS_DATA_TABLE_CELL_H40_ACTION_STACK_CLASS }),
        render: (_value, record) =>
          renderSubmissionCell(record, onDownloadFile, onOpenFeedback),
      },
      {
        title: '교육 진행 현황',
        key: 'educationProgress',
        width: 140,
        align: 'center',
        render: (_value, record) => (
          <span className={lectureProgressClass(record.lectureProgress)}>
            {LECTURE_PROGRESS_DISPLAY_LABELS[record.lectureProgress]}
          </span>
        ),
      },
    ],
    [
      isRemoteDetail,
      onOpenFeedback,
      onDownloadFile,
      onTeamRoleChange,
      onTeamRoleDropdownOpenChange,
      openTeamRoleDropdownRowId,
    ]
  )
}

export function AssignmentSubmissionHistoryTable({
  rows,
  columns,
  loading = false,
}: {
  rows: AssignmentSubmissionHistoryTableRow[]
  columns: ColumnsType<AssignmentSubmissionHistoryTableRow>
  loading?: boolean
}) {
  return (
    <div className="assignment-submission-modal__table-outer">
      <CmsDataTable<AssignmentSubmissionHistoryTableRow>
        rowKey="id"
        /* 시안 4427:28184: No. 열 없음 — 공통 「첫 열 80」 규칙 제외(역할 120부터 시안 열 폭 그대로) */
        className="cms-data-table cms-data-table--skip-auto-no-col"
        columns={columns}
        dataSource={rows}
        loading={loading}
        pagination={false}
        tableLayout="fixed"
        scroll={{ x: 1340 }}
        rowClassName={record =>
          // 시안 4427:28184: 교육 진행 현황「진행 예정」행은 행 전체 40%
          record.lectureProgress === 'scheduled'
            ? 'assignment-submission-history-table__row--scheduled'
            : ''
        }
      />
    </div>
  )
}

/** 흐림 처리(교육 진행 현황「진행 예정」) 행은 아래로 모은다. 같은 묶음 안에서는 서버 순서를 유지한다. */
export function mapAssignmentSubmissionRowsWithNo(
  rows: AssignmentSubmissionTableRow[]
): AssignmentSubmissionHistoryTableRow[] {
  const ordered = [
    ...rows.filter(row => row.lectureProgress !== 'scheduled'),
    ...rows.filter(row => row.lectureProgress === 'scheduled'),
  ]
  return ordered.map((row, index) => ({
    ...row,
    no: index + 1,
  }))
}
