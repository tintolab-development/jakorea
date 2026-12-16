/**
 * 회원 로그인 이력
 */

import { useCallback, useMemo } from 'react'
import type { Dayjs } from 'dayjs'
import { CmsDataTable } from '@/shared/ui/cms-data-table'
import type { ColumnsType } from 'antd/es/table'
import { formatMemberLoginFailureReason } from '@/entities/member-login-log/lib/format-failure-reason'
import { formatMemberLoginResult } from '@/entities/member-login-log/lib/format-login-result'
import { formatMemberLoginRecordType } from '@/entities/member-login-log/lib/format-record-type'
import type {
  MemberLoginAudience,
  MemberLoginListFilter,
  MemberLoginLog,
} from '@/entities/member-login-log/model/types'
import { displayLogField } from '@/features/logs/shared/lib/display-log-field'
import {
  useExportMemberLoginLogs,
  useMemberLoginLogsList,
} from '@/features/member-login-log/api/hooks'
import { formatLogDateTime } from '@/features/logs/shared/lib/format-datetime'
import { logExcelExportFailureAlert } from '@/features/logs/shared/lib/log-excel-export-alert'
import { logListRowNumber } from '@/features/logs/shared/lib/list-page'
import {
  logListAuthDenialReason,
  resolveLogListScreen,
} from '@/features/logs/shared/lib/log-list-auth'
import {
  LogListAccessDenied,
  LogListLoadFailed,
} from '@/features/logs/shared/ui/log-list-access-denied'
import {
  FILTER_CONTROL_MAX_WIDTH_PX,
  FILTER_CONTROL_WIDE_FIELD_WIDTH_PX,
} from '@/shared/constants/filter-field-width'
import { CMS_TABLE_NO_COL_CLASS, TABLE_COLUMN_WIDTHS } from '@/shared/constants/table'
import { useGatedInfiniteScroll } from '@/shared/hooks/use-gated-infinite-scroll'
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
  CmsTextTabs,
  useCmsAlert,
  FilterTableLayout,
  ExcelButton,
} from '@/shared/ui'

import '@/features/logs/shared/ui/log-list-layout.css'

type PendingFilters = {
  audience: MemberLoginAudience
  name: string
  loginId: string
  range: PendingDateRange
}

const INITIAL_PENDING: PendingFilters = {
  audience: 'admin',
  name: '',
  loginId: '',
  range: null,
}

const rangeSyncRef: UrlDateRangePendingSyncRef = { hadCompleteInUrl: false }

function parseAudience(raw: string | null): MemberLoginAudience {
  return raw === 'user' ? 'user' : 'admin'
}

function parseApplied(searchParams: URLSearchParams): MemberLoginListFilter {
  const filter: MemberLoginListFilter = {
    audience: parseAudience(searchParams.get('ml_aud')),
  }
  const name = (searchParams.get('ml_name') ?? '').trim()
  if (name) filter.name = name
  const loginId = (searchParams.get('ml_id') ?? '').trim()
  if (loginId) filter.loginId = loginId
  const from = searchParams.get('ml_from')
  const to = searchParams.get('ml_to')
  if (from) filter.from = from
  if (to) filter.to = to
  return filter
}

const searchSyncRules: readonly TableSearchParamRule<PendingFilters>[] = [
  {
    kind: 'param',
    filterKey: 'audience',
    paramKey: 'ml_aud',
    condition: f => f.audience === 'admin' || f.audience === 'user',
  },
  {
    kind: 'param',
    filterKey: 'name',
    paramKey: 'ml_name',
    condition: f => f.name.trim().length > 0,
    transform: v => String(v).trim(),
  },
  {
    kind: 'param',
    filterKey: 'loginId',
    paramKey: 'ml_id',
    condition: f => f.loginId.trim().length > 0,
    transform: v => String(v).trim(),
  },
  {
    kind: 'apply',
    apply: (nextParams, f) => {
      applyDateRangeToSearchParams(nextParams, f.range, 'ml_from', 'ml_to')
    },
  },
]

function rangeAsPicker(period: PendingDateRange): [Dayjs | null, Dayjs | null] {
  if (!period) return [null, null]
  return [period[0] ?? null, period[1] ?? null]
}

const TAB_ITEMS = [
  { key: 'admin' as const, label: '관리자' },
  { key: 'user' as const, label: '사용자' },
]

