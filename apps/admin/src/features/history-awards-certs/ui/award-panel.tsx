import { useCallback, useEffect, useMemo, useRef, useState, type Key } from 'react'
import { Switch } from 'antd'
import { CmsDataTable } from '@/shared/ui/cms-data-table'
import type { ColumnsType } from 'antd/es/table'
import type { Dayjs } from 'dayjs'
import type {
  AwardCreateInput,
  AwardItem,
  AwardListFilter,
  AwardSortKey,
  PublicFilterValue,
} from '@/entities/history-awards-certs/model/types'
import {
  useAwardList,
  useCreateAward,
  useRemoveAward,
  useSetAwardPublic,
  useUpdateAward,
} from '@/features/history-awards-certs/api/hooks'
import { historyAwardsCertsQueryKeys } from '@/features/history-awards-certs/api/query-keys'
import { AWARD_CHANGED_EVENT } from '@/features/history-awards-certs/api/store'
import { formatCreatedDateTime, formatYmdDot } from '@/features/history-awards-certs/lib/format'
import {
  deleteConfirmContent,
  deleteFailureAlert,
} from '@/features/history-awards-certs/lib/delete-guards'
import { historyAwardsCertsListRowNo } from '@/features/history-awards-certs/lib/list-row-no'
import {
  AWARD_LIST_SORT_OPTIONS,
  isSortOnlySearchParamsChange,
  parseAwardSortParam,
  pendingWithUrlSortOnly,
  writeAwardSortParam,
} from '@/features/history-awards-certs/lib/list-sort-filter'
import { AwardFormModal } from '@/features/history-awards-certs/ui/form-modal'
import {
  FILTER_CONTROL_MAX_WIDTH_PX,
  FILTER_CONTROL_WIDE_FIELD_WIDTH_PX,
} from '@/shared/constants/filter-field-width'
import {
  CMS_TABLE_NO_COL_CLASS,
  CMS_TABLE_USAGE_COL_CLASS,
  TABLE_COLUMN_WIDTHS,
} from '@/shared/constants/table'
import { useGatedInfiniteScroll } from '@/shared/hooks/use-gated-infinite-scroll'
import { useInvalidateOnWindowEvent } from '@/shared/lib/use-invalidate-on-window-event'
import { useListFilterUrl } from '@/shared/lib/use-list-filter-url'
import type { TableSearchParamRule } from '@/shared/lib/use-table-search'
import {
  applyDateRangeToSearchParams,
  pendingDateRangeTupleEqual,
  resolvePendingDateRangeFromUrl,
  type PendingDateRange,
  type UrlDateRangePendingSyncRef,
  ymdFromParam,
} from '@/shared/lib/url-date-range-pending-sync'
import {
  AdminInfiniteTableFooter,
  CmsButton,
  CmsDateRangePicker,
  AdminFilterTextInput,
  CmsSelect,
  ConfirmModal,
  useCmsAlert,
  FilterTableLayout,
  NO_SELECTION_ALERT,
  showDeleteCompletedAlert,
  showRegisterCompletedAlert,
  showUpdateCompletedAlert,
} from '@/shared/ui'

type AwardPendingFilters = {
  isPublic: PublicFilterValue
  title: string
  organization: string
  awarded: PendingDateRange
  created: PendingDateRange
  sort: AwardSortKey
}

const INITIAL_PENDING: AwardPendingFilters = {
  isPublic: '',
  title: '',
  organization: '',
  awarded: null,
  created: null,
  sort: 'date',
}

const awardedSyncRef: UrlDateRangePendingSyncRef = { hadCompleteInUrl: false }
const createdSyncRef: UrlDateRangePendingSyncRef = { hadCompleteInUrl: false }

function parsePublic(raw: string | null): PublicFilterValue {
  if (raw === 'true' || raw === 'false') return raw
  return ''
}

