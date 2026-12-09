/**
 * JA Global Value 관리
 */

import axios from 'axios'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Switch } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { GlobalValue } from '@/entities/global-value/model/types'
import {
  useGlobalValuesList,
  useReorderGlobalValues,
  useSaveGlobalValues,
  useSetGlobalValueActive,
} from '@/features/global-value/api/hooks'
import { GLOBAL_VALUE_SIX_ITEMS_SERVER_READY } from '@/features/global-value/api/capabilities'
import {
  areGlobalValueSaveIntentApplied,
  buildChangedGlobalValueTextPatches,
  createGlobalValueEditSession,
  detectSameFieldTextConflicts,
  type GlobalValueEditSession,
} from '@/features/global-value/api/global-value-edit-session'
import {
  createGlobalValueVersionSnapshot,
  GlobalValueVersionConflictError,
} from '@/features/global-value/api/global-value-version-snapshot'
import { GLOBAL_VALUE_PREVIEW_ROWS } from '@/features/global-value/api/preview-rows'
import { globalValueQueryKeys } from '@/features/global-value/api/query-keys'
import { GLOBAL_VALUES_CHANGED_EVENT } from '@/features/global-value/api/store'
import {
  buildGlobalValueSameFieldConflictAlertContent,
  buildGlobalValueSaveReconfirmNotifyFingerprint,
  buildGlobalValueUserEditFingerprint,
  buildGlobalValueVersionDriftFingerprint,
  hasGlobalValueSaveReconfirmBlockers,
  isAmbiguousGlobalValueSaveOutcomeError,
  isGlobalValueSaveReconfirmArmed,
  shouldNotifyGlobalValueVersionDrift,
  syncEditSessionVersionsFromRows,
} from '@/features/global-value/lib/global-value-edit-conflict-flow'
import {
  GlobalValueDragHandle,
  GlobalValuesSortableTable,
} from '@/features/global-value/ui/sortable-table'
import { ValueIcon } from '@/features/global-value/ui/value-icon'
import { isOptimisticLockConflictError } from '@/shared/lib/api-error-message'
import { useInvalidateOnWindowEvent } from '@/shared/lib/use-invalidate-on-window-event'
import { CmsButton, CmsTextArea, REQUIRED_FIELDS_INCOMPLETE_ALERT, showSaveCompletedAlert, useCmsAlert } from '@/shared/ui'
import {
  CMS_TABLE_NO_COL_CLASS,
  CMS_TABLE_SORT_COL_CLASS,
  CMS_TABLE_USAGE_COL_CLASS,
  TABLE_COLUMN_WIDTHS,
} from '@/shared/constants/table'

import './page.css'
type DraftTexts = Record<string, { mainText: string; subText: string }>

function buildDraftTexts(rows: GlobalValue[]): DraftTexts {
  return Object.fromEntries(
    rows.map(row => [row.id, { mainText: row.mainText, subText: row.subText }])
  )
}

/**
 * 서버 6항목 지원 전: 시안 6행 미리보기. 서버 조회·저장 없음.
 * 순서·사용 여부는 화면 안에서만 바뀌고(새로고침 시 초기화), [수정]은 비활성화한다.
 */
const IS_PREVIEW = !GLOBAL_VALUE_SIX_ITEMS_SERVER_READY

const VERSION_DRIFT_ALERT = {
  title: '수정 내용 확인 필요',
  content:
    '서버 목록이 변경되었습니다. 입력 내용은 유지됩니다. 최신 목록을 확인한 뒤, 다시 저장을 눌러 저장을 시도하거나 취소로 입력을 종료해 주세요.',
} as const