const COL = {
  no: TABLE_COLUMN_WIDTHS.index,
  name: 140,
  loginId: 220,
  result: 120,
  recordType: 140,
  failureReason: 160,
  loggedAt: 180,
  ip: 140,
  userAgent: 240,
} as const

const TABLE_SCROLL_X =
  COL.no +
  COL.name +
  COL.loginId +
  COL.result +
  COL.recordType +
  COL.failureReason +
  COL.loggedAt +
  COL.ip +
  COL.userAgent


export function MemberLoginLogPage() {
  const { showAlert } = useCmsAlert()

  const {
    pendingFilters,
    setPendingFilters,
    patchPendingFilters,
    applied: appliedFilter,
    applySearch,
    setSearchParams,
    hasActiveFilters,
  } = useListFilterUrl<PendingFilters, MemberLoginListFilter>({
    initialPending: INITIAL_PENDING,
    paramConfig: searchSyncRules,
    parseApplied,
    afterApplyParams: nextParams => {
      // 무한 스크롤 전환 전 링크에 남은 페이지 번호 정리
      nextParams.delete('ml_page')
    },
    syncPendingFromUrl: ({ searchParams, setPendingFilters: setPending }) => {
      const audience = parseAudience(searchParams.get('ml_aud'))
      const name = searchParams.get('ml_name') ?? ''
      const loginId = searchParams.get('ml_id') ?? ''
      const from = searchParams.get('ml_from')
      const to = searchParams.get('ml_to')

      setPending(prev => {
        const range = resolvePendingDateRangeFromUrl({
          ref: rangeSyncRef,
          from,
          to,
          prev: prev.range,
        }) as PendingDateRange

        const next: PendingFilters = { audience, name, loginId, range }
        if (
          prev.audience === next.audience &&
          prev.name === next.name &&
          prev.loginId === next.loginId &&
          pendingDateRangeTupleEqual(prev.range, next.range)
        ) {
          return prev
        }
        return next
      })
    },
  })

  const audience = appliedFilter.audience
  const listQuery = useMemberLoginLogsList(appliedFilter)
  const exportMutation = useExportMemberLoginLogs()
  const rows = listQuery.rows
  const total = listQuery.totalCount

  const { sentinelRef } = useGatedInfiniteScroll({
    hasNextPage: listQuery.hasNextPage,
    isFetchingNextPage: listQuery.isFetchingNextPage,
    fetchNextPage: listQuery.fetchNextPage,
    resetKey: JSON.stringify(appliedFilter),
  })

  const nameLabel = audience === 'admin' ? '관리자명' : '사용자명'
  const namePlaceholder =
    audience === 'admin' ? '관리자명을 입력해 주세요' : '사용자명을 입력해 주세요'

  const handleTabChange = useCallback(
    (next: MemberLoginAudience) => {
      setPendingFilters({
        audience: next,
        name: '',
        loginId: '',
        range: null,
      })
      setSearchParams(
        () => {
          const params = new URLSearchParams()
          params.set('ml_aud', next)
          return params
        },
        { replace: true }
      )
    },
    [setPendingFilters, setSearchParams]
  )

  const authDenial = logListAuthDenialReason(listQuery.error)
  const listScreen = resolveLogListScreen({
    authDenial,
    isError: listQuery.isError,
    rowCount: rows.length,
  })

  const handleExcel = useCallback(() => {
    if (listScreen !== 'ready' || exportMutation.isPending) return
    void exportMutation.mutateAsync(appliedFilter).catch((error: unknown) => {
      showAlert(logExcelExportFailureAlert(error))
    })
  }, [appliedFilter, listScreen, exportMutation, showAlert])

  const columns = useMemo<ColumnsType<MemberLoginLog>>(
    () => [
      {
        title: 'No.',
        key: 'no',
        width: COL.no,
        className: CMS_TABLE_NO_COL_CLASS,
        render: (_v, _r, index) => logListRowNumber(total, 0, index),
      },
      {
        title: nameLabel,
        dataIndex: 'name',
        key: 'name',
        width: COL.name,
        ellipsis: true,
      },
      {
        title: '아이디',
        dataIndex: 'loginId',
        key: 'loginId',
        width: COL.loginId,
        ellipsis: true,
        render: (v: string) => displayLogField(v),
      },
      {
        title: '로그인 결과',
        dataIndex: 'result',
        key: 'result',
        width: COL.result,
        render: (v: string | null) => formatMemberLoginResult(v),
      },
      {
        title: '기록 유형',
        dataIndex: 'recordType',
        key: 'recordType',
        width: COL.recordType,
        render: (v: string | null) => formatMemberLoginRecordType(v),
      },
      {
        title: '실패 사유',
        dataIndex: 'failureReason',
        key: 'failureReason',
        width: COL.failureReason,
        ellipsis: true,
        render: (v: string | null) => formatMemberLoginFailureReason(v),
      },
      {
        title: '로그인 일시',
        dataIndex: 'loggedAt',
        key: 'loggedAt',
        width: COL.loggedAt,
        render: (v: string) => formatLogDateTime(v),
      },
      {
        title: 'IP',
        dataIndex: 'ip',
        key: 'ip',
        width: COL.ip,
        render: (v: string) => displayLogField(v),
      },
      {
        title: 'User-Agent',
        dataIndex: 'userAgent',
        key: 'userAgent',
        width: COL.userAgent,
        ellipsis: true,
        className: 'log-list-page__col--left',
        render: (v: string | null) => displayLogField(v),
      },
    ],
    [total, nameLabel]
  )

  if (listScreen === 'denied' && authDenial) {
    return <LogListAccessDenied reason={authDenial} />
  }

  if (listScreen === 'load-failed') {
    return <LogListLoadFailed />
  }

  return (
    <div className="log-list-page">
      <CmsTextTabs
        variant="list"
        activeKey={audience}
        onChange={handleTabChange}
        items={TAB_ITEMS}
        ariaLabel="회원 로그인 이력 대상"
        className="log-list-page__tabs"
      />

      <FilterTableLayout
        hasActiveFilters={hasActiveFilters}
        filter={
          <div className="admin-filter-area">
            <div className="admin-filter-area__fields">
              <div className="admin-filter-area__field admin-filter-area__field--control">
                <span className="admin-filter-area__label">{nameLabel}</span>
                <AdminFilterTextInput
                  inputSize="medium"
                  width={FILTER_CONTROL_MAX_WIDTH_PX}
                  placeholder={namePlaceholder}
                  value={pendingFilters.name}
                  onChange={value => patchPendingFilters(prev => ({ ...prev, name: value }))}
                  onPressEnter={applySearch}
                />
              </div>
              <div className="admin-filter-area__field admin-filter-area__field--control">
                <span className="admin-filter-area__label">아이디</span>
                <AdminFilterTextInput
                  inputSize="medium"
                  width={FILTER_CONTROL_MAX_WIDTH_PX}
                  placeholder="아이디를 입력해 주세요"
                  value={pendingFilters.loginId}
                  onChange={value => patchPendingFilters(prev => ({ ...prev, loginId: value }))}
                  onPressEnter={applySearch}
                />
              </div>
              <div className="admin-filter-area__field admin-filter-area__field--date-range">
                <span className="admin-filter-area__label">로그인 일시</span>
                <CmsDateRangePicker
                  inputSize="medium"
                  width={FILTER_CONTROL_WIDE_FIELD_WIDTH_PX}
                  value={rangeAsPicker(pendingFilters.range)}
                  onChange={dates =>
                    setPendingFilters(prev => ({
                      ...prev,
                      range: dates ?? null,
                    }))
                  }
                  placeholder={['시작일', '종료일']}
                />
              </div>
            </div>
            <div className="admin-filter-area__actions">
              <CmsButton
                className="admin-filter-area__search-button"
                variant="primary"
                size="medium"
                type="button"
                onClick={applySearch}
              >
                조회
              </CmsButton>
            </div>
          </div>
        }
        title="회원 로그인 이력"
        description={`총 ${total.toLocaleString('ko-KR')}건`}
        actions={
          <ExcelButton
            onClick={handleExcel}
            empty={total === 0}
            loading={exportMutation.isPending}
            disabled={exportMutation.isPending}
          />
        }
      >
        <CmsDataTable<MemberLoginLog>
          className="cms-data-table"
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={listQuery.isLoading}
          pagination={false}
          scroll={{ x: TABLE_SCROLL_X }}
        />
        <AdminInfiniteTableFooter
          sentinelRef={sentinelRef}
          isFetchingNextPage={listQuery.isFetchingNextPage}
        />
      </FilterTableLayout>
    </div>
  )
}
