/**
 * 이사회 관리 패널 — 그룹 테이블 + 일괄 수정 + 등록/삭제
 *
 * 수정 모드 타이핑 성능: draft는 ref에만 쓰고, 셀 인풋은 로컬 state로 고립한다.
 * (부모 setState → columns 재생성 → 3테이블 전체 리렌더 방지)
 */

import { memo, useCallback, useEffect, useMemo, useRef, useState, type Key } from 'react'
import { Switch } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type {
  BoardMember,
  BoardMemberCreateInput,
  BoardMemberTextPatch,
  BoardRoleGroup,
} from '@/entities/board-members/model/types'
import {
  BOARD_ROLE_GROUP_LABELS,
  BOARD_ROLE_GROUP_ORDER,
} from '@/entities/board-members/model/types'
import {
  useBoardMembersList,
  useBulkUpdateBoardMembers,
  useCreateBoardMember,
  useRemoveBoardMembers,
  useReorderBoardMembersInGroup,
  useSetBoardMemberPublic,
} from '@/features/board-members/api/hooks'
import { BoardMemberFormModal } from '@/features/board-members/ui/board-member-form-modal'
import {
  BoardMemberDragHandle,
  BoardMembersSortableTable,
} from '@/features/board-members/ui/sortable-table'
import { requiredColumnTitle } from '@/features/board-members/ui/required-column-title'
import {
  CMS_TABLE_NO_COL_CLASS,
  CMS_TABLE_SORT_COL_CLASS,
  TABLE_COLUMN_WIDTHS,
} from '@/shared/constants/table'
import {
  CmsButton,
  CmsInput,
  ConfirmModal,
  NO_SELECTION_ALERT,
  REQUIRED_FIELDS_INCOMPLETE_ALERT,
  PageContentLoading,
  showDeleteCompletedAlert,
  showRegisterCompletedAlert,
  showSaveCompletedAlert,
  useCmsAlert,
} from '@/shared/ui'

import './board-panel.css'

/**
 * 시안 이사회 테이블 컬럼 폭
 * 선택 60 · 순서·No 80 · 공개 100 (공통 상수) + 나머지 비율
 */
/** Figma 01-2 함께하는 사람들_이사회 — 테이블 합계 1538px */
const BOARD_COLUMN_WIDTHS = {
  selection: TABLE_COLUMN_WIDTHS.checkbox,
  sort: TABLE_COLUMN_WIDTHS.sort,
  no: TABLE_COLUMN_WIDTHS.index,
  isPublic: TABLE_COLUMN_WIDTHS.usage,
  nameKo: 305,
  nameEn: 304,
  position: 305,
  affiliation: 304,
} as const

const BOARD_TABLE_SCROLL_X =
  BOARD_COLUMN_WIDTHS.selection +
  BOARD_COLUMN_WIDTHS.sort +
  BOARD_COLUMN_WIDTHS.no +
  BOARD_COLUMN_WIDTHS.isPublic +
  BOARD_COLUMN_WIDTHS.nameKo +
  BOARD_COLUMN_WIDTHS.nameEn +
  BOARD_COLUMN_WIDTHS.position +
  BOARD_COLUMN_WIDTHS.affiliation

type DraftFields = {
  nameKo: string
  nameEn: string
  position: string
  affiliation: string
}

type DraftMap = Record<string, DraftFields>

type DraftFieldKey = keyof DraftFields

function buildDraftMap(rows: BoardMember[]): DraftMap {
  return Object.fromEntries(
    rows.map(row => [
      row.id,
      {
        nameKo: row.nameKo,
        nameEn: row.nameEn,
        position: row.position,
        affiliation: row.affiliation,
      },
    ])
  )
}

function inlineFieldClass(isEditing: boolean) {
  return [
    'board-panel-inline-field',
    isEditing && 'board-panel-inline-field--edit',
  ]
    .filter(Boolean)
    .join(' ')
}

const BoardInlineTextField = memo(function BoardInlineTextField({
  rowId,
  field,
  sourceValue,
  isEditing,
  ariaLabel,
  onDraftChange,
}: {
  rowId: string
  field: DraftFieldKey
  sourceValue: string
  isEditing: boolean
  ariaLabel: string
  onDraftChange: (id: string, field: DraftFieldKey, value: string) => void
}) {
  const [localValue, setLocalValue] = useState(sourceValue)

  useEffect(() => {
    setLocalValue(sourceValue)
  }, [sourceValue, isEditing])

  return (
    <CmsInput
      className={inlineFieldClass(isEditing)}
      inputSize="medium"
      width="100%"
      value={isEditing ? localValue : sourceValue}
      readOnly={!isEditing}
      inlineReadOnly="text"
      onChange={e => {
        if (!isEditing) return
        const next = e.target.value
        setLocalValue(next)
        onDraftChange(rowId, field, next)
      }}
      aria-label={ariaLabel}
    />
  )
})