function parseApplied(searchParams: URLSearchParams): AwardListFilter {
  const filter: AwardListFilter = {}
  const isPublic = parsePublic(searchParams.get('a_public'))
  if (isPublic === 'true') filter.isPublic = true
  if (isPublic === 'false') filter.isPublic = false
  const title = (searchParams.get('a_title') ?? '').trim()
  if (title) filter.title = title
  const organization = (searchParams.get('a_org') ?? '').trim()
  if (organization) filter.organization = organization
  const awardedFrom = ymdFromParam(searchParams.get('a_afrom'))
  const awardedTo = ymdFromParam(searchParams.get('a_ato'))
  if (awardedFrom) filter.awardedFrom = awardedFrom
  if (awardedTo) filter.awardedTo = awardedTo
  const createdFrom = ymdFromParam(searchParams.get('a_cfrom'))
  const createdTo = ymdFromParam(searchParams.get('a_cto'))
  if (createdFrom) filter.createdFrom = createdFrom
  if (createdTo) filter.createdTo = createdTo
  const sort = parseAwardSortParam(searchParams.get('a_sort'))
  if (sort === 'created') filter.sort = 'created'
  return filter
}

const searchSyncRules: readonly TableSearchParamRule<AwardPendingFilters>[] = [
  {
    kind: 'param',
    filterKey: 'isPublic',
    paramKey: 'a_public',
    condition: f => f.isPublic === 'true' || f.isPublic === 'false',
  },
  {
    kind: 'param',
    filterKey: 'title',
    paramKey: 'a_title',
    condition: f => f.title.trim().length > 0,
    transform: v => String(v).trim(),
  },
  {
    kind: 'param',
    filterKey: 'organization',
    paramKey: 'a_org',
    condition: f => f.organization.trim().length > 0,
    transform: v => String(v).trim(),
  },
  {
    kind: 'apply',
    apply: (nextParams, f) => {
      applyDateRangeToSearchParams(nextParams, f.awarded, 'a_afrom', 'a_ato')
      applyDateRangeToSearchParams(nextParams, f.created, 'a_cfrom', 'a_cto')
    },
  },
  {
    kind: 'apply',
    apply: (nextParams, f) => {
      writeAwardSortParam(nextParams, f.sort)
    },
  },
]

function periodAsPickerValue(period: PendingDateRange): [Dayjs | null, Dayjs | null] {
  if (!period) return [null, null]
  return [period[0] ?? null, period[1] ?? null]
}