export function GlobalValuePage() {
  const { showAlert } = useCmsAlert()
  const listQuery = useGlobalValuesList(!IS_PREVIEW)
  const reorderMutation = useReorderGlobalValues()
  const setActiveMutation = useSetGlobalValueActive()
  const saveMutation = useSaveGlobalValues()
  const isMutating =
    reorderMutation.isPending || setActiveMutation.isPending || saveMutation.isPending
  const mutationLockRef = useRef(false)
  const [previewRows, setPreviewRows] = useState<GlobalValue[]>(() => [
    ...GLOBAL_VALUE_PREVIEW_ROWS,
  ])

  const rows = useMemo(
    () => (IS_PREVIEW ? previewRows : (listQuery.data ?? [])),
    [listQuery.data, previewRows]
  )
  const [isEditing, setIsEditing] = useState(false)
  const [draftTexts, setDraftTexts] = useState<DraftTexts>({})
  const [editSession, setEditSession] = useState<GlobalValueEditSession | null>(null)
  const saveReconfirmServerFingerprintRef = useRef<string | null>(null)
  const saveReconfirmUserEditFingerprintRef = useRef<string | null>(null)
  const reconfirmRefetchInFlightRef = useRef(false)
  const saveRecoveryBlockedRef = useRef(false)
  const notifiedReconfirmFingerprintRef = useRef<string | null>(null)
  const editSessionEpochRef = useRef(0)
  const exitingAfterSuccessfulSaveRef = useRef(false)
  const [saveVerificationActive, setSaveVerificationActive] = useState(false)
  const isSaveInteractionLocked = saveMutation.isPending || saveVerificationActive

  useInvalidateOnWindowEvent(GLOBAL_VALUES_CHANGED_EVENT, globalValueQueryKeys.lists())

  const notifySaveReconfirmNeeded = useCallback(
    (serverRows: GlobalValue[]) => {
      if (!editSession) return
      const serverFingerprint = buildGlobalValueVersionDriftFingerprint(serverRows)
      const conflicts = detectSameFieldTextConflicts(editSession, draftTexts, serverRows)
      const notifyFingerprint = buildGlobalValueSaveReconfirmNotifyFingerprint(
        serverFingerprint,
        conflicts,
      )
      if (
        !shouldNotifyGlobalValueVersionDrift(
          notifiedReconfirmFingerprintRef.current,
          notifyFingerprint,
        )
      ) {
        return
      }
      notifiedReconfirmFingerprintRef.current = notifyFingerprint
      if (conflicts.length > 0) {
        showAlert({
          title: '수정 내용 확인 필요',
          content: buildGlobalValueSameFieldConflictAlertContent(conflicts, draftTexts, serverRows),
        })
        return
      }
      showAlert(VERSION_DRIFT_ALERT)
    },
    [draftTexts, editSession, showAlert],
  )

  useEffect(() => {
    if (!isEditing || !editSession || IS_PREVIEW || saveMutation.isPending) return
    if (exitingAfterSuccessfulSaveRef.current) return
    if (!hasGlobalValueSaveReconfirmBlockers(editSession, draftTexts, rows)) {
      notifiedReconfirmFingerprintRef.current = null
      saveReconfirmServerFingerprintRef.current = null
      saveReconfirmUserEditFingerprintRef.current = null
      return
    }
    const serverFingerprint = buildGlobalValueVersionDriftFingerprint(rows)
    const userEditFingerprint = buildGlobalValueUserEditFingerprint(editSession, draftTexts)
    if (
      saveReconfirmServerFingerprintRef.current !== null &&
      saveReconfirmServerFingerprintRef.current !== serverFingerprint
    ) {
      saveReconfirmServerFingerprintRef.current = null
      saveReconfirmUserEditFingerprintRef.current = null
    }
    if (
      saveReconfirmUserEditFingerprintRef.current !== null &&
      saveReconfirmUserEditFingerprintRef.current !== userEditFingerprint
    ) {
      saveReconfirmServerFingerprintRef.current = null
      saveReconfirmUserEditFingerprintRef.current = null
    }
    notifySaveReconfirmNeeded(rows)
  }, [
    draftTexts,
    editSession,
    isEditing,
    notifySaveReconfirmNeeded,
    rows,
    saveMutation.isPending,
  ])

  const handleRowsReorder = useCallback(
    (reorderedRows: GlobalValue[]) => {
      if (isMutating || isEditing || mutationLockRef.current) return
      if (IS_PREVIEW) {
        setPreviewRows(reorderedRows.map((row, index) => ({ ...row, sortOrder: index + 1 })))
        return
      }
      const versionSnapshot = createGlobalValueVersionSnapshot(rows)
      mutationLockRef.current = true
      void reorderMutation
        .mutateAsync({
          orderedIds: reorderedRows.map(row => row.id),
          versionSnapshot,
        })
        .catch(() => {
          showAlert({
            title: '순서 변경 실패',
            content: 'JA Global Value 순서 저장에 실패했습니다. 목록을 다시 불러옵니다.',
          })
          void listQuery.refetch()
        })
        .finally(() => {
          mutationLockRef.current = false
        })
    },
    [isEditing, isMutating, listQuery, reorderMutation, rows, showAlert]
  )

  const handleToggleActive = useCallback(
    (id: string, isActive: boolean) => {
      if (isMutating || isEditing || mutationLockRef.current) return
      if (IS_PREVIEW) {
        setPreviewRows(prev => prev.map(row => (row.id === id ? { ...row, isActive } : row)))
        return
      }
      const versionSnapshot = createGlobalValueVersionSnapshot(rows)
      mutationLockRef.current = true
      void setActiveMutation
        .mutateAsync({ id, isActive, versionSnapshot })
        .catch(() => {
          showAlert({
            title: '사용 여부 변경 실패',
            content: '사용 여부 변경에 실패했습니다. 다시 시도해 주세요.',
          })
          void listQuery.refetch()
        })
        .finally(() => {
          mutationLockRef.current = false
        })
    },
    [isEditing, isMutating, listQuery, rows, setActiveMutation, showAlert]
  )

  const handleStartEdit = useCallback(() => {
    if (isMutating || mutationLockRef.current) return
    editSessionEpochRef.current += 1
    setEditSession(createGlobalValueEditSession(rows))
    setDraftTexts(buildDraftTexts(rows))
    setIsEditing(true)
  }, [isMutating, rows])

  const handleCancelEdit = useCallback(() => {
    editSessionEpochRef.current += 1
    setDraftTexts({})
    setEditSession(null)
    setIsEditing(false)
    saveReconfirmServerFingerprintRef.current = null
    saveReconfirmUserEditFingerprintRef.current = null
    reconfirmRefetchInFlightRef.current = false
    saveRecoveryBlockedRef.current = false
    notifiedReconfirmFingerprintRef.current = null
    setSaveVerificationActive(false)
    exitingAfterSuccessfulSaveRef.current = false
  }, [])

  const handleDraftChange = useCallback(
    (id: string, field: 'mainText' | 'subText', value: string) => {
      if (isSaveInteractionLocked) return
      saveReconfirmServerFingerprintRef.current = null
      saveReconfirmUserEditFingerprintRef.current = null
      setDraftTexts(prev => ({
        ...prev,
        [id]: {
          mainText: field === 'mainText' ? value : (prev[id]?.mainText ?? ''),
          subText: field === 'subText' ? value : (prev[id]?.subText ?? ''),
        },
      }))
    },
    [isSaveInteractionLocked]
  )

  const finishSuccessfulEdit = useCallback(() => {
    editSessionEpochRef.current += 1
    setDraftTexts({})
    setEditSession(null)
    setIsEditing(false)
    saveReconfirmServerFingerprintRef.current = null
    saveReconfirmUserEditFingerprintRef.current = null
    saveRecoveryBlockedRef.current = false
    notifiedReconfirmFingerprintRef.current = null
    showSaveCompletedAlert()
  }, [])

  const armSaveReconfirmAfterRefetch = useCallback(async (): Promise<GlobalValue[] | null> => {
    if (reconfirmRefetchInFlightRef.current) return null
    reconfirmRefetchInFlightRef.current = true
    try {
      const result = await listQuery.refetch()
      if (result.isError || !result.data) {
        showAlert({
          title: '목록 조회 실패',
          content: '최신 JA Global Value 목록을 확인할 수 없습니다. 다시 시도해 주세요.',
        })
        return null
      }
      return result.data
    } finally {
      reconfirmRefetchInFlightRef.current = false
    }
  }, [listQuery, showAlert])

  const runVerificationRefetch = useCallback(async (): Promise<GlobalValue[] | null> => {
    setSaveVerificationActive(true)
    try {
      return await armSaveReconfirmAfterRefetch()
    } finally {
      setSaveVerificationActive(false)
    }
  }, [armSaveReconfirmAfterRefetch])

  const recoverAmbiguousSaveOutcome = useCallback(
    async (sessionForSave: GlobalValueEditSession, editEpochAtStart: number) => {
      if (editEpochAtStart !== editSessionEpochRef.current) return
      const freshRows = await runVerificationRefetch()
      if (editEpochAtStart !== editSessionEpochRef.current) return
      if (!freshRows) {
        saveRecoveryBlockedRef.current = true
        return
      }
      if (areGlobalValueSaveIntentApplied(sessionForSave, draftTexts, freshRows)) {
        saveRecoveryBlockedRef.current = false
        finishSuccessfulEdit()
        return
      }
      saveRecoveryBlockedRef.current = false
      notifySaveReconfirmNeeded(freshRows)
    },
    [draftTexts, finishSuccessfulEdit, notifySaveReconfirmNeeded, runVerificationRefetch],
  )

  const handleSave = useCallback(async () => {
    if (isMutating || mutationLockRef.current || !editSession) return
    if (reconfirmRefetchInFlightRef.current || saveVerificationActive) return
    const editEpochAtStart = editSessionEpochRef.current
    if (saveRecoveryBlockedRef.current) {
      await recoverAmbiguousSaveOutcome(editSession, editEpochAtStart)
      return
    }
    if (rows.length !== 6) {
      showAlert({
        title: '저장 불가',
        content: 'JA Global Value는 6개 항목이 모두 있어야 저장할 수 있습니다.',
      })
      void listQuery.refetch()
      return
    }
    let sessionForSave = editSession
    let rowsForSave = rows
    const serverFingerprint = buildGlobalValueVersionDriftFingerprint(rows)
    const userEditFingerprint = buildGlobalValueUserEditFingerprint(editSession, draftTexts)
    if (hasGlobalValueSaveReconfirmBlockers(editSession, draftTexts, rows)) {
      if (
        !isGlobalValueSaveReconfirmArmed(
          serverFingerprint,
          saveReconfirmServerFingerprintRef.current,
          userEditFingerprint,
          saveReconfirmUserEditFingerprintRef.current,
        )
      ) {
        const freshRows = await runVerificationRefetch()
        if (editEpochAtStart !== editSessionEpochRef.current) return
        if (!freshRows) return
        rowsForSave = freshRows
        notifySaveReconfirmNeeded(freshRows)
        saveReconfirmServerFingerprintRef.current =
          buildGlobalValueVersionDriftFingerprint(freshRows)
        saveReconfirmUserEditFingerprintRef.current = userEditFingerprint
        return
      }
      sessionForSave = syncEditSessionVersionsFromRows(editSession, rowsForSave)
      setEditSession(sessionForSave)
      saveReconfirmServerFingerprintRef.current = null
      saveReconfirmUserEditFingerprintRef.current = null
      notifiedReconfirmFingerprintRef.current = null
    }
    const hasBlank = rowsForSave.some(row => {
      const draft = draftTexts[row.id]
      return !(draft?.mainText ?? row.mainText).trim() || !(draft?.subText ?? row.subText).trim()
    })
    if (hasBlank) {
      showAlert(REQUIRED_FIELDS_INCOMPLETE_ALERT)
      return
    }
    const patches = buildChangedGlobalValueTextPatches(sessionForSave, draftTexts, rowsForSave)
    if (patches.length === 0) {
      setDraftTexts({})
      setEditSession(null)
      setIsEditing(false)
      return
    }
    mutationLockRef.current = true
    try {
      exitingAfterSuccessfulSaveRef.current = true
      await saveMutation.mutateAsync({ session: sessionForSave, draftTexts })
      finishSuccessfulEdit()
    } catch (error) {
      const isConflict =
        error instanceof GlobalValueVersionConflictError ||
        isOptimisticLockConflictError(error) ||
        (axios.isAxiosError(error) && error.response?.status === 409)
      const isAmbiguousOutcome = isAmbiguousGlobalValueSaveOutcomeError(error)
      showAlert({
        title: isConflict ? '저장 충돌' : '저장 실패',
        content: isConflict
          ? '다른 관리자가 먼저 저장했습니다. 최신 목록을 확인한 뒤 다시 수정해 주세요.'
          : isAmbiguousOutcome
            ? '저장 요청 결과를 확인할 수 없습니다. 최신 목록을 확인한 후 다시 저장해 주세요.'
            : 'JA Global Value 저장에 실패했습니다. 변경 내용을 확인한 뒤 다시 시도해 주세요.',
      })
      if (isConflict) {
        saveReconfirmServerFingerprintRef.current = null
        saveReconfirmUserEditFingerprintRef.current = null
        void runVerificationRefetch().then(freshRows => {
          if (editEpochAtStart !== editSessionEpochRef.current || !freshRows || !editSession) return
          notifySaveReconfirmNeeded(freshRows)
          saveReconfirmServerFingerprintRef.current =
            buildGlobalValueVersionDriftFingerprint(freshRows)
          saveReconfirmUserEditFingerprintRef.current = buildGlobalValueUserEditFingerprint(
            editSession,
            draftTexts,
          )
        })
      } else if (isAmbiguousOutcome) {
        saveReconfirmServerFingerprintRef.current = null
        saveReconfirmUserEditFingerprintRef.current = null
        await recoverAmbiguousSaveOutcome(sessionForSave, editEpochAtStart)
      } else {
        void listQuery.refetch()
      }
    } finally {
      mutationLockRef.current = false
      exitingAfterSuccessfulSaveRef.current = false
    }
  }, [
    draftTexts,
    editSession,
    finishSuccessfulEdit,
    isMutating,
    listQuery,
    notifySaveReconfirmNeeded,
    recoverAmbiguousSaveOutcome,
    rows,
    runVerificationRefetch,
    saveMutation,
    saveVerificationActive,
    showAlert,
  ])

  const columns = useMemo<ColumnsType<GlobalValue>>(
    () => [
      {
        title: '순서',
        key: 'sort',
        width: TABLE_COLUMN_WIDTHS.sort,
        className: CMS_TABLE_SORT_COL_CLASS,
        align: 'center',
        render: () => <GlobalValueDragHandle />,
      },
      {
        title: 'No.',
        key: 'no',
        width: TABLE_COLUMN_WIDTHS.index,
        className: CMS_TABLE_NO_COL_CLASS,
        align: 'center',
        render: (_value, _record, index) => index + 1,
      },
      {
        title: '사용 여부',
        key: 'isActive',
        width: TABLE_COLUMN_WIDTHS.usage,
        align: 'center',
        className: CMS_TABLE_USAGE_COL_CLASS,
        render: (_value, record) => (
          <Switch
            checked={record.isActive}
            disabled={isMutating || isEditing}
            onChange={checked => handleToggleActive(record.id, checked)}
            aria-label={`${record.mainText} 사용 여부`}
          />
        ),
      },
      {
        title: '아이콘',
        key: 'icon',
        width: 110,
        align: 'center',
        className: 'global-value-table__col--icon',
        // 시안 아이콘 54×54 (Figma 27:41296)
        render: (_value, record) => <ValueIcon iconKey={record.iconKey} size={54} />,
      },
      {
        title: '메인 텍스트',
        key: 'mainText',
        // 시안 열 폭(Figma 27:39543, 표 1538): 순서 80 · No. 80 · 사용 여부 100 · 아이콘 110 · 메인 584 · 서브 584
        // 메인·서브는 폭 미지정 — 남는 폭을 반씩 나눠 시안(584/584)과 같고, 좁은 화면에서 가로 스크롤이 늘지 않는다
        render: (_value, record) => {
          const value = draftTexts[record.id]?.mainText ?? record.mainText
          if (isEditing) {
            return (
              <CmsTextArea
                inputSize="medium"
                width="100%"
                layout="fixed"
                // 줄바꿈만큼 늘어남(hug, 상한 없음) — 같은 행 다른 칸은 표 공통 fill로 높이 맞춤
                autoSize={{ minRows: 1 }}
                disabled={isSaveInteractionLocked}
                value={value}
                onChange={e => handleDraftChange(record.id, 'mainText', e.target.value)}
                placeholder="메인 텍스트를 입력해 주세요"
                aria-label={`메인 텍스트 ${record.sortOrder}`}
              />
            )
          }
          return (
            <span className="global-value-page__main-text" title={value || undefined}>
              {value || '-'}
            </span>
          )
        },
      },
      {
        title: '서브 텍스트',
        key: 'subText',
        render: (_value, record) => {
          const value = draftTexts[record.id]?.subText ?? record.subText
          if (isEditing) {
            return (
              <CmsTextArea
                inputSize="medium"
                width="100%"
                layout="fixed"
                // 줄바꿈만큼 늘어남(hug, 상한 없음) — 같은 행 다른 칸은 표 공통 fill로 높이 맞춤
                autoSize={{ minRows: 1 }}
                disabled={isSaveInteractionLocked}
                value={value}
                onChange={e => handleDraftChange(record.id, 'subText', e.target.value)}
                placeholder="서브 텍스트를 입력해 주세요"
                aria-label={`서브 텍스트 ${record.sortOrder}`}
              />
            )
          }
          return (
            <span className="global-value-page__sub-text" title={value || undefined}>
              {value || '-'}
            </span>
          )
        },
      },
    ],
    [draftTexts, handleDraftChange, handleToggleActive, isEditing, isMutating, isSaveInteractionLocked]
  )

  if (!IS_PREVIEW && listQuery.isError && !isEditing) {
    return (
      <div className="global-value-page">
        <div className="admin-list-card page-content-error" role="alert">
          JA Global Value 목록을 불러오지 못했습니다.
        </div>
      </div>
    )
  }

  if (!IS_PREVIEW && listQuery.isSuccess && rows.length !== 6) {
    return (
      <div className="global-value-page">
        <div className="admin-list-card page-content-error" role="alert">
          JA Global Value 목록이 6개 항목 계약과 일치하지 않습니다. (현재 {rows.length}개)
        </div>
      </div>
    )
  }

  return (
    <div className="global-value-page">
      <div className="admin-list-card">
        <div className="admin-list-toolbar">
          <div className="table-header-title--wrapper">
            <span className="table-title">JA Global Value 관리</span>
            <span className="table-description">아이콘 이미지는 수정 및 삭제가 불가합니다.</span>
          </div>
          <div className="table-header-actions--wrapper">
            {isEditing ? (
              <>
                <CmsButton
                  variant="secondary"
                  size="h40"
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={isSaveInteractionLocked}
                >
                  취소
                </CmsButton>
                <CmsButton
                  variant="primary"
                  size="h40"
                  type="button"
                  loading={isSaveInteractionLocked}
                  disabled={isSaveInteractionLocked || isMutating || listQuery.isFetching}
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
                disabled={IS_PREVIEW || listQuery.isLoading || rows.length === 0 || isMutating}
              >
                수정
              </CmsButton>
            )}
          </div>
        </div>

        <div className="global-value-page__table-scroll">
          <GlobalValuesSortableTable
            rows={rows}
            columns={columns}
            loading={listQuery.isLoading}
            reorderDisabled={isMutating || isEditing}
            onRowsReorder={handleRowsReorder}
          />
        </div>
      </div>
    </div>
  )
}