export function BoardPanel() {
  const { showAlert } = useCmsAlert()
  const listQuery = useBoardMembersList()
  const createMutation = useCreateBoardMember()
  const bulkUpdateMutation = useBulkUpdateBoardMembers()
  const removeMutation = useRemoveBoardMembers()
  const reorderMutation = useReorderBoardMembersInGroup()
  const setPublicMutation = useSetBoardMemberPublic()

  const rows = useMemo(() => listQuery.data ?? [], [listQuery.data])
  const [isEditing, setIsEditing] = useState(false)
  const draftMapRef = useRef<DraftMap>({})
  const [selectedKeys, setSelectedKeys] = useState<Key[]>([])
  const [registerOpen, setRegisterOpen] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)

  const groups = useMemo(() => {
    return BOARD_ROLE_GROUP_ORDER.map(roleGroup => ({
      roleGroup,
      label: BOARD_ROLE_GROUP_LABELS[roleGroup],
      rows: rows
        .filter(row => row.roleGroup === roleGroup)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    }))
  }, [rows])

  const handleTogglePublic = useCallback(
    (id: string, isPublic: boolean) => {
      void setPublicMutation.mutateAsync({ id, isPublic }).catch(() => {
        showAlert({
          title: '공개 여부 변경 실패',
          content: '공개 여부 변경에 실패했습니다. 다시 시도해 주세요.',
        })
        void listQuery.refetch()
      })
    },
    [listQuery, setPublicMutation, showAlert]
  )

  const handleRowsReorder = useCallback(
    (roleGroup: BoardRoleGroup, reorderedRows: BoardMember[]) => {
      void reorderMutation
        .mutateAsync({
          roleGroup,
          orderedIds: reorderedRows.map(row => row.id),
        })
        .catch(() => {
          showAlert({
            title: '순서 변경 실패',
            content: '이사회 구성원 순서 저장에 실패했습니다. 목록을 다시 불러옵니다.',
          })
          void listQuery.refetch()
        })
    },
    [listQuery, reorderMutation, showAlert]
  )

  const handleStartEdit = useCallback(() => {
    draftMapRef.current = buildDraftMap(rows)
    setIsEditing(true)
  }, [rows])

  const handleCancelEdit = useCallback(() => {
    draftMapRef.current = {}
    setIsEditing(false)
  }, [])

  /** 타이핑 중 부모 setState 금지 — ref만 갱신 */
  const handleDraftChange = useCallback((id: string, field: DraftFieldKey, value: string) => {
    const prev = draftMapRef.current[id] ?? {
      nameKo: '',
      nameEn: '',
      position: '',
      affiliation: '',
    }
    draftMapRef.current = {
      ...draftMapRef.current,
      [id]: { ...prev, [field]: value },
    }
  }, [])

  const handleSave = useCallback(async () => {
    const draftMap = draftMapRef.current
    const patches: BoardMemberTextPatch[] = rows.map(row => ({
      id: row.id,
      nameKo: draftMap[row.id]?.nameKo ?? row.nameKo,
      nameEn: draftMap[row.id]?.nameEn ?? row.nameEn,
      position: draftMap[row.id]?.position ?? row.position,
      affiliation: draftMap[row.id]?.affiliation ?? row.affiliation,
    }))
    if (
      patches.some(
        row =>
          !row.nameKo.trim() ||
          !row.nameEn.trim() ||
          !row.position.trim() ||
          !row.affiliation.trim()
      )
    ) {
      showAlert(REQUIRED_FIELDS_INCOMPLETE_ALERT)
      return
    }
    try {
      await bulkUpdateMutation.mutateAsync(patches)
      draftMapRef.current = {}
      setIsEditing(false)
      showSaveCompletedAlert()
    } catch {
      showAlert({
        title: '저장 실패',
        content: '이사회 구성원 저장에 실패했습니다. 다시 시도해 주세요.',
      })
      void listQuery.refetch()
    }
  }, [bulkUpdateMutation, listQuery, rows, showAlert])

  const handleDeleteClick = useCallback(() => {
    if (selectedKeys.length === 0) {
      showAlert(NO_SELECTION_ALERT)
      return
    }
    setDeleteConfirmOpen(true)
  }, [selectedKeys.length, showAlert])

  const handleConfirmDelete = useCallback(async () => {
    try {
      await removeMutation.mutateAsync(selectedKeys.map(String))
      setSelectedKeys([])
      setDeleteConfirmOpen(false)
      showDeleteCompletedAlert()
    } catch {
      showAlert({
        title: '삭제 실패',
        content: '구성원 삭제에 실패했습니다. 다시 시도해 주세요.',
      })
      void listQuery.refetch()
    }
  }, [listQuery, removeMutation, selectedKeys, showAlert])

  const handleRegister = useCallback(
    async (values: BoardMemberCreateInput) => {
      try {
        await createMutation.mutateAsync(values)
        setRegisterOpen(false)
        showRegisterCompletedAlert()
      } catch {
        showAlert({
          title: '등록 실패',
          content: '구성원 등록에 실패했습니다. 다시 시도해 주세요.',
        })
      }
    },
    [createMutation, showAlert]
  )

  const columns = useMemo<ColumnsType<BoardMember>>(
    () => [
      {
        title: '순서',
        key: 'sort',
        width: BOARD_COLUMN_WIDTHS.sort,
        align: 'center',
        className: `${CMS_TABLE_SORT_COL_CLASS} board-members-table__col--sort`,
        onHeaderCell: () => ({
          className: `${CMS_TABLE_SORT_COL_CLASS} board-members-table__col--sort`,
        }),
        render: () => <BoardMemberDragHandle />,
      },
      {
        title: 'No.',
        key: 'no',
        width: BOARD_COLUMN_WIDTHS.no,
        align: 'center',
        className: `${CMS_TABLE_NO_COL_CLASS} board-members-table__col--no`,
        onHeaderCell: () => ({
          className: `${CMS_TABLE_NO_COL_CLASS} board-members-table__col--no`,
        }),
        render: (_value, _record, index) => index + 1,
      },
      {
        title: '공개 여부',
        key: 'isPublic',
        width: BOARD_COLUMN_WIDTHS.isPublic,
        align: 'center',
        className: 'board-members-table__col--public',
        onHeaderCell: () => ({ className: 'board-members-table__col--public' }),
        render: (_value, record) => (
          <Switch
            checked={record.isPublic}
            onChange={checked => handleTogglePublic(record.id, checked)}
            aria-label={`${record.nameKo} 공개 여부`}
            disabled={setPublicMutation.isPending}
          />
        ),
      },
      {
        title: isEditing ? requiredColumnTitle('한글 성명') : '한글 성명',
        key: 'nameKo',
        // 유연 열: 넓은 화면에서 남는 폭 흡수 (CmsDataTable 정확 폭 모드)
        minWidth: BOARD_COLUMN_WIDTHS.nameKo,
        align: 'center',
        ellipsis: true,
        className: 'board-members-table__col--name-ko',
        onHeaderCell: () => ({ className: 'board-members-table__col--name-ko' }),
        render: (_value, record) => (
          <BoardInlineTextField
            rowId={record.id}
            field="nameKo"
            sourceValue={record.nameKo}
            isEditing={isEditing}
            ariaLabel={`${record.nameKo || '구성원'} 한글 성명`}
            onDraftChange={handleDraftChange}
          />
        ),
      },
      {
        title: isEditing ? requiredColumnTitle('영문 성명') : '영문 성명',
        key: 'nameEn',
        // 유연 열: 넓은 화면에서 남는 폭 흡수 (CmsDataTable 정확 폭 모드)
        minWidth: BOARD_COLUMN_WIDTHS.nameEn,
        align: 'center',
        ellipsis: true,
        className: 'board-members-table__col--name-en',
        onHeaderCell: () => ({ className: 'board-members-table__col--name-en' }),
        render: (_value, record) => (
          <BoardInlineTextField
            rowId={record.id}
            field="nameEn"
            sourceValue={record.nameEn}
            isEditing={isEditing}
            ariaLabel={`${record.nameKo || '구성원'} 영문 성명`}
            onDraftChange={handleDraftChange}
          />
        ),
      },
      {
        title: isEditing ? requiredColumnTitle('직위') : '직위',
        key: 'position',
        // 유연 열: 넓은 화면에서 남는 폭 흡수 (CmsDataTable 정확 폭 모드)
        minWidth: BOARD_COLUMN_WIDTHS.position,
        align: 'center',
        ellipsis: true,
        className: 'board-members-table__col--position',
        onHeaderCell: () => ({ className: 'board-members-table__col--position' }),
        render: (_value, record) => (
          <BoardInlineTextField
            rowId={record.id}
            field="position"
            sourceValue={record.position}
            isEditing={isEditing}
            ariaLabel={`${record.nameKo || '구성원'} 직위`}
            onDraftChange={handleDraftChange}
          />
        ),
      },
      {
        title: isEditing ? requiredColumnTitle('소속 및 직책') : '소속 및 직책',
        key: 'affiliation',
        // 유연 열: 넓은 화면에서 남는 폭 흡수 (CmsDataTable 정확 폭 모드)
        minWidth: BOARD_COLUMN_WIDTHS.affiliation,
        align: 'center',
        ellipsis: true,
        className: 'board-members-table__col--affiliation',
        onHeaderCell: () => ({ className: 'board-members-table__col--affiliation' }),
        render: (_value, record) => (
          <BoardInlineTextField
            rowId={record.id}
            field="affiliation"
            sourceValue={record.affiliation}
            isEditing={isEditing}
            ariaLabel={`${record.nameKo || '구성원'} 소속 및 직책`}
            onDraftChange={handleDraftChange}
          />
        ),
      },
    ],
    [handleDraftChange, handleTogglePublic, isEditing, setPublicMutation.isPending]
  )

  if (listQuery.isLoading) {
    return (
      <div className="board-panel">
        <PageContentLoading variant="viewport" />
      </div>
    )
  }

  if (listQuery.isError) {
    return (
      <div className="board-panel">
        <div className="admin-list-card page-content-error" role="alert">
          콘텐츠를 불러오지 못했습니다.
        </div>
      </div>
    )
  }

  return (
    <div className="board-panel">
      <div className="admin-list-card board-panel__card">
        <div className="admin-list-toolbar">
          <div className="table-header-title--wrapper">
            <span className="table-title">이사회 관리</span>
            <span className="table-description">총 {rows.length}명</span>
          </div>
          <div className="table-header-actions--wrapper">
            {isEditing ? (
              <>
                <CmsButton
                  variant="secondary"
                  size="h40"
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={bulkUpdateMutation.isPending} >
                  취소
                </CmsButton>
                <CmsButton
                  variant="primary"
                  size="h40"
                  type="button"
                  loading={bulkUpdateMutation.isPending}
                  onClick={() => {
                    void handleSave()
                  }} >
                  저장
                </CmsButton>
              </>
            ) : (
              <>
                <CmsButton
                  variant="delete"
                  size="h40"
                  type="button"
                  onClick={handleDeleteClick}
                  disabled={removeMutation.isPending} >
                  선택 삭제
                </CmsButton>
                <CmsButton
                  variant="secondary"
                  size="h40"
                  type="button"
                  onClick={handleStartEdit}
                  disabled={rows.length === 0} >
                  구성원 수정
                </CmsButton>
                <CmsButton
                  variant="primary"
                  size="h40"
                  type="button"
                  onClick={() => setRegisterOpen(true)} >
                  구성원 등록
                </CmsButton>
              </>
            )}
          </div>
        </div>

        <div className="board-panel__body">
          {groups.map(group => (
            <section key={group.roleGroup} className="board-panel__group">
              <div className="board-panel__group-title">
                <span className="board-panel__group-title-marker" aria-hidden />
                <span className="board-panel__group-title-text">{group.label}</span>
              </div>
              <div className="board-panel__table-scroll">
                <BoardMembersSortableTable
                  rows={group.rows}
                  columns={columns}
                  loading={listQuery.isFetching && group.rows.length === 0}
                  scrollX={BOARD_TABLE_SCROLL_X}
                  selectionColumnWidth={BOARD_COLUMN_WIDTHS.selection}
                  rowSelection={{
                    selectedRowKeys: selectedKeys,
                    onChange: setSelectedKeys,
                  }}
                  onRowsReorder={reordered => handleRowsReorder(group.roleGroup, reordered)}
                />
              </div>
            </section>
          ))}
        </div>
      </div>

      <BoardMemberFormModal
        open={registerOpen}
        confirmLoading={createMutation.isPending}
        onCancel={() => setRegisterOpen(false)}
        onSubmit={values => {
          void handleRegister(values)
        }}
      />

      <ConfirmModal
        open={deleteConfirmOpen}
        title="구성원 삭제"
        content={`선택한 ${selectedKeys.length}명의 구성원을 삭제하시겠습니까?\n삭제된 항목은 복구할 수 없습니다.`}
        confirmText="삭제"
        cancelText="취소"
        danger
        confirmLoading={removeMutation.isPending}
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={() => {
          void handleConfirmDelete()
        }}
      />
    </div>
  )
}
