/**
 * 푸터 — 상단 노출 메뉴
 */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Switch } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { FooterTopMenu } from '@/entities/footer/model/types'
import {
  useFooterTopMenusList,
  useReorderFooterTopMenus,
  useSaveFooterTopMenus,
  useSetFooterTopMenuActive,
} from '@/features/footer/api/hooks'
import { FooterDragHandle, FooterSortableTable } from '@/features/footer/ui/sortable-table'
import {
  CMS_TABLE_NO_COL_CLASS,
  CMS_TABLE_SORT_COL_CLASS,
  CMS_TABLE_USAGE_COL_CLASS,
  TABLE_COLUMN_WIDTHS,
} from '@/shared/constants/table'
import { mapCommonRemoteMutationFailure } from '@/shared/lib/api-error-message'
import {
  REQUIRED_FIELDS_INCOMPLETE_ALERT,
  CmsButton,
  CmsInput,
  showSaveCompletedAlert,
  useCmsAlert,
} from '@/shared/ui'

import { requiredColumnTitle } from './required-column-title'
import './section-shared.css'

const INTERNAL_LINK_LABEL = '사이트 내부 연결'

function buildLinkDraft(rows: FooterTopMenu[]): Record<string, string> {
  return Object.fromEntries(rows.map(row => [row.id, row.linkUrl]))
}

const FooterLinkField = memo(function FooterLinkField({
  sourceValue,
  ariaLabel,
  onDraftChange,
}: {
  sourceValue: string
  ariaLabel: string
  onDraftChange: (value: string) => void
}) {
  const [localValue, setLocalValue] = useState(sourceValue)

  useEffect(() => {
    setLocalValue(sourceValue)
  }, [sourceValue])

  return (
    <CmsInput
      inputSize="small"
      width="100%"
      value={localValue}
      onChange={e => {
        const next = e.target.value
        setLocalValue(next)
        onDraftChange(next)
      }}
      placeholder="연결 링크를 입력해 주세요"
      aria-label={ariaLabel}
    />
  )
})

