/**
 * 임팩트 스토리 목록
 */

import { useCallback, useMemo, useState, type Key } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { Dayjs } from 'dayjs'
import { Switch } from 'antd'
import { CmsDataTable } from '@/shared/ui/cms-data-table'
import type { ColumnsType } from 'antd/es/table'
import type { ImpactStory, ImpactStoryListFilter } from '@/entities/impact-stories/model/types'
import { formatDateTimeDot } from '@/shared/lib/format-display'
import {
  useCreateImpactStory,
  useImpactStoriesList,
  useImpactStoryCategories,
  usePinnedImpactStoryCount,
  useRemoveImpactStories,
  useSaveImpactStoryCategories,
  useSetImpactStoryPublic,
  useUpdateImpactStory,
} from '@/features/impact-stories/api/hooks'
import { impactStoriesQueryKeys } from '@/features/impact-stories/api/query-keys'
import { IMPACT_STORIES_CHANGED_EVENT } from '@/features/impact-stories/api/store'
import { isPinLimitError } from '@/features/impact-stories/lib/pin-limits'
import { resolvePinnedCountExcludingSelf } from '@/features/impact-stories/lib/pinned-count-query'
import { impactStoryMutationFailureAlert } from '@/features/impact-stories/lib/mutation-failure-alert'
import {
  isStoryDeleteBlocked,
  isStoryDeleteBlockedError,
  STORY_DELETE_BLOCKED_ALERT,
  storyDeleteFailureAlert,
} from '@/features/impact-stories/lib/story-delete-blocked'
import { CategoryManagementModal } from '@/features/impact-stories/ui/category-management-modal'
import { StoryFormModal, type StoryFormValues } from '@/features/impact-stories/ui/story-form-modal'
import { StoryPinnedIcon } from '@/features/impact-stories/ui/story-pin-icon'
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
import { isTableSelectionClick } from '@/shared/lib/is-table-selection-click'
import { buildPinnedListRowNoMap, sortPinnedRowsFirst } from '@/shared/lib/pinned-list-row-no'
import { useInvalidateOnWindowEvent } from '@/shared/lib/use-invalidate-on-window-event'
import { useListFilterUrl } from '@/shared/lib/use-list-filter-url'
import type { TableSearchParamRule } from '@/shared/lib/use-table-search'
import {
  applyDateRangeToSearchParams,
  pendingDateRangeTupleEqual,
  resolvePendingDateRangeFromUrl,
  type PendingDateRange,
  type UrlDateRangePendingSyncRef,
} from '@/shared/lib/url-date-range-pending-sync'
import {
  AdminInfiniteTableFooter,
  CmsButton,
  CmsDateRangePicker,
  AdminFilterTextInput,
  CmsSelect,
  ConfirmModal,
  showDeleteCompletedAlert,
  showRegisterCompletedAlert,
  showUpdateCompletedAlert,
  NO_SELECTION_ALERT,
  useCmsAlert,
  FilterTableDescriptionDivider,
  FilterTableLayout,
} from '@/shared/ui'

import './page.css'

type VisibilityPending = '' | 'public' | 'private'

type StoryPendingFilters = {
  visibility: VisibilityPending
  categoryId: string
  title: string
  authorName: string
  publishedRange: PendingDateRange
  createdRange: PendingDateRange
}

const INITIAL_PENDING: StoryPendingFilters = {
  visibility: '',
  categoryId: '',
  title: '',
  authorName: '',
  publishedRange: null,
  createdRange: null,
}

const publishedSyncRef: UrlDateRangePendingSyncRef = { hadCompleteInUrl: false }
const createdSyncRef: UrlDateRangePendingSyncRef = { hadCompleteInUrl: false }

function parseVisibility(raw: string | null): VisibilityPending {
  if (raw === 'public' || raw === 'private') return raw
  return ''
}

function parseApplied(searchParams: URLSearchParams): ImpactStoryListFilter {
  const filter: ImpactStoryListFilter = {}
  const visibility = parseVisibility(searchParams.get('is_vis'))
  if (visibility === 'public' || visibility === 'private') {
    filter.visibility = visibility
  }
  const categoryId = (searchParams.get('is_cat') ?? '').trim()
  if (categoryId) filter.categoryId = categoryId
  const title = (searchParams.get('is_title') ?? '').trim()
  if (title) filter.title = title
  const authorName = (searchParams.get('is_author') ?? '').trim()
  if (authorName) filter.authorName = authorName
  const pubFrom = searchParams.get('is_pub_from')
  const pubTo = searchParams.get('is_pub_to')
  if (pubFrom) filter.publishedFrom = pubFrom
  if (pubTo) filter.publishedTo = pubTo
  const creFrom = searchParams.get('is_cre_from')
  const creTo = searchParams.get('is_cre_to')
  if (creFrom) filter.createdFrom = creFrom
  if (creTo) filter.createdTo = creTo
  return filter
}