export function AwardPanel() {
  const { showAlert } = useCmsAlert()
  const previousSearchQueryRef = useRef<string | null>(null)

  const {
    pendingFilters,
    setPendingFilters,
    patchPendingFilters,
    applied: appliedFilter,
    applySearch,
    hasActiveFilters,
    patchSearchParams,
  } = useListFilterUrl<AwardPendingFilters, AwardListFilter>({
    initialPending: INITIAL_PENDING,
    paramConfig: searchSyncRules,
    parseApplied,
    syncPendingFromUrl: ({ searchParams, setPendingFilters: setPending }) => {
      const sort = parseAwardSortParam(searchParams.get('a_sort'))
      const previousQuery = previousSearchQueryRef.current
      previousSearchQueryRef.current = searchParams.toString()
      if (isSortOnlySearchParamsChange(previousQuery, searchParams, 'a_sort')) {
        setPending(prev => pendingWithUrlSortOnly(prev, sort))
        return
      }
      const isPublic = parsePublic(searchParams.get('a_public'))
      const title = searchParams.get('a_title') ?? ''
      const organization = searchParams.get('a_org') ?? ''
      const aFrom = searchParams.get('a_afrom')
      const aTo = searchParams.get('a_ato')
      const cFrom = searchParams.get('a_cfrom')
      const cTo = searchParams.get('a_cto')

      setPending(prev => {
        const awarded = resolvePendingDateRangeFromUrl({
          ref: awardedSyncRef,
          from: aFrom,
          to: aTo,
          prev: prev.awarded,
        }) as PendingDateRange
        const created = resolvePendingDateRangeFromUrl({
          ref: createdSyncRef,
          from: cFrom,
          to: cTo,
          prev: prev.created,
        }) as PendingDateRange

        const next: AwardPendingFilters = {
          isPublic,
          title,
          organization,
          awarded,
          created,
          sort,
        }
        if (
          prev.isPublic === next.isPublic &&
          prev.title === next.title &&
          prev.organization === next.organization &&
          prev.sort === next.sort &&
          pendingDateRangeTupleEqual(prev.awarded, next.awarded) &&
          pendingDateRangeTupleEqual(prev.created, next.created)
        ) {
          return prev
        }
        return next
      })
    },
  })

  const listQuery = useAwardList(appliedFilter)
  const createMutation = useCreateAward()
  const updateMutation = useUpdateAward()
  const removeMutation = useRemoveAward()
  const setPublicMutation = useSetAwardPublic()

  const { sentinelRef } = useGatedInfiniteScroll({
    hasNextPage: listQuery.hasNextPage,
    isFetchingNextPage: listQuery.isFetchingNextPage,
    fetchNextPage: listQuery.fetchNextPage,
    resetKey: JSON.stringify(appliedFilter),
  })

  const rows = listQuery.rows
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([])
  const [formOpen, setFormOpen] = useState(false)
  const [formVariant, setFormVariant] = useState<'create' | 'edit'>('create')
  const [editing, setEditing] = useState<AwardItem | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)

  useInvalidateOnWindowEvent(AWARD_CHANGED_EVENT, historyAwardsCertsQueryKeys.award.lists())

  useEffect(() => {
    setSelectedRowKeys([])
  }, [appliedFilter])

  const handleSearch = useCallback(() => {
    applySearch()
    setSelectedRowKeys([])
  }, [applySearch])

  const handleSortChange = useCallback(
    (sort: AwardSortKey) => {
      setPendingFilters(prev => pendingWithUrlSortOnly(prev, sort))
      setSelectedRowKeys([])
      patchSearchParams(params => {
        writeAwardSortParam(params, sort)
      })
    },
    [patchSearchParams, setPendingFilters],
  )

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

  const openCreate = useCallback(() => {
    setFormVariant('create')
    setEditing(null)
    setFormOpen(true)
  }, [])

  const openEdit = useCallback((row: AwardItem) => {
    setFormVariant('edit')
    setEditing(row)
    setFormOpen(true)
  }, [])

  const handleFormSubmit = useCallback(
    async (values: AwardCreateInput) => {
      try {
        if (formVariant === 'edit' && editing) {
          await updateMutation.mutateAsync({ id: editing.id, input: values })
          showUpdateCompletedAlert()
        } else {
          await createMutation.mutateAsync(values)
          showRegisterCompletedAlert()
        }
        setFormOpen(false)
        setEditing(null)
      } catch {
        showAlert({
          title: formVariant === 'edit' ? '수정 실패' : '등록 실패',
          content:
            formVariant === 'edit'
              ? '수상 수정에 실패했습니다. 다시 시도해 주세요.'
              : '수상 등록에 실패했습니다. 다시 시도해 주세요.',
        })
      }
    },
    [createMutation, editing, formVariant, showAlert, updateMutation]
  )

  const handleDetailDelete = useCallback(async () => {
    if (!editing) return
    try {
      await removeMutation.mutateAsync([editing.id])
      setFormOpen(false)
      setEditing(null)
      setSelectedRowKeys(prev => prev.filter(k => String(k) !== editing.id))
      showDeleteCompletedAlert()
    } catch (error) {
      showAlert(deleteFailureAlert('수상', error))
    }
  }, [editing, removeMutation, showAlert])

  const handleDeleteClick = useCallback(() => {
    if (selectedRowKeys.length === 0) {
      showAlert(NO_SELECTION_ALERT)
      return
    }
    setDeleteConfirmOpen(true)
  }, [selectedRowKeys, showAlert])

  const handleDeleteConfirm = useCallback(async () => {
    try {
      await removeMutation.mutateAsync(selectedRowKeys.map(String))
      setSelectedRowKeys([])
      setDeleteConfirmOpen(false)
      showDeleteCompletedAlert()
    } catch (error) {
      showAlert(deleteFailureAlert('수상', error))
    }
  }, [removeMutation, selectedRowKeys, showAlert])

  const totalCount = listQuery.totalCount
  const columns = useMemo<ColumnsType<AwardItem>>(
    () => [
      {
        title: 'No.',
        key: 'no',
        width: TABLE_COLUMN_WIDTHS.index,
        className: CMS_TABLE_NO_COL_CLASS,
        align: 'center',
        render: (_v, _r, index) => historyAwardsCertsListRowNo(totalCount, index),
      },
      {
        title: '공개 여부',
        key: 'isPublic',
        width: TABLE_COLUMN_WIDTHS.usage,
        className: CMS_TABLE_USAGE_COL_CLASS,
        align: 'center',
        render: (_v, record) => (
          <Switch
            checked={record.isPublic}
            onChange={checked => handleTogglePublic(record.id, checked)}
            aria-label={`${record.title} 공개 여부`}
          />
        ),
      },
      {
        title: '상명',
        dataIndex: 'title',
        key: 'title',
        // 시안(Figma 27:39925, 표 1538): 선택 60 · No. 80 · 공개 100 · 상명 526 · 수여 기관명 272 · 수상일 160 · 작성일시 200 · 관리 140
        // 상명은 폭 미지정 — 남는 폭(시안 기준 526)을 흡수
        ellipsis: true,
      },
      {
        title: '수여 기관명',
        dataIndex: 'organization',
        key: 'organization',
        width: 272,
        ellipsis: true,
      },
      {
        title: '수상일',
        key: 'awardedOn',
        width: 160,
        align: 'center',
        render: (_v, record) => formatYmdDot(record.awardedOn),
      },
      {
        title: '작성일시',
        key: 'createdAt',
        width: 200,
        align: 'center',
        render: (_v, record) => formatCreatedDateTime(record.createdAt),
      },
      {
        title: '관리',
        key: 'actions',
        width: 140,
        align: 'center',
        render: (_v, record) => (
          <CmsButton
            variant="secondary"
            size="small"
            type="button"
            onClick={e => {
              e.stopPropagation()
              openEdit(record)
            }}
          >
            수정
          </CmsButton>
        ),
      },
    ],
    [handleTogglePublic, openEdit, totalCount]
  )

  return (
    <div className="hac-panel">
      <FilterTableLayout
        hasActiveFilters={hasActiveFilters}
        filter={
          <div className="admin-filter-area">
            <div className="admin-filter-area__fields">
              <div className="admin-filter-area__field admin-filter-area__field--control">
                <p className="admin-filter-area__label">공개 여부</p>
                <CmsSelect
                  inputSize="medium"
                  withAllOption
                  width={FILTER_CONTROL_MAX_WIDTH_PX}
                  value={pendingFilters.isPublic}
                  onChange={v =>
                    setPendingFilters(prev => ({
                      ...prev,
                      isPublic: (v as PublicFilterValue) ?? '',
                    }))
                  }
                  options={[
                    { label: '공개', value: 'true' },
                    { label: '비공개', value: 'false' },
                  ]}
                />
              </div>
              <div className="admin-filter-area__field admin-filter-area__field--control">
                <p className="admin-filter-area__label">상명</p>
                <AdminFilterTextInput
                  inputSize="medium"
                  width={FILTER_CONTROL_MAX_WIDTH_PX}
                  placeholder="상명을 입력해 주세요"
                  value={pendingFilters.title}
                  onChange={value => patchPendingFilters(prev => ({ ...prev, title: value }))}
                  onPressEnter={handleSearch}
                />
              </div>
              <div className="admin-filter-area__field admin-filter-area__field--control">
                <p className="admin-filter-area__label">수여 기관명</p>
                <AdminFilterTextInput
                  inputSize="medium"
                  width={FILTER_CONTROL_MAX_WIDTH_PX}
                  placeholder="수여 기관명을 입력해 주세요"
                  value={pendingFilters.organization}
                  onChange={value => patchPendingFilters(prev => ({ ...prev, organization: value }))}
                  onPressEnter={handleSearch}
                />
              </div>
              <div className="admin-filter-area__field admin-filter-area__field--date-range">
                <p className="admin-filter-area__label">수상일</p>
                <CmsDateRangePicker
                  inputSize="medium"
                  width={FILTER_CONTROL_WIDE_FIELD_WIDTH_PX}
                  value={periodAsPickerValue(pendingFilters.awarded)}
                  onChange={dates =>
                    setPendingFilters(prev => ({
                      ...prev,
                      awarded: dates ?? null,
                    }))
                  }
                  placeholder={['시작일', '종료일']}
                  allowClear
                />
              </div>
              <div className="admin-filter-area__field admin-filter-area__field--control">
                <p className="admin-filter-area__label">정렬</p>
                <CmsSelect
                  inputSize="medium"
                  width={FILTER_CONTROL_MAX_WIDTH_PX}
                  value={pendingFilters.sort}
                  onChange={v => handleSortChange((v as AwardSortKey) ?? 'date')}
                  options={AWARD_LIST_SORT_OPTIONS}
                />
              </div>
              <div className="admin-filter-area__field admin-filter-area__field--date-range">
                <p className="admin-filter-area__label">작성일</p>
                <CmsDateRangePicker
                  inputSize="medium"
                  width={FILTER_CONTROL_WIDE_FIELD_WIDTH_PX}
                  value={periodAsPickerValue(pendingFilters.created)}
                  onChange={dates =>
                    setPendingFilters(prev => ({
                      ...prev,
                      created: dates ?? null,
                    }))
                  }
                  placeholder={['시작일', '종료일']}
                  allowClear
                />
              </div>
            </div>
            <div className="admin-filter-area__actions">
              <CmsButton
                className="admin-filter-area__search-button"
                variant="primary"
                size="medium"
                type="button"
                onClick={handleSearch}
              >
                조회
              </CmsButton>
            </div>
          </div>
        }
        title="수상 목록"
        description={`총 ${totalCount.toLocaleString()}건`}
        actions={
          <div className="hac-panel__toolbar-buttons">
            <CmsButton
              variant="delete"
              size="h40"
              type="button"
              onClick={handleDeleteClick}
              loading={removeMutation.isPending}
            >
              선택 삭제
            </CmsButton>
            <CmsButton variant="primary" size="h40" type="button" onClick={openCreate}>
              수상 등록
            </CmsButton>
          </div>
        }
      >
        <div className="hac-panel__table-scroll">
          <CmsDataTable<AwardItem>
            className="cms-data-table hac-table"
            rowKey="id"
            loading={listQuery.isLoading}
            columns={columns}
            dataSource={rows}
            pagination={false}
            rowSelection={{
              selectedRowKeys,
              onChange: keys => setSelectedRowKeys(keys),
              columnWidth: TABLE_COLUMN_WIDTHS.checkbox,
            }}
          />
          <AdminInfiniteTableFooter
            sentinelRef={sentinelRef}
            isFetchingNextPage={listQuery.isFetchingNextPage}
          />
        </div>
      </FilterTableLayout>

      <AwardFormModal
        open={formOpen}
        variant={formVariant}
        initial={editing}
        confirmLoading={
          formVariant === 'edit' ? updateMutation.isPending : createMutation.isPending
        }
        deleteLoading={removeMutation.isPending}
        onCancel={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        onSubmit={values => {
          void handleFormSubmit(values)
        }}
        onDelete={
          formVariant === 'edit'
            ? () => {
                void handleDetailDelete()
              }
            : undefined
        }
      />

      <ConfirmModal
        open={deleteConfirmOpen}
        title="수상 삭제"
        content={deleteConfirmContent('수상', selectedRowKeys.length)}
        confirmText="삭제"
        cancelText="취소"
        danger
        confirmLoading={removeMutation.isPending}
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={() => {
          void handleDeleteConfirm()
        }}
      />
    </div>
  )
}
