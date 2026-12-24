/**
 * 학교 상세 — 기본 정보 하단 소속 교사 목록
 */

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { ColumnsType } from 'antd/es/table'
import type { AffiliatedTeacherLinkTarget, SchoolAffiliatedTeacherRow, SchoolTeacherEmploymentStatus } from '@/types/user'
import { CmsButton } from '@/shared/ui'
import { MASKING_POLICY } from '@/shared/constants/download-policy'
import { TABLE_COLUMN_WIDTHS, TABLE_CONFIG } from '@/shared/constants/table'
import { formatDateDot } from '@/shared/utils'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import { CmsDataTable } from '@/shared/ui/cms-data-table'
import {
  SCHOOL_TEACHER_EMPLOYMENT_STATUS_DROPDOWN_OPTIONS,
  isSchoolAffiliatedTeacherRowSelectable,
  isSchoolTeacherEmploymentMutedStatus,
  requestSchoolTeacherEmploymentDropdownOpen,
} from '@/features/user/detail/lib/school-teacher-employment-status'
import { guardAdminAction } from '@/shared/lib/admin-role-policy'
import { useSessionAdminRoleCode } from '@/shared/lib/use-session-admin-role-code'
import { StatusDropdownCell, STATUS_DROPDOWN_CELL_CLASSNAME } from '@/shared/components'
import { getCompactEmploymentStatusTag } from '@/shared/lib/status-tag-specs'
import { useContainerFitTableScrollX } from '@/shared/lib/resolve-table-min-scroll-x'
import { useCmsAlert } from '@/shared/ui/cms-alert-modal-provider'
import './school-affiliated-teachers-section.css'
import { NO_SELECTION_ALERT } from '@/shared/constants/no-selection-alert'

/** 시안 4427:46312: 소속 교사 표 체크박스 열 60 (회원 목록과 같음) */
const AFFILIATED_TEACHERS_SELECTION_COLUMN_WIDTH = 60

const SCHOOL_AFFILIATED_TEACHER_EMPLOYMENT_COLUMN_WIDTH = 160

export interface SchoolAffiliatedTeachersSectionProps {
  rows: SchoolAffiliatedTeacherRow[]
  /** 상단「개인정보 상세보기」로 마스킹 해제된 경우 연락처·이메일 원문 표시 */
  personalInfoRevealed?: boolean
  /** 선택 교사 일괄 탈퇴 */
  onWithdrawSelected?: (teacherIds: string[]) => void
  /** `linkedUserId`가 있는 행 클릭 시 해당 CMS 회원 상세로 이동 */
  onLinkedUserClick?: (target: AffiliatedTeacherLinkTarget) => void
  /** 재직 현황 변경 시 (API 연동 시 저장 로직 연결) */
  onEmploymentStatusChange?: (
    teacherId: string,
    status: SchoolTeacherEmploymentStatus
  ) => void | Promise<void>
}

function isCheckboxClickTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return Boolean(target.closest('.ant-checkbox-wrapper, .ant-checkbox'))
}