const searchSyncRules: readonly TableSearchParamRule<StoryPendingFilters>[] = [
  {
    kind: 'param',
    filterKey: 'visibility',
    paramKey: 'is_vis',
    condition: f => f.visibility === 'public' || f.visibility === 'private',
  },
  {
    kind: 'param',
    filterKey: 'categoryId',
    paramKey: 'is_cat',
    condition: f => f.categoryId.trim().length > 0,
    transform: v => String(v).trim(),
  },
  {
    kind: 'param',
    filterKey: 'title',
    paramKey: 'is_title',
    condition: f => f.title.trim().length > 0,
    transform: v => String(v).trim(),
  },
  {
    kind: 'param',
    filterKey: 'authorName',
    paramKey: 'is_author',
    condition: f => f.authorName.trim().length > 0,
    transform: v => String(v).trim(),
  },
  {
    kind: 'apply',
    apply: (nextParams, f) => {
      applyDateRangeToSearchParams(nextParams, f.publishedRange, 'is_pub_from', 'is_pub_to')
      applyDateRangeToSearchParams(nextParams, f.createdRange, 'is_cre_from', 'is_cre_to')
    },
  },
]

function rangeAsPicker(period: PendingDateRange): [Dayjs | null, Dayjs | null] {
  if (!period) return [null, null]
  return [period[0] ?? null, period[1] ?? null]
}

function formatDateTime(iso: string): string {
  return formatDateTimeDot(iso)
}