export function FooterTopMenuSection() {
  const { showAlert } = useCmsAlert()
  const listQuery = useFooterTopMenusList()
  const reorderMutation = useReorderFooterTopMenus()
  const setActiveMutation = useSetFooterTopMenuActive()
  const saveMutation = useSaveFooterTopMenus()

  const rows = useMemo(() => listQuery.data ?? [], [listQuery.data])
  const [isEditing, setIsEditing] = useState(false)
  const [editRows, setEditRows] = useState<FooterTopMenu[]>([])
  const linkDraftRef = useRef<Record<string, string>>({})
  const editSnapshotRef = useRef<FooterTopMenu[] | null>(null)
  const inFlightRef = useRef(false)
  const isBusy = reorderMutation.isPending || setActiveMutation.isPending || saveMutation.isPending

  const replaceEditSnapshot = useCallback((next: FooterTopMenu[]) => {
    const snapshot = next.map(row => ({ ...row }))
    editSnapshotRef.current = snapshot
    setEditRows(snapshot)
  }, [])

  const handleLinkDraftChange = useCallback((id: string, value: string) => {
    linkDraftRef.current = { ...linkDraftRef.current, [id]: value }
  }, [])

  const runImmediateAction = useCallback(
    async (
      mutate: (baselineRows: FooterTopMenu[]) => Promise<FooterTopMenu[]>,
      failure: { title: string; content: string },
    ) => {
      if (inFlightRef.current) return
      const editingSnapshot = editSnapshotRef.current
      const baselineRows = editingSnapshot ?? rows
      if (baselineRows.length !== 7) return
      inFlightRef.current = true
      try {
        const updated = await mutate(baselineRows)
        // Only our successful PUT may advance the edit baseline. Never use query/refetch data here.
        if (editingSnapshot) replaceEditSnapshot(updated)
      } catch (error) {
        showAlert(mapCommonRemoteMutationFailure(error) ?? failure)
        // Reset optimistic drag order without rebasing the draft onto another administrator's data.
        if (editingSnapshot) replaceEditSnapshot(editingSnapshot)
        await listQuery.refetch()
      } finally {
        inFlightRef.current = false
      }
    },
    [listQuery, replaceEditSnapshot, rows, showAlert]
  )

  const handleRowsReorder = useCallback(
    (reordered: FooterTopMenu[]) => {
      void runImmediateAction(
        baselineRows => reorderMutation.mutateAsync({ orderedIds: reordered.map(r => r.id), baselineRows }),
        { title: '순서 변경 실패', content: '메뉴 순서 저장에 실패했습니다. 목록을 다시 불러옵니다.' },
      )
    },
    [reorderMutation, runImmediateAction]
  )

  const handleToggleActive = useCallback(
    (id: string, isActive: boolean) => {
      void runImmediateAction(
        baselineRows => setActiveMutation.mutateAsync({ id, isActive, baselineRows }),
        { title: '사용 여부 변경 실패', content: '사용 여부 변경에 실패했습니다. 다시 시도해 주세요.' },
      )
    },
    [runImmediateAction, setActiveMutation]
  )

  const handleStartEdit = useCallback(() => {
    if (inFlightRef.current || rows.length !== 7) return
    replaceEditSnapshot(rows)
    linkDraftRef.current = buildLinkDraft(rows)
    setIsEditing(true)
  }, [replaceEditSnapshot, rows])

  const handleCancelEdit = useCallback(() => {
    if (inFlightRef.current) return
    editSnapshotRef.current = null
    linkDraftRef.current = {}
    setEditRows([])
    setIsEditing(false)
  }, [])

  const handleSave = useCallback(async () => {
    if (inFlightRef.current) return
    const snapshot = editSnapshotRef.current
    if (!snapshot || snapshot.length !== 7) return
    inFlightRef.current = true
    try {
      const linkDraft = linkDraftRef.current
      const payload = snapshot.map(row => ({
        id: row.id,
        linkUrl: linkDraft[row.id] ?? row.linkUrl,
      }))
      const missingExternalUrl = snapshot.some((row, index) => {
        if (row.isInternal || !row.isActive) return false
        return !payload[index]?.linkUrl.trim()
      })
      if (missingExternalUrl) {
        showAlert(REQUIRED_FIELDS_INCOMPLETE_ALERT)
        return
      }
      await saveMutation.mutateAsync({ patches: payload, baselineRows: snapshot })
      editSnapshotRef.current = null
      linkDraftRef.current = {}
      setEditRows([])
      setIsEditing(false)
      showSaveCompletedAlert()
    } catch (error) {
      const common = mapCommonRemoteMutationFailure(error)
      showAlert(
        common ?? {
          title: '저장 실패',
          content: '상단 노출 메뉴 저장에 실패했습니다. 다시 시도해 주세요.',
        },
      )
      await listQuery.refetch()
    } finally {
      inFlightRef.current = false
    }
  }, [listQuery, saveMutation, showAlert])

  const columns = useMemo<ColumnsType<FooterTopMenu>>(
    () => [
      {
        title: '순서',
        key: 'sort',
        width: TABLE_COLUMN_WIDTHS.sort,
        className: CMS_TABLE_SORT_COL_CLASS,
        align: 'center',
        render: () => <FooterDragHandle />,
      },
      {
        title: 'No.',
        key: 'no',
        width: TABLE_COLUMN_WIDTHS.index,
        className: CMS_TABLE_NO_COL_CLASS,
        align: 'center',
        render: (_v, _r, index) => index + 1,
      },
      {
        title: '사용 여부',
        key: 'isActive',
        width: TABLE_COLUMN_WIDTHS.usage,
        align: 'center',
        className: CMS_TABLE_USAGE_COL_CLASS,
        render: (_v, record) => (
          <Switch
            checked={record.isActive}
            disabled={isBusy}
            onChange={checked => handleToggleActive(record.id, checked)}
            aria-label={`${record.name} 사용 여부`}
          />
        ),
      },
      {
        title: '항목명',
        key: 'name',
        width: 200,
        align: 'center',
        ellipsis: true,
        render: (_v, record) => <span>{record.name}</span>,
      },
      {
        // 수정 모드에서 연결 링크 필수 (저장 시 빈 값은 공통 필수 안내)
        title: isEditing ? requiredColumnTitle('연결 링크') : '연결 링크',
        key: 'linkUrl',
        minWidth: 280,
        align: 'center',
        ellipsis: true,
        render: (_v, record) => {
          if (isEditing && !record.isInternal) {
            return (
              <FooterLinkField
                sourceValue={linkDraftRef.current[record.id] ?? record.linkUrl}
                ariaLabel={`${record.name} 연결 링크`}
                onDraftChange={value => handleLinkDraftChange(record.id, value)}
              />
            )
          }
          if (isEditing && record.isInternal) {
            // Figma 43:19636 — 수정 시 내부 연결 항목은 비활성 입력 필드로 노출(수정 불가)
            const url = record.linkUrl.trim()
            return (
              <CmsInput
                inputSize="small"
                width="100%"
                value={url || INTERNAL_LINK_LABEL}
                disabled
                aria-label={`${record.name} 연결 링크`}
              />
            )
          }
          if (record.isInternal) {
            const url = record.linkUrl.trim()
            return <span title={url || undefined}>{url || INTERNAL_LINK_LABEL}</span>
          }
          return <span title={record.linkUrl || undefined}>{record.linkUrl || '-'}</span>
        },
      },
    ],
    [handleLinkDraftChange, handleToggleActive, isBusy, isEditing]
  )

  return (
    <section className="admin-list-card footer-section footer-top-menu-section">
      <div className="admin-list-toolbar">
        <div className="table-header-title--wrapper">
          <span className="table-title">■ 상단 노출 메뉴</span>
          <span className="table-description">
            {'관련 사이트 목록은 [JA Korea 관리] > [기관 소개] > [JA Worldwide 관리]에서 등록 및 관리된 항목이 동일하게 노출됩니다.'}
          </span>
        </div>
        <div className="table-header-actions--wrapper">
          {isEditing ? (
            <>
              <CmsButton
                variant="secondary"
                size="h40"
                type="button"
                onClick={handleCancelEdit}
                disabled={isBusy}
              >
                취소
              </CmsButton>
              <CmsButton
                variant="primary"
                size="h40"
                type="button"
                loading={saveMutation.isPending}
                disabled={isBusy}
                onClick={() => {
                  void handleSave()
                }}
              >
                저장
              </CmsButton>
            </>
          ) : (
            <CmsButton
              variant="primary"
              size="h40"
              type="button"
              onClick={handleStartEdit}
              disabled={isBusy || listQuery.isLoading || rows.length !== 7}
            >
              수정
            </CmsButton>
          )}
        </div>
      </div>
      <div className="footer-section__table-scroll">
        <FooterSortableTable
          className="footer-top-menu-table"
          rows={isEditing ? editRows : rows}
          columns={columns}
          loading={listQuery.isLoading}
          disabled={isBusy}
          onRowsReorder={handleRowsReorder}
        />
      </div>
    </section>
  )
}