export function SchoolAffiliatedTeachersSection({
  rows,
  personalInfoRevealed = false,
  onWithdrawSelected,
  onLinkedUserClick,
  onEmploymentStatusChange,
}: SchoolAffiliatedTeachersSectionProps) {
  const { showAlert } = useCmsAlert()
  const roleCode = useSessionAdminRoleCode()
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [employmentPatchById, setEmploymentPatchById] = useState<
    Partial<Record<string, SchoolTeacherEmploymentStatus>>
  >({})
  const [openEmploymentDropdownId, setOpenEmploymentDropdownId] = useState<string | null>(null)

  /** 서버(부모) rows가 바뀌면 로컬 재직 패치 초기화 */
  const rowsStableKey = useMemo(
    () => rows.map(r => `${r.id}:${r.employmentStatus}`).join(','),
    [rows]
  )
  useEffect(() => {
    setEmploymentPatchById({})
  }, [rowsStableKey])

  type Row = SchoolAffiliatedTeacherRow & { key: string }

  const dataSource = useMemo<Row[]>(
    () =>
      rows.map(r => ({
        ...r,
        key: r.id,
        employmentStatus: employmentPatchById[r.id] ?? r.employmentStatus,
      })),
    [rows, employmentPatchById]
  )

  const selectableRowIds = useMemo(
    () =>
      new Set(
        dataSource
          .filter(row => isSchoolAffiliatedTeacherRowSelectable(row.employmentStatus))
          .map(row => row.id)
      ),
    [dataSource]
  )

  useEffect(() => {
    setSelectedRowKeys(prev => prev.filter(key => selectableRowIds.has(String(key))))
  }, [selectableRowIds])

  const handleEmploymentStatusChange = useCallback(
    (teacherId: string, next: SchoolTeacherEmploymentStatus) => {
      if (!guardAdminAction({ roleCode, action: 'write' })) return
      setEmploymentPatchById(prev => ({ ...prev, [teacherId]: next }))
      setOpenEmploymentDropdownId(null)
      void onEmploymentStatusChange?.(teacherId, next)
    },
    [onEmploymentStatusChange, roleCode]
  )

  const columns: ColumnsType<Row> = useMemo(
    () => [
      {
        title: 'No.',
        key: 'no',
        width: TABLE_COLUMN_WIDTHS.index,
        align: 'center',
        render: (_: unknown, __: Row, index: number) => rows.length - index,
      },
      {
        title: '교사명',
        dataIndex: 'name',
        key: 'name',
        align: 'center',
      },
      {
        title: '연락처',
        dataIndex: 'phone',
        key: 'phone',
        align: 'center',
        render: (phone: string) =>
          personalInfoRevealed ? (phone?.trim() ? phone : '-') : MASKING_POLICY.phone(phone),
      },
      {
        title: '이메일',
        dataIndex: 'email',
        key: 'email',
        ellipsis: true,
        align: 'center',
        render: (email: string) =>
          personalInfoRevealed ? (email?.trim() ? email : '-') : MASKING_POLICY.email(email),
      },
      {
        title: '재직 현황',
        dataIndex: 'employmentStatus',
        key: 'employmentStatus',
        /** 시안(4427:46312) — No 80 · 재직 현황 160 고정, 교사명·연락처·이메일·가입일은 남은 폭 균등 */
        width: SCHOOL_AFFILIATED_TEACHER_EMPLOYMENT_COLUMN_WIDTH,
        align: 'center',
        onCell: () => ({
          className: STATUS_DROPDOWN_CELL_CLASSNAME,
          onClick: (e: React.MouseEvent<HTMLTableCellElement>) => e.stopPropagation(),
        }),
        render: (_: unknown, record: Row) => (
          <StatusDropdownCell<SchoolTeacherEmploymentStatus>
            status={record.employmentStatus}
            statusOptions={SCHOOL_TEACHER_EMPLOYMENT_STATUS_DROPDOWN_OPTIONS}
            getTag={getCompactEmploymentStatusTag}
            isItemDisabled={(cur, opt) => cur === opt}
            // 다른 학교로 옮긴 전근 이력 행은 서버가 변경을 받지 않아 태그만 표시한다.
            onChange={
              record.currentAffiliation === false
                ? undefined
                : next => handleEmploymentStatusChange(record.id, next)
            }
            isOpen={openEmploymentDropdownId === record.id}
            onOpenChange={open =>
              requestSchoolTeacherEmploymentDropdownOpen(open, roleCode, nextOpen =>
                setOpenEmploymentDropdownId(nextOpen ? record.id : null)
              )
            }
          />
        ),
      },
      {
        title: '가입일',
        dataIndex: 'joinedAt',
        key: 'joinedAt',
        align: 'center',
        render: (d: Row['joinedAt']) => formatDateDot(d),
      },
    ],
    [
      rows.length,
      openEmploymentDropdownId,
      handleEmploymentStatusChange,
      personalInfoRevealed,
      roleCode,
    ]
  )

  const { tableWrapRef, tableScrollX } = useContainerFitTableScrollX(
    columns as ColumnsType<unknown>,
    {
      includeSelection: true,
      selectionWidth: AFFILIATED_TEACHERS_SELECTION_COLUMN_WIDTH,
    }
  )

  const handleWithdraw = () => {
    if (selectedRowKeys.length === 0) {
      showAlert(NO_SELECTION_ALERT)
      return
    }
    onWithdrawSelected?.(selectedRowKeys.map(String))
  }

  const handleRowClick = (record: Row) => {
    if (!isSchoolAffiliatedTeacherRowSelectable(record.employmentStatus)) return
    const targetId =
      record.linkedUserId?.trim() ||
      (record.teacherMemberId != null ? String(record.teacherMemberId) : '')
    if (!targetId) return
    onLinkedUserClick?.({
      userId: targetId,
      teacherMemberId: record.teacherMemberId,
      name: record.name,
      assignedGrade: record.assignedGrade,
    })
  }

  return (
    <section className="school-affiliated-teachers-section">
      <header className="school-affiliated-teachers-section__header">
        <div className="school-affiliated-teachers-section__header-lead">
          <h2 className="detail-info-form__title">소속 교사 목록</h2>
          <div className="detail-info-form__description">{`총 ${rows.length}건`}</div>
        </div>
        <div className="school-affiliated-teachers-section__header-end">
          <CmsButton variant="delete" size="medium" onClick={handleWithdraw}>
            회원 탈퇴
          </CmsButton>
        </div>
      </header>
      <DetailInfoForm title="소속 교사 목록" hideHeader className="school-affiliated-teachers-section__form">
        <DetailInfoForm.Row type="custom">
          <div
            ref={tableWrapRef}
            className="school-affiliated-teachers-section__body cms-data-table-fit-scroll-wrap"
            style={
              {
                '--table-selection-column-width': `${AFFILIATED_TEACHERS_SELECTION_COLUMN_WIDTH}px`,
              } as CSSProperties
            }
          >
            <CmsDataTable
              className="cms-data-table cms-data-table--fit-scroll school-affiliated-teachers-section__table"
              rowSelection={{
                columnWidth: AFFILIATED_TEACHERS_SELECTION_COLUMN_WIDTH,
                selectedRowKeys,
                onChange: keys => setSelectedRowKeys(keys),
                getCheckboxProps: record => ({
                  disabled: !isSchoolAffiliatedTeacherRowSelectable(record.employmentStatus),
                }),
              }}
              columns={columns}
              dataSource={dataSource}
              pagination={false}
              size={TABLE_CONFIG.size}
              bordered={TABLE_CONFIG.bordered}
              /* 고정 폭 없는 열(교사명·연락처·이메일·가입일)을 내용 길이와 무관하게 균등 분배 */
              tableLayout="fixed"
              scroll={tableScrollX != null ? { x: tableScrollX } : undefined}
              rowKey="id"
              onRow={record => {
                const selectable = isSchoolAffiliatedTeacherRowSelectable(record.employmentStatus)
                const linked =
                  (record.linkedUserId || record.teacherMemberId != null) && onLinkedUserClick
                return {
                  className: isSchoolTeacherEmploymentMutedStatus(record.employmentStatus)
                    ? 'school-affiliated-teachers-section__row--muted-text'
                    : undefined,
                  onClick: e => {
                    if (isCheckboxClickTarget(e.target)) return
                    handleRowClick(record)
                  },
                  style: selectable && linked ? { cursor: 'pointer' } : undefined,
                }
              }}
            />
          </div>
        </DetailInfoForm.Row>
      </DetailInfoForm>
    </section>
  )
}