export function ImpactStoriesPage() {
  const { showAlert } = useCmsAlert()
  const navigate = useNavigate()
  const location = useLocation()

  const {
    pendingFilters,
    setPendingFilters,
    patchPendingFilters,
    applied: appliedFilter,
    applySearch,
    hasActiveFilters,
  } = useListFilterUrl<StoryPendingFilters, ImpactStoryListFilter>({
    initialPending: INITIAL_PENDING,
    paramConfig: searchSyncRules,
    parseApplied,
    syncPendingFromUrl: ({ searchParams, setPendingFilters: setPending }) => {
      const visibility = parseVisibility(searchParams.get('is_vis'))
      const categoryId = searchParams.get('is_cat') ?? ''
      const title = searchParams.get('is_title') ?? ''
      const authorName = searchParams.get('is_author') ?? ''
      const pubFrom = searchParams.get('is_pub_from')
      const pubTo = searchParams.get('is_pub_to')
      const creFrom = searchParams.get('is_cre_from')
      const creTo = searchParams.get('is_cre_to')

      setPending(prev => {
        const publishedRange = resolvePendingDateRangeFromUrl({
          ref: publishedSyncRef,
          from: pubFrom,
          to: pubTo,
          prev: prev.publishedRange,
        }) as PendingDateRange
        const createdRange = resolvePendingDateRangeFromUrl({
          ref: createdSyncRef,
          from: creFrom,
          to: creTo,
          prev: prev.createdRange,
        }) as PendingDateRange

        const next: StoryPendingFilters = {
          visibility,
          categoryId,
          title,
          authorName,
          publishedRange,
          createdRange,
        }
        if (
          prev.visibility === next.visibility &&
          prev.categoryId === next.categoryId &&
          prev.title === next.title &&
          prev.authorName === next.authorName &&
          pendingDateRangeTupleEqual(prev.publishedRange, next.publishedRange) &&
          pendingDateRangeTupleEqual(prev.createdRange, next.createdRange)
        ) {
          return prev
        }
        return next
      })
    },
  })

  const listQuery = useImpactStoriesList(appliedFilter)
  const categoriesQuery = useImpactStoryCategories()
  const allStoriesQuery = useImpactStoriesList({})
  const createMutation = useCreateImpactStory()
  const updateMutation = useUpdateImpactStory()
  const removeMutation = useRemoveImpactStories()
  const setPublicMutation = useSetImpactStoryPublic()
  const saveCategoriesMutation = useSaveImpactStoryCategories()
  const pinCountQuery = usePinnedImpactStoryCount(undefined)

  const { sentinelRef } = useGatedInfiniteScroll({
    hasNextPage: listQuery.hasNextPage,
    isFetchingNextPage: listQuery.isFetchingNextPage,
    fetchNextPage: listQuery.fetchNextPage,
    resetKey: JSON.stringify(appliedFilter),
  })

  // lists만 — all이면 공개 토글 시 categories GET까지 과호출됨
  useInvalidateOnWindowEvent(IMPACT_STORIES_CHANGED_EVENT, impactStoriesQueryKeys.lists())

  // 상단 고정 게시글은 항상 최상단 (불러온 행 기준, 고정·일반 각각 서버 순서 유지)
  const rows = useMemo(() => sortPinnedRowsFirst(listQuery.rows), [listQuery.rows])
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data])
  const allStories = allStoriesQuery.rows
  const categoryNameMap = useMemo(() => new Map(categories.map(c => [c.id, c.name])), [categories])

  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([])
  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create')
  const [editing, setEditing] = useState<ImpactStory | null>(null)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [categoryOpen, setCategoryOpen] = useState(false)

  const rowNoMap = useMemo(
    () => buildPinnedListRowNoMap(rows, listQuery.totalCount),
    [rows, listQuery.totalCount]
  )

  const handleSearch = useCallback(() => {
    applySearch()
    setSelectedRowKeys([])
  }, [applySearch])

  const openCreate = useCallback(() => {
    void pinCountQuery.refetch()
    setFormMode('create')
    setEditing(null)
    setFormOpen(true)
  }, [pinCountQuery])

  const goDetail = useCallback(
    (story: ImpactStory) => {
      navigate(`/impact/stories/${story.id}${location.search}`)
    },
    [navigate, location.search]
  )

  const handleTogglePublic = useCallback(
    (id: string, isPublic: boolean) => {
      void setPublicMutation.mutateAsync({ id, isPublic }).catch(() => {
        showAlert({
          title: '공개 여부 변경 실패',
          content: '공개 여부를 변경하지 못했습니다. 다시 시도해 주세요.',
        })
        void listQuery.refetch()
      })
    },
    [listQuery, setPublicMutation, showAlert]
  )

  const handleBulkDeleteClick = useCallback(() => {
    if (selectedRowKeys.length === 0) {
      showAlert(NO_SELECTION_ALERT)
      return
    }
    const selectedIds = new Set(selectedRowKeys.map(String))
    if (rows.some(row => selectedIds.has(row.id) && isStoryDeleteBlocked(row))) {
      showAlert(STORY_DELETE_BLOCKED_ALERT)
      return
    }
    setBulkDeleteOpen(true)
  }, [rows, selectedRowKeys, showAlert])

  const handleBulkDeleteConfirm = useCallback(async () => {
    try {
      await removeMutation.mutateAsync(selectedRowKeys.map(String))
      setSelectedRowKeys([])
      setBulkDeleteOpen(false)
      showDeleteCompletedAlert()
    } catch (error) {
      if (isStoryDeleteBlockedError(error)) setBulkDeleteOpen(false)
      showAlert(storyDeleteFailureAlert(error))
      void listQuery.refetch()
    }
  }, [listQuery, removeMutation, selectedRowKeys, showAlert])

  const handleFormSubmit = useCallback(
    async (values: StoryFormValues) => {
      try {
        if (formMode === 'edit' && editing) {
          await updateMutation.mutateAsync({ ...values, id: editing.id })
          showUpdateCompletedAlert()
        } else {
          await createMutation.mutateAsync(values)
          showRegisterCompletedAlert()
        }
        setFormOpen(false)
        setEditing(null)
      } catch (error) {
        if (isPinLimitError(error)) {
          showAlert({
            title: '상단 고정 제한',
            content: error.message,
          })
          return
        }
        showAlert(
          impactStoryMutationFailureAlert(
            error,
            '요청을 처리하지 못했습니다. 다시 시도해 주세요.',
            formMode === 'edit' ? '저장 실패' : '등록 실패'
          )
        )
      }
    },
    [createMutation, editing, formMode, showAlert, updateMutation]
  )

  const formLoading = createMutation.isPending || updateMutation.isPending
  const pinnedExcludingSelf = resolvePinnedCountExcludingSelf(
    pinCountQuery,
    formMode === 'edit' && Boolean(editing?.isPinned),
  )

  const columns: ColumnsType<ImpactStory> = useMemo(
    () => [
      {
        title: 'No.',
        key: 'no',
        width: TABLE_COLUMN_WIDTHS.index,
        className: CMS_TABLE_NO_COL_CLASS,
        render: (_, row) => (row.isPinned ? '공지' : (rowNoMap.get(row.id) ?? '-')),
      },
      {
        title: '공개 여부',
        dataIndex: 'isPublic',
        key: 'isPublic',
        width: TABLE_COLUMN_WIDTHS.usage,
        className: CMS_TABLE_USAGE_COL_CLASS,
        render: (value: boolean, row) => (
          <Switch
            checked={value}
            onClick={(_, e) => e.stopPropagation()}
            onChange={checked => {
              handleTogglePublic(row.id, checked)
            }}
          />
        ),
      },
      {
        title: '카테고리',
        dataIndex: 'categoryId',
        key: 'categoryId',
        width: 120,
        render: (id: string, row: ImpactStory) =>
          categoryNameMap.get(id) ?? row.categoryName ?? '-',
      },
      {
        title: '제목',
        dataIndex: 'title',
        key: 'title',
        ellipsis: true,
        align: 'center',
        render: (value: string, row) => (
          <span
            className={
              row.isPinned
                ? 'impact-stories-page__title-cell impact-stories-page__title-cell--pinned'
                : 'impact-stories-page__title-cell'
            }
          >
            {row.isPinned ? (
              <StoryPinnedIcon className="impact-stories-page__pin" size={20} />
            ) : null}
            <span className="impact-stories-page__title-text">{value}</span>
          </span>
        ),
      },
      {
        title: '작성자명',
        dataIndex: 'authorName',
        key: 'authorName',
        width: TABLE_COLUMN_WIDTHS.author,
        ellipsis: true,
      },
      {
        title: '게시일시',
        dataIndex: 'publishedAt',
        key: 'publishedAt',
        width: 150,
        render: (v: string) => formatDateTime(v),
      },
      {
        title: '작성일시',
        dataIndex: 'createdAt',
        key: 'createdAt',
        width: 150,
        render: (v: string) => formatDateTime(v),
      },
      {
        title: '조회수',
        dataIndex: 'viewCount',
        key: 'viewCount',
        width: 110,
        align: 'center',
        render: (v: number) => v.toLocaleString('ko-KR'),
      },
    ],
    [categoryNameMap, handleTogglePublic, rowNoMap]
  )

  const categoryFilterOptions = useMemo(
    () => categories.map(c => ({ value: c.id, label: c.name })),
    [categories]
  )

  return (
    <div className="impact-stories-page">
      <FilterTableLayout
        hasActiveFilters={hasActiveFilters}
        filter={
          <div className="admin-filter-area admin-filter-area--split impact-stories-page__filter">
            <div className="admin-filter-area__fields">
              <div className="admin-filter-area__head">
                <div className="admin-filter-area__field admin-filter-area__field--control">
                  <p className="admin-filter-area__label">공개 여부</p>
                  <CmsSelect
                    inputSize="medium"
                    width={FILTER_CONTROL_MAX_WIDTH_PX}
                    withAllOption
                    value={pendingFilters.visibility}
                    placeholder="전체"
                    options={[
                      { value: 'public', label: '공개' },
                      { value: 'private', label: '비공개' },
                    ]}
                    onChange={v =>
                      setPendingFilters(prev => ({
                        ...prev,
                        visibility: (v as VisibilityPending) || '',
                      }))
                    }
                  />
                </div>
                <div className="admin-filter-area__field admin-filter-area__field--control">
                  <p className="admin-filter-area__label">카테고리</p>
                  <CmsSelect
                    inputSize="medium"
                    width={FILTER_CONTROL_MAX_WIDTH_PX}
                    withAllOption
                    value={pendingFilters.categoryId}
                    placeholder="전체"
                    options={categoryFilterOptions}
                    onChange={v =>
                      setPendingFilters(prev => ({
                        ...prev,
                        categoryId: String(v ?? ''),
                      }))
                    }
                  />
                </div>
                <div className="admin-filter-area__field admin-filter-area__field--control">
                  <p className="admin-filter-area__label">제목</p>
                  <AdminFilterTextInput
                    inputSize="medium"
                    width={FILTER_CONTROL_MAX_WIDTH_PX}
                    value={pendingFilters.title}
                    placeholder="제목을 입력해 주세요"
                    onChange={value => patchPendingFilters(prev => ({ ...prev, title: value }))}
                    onPressEnter={handleSearch}
                  />
                </div>
                <div className="admin-filter-area__field admin-filter-area__field--control">
                  <p className="admin-filter-area__label">작성자명</p>
                  <AdminFilterTextInput
                    inputSize="medium"
                    width={FILTER_CONTROL_MAX_WIDTH_PX}
                    value={pendingFilters.authorName}
                    placeholder="작성자명을 입력해 주세요"
                    onChange={value =>
                      patchPendingFilters(prev => ({ ...prev, authorName: value }))
                    }
                    onPressEnter={handleSearch}
                  />
                </div>
              </div>
              <div className="admin-filter-area__bottom-fields">
                <div className="admin-filter-area__field admin-filter-area__field--date-range">
                  <p className="admin-filter-area__label">게시일</p>
                  <CmsDateRangePicker
                    inputSize="medium"
                    width={FILTER_CONTROL_WIDE_FIELD_WIDTH_PX}
                    value={rangeAsPicker(pendingFilters.publishedRange)}
                    placeholder={['시작일', '종료일']}
                    allowClear
                    onChange={dates => {
                      if (!dates || (!dates[0] && !dates[1])) {
                        setPendingFilters(prev => ({ ...prev, publishedRange: null }))
                        return
                      }
                      setPendingFilters(prev => ({
                        ...prev,
                        publishedRange: [dates[0] ?? null, dates[1] ?? null],
                      }))
                    }}
                  />
                </div>
                <div className="admin-filter-area__field admin-filter-area__field--date-range">
                  <p className="admin-filter-area__label">작성일</p>
                  <CmsDateRangePicker
                    inputSize="medium"
                    width={FILTER_CONTROL_WIDE_FIELD_WIDTH_PX}
                    value={rangeAsPicker(pendingFilters.createdRange)}
                    placeholder={['시작일', '종료일']}
                    allowClear
                    onChange={dates => {
                      if (!dates || (!dates[0] && !dates[1])) {
                        setPendingFilters(prev => ({ ...prev, createdRange: null }))
                        return
                      }
                      setPendingFilters(prev => ({
                        ...prev,
                        createdRange: [dates[0] ?? null, dates[1] ?? null],
                      }))
                    }}
                  />
                </div>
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
        title="임팩트 스토리 목록"
        description={
          <>
            총 {listQuery.totalCount.toLocaleString('ko-KR')}건
            <FilterTableDescriptionDivider />
            상단 고정 게시글은 최대 9개까지 설정 가능합니다.
          </>
        }
        actions={
          <>
            <CmsButton
              variant="delete"
              size="h40"
              type="button"
              loading={removeMutation.isPending && !formOpen}
              onClick={handleBulkDeleteClick}
            >
              선택 삭제
            </CmsButton>
            <CmsButton
              variant="secondary"
              size="h40"
              type="button"
              onClick={() => setCategoryOpen(true)}
            >
              카테고리 관리
            </CmsButton>
            <CmsButton variant="primary" size="h40" type="button" onClick={openCreate}>
              게시글 등록
            </CmsButton>
          </>
        }
      >
        <div className="impact-stories-page__table-scroll">
          <CmsDataTable<ImpactStory>
            className="cms-data-table impact-stories-page__table"
            rowKey="id"
            loading={listQuery.isLoading}
            dataSource={rows}
            columns={columns}
            pagination={false}
            rowSelection={{
              selectedRowKeys,
              onChange: keys => setSelectedRowKeys(keys),
              columnWidth: TABLE_COLUMN_WIDTHS.checkbox,
            }}
            onRow={record => ({
              onClick: e => {
                if (isTableSelectionClick(e)) return
                goDetail(record)
              },
              style: { cursor: 'pointer' },
            })}
          />
          <AdminInfiniteTableFooter
            sentinelRef={sentinelRef}
            isFetchingNextPage={listQuery.isFetchingNextPage}
          />
        </div>
      </FilterTableLayout>

      <StoryFormModal
        open={formOpen}
        mode={formMode}
        initial={editing}
        categories={categories}
        pinnedCountExcludingSelf={pinnedExcludingSelf}
        confirmLoading={formLoading}
        deleteLoading={removeMutation.isPending}
        onCancel={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        onSubmit={values => {
          void handleFormSubmit(values)
        }}
      />

      <CategoryManagementModal
        open={categoryOpen}
        onCancel={() => setCategoryOpen(false)}
        categories={categories}
        stories={allStories}
        onSave={next => saveCategoriesMutation.mutateAsync(next)}
      />

      <ConfirmModal
        open={bulkDeleteOpen}
        title="게시글 삭제"
        content={`선택한 게시글 ${selectedRowKeys.length}건을 삭제하시겠습니까?\n삭제된 항목은 복구할 수 없습니다.`}
        confirmText="삭제"
        cancelText="취소"
        danger
        confirmLoading={removeMutation.isPending}
        onCancel={() => setBulkDeleteOpen(false)}
        onConfirm={() => {
          void handleBulkDeleteConfirm()
        }}
      />
    </div>
  )
}
